import { describe, expect, it } from "vitest"
import type { PremedicationDrug } from "./option-library"
import { pediatricPremedRouteView } from "./pediatric-premedication-library"

const midazolam = { name: "Midazolam", dose: 6, unit: "mg", min: 0.5, max: 15, step: 0.5, routes: ["PO", "IV"], defaultRoute: "PO", hint: "0.5 mg/kg PO" } as PremedicationDrug
const child = { weightKg: 12, heightCm: 88, sex: "MALE", age: { value: 2, unit: "YEARS" as const } }

describe("pediatricPremedRouteView", () => {
  it("takes the range, the step, the note and the arithmetic from the route chosen", () => {
    expect(pediatricPremedRouteView(midazolam, "PO", child)).toMatchObject({ dose: 6, max: 15, step: 0.5, pediatric: { kind: "calculated", perKg: 0.5 } })
    const iv = pediatricPremedRouteView(midazolam, "IV", child)
    expect(iv).toMatchObject({ max: 5, step: 0.1, hint: "0.05 mg/kg IV, titrated", pediatric: { kind: "calculated", perKg: 0.05 } })
    expect(iv.dose).toBeLessThan(1)
  })

  it("has no dose for a route without a rule, and says why", () => {
    expect(pediatricPremedRouteView(midazolam, "PR", child)).toMatchObject({ dose: null, hint: "", pediatric: { kind: "manual" } })
  })
})
