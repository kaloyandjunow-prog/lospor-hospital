import { describe, expect, it, vi } from "vitest"

vi.mock("server-only", () => ({}))
vi.mock("@/lib/prisma", () => ({ prisma: {} }))

import { normalizeEhrImport } from "@lospor/core/ehr-import"
import { applyEhrSelections } from "@lospor/core/ehr-import-apply"
import { evaluateCaseFinalization } from "@lospor/core/clinical-validation"

import {
  ehrPayloadHash,
  ehrReviewPlanFor,
  findPendingEhrImport,
  importIdentityCandidates,
  recordEhrDecisions,
  recordEhrImport,
  type EhrImportClient,
} from "./ehr-import"

process.env.HOSPITAL_PATIENT_HMAC_KEY ??= Buffer.alloc(32, 1).toString("base64")

/**
 * The appliance half of receiving an import. What is worth pinning here is not
 * that rows are written — it is the three properties that make the review
 * trustworthy: a redelivered message does not become a second thing to read, a
 * refusal survives into later messages, and nothing clinical is written by any
 * of it.
 */

const NOW = new Date("2026-09-02T09:00:00Z")

function canonical(fields: Record<string, unknown>, sourceMessageId?: string) {
  return normalizeEhrImport({
    identifierType: "IZ", identifier: "42", sourceMessageId, fields,
  }).canonical
}

type Row = Record<string, unknown>

function client(seed: { imports?: Row[]; fields?: Row[] } = {}) {
  const imports: Row[] = seed.imports ?? []
  const fields: Row[] = seed.fields ?? []
  let nextId = 1

  const matches = (row: Row, where: Row): boolean =>
    Object.entries(where).every(([key, want]) => {
      const have = row[key]
      if (want && typeof want === "object" && !Array.isArray(want)) {
        const clause = want as Record<string, unknown>
        if ("gt" in clause) return (have as Date) > (clause.gt as Date)
        if ("in" in clause) return (clause.in as unknown[]).includes(have)
      }
      return have === want
    })

  const db = {
    imports,
    fields,
    ehrImport: {
      findFirst: vi.fn(async (args: { where: Row }) => {
        const found = imports.filter(row => matches(row, args.where))
        found.sort((a, b) =>
          (b.receivedAt as Date).getTime() - (a.receivedAt as Date).getTime())
        if (!found[0]) return null
        return { ...found[0], fields: fields.filter(f => f.importId === found[0].id) }
      }),
      findMany: vi.fn(async (args: { where: Row }) =>
        imports.filter(row => matches(row, args.where))),
      create: vi.fn(async (args: { data: Row }) => {
        const id = `imp-${nextId++}`
        const { fields: nested, ...rest } = args.data as Row & { fields?: { create: Row[] } }
        // The schema defaults status to PENDING; a fake that omits it would
        // make every "is this still waiting" query silently miss.
        imports.push({ id, status: "PENDING", ...rest })
        for (const field of nested?.create ?? []) {
          fields.push({ id: `f-${fields.length + 1}`, importId: id, status: "PENDING", ...field })
        }
        return { id }
      }),
      update: vi.fn(async (args: { where: Row; data: Row }) => {
        const row = imports.find(r => r.id === args.where.id)!
        Object.assign(row, args.data)
        return row
      }),
    },
    ehrImportField: {
      findMany: vi.fn(async (args: { where: Row }) =>
        fields.filter(row => matches(row, args.where))),
      findFirst: vi.fn(async (args: { where: Row }) => fields.find(row => matches(row, args.where)) ?? null),
      create: vi.fn(async (args: { data: Row }) => {
        const row = { id: `f-${fields.length + 1}`, status: "PENDING", ...args.data }
        fields.push(row)
        return row
      }),
      updateMany: vi.fn(async (args: { where: Row; data: Row }) => {
        const hit = fields.filter(row => matches(row, args.where))
        for (const row of hit) Object.assign(row, args.data)
        return { count: hit.length }
      }),
    },
  }
  // The fake's argument types are narrower than the client interface, which
  // takes `unknown` so it can accept a Prisma transaction client.
  return db as typeof db & EhrImportClient
}

const base = {
  institutionId: "inst-1",
  identifier: "42",
  identifierType: "IZ" as const,
  transport: "FOLDER" as const,
  now: NOW,
}

describe("a redelivered message is not a second thing to read", () => {
  // Folders get rescanned, HL7 senders retry without an acknowledgement, a
  // nightly drop repeats yesterday's file. None of that may put the same
  // proposals in front of a clinician twice.

  it("returns the existing import instead of creating another", async () => {
    const db = client()
    const payload = canonical({ weightKg: 80 })

    const first = await recordEhrImport(db, { ...base, canonical: payload })
    const second = await recordEhrImport(db, { ...base, canonical: payload })

    expect(first.created).toBe(true)
    expect(second).toEqual({ id: first.id, created: false })
    expect(db.imports).toHaveLength(1)
  })

  // Found on a real appliance. A clinician imported a patient onto one case,
  // opened a second case an hour later, typed the same number, and was told
  // the hospital held nothing for that patient. It held the same data it had
  // held before: the pull matched the first case's import, which by then was
  // reviewed, staged nothing, and the caller found no pending import.
  //
  // Deduplicating a repeated delivery is right. Deduplicating a second
  // clinician's question is not.
  it("stages again for a different case, and still once for a repeated delivery", async () => {
    const db = client()
    const payload = canonical({ weightKg: 80 })

    const caseA = await recordEhrImport(db, { ...base, canonical: payload, restageFor: "case-a" })
    const caseB = await recordEhrImport(db, { ...base, canonical: payload, restageFor: "case-b" })
    const caseAAgain = await recordEhrImport(db, { ...base, canonical: payload, restageFor: "case-a" })

    expect(caseA.created).toBe(true)
    expect(caseB.created).toBe(true)
    expect(caseB.id).not.toBe(caseA.id)

    // The same case asking twice is still one import: a retried lookup must
    // not put the same proposals up twice.
    expect(caseAAgain).toEqual({ id: caseA.id, created: false })
    expect(db.imports).toHaveLength(2)
  })

  // Found on the appliance in 1.5.0. The lookup before a case exists stages
  // under the clinician's scope. Once a case took that copy, the same clinician
  // starting a second case for the same patient matched the used copy, staged
  // nothing, and was told the hospital held nothing.
  it("stages a fresh copy for the clinician's next case once a case has taken the last one", async () => {
    const db = client()
    const payload = canonical({ weightKg: 80 })
    const asClinician = { ...base, canonical: payload, restageFor: "user:u-1", reuseOnlyWhilePending: true }

    const first = await recordEhrImport(db, asClinician)
    db.imports[0].status = "REVIEWED"

    const second = await recordEhrImport(db, asClinician)
    const secondAgain = await recordEhrImport(db, asClinician)

    expect(second.created).toBe(true)
    expect(second.id).not.toBe(first.id)
    // Asked again while it still waits, it is the same copy, not a third.
    expect(secondAgain).toEqual({ id: second.id, created: false })
    expect(db.imports).toHaveLength(2)
    expect(db.imports[1].payloadHash).not.toBe(db.imports[0].payloadHash)

    db.imports[1].status = "DISCARDED"
    const third = await recordEhrImport(db, asClinician)
    expect(third.created).toBe(true)
    expect(db.imports).toHaveLength(3)
  })

  it("stages a fresh copy when the waiting one has expired", async () => {
    const db = client()
    const payload = canonical({ weightKg: 80 })
    const asClinician = { ...base, canonical: payload, restageFor: "user:u-1", reuseOnlyWhilePending: true }

    await recordEhrImport(db, asClinician)
    db.imports[0].expiresAt = new Date(NOW.getTime() - 1)

    expect((await recordEhrImport(db, asClinician)).created).toBe(true)
  })

  // A case's own scope keeps its reviewed copy: that copy is the record of
  // what the clinician refused, and a refusal is not offered again.
  it("keeps reusing a reviewed copy within a case", async () => {
    const db = client()
    const payload = canonical({ weightKg: 80 })

    const first = await recordEhrImport(db, { ...base, canonical: payload, restageFor: "case-a" })
    db.imports[0].status = "REVIEWED"

    expect(await recordEhrImport(db, { ...base, canonical: payload, restageFor: "case-a" }))
      .toEqual({ id: first.id, created: false })
  })

  // The delivery path passes no scope and keeps the old behaviour exactly.
  it("still deduplicates a delivery that names no case", async () => {
    const db = client()
    const payload = canonical({ weightKg: 80 })

    const first = await recordEhrImport(db, { ...base, canonical: payload })
    const second = await recordEhrImport(db, { ...base, canonical: payload })

    expect(second).toEqual({ id: first.id, created: false })
    expect(db.imports).toHaveLength(1)
  })

  it("keys on what the message says, not what the sender calls it", async () => {
    // Same content, different filename or HL7 control id: still one import.
    expect(ehrPayloadHash(canonical({ weightKg: 80 }, "file-a.json")))
      .toBe(ehrPayloadHash(canonical({ weightKg: 80 }, "MSG-00042")))
  })

  it("treats genuinely different content as a new import", async () => {
    const db = client()
    await recordEhrImport(db, { ...base, canonical: canonical({ weightKg: 80 }) })
    await recordEhrImport(db, { ...base, canonical: canonical({ weightKg: 81 }) })

    expect(db.imports).toHaveLength(2)
  })
})

describe("finding what is waiting for a patient", () => {
  it("finds it by the number the clinician types, which is never stored", async () => {
    const db = client()
    await recordEhrImport(db, { ...base, canonical: canonical({ weightKg: 80 }) })

    const found = await findPendingEhrImport(db, {
      institutionId: "inst-1", identifier: "42", identifierType: "IZ", now: NOW,
    })

    expect(found?.maskedIdentifier).toBeDefined()
    expect(JSON.stringify(db.imports)).not.toContain('"42"')
  })

  /**
   * How much the match was worth has to outlive the search that made it.
   *
   * The pull happens whenever the message arrives; the review happens when a
   * clinician opens the case, which can be hours later and is certainly after
   * the patient search is gone. So it is stored at write time and read back
   * here, rather than recomputed by anyone.
   */
  it("remembers that the identity was never checked", async () => {
    const db = client()
    await recordEhrImport(db, {
      ...base, canonical: canonical({ weightKg: 80 }), identityUnverified: true,
    })

    expect((await findPendingEhrImport(db, {
      institutionId: "inst-1", identifier: "42", identifierType: "IZ", now: NOW,
    }))?.identityUnverified).toBe(true)
  })

  // A match checked against a configured system says nothing on the review
  // screen, so the default has to be the quiet one.
  /**
   * Which groups failed has to outlive the request that failed them.
   *
   * Same reasoning as the unverified identity: the fetch happens when the
   * message is asked for, the clinician reads the screen later, and by then
   * nothing else remembers that the allergy endpoint returned a 503.
   */
  it("remembers which groups could not be read", async () => {
    const db = client()
    await recordEhrImport(db, {
      ...base, canonical: canonical({ weightKg: 80 }),
      unread: [{ group: "allergies", errorCode: "HTTP_503" }],
    })

    expect((await findPendingEhrImport(db, {
      institutionId: "inst-1", identifier: "42", identifierType: "IZ", now: NOW,
    }))?.unread).toEqual([{ group: "allergies", errorCode: "HTTP_503" }])
  })

  // The common case is that everything was read, and it should not need a row
  // of stored JSON to say so.
  it("says nothing when every group was read", async () => {
    const db = client()
    await recordEhrImport(db, { ...base, canonical: canonical({ weightKg: 80 }) })

    expect((await findPendingEhrImport(db, {
      institutionId: "inst-1", identifier: "42", identifierType: "IZ", now: NOW,
    }))?.unread).toEqual([])
  })

  it("defaults to a verified identity when nothing said otherwise", async () => {
    const db = client()
    await recordEhrImport(db, { ...base, canonical: canonical({ weightKg: 80 }) })

    expect((await findPendingEhrImport(db, {
      institutionId: "inst-1", identifier: "42", identifierType: "IZ", now: NOW,
    }))?.identityUnverified).toBe(false)
  })

  /**
   * The New Year is not a clinical event, and the record number does not know
   * one happened.
   *
   * ИЗ № is scoped to the year it was issued in, but nothing transmits that
   * year -- so the write stamps the year the message arrived and the read has
   * to search the years it could have arrived in. Without the fallback an
   * import staged on 31 December is invisible for the rest of its fortnight,
   * and the clinician is told the hospital holds nothing.
   */
  it("finds an import staged before New Year", async () => {
    const db = client()
    const december = new Date("2026-12-31T09:00:00Z")
    await recordEhrImport(db, {
      ...base, canonical: canonical({ weightKg: 80 }), now: december,
    })

    const found = await findPendingEhrImport(db, {
      institutionId: "inst-1", identifier: "42", identifierType: "IZ",
      now: new Date("2027-01-02T07:30:00Z"),
    })

    expect(found).not.toBeNull()
  })

  // Only as far back as anything can still exist. A third year could match
  // nothing but rows the retention window has already excluded, and every
  // extra scope is another chance to return a different admission's import.
  it("does not reach back past the retention window", async () => {
    const db = client()
    await recordEhrImport(db, {
      ...base, canonical: canonical({ weightKg: 80 }), now: new Date("2025-12-31T09:00:00Z"),
    })

    expect(await findPendingEhrImport(db, {
      institutionId: "inst-1", identifier: "42", identifierType: "IZ",
      now: new Date("2027-01-02T07:30:00Z"),
    })).toBeNull()
  })

  // The reason the order is this year first: the same digits are a different
  // admission each year, and the current one is the patient on the table.
  it("prefers this year's admission over last year's reused number", async () => {
    const db = client()
    await recordEhrImport(db, {
      ...base, canonical: canonical({ weightKg: 60 }), now: new Date("2026-12-31T09:00:00Z"),
    })
    await recordEhrImport(db, {
      ...base, canonical: canonical({ weightKg: 95 }), now: new Date("2027-01-02T06:00:00Z"),
    })

    const found = await findPendingEhrImport(db, {
      institutionId: "inst-1", identifier: "42", identifierType: "IZ",
      now: new Date("2027-01-02T07:30:00Z"),
    })

    const row = db.imports.find(entry => entry.id === found?.id)
    expect(row?.identifierYear).toBe(2027)
  })

  it("does not offer an expired import", async () => {
    // There is no scheduler in the appliance, so expiry is a predicate rather
    // than a job that may or may not have run.
    const db = client()
    await recordEhrImport(db, { ...base, canonical: canonical({ weightKg: 80 }) })

    const later = new Date(NOW.getTime() + 15 * 86_400_000)
    expect(await findPendingEhrImport(db, {
      institutionId: "inst-1", identifier: "42", identifierType: "IZ", now: later,
    })).toBeNull()
  })

  it("does not cross institutions", async () => {
    const db = client()
    await recordEhrImport(db, { ...base, canonical: canonical({ weightKg: 80 }) })

    expect(await findPendingEhrImport(db, {
      institutionId: "inst-2", identifier: "42", identifierType: "IZ", now: NOW,
    })).toBeNull()
  })
})

describe("the plan is rebuilt against the case as it stands", () => {
  async function staged(fields: Record<string, unknown>) {
    const db = client()
    const { id } = await recordEhrImport(db, { ...base, canonical: canonical(fields) })
    return { db, id }
  }

  it("does not re-offer a value the case already has", async () => {
    // The case moves while an import waits. A stored plan would go on offering
    // values that are already there.
    const { db, id } = await staged({ weightKg: 80 })

    const result = await ehrReviewPlanFor(db, {
      importId: id, institutionId: "inst-1", current: { weightKg: 80 }, now: NOW,
    })

    expect(result?.plan.items[0].state).toBe("unchanged")
    expect(result?.plan.preselectedKeys).toEqual([])
  })

  // 1.4.12: an import belongs to the patient, not to one case. An item
  // accepted into one case is still offered to another case of the same
  // patient that does not hold it (1.4.11 hid it from every later case).
  it("still offers an item accepted in another case to a case that does not hold it", async () => {
    const { db, id } = await staged({ weightKg: 80, heightCm: 180 })
    await recordEhrDecisions(db, {
      importId: id, institutionId: "inst-1", acceptedKeys: ["weightKg"], declinedKeys: [], userId: "user-1", now: NOW,
    })

    const secondCase = await ehrReviewPlanFor(db, {
      importId: id, institutionId: "inst-1", current: {}, now: NOW,
    })
    expect(secondCase?.plan.preselectedKeys.sort()).toEqual(["heightCm", "weightKg"])

    const firstCase = await ehrReviewPlanFor(db, {
      importId: id, institutionId: "inst-1", current: { weightKg: 80 }, now: NOW,
    })
    expect(firstCase?.plan.items.find(item => item.itemKey === "weightKg")?.state).toBe("unchanged")
  })

  it("offers it when the case is empty", async () => {
    const { db, id } = await staged({ weightKg: 80 })

    const result = await ehrReviewPlanFor(db, {
      importId: id, institutionId: "inst-1", current: {}, now: NOW,
    })

    expect(result?.plan.preselectedKeys).toEqual(["weightKg"])
  })

  it("offers an age that changes the clinical mode, and applying it asks for the switch (9.13.9)", async () => {
    // Held back until 9.13.9, and unaddable in practice: switching the mode in
    // the form never released it. Through the database round trip too, the
    // age is offered and the client switches the mode before writing it.
    const { db, id } = await staged({ ageYears: 7 })

    const result = await ehrReviewPlanFor(db, {
      importId: id, institutionId: "inst-1", current: {},
      currentClinicalMode: "ADULT", now: NOW,
    })

    expect(result?.plan.items[0].state).toBe("preselected")
    expect(result?.plan.preselectedKeys).toEqual(["ageYears"])
    const applied = applyEhrSelections({
      plan: result!.plan, selectedKeys: result!.plan.preselectedKeys, current: {}, currentClinicalMode: "ADULT",
    })
    expect(applied.modeChange).toBe("PEDIATRIC")
  })

  it("carries a HAPI-shaped pediatric import through mode choice and finalization", async () => {
    // HAPI FHIR values enter the appliance through normalizeEhrImport. This is
    // intentionally the importable part of a complete pre-op: airway and ASA
    // remain the anaesthetist's own judgement and are added below, just as the
    // real review screen requires.
    const { db, id } = await staged({
      ageYears: 7,
      sex: "MALE",
      heightCm: 122,
      weightKg: 24,
      diagnoses: [{ label: "Recurrent tonsillitis" }],
      procedures: [{ label: "Tonsillectomy" }],
      bpSystolic: 106,
      bpDiastolic: 68,
      heartRate: 88,
      respiratoryRate: 20,
    })

    const adultPlan = await ehrReviewPlanFor(db, {
      importId: id, institutionId: "inst-1", current: {},
      currentClinicalMode: "ADULT", now: NOW,
    })
    // Since 9.13.9 the age is offered from an adult case too; taking it
    // switches the case to paediatric mode first.
    expect(adultPlan?.plan.items.find(item => item.itemKey === "ageYears")?.state)
      .toBe("preselected")
    expect(applyEhrSelections({
      plan: adultPlan!.plan, selectedKeys: adultPlan!.plan.preselectedKeys, current: {}, currentClinicalMode: "ADULT",
    }).modeChange).toBe("PEDIATRIC")

    const pediatricPlan = await ehrReviewPlanFor(db, {
      importId: id, institutionId: "inst-1", current: {},
      currentClinicalMode: "PEDIATRIC", now: NOW,
    })
    expect(pediatricPlan?.plan.preselectedKeys).toContain("ageYears")
    const applied = applyEhrSelections({
      plan: pediatricPlan!.plan,
      selectedKeys: pediatricPlan!.plan.preselectedKeys,
      current: {},
      currentClinicalMode: "PEDIATRIC",
    })
    expect(applied.refused).toEqual([])
    expect(applied.patch).toMatchObject({ ageValue: 7, ageUnit: "YEARS", ageYears: 7 })

    const readiness = evaluateCaseFinalization({
      clinicalMode: "PEDIATRIC",
      // The import deliberately does not write clinicalMode. That value lives
      // on Case, and this is the exact shape that used to fail at finalization.
      preop: { ...applied.patch, mallampati: "II", asaScore: "II" },
      intraop: {
        startedAt: new Date("2026-09-02T07:30:00Z"),
        endedAt: new Date("2026-09-02T09:05:00Z"),
        timezone: "Europe/Sofia",
        techniques: ["GENERAL"],
      },
      postop: {
        stewardConsciousness: 2, stewardAirway: 2, stewardMovement: 2,
        disposition: "WARD",
      },
    })
    expect(readiness.valid).toBe(true)
    expect(readiness.issues.filter(issue => issue.severity === "error")).toEqual([])
  })

  it("rebuilds tag and lab shapes, not just scalars", async () => {
    const { db, id } = await staged({
      diagnoses: [{ code: "K35", label: "Acute appendicitis" }],
      labResults: [{ test: "Haemoglobin (Hb)", unit: "g/L", value: "89", takenAt: "2026-09-01T08:00:00Z" }],
    })

    const result = await ehrReviewPlanFor(db, {
      importId: id, institutionId: "inst-1", current: {}, now: NOW,
    })

    expect(result?.plan.preselectedKeys.sort()).toEqual([
      "diagnoses|k35",
      "labResults|haemoglobin (hb)|2026-09-01T08:00:00.000Z|89",
    ])
  })

  it("will not build a plan for another institution's import", async () => {
    const { db, id } = await staged({ weightKg: 80 })

    expect(await ehrReviewPlanFor(db, {
      importId: id, institutionId: "inst-2", current: {}, now: NOW,
    })).toBeNull()
  })
})

describe("a refusal outlives the message it arrived in", () => {
  it("is not offered again by a later import", async () => {
    // Re-proposing a diagnosis somebody rejected last week, because it came in
    // a different file this week, is what teaches people to tick without
    // reading — the one failure that makes the review worthless.
    const db = client()
    const first = await recordEhrImport(db, {
      ...base, canonical: canonical({ diagnoses: [{ code: "K35", label: "Acute appendicitis" }] }),
    })
    await recordEhrDecisions(db, {
      importId: first.id, institutionId: "inst-1",
      acceptedKeys: [], declinedKeys: ["diagnoses|k35"], userId: "user-1", now: NOW,
    })

    const second = await recordEhrImport(db, {
      ...base,
      canonical: canonical({ diagnoses: [{ code: "K35", label: "Acute appendicitis (relabelled)" }] }),
    })
    const result = await ehrReviewPlanFor(db, {
      importId: second.id, institutionId: "inst-1", current: {}, now: NOW,
    })

    expect(result?.plan.items[0].state).toBe("declined")
    expect(result?.plan.preselectedKeys).toEqual([])
  })

  it("does not silence a different item in the same message", async () => {
    const db = client()
    const { id } = await recordEhrImport(db, {
      ...base,
      canonical: canonical({
        diagnoses: [
          { code: "K35", label: "Acute appendicitis" },
          { code: "I10", label: "Hypertension" },
        ],
      }),
    })
    await recordEhrDecisions(db, {
      importId: id, institutionId: "inst-1",
      acceptedKeys: [], declinedKeys: ["diagnoses|k35"], userId: "user-1", now: NOW,
    })

    const result = await ehrReviewPlanFor(db, {
      importId: id, institutionId: "inst-1", current: {}, now: NOW,
    })

    expect(result?.plan.preselectedKeys).toEqual(["diagnoses|i10"])
  })
})

describe("recording a decision writes nothing clinical", () => {
  it("marks fields decided and leaves the case alone", async () => {
    // The accepted values reach the record through the ordinary case PATCH by
    // the clinician. This only stops them being offered again.
    const db = client()
    const { id } = await recordEhrImport(db, {
      ...base, canonical: canonical({ weightKg: 80, heightCm: 175 }),
    })

    const result = await recordEhrDecisions(db, {
      importId: id, institutionId: "inst-1",
      acceptedKeys: ["weightKg"], declinedKeys: ["heightCm"], userId: "user-1", now: NOW,
    })

    expect(result).toEqual({ accepted: 1, declined: 1, closed: true })
    expect(db.fields.map(f => f.status).sort()).toEqual(["ACCEPTED", "REJECTED"])
  })

  it("keeps the import open while anything is still undecided", async () => {
    // A clinician who takes two values now must find the rest still waiting.
    const db = client()
    const { id } = await recordEhrImport(db, {
      ...base, canonical: canonical({ weightKg: 80, heightCm: 175 }),
    })

    const result = await recordEhrDecisions(db, {
      importId: id, institutionId: "inst-1",
      acceptedKeys: ["weightKg"], declinedKeys: [], userId: "user-1", now: NOW,
    })

    expect(result.closed).toBe(false)
    expect(db.imports[0].status).toBe("PENDING")
  })

  it("closes the import once nothing is left", async () => {
    const db = client()
    const { id } = await recordEhrImport(db, { ...base, canonical: canonical({ weightKg: 80 }) })

    await recordEhrDecisions(db, {
      importId: id, institutionId: "inst-1",
      acceptedKeys: ["weightKg"], declinedKeys: [], userId: "user-1", now: NOW,
    })

    expect(db.imports[0].status).toBe("REVIEWED")
    expect(db.imports[0].reviewedById).toBe("user-1")
  })

  it("refuses an import belonging to another institution", async () => {
    const db = client()
    const { id } = await recordEhrImport(db, { ...base, canonical: canonical({ weightKg: 80 }) })

    await expect(recordEhrDecisions(db, {
      importId: id, institutionId: "inst-2",
      acceptedKeys: ["weightKg"], declinedKeys: [], userId: "user-1", now: NOW,
    })).rejects.toThrow("EHR_IMPORT_NOT_FOUND")
  })

  it("lets a failure between the patch and the decision heal itself", async () => {
    // The client applies the patch first, then records. If it dies in between,
    // the import stays PENDING and the same proposal is shown again — but the
    // value is now in the case, so it comes back `unchanged` and disappears on
    // its own. The reverse order would record a decision for a value that
    // never landed, which is silent clinical data loss.
    const db = client()
    const { id } = await recordEhrImport(db, { ...base, canonical: canonical({ weightKg: 80 }) })

    // Patch applied, decision never recorded.
    const result = await ehrReviewPlanFor(db, {
      importId: id, institutionId: "inst-1", current: { weightKg: 80 }, now: NOW,
    })

    expect(db.imports[0].status).toBe("PENDING")
    expect(result?.plan.items[0].state).toBe("unchanged")
    expect(result?.plan.preselectedKeys).toEqual([])
  })
})

/**
 * A refusal is a one-way door.
 *
 * The whole review screen rests on "a rejected item is not offered again" --
 * re-proposing something a clinician already threw out is what teaches people
 * to accept without reading. Nothing checked that an item was still undecided
 * before writing to it, so a repeated or stale request could turn a refusal
 * back into an acceptance and overwrite who decided it and when.
 */
describe("decisions, once made", () => {
  it("cannot be turned back into an acceptance", async () => {
    const db = client()
    // Two items on purpose. Deciding the only one closes the import, and a
    // closed import correctly accepts no further decisions -- which would
    // pass this test for the wrong reason and prove nothing about the guard.
    const { id } = await recordEhrImport(db, {
      ...base,
      canonical: canonical({
        diagnoses: [
          { code: "K35", label: "Acute appendicitis" },
          { code: "I10", label: "Hypertension" },
        ],
      }),
    })
    const itemKey = "diagnoses|k35"

    await recordEhrDecisions(db, {
      importId: id, institutionId: "inst-1",
      acceptedKeys: [], declinedKeys: [itemKey], userId: "u1", now: NOW,
    })
    const second = await recordEhrDecisions(db, {
      importId: id, institutionId: "inst-1",
      acceptedKeys: [itemKey], declinedKeys: [], userId: "u2", now: NOW,
    })

    const refused = db.fields.find(field => field.itemKey === itemKey)
    expect(second.accepted).toBe(0)
    expect(refused?.status).toBe("REJECTED")
    expect(refused?.decidedById).toBe("u1")
  })

  // Every other reader of an import requires it open and unexpired. Writing a
  // decision into a review nobody can still see is not a decision.
  it("cannot be recorded against an expired import", async () => {
    const db = client()
    const { id } = await recordEhrImport(db, {
      ...base, canonical: canonical({ weightKg: 80 }), now: NOW,
    })
    const itemKey = db.fields[0].itemKey as string
    const later = new Date(NOW.getTime() + 15 * 86_400_000)

    await expect(recordEhrDecisions(db, {
      importId: id, institutionId: "inst-1",
      acceptedKeys: [itemKey], declinedKeys: [], userId: "u1", now: later,
    })).rejects.toThrow()
  })
})

/**
 * ИЗ № is reused, so "the same number" is not "the same patient".
 *
 * A refusal recorded against last year's number 42 was suppressing an item
 * proposed for this year's number 42 — a different admission, and in general a
 * different person. The item was not shown as declined for review; it was not
 * offered at all, so the clinician had no way to know something had been
 * withheld from them.
 *
 * Re-offering an item the same patient rejected in December costs one click.
 * Withholding an allergy costs more than that, which is why this errs towards
 * showing it.
 */
describe("a refusal does not cross the New Year onto a different patient", () => {
  it("does not suppress an item for a reused ИЗ number from the previous year", async () => {
    const db = client()

    // Last year's patient, refusing a diagnosis under last year's scope.
    const lastYear = await recordEhrImport(db, {
      ...base,
      now: new Date("2025-12-20T09:00:00Z"),
      canonical: canonical({ diagnoses: [{ code: "K35", label: "Acute appendicitis" }] }),
    })
    await recordEhrDecisions(db, {
      importId: lastYear.id, institutionId: "inst-1",
      acceptedKeys: [], declinedKeys: ["diagnoses|k35"], userId: "user-1",
      now: new Date("2025-12-20T09:00:00Z"),
    })

    // This year's admission carrying the same number, and the same code.
    const thisYear = await recordEhrImport(db, {
      ...base,
      now: NOW,
      canonical: canonical({ diagnoses: [{ code: "K35", label: "Acute appendicitis (this year)" }] }),
    })

    const result = await ehrReviewPlanFor(db, {
      importId: thisYear.id,
      institutionId: "inst-1",
      current: {},
      now: NOW,
      // The route supplies both scopes, exactly as it does in production.
      identifierHashes: importIdentityCandidates("inst-1", "IZ", "42", NOW)
        .map(candidate => candidate.identifierHash),
    })

    expect(result?.plan.items[0].state).not.toBe("declined")
    expect(result?.plan.preselectedKeys).toEqual(["diagnoses|k35"])
  })

  it("still carries a refusal forward within the same scope", async () => {
    // The behaviour the cross-year span was protecting, which must survive.
    const db = client()
    const first = await recordEhrImport(db, {
      ...base, canonical: canonical({ diagnoses: [{ code: "K35", label: "Acute appendicitis" }] }),
    })
    await recordEhrDecisions(db, {
      importId: first.id, institutionId: "inst-1",
      acceptedKeys: [], declinedKeys: ["diagnoses|k35"], userId: "user-1", now: NOW,
    })
    const second = await recordEhrImport(db, {
      ...base,
      canonical: canonical({ diagnoses: [{ code: "K35", label: "Acute appendicitis (later)" }] }),
    })

    const result = await ehrReviewPlanFor(db, {
      importId: second.id, institutionId: "inst-1", current: {}, now: NOW,
    })

    expect(result?.plan.items[0].state).toBe("declined")
  })
})

describe("the ЕГН the hospital system holds (Hospital 1.15)", () => {
  process.env.HOSPITAL_PATIENT_ENCRYPTION_KEY ??= Buffer.alloc(32, 2).toString("base64")
  const EGN = "7503169269"

  async function stagedWith(nationalId: string | null) {
    const db = client()
    const { id } = await recordEhrImport(db, { ...base, canonical: canonical({ weightKg: 80 }), ...(nationalId ? { nationalId } : {}) })
    return { db, id }
  }

  it("is staged sealed, as an item of its own, and not in the clinical fields or the stored payload", async () => {
    const { db } = await stagedWith(EGN)
    const identity = db.fields.filter(row => row.section === "identity")
    expect(identity).toHaveLength(1)
    expect(identity[0]).toMatchObject({ itemKey: "identity:nationalId", fieldKey: "nationalId" })
    expect(JSON.stringify(db.fields)).not.toContain(EGN)
    expect(JSON.stringify(db.imports)).not.toContain(EGN)
    expect(db.fields.filter(row => row.section === "preop").map(row => row.fieldKey)).toEqual(["weightKg"])
  })

  it("does not change what is staged for a hospital that sends none, nor stage a number that is not an ЕГН", async () => {
    const none = await stagedWith(null)
    expect(none.db.fields.some(row => row.section === "identity")).toBe(false)
    const invalid = await stagedWith("7503169260")
    expect(invalid.db.fields.some(row => row.section === "identity")).toBe(false)
  })

  it("adds the number to the waiting import when the same record comes again with it (review of 1.15)", async () => {
    const db = client()
    const payload = canonical({ weightKg: 80 })
    const first = await recordEhrImport(db, { ...base, canonical: payload })
    expect(db.fields.some(row => row.section === "identity")).toBe(false)
    const again = await recordEhrImport(db, { ...base, canonical: payload, nationalId: EGN })
    expect(again.id).toBe(first.id)
    expect(db.fields.filter(row => row.section === "identity" && row.importId === first.id)).toHaveLength(1)
    // A third time adds nothing more.
    await recordEhrImport(db, { ...base, canonical: payload, nationalId: EGN })
    expect(db.fields.filter(row => row.section === "identity")).toHaveLength(1)
  })

  it("does not change the payload hash: the same record redelivered, with or without the number, is one import", async () => {
    const without = await stagedWith(null)
    const withNumber = await stagedWith(EGN)
    expect(withNumber.db.imports[0]!.payloadHash).toBe(without.db.imports[0]!.payloadHash)
  })

  it("is offered beside the review, masked, and stays out of the plan", async () => {
    const { db, id } = await stagedWith(EGN)
    const built = await ehrReviewPlanFor(db, { importId: id, institutionId: "inst-1", current: {}, now: NOW })
    expect(built?.nationalId).toEqual({ itemKey: "identity:nationalId", masked: expect.stringMatching(/^75\*+69$/) })
    expect(JSON.stringify(built)).not.toContain(EGN)
    expect(built?.plan.items.map(item => item.itemKey)).toEqual(["weightKg"])
  })

  it("is no longer offered once decided, and a decision on it is recorded like any other", async () => {
    const { db, id } = await stagedWith(EGN)
    await recordEhrDecisions(db, { importId: id, institutionId: "inst-1", acceptedKeys: ["identity:nationalId"], declinedKeys: [], userId: "u1", now: NOW })
    expect(db.fields.find(row => row.section === "identity")).toMatchObject({ status: "ACCEPTED", decidedById: "u1" })
    const built = await ehrReviewPlanFor(db, { importId: id, institutionId: "inst-1", current: {}, now: NOW })
    expect(built?.nationalId).toBeNull()
  })
})
