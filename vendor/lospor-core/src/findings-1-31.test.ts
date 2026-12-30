import { afterEach, describe, expect, it } from "vitest"
import { setBulgarianNameSwitches } from "./display/bulgarian-names"
import { medicineTitle } from "./intraop-suggestions/cards"
import { SUGGESTION_CARDS } from "./intraop-suggestions/catalogue"
import { searchLabs } from "./labs"
import { medicationInstructionsToSend, medicationInstructionText, withUnfinishedInstructions } from "./preop-orders"
import { amountProposals } from "./quick-amount"
import { volumeMassText } from "./volume-dose"
import { usualVital } from "./value-checks"
import { icd10Rows } from "./vocabulary"

describe("laboratory search", () => {
  it("finds a test by the name a Bulgarian laboratory writes", () => {
    expect(searchLabs("хемо").map(item => item.test.name)).toContain("Haemoglobin (Hb)")
    expect(searchLabs("Тромбоцити").map(item => item.test.name)).toEqual(["Platelets"])
    expect(searchLabs("platelets").map(item => item.test.name)).toContain("Platelets")
    expect(searchLabs("ъъъ")).toEqual([])
  })
})

describe("grams typed for a medicine given in milligrams", () => {
  const cefazolin = { routes: ["IV"], profiles: { IV: { unit: "mg", min: 1000, max: 2000 } } }
  it("offers the same amount in milligrams", () => {
    for (const hint of ["g", "г"]) expect(amountProposals("drug", cefazolin, 2, hint)).toEqual([{ amount: 2000, unit: "mg", route: "IV", outOfRange: false }])
    expect(amountProposals("drug", cefazolin, 0.5, "g")[0]).toMatchObject({ amount: 500, outOfRange: true })
  })
  it("keeps grams where the library has them, and invents nothing for another unit", () => {
    expect(amountProposals("drug", { unit: "g" }, 2, "g")[0]).toMatchObject({ amount: 2, unit: "g" })
    expect(amountProposals("drug", { unit: "mcg" }, 2, "g")).toEqual([])
    expect(amountProposals("drug", { unit: "mg" }, 100000, "g")).toEqual([])
  })
})

describe("the medicine in a suggestion's title", () => {
  afterEach(() => setBulgarianNameSwitches(null))
  const titles = () => SUGGESTION_CARDS.flatMap(card => card.rows).filter(row => row.kind === "drug" || row.kind === "infusion").map(row => medicineTitle(row).bg)
  it("is in English unless Bulgarian names are chosen", () => {
    expect(titles()).toContain("Ephedrine")
    expect(titles()).toContain("Calcium chloride 10%")
    expect(titles()).toContain("Noradrenaline инфузия")
    expect(titles()).not.toContain("Ефедрин")
    expect(titles()).toMatchSnapshot()
    setBulgarianNameSwitches({ drugs: true })
    expect(titles()).toContain("Ефедрин")
    expect(titles()).toContain("Noradrenaline инфузия")
  })
})

describe("instructions for home medicines", () => {
  const row = (hoursBefore: number, medicationLabel = "Warfarin") => ({ medicationLabel, hoursBefore, labelEn: "Stop", labelBg: "Спиране на" })
  it("an hour not chosen is not sent and not shown as one", () => {
    expect(medicationInstructionsToSend([row(0), row(48)])).toEqual([row(48)])
    expect(medicationInstructionText(row(0), "bg")).toBe("Спиране на Warfarin")
  })
  it("a row still being filled in survives what the server sends back", () => {
    expect(withUnfinishedInstructions([row(48)], [row(48), row(0, "Aspirin")])).toEqual([row(48), row(0, "Aspirin")])
  })
})

describe("mass of a volume", () => {
  it("is the volume times the strength", () => {
    expect(volumeMassText(2.5, "mL", "0.5%")).toBe("= 12.5 mg")
    expect(volumeMassText(2.5, "mg", "0.5%")).toBeNull()
    expect(volumeMassText(2.5, "mL", null)).toBeNull()
  })
})

describe("usual vital", () => {
  it("is a value of that age", () => {
    const adult = usualVital("heartRate", 40 * 365), infant = usualVital("heartRate", 60)
    expect(adult).not.toBeNull()
    expect(infant!).toBeGreaterThan(adult!)
  })
})

describe("Bulgarian ICD-10 names", () => {
  it("are not in capitals and have a space after a comma", () => {
    const names = icd10Rows().map(row => row.labelBg ?? "")
    expect(names.filter(name => /[А-Я]{4,}/.test(name) && name === name.toUpperCase())).toEqual([])
    expect(names.filter(name => /,\p{L}/u.test(name))).toEqual([])
    const byCode = new Map(icd10Rows().map(row => [row.code, row.labelBg]))
    expect(byCode.get("I48")).toBe("Предсърдно мъждене и трептене")
    expect(byCode.get("G20")).toBe("Болест на Parkinson")
  })
})
