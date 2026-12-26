import { describe, expect, it } from "vitest"
import { clinicalRuleKey, pediatricDrugProfilesFromRules, resolvePediatricDrugProfileSurface, selectApplicablePediatricDrugProfile, type EffectiveClinicalRule } from "./clinical-rules"
import { DRUG_CATALOG } from "./catalog"
import { groupDrugCategories, type LibraryOption } from "./option-library"
import { createLosporPediatricV5Draft, createLosporPediatricV6Draft } from "./platform-clinical-drafts"

const v5 = createLosporPediatricV5Draft()
const v6 = createLosporPediatricV6Draft()
const isFentanyl = (rule: { payload: { kind: string } }) => rule.payload.kind === "PEDIATRIC_DRUG_PROFILE"
  && (rule.payload as unknown as { medicationKey: string }).medicationKey === "Fentanyl"
const profiles = pediatricDrugProfilesFromRules(v6.rules.map(rule => ({
  id: clinicalRuleKey(rule.payload), ruleKey: clinicalRuleKey(rule.payload), ruleVersion: "test", payload: rule.payload,
  origin: "PLATFORM", presetId: "test", sourceRefs: [],
})) as unknown as EffectiveClinicalRule[])

type Age = { value: number; unit: "DAYS" | "MONTHS" | "YEARS" }
function fentanyl(age: Age, weightKg: number | null, options: { ibw?: number; route?: string } = {}) {
  const { profile, applicableCount } = selectApplicablePediatricDrugProfile({ medicationKey: "Fentanyl", age, weightKg, profiles })
  expect(applicableCount).toBe(1)
  return resolvePediatricDrugProfileSurface({ rule: profile!, age, weightKg, idealBodyWeightKg: options.ibw ?? weightKg, route: options.route })!
}

describe("paediatric v6: fentanyl from birth", () => {
  it("changes fentanyl and the fluids' starting volume, and nothing else", () => {
    expect(v6).toMatchObject({ id: "lospor-pediatrics-v6", version: 6, publishable: true, blockers: [] })
    const untouched = (rule: { payload: { kind: string } }) => !isFentanyl(rule as never) && rule.payload.kind !== "PEDIATRIC_FLUID_PROFILE"
    expect(v6.rules.filter(untouched)).toEqual(v5.rules.filter(untouched))
    const fluids = (rules: typeof v5.rules) => rules.filter(rule => rule.payload.kind === "PEDIATRIC_FLUID_PROFILE").length
    expect(fluids(v6.rules)).toBe(fluids(v5.rules))
    expect([v5.rules.filter(isFentanyl).length, v6.rules.filter(isFentanyl).length]).toEqual([1, 2])
    expect(JSON.stringify(v5)).not.toContain("maxCalc")
  })

  it("suggests 4 mcg to the 35-day-old of 3.8 kg, on a slider from 1 to 11 mcg", () => {
    for (const route of ["IV", "IM"]) {
      const surface = fentanyl({ value: 35, unit: "DAYS" }, 3.8, { route })
      expect(surface).toMatchObject({ route, unit: "mcg", dose: "4", min: 1, max: 11, step: 1 })
      expect(Math.max(...surface.quickValues)).toBeLessThanOrEqual(11)
    }
  })

  it("covers every age from birth to 18 with exactly one rule, always in mcg and within 3 mcg/kg", () => {
    const patients: [Age, number][] = [
      [{ value: 0, unit: "DAYS" }, 1], [{ value: 0, unit: "DAYS" }, 3.2], [{ value: 11, unit: "MONTHS" }, 9.4],
      [{ value: 1, unit: "YEARS" }, 10], [{ value: 6, unit: "YEARS" }, 20.5], [{ value: 17, unit: "YEARS" }, 70],
    ]
    for (const [age, weight] of patients) {
      const surface = fentanyl(age, weight)
      expect(surface.unit).toBe("mcg")
      expect(surface.max).toBe(Math.floor(weight * 3))
      expect(Number(surface.dose)).toBeGreaterThanOrEqual(1)
      expect(Number(surface.dose)).toBeLessThanOrEqual(surface.max)
    }
  })

  it("uses the ideal weight of a heavy child, and the actual weight when no ideal one is known", () => {
    expect(fentanyl({ value: 10, unit: "YEARS" }, 60, { ibw: 32 }).max).toBe(96)
    const rule = selectApplicablePediatricDrugProfile({ medicationKey: "Fentanyl", age: { value: 35, unit: "DAYS" }, weightKg: 3.8, profiles }).profile!
    expect(resolvePediatricDrugProfileSurface({ rule, age: { value: 35, unit: "DAYS" }, weightKg: 3.8 })).toMatchObject({ unit: "mcg", max: 11 })
  })

  it("keeps a range for the smallest newborn and a ceiling when no weight is recorded", () => {
    const tiny = fentanyl({ value: 0, unit: "DAYS" }, 0.6)
    expect([tiny.min, tiny.max]).toEqual([1, 2])
    expect(fentanyl({ value: 35, unit: "DAYS" }, null).max).toBe(40)
  })

  it("keeps intranasal as it was, from 1 year only", () => {
    expect(fentanyl({ value: 35, unit: "DAYS" }, 3.8).routes).toEqual(["IV", "IM"])
    expect(fentanyl({ value: 4, unit: "YEARS" }, 16, { route: "IN" })).toMatchObject({ route: "IN", dose: "24", max: 100 })
  })
})

describe("a drug whose units are written per route", () => {
  it("is never called mg in the picker when its route says otherwise", () => {
    const options = DRUG_CATALOG.map(entry => ({ id: entry.name, value: entry.name, label: entry.name, labelBg: null, group: entry.category, metadata: entry.profile })) as unknown as LibraryOption[]
    const units = new Map(groupDrugCategories(options, () => "").flatMap(cat => cat.drugs.map(drug => [drug.name, drug.unit] as const)))
    for (const name of ["Fentanyl", "Sufentanil", "Clonidine", "Dexmedetomidine", "Buprenorphine"]) expect([name, units.get(name)]).toEqual([name, "mcg"])
    expect(units.get("Hyaluronidase")).toBe("IU")
    expect([units.get("Morphine"), units.get("Propofol")]).toEqual(["mg", "mg"])
  })
})
