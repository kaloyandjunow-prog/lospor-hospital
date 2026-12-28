import { PREOP_ANSWER_REFUSED, PreopContractError, populationForMode, preopContractBlockedKeys, preparePreopProfile, savePreopAnswers, savePreopOrders } from "@/lib/preop/service"
import { refuseIfNotAllowed } from "@/lib/nurse-access"
import { preopVitalsRequirement } from "@/lib/preop/sections"
import { NextRequest, NextResponse, after } from "next/server"
import { getAuthUser } from "@/lib/mobile-auth"
import { prisma } from "@/lib/prisma"
import type { Prisma } from "@/generated/prisma/client"
import { mapPreop, mapIntraop, mapPostop } from "./_mappers"
import { logAudit } from "@/lib/audit"
import { preopSchema, intraopSchema, postopSchema } from "@/lib/schemas/case"
import { parseLenient, type RejectedField } from "@/lib/lenient-parse"
import { checkClinicalPayloadPII, piiErrorBody } from "@/lib/clinical-pii"
import { syncCaseRelationalLockedSafe } from "@/lib/relational-sync"
import { caseCapabilitiesForUser, caseReadWhereForUser } from "@/lib/access-control"
import { caseVisibilityCapabilityState, isHospitalWideCaseViewer } from "@/lib/hospital/case-visibility"
import { generateCaseCode, isPrismaUniqueError } from "@/lib/case-code"
import { corsHeaders } from "@/lib/cors"
import { resolvePatientIdentity, resolvePatientLink } from "@/lib/hospital/patient-link"
import { isValidNationalId } from "@/lib/hospital/patient-identity"
import { izYearFor } from "@/lib/hospital/iz-year"
import { patientIdentifierCapabilityState } from "@/lib/hospital/patient-identifier-policy"
import { z } from "zod"
import { emitStatusEvent } from "@/lib/hospital/status-events"
import { decidePediatricWrite } from "@/lib/pediatric-mode"
import { withDirectTransaction } from "@/lib/clinical-transaction"
import { dashboardCaseCounts } from "@/lib/dashboard-case-counts"
import { evaluateCaseFinalization } from "@lospor/core/clinical-validation"
import { findCasesByPriority } from "@/lib/priority-case-list"
import { plannedProcedureAsChosen } from "@lospor/core/procedure-codes"
import { caseTheatreView } from "@lospor/core/operating-theatres"
import { operatingTheatresEnabled } from "@/lib/operating-theatres"
import { admissionNumberVisible, patientDisplayOf, patientDisplaySelect, patientReferenceOf, patientReferenceSelect } from "@/lib/hospital/patient-display"
import { logCaseStaff } from "@/lib/case-staff-log"
import { caseSearchKeys } from "@/lib/case-search-keys"

const CORS = (req: NextRequest) => corsHeaders(req)

export async function OPTIONS(req: NextRequest) {
  return new NextResponse(null, { status: 204, headers: CORS(req) })
}

async function findIdempotentCase(userId: string, idempotencyKey: string) {
  return prisma.case.findFirst({
    where: { createdById: userId, clientDraftId: idempotencyKey },
    select: {
      id: true,
      caseCode: true,
      patientLink: { select: patientReferenceSelect },
      preop: { select: { updatedAt: true, syncRevision: true } },
    },
  })
}


export async function POST(req: NextRequest) {
  const user = await getAuthUser(req)
  const nurseRefusal = refuseIfNotAllowed(user, "CREATE_CASE")
  if (nurseRefusal) return nurseRefusal
  if (!user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const userId = user.id

  // An offline mobile draft is permanently bound to the account and hospital
  // under which it was recorded. If that clinician is transferred while the
  // device is offline, silently creating it in their new hospital is a
  // wrong-institution clinical write. Hospital mobile clients must echo the
  // immutable draft institution; Web sessions do not create offline drafts.
  if (
    process.env.LOSPOR_DEPLOYMENT_MODE === "hospital"
    && req.headers.get("x-lospor-client") === "mobile"
  ) {
    const expectedInstitutionId = req.headers.get("x-lospor-expected-institution")
    if (!expectedInstitutionId || expectedInstitutionId !== user.institutionId) {
      return NextResponse.json({
        error: "Your hospital context changed. Sign in again before syncing this draft.",
        code: "INSTITUTION_CONTEXT_CHANGED",
      }, { status: 409 })
    }
  }

  try {
    const body = await req.json()
    if (!body.preop) return NextResponse.json({ error: "preop required" }, { status: 400 })

    // Idempotency: mobile sends X-Idempotency-Key (= localDraftId) on case creation.
    // If we find an existing case with this key, return it without creating a duplicate.
    const idempotencyKey = req.headers.get("x-idempotency-key")
    if (idempotencyKey) {
      const existing = await findIdempotentCase(userId, idempotencyKey)
      if (existing) {
        return NextResponse.json({
          id: existing.id,
          caseCode: existing.caseCode,
          patientReference: patientReferenceOf(existing.patientLink),
          patientDisplay: (await admissionNumberVisible(prisma)) ? patientDisplayOf(existing.patientLink) : null,
          preopUpdatedAt: existing.preop?.updatedAt,
          preopRevision: existing.preop?.syncRevision,
        }, { status: 200 })
      }
    }

    // Lenient, exactly like PATCH. Creating a case is an autosave-style partial
    // write — the first draft save — and it used to be strict: one out-of-range
    // value (a height still being dragged past 12 cm) threw, the whole request
    // 400'd, and no case row was written at all. With no case id there was no
    // draft to return to, so leaving the screen destroyed the entire assessment.
    // Now the offending field is dropped and named, and everything else is kept.
    //
    // Finalising a case still uses a strict parse — that is where completeness
    // has to be enforced.
    const rejectedFields: RejectedField[] = []
    const takeRejected = (section: "preop" | "intraop" | "postop", rejected: RejectedField[]) => {
      // Prefix the section so one client mapper handles POST and PATCH alike.
      for (const r of rejected) rejectedFields.push({ ...r, path: `${section}.${r.path}` })
    }

    const preopParsed = parseLenient(preopSchema, body.preop)
    takeRejected("preop", preopParsed.rejected)
    const preop = preopParsed.value
    const clinicalMode = body.clinicalMode === "PEDIATRIC"
      ? "PEDIATRIC"
      : body.clinicalMode == null || body.clinicalMode === "ADULT"
        ? "ADULT"
        : null
    if (!clinicalMode) {
      return NextResponse.json({ error: "Invalid clinical mode" }, { status: 400 })
    }
    const pediatricDecision = decidePediatricWrite({
      clinicalMode,
      preop,
      clientVersion: req.headers.get("x-lospor-client-version"),
      enforceAgeDecision: true,
      allowIncompleteAge: true,
    })
    if (!pediatricDecision.allowed) {
      return NextResponse.json({
        error: pediatricDecision.code,
        ...pediatricDecision,
      }, { status: pediatricDecision.status })
    }
    const mappedPreop = { ...preop, clinicalMode: pediatricDecision.clinicalMode }

    let intraop: z.infer<typeof intraopSchema> | undefined
    if (body.intraop) {
      const p = parseLenient(intraopSchema, body.intraop)
      takeRejected("intraop", p.rejected)
      intraop = p.value
    }

    let postop: z.infer<typeof postopSchema> | undefined
    if (body.postop) {
      const p = parseLenient(postopSchema, body.postop)
      takeRejected("postop", p.rejected)
      postop = p.value
    }

    if (rejectedFields.length) {
      console.warn("[POST /api/cases] REJECTED_FIELDS")
    }

    const piiError = checkClinicalPayloadPII({ preop, intraop, postop, notes: body.notes })
    if (piiError) {
      // reasonCode, not reason: assertSafeAuditDetail rejects the latter, and
      // logAudit swallows the throw -- so this security record was being
      // dropped every time, leaving no trace that a PII block had happened.
      // The value is the bounded PiiReason enum, never free text or the
      // offending content, so it is safe to keep once the key permits it.
      after(() => logAudit(userId, "PII_BLOCKED", "new", { field: piiError.field, reasonCode: piiError.reason }))
      return NextResponse.json(piiErrorBody(piiError), { status: 400 })
    }

    // Finalize's whole gate, not postop's part of it. Postop completeness
    // alone let a case created with a complete postop but an empty
    // preoperative assessment -- or none at all -- open directly into
    // AWAITING_REVIEW, start the 30-minute closure countdown, and then be
    // refused by finalization for the preop and intraop it never had.
    //
    // Evaluated on the mapped payload rather than a DB round-trip because
    // there is no row yet: for a brand-new case the payload IS the record.
    // evaluateCaseReadiness covers the same ground for every later transition,
    // where a row does exist.
    const readyToClose = postop
      ? evaluateCaseFinalization({
          clinicalMode: pediatricDecision.clinicalMode,
          preop: mapPreop(mappedPreop),
          intraop: intraop ? mapIntraop(intraop) : null,
          postop: mapPostop(postop),
          preopVitals: await preopVitalsRequirement(prisma, populationForMode(pediatricDecision.clinicalMode)),
        }).valid
      : false
    const status = readyToClose ? "AWAITING_REVIEW" : intraop ? "IN_PROGRESS" : "DRAFT"
    // The rare direct-create-with-postop path is still a genuine transition
    // into AWAITING_REVIEW -- see the same anchor set in PATCH /cases/:id.
    const awaitingReviewAt = status === "AWAITING_REVIEW" ? new Date() : null

    const patientNumber = body.patientNumber
    if (patientNumber != null && typeof patientNumber !== "string") {
      return NextResponse.json({ error: "patientNumber must be a string" }, { status: 400 })
    }
    const patientNumberRequired = process.env.HOSPITAL_REQUIRE_PATIENT_NUMBER === "true"
    if (patientNumberRequired && (!patientNumber || !patientNumber.trim())) {
      return NextResponse.json({ error: "Patient number is required" }, { status: 400 })
    }
    // The ИЗ № year the clinician chose in the first 60 days of the year
    // (1.9.2). Left out, the case is filed under this year, as before.
    const recordYear = izYearFor(body.patientNumberYear, new Date())
    if (!recordYear.ok) {
      return NextResponse.json({ error: "Invalid request", code: "INVALID_PATIENT_NUMBER_YEAR" }, { status: 400 })
    }
    if (patientNumber && !user.institutionId) {
      return NextResponse.json({
        error: "An institution is required before a patient number can be linked",
      }, { status: 400 })
    }
    // ЕГН, when the clinician gives one: the person behind this admission. It
    // is what joins the same patient's admissions across years; the record
    // number alone restarts every January.
    const rawNationalId = body.patientNationalId
    if (rawNationalId != null && typeof rawNationalId !== "string") {
      return NextResponse.json({ error: "Invalid request", code: "INVALID_EGN" }, { status: 400 })
    }
    const nationalId = typeof rawNationalId === "string" && rawNationalId.trim() ? rawNationalId.replace(/\s+/g, "") : null
    // ЕГН unless the clinician says it is an ЛНЧ (a foreigner's number: no date in it, a different check digit).
    const rawKind = body.patientNationalIdType
    if (rawKind != null && rawKind !== "EGN" && rawKind !== "LNCH") {
      return NextResponse.json({ error: "Invalid request", code: "INVALID_NATIONAL_ID_TYPE" }, { status: 400 })
    }
    const nationalIdType: "EGN" | "LNCH" = rawKind === "LNCH" ? "LNCH" : "EGN"
    if (nationalId) {
      if (!patientNumber?.trim()) {
        return NextResponse.json({ error: "Invalid request", code: "NO_PATIENT_NUMBER" }, { status: 400 })
      }
      if (!isValidNationalId(nationalId, nationalIdType)) {
        return NextResponse.json({ error: "Invalid request", code: nationalIdType === "LNCH" ? "INVALID_LNCH" : "INVALID_EGN" }, { status: 400 })
      }
      if (!(await patientIdentifierCapabilityState(prisma)).egnPermitted) {
        return NextResponse.json({ error: "Forbidden", code: "EGN_DISABLED_BY_POLICY" }, { status: 403 })
      }
    }

    // One-off catalogue and profile setup happens here, outside the case
    // transaction, so a first save never spends that transaction on it.
    await preparePreopProfile(prisma, userId)
    let caseRecord
    for (let attempt = 0; ; attempt++) {
      try {
        // The encrypted identifier, the case and its preop answer rows are one
        // clinical write. A failed case create must never leave an
        // identifiable orphan row, and answers given before the case existed
        // (a draft saved before its patient number) are otherwise never
        // written: the next save sends only what changed, and would record
        // them as unanswered.
        caseRecord = await withDirectTransaction(async tx => {
          const patientReference = patientNumber && user.institutionId
            ? nationalId
              ? (await resolvePatientIdentity(tx, user.institutionId, { recordNumber: patientNumber, nationalId, nationalIdType, recordYear: recordYear.year }, userId)).admission
              : await resolvePatientLink(tx, user.institutionId, patientNumber, userId, "IZ", new Date(), recordYear.year)
            : null
          const created = await tx.case.create({
            data: {
              clinicalMode: pediatricDecision.clinicalMode,
              clinicalRulesVersion: pediatricDecision.clinicalRulesVersion,
              userId,
              createdById: userId,
              status,
              awaitingReviewAt,
              institutionId: user.institutionId ?? null,
              patientLinkId: patientReference?.id ?? null,
              caseCode: await generateCaseCode(userId, tx),
              ...(idempotencyKey ? { clientDraftId: idempotencyKey } : {}),
              preop: { create: { ...mapPreop(mappedPreop), syncRevision: 1 } },
              ...(intraop ? { intraop: { create: { ...mapIntraop(intraop), syncRevision: 1 } } } : {}),
              ...(postop  ? { postop:  { create: { ...mapPostop(postop), syncRevision: 1 } } } : {}),
            },
            include: {
              patientLink: { select: patientReferenceSelect },
              preop: { select: { id: true, updatedAt: true, syncRevision: true } },
            },
          })
          await logCaseStaff(tx, [{ caseId: created.id, userId, kind: "DOCTOR", action: "JOINED", reason: "CREATED", byUserId: userId }])
          if (created.preop) {
            await savePreopAnswers(tx, {
              caseId: created.id,
              preopId: created.preop.id,
              actorId: userId,
              preop: mappedPreop as Record<string, unknown>,
              answers: (mappedPreop as Record<string, unknown>).preopAnswers as never,
              clinicalMode: pediatricDecision.clinicalMode,
            })
            await savePreopOrders(tx, {
              caseId: created.id,
              preopId: created.preop.id,
              actorId: userId,
              clinicalMode: pediatricDecision.clinicalMode,
              wardOrders: (mappedPreop as Record<string, unknown>).preopWardOrders as never,
              medicationInstructions: (mappedPreop as Record<string, unknown>).preopMedicationInstructions as never,
              premedicationOrders: (mappedPreop as Record<string, unknown>).preopPremedicationOrders as never,
            })
          }
          return created
        })
        break
      } catch (e: unknown) {
        if (idempotencyKey && isPrismaUniqueError(e, "clientDraftId")) {
          const existing = await findIdempotentCase(userId, idempotencyKey)
          if (existing) {
            return NextResponse.json({
              id: existing.id,
              caseCode: existing.caseCode,
              patientReference: patientReferenceOf(existing.patientLink),
              patientDisplay: (await admissionNumberVisible(prisma)) ? patientDisplayOf(existing.patientLink) : null,
              preopUpdatedAt: existing.preop?.updatedAt,
              preopRevision: existing.preop?.syncRevision,
            }, { status: 200 })
          }
        }
        // Concurrent requests can compute the same next caseCode — retry with a
        // freshly-generated one rather than failing the whole create.
        if (isPrismaUniqueError(e, "caseCode") && attempt < 4) continue
        throw e
      }
    }

    after(() => logAudit(userId, "CASE_CREATE", caseRecord.id))
    after(() => syncCaseRelationalLockedSafe(caseRecord.id, userId))
    return NextResponse.json({
      id: caseRecord.id,
      clinicalMode: pediatricDecision.clinicalMode,
      clinicalRulesVersion: pediatricDecision.clinicalRulesVersion,
      caseCode: caseRecord.caseCode,
      patientReference: patientReferenceOf(caseRecord.patientLink),
      // The same display the detail route sends, so the header reads the same before and after the case is reopened.
      patientDisplay: (await admissionNumberVisible(prisma)) ? patientDisplayOf(caseRecord.patientLink) : null,
      preopUpdatedAt: caseRecord.preop?.updatedAt,
      preopRevision: caseRecord.preop?.syncRevision,
      ...(rejectedFields.length ? { rejectedFields } : {}),
    }, { status: 201 })
  } catch (err) {
    if (err instanceof z.ZodError) return NextResponse.json({ error: "Invalid request" }, { status: 400 })
    if (err instanceof PreopContractError) {
      const blockedKeys = preopContractBlockedKeys(err)
      if (!blockedKeys) return NextResponse.json({ error: err.code }, { status: 500 })
      return NextResponse.json({
        error: err.code, code: PREOP_ANSWER_REFUSED, reason: err.code,
        field: blockedKeys[0], blockedKeys, details: err.details,
      }, { status: 400 })
    }
    console.error("[POST /api/cases] CASE_CREATE_FAILED")
    void emitStatusEvent("CLINICAL_WRITE_FAILED", { operation: "case-create" })
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function GET(req: NextRequest) {
  const user = await getAuthUser(req)
  if (!user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const url = new URL(req.url)
  const caseVisibilityEnabled = (await caseVisibilityCapabilityState()).enabled
  const baseWhere = await caseReadWhereForUser(user, undefined, caseVisibilityEnabled)
  // The dashboard's filters (10.0.0): by operating theatre ("none" for cases
  // without one) and by the anaesthesiologist the case is assigned to. Applied
  // here, so the counts and pages describe the filtered list.
  const theatreFilter = url.searchParams.get("theatre")?.slice(0, 64) || null
  const assigneeFilter = url.searchParams.get("assignee")?.slice(0, 64) || null
  const filters: Prisma.CaseWhereInput[] = [
    ...(theatreFilter ? [{ operatingTheatreId: theatreFilter === "none" ? null : theatreFilter }] : []),
    ...(assigneeFilter ? [{ userId: assigneeFilter }] : []),
  ]
  const where: Prisma.CaseWhereInput = filters.length ? { AND: [baseWhere, ...filters] } : baseWhere

  // Item 28: Pagination — accept optional ?skip and ?take; cap take at 200 per request
  const skipRaw = Number(url.searchParams.get("skip") ?? "0")
  // Math.trunc, not just Math.max: a fractional skip/take (e.g. "1.5" from a
  // hand-built query string) is finite and would otherwise reach Prisma
  // unrounded, which rejects a non-integer skip/take with a 500.
  const skip = Number.isFinite(skipRaw) ? Math.trunc(Math.max(0, skipRaw)) : 0
  const takeRaw = Number(url.searchParams.get("take") ?? "50")
  // Number("abc") is NaN, and Math.min/max propagate it straight into Prisma,
  // which throws — a 500 from a malformed query string.
  const take = Number.isFinite(takeRaw) ? Math.trunc(Math.min(200, Math.max(1, takeRaw))) : 50

  const include = {
    preop:  { select: { diagnosis: true, plannedProcedure: true, diagnosesJson: true, proceduresJson: true, procedureUndetermined: true, ageYears: true, ageValue: true, ageUnit: true, sex: true, asaScore: true } },
    postop: { select: { disposition: true, aldreteTotal: true } },
    intraop: { select: { monthYear: true, durationMinutes: true, endTime: true, startedAt: true, endedAt: true, startTime: true } },
    operatingTheatre: { select: { name: true } },
    user: { select: { name: true } },
    patientLink: { select: { maskedIdentifier: true, ...patientDisplaySelect } },
    // 10.8.0: the case's anaesthesia nurses, for the dashboard row.
    nurses: { select: { userId: true, user: { select: { name: true } } }, orderBy: { assignedAt: "asc" as const } },
    transfers: {
      where: { status: "PENDING" as const },
      // toUserId lets a client tell "a handover addressed to me" apart from
      // "any pending handover on a case I can otherwise see" -- the same
      // distinction dashboardCaseCounts's `handovers` figure now makes.
      select: { id: true, toUserId: true },
      take: 1,
    },
  } satisfies Prisma.CaseInclude

  const [cases, total, counts, theatresOn, showAdmissionNumber] = await Promise.all([
    // Ordered by clinical urgency (AWAITING_REVIEW, IN_PROGRESS, DRAFT,
    // COMPLETE), not creation date or the status enum's own declared order --
    // see priority-case-list.ts. A dashboard capped at `take` rows must never
    // let the case closest to auto-closing scroll off the end behind a pile
    // of drafts or older finished cases.
    findCasesByPriority(
      where,
      include,
      skip,
      take,
      // This clinician's own cases first, for everyone (1.9.2): the ones they
      // hold now, theirs from the start or accepted from a colleague. A case
      // they created and handed on is the colleague's now and waits its turn.
      { userId: user.id },
    ),
    prisma.case.count({ where }),
    dashboardCaseCounts(where, user.id),
    operatingTheatresEnabled(prisma),
    admissionNumberVisible(prisma),
  ])

  return NextResponse.json({
    cases: await Promise.all(cases.map(async record => ({
      ...record,
      // Only the masked reference travels with the case; the full ИЗ № is sent as
      // `patientDisplay`, and only while the site shows it (Status switch, on by default).
      patientLink: record.patientLink ? { id: record.patientLink.id, maskedIdentifier: record.patientLink.maskedIdentifier } : null,
      patientDisplay: showAdmissionNumber ? patientDisplayOf(record.patientLink) : null,
      capabilities: await caseCapabilitiesForUser(user, record, caseVisibilityEnabled),
      preop: record.preop && {
        ...record.preop,
        plannedProcedure: plannedProcedureAsChosen(record.preop),
        // What everyday names are searched by ("сливици"): the operation groups and the diagnosis codes, not the whole tags.
        ...caseSearchKeys(record.preop),
        diagnosesJson: undefined,
        proceduresJson: undefined,
      },
      operatingTheatre: undefined,
      // Off, a case shows no theatre, unless it kept one from its start.
      theatre: theatresOn || record.operatingTheatreName ? caseTheatreView(record) : null,
    }))),
    hospitalWide: isHospitalWideCaseViewer(user, caseVisibilityEnabled),
    total,
    skip,
    take,
    // True counts over the whole accessible set, not derived from the page
    // above: a dashboard stat tile must not read "50" for "today" just
    // because the page happened to be capped at 50.
    counts,
  })
}
