"use client"

import { useCallback, useState } from "react"
import { Wheel } from "@/components/time/Wheel"
import { CasePopover } from "@/components/forms/sections/CasePopover"
import { CanonicalUnit } from "@/components/LabResultBadges"

/**
 * The unit of a lab value (10.16.0): a fixed label where the test has one unit,
 * otherwise a button that opens the scrolling wheel with only the units the
 * conversion table knows for the test. Nothing is typed, so nothing can be
 * misspelt into a unit the register does not have.
 */
export function LabUnitWheel({ options, unit, onChange, unitless, chooseLabel, setLabel, testId }: {
  options: string[]
  /** The unit shown; one not in `options` (a printed unit nobody recognised) shows as a prompt to choose. */
  unit: string
  onChange: (unit: string) => void
  unitless: string
  chooseLabel: string
  setLabel: string
  testId: string
}) {
  const [open, setOpen] = useState(false)
  const current = options.indexOf(unit)
  const [draft, setDraft] = useState(Math.max(0, current))
  const close = useCallback(() => setOpen(false), [])
  if (options.length <= 1) return <CanonicalUnit unit={options[0] ?? unit} unitless={unitless} />
  return (
    <span className="relative inline-flex">
      <button
        type="button"
        data-testid={`${testId}-unit`}
        data-popover-opener
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={chooseLabel}
        onClick={() => { if (!open) setDraft(Math.max(0, current)); setOpen(!open) }}
        className={`inline-flex min-h-7 items-center rounded-full border px-2 py-0.5 text-xs hover:border-blue-400 ${current < 0
          ? "border-amber-300 text-amber-700 dark:border-amber-700 dark:text-amber-400"
          : "border-slate-300 bg-white text-slate-700 dark:border-[#3a3a3a] dark:bg-[#181818] dark:text-slate-200"}`}
      >
        {current < 0 ? `${unit || chooseLabel} ▾` : `${unit} ▾`}
      </button>
      {open ? (
        <CasePopover onClose={close} testId={`${testId}-unit-card`} tone="start">
          <div className="flex justify-center">
            <Wheel values={options.map((_, i) => i)} value={draft} onChange={setDraft} format={i => options[i]} label={chooseLabel} testId={`${testId}-unit-wheel`} />
          </div>
          <button type="button" data-testid={`${testId}-unit-set`} onClick={() => { onChange(options[draft]); close() }}
            className="min-h-11 w-full rounded-lg bg-indigo-500 font-semibold text-white hover:bg-indigo-600">{setLabel}</button>
        </CasePopover>
      ) : null}
    </span>
  )
}
