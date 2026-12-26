import { describe, expect, it } from "vitest"
import { rcriHistory, suggestHighRiskSurgery } from "./risk"

describe("the high-risk surgery hint (10.18.0)", () => {
  it("is given for open aortic, abdominal and thoracic operations", () => {
    for (const code of ["04R00JZ", "02RF08Z", "0BTC0ZZ", "0DTN0ZZ", "0FT40ZZ", "0WJG0ZZ", "0UT90ZZ"]) expect(suggestHighRiskSurgery([{ code }]), code).toBe(true)
    for (const group of ["Aneurysm repair procedures", "Colectomy", "Esophagectomy"]) expect(suggestHighRiskSurgery([{ label: group, group, code: "CIR001" }]), group).toBe(true)
  })
  it("is not given for the same operation through a scope, or for others", () => {
    for (const code of ["0FT44ZZ", "0DTJ4ZZ", "04V03DZ", "0SR90J9", "0WQF0ZZ", "0DBQ0ZZ"]) expect(suggestHighRiskSurgery([{ code }]), code).toBe(false)
    for (const group of ["Hip arthroplasty", "Cholecystectomy", "Cesarean section"]) expect(suggestHighRiskSurgery([{ label: group, group }]), group).toBe(false)
    expect(suggestHighRiskSurgery(null)).toBe(false)
  })
  it("goes by the exact operation when both are known", () => {
    expect(suggestHighRiskSurgery([{ code: "0DTN4ZZ", group: "Colectomy" }])).toBe(false)
  })
})

describe("illnesses answered only for the RCRI (10.18.0)", () => {
  it("are named in the history", () => {
    expect(rcriHistory({ rcriIschemicHeart: true, rcriCHF: false, rcriCVD: null, rcriInsulinDM: true }, [], "bg")).toEqual(["Исхемична болест на сърцето", "Инсулинозависим захарен диабет"])
  })
  it("are not repeated when listed among the comorbidities", () => {
    expect(rcriHistory({ rcriIschemicHeart: true, rcriCHF: true }, [{ code: "I25.1", label: "ИБС" }], "en")).toEqual(["Congestive heart failure"])
    expect(rcriHistory(null, [], "bg")).toEqual([])
  })
})
