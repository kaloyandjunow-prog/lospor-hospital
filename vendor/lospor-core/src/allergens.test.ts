import { describe, expect, it } from "vitest"
import { COMMON_ALLERGENS, isTypedAllergy, namesLatex, searchAllergens } from "./allergens"
import { ALLERGY_FAMILIES, allergyConflicts } from "./allergy-drug-check"

describe("allergens that are not medicines (10.18.0)", () => {
  it("finds what clinicians type, in both languages, and answers in the reader's", () => {
    for (const [typed, found] of [["яйца", "Яйца"], ["яйце", "Яйца"], ["egg", "Яйца"], ["соя", "Соя"], ["ядки", "Ядки"], ["фъстъци", "Фъстъци"], ["морски", "Морски дарове"], ["лепенка", "Лепенки"], ["пластир", "Лепенки"], ["йод", "Йод"], ["контраст", "Йоден контраст"], ["ЛАТЕКС", "Латекс"], ["хлорхексидин", "Хлорхексидин"]] as const) {
      expect(searchAllergens(typed, "bg")[0], typed).toBe(found)
    }
    expect(searchAllergens("латекс", "en")).toEqual(["Latex"])
    expect(searchAllergens("я", "bg")).toEqual([])
    expect(searchAllergens("пеницилин", "bg")).toEqual([])
  })

  it("is never read by the drug check as a medicine; only fish stays a caution for protamine", () => {
    const keywords = Object.values(ALLERGY_FAMILIES).flatMap(family => family.keywords)
    for (const { en, bg } of COMMON_ALLERGENS) for (const label of [en, bg]) {
      const hit = keywords.some(word => label.toLowerCase().includes(word))
      expect(hit, label).toBe(label === "Fish" || label === "Риба")
    }
    const protamine = { name: "Protamine", atcCode: "V03AB14" }
    expect(allergyConflicts([{ label: "Риба" }], protamine)).toHaveLength(1)
    expect(allergyConflicts([{ label: "Морски дарове" }, { label: "Seafood" }], protamine)).toEqual([])
  })

  it("tells what was written by hand, and what names latex", () => {
    expect(isTypedAllergy({ label: "Яйца" })).toBe(false)
    expect(isTypedAllergy({ label: "Metamizole", atcCode: "N02BB02" })).toBe(false)
    expect(isTypedAllergy({ label: "домати" })).toBe(true)
    expect([namesLatex("Латекс"), namesLatex("latex gloves"), namesLatex("Яйца"), namesLatex(null)]).toEqual([true, true, false, false])
  })
})
