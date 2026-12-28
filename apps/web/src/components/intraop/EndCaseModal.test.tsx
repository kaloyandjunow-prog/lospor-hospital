// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import type { FluidProductTotal } from "@lospor/core/intraop-totals"
import { EndCaseModal, type EndCaseModalProps } from "./EndCaseModal"

vi.mock("next-intl", () => ({ useLocale: () => "en" }))

function rateFluid(id: string, rate: number): EndCaseModalProps["fluids"][number] {
  return {
    id,
    name: "Plasma-Lyte",
    category: "Crystalloids",
    color: "#06b6d4",
    startCol: 0,
    endCol: 12,
    volume: "0",
    fluidEntryMode: "RATE",
    rate,
    unit: "mL/h",
    startTs: "2026-08-02T08:00:00.000Z",
  }
}

describe("EndCaseModal fluid completion", () => {
  // 10.8.0: a fluid continued postop stops on the record at the end too, marked as going on.
  it("stops every fluid at the end with its calculated volume, marking what goes on", () => {
    const onConfirm = vi.fn<EndCaseModalProps["onConfirm"]>()
    render(<EndCaseModal agents={[]} infusions={[]} fluids={[rateFluid("fluid-1", 60), rateFluid("fluid-2", 120)]} endAt="2026-08-02T09:00:00.000Z" weightBasis={{}} onDismiss={vi.fn()} onConfirm={onConfirm} />)
    fireEvent.click(screen.getAllByRole("button", { name: "Discontinue" })[0])
    fireEvent.click(screen.getAllByRole("button", { name: "Continue postop" })[1])
    fireEvent.click(screen.getByRole("button", { name: "Confirm End Case" }))

    const result = onConfirm.mock.calls[0]?.[0]
    expect(result?.finalizedFluidWithAmounts).toEqual([expect.objectContaining({ id: "fluid-1", amount: 60 }), expect.objectContaining({ id: "fluid-2", amount: 120 })])
    expect(result?.continuesAfterEnd).toEqual(["fluid-fluid-2"])
    expect(result?.continuedItems).toEqual(["Plasma-Lyte (120 mL/h)"])
    expect(result?.fluidTotals).toEqual([])
  })

  it("corrects each fluid on its own, a stopped one too, and goes back to the calculated amount", () => {
    const onConfirm = vi.fn<EndCaseModalProps["onConfirm"]>()
    const row = (key: string, name: string, calculatedMl: number, manualMl: number | null = null): FluidProductTotal =>
      ({ key, name, category: "Crystalloids", calculatedMl, manualMl, manualTs: null, countedMl: manualMl ?? calculatedMl })
    const rows = [row("ringer", "Ringer", 500), row("saline", "Saline", 250), row("plasma", "Plasma-Lyte", 1000, 700)]
    render(<EndCaseModal agents={[]} infusions={[]} fluids={[]} fluidTotalsAt={() => rows} endAt="2026-08-02T09:00:00.000Z" weightBasis={{}} onDismiss={vi.fn()} onConfirm={onConfirm} />)

    fireEvent.click(screen.getByTestId("fluid-total-edit-ringer"))
    fireEvent.change(screen.getByRole("spinbutton"), { target: { value: "650" } })
    fireEvent.click(screen.getByTestId("fluid-total-done-ringer"))
    expect(screen.getByTestId("fluid-total-value-ringer").textContent).toBe("650 mL")
    expect(screen.getByTestId("fluid-total-row-ringer").textContent).toContain("calculated 500 mL")
    expect(screen.getByTestId("fluid-total-value-saline").textContent).toBe("250 mL")

    fireEvent.click(screen.getByTestId("fluid-total-edit-plasma"))
    fireEvent.click(screen.getByTestId("fluid-total-reset-plasma"))
    expect(screen.getByTestId("fluid-total-value-plasma").textContent).toBe("1000 mL")

    fireEvent.click(screen.getByRole("button", { name: "Confirm End Case" }))
    expect(onConfirm.mock.calls[0]?.[0]).toMatchObject({
      fluidTotalsAt: "2026-08-02T09:00:00.000Z",
      fluidTotals: [{ row: { key: "ringer" }, volumeMl: 650 }, { row: { key: "plasma" }, volumeMl: null }],
    })
  })
})
