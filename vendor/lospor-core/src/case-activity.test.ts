import { describe, expect, it } from "vitest"
import {
  CASE_ACTIVITY_PALETTE,
  POSTOP_FIELD_SECTION,
  PREOP_FIELD_SECTION,
  caseActivityColourIndexes,
  caseActivityChanged,
  caseActivityEntryLine,
  caseActivityFresh,
  caseActivityInitials,
  caseActivitySectionOfField,
  caseActivitySections,
  caseActivityShortName,
  intraopActivityLaneOf,
  normalizeCaseActivityPolicy,
  normalizeCaseActivitySection,
  splitCaseActivitySection,
  type CaseActivity,
} from "./case-activity"

const base = (overrides: Partial<CaseActivity> = {}): CaseActivity => ({
  enabled: true, you: "me", names: {}, entries: {}, sections: {}, fields: {}, latestAt: "2026-12-12T08:00:00.000Z", ...overrides,
})

describe("the switch", () => {
  it("is off unless switched on", () => {
    expect(normalizeCaseActivityPolicy(null)).toEqual({ enabled: false })
    expect(normalizeCaseActivityPolicy({ enabled: "yes" })).toEqual({ enabled: false })
    expect(normalizeCaseActivityPolicy({ enabled: true })).toEqual({ enabled: true })
  })
})

describe("where a screen is", () => {
  it("accepts a part, or a part and a section, and nothing else", () => {
    expect(normalizeCaseActivitySection("preop:airway")).toBe("preop:airway")
    expect(normalizeCaseActivitySection("intraop")).toBe("intraop")
    expect(normalizeCaseActivitySection("preop:Иван")).toBeNull()
    expect(normalizeCaseActivitySection("summary")).toBeNull()
    expect(normalizeCaseActivitySection("preop:" + "a".repeat(40))).toBeNull()
    expect(splitCaseActivitySection("postop:score")).toEqual({ part: "postop", section: "score" })
  })

  it("puts every entry kind in a lane", () => {
    expect(intraopActivityLaneOf("drug")).toBe("drugs")
    expect(intraopActivityLaneOf("gas_change")).toBe("agents")
    expect(intraopActivityLaneOf("fluid_end")).toBe("fluids")
    expect(intraopActivityLaneOf("complication")).toBe("events")
  })
})

describe("fields by section", () => {
  it("pins the fields to their sections and leaves unknown ones to the part", () => {
    expect(caseActivitySectionOfField("preop", "mallampati")).toBe("preop:airway")
    expect(caseActivitySectionOfField("postop", "aldreteTotal")).toBe("postop:score")
    expect(caseActivitySectionOfField("preop", "somethingNew")).toBe("preop")
  })

  it("uses section keys that are valid sections", () => {
    for (const section of [...Object.values(PREOP_FIELD_SECTION), ...Object.values(POSTOP_FIELD_SECTION)]) {
      expect(normalizeCaseActivitySection(`preop:${section}`)).not.toBeNull()
    }
  })

  it("gives a section its newest change, with the fields that person changed with it", () => {
    const sections = caseActivitySections({
      "preop.mallampati": { by: "maria", at: "2026-12-12T08:40:00.000Z" },
      "preop.mouthOpeningCm": { by: "maria", at: "2026-12-12T08:39:30.000Z" },
      "preop.thyromental": { by: "ivan", at: "2026-12-12T08:30:00.000Z" },
      "preop.asaScore": { by: "ivan", at: "2026-12-12T08:31:00.000Z" },
    })
    expect(sections["preop:airway"]).toEqual({ by: "maria", at: "2026-12-12T08:40:00.000Z", fields: ["mallampati", "mouthOpeningCm"] })
    expect(sections["preop:risk"]).toEqual({ by: "ivan", at: "2026-12-12T08:31:00.000Z", fields: ["asaScore"] })
  })
})

describe("just changed by someone else", () => {
  it("glows nothing on the first answer", () => {
    const next = base({ entries: { a: { addedBy: "maria", addedAt: "2026-12-12T08:00:00.000Z", changedBy: null, changedAt: null } } })
    expect(caseActivityFresh(null, next)).toEqual({ entries: {}, sections: {}, fields: {} })
  })

  it("glows what another person added or changed since, never the reader's own", () => {
    const previous = base({ entries: { old: { addedBy: "maria", addedAt: "2026-12-12T07:50:00.000Z", changedBy: null, changedAt: null } } })
    const next = base({
      latestAt: "2026-12-12T08:01:00.000Z",
      entries: {
        old: { addedBy: "maria", addedAt: "2026-12-12T07:50:00.000Z", changedBy: null, changedAt: null },
        added: { addedBy: "maria", addedAt: "2026-12-12T08:00:30.000Z", changedBy: null, changedAt: null },
        edited: { addedBy: "me", addedAt: "2026-12-12T07:40:00.000Z", changedBy: "georgi", changedAt: "2026-12-12T08:00:40.000Z" },
        mine: { addedBy: "me", addedAt: "2026-12-12T08:00:50.000Z", changedBy: null, changedAt: null },
      },
      fields: {
        "preop.mallampati": { by: "maria", at: "2026-12-12T08:00:45.000Z" },
        "preop.asaScore": { by: "me", at: "2026-12-12T08:00:55.000Z" },
      },
    })
    expect(caseActivityFresh(previous, next)).toEqual({
      entries: { added: "maria", edited: "georgi" },
      sections: { "preop:airway": "maria" },
      fields: { "preop.mallampati": "maria" },
    })
  })
})

describe("the reader's own change on another device (10.18.0)", () => {
  const row = (changedAt: string | null) => ({ addedBy: "me", addedAt: "2026-12-12T07:50:00.000Z", changedBy: changedAt ? "me" : null, changedAt })
  it("is a reason to read the case again, though it never glows", () => {
    const previous = base({ entries: { a: row(null) } })
    for (const entries of [{ a: row(null), b: row(null) }, { a: row("2026-12-12T08:00:10.000Z") }, {}] as Record<string, ReturnType<typeof row>>[]) {
      const next = base({ entries })
      expect(caseActivityChanged(previous, next)).toEqual({ entries: true, parts: [] })
      expect(caseActivityFresh(previous, next).entries).toEqual({})
    }
    const field = base({ entries: { a: row(null) }, fields: { "postop.disposition": { by: "me", at: "2026-12-12T08:00:10.000Z" } } })
    expect(caseActivityChanged(previous, field)).toEqual({ entries: false, parts: ["postop"] })
  })
  it("is the case ended or resumed elsewhere, even with no entry for it", () => {
    const running = base({ entries: {}, endedAt: null })
    const ended = base({ entries: {}, endedAt: "2026-12-12T09:00:00.000Z" })
    expect(caseActivityChanged(running, ended).entries).toBe(true)
    expect(caseActivityChanged(ended, running).entries).toBe(true)
    // A server that does not say (before 10.18.0) is not a change.
    expect(caseActivityChanged(base({ entries: {} }), ended).entries).toBe(false)
  })
  it("is nothing on the first answer, or when nothing changed", () => {
    const same = base({ entries: { a: row(null) } })
    expect(caseActivityChanged(null, same)).toEqual({ entries: false, parts: [] })
    expect(caseActivityChanged(same, same)).toEqual({ entries: false, parts: [] })
  })
})

describe("a change that only became visible later", () => {
  it("glows an entry stamped before the last answer that the last answer did not hold", () => {
    const previous = base({ latestAt: "2026-12-12T10:00:05.000Z" })
    const next = base({
      latestAt: "2026-12-12T10:00:05.000Z",
      entries: { late: { addedBy: "maria", addedAt: "2026-12-12T10:00:03.000Z", changedBy: null, changedAt: null } },
      fields: { "preop.mallampati": { by: "maria", at: "2026-12-12T10:00:02.000Z" } },
    })
    const fresh = caseActivityFresh(previous, next)
    expect(fresh.entries).toEqual({ late: "maria" })
    expect(fresh.fields).toEqual({ "preop.mallampati": "maria" })
    // Asked again with the same answer, it is no longer news.
    expect(caseActivityFresh(next, next)).toEqual({ entries: {}, sections: {}, fields: {} })
  })
})

describe("people", () => {
  it("gives a person the same colour on every screen, whoever is reading", () => {
    // u0 and the other two share a preferred slot or not: whatever the collisions, both readers agree on the third person.
    const ids = ["a1", "b2", "c3", "d4", "e5"]
    for (const third of ids) {
      const asFirst = caseActivityColourIndexes(ids, ids[0])
      const asSecond = caseActivityColourIndexes(ids, ids[1])
      if (third !== ids[0] && third !== ids[1]) expect(asFirst.get(third)).toBe(asSecond.get(third))
    }
  })

  it("gives the people in the case different colours, the same on every screen", () => {
    const ids = ["u1", "u2", "u3", "u4", "u5"]
    const one = caseActivityColourIndexes(ids, "me")
    const other = caseActivityColourIndexes([...ids].reverse(), "me")
    expect(new Set(one.values()).size).toBe(CASE_ACTIVITY_PALETTE.length - 1) // the reader takes the sixth slot
    expect([...one.entries()].sort()).toEqual([...other.entries()].sort())
    expect(caseActivityColourIndexes(["me", "u1"], "me").has("me")).toBe(false)
  })

  it("makes initials and a short name without the title", () => {
    expect(caseActivityInitials("д-р Мария Иванова")).toBe("МИ")
    expect(caseActivityInitials("Георги")).toBe("Г")
    expect(caseActivityInitials("  ")).toBe("?")
    expect(caseActivityShortName("д-р Георги Димитров")).toBe("Георги")
    expect(caseActivityShortName("Dr. Anna Smith")).toBe("Anna")
  })
})

describe("the entry's line", () => {
  it("says who entered it and who changed it, marking the reader", async () => {
    const names: Record<string, string> = { maria: "Мария Иванова", ivan: "д-р Иван Петров" }
    const author = { addedBy: "maria", addedAt: "2026-12-12T08:12:00.000Z", changedBy: "ivan", changedAt: "2026-12-12T08:20:00.000Z" }
    expect(caseActivityEntryLine(author, id => names[id], "ivan", "bg", "UTC")).toBe("Мария Иванова въведе в 08:12 · д-р Иван Петров (вие) промени в 08:20")
    expect(caseActivityEntryLine({ ...author, changedBy: null, changedAt: null }, id => names[id], "ivan", "en", "UTC")).toBe("Мария Иванова entered at 08:12")
    expect(caseActivityEntryLine(null, id => names[id], "ivan", "bg")).toBe("")
    // Entered and changed only by the reader: nothing to say.
    expect(caseActivityEntryLine({ ...author, addedBy: "ivan" }, id => names[id], "ivan", "bg", "UTC")).toBe("")
    expect(caseActivityEntryLine({ ...author, addedBy: "ivan", changedBy: null, changedAt: null }, id => names[id], "ivan", "bg", "UTC")).toBe("")
    // Entered by the reader, changed by someone else: said.
    expect(caseActivityEntryLine({ ...author, addedBy: "ivan", changedBy: "maria" }, id => names[id], "ivan", "bg", "UTC")).toBe("д-р Иван Петров (вие) въведе в 08:12 · Мария Иванова промени в 08:20")
  })
})

describe("an entry corrected straight away by the person who made it", () => {
  const entry = (changedAt: string | null) => ({ addedBy: "maria", addedAt: "2026-12-12T08:00:00.000Z", changedBy: null, changedAt })

  it("makes the other screens read the log again, with no glow and no change line", () => {
    const before = base({ entries: { a: entry(null) } })
    const after = base({ latestAt: "2026-12-12T08:00:40.000Z", entries: { a: entry("2026-12-12T08:00:40.000Z") } })
    expect(caseActivityChanged(before, after).entries).toBe(true)
    expect(caseActivityFresh(after, { ...after, entries: { a: entry("2026-12-12T08:00:50.000Z") } }).entries).toEqual({})
    expect(caseActivityEntryLine(entry("2026-12-12T08:00:40.000Z"), () => "Мария Иванова", "ivan", "en", "UTC")).toBe("Мария Иванова entered at 08:00")
  })
})
