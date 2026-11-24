import { describe, expect, it } from "vitest"
import { egnAgePlan, egnSex, formHasNoAge, formHoldsEgnAge } from "./egn-age"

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

// ── The age unit the child's field takes, and what depends on it ───────────────────────────────────────────────────
import { normalizePediatricAge, pediatricAgeGroup, pediatricAgeToApproximateDays, validateClinicalModeAge } from "@lospor/core/pediatric"

const childAge = (born: [number, number, number], asOf: Date) => {
  const plan = egnAgePlan(egnFor(...born), "PEDIATRIC", asOf)
  if (plan?.kind !== "set") throw new Error("no plan")
  return plan
}

describe("the unit of a child's age, and the group it leads to", () => {
  it("keeps the days up to 27, then goes to months only once a whole month has passed", () => {
    expect(childAge([2026, 11, 1], utc(2026, 11, 24)).age).toEqual({ value: 23, unit: "DAYS" })
    expect(childAge([2026, 10, 28], utc(2026, 11, 24)).age).toEqual({ value: 27, unit: "DAYS" })
    expect(childAge([2026, 10, 27], utc(2026, 11, 24)).age).toEqual({ value: 28, unit: "DAYS" })
    expect(childAge([2026, 10, 25], utc(2026, 11, 24)).age).toEqual({ value: 30, unit: "DAYS" })
    expect(childAge([2026, 10, 24], utc(2026, 11, 24)).age).toEqual({ value: 1, unit: "MONTHS" })
  })

  it("never calls a child of 28 to 30 days '0 months': that read as a newborn", () => {
    // Core alone says 0 months here; the form reads that as 0 days and puts the child in the newborn group.
    for (const born of [[2026, 10, 27], [2026, 10, 26], [2026, 10, 25]] as const) {
      const plan = childAge([...born], utc(2026, 11, 24))
      expect(plan.age.unit).toBe("DAYS")
      const group = pediatricAgeGroup(pediatricAgeToApproximateDays(plan.age.value, plan.age.unit))
      expect(group, `born ${born.join("-")}`).not.toBe("NEONATE")
    }
    expect(pediatricAgeGroup(pediatricAgeToApproximateDays(childAge([2026, 11, 2], utc(2026, 11, 24)).age.value, "DAYS"))).toBe("NEONATE")
  })

  it("keeps a child born on 31 January in days through February, where no calendar month has completed", () => {
    expect(childAge([2026, 1, 31], utc(2026, 2, 28)).age).toEqual({ value: 28, unit: "DAYS" })
    // On 1 March it is 29 days and Core counts one month: still the infant group, so nothing is lost.
    expect(childAge([2026, 1, 31], utc(2026, 3, 1)).age).toEqual({ value: 1, unit: "MONTHS" })
    expect(childAge([2026, 1, 31], utc(2026, 3, 31)).age).toEqual({ value: 2, unit: "MONTHS" })
  })

  it("uses months from two months to 23, and years from two years, never rounding a child up into the next group", () => {
    expect(childAge([2025, 11, 25], utc(2026, 11, 24)).age).toEqual({ value: 11, unit: "MONTHS" }) // a day short of a year
    expect(childAge([2024, 11, 25], utc(2026, 11, 24)).age).toEqual({ value: 23, unit: "MONTHS" })
    expect(childAge([2024, 11, 24], utc(2026, 11, 24)).age).toEqual({ value: 2, unit: "YEARS" })
    expect(childAge([2020, 11, 25], utc(2026, 11, 24)).age).toEqual({ value: 5, unit: "YEARS" })     // not yet six
    expect(childAge([2009, 11, 25], utc(2026, 11, 24)).age).toEqual({ value: 16, unit: "YEARS" })    // a day short of seventeen
  })

  it("lands in the age group the child is really in, at every group boundary", () => {
    const group = (born: [number, number, number]) => {
      const age = childAge(born, utc(2026, 11, 24)).age
      return pediatricAgeGroup(pediatricAgeToApproximateDays(age.value, age.unit))
    }
    expect(group([2026, 11, 1])).toBe("NEONATE")
    expect(group([2026, 10, 26])).toBe("INFANT")      // 29 days
    expect(group([2025, 11, 25])).toBe("INFANT")      // a day short of a year
    expect(group([2025, 11, 24])).toBe("TODDLER")     // one year
    expect(group([2023, 11, 25])).toBe("TODDLER")     // a day short of three
    expect(group([2023, 11, 24])).toBe("PRESCHOOL")
    expect(group([2020, 11, 25])).toBe("PRESCHOOL")
    expect(group([2020, 11, 24])).toBe("SCHOOL_AGE")
    expect(group([2014, 11, 25])).toBe("SCHOOL_AGE")  // a day short of twelve
    expect(group([2014, 11, 24])).not.toBe("SCHOOL_AGE") // twelve: the adolescent group
  })

  it("is accepted by the form's own rules: the clinical mode check and the stored completed years", () => {
    for (const born of [[2026, 11, 20], [2026, 10, 26], [2026, 4, 2], [2024, 11, 25], [2012, 6, 6], [2008, 11, 25]] as const) {
      const plan = childAge([...born], utc(2026, 11, 24))
      expect(validateClinicalModeAge("PEDIATRIC", plan.age).valid, born.join("-")).toBe(true)
      expect(normalizePediatricAge({ value: plan.age.value, unit: plan.age.unit })).not.toBeNull()
    }
    // 18 is an adult: the mode check says so and the plan only names the other mode.
    expect(validateClinicalModeAge("PEDIATRIC", childAge([2008, 11, 25], utc(2026, 11, 24)).age).valid).toBe(true)
    expect(egnAgePlan(egnFor(2008, 11, 24), "PEDIATRIC", utc(2026, 11, 24))).toMatchObject({ kind: "other-mode", mode: "ADULT" })
  })

  it("gives no age to an ЕГН that makes a patient older than the form takes", () => {
    expect(egnAgePlan(egnFor(1876, 1, 1), "ADULT", utc(2026, 11, 24))).toBeNull()
    expect(egnAgePlan(egnFor(1877, 12, 24), "ADULT", utc(2026, 11, 24))).toMatchObject({ kind: "set", age: { value: 148, unit: "YEARS" } })
  })
})

describe("the sex an ЕГН records", () => {
  // egnFor builds the serial 000 (ninth digit 0); a number with another ninth digit is built here.
  const withNinth = (digit: number) => {
    const eight = "75031690"
    const nine = `${eight}${digit}`
    const weights = [2, 4, 8, 5, 10, 9, 7, 3, 6]
    const sum = nine.split("").reduce((total, d, index) => total + Number(d) * weights[index]!, 0)
    return `${nine}${sum % 11 === 10 ? 0 : sum % 11}`
  }
  it("reads an even ninth digit as a man and an odd one as a woman", () => {
    for (const digit of [0, 2, 4, 6, 8]) expect(egnSex(withNinth(digit)), String(digit)).toBe("MALE")
    for (const digit of [1, 3, 5, 7, 9]) expect(egnSex(withNinth(digit)), String(digit)).toBe("FEMALE")
  })
  it("gives nothing for a number that is not a valid ЕГН", () => {
    expect(egnSex("7503169260")).toBeNull()
    expect(egnSex("75031690")).toBeNull()
    expect(egnSex("")).toBeNull()
    expect(egnSex(null)).toBeNull()
  })
})
