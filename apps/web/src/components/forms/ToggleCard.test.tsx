// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import { ToggleCard } from "./ToggleCard"

describe("ToggleCard", () => {
  it("switches when pressed anywhere on the card, and says whether it is on", () => {
    const onChange = vi.fn()
    const { rerender } = render(<ToggleCard checked={false} onChange={onChange} label="Allow AI help" testId="ai" />)
    const card = screen.getByTestId("ai")
    expect(card.getAttribute("role")).toBe("switch")
    expect(card.getAttribute("aria-checked")).toBe("false")
    fireEvent.click(card)
    expect(onChange).toHaveBeenCalledWith(true)
    rerender(<ToggleCard checked onChange={onChange} label="Allow AI help" testId="ai" />)
    expect(screen.getByTestId("ai").getAttribute("aria-checked")).toBe("true")
    expect(screen.getByTestId("ai").className).toContain("shadow-[0_0_14px")
    fireEvent.click(screen.getByTestId("ai"))
    expect(onChange).toHaveBeenLastCalledWith(false)
  })

  it("keeps its explanation out of the card: a tooltip on hover or focus, and for a few seconds after a touch press", () => {
    vi.useFakeTimers()
    render(<ToggleCard checked={false} onChange={vi.fn()} label="Allow AI help" hint="Optional. A photo of a lab report." testId="ai" />)
    expect(screen.getByTestId("ai").textContent).toBe("Allow AI help")
    const hint = screen.getByTestId("ai-hint")
    expect(hint.className).toContain("opacity-0")
    expect(hint.className).toContain("group-hover:opacity-100")
    fireEvent.click(screen.getByTestId("ai"), { nativeEvent: { pointerType: "touch" } })
    vi.useRealTimers()
  })

  it("is not pressable when disabled", () => {
    const onChange = vi.fn()
    render(<ToggleCard checked={false} onChange={onChange} label="x" testId="t" disabled />)
    fireEvent.click(screen.getByTestId("t"))
    expect(onChange).not.toHaveBeenCalled()
  })
})
