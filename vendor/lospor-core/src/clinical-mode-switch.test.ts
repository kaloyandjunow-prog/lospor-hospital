import { describe, expect, it } from "vitest"
import { valuesToBringBack } from "./clinical-mode-switch"

describe("changing Adult / Paediatric back", () => {
  const adult = { ageYears: 64, bpSystolic: 140, heartRate: 72 }
  it("brings back the age and the vitals a wrong tap cleared", () => {
    expect(valuesToBringBack("ADULT", adult, {})).toEqual([["ageYears", 64], ["bpSystolic", 140], ["heartRate", 72]])
  })
  it("keeps a vital entered since, and does nothing the first time", () => {
    expect(valuesToBringBack("ADULT", adult, { bpSystolic: 95 })).toEqual([["ageYears", 64], ["heartRate", 72]])
    expect(valuesToBringBack("ADULT", undefined, {})).toEqual([])
  })
})
