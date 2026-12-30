import { describe, expect, it } from "vitest"
import { allergenNamed, COMMON_ALLERGENS, isTypedAllergy, namesLatex, searchAllergens } from "./allergens"
import { ALLERGY_FAMILIES, allergyConflicts, namesMedicine } from "./allergy-drug-check"

describe("allergens that are not medicines (10.18.0)", () => {
  it("finds what clinicians type, in both languages, and answers in the reader's", () => {
    for (const [typed, found] of [["яйца", "Яйца"], ["яйце", "Яйца"], ["egg", "Яйца"], ["соя", "Соя"], ["ядки", "Ядки"], ["фъстъци", "Фъстъци"], ["морски", "Морски дарове"], ["лепенка", "Лепенки"], ["пластир", "Лепенки"], ["йод", "Йод"], ["контраст", "Йоден контраст"], ["ЛАТЕКС", "Латекс"], ["хлорхексидин", "Хлорхексидин"]] as const) {
      expect(searchAllergens(typed, "bg")[0], typed).toBe(found)
    }
    expect(searchAllergens("латекс", "en")).toEqual(["Latex"])
    expect(searchAllergens("я", "bg")).toEqual([])
    expect(searchAllergens("метамизол", "bg")).toEqual([])
  })

  it("is never read by the drug check as a medicine; only fish stays a caution for protamine", () => {
    const keywords = Object.values(ALLERGY_FAMILIES).flatMap(family => family.keywords)
    for (const { en, bg } of COMMON_ALLERGENS.filter(item => !item.drugGroup)) for (const label of [en, bg]) {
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

describe("codes and drug groups (10.22.0)", () => {
  it("keeps every code, once: they are in saved cases and in exported data", () => {
    expect(COMMON_ALLERGENS.map(item => item.code)).toEqual([
      "LATEX", "ADHESIVE_PLASTER", "EGGS", "SOYA", "MILK", "PEANUTS", "TREE_NUTS", "SESAME", "WHEAT_GLUTEN", "FISH", "SEAFOOD",
      "BANANA_AVOCADO_KIWI", "STRAWBERRIES", "HONEY_BEE_PRODUCTS", "GELATINE", "IODINE", "IODINATED_CONTRAST", "CHLORHEXIDINE",
      "NICKEL_METALS", "BEE_WASP_STINGS", "POLLEN", "HOUSE_DUST_MITES", "ANIMAL_HAIR",
      "PENICILLINS", "CEPHALOSPORINS", "NSAIDS", "LOCAL_ANAESTHETICS", "OPIOIDS", "MUSCLE_RELAXANTS",
    ])
  })

  it("reads a name in either language, and the common ways to type it, as one entry", () => {
    for (const { code, en, bg, same } of COMMON_ALLERGENS) for (const name of [en, bg, ...(same ?? [])]) expect(allergenNamed(name)?.code, name).toBe(code)
    expect(allergenNamed(" Алергия към  ПЕНИЦИЛИН ")?.code).toBe("PENICILLINS")
    for (const other of ["амоксицилин", "пеницилин, обрив", "домати", "", null]) expect(allergenNamed(other), String(other)).toBeUndefined()
    expect(isTypedAllergy({ label: "пеницилин" })).toBe(false)
  })

  it("offers the groups in the search", () => {
    for (const [typed, found] of [["пеницилин", "Пеницилини"], ["цефало", "Цефалоспорини"], ["нспвс", "НСПВС"], ["локални", "Локални анестетици"], ["местни", "Локални анестетици"], ["опиати", "Опиоиди (морфин, кодеин)"], ["мускулни", "Мускулни релаксанти"]] as const) {
      expect(searchAllergens(typed, "bg"), typed).toEqual([found])
    }
  })

  it("warns for a medicine of a picked group, in both languages", () => {
    const drugs = { PENICILLINS: ["Ampicillin", "J01CA01"], CEPHALOSPORINS: ["Cefazolin", "J01DB04"], NSAIDS: ["Ketorolac", "M01AB15"], LOCAL_ANAESTHETICS: ["Chloroprocaine", "N01BA04"], OPIOIDS: ["Morphine", "N02AA01"], MUSCLE_RELAXANTS: ["Rocuronium", "M03AC09"] } as const
    for (const { code, en, bg } of COMMON_ALLERGENS.filter(item => item.drugGroup)) for (const label of [en, bg]) {
      const [name, atcCode] = drugs[code as keyof typeof drugs]
      expect(["same_class", "same_substance"], label).toContain(allergyConflicts([{ label }], { name, atcCode })[0]?.level)
      expect(namesMedicine({ label }), label).toBe(true)
    }
    expect(allergyConflicts([{ label: "Локални анестетици" }], { name: "Bupivacaine", atcCode: "N01BB01" })).toHaveLength(1)
  })

  it("tells a medicine from everything else", () => {
    expect(["цефазолин", "Metamizole", "тиопентал"].map(label => namesMedicine({ label }))).toEqual([true, true, true])
    expect(["Риба", "домати", "Полени"].map(label => namesMedicine({ label }))).toEqual([false, false, false])
  })
})
