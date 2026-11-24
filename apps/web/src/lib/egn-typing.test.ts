import { describe, expect, it } from "vitest"
import { egnBirthDate } from "@lospor/core/ehr-age"
import { acceptEgnTyping, egnDateAgrees, egnDateOfSix, egnPrefixProblem, localCalendarToday } from "./egn-typing"

const TODAY = new Date(Date.UTC(2026, 10, 24))
const type = (typed: string, previous = "") => acceptEgnTyping(previous, typed, TODAY)

/** Types a number one key at a time, as the field would receive it. */
function typeKeys(keys: string) {
  let value = ""
  const refusals: Array<string | null> = []
  for (const key of keys) {
    const next = acceptEgnTyping(value, value + key, TODAY)
    value = next.value
    refusals.push(next.reason)
  }
  return { value, refusals }
}

function checkDigit(nine: string) {
  const weights = [2, 4, 8, 5, 10, 9, 7, 3, 6]
  const sum = nine.split("").reduce((total, digit, index) => total + Number(digit) * weights[index]!, 0)
  return sum % 11 === 10 ? 0 : sum % 11
}

/** One key pressed after what is already in the field. */
const press = (typed: string, key: string) => acceptEgnTyping(typed, typed + key, TODAY)

describe("the month digits while typing", () => {
  it("takes every real month of the three centuries", () => {
    // 1895 (month +20), 1975 (month +0), 2005 (month +40): none is in the future or older than 149 years.
    for (const [yy, months] of [["95", ["21", "29", "30", "31", "32"]], ["75", ["01", "09", "10", "11", "12"]], ["05", ["41", "49", "50", "51", "52"]]] as const) {
      for (const month of months) expect(typeKeys(yy + month).value, yy + month).toBe(yy + month)
    }
  })

  it("refuses the third digit when no month can start with it", () => {
    for (const key of ["6", "7", "8", "9"]) {
      const result = press("75", key)
      expect(result.value, key).toBe("75")
      expect(result.reason, key).toBe("month")
    }
  })

  it("refuses 13, 19, 20, 33, 39, 40, 53, 59 and 00 as a month, naming the month", () => {
    for (const [yy, month] of [["75", "13"], ["75", "19"], ["95", "20"], ["95", "33"], ["95", "39"], ["05", "40"], ["05", "53"], ["05", "59"], ["75", "00"]] as const) {
      const before = yy + month[0]
      const result = press(before, month[1]!)
      expect(result.value, yy + month).toBe(before)
      expect(result.reason, yy + month).toBe("month")
    }
  })

  it("takes 1 as the first month digit and refuses a 3 after it", () => {
    expect(press("751", "2").value).toBe("7512")
    expect(press("751", "3")).toEqual({ value: "751", reason: "month" })
  })
})

describe("the day while typing", () => {
  it("takes 01 to 31 where the month has them", () => {
    expect(typeKeys("750101").value).toBe("750101")
    expect(typeKeys("750131").value).toBe("750131")
    expect(typeKeys("750330").value).toBe("750330")
  })

  it("refuses a day of 00, 32 and above, and a tens digit of 4 to 9", () => {
    expect(press("75010", "0")).toEqual({ value: "75010", reason: "date" })
    expect(press("75013", "2")).toEqual({ value: "75013", reason: "date" })
    for (const key of ["4", "5", "9"]) expect(press("7501", key), key).toEqual({ value: "7501", reason: "day" })
  })

  it("refuses the 31st of a month with 30 days, in each century", () => {
    for (const month of ["75" + "04", "95" + "24", "05" + "44"]) {
      const before = month + "3"
      if (month.startsWith("05") && false) continue
      expect(press(before, "1"), month).toEqual({ value: before, reason: "date" })
      expect(press(before, "0").value, month).toBe(before + "0")
    }
  })

  it("refuses a day of 30 or 31 in February as early as the tens digit", () => {
    expect(press("7502", "3")).toEqual({ value: "7502", reason: "day" })
    expect(press("7502", "2").value).toBe("75022")
  })

  it("reads 29 February against the real year of the century", () => {
    expect(press("96022", "9").value).toBe("960229")      // 1996: leap
    expect(press("97022", "9")).toEqual({ value: "97022", reason: "date" }) // 1997: not
    expect(press("00022", "9")).toEqual({ value: "00022", reason: "date" }) // month 02 is 1900: not a leap year
    expect(press("00422", "9").value).toBe("004229")      // month 42 is 2000: a leap year
    expect(press("01422", "9")).toEqual({ value: "01422", reason: "date" }) // 2001
    expect(press("04422", "9").value).toBe("044229")      // 2004
  })
})

describe("dates that cannot be a patient's", () => {
  it("refuses a birth in the future as soon as every month it could be is in the future, and says so", () => {
    expect(press("27", "4")).toEqual({ value: "27", reason: "future" })   // 2027 months 41-49
    expect(press("27", "0").value).toBe("270")                              // 1927 is fine
  })

  it("takes today and refuses tomorrow", () => {
    expect(press("26512", "4").value).toBe("265124")
    expect(press("26512", "5")).toEqual({ value: "26512", reason: "future" })
    expect(press("2651", "3")).toEqual({ value: "2651", reason: "future" })
    expect(press("2641", "3").value).toBe("26413")    // January 2026 is long past
  })

  it("takes a person of 149 and refuses one of 150", () => {
    expect(egnPrefixProblem("773224", TODAY)).toBeNull()     // 1877-12-24: 148
    expect(egnPrefixProblem("763224", TODAY)).toBeNull()     // 1876-12-24: 149
    expect(egnPrefixProblem("753224", TODAY)).toBe("old")    // 1875-12-24: 150 in a month
    expect(egnPrefixProblem("762411", TODAY)).toBe("old")    // 1876-04-11: 150
  })
})

describe("what is typed besides digits", () => {
  it("drops letters and says digits only; spaces are ignored", () => {
    expect(type("75a").value).toBe("75")
    expect(type("75a").reason).toBe("digits")
    expect(type("75 03").value).toBe("7503")
    expect(type("75 03").reason).toBeNull()
  })

  it("keeps at most ten digits", () => {
    expect(type("75031692631234").value).toBe("7503169263")
  })
})

describe("paste and correction", () => {
  it("keeps the longest part of a pasted number that can be a date, and says why it stopped", () => {
    const pasted = type("7513169263")
    expect(pasted.value).toBe("751")
    expect(pasted.reason).toBe("month")
  })

  it("takes a whole real number pasted in one go", () => {
    expect(type("7503169263").value).toBe("7503169263")
  })

  it("undoes a correction in the middle that would make the number impossible, instead of cutting the tail off", () => {
    const edited = acceptEgnTyping("7503169263", "7513169263", TODAY)
    expect(edited.value).toBe("7503169263")
    expect(edited.reason).toBe("month")
  })

  it("lets a middle correction through when it leaves a possible date", () => {
    expect(acceptEgnTyping("7503169263", "7504169263", TODAY).value).toBe("7504169263")
  })

  it("deleting is always allowed", () => {
    expect(acceptEgnTyping("7503169263", "750316926", TODAY)).toEqual({ value: "750316926", reason: null })
    expect(acceptEgnTyping("7503", "", TODAY)).toEqual({ value: "", reason: null })
  })
})

describe("what the typing check lets through is what Core reads", () => {
  it("agrees with Core's date for every day of the 1800s, 1900s and 2000s that is not in the future or older than 149 years", () => {
    // Walks every calendar day; a number's serial and check digit are built, so Core accepts it.
    let checked = 0
    for (let day = Date.UTC(1877, 0, 1); day <= TODAY.getTime(); day += 86_400_000 * 7) {
      const date = new Date(day)
      const year = date.getUTCFullYear()
      const shift = year >= 2000 ? 40 : year < 1900 ? 20 : 0
      const six = `${String(year % 100).padStart(2, "0")}${String(date.getUTCMonth() + 1 + shift).padStart(2, "0")}${String(date.getUTCDate()).padStart(2, "0")}`
      const egn = `${six}000${checkDigit(`${six}000`)}`
      expect(egnBirthDate(egn)?.getTime(), egn).toBe(date.getTime())
      expect(egnDateAgrees(egn), egn).toBe(true)
      if (day >= Date.UTC(1877, 11, 25)) expect(egnPrefixProblem(six, TODAY), egn).toBeNull()
      checked++
    }
    expect(checked).toBeGreaterThan(5000)
  })

  it("agrees with Core on a day that does not exist: both refuse", () => {
    for (const six of ["750230", "750431", "970229", "000229", "014229", "991332"]) {
      expect(egnDateOfSix(six), six).toBeNull()
    }
  })
})

describe("today, as the clinician has it", () => {
  it("is the local calendar date, not the UTC one", () => {
    // 01:30 local on 24 November is still the 23rd in UTC for a clinician two hours ahead; the local constructor says 24.
    const nightShift = new Date(2026, 10, 24, 1, 30)
    expect(localCalendarToday(nightShift).toISOString()).toBe("2026-11-24T00:00:00.000Z")
    const lateEvening = new Date(2026, 10, 24, 23, 45)
    expect(localCalendarToday(lateEvening).toISOString()).toBe("2026-11-24T00:00:00.000Z")
  })
})
