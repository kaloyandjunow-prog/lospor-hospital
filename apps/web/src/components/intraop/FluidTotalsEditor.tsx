"use client"

import { useState } from "react"
import { useLocale } from "next-intl"
import type { FluidProductTotal } from "@lospor/core/intraop-totals"
import { NumberStepper } from "@/components/NumberStepper"
import { displayClinicalCode } from "@/lib/clinical-display"
import { useIntraopUiCopy } from "./ui-copy"

export type OpenFluidTotal = { row: FluidProductTotal; volumeMl: number | null }

/**
 * "Total given (by hand)": one row for each fluid given, stopped ones too, with bags, rates and boluses together. A number
 * entered here replaces what the chart adds up to; what is given later is added on top (Core's fluidProductTotals).
 * The same rows under Input and in the End case window, as on the PWA.
 */
export function FluidTotalsEditor({ rows, onSet, onDraft }: {
  rows: readonly FluidProductTotal[]
  /** null goes back to the calculated amount. Without it the rows are read-only. */
  onSet?: (row: FluidProductTotal, volumeMl: number | null) => void
  /** What stands in an open box before Done, for a window whose own Confirm must not lose it. */
  onDraft?: (open: OpenFluidTotal | null) => void
}) {
  const locale = useLocale()
  const copy = useIntraopUiCopy().fluidTotals
  const [draft, setOpen] = useState<{ key: string; volumeMl: number | null } | null>(null)
  const setDraft = (next: { key: string; volumeMl: number | null } | null) => {
    setOpen(next)
    const row = next && rows.find(item => item.key === next.key)
    onDraft?.(row ? { row, volumeMl: next.volumeMl } : null)
  }
  // A total beyond any plausible one waits in the box; the slider's own reach is shorter than what may be typed.
  const invalid = draft?.volumeMl != null && (draft.volumeMl < 0 || draft.volumeMl > 50_000)
  if (rows.length === 0) return null
  return (
    <div data-testid="fluid-totals" className="mt-3">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{copy.title}</p>
      {rows.map(row => {
        const name = [displayClinicalCode("option:INTRAOP_FLUID", row.name, locale, { label: row.name }), row.concentration].filter(Boolean).join(" ")
        const editing = draft?.key === row.key ? draft : null
        return (
          <div key={row.key} data-testid={`fluid-total-row-${row.key}`} className="border-b border-slate-100 py-2 dark:border-[#242424]">
            <div className="flex items-center gap-3 text-sm">
              <div className="min-w-0 flex-1">
                <p className="font-medium text-slate-700 dark:text-slate-200">{name}</p>
                {(row.manualMl != null || editing) && (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {row.manualMl != null && <span className="font-semibold text-amber-600 dark:text-amber-400">{copy.byHand} · </span>}
                    {copy.calculated(row.calculatedMl)}
                  </p>
                )}
              </div>
              {!editing && <span data-testid={`fluid-total-value-${row.key}`} className="font-mono font-semibold tabular-nums text-slate-600 dark:text-slate-300">{row.countedMl} mL</span>}
              {onSet && !editing && (
                <button type="button" data-testid={`fluid-total-edit-${row.key}`} aria-label={`${name}. ${copy.edit}`}
                  onClick={() => setDraft({ key: row.key, volumeMl: row.countedMl })}
                  className="min-h-9 rounded-md border border-slate-300 px-3 text-xs font-bold text-sky-600 dark:border-[#444] dark:text-sky-300">{copy.edit}</button>
              )}
            </div>
            {onSet && editing && (
              <div data-testid={`fluid-total-editor-${row.key}`} className="mt-2 space-y-2">
                <NumberStepper ariaLabel={`${copy.title}: ${name}`} value={editing.volumeMl} onChange={next => setDraft({ key: row.key, volumeMl: next ?? null })}
                  min={0} max={Math.max(2000, Math.ceil(row.countedMl / 500) * 1000)} step={10} unit="mL" showSlider clampManualInput={false} />
                <div className="flex gap-2">
                  {row.manualMl != null && (
                    <button type="button" data-testid={`fluid-total-reset-${row.key}`} onClick={() => { onSet(row, null); setDraft(null) }}
                      className="min-h-9 flex-1 rounded-md border border-slate-300 px-3 text-xs font-bold text-slate-600 dark:border-[#444] dark:text-slate-300">{copy.useCalculated}</button>
                  )}
                  <button type="button" data-testid={`fluid-total-done-${row.key}`} disabled={invalid}
                    onClick={() => {
                      // Unchanged is not a correction: the calculated amount goes on being calculated.
                      if (editing.volumeMl != null && editing.volumeMl !== row.countedMl) onSet(row, editing.volumeMl)
                      setDraft(null)
                    }}
                    className="min-h-9 flex-1 rounded-md bg-cyan-900 px-3 text-xs font-bold text-cyan-50 disabled:opacity-40">{copy.done}</button>
                </div>
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
