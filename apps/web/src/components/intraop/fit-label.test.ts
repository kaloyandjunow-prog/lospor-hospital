import { describe, expect, it } from "vitest"
import { fitWords, labelRoom, softBreaks } from "./fit-label"

describe("a bar's label in the room it has (10.19.2)", () => {
  it("never shows half a word, an open bracket or a loose separator", () => {
    const name = "Ringer's acetate (Sterofundin) · 500 mL"
    expect(fitWords(name, 400)).toBe(name)
    expect(fitWords(name, 230)).toBe("Ringer's acetate (Sterofundin)")
    expect(fitWords(name, 160)).toBe("Ringer's acetate")
    expect(fitWords(name, 74)).toBe("Ringer's")
    expect(fitWords(name, 30)).toBe("")
    expect(fitWords("10 mg/kg/h", 60)).toBe("10")
  })

  it("breaks a long word between syllables, and leaves short ones whole", () => {
    expect(softBreaks("Rocuronium").split("\u00AD")).toEqual(["Rocu", "ro", "nium"])
    expect(softBreaks("Paracetamol / Acetaminophen").split("\u00AD")).toEqual(["Para", "ce", "ta", "mol / Aceta", "mi", "nophen"])
    expect(softBreaks("Fentanyl")).toBe("Fentanyl")
  })

  it("counts the columns to the next change or the bar's end", () => {
    expect(labelRoom({ col: 2, lastCol: 5, changes: [2, 4], colW: 74 })).toBe(148)
    expect(labelRoom({ col: 4, lastCol: 5, changes: [2, 4], colW: 74, left: 10, right: 20 })).toBe(118)
  })
})
