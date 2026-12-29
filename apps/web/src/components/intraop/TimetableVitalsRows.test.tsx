// @vitest-environment jsdom

import { act, fireEvent, render, screen } from "@testing-library/react"
import { NextIntlClientProvider } from "next-intl"
import { useState } from "react"
import { describe, expect, it, vi } from "vitest"

import enMessages from "../../../messages/en.json"
import { VITAL_ROW_DEFS } from "./TimetableVitalsChart"
import { TimetableVitalsRows } from "./TimetableVitalsRows"
import { useVitalDraftEntry } from "@/hooks/useVitalDraftEntry"

const inputRefs = { current: new Map<string, HTMLInputElement>() }

function renderRow(key: "bis" | "systolic", value: number, draft: string) {
  const row = VITAL_ROW_DEFS.find(candidate => candidate.key === key)
  if (!row) throw new Error(`Missing vital row ${key}`)
  return render(
    <NextIntlClientProvider locale="en" messages={enMessages}>
      <TimetableVitalsRows
        rows={[row]}
        vitals={[{ [key]: value }]}
        rowCols={[0]}
        colCount={1}
        colW={90}
        labelWidth={90}
        rowLabelClass=""
        cellClass=""
        emptyLabel="Empty"
        isFirstRow
        inputRefs={inputRefs}
        drafts={{ [`0-${key}`]: draft }}
        activeCell={`0-${key}`}
        onFocusCell={vi.fn()}
        onBlurCell={vi.fn()}
        typeVital={vi.fn()} dropVital={vi.fn()} commitVital={vi.fn()}
        lastVitalBefore={() => undefined}
        onOpenStepper={vi.fn()}
      />
    </NextIntlClientProvider>,
  )
}

describe("TimetableVitalsRows feedback", () => {
  it("keeps a hard-invalid BIS draft visible with field-adjacent error semantics", () => {
    renderRow("bis", 50, "101")
    const input = screen.getByRole("spinbutton") as HTMLInputElement
    expect(input.value).toBe("101")
    expect(input.getAttribute("aria-invalid")).toBe("true")
    expect(screen.getByRole("alert").textContent).toBe("BIS must be a whole number from 0 to 100.")
  })

  it("shows a warning-range pressure as non-blocking feedback", () => {
    renderRow("systolic", 301, "301")
    expect(screen.getByText("Are you sure? Above 230 mmHg is unusual.")).toBeTruthy()
    expect(screen.getByRole("spinbutton").getAttribute("aria-invalid")).toBeNull()
  })
})

const saved = vi.fn()
const opened = vi.fn()
/** Two SpO2 cells as the chart wires them: 98 saved in the first. */
function Cells() {
  const [values, setValues] = useState<Array<{ spO2?: number }>>([{ spO2: 98 }, {}])
  const entry = useVitalDraftEntry({
    cvpUnit: "mmHg",
    setVitalCell: (col, _key, raw) => { saved(col, raw); setValues(all => all.map((value, i) => i === col ? { spO2: raw === "" ? undefined : Number(raw) } : value)) },
  })
  return (
    <NextIntlClientProvider locale="en" messages={enMessages}>
      <TimetableVitalsRows rows={VITAL_ROW_DEFS.filter(row => row.key === "spO2")} vitals={values} rowCols={[0, 1]} colCount={2} colW={90} labelWidth={90}
        rowLabelClass="" cellClass="" emptyLabel="Empty" isFirstRow inputRefs={{ current: new Map() }} drafts={entry.vitalDrafts} activeCell={entry.activeVitalCell}
        onFocusCell={entry.setActiveVitalCell} onBlurCell={() => entry.setActiveVitalCell(null)} typeVital={entry.typeVital} dropVital={entry.dropVital}
        commitVital={entry.commitVital} refused={entry.refusedVital} lastVitalBefore={() => undefined} onOpenStepper={opened} />
    </NextIntlClientProvider>
  )
}
const cell = () => screen.getAllByRole("spinbutton")[0] as HTMLInputElement
const type = (...steps: string[]) => { fireEvent.focus(cell()); for (const value of steps) fireEvent.change(cell(), { target: { value } }) }

describe("a number typed in a cell (10.18.0)", () => {
  it("replaces the one there: it is selected on entering the cell, on a click, and after Esc", () => {
    render(<Cells />)
    const select = vi.spyOn(cell(), "select")
    act(() => cell().focus())
    expect(select).toHaveBeenCalledTimes(1)
    fireEvent.click(cell())
    expect(select).toHaveBeenCalledTimes(2)
    type("9")
    fireEvent.click(cell())
    expect(select).toHaveBeenCalledTimes(2)
    fireEvent.keyDown(cell(), { key: "Escape" })
    expect(select).toHaveBeenCalledTimes(3)
  })

  it("is not saved while typing: 184 for SpO2 never leaves 18, and says why", () => {
    saved.mockReset()
    render(<Cells />)
    type("1", "18", "184")
    expect(saved).not.toHaveBeenCalled()
    expect(cell().value).toBe("184")
    fireEvent.blur(cell())
    expect(saved).not.toHaveBeenCalled()
    expect(cell().value).toBe("98")
    expect(screen.getByRole("alert").textContent).toContain("Not saved.")
    // Typing again takes the notice away.
    type("9")
    expect(screen.queryByRole("alert")).toBeNull()
  })

  it("is saved once, on leaving the cell or on Enter", () => {
    saved.mockReset(); opened.mockReset()
    render(<Cells />)
    type("9", "95")
    fireEvent.blur(cell())
    expect(saved.mock.calls).toEqual([[0, "95"]])
    type("9", "94")
    fireEvent.keyDown(cell(), { key: "Enter" })
    fireEvent.blur(cell())
    expect(saved.mock.calls).toEqual([[0, "95"], [0, "94"]])
    expect(opened).not.toHaveBeenCalled()
    // Nothing typed: Enter opens the stepper as before.
    fireEvent.keyDown(cell(), { key: "Enter" })
    expect(opened).toHaveBeenCalledTimes(1)
  })

  it("holds nothing back once nothing is typed in it, and Esc then leaves it", () => {
    render(<Cells />)
    cell().focus()
    expect(cell().matches("[data-idle-cell]")).toBe(true)
    type("9")
    expect(cell().matches("[data-idle-cell]")).toBe(false)
    fireEvent.keyDown(cell(), { key: "Escape" })
    expect(document.activeElement).toBe(cell())
    fireEvent.keyDown(cell(), { key: "Escape" })
    expect(document.activeElement).not.toBe(cell())
  })

  it("is given up with Esc, and an emptied cell is cleared", () => {
    saved.mockReset()
    render(<Cells />)
    type("5")
    fireEvent.keyDown(cell(), { key: "Escape" })
    fireEvent.blur(cell())
    expect(saved).not.toHaveBeenCalled()
    expect(cell().value).toBe("98")
    type("")
    fireEvent.blur(cell())
    expect(saved.mock.calls).toEqual([[0, ""]])
  })
})
