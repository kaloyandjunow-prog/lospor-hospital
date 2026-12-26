import { describe, expect, it } from "vitest"
import bg from "../../messages/bg.json"
import en from "../../messages/en.json"
import { dbIntraopToForm, dbPostopToForm, dbPreopToForm, sectionPayload } from "@/app/(app)/cases/new/case-record-mapping"
import { conflictingFields, serverSectionValues, untouchedFields } from "./conflict-fields"

/** The case as the server answers it: instants, text lists, and columns no form has. */
const record = {
  clinicalMode: "ADULT",
  intraop: {
    id: "i1", caseId: "c1", createdAt: "2026-12-25T08:00:00.000Z", updatedAt: "2026-12-25T09:00:00.000Z", syncRevision: 9,
    startedAt: "2026-12-25T08:00:00.000Z", endedAt: null, startTime: "2000-01-01T08:00:00.000Z", endTime: null, timezone: "UTC",
    techniques: ["GENERAL"], positions: ["SUPINE"], airwayNotes: "theirs", bloodLossMl: 300, durationMinutes: null,
    timeSeriesData: [{ hr: 70 }], keyEvents: { log: [] }, crystalloidsMl: 500, ecg: true, tubeSize: null,
  },
  preop: { id: "p1", ageYears: 60, asaScore: "II", notes: null, comorbidities: [{ label: "COPD", code: "J44.9" }], allergyDetails: "[{\"label\":\"Penicillin\"}]" },
  postop: { id: "o1", painScoreNRS: 3 },
}

describe("what the conflict window asks (10.18.0)", () => {
  it("asks nothing about a form that holds what the server holds", () => {
    const whole = {
      preop: sectionPayload("preop", dbPreopToForm(record.preop as never, "ADULT") as never),
      intraop: sectionPayload("intraop", dbIntraopToForm(record.intraop as never) as never),
      postop: sectionPayload("postop", dbPostopToForm(record.postop as never) as never),
    }
    for (const section of ["preop", "intraop", "postop"] as const) {
      // Continue sent the chart's vitals and drugs with the form: never a question either.
      expect(conflictingFields({ ...whole[section], vitals: [{ hr: 70 }], drugsAdministered: [{ name: "Propofol" }] }, serverSectionValues(section, record), null), section).toEqual([])
    }
  })

  it("asks only about a field changed on both sides", () => {
    const base = { airwayNotes: "", bloodLossMl: 300, techniques: ["GENERAL"] }
    const server = serverSectionValues("intraop", record)
    // Here: the notes and the blood loss. There: the notes.
    expect(conflictingFields({ airwayNotes: "mine", bloodLossMl: 400 }, server, base)).toEqual(["airwayNotes"])
    // The copy it was changed from is not known any more: both differ, both are asked.
    expect(conflictingFields({ airwayNotes: "mine", bloodLossMl: 400 }, server, null)).toEqual(["airwayNotes", "bloodLossMl"])
    // The same change on both sides is no conflict; an emptied field against a filled one is.
    expect(conflictingFields({ airwayNotes: "theirs" }, server, base)).toEqual([])
    expect(conflictingFields({ airwayNotes: "" }, server, { airwayNotes: "old" })).toEqual(["airwayNotes"])
  })

  it("keeps what a colleague wrote in a box left empty here, without asking", () => {
    const base = { airwayNotes: null, bloodLossMl: 300 }
    const local = { airwayNotes: "", bloodLossMl: 400 }
    const server = { airwayNotes: "theirs", bloodLossMl: 300 }
    expect(conflictingFields(local, server, base)).toEqual([])
    expect(untouchedFields(local, server, base)).toEqual({ airwayNotes: "theirs" })
    // Emptied here on purpose is a change, and asked about.
    expect(untouchedFields({ airwayNotes: "" }, server, { airwayNotes: "before" })).toEqual({})
    expect(untouchedFields(local, server, null)).toEqual({})
  })

  it("has a name in both languages for every field a form saves", async () => {
    const { default: fs } = await import("node:fs")
    const fields = (file: string) => {
      const source = fs.readFileSync(`src/components/forms/${file}`, "utf8")
      const body = source.slice(source.search(/schema = z\s*\.?object\(|[sS]chema = z\.object\(\{\s*\r?\n\s*(clinicalMode|monthYear|aldrete)/))
      return [...body.matchAll(/^ {2}(\w+):/gm)].map(match => match[1]!)
    }
    const derived = /^(vitals|drugsAdministered|crystalloidsMl|colloidsMl|bloodMl|infusionsMl|timezone|rcriScore|apfelScore|stopBangScore|patient\w+|time|name|dose|unit|route|note|label|code|stableKey|state|optionKey|value\w+)$/
    for (const file of ["preopSchema.ts", "intraopSchema.ts", "postopSchema.ts"]) {
      const missing = fields(file).filter(field => !derived.test(field) && (!(field in bg.case.conflict.fields) || !(field in en.case.conflict.fields)))
      expect(missing, file).toEqual([])
    }
  })
})
