import { describe, expect, it } from "vitest"
import { diagnosisFreeTextRow } from "./diagnosis-free-text"

describe("the typed-as-written row of a diagnosis field (10.9.0)", () => {
  const row = diagnosisFreeTextRow((key, values) => (values ? `${key}:${values.typed}` : key))
  it("offers what was typed, and marks a pill that has no ICD-10 code", () => {
    expect(row.label("rare syndrome")).toBe("preop.diagnosisAddTyped:rare syndrome")
    expect(row.typedMark).toBe("preop.diagnosisTypedMark")
    expect(row.isTyped({ label: "rare syndrome" } as never)).toBe(true)
    expect(row.isTyped({ label: "Essential hypertension", code: "I10" } as never)).toBe(false)
  })
})
