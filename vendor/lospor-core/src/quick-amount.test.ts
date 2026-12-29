import { describe, expect, it } from "vitest"
import { amountProposals, mistypedAmount, overLimitUnit, parseAmountQuery, parsePressureQuery, routeRefusal, sameTypedUnit } from "./quick-amount"
import { usualBodySize } from "./usual-values"

const propofol = { routes: ["IV"], profiles: { IV: { unit: "mg", min: 10, max: 300 } } }

describe("an amount typed after a name", () => {
  it("is offered in the library's unit, with its route", () => {
    expect(parseAmountQuery("пропофол 160")).toEqual({ text: "пропофол", amount: 160, unitHint: null })
    expect(amountProposals("drug", propofol, 160, null)).toEqual([{ amount: 160, unit: "mg", route: "IV", outOfRange: false }])
  })

  it("is offered above the range, and says so; above what a box takes it is not", () => {
    expect(amountProposals("drug", propofol, 900, null)[0]).toMatchObject({ amount: 900, outOfRange: true })
    expect(amountProposals("drug", propofol, 1_000_000, null)).toEqual([])
    expect(overLimitUnit(propofol, 1_000_000)).toBe("mg")
  })

  it("is never guessed from a slip of the finger", () => {
    const finds = (text: string) => "propofol".startsWith(text.toLowerCase())
    expect(mistypedAmount("prop 1e5", finds)).toEqual({ name: "prop", typed: "1e5" })
    expect(mistypedAmount("prop 160", finds)).toBeNull()
  })

  it("knows one unit under its spellings", () => {
    expect(sameTypedUnit("mL/h", "ml/hr")).toBe(true)
    expect(sameTypedUnit("µg", "mcg")).toBe(true)
    expect(sameTypedUnit("mg", "mcg")).toBe(false)
  })
})

describe("a blood pressure typed in the search", () => {
  it("is read alone or after its name", () => {
    for (const text of ["120/70", " 120 / 70 ", "BP 120/70", "кръвно 120/70", "АН 120/70"]) {
      expect(parsePressureQuery(text), text).toEqual({ systolic: 120, diastolic: 70, refused: false })
    }
  })

  it("is refused when it cannot be one, and not read out of a medicine or half typed", () => {
    expect(parsePressureQuery("70/120")).toMatchObject({ refused: true })
    expect(parsePressureQuery("900/70")).toMatchObject({ refused: true })
    for (const text of ["fent 10/20", "120/", "120", "120/7", "propofol 120/70"]) expect(parsePressureQuery(text), text).toBeNull()
  })
})

describe("where a wheel starts", () => {
  it("follows the age", () => {
    expect(usualBodySize(0)).toEqual({ heightCm: 70, weightKg: 8 })
    expect(usualBodySize(7.5)).toEqual({ heightCm: 122, weightKg: 23 })
    expect(usualBodySize(40)).toEqual({ heightCm: 170, weightKg: 75 })
    expect(usualBodySize(null)).toEqual({ heightCm: 170, weightKg: 75 })
    expect(usualBodySize(undefined, true)).toEqual({ heightCm: 122, weightKg: 23 })
  })
})

describe("a route typed beside the amount", () => {
  const midazolam = { routes: ["IV", "IM", "PO"], profiles: { IV: { unit: "mg", min: 0, max: 10 }, IM: { unit: "mg", min: 0, max: 10 }, PO: { unit: "mg", min: 0, max: 20 } } }
  it("is read before or after it, in both alphabets", () => {
    for (const text of ["мидаз 8мг по", "мидаз 8 мг по", "мидаз перо 8мг", "мидаз перо 8 мг", "мидаз 8 per os", "мидаз пер ос 8", "мидаз 8 мг p.o."]) {
      expect(parseAmountQuery(text), text).toMatchObject({ text: "мидаз", amount: 8, route: "PO" })
      expect(mistypedAmount(text, name => "мидазолам".startsWith(name)), text).toBeNull()
    }
    expect(parseAmountQuery("midaz 2 iv")).toMatchObject({ route: "IV" })
  })
  it("offers that route only, and says when the medicine has none", () => {
    expect(amountProposals("drug", midazolam, 8, "мг", "PO")).toEqual([{ amount: 8, unit: "mg", route: "PO", outOfRange: false }])
    expect(amountProposals("drug", propofol, 160, null, "PO")).toEqual([])
    expect(routeRefusal(propofol, "PO", "bg")).toContain("Перорално")
    expect(routeRefusal(midazolam, "PO", "bg")).toBeNull()
  })
  it("is waited for while it is typed, and never taken from a name or a unit", () => {
    const half = parseAmountQuery("мидаз 8мг п")
    expect(half).toEqual({ text: "мидаз", amount: 8, unitHint: "мг" })
    expect(parseAmountQuery("insulin 8 i")).toEqual({ text: "insulin", amount: 8, unitHint: "i" })
    expect(parseAmountQuery("ропи 5")).toEqual({ text: "ропи", amount: 5, unitHint: null })
  })
})
