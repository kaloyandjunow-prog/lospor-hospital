// @vitest-environment jsdom
import { render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import { isPlacedPreopError, preopSectionForErrors, PREOP_ERROR_SUMMARY } from "@/lib/readiness-focus"
import { PreopErrorSummary } from "./PreopErrorSummary"

vi.mock("next-intl", () => ({ useTranslations: () => (key: string, values?: Record<string, string>) => values?.field ? `${key}(${values.field})` : key }))

describe("an error with no place of its own (10.9.2)", () => {
  it("is named in the summary under the form, so Continue never fails on nothing visible", () => {
    render(<PreopErrorSummary fieldErrors={new Set(["coldsOnset", "somethingElse"])} />)
    expect(screen.getByText("preop.checkFields")).toBeTruthy()
    expect(screen.getByText("COLDS: pediatric.coldsFields.coldsOnset")).toBeTruthy()
    expect(screen.getByText("preop.fieldOther(somethingElse)")).toBeTruthy()
    expect(screen.getByTestId("preop-error-summary").getAttribute("data-readiness")).toBe(PREOP_ERROR_SUMMARY)
  })

  it("lists the required fields as before, under the same heading", () => {
    render(<PreopErrorSummary fieldErrors={new Set(["ageValue", "asaScore"])} />)
    expect(screen.getByText("preop.completeRequiredFields")).toBeTruthy()
    expect(screen.getByText("preop.fieldAge")).toBeTruthy()
    expect(screen.getByText("preop.fieldAsaClass")).toBeTruthy()
  })

  it("is not drawn with nothing wrong", () => {
    const { container } = render(<PreopErrorSummary fieldErrors={new Set()} />)
    expect(container.firstChild).toBeNull()
  })

  it("Continue jumps to the first marked field, or to the summary when no field is marked where it is", () => {
    expect(preopSectionForErrors(["coldsOnset", "asaScore"])).toBe("risk_scores")
    expect(preopSectionForErrors(["weightKg"])).toBe("demographics")
    expect(preopSectionForErrors(["coldsOnset"])).toBe(PREOP_ERROR_SUMMARY)
    expect(isPlacedPreopError("bp")).toBe(true)
    expect(isPlacedPreopError("coldsOnset")).toBe(false)
  })
})
