// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import { RefusalDialog } from "./RefusalDialog"

describe("the dialog for a refused entry (10.9.0)", () => {
  it("says why and waits for the clinician, then closes on OK or Escape", () => {
    const onClose = vi.fn()
    const { rerender } = render(<RefusalDialog message="Не е записано: това е преди началото на случая." title="Не е записано" okLabel="Затвори" onClose={onClose} />)
    expect(screen.getByRole("alertdialog").textContent).toContain("преди началото на случая")
    fireEvent.click(screen.getByTestId("refusal-dialog-ok"))
    fireEvent.keyDown(document, { key: "Escape" })
    expect(onClose).toHaveBeenCalledTimes(2)
    rerender(<RefusalDialog message={null} title="t" okLabel="ok" onClose={onClose} />)
    expect(screen.queryByRole("alertdialog")).toBeNull()
  })
})
