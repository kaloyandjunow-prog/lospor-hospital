// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import { PlannedAnaesthesiaField } from "./PlannedAnaesthesiaField"

vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key, useLocale: () => "bg" }))
vi.mock("@/hooks/useOptionLibrary", () => ({ useOptionLibrary: () => ({ options: [] }) }))
vi.mock("@/components/TechniqueTree", () => ({ TechniqueTree: () => null }))
vi.mock("@/components/VascularAccessTree", () => ({ VascularAccessTree: () => null }))

describe("the planned anaesthesia (10.9.2)", () => {
  it("has ventilation after the operation as a pill, and no small print under the plan", () => {
    const onChange = vi.fn()
    render(<PlannedAnaesthesiaField value={{}} onChange={onChange} />)
    expect(document.querySelector("input[type=checkbox]")).toBeNull()
    expect(screen.queryByText("preop.plannedAnaesthesiaHint")).toBeNull()
    const pill = screen.getByTestId("preop-planned-ventilation-postopVentilation")
    expect(pill.getAttribute("role")).toBe("checkbox")
    expect(pill.getAttribute("aria-checked")).toBe("false")
    fireEvent.click(pill)
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ postopVentilation: true }))
  })

  it("a tap on the chosen pill takes ventilation off", () => {
    const onChange = vi.fn()
    render(<PlannedAnaesthesiaField value={{ postopVentilation: true }} onChange={onChange} />)
    const pill = screen.getByTestId("preop-planned-ventilation-postopVentilation")
    expect(pill.getAttribute("aria-checked")).toBe("true")
    fireEvent.click(pill)
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ postopVentilation: false }))
  })
})
