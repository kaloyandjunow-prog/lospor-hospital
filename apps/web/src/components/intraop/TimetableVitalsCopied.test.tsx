// @vitest-environment jsdom
import { render, screen } from "@testing-library/react"
import { NextIntlClientProvider } from "next-intl"
import { expect, it, vi } from "vitest"
import enMessages from "../../../messages/en.json"
import { VITAL_ROW_DEFS } from "./TimetableVitalsChart"
import { TimetableVitalsRows } from "./TimetableVitalsRows"

it("marks a reading copied from the one before, and not a measured one (10.18.0)", () => {
  render(
    <NextIntlClientProvider locale="en" messages={enMessages}>
      <TimetableVitalsRows rows={VITAL_ROW_DEFS.filter(row => row.key === "heartRate")} vitals={[{ heartRate: 70 }, { heartRate: 70, autoFilled: true }]}
        rowCols={[0, 1]} colCount={2} colW={90} labelWidth={90} rowLabelClass="" cellClass="" emptyLabel="Empty" isFirstRow
        inputRefs={{ current: new Map() }} drafts={{}} activeCell={null} onFocusCell={vi.fn()} onBlurCell={vi.fn()} typeVital={vi.fn()} dropVital={vi.fn()} commitVital={vi.fn()}
        lastVitalBefore={() => undefined} onOpenStepper={vi.fn()} />
    </NextIntlClientProvider>,
  )
  const [measured, copied] = screen.getAllByRole("spinbutton")
  expect(measured!.title).toBe("")
  expect(copied!.title).toBe("Copied from the previous reading, not measured")
  expect(copied!.className).toContain("italic")
})
