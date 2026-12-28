import { describe, expect, it } from "vitest"
import { manualFluidTotalsText } from "./intraop-totals"
import { recordAge, recordDiagnoses, recordPreopVitals, recordProcedures, recordRiskScores, recordRiskText } from "./record-facts"

describe("what the summary and the printed record both say", () => {
  it("shows the age in the unit it was entered", () => {
    const age = (ageValue: number, ageUnit: "DAYS" | "MONTHS" | "YEARS", locale = "bg") => recordAge({ ageValue, ageUnit, ageYears: 0, sex: "MALE" }, locale)
    expect(age(5, "DAYS")).toBe("5 дни")
    expect(age(60, "DAYS")).toBe("60 дни")
    expect(age(24, "MONTHS")).toBe("24 месеца")
    expect(age(1, "DAYS", "en")).toBe("1 day")
    expect(age(7, "YEARS")).toBe("7 г.")
    expect(recordAge({ ageYears: 58 }, "bg")).toBe("58 г.")
    expect(recordAge({ ageYears: 0 }, "bg")).toBe("0 г.")
    expect(recordAge(null, "bg")).toBe("")
  })

  it("names every diagnosis and procedure", () => {
    expect(recordDiagnoses({ diagnosesJson: [{ label: "A" }, { label: "B" }], diagnosis: "A" })).toBe("A; B")
    expect(recordDiagnoses({ diagnosesJson: null, diagnosis: "A" })).toBe("A")
    expect(recordProcedures({ plannedProcedure: "X; Y", proceduresJson: [{ label: "X" }] }, "en")).toBe("X; Y")
    expect(recordProcedures({ plannedProcedure: "", procedureUndetermined: true }, "bg")).toMatch(/по време на операцията/)
  })

  it("lists only measured vitals", () => {
    expect(recordPreopVitals({ bpSystolic: 130, bpDiastolic: 80, heartRate: 72, temperature: null }, "bg")).toEqual(["АН 130/80", "СЧ 72"])
    expect(recordPreopVitals(null, "bg")).toEqual([])
  })

  it("gives no band while questions are open, unless it is already high", () => {
    const all = { rcriIschemicHeart: false, rcriCHF: false, rcriCVD: false, rcriInsulinDM: false, rcriCreatinine: false }
    const [open] = recordRiskScores({ rcriScore: 0 }, "en")
    expect(open).toMatchObject({ risk: null, answered: 0, criteria: 5 })
    expect(recordRiskText(open!, "en")).toBe("0 / 6 · 0/5 criteria answered")
    const [done] = recordRiskScores({ ...all, rcriScore: 0 }, "en")
    expect(recordRiskText(done!, "en")).toMatch(/^0 \/ 6 — \S/)
    expect(recordRiskScores({ rcriScore: 4 }, "en")[0]!.risk).toBeTruthy()
  })

  it("says which fluid total was entered by hand, beside what was calculated", () => {
    const at = "2026-12-27T10:00:00.000Z"
    const fluids = [{ name: "Ringer", category: "Crystalloids", fluidEntryMode: "VOLUME", bagVolumeMl: 500, volume: "500", startTs: "2026-12-27T09:00:00.000Z" }] as never
    expect(manualFluidTotalsText({ fluids }, at, "bg")).toBe("")
    expect(manualFluidTotalsText({ fluids, fluidTotals: [{ ts: at, name: "Ringer", category: "Crystalloids", volumeMl: 650 }] }, at, "bg"))
      .toBe("Общо влято (ръчно): Ringer 650 mL (изчислено 500 mL)")
  })
})
