import { describe, expect, it } from "vitest"
import { chartedEntryDetail } from "./entry-detail"
import { calculateDrugTotals, describeIntraopEvent } from "./intraop-summary"
import type { LogEvent } from "./intraop-types"
import { buildRecordTimetable } from "./record-timetable"

const spinal = { type: "drug", name: "Bupivacaine", dose: "2", unit: "mL", drugRoute: "INTRATHECAL", formulation: "HYPERBARIC", concentration: "0.5%" } as LogEvent

describe("what an entry's number stands on (10.18.0)", () => {
  it("states the strength, the baricity and the route of a dose", () => {
    expect(describeIntraopEvent(spinal, { language: "bg" })).toMatchObject({ text: "Bupivacaine 2 mL", detail: expect.stringMatching(/^0\.5%, .+, интратекално$/) })
    expect(chartedEntryDetail(spinal, "en")).toMatch(/^0\.5%, .+, intrathecal$/)
  })

  it("says nothing for an ordinary intravenous dose, but names any other route", () => {
    expect(chartedEntryDetail({ type: "drug", name: "Propofol", dose: "160", unit: "mg", drugRoute: "IV" }, "bg")).toBeNull()
    expect(chartedEntryDetail({ type: "drug", name: "Ketamine", dose: "200", unit: "mg", drugRoute: "IM" }, "bg")).toBe("интрамускулно")
  })

  it("names the model and the site of a TCI, and the pump rate and weight of an infusion", () => {
    expect(chartedEntryDetail({ type: "infusion_start", name: "Propofol", rate: "4", unit: "mcg/mL", tciModel: "SCHNIDER", tciSite: "EFFECT" }, "bg")).toMatch(/^TCI Ce, Schnider/)
    expect(chartedEntryDetail({ type: "infusion_start", name: "Norepinephrine", rate: "0.1", unit: "mcg/kg/min", drugRoute: "IV", concentration: "80 mcg/mL", volumeRateMlPerHour: 6, calculationBasis: "TBW", calculationWeightKg: 80 }, "bg"))
      .toBe("80 mcg/mL, 6 mL/h, TBW 80 kg")
  })

  it("gives a fluid's strength once: not when its name already has it", () => {
    expect(chartedEntryDetail({ type: "fluid_start", name: "Glucose", concentration: "10%" }, "bg")).toBe("10%")
    expect(chartedEntryDetail({ type: "fluid_start", name: "Glucose 10%", concentration: "10%" }, "bg")).toBeNull()
  })

  it("never adds millilitres of two strengths together", () => {
    const rows = calculateDrugTotals({ drugs: [
      { colIdx: 0, name: "Bupivacaine", dose: "2", unit: "mL", concentration: "0.5%" },
      { colIdx: 1, name: "Bupivacaine", dose: "10", unit: "mL", concentration: "0.25%" },
      { colIdx: 2, name: "Bupivacaine", dose: "5", unit: "mL", concentration: "0.25%" },
    ] })
    expect(rows.map(row => [row.concentration, row.total, row.count])).toEqual([["0.5%", 2, 1], ["0.25%", 15, 2]])
  })

  it("prints the strength on the timetable, the rate changes of a fluid and the app's own events in Bulgarian", () => {
    const table = buildRecordTimetable({
      drugs: [{ colIdx: 0, name: "Bupivacaine", dose: "2", unit: "mL", concentration: "0.5%" }],
      fluids: [{ name: "Ringer Lactate", startCol: 0, endCol: 6, fluidEntryMode: "RATE", rate: "100", unit: "mL/h", volume: "", rateChanges: [{ col: 3, rate: "250", unit: "mL/h" }] }],
      clinicalEvents: [{ colIdx: 0, label: "Anaesthesia start" }, { colIdx: 1, label: "Spinal in" }],
      vitals: [],
    }, { startTime: "2026-12-24T09:00:00.000Z", endTime: "2026-12-24T10:00:00.000Z" } as never, "bg")!
    const text = JSON.stringify(table)
    expect(text).toContain("2 mL 0.5%")
    expect(text).toContain("100 mL/h")
    expect(text).toContain("250 mL/h")
    expect(text).toContain("Начало на анестезията")
    expect(text).not.toContain("Spinal in")
  })
})
