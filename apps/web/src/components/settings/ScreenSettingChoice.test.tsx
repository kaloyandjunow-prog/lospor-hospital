// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import { ScreenSettingChoice } from "./ScreenSettingChoice"

vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }))

describe("the screen choice (10.9.0)", () => {
  const options = [{ value: "a", label: "Table" }, { value: "b", label: "List" }]

  it("marks the picked option by its look and aria-checked only, with no tick in it", () => {
    render(<ScreenSettingChoice title="View" value="a" options={options} onChange={() => {}} testPrefix="view" />)
    expect(screen.getByTestId("view-a").getAttribute("aria-checked")).toBe("true")
    expect(screen.getByTestId("view-b").getAttribute("aria-checked")).toBe("false")
    expect(screen.getByTestId("view-a").textContent).toBe("Table")
    expect(screen.getByTestId("view-a").textContent).not.toContain("✓")
  })

  it("chooses on a press", () => {
    const onChange = vi.fn()
    render(<ScreenSettingChoice title="View" value="a" options={options} onChange={onChange} testPrefix="view" />)
    fireEvent.click(screen.getByTestId("view-b"))
    expect(onChange).toHaveBeenCalledWith("b")
  })
})
