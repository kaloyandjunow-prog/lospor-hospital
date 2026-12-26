import { doseConfirmProblem } from "./infusion-entry"
import { drugOptionUnit } from "./option-library"
import { describe, expect, it } from "vitest"
import { DRUG_CATALOG, INFUSION_CATALOG } from "./catalog"
import { doseEntryNotice, doseEntryRefusal, maxTypedDose, notEnteredText, otherUnitReason, infusionEntryNotice, stepDose, typedDose, UNRANGED_DOSE_MAX } from "./dose-entry"

const range = { unit: "mcg", min: 1, max: 11, locale: "en" }

describe("typing a dose by hand", () => {
  it("keeps the number exactly as typed, however high and between steps", () => {
    expect(["100000", "12", "0.5", "0,5", " 7 "].map(typedDose)).toEqual([100000, 12, 0.5, 0.5, 7])
    expect(["", " ", "abc", "-3"].map(typedDose)).toEqual([null, null, null, null])
  })

  it("warns above and below the range, in the clinician's language, and says nothing inside it", () => {
    expect(doseEntryNotice({ ...range, dose: "100000" })).toEqual({ kind: "ABOVE", text: "100000 mcg is above the usual range (1–11 mcg). Check the dose and the unit." })
    expect(doseEntryNotice({ ...range, dose: 0.5 })?.kind).toBe("BELOW")
    expect(doseEntryNotice({ ...range, dose: 12, locale: "bg" })?.text).toBe("12 mcg е над обичайния обхват (1–11 mcg). Проверете дозата и мерната единица.")
    for (const dose of [1, 4, 11, "11", "", 0, null, undefined]) expect(doseEntryNotice({ ...range, dose })).toBeNull()
  })

  it("compares a dose entered in another unit: 1 mg of a drug that goes to 500 mcg", () => {
    const fentanyl = { min: 0, max: 500, rangeUnit: "mcg", locale: "en" }
    expect(doseEntryNotice({ ...fentanyl, dose: 1, unit: "mg" })?.text).toBe("1 mg is above the usual range (0–500 mcg). Check the dose and the unit.")
    expect(doseEntryNotice({ ...fentanyl, dose: 0.1, unit: "mg" })).toBeNull()
    // Millilitres and micrograms cannot be compared: nothing is claimed.
    expect(doseEntryNotice({ ...fentanyl, dose: 900, unit: "mL" })).toBeNull()
  })

  it("claims nothing where no range is known", () => {
    for (const max of [UNRANGED_DOSE_MAX, undefined, null, 0]) expect(doseEntryNotice({ ...range, max, dose: 99999 })).toBeNull()
  })

  it("holds for every medicine and infusion with a range: ten times its maximum warns", () => {
    let checked = 0
    for (const entry of [...DRUG_CATALOG, ...INFUSION_CATALOG]) {
      const profile = entry.profile as { unit?: string; min?: number; max?: number; routeModes?: Record<string, { unit?: string; min?: number; max?: number }> }
      for (const surface of [profile, ...Object.values(profile.routeModes ?? {})]) {
        if (surface.max == null) continue
        checked += 1
        const input = { unit: surface.unit ?? "mg", min: surface.min, max: surface.max, locale: "en" }
        expect([entry.name, doseEntryNotice({ ...input, dose: surface.max * 10 })?.kind]).toEqual([entry.name, "ABOVE"])
        expect([entry.name, doseEntryNotice({ ...input, dose: surface.max })]).toEqual([entry.name, null])
      }
    }
    expect(checked).toBeGreaterThan(200)
  })
})

describe("an infusion's rate", () => {
  const noradrenaline = { name: "Norepinephrine", unit: "mcg/kg/min", min: 0, max: 2, step: 0.01, weightKg: 70, locale: "en" }
  it("warns in the rule's unit and in the pump's, converted with the strength and the weight", () => {
    expect(infusionEntryNotice({ ...noradrenaline, value: 5, entryUnit: "mcg/kg/min" })?.kind).toBe("ABOVE")
    expect(infusionEntryNotice({ ...noradrenaline, value: 1, entryUnit: "mcg/kg/min" })).toBeNull()
    const pump = { ...noradrenaline, concentration: "4 mg/50 mL", entryUnit: "mL/hr" }
    expect(infusionEntryNotice({ ...pump, value: 5000 })?.kind).toBe("ABOVE")
    expect(infusionEntryNotice({ ...pump, value: 5 })).toBeNull()
  })
  it("claims nothing when the range cannot be converted", () => {
    expect(infusionEntryNotice({ ...noradrenaline, value: 5000, entryUnit: "mL/hr" })).toBeNull()
  })
})

describe("what a dose box takes", () => {
  const acceptsTypedDose = (text: string, unit: string) => doseEntryRefusal({ text, unit, locale: "en" }) === null

  it("says why it refuses, in both languages", () => {
    expect(doseEntryRefusal({ text: "1000000", unit: "mcg", locale: "en" })).toEqual({ kind: "TOO_HIGH", text: "The most that can be entered is 100000 mcg. Check the dose and the unit." })
    expect(doseEntryRefusal({ text: "1000000", unit: "", locale: "bg" })?.text).toBe("Най-много може да се въведе 100000. Проверете дозата и мерната единица.")
    expect(doseEntryRefusal({ text: "1e5", unit: "mg", locale: "en" })).toEqual({ kind: "NOT_A_NUMBER", text: "Numbers only." })
    expect(doseEntryRefusal({ text: "-5", unit: "mg", locale: "bg" })?.text).toBe("Само числа.")
  })

  it("takes digits and one decimal point or comma, and nothing else", () => {
    for (const text of ["", "0", "12", "0.5", "0,5", ".", "5."]) expect(acceptsTypedDose(text, "mg"), text).toBe(true)
    for (const text of ["-5", "+5", "1e5", "5 mg", "1.2.3", "1,2.3", "abc", "Infinity"]) expect(acceptsTypedDose(text, "mg"), text).toBe(false)
  })
  it("stops at the most a box takes, far higher for international units", () => {
    expect(acceptsTypedDose("100000", "mcg")).toBe(true)
    expect(acceptsTypedDose("100001", "mcg")).toBe(false)
    expect(acceptsTypedDose("1000000", "mL/hr")).toBe(false)
    expect(acceptsTypedDose("24000000", "IU")).toBe(true)
    expect(acceptsTypedDose("100000001", "IU")).toBe(false)
    expect(maxTypedDose("IU/hr")).toBe(100_000_000)
    expect(maxTypedDose("mU/min")).toBe(100_000)
  })
})

describe("an entry refused before the sheet", () => {
  it("names what was typed and why it did not come along", () => {
    expect(notEnteredText({ typed: "1e5", reason: "Numbers only.", locale: "en" })).toBe("1e5 was not entered. Numbers only.")
    expect(notEnteredText({ typed: "-5", reason: "Само числа.", locale: "bg" })).toBe("-5 не е въведено. Само числа.")
    expect(notEnteredText({ typed: "5 mg", reason: otherUnitReason({ unit: "mcg", locale: "en" }), locale: "en" })).toBe("5 mg was not entered. This sheet uses mcg.")
    expect(notEnteredText({ typed: "5 mg", reason: otherUnitReason({ unit: "mcg", locale: "bg" }), locale: "bg" })).toBe("5 mg не е въведено. Тук дозата се въвежда в mcg.")
    expect(notEnteredText({ typed: "9".repeat(60), reason: "x", locale: "en" })).toBe(`${"9".repeat(20)}… was not entered. x`)
  })
})

describe("a drug with no unit", () => {
  it("takes the route's unit, and is left without one rather than called mg", () => {
    expect(drugOptionUnit({ metadata: { defaultRoute: "IV", routeModes: { IV: { unit: "mcg" } } } })).toBe("mcg")
    expect(drugOptionUnit({ metadata: null })).toBe("")
    expect(doseConfirmProblem({ dose: "5", unitMissing: true })).toBe("unit")
    expect(doseConfirmProblem({ dose: "", unitMissing: true })).toBe("dose")
    expect(doseConfirmProblem({ dose: "5" })).toBeNull()
  })
})

describe("- and + from a dose", () => {
  const bounds = { step: 1, min: 1, max: 11 }
  it("stay in the range", () => {
    expect(stepDose({ ...bounds, value: 11, direction: 1 })).toBe(11)
    expect(stepDose({ ...bounds, value: 1, direction: -1 })).toBe(1)
    expect(stepDose({ ...bounds, value: null, direction: 1 })).toBe(2)
    expect(stepDose({ step: 0.1, min: 0, max: 1, value: 0.2, direction: 1 })).toBe(0.3)
  })
  it("never jump from a number typed outside it", () => {
    expect(stepDose({ ...bounds, value: 100000, direction: 1 })).toBe(100000)
    expect(stepDose({ ...bounds, value: 100000, direction: -1 })).toBe(99999)
    expect(stepDose({ ...bounds, value: 0.5, direction: -1 })).toBe(0.5)
  })
})
