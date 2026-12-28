// @vitest-environment jsdom
import { render, screen, fireEvent } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import { PremedicationPicker, type PremDoseCfg, type PremedAnnotation, type PremedCat } from "./PremedicationPicker"

const language = vi.hoisted(() => ({ locale: "en" }))
vi.mock("next-intl", () => ({ useLocale: () => language.locale }))

// As the paediatric rebuild hands them over for a 14 kg child, not the adult
// gram the picker used to show regardless of clinical mode.
const DOSES: Record<string, PremDoseCfg> = {
  Paracetamol: { dose: 210, unit: "mg", min: 10, max: 1000, step: 10, routes: ["PO", "IV"], defaultRoute: "PO", hint: "15 mg/kg PO" },
  Codeine: { dose: 0, unit: "mg", min: 0, max: 0, step: 1, routes: [], defaultRoute: "PO", hint: "" },
}

// Core's shape, the one the mobile sheet reads. A drug arrives carrying its own
// dose rather than as a bare name with the dosing fetched back separately.
const CATEGORIES: PremedCat[] = [{
  category: "Analgesics",
  drugs: [
    { name: "Paracetamol", ...DOSES.Paracetamol },
    { name: "Codeine", ...DOSES.Codeine },
  ],
}]

const ANNOTATIONS: Record<string, PremedAnnotation> = {
  Paracetamol: { kind: "calculated", perKg: 15, unit: "mg", weightUsedKg: 14, basis: "TBW", capped: false, cap: 1000 },
  Codeine: { kind: "withheld", reason: "Contraindicated in children" },
}

function open(extra: Partial<Parameters<typeof PremedicationPicker>[0]> = {}) {
  render(
    <PremedicationPicker
      label="Evening"
      value=""
      onChange={() => {}}
      categories={CATEGORIES}
      doses={DOSES}
      annotations={ANNOTATIONS}
      prospectiveGuidanceEnabled
      {...extra}
    />,
  )
  fireEvent.click(screen.getByRole("button", { name: /select|evening|—/i }))
}

describe("PremedicationPicker in paediatric mode", () => {
  it("shows a withheld drug with its reason and refuses to open it", () => {
    open()
    fireEvent.click(screen.getByText("Analgesics"))
    expect(screen.getByText("Contraindicated in children")).toBeTruthy()

    const codeine = screen.getByText("Codeine").closest("button")!
    expect(codeine.hasAttribute("disabled")).toBe(true)

    fireEvent.click(codeine)
    // Still on the drug list — no dose panel opened for a withheld drug.
    expect(screen.queryByText(/15 mg\/kg/)).toBeNull()
  })

  it("gives the reason in Bulgarian on a Bulgarian screen", () => {
    language.locale = "bg"
    try {
      open()
      fireEvent.click(screen.getByText("Аналгетици"))
      expect(screen.getByText("Противопоказан при деца")).toBeTruthy()
    } finally { language.locale = "en" }
  })

  it("keeps the calculated prefill, range and arithmetic visible by default", () => {
    open()
    fireEvent.click(screen.getByText("Analgesics"))
    fireEvent.click(screen.getByText("Paracetamol"))
    expect(screen.getByRole("spinbutton")).toHaveProperty("value", "210")
    expect(screen.getAllByText(/15 mg\/kg/).length).toBeGreaterThan(0)
    expect(screen.getByRole("slider")).toBeTruthy()
  })

  it("replaces the dose with the route's own when the route changes", () => {
    const view = (dose: number) => ({ dose, unit: "mg", min: 100, max: 1000, step: 50, hint: "" })
    const doseForRoute = vi.fn((_drug: string, route: string) => view(route === "IV" ? 180 : 210))
    open({ doseForRoute })

    fireEvent.click(screen.getByText("Analgesics"))
    fireEvent.click(screen.getByText("Paracetamol"))
    // The number field, not the range slider beside it — both carry the value.
    const doseField = screen.getByRole("spinbutton")
    expect(doseField).toHaveProperty("value", "210")

    fireEvent.click(screen.getByRole("button", { name: "IV" }))
    expect(doseForRoute).toHaveBeenCalledWith("Paracetamol", "IV")
    expect(doseField).toHaveProperty("value", "180")

    // A hand-typed dose is replaced too: routes differ up to tenfold.
    fireEvent.change(doseField, { target: { value: "999" } })
    fireEvent.click(screen.getByRole("button", { name: "PO" }))
    expect(doseField).toHaveProperty("value", "210")
  })

  it("shows the note and the arithmetic of the route chosen, not of the first one (10.19.2)", () => {
    const view = (route: string, perKg: number) => ({ dose: 100, unit: "mg", min: 10, max: 1000, step: 10, hint: `${perKg} mg/kg ${route}`, pediatric: { kind: "calculated" as const, perKg, unit: "mg", weightUsedKg: 12, basis: "TBW" as const, capped: false, cap: 1000 } })
    open({ doseForRoute: (_drug: string, route: string) => view(route, route === "IV" ? 7.5 : 15) })
    fireEvent.click(screen.getByText("Analgesics"))
    fireEvent.click(screen.getByText("Paracetamol"))
    fireEvent.click(screen.getByRole("button", { name: "IV" }))
    expect(screen.getByText("7.5 mg/kg IV")).toBeTruthy()
    expect(screen.getByText(/7\.5 mg\/kg × 12 kg/)).toBeTruthy()
    expect(screen.queryByText("15 mg/kg PO")).toBeNull()
  })

  it("keeps identity and routes but opens empty when the governed baseline is unavailable", () => {
    const doseForRoute = vi.fn(() => ({ dose: 180, unit: "mg", min: 100, max: 1000, step: 50, hint: "" }))
    open({ prospectiveGuidanceEnabled: false, doseForRoute })

    fireEvent.click(screen.getByText("Analgesics"))
    fireEvent.click(screen.getByText("Paracetamol"))
    const doseField = screen.getByRole("spinbutton")
    expect(doseField).toHaveProperty("value", "")
    expect(screen.getByRole("button", { name: "IV" })).toBeTruthy()

    fireEvent.change(doseField, { target: { value: "42" } })
    fireEvent.click(screen.getByRole("button", { name: "IV" }))
    expect(doseField).toHaveProperty("value", "")
    expect(doseForRoute).not.toHaveBeenCalled()
  })
})

describe("PremedicationPicker in adult mode", () => {
  it("is unchanged when no annotations are supplied", () => {
    render(
      <PremedicationPicker label="Evening" value="" onChange={() => {}}
        categories={CATEGORIES} doses={DOSES} prospectiveGuidanceEnabled />,
    )
    fireEvent.click(screen.getByRole("button", { name: /select|evening|—/i }))
    fireEvent.click(screen.getByText("Analgesics"))
    expect(screen.getByText("Codeine").closest("button")!.hasAttribute("disabled")).toBe(false)
    expect(screen.queryByText("Contraindicated in children")).toBeNull()
  })
})

describe("PremedicationPicker and the preop order", () => {
  it("offers no 'not applicable' in the preop order", () => {
    open({ allowNotApplicable: false })
    expect(screen.queryByText(/not applicable/i)).toBeNull()
    expect(screen.getByText("Analgesics")).toBeTruthy()
  })

  it("still offers it in the intraoperative record", () => {
    open()
    expect(screen.getByText(/not applicable/i)).toBeTruthy()
  })

  it("says a phase still holds the order, with an edit button beside it that opens the picker", () => {
    render(<PremedicationPicker label="Evening" value="Paracetamol 210 mg PO" onChange={() => {}} categories={CATEGORIES} doses={DOSES} prospectiveGuidanceEnabled asOrdered />)
    expect(screen.getByTestId("premedication-as-ordered").textContent).toContain("As ordered at the preop visit")
    expect(screen.queryByText("Analgesics")).toBeNull()
    fireEvent.click(screen.getByTestId("premedication-edit-ordered"))
    expect(screen.getByText("Analgesics")).toBeTruthy()
  })

  it("shows neither once the phase has been changed", () => {
    render(<PremedicationPicker label="Evening" value="Paracetamol 210 mg PO" onChange={() => {}} categories={CATEGORIES} doses={DOSES} prospectiveGuidanceEnabled />)
    expect(screen.queryByTestId("premedication-as-ordered")).toBeNull()
    expect(screen.queryByTestId("premedication-edit-ordered")).toBeNull()
  })
})
