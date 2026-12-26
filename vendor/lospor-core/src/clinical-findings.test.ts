import { describe, expect, it } from "vitest"
import { airwayDeviceEntryLines, legacyFieldsFromEntries, parseAirwayDeviceEntries } from "./airway-device-entries"
import { tubeDepthFromDigits, tubeDepthWheel } from "./airway-smart"
import { FLUID_CATALOG } from "./catalog/intraop-fluids"
import { evaluatePreopReadiness, evaluatePreopSectionCompletion, mallampatiRequired } from "./clinical-validation"
import { isAirwayDeviceComplete } from "./intraop-domain"
import { fluidStartVolume } from "./intraop-fluids"
import { createLosporPediatricV5Draft, createLosporPediatricV6Draft } from "./platform-clinical-drafts"
import { rcriRiskBand, riskBandReady } from "./risk"

const adult = { clinicalMode: "ADULT" as const, ageYears: 40, heightCm: 170, weightKg: 70, sex: "FEMALE" }

describe("tube depth", () => {
  it("is a wheel from 0 to 30 cm, filled in with the equipment card's depth where there is one", () => {
    const oral = tubeDepthWheel("ORAL_ETT", adult as never)!
    expect([oral.values[0], oral.values[30], oral.values.length, oral.suggested]).toEqual([0, 30, 31, 21])
    expect(tubeDepthWheel("ORAL_ETT", { ...adult, heightCm: 182, sex: "MALE" } as never)!.suggested).toBe(22)
    expect(tubeDepthWheel("ORAL_ETT", { ...adult, heightCm: null } as never)!.suggested).toBeNull()
    const child = tubeDepthWheel("ORAL_ETT", { clinicalMode: "PEDIATRIC", age: { value: 7, unit: "YEARS" }, weightKg: 22 } as never)!
    expect([child.suggested, child.values.length]).toEqual([15.5, 61])
    expect(tubeDepthWheel("ORAL_ETT", { clinicalMode: "PEDIATRIC", age: { value: 3, unit: "MONTHS" }, weightKg: 6 } as never)!.suggested).toBeNull()
    const nasal = (patient: object) => tubeDepthWheel("NASAL_ETT", { ...adult, ...patient } as never)!.suggested
    expect([nasal({}), nasal({ sex: "MALE", heightCm: null }), nasal({ sex: null }), nasal({ clinicalMode: "PEDIATRIC", age: { value: 7, unit: "YEARS" } })]).toEqual([26, 28, null, null])
    expect(tubeDepthWheel("LMA", adult as never)).toBeNull()
    expect(tubeDepthFromDigits("23", oral.values)).toBe(23)
    expect(tubeDepthFromDigits("155", child.values)).toBe(15.5)
    expect(tubeDepthFromDigits("155", oral.values)).toBeNull()
    expect(tubeDepthFromDigits("31", oral.values)).toBeNull()
  })
  it("is kept on the entry, shown, never required, and stays out of the old fields", () => {
    const entry = (details: object) => parseAirwayDeviceEntries([{ id: "a", device: "ORAL_ETT", status: "in_use", details: { oralTubeSize: 7.5, oralCuffed: true, ...details } }])
    const words = { device: () => "Oral ETT", attribute: (code: string) => code, status: () => "", time: () => "" }
    expect(airwayDeviceEntryLines(entry({ tubeDepthCm: 21 }), words)).toEqual(["Oral ETT 7.5 cuffed, 21 cm"])
    expect(airwayDeviceEntryLines(entry({}), words)).toEqual(["Oral ETT 7.5 cuffed"])
    expect(entry({ tubeDepthCm: 400 })[0]!.details).not.toHaveProperty("tubeDepthCm")
    expect(entry({ tubeDepthCm: 0 })[0]!.details).not.toHaveProperty("tubeDepthCm")
    expect(entry({ tubeDepthCm: 3 })[0]!.details.tubeDepthCm).toBe(3)
    expect(isAirwayDeviceComplete("ORAL_ETT", { oralTubeSize: 7.5, oralCuffed: true })).toBe(true)
    expect(legacyFieldsFromEntries(entry({ tubeDepthCm: 21 }))).not.toHaveProperty("tubeDepthCm")
  })
})

describe("Mallampati", () => {
  const child = (ageValue: number, ageUnit: string) => ({ clinicalMode: "PEDIATRIC", ageValue, ageUnit })
  it("is not asked of a child under 5", () => {
    expect(mallampatiRequired(child(4, "YEARS"))).toBe(false)
    expect(mallampatiRequired(child(6, "MONTHS"))).toBe(false)
    expect(mallampatiRequired(child(5, "YEARS"))).toBe(true)
    expect(mallampatiRequired({ clinicalMode: "PEDIATRIC" })).toBe(true)
    expect(mallampatiRequired({ clinicalMode: "ADULT", ageYears: 40 })).toBe(true)
    expect(evaluatePreopReadiness(child(2, "YEARS")).issues.map(issue => issue.code)).not.toContain("missing_airway")
  })
})

describe("fluids for a child in v6", () => {
  const rules = createLosporPediatricV6Draft().rules.flatMap(rule => rule.payload.kind === "PEDIATRIC_FLUID_PROFILE" ? [rule.payload] : [])
  const start = (name: string, weightKg: number | null, concentration?: string) => {
    const rule = rules.find(item => item.itemKey === name)!
    return fluidStartVolume({ name, category: rule.category, concentration: concentration ?? rule.profile.defaultConcentration, profile: rule.profile, route: "IV", quickValues: rule.profile.quickValues, clinicalMode: "PEDIATRIC", weightKg })
  }
  it("starts at 10 mL/kg, at most 500 mL, and empty without a weight", () => {
    expect(start("Saline", 4)).toBe(40)
    expect(start("Gelatin 4%", 12.3)).toBe(125)
    expect(start("Plasma-Lyte", 80)).toBe(500)
    expect(start("Saline", null)).toBeNull()
  })
  it("never by weight for strong saline, and empty for glucose and mannitol", () => {
    expect(start("Saline", 10, "3%")).toBeNull()
    expect(start("Glucose", 10)).toBeNull()
    expect(start("Mannitol", 10)).toBeNull()
  })
  it("leaves blood by weight, adults and v5 as they were", () => {
    expect(start("Packed red blood cells (PRBC)", 10)).toBe(150)
    const saline = FLUID_CATALOG.find(entry => entry.name === "Saline")!
    expect(fluidStartVolume({ name: "Saline", category: "Crystalloids", profile: saline.profile as never, clinicalMode: "ADULT", weightKg: 70 })).toBe(500)
    const v5 = createLosporPediatricV5Draft().rules.find(rule => rule.payload.kind === "PEDIATRIC_FLUID_PROFILE" && rule.payload.itemKey === "Saline")!
    expect(v5.payload).toMatchObject({ profile: { suggestedVolume: 500 } })
  })
})

describe("a risk band", () => {
  it("waits for every answer, unless it is already high", () => {
    expect(riskBandReady(rcriRiskBand(0), 0, 5)).toBe(false)
    expect(riskBandReady(rcriRiskBand(0), 5, 5)).toBe(true)
    expect(riskBandReady(rcriRiskBand(3), 3, 5)).toBe(true)
  })
})

describe("the airway section of a small child (10.18.0)", () => {
  const airway = (extra: Record<string, unknown>) => evaluatePreopSectionCompletion({ clinicalMode: "PEDIATRIC", ageUnit: "YEARS", ...extra }).airway
  it("is not left open for a Mallampati nobody can ask for", () => {
    expect(airway({ ageValue: 2 })).toBe("optional")
    expect(airway({ ageValue: 2, mouthOpeningCm: 3 })).toBe("complete")
    expect(airway({ ageValue: 9 })).toBe("empty")
  })
})
