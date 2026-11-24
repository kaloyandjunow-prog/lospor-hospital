import { describe, expect, it } from "vitest"
import { egnAgePlan, formHasNoAge, formHoldsEgnAge } from "./egn-age"

// A valid ЕГН for a date of birth: the first six digits, a serial, and the check digit by the official weights.
function egnFor(year: number, month: number, day: number): string {
  const era = year >= 2000 ? 40 : year < 1900 ? 20 : 0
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

// ── Before and after the year 2000, and leap years ─────────────────────────────────────────────────────────────────
// The month digits carry the century: 1800s add 20, 1900s add nothing, 2000s add 40. A wrong century is a wrong age by
// 100 years, which decides the clinical mode, so each side of every boundary is pinned.
import { egnBirthDate } from "@lospor/core/ehr-age"

const utc = (year: number, month: number, day: number) => new Date(Date.UTC(year, month - 1, day))
const ageOnDay = (egn: string, asOf: Date) => {
  const plan = egnAgePlan(egn, "ADULT", asOf) ?? egnAgePlan(egn, "PEDIATRIC", asOf)
  return plan?.age ?? null
}

describe("the century in the ЕГН", () => {
  it("reads the three centuries from the month digits", () => {
    expect(egnBirthDate(egnFor(1800, 1, 1))).toEqual(utc(1800, 1, 1))     // month 21
    expect(egnBirthDate(egnFor(1899, 12, 31))).toEqual(utc(1899, 12, 31)) // month 32
    expect(egnBirthDate(egnFor(1900, 1, 1))).toEqual(utc(1900, 1, 1))     // month 01
    expect(egnBirthDate(egnFor(1999, 12, 31))).toEqual(utc(1999, 12, 31)) // month 12
    expect(egnBirthDate(egnFor(2000, 1, 1))).toEqual(utc(2000, 1, 1))     // month 41
    expect(egnBirthDate(egnFor(2099, 12, 31))).toEqual(utc(2099, 12, 31)) // month 52
  })

  it("writes the month the way the ЕГН does on each side of 2000", () => {
    expect(egnFor(1999, 12, 31).slice(0, 6)).toBe("991231")
    expect(egnFor(2000, 1, 1).slice(0, 6)).toBe("004101")
    expect(egnFor(2000, 12, 31).slice(0, 6)).toBe("005231")
    expect(egnFor(1899, 12, 31).slice(0, 6)).toBe("993231")
  })

  it("refuses the month digits that belong to no century", () => {
    for (const month of [13, 19, 20, 33, 39, 40, 53, 60]) {
      const nine = `99${String(month).padStart(2, "0")}01000`
      const weights = [2, 4, 8, 5, 10, 9, 7, 3, 6]
      const sum = nine.split("").reduce((total, digit, index) => total + Number(digit) * weights[index]!, 0)
      expect(egnBirthDate(`${nine}${sum % 11 === 10 ? 0 : sum % 11}`), `month ${month}`).toBeNull()
    }
  })

  it("gives the same age to someone born on the last day of 1999 and the first of 2000, on every day around the boundary", () => {
    const before = egnFor(1999, 12, 31)
    const after = egnFor(2000, 1, 1)
    // 2025-12-31: the one born on 1999-12-31 has had the birthday today; the one born on 2000-01-01 has not.
    expect(ageOnDay(before, utc(2025, 12, 31))).toEqual({ value: 26, unit: "YEARS" })
    expect(ageOnDay(after, utc(2025, 12, 31))).toEqual({ value: 25, unit: "YEARS" })
    // The next day both have had it.
    expect(ageOnDay(before, utc(2026, 1, 1))).toEqual({ value: 26, unit: "YEARS" })
    expect(ageOnDay(after, utc(2026, 1, 1))).toEqual({ value: 26, unit: "YEARS" })
    // The day before the birthday the earlier one is a year older still.
    expect(ageOnDay(before, utc(2025, 12, 30))).toEqual({ value: 25, unit: "YEARS" })
  })

  it("does not take a 2000s birth for a 1900s one", () => {
    // 2005 and 1905 have the same year digits; only the month's 40 tells them apart.
    expect(ageOnDay(egnFor(2005, 6, 15), utc(2026, 11, 24))).toEqual({ value: 21, unit: "YEARS" })
    expect(ageOnDay(egnFor(1905, 6, 15), utc(2026, 11, 24))).toEqual({ value: 121, unit: "YEARS" })
  })

  it("puts a child born after 2000 in the paediatric bands, and a 1900s birth in the adult band", () => {
    expect(egnAgePlan(egnFor(2020, 6, 15), "ADULT", AS_OF)).toMatchObject({ kind: "other-mode", mode: "PEDIATRIC" })
    expect(egnAgePlan(egnFor(1920, 6, 15), "ADULT", AS_OF)).toMatchObject({ kind: "set", age: { value: 106, unit: "YEARS" } })
  })
})

describe("leap years", () => {
  it("accepts 29 February only in a leap year: every fourth year, but a century only when divisible by 400", () => {
    expect(egnBirthDate(egnFor(2000, 2, 29))).toEqual(utc(2000, 2, 29)) // a leap century
    expect(egnBirthDate(egnFor(2004, 2, 29))).toEqual(utc(2004, 2, 29))
    expect(egnBirthDate(egnFor(1996, 2, 29))).toEqual(utc(1996, 2, 29))
    expect(egnBirthDate(egnFor(1904, 2, 29))).toEqual(utc(1904, 2, 29))
    expect(egnBirthDate(egnFor(1900, 2, 29))).toBeNull() // not a leap century
    expect(egnBirthDate(egnFor(1800, 2, 29))).toBeNull() // not a leap century
    expect(egnBirthDate(egnFor(2001, 2, 29))).toBeNull()
    expect(egnBirthDate(egnFor(1999, 2, 29))).toBeNull()
  })

  it("gives no age for a valid check digit over a date that never existed", () => {
    expect(egnAgePlan(egnFor(1900, 2, 29), "ADULT", AS_OF)).toBeNull()
    expect(egnAgePlan(egnFor(2023, 2, 29), "ADULT", AS_OF)).toBeNull()
    expect(egnAgePlan(egnFor(2000, 4, 31), "ADULT", AS_OF)).toBeNull()
    expect(egnAgePlan(egnFor(2000, 2, 30), "ADULT", AS_OF)).toBeNull()
  })

  it("counts the birthday of someone born on 29 February from 1 March in a year that has none, and on 29 February in a leap year", () => {
    const born = egnFor(2000, 2, 29)
    expect(ageOnDay(born, utc(2025, 2, 28))).toEqual({ value: 24, unit: "YEARS" })
    expect(ageOnDay(born, utc(2025, 3, 1))).toEqual({ value: 25, unit: "YEARS" })
    expect(ageOnDay(born, utc(2028, 2, 28))).toEqual({ value: 27, unit: "YEARS" })
    expect(ageOnDay(born, utc(2028, 2, 29))).toEqual({ value: 28, unit: "YEARS" })
  })

  it("puts the eighteenth birthday of a leap-day birth on 1 March in a year that has no 29 February", () => {
    const born = egnFor(2008, 2, 29)
    expect(egnAgePlan(born, "ADULT", utc(2026, 2, 28))).toMatchObject({ kind: "other-mode", mode: "PEDIATRIC" })
    expect(egnAgePlan(born, "ADULT", utc(2026, 3, 1))).toMatchObject({ kind: "set", age: { value: 18, unit: "YEARS" } })
    // The same birth, in a year that does have the day (2044), is adult on 29 February itself.
    expect(egnAgePlan(born, "ADULT", utc(2026, 2, 28))?.kind).toBe("other-mode")
  })

  it("counts the days between a birth and a date across a leap day", () => {
    // Born 20 February, a child of ten days on 1 March: ten days in a leap year, nine in a year that is not.
    expect(ageOnDay(egnFor(2024, 2, 20), utc(2024, 3, 1))).toEqual({ value: 10, unit: "DAYS" })
    expect(ageOnDay(egnFor(2023, 2, 20), utc(2023, 3, 1))).toEqual({ value: 9, unit: "DAYS" })
  })

  it("counts the months of a child born on 29 February: the month is not complete until the same day, or the month's end", () => {
    const born = egnFor(2024, 2, 29)
    expect(ageOnDay(born, utc(2025, 2, 28))).toEqual({ value: 11, unit: "MONTHS" })
    expect(ageOnDay(born, utc(2025, 3, 1))).toEqual({ value: 12, unit: "MONTHS" })
    // Two years old once 24 completed months pass, and then the unit is years.
    expect(ageOnDay(born, utc(2026, 2, 28))).toEqual({ value: 23, unit: "MONTHS" })
    expect(ageOnDay(born, utc(2026, 3, 1))).toEqual({ value: 2, unit: "YEARS" })
  })
})
