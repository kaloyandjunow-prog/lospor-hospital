import { describe, expect, it } from "vitest"
import { conflictValueText } from "./conflict-value"

const words = { yes: "Да", no: "Не", bg: true, field: (key: string) => ({ systolic: "АН сис" } as Record<string, string>)[key] ?? null, time: () => "11:28" }

describe("a value in the conflict window (10.19.2)", () => {
  it("is words, never raw text", () => {
    expect(conflictValueText([{ label: "Type 2 diabetes", labelBg: "Диабет тип 2", code: "E11.9" }, { name: "Аспирин", dose: 100, unit: "mg" }], words)).toBe("Диабет тип 2, Аспирин 100 mg")
    expect(conflictValueText([{ systolic: 62, eventId: "x", at: "2026-12-25T09:28:00.000Z" }], words)).toBe("АН сис: 62; at: 11:28")
    expect([conflictValueText(true, words), conflictValueText([], words), conflictValueText(null, words), conflictValueText(0, words)]).toEqual(["Да", "—", "—", "0"])
  })
})
