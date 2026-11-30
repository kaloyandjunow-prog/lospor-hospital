import { describe, expect, it } from "vitest"
import { intraopAutosaveValues, intraopEndCaseValues } from "./intraop-submit"

describe("intraopAutosaveValues", () => {
  // 9.12.1: the form's empty vitals list differed from every loaded case (the
  // server does not return it), so each autosave refreshed the case and the
  // refresh autosaved again -- several saves a second while a chart was open.
  it("leaves out the fields read off the chart", () => {
    const values = { startTime: "08:00", positions: ["SUPINE"], vitals: [], drugsAdministered: [], urineMl: 200, crystalloidsMl: 500, colloidsMl: 0, bloodMl: 0, infusionsMl: 250 }
    expect(intraopAutosaveValues(values)).toEqual({ startTime: "08:00", positions: ["SUPINE"], urineMl: 200 })
  })

  it("does not change the values it was given", () => {
    const values = { vitals: [{ hr: 70 }], drugsAdministered: [], airwayNotes: "easy" }
    intraopAutosaveValues(values)
    expect(values).toEqual({ vitals: [{ hr: 70 }], drugsAdministered: [], airwayNotes: "easy" })
  })
})

describe("intraopEndCaseValues", () => {
  it("ends in the case's zone", () => {
    // A 00:00 start never makes the end the next day, whatever the machine's zone.
    expect(intraopEndCaseValues(new Date("2026-09-26T12:14:34.000Z"), "Europe/Sofia", "00:00")).toEqual({
      endTime: "15:14",
      endedAt: "2026-09-26T12:14:34.000Z",
      timezone: "Europe/Sofia",
      endTimeNextDay: false,
    })
  })

  it("marks an end after midnight as the next day", () => {
    // The case zone's clock: 00:30 the morning after a 23:10 start, whatever this computer's zone.
    expect(intraopEndCaseValues(new Date("2026-09-27T00:30:00.000Z"), "UTC", "23:10").endTimeNextDay).toBe(true)
    expect(intraopEndCaseValues(new Date("2026-09-26T23:50:00.000Z"), "UTC", "23:10").endTimeNextDay).toBe(false)
  })
})

describe("End case's next-day flag in the case zone (10.9.0)", () => {
  it("compares the end's wall clock in the case zone with the start, not this computer's clock", async () => {
    const { intraopEndCaseValues } = await import("./intraop-submit")
    // 21:30 UTC is 00:30 in Sofia: a 22:00 start ended after midnight there.
    const values = intraopEndCaseValues(new Date("2026-10-15T21:30:00.000Z"), "Europe/Sofia", "22:00")
    expect(values.endTime).toBe("00:30")
    expect(values.endTimeNextDay).toBe(true)
    // 23:30 in Sofia, the same evening.
    expect(intraopEndCaseValues(new Date("2026-10-15T20:30:00.000Z"), "Europe/Sofia", "22:00").endTimeNextDay).toBe(false)
  })
})
