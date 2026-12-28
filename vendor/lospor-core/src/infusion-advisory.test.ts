import { describe, expect, it } from "vitest"
import { infusionAdvisoryText } from "./infusion-advisory"
import { createPediatricInfusionProfileSeeds } from "./pediatric-infusion-profiles"

const notes = (["v2", "v3", "v4"] as const).flatMap(edition => createPediatricInfusionProfileSeeds(undefined, edition))
  .flatMap(seed => seed.payload.advisory ? [{ item: seed.payload.itemKey, text: seed.payload.advisory }] : [])
const numbers = (text: string) => (text.replace(/(\d),(\d)/g, "$1.$2").match(/\d+(\.\d+)?/g) ?? []).sort()

describe("infusionAdvisoryText", () => {
  it("has every built-in note in Bulgarian, with the same numbers", () => {
    expect(notes.length).toBeGreaterThan(40)
    for (const { item, text } of notes) {
      const bg = infusionAdvisoryText(text, "bg")!
      expect(bg, `${item}: ${text}`).toMatch(/[а-я]{3}/)
      expect(bg, `${item}: ${text}`).not.toMatch(/\b(the|above|required|use|line|weight)\b/i)
      expect(numbers(bg), `${item}: ${text}`).toEqual(numbers(text))
    }
  })
  it("translates a note followed by the common weight note", () => {
    const insulin = notes.find(note => note.text.startsWith("Never automatically add a bolus"))!
    expect(infusionAdvisoryText(insulin.text, "bg")).toMatch(/^Никога не добавяй автоматично болус\..*McLaren/)
  })
  it("leaves English, a hospital's own note and nothing as they are", () => {
    expect(infusionAdvisoryText("Local protocol required.", "en")).toBe("Local protocol required.")
    expect(infusionAdvisoryText("Обади се на Иванов", "bg")).toBe("Обади се на Иванов")
    expect(infusionAdvisoryText(null, "bg")).toBeUndefined()
  })
})
