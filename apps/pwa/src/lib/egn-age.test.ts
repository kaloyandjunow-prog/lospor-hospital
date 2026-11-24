import { describe, expect, it } from "vitest"
import { egnAgePlan, formHasNoAge, formHoldsEgnAge } from "./egn-age"

// A valid ЕГН for a date of birth: the first six digits, a serial, and the check digit by the official weights.
function egnFor(year: number, month: number, day: number): string {
  const era = year >= 2000 ? 40 : 0
  const yy = String(year % 100).padStart(2, "0")
  const base = `${yy}${String(month + era).padStart(2, "0")}${String(day).padStart(2, "0")}`
  for (let tail = 0; tail < 1000; tail++) {
    const nine = `${base}${String(tail).padStart(3, "0")}`
    const weights = [2, 4, 8, 5, 10, 9, 7, 3, 6]
    const sum = nine.split("").reduce((total, digit, index) => total + Number(digit) * weights[index]!, 0)
    const check = sum % 11 === 10 ? 0 : sum % 11
    return `${nine}${check}`
  }
  throw new Error("no ЕГН")
}

const AS_OF = new Date(Date.UTC(2026, 10, 24))

describe("the age a valid ЕГН gives", () => {
  it("fills an adult case's age in years", () => {
    const plan = egnAgePlan(egnFor(1975, 3, 16), "ADULT", AS_OF)
    expect(plan).toMatchObject({ kind: "set", age: { value: 51, unit: "YEARS" }, patch: { ageYears: 51 } })
  })

  it("counts a birthday that has not come yet as the earlier age", () => {
    expect(egnAgePlan(egnFor(1975, 12, 31), "ADULT", AS_OF)).toMatchObject({ age: { value: 50, unit: "YEARS" } })
  })

  it("reads the 2000s: month 41 to 52 are January to December", () => {
    const plan = egnAgePlan(egnFor(2001, 5, 20), "ADULT", AS_OF)
    expect(plan).toMatchObject({ kind: "set", age: { value: 25, unit: "YEARS" } })
  })

  it("fills a paediatric case's age in the unit the bands use: days under 28 days, months under two years", () => {
    expect(egnAgePlan(egnFor(2026, 11, 10), "PEDIATRIC", AS_OF)).toMatchObject({ kind: "set", age: { value: 14, unit: "DAYS" }, patch: { ageValue: 14, ageUnit: "DAYS" } })
    expect(egnAgePlan(egnFor(2025, 6, 1), "PEDIATRIC", AS_OF)).toMatchObject({ kind: "set", age: { value: 17, unit: "MONTHS" }, patch: { ageValue: 17, ageUnit: "MONTHS" } })
    expect(egnAgePlan(egnFor(2018, 3, 1), "PEDIATRIC", AS_OF)).toMatchObject({ kind: "set", age: { value: 8, unit: "YEARS" }, patch: { ageValue: 8, ageUnit: "YEARS", ageYears: 8 } })
  })

  it("never changes the mode: a child's ЕГН in an adult case, and an adult's in a paediatric one, only say so", () => {
    expect(egnAgePlan(egnFor(2018, 3, 1), "ADULT", AS_OF)).toMatchObject({ kind: "other-mode", mode: "PEDIATRIC" })
    expect(egnAgePlan(egnFor(1975, 3, 16), "PEDIATRIC", AS_OF)).toMatchObject({ kind: "other-mode", mode: "ADULT" })
  })

  it("puts the eighteenth birthday in the adult band, and the day before it in the child's", () => {
    expect(egnAgePlan(egnFor(2008, 11, 24), "ADULT", AS_OF)).toMatchObject({ kind: "set", age: { value: 18, unit: "YEARS" } })
    expect(egnAgePlan(egnFor(2008, 11, 25), "ADULT", AS_OF)).toMatchObject({ kind: "other-mode", mode: "PEDIATRIC" })
  })

  it("gives nothing for an ЕГН that is not valid, or has no real date", () => {
    expect(egnAgePlan("7523169264", "ADULT", AS_OF)).toBeNull()
    expect(egnAgePlan("752316926", "ADULT", AS_OF)).toBeNull()
    expect(egnAgePlan("", "ADULT", AS_OF)).toBeNull()
    expect(egnAgePlan(null, "ADULT", AS_OF)).toBeNull()
    expect(egnAgePlan(egnFor(1975, 2, 31), "ADULT", AS_OF)).toBeNull()
  })
})

describe("what the form already holds", () => {
  const adult = egnAgePlan(egnFor(1975, 3, 16), "ADULT", AS_OF)
  const child = egnAgePlan(egnFor(2025, 6, 1), "PEDIATRIC", AS_OF)
  it("knows the plan's age when it is there", () => {
    if (adult?.kind !== "set" || child?.kind !== "set") throw new Error("plans")
    expect(formHoldsEgnAge(adult, { ageYears: 51 })).toBe(true)
    expect(formHoldsEgnAge(adult, { ageYears: 50 })).toBe(false)
    expect(formHoldsEgnAge(child, { ageValue: 17, ageUnit: "MONTHS" })).toBe(true)
    expect(formHoldsEgnAge(child, { ageValue: 17, ageUnit: "YEARS" })).toBe(false)
  })
  it("knows when there is no age at all", () => {
    expect(formHasNoAge({})).toBe(true)
    expect(formHasNoAge({ ageYears: null, ageValue: null })).toBe(true)
    expect(formHasNoAge({ ageYears: 40 })).toBe(false)
    expect(formHasNoAge({ ageValue: 3 })).toBe(false)
  })
})
