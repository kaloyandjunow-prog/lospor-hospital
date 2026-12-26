"use client"

import { portalHost } from "@/lib/portal-host"
import { PopoverClose } from "./PopoverClose"
import { createPortal } from "react-dom"
import type { AnchorRect } from "./anchored-position"
import { useDoseBox } from "@/lib/dose-input"
import { useIntraopUiCopy } from "./ui-copy"

/**
 * Correcting a dose already written on the chart.
 *
 * The unit is editable alongside the number, and deliberately so: the common
 * correction is not "80 should have been 100" but "that was micrograms, not
 * milligrams". Letting the figure be changed while the unit stayed fixed would
 * make the more dangerous mistake the harder one to fix.
 *
 * Nothing is written until Apply — dismissing leaves the recorded dose alone.
 */

export type DoseEditPopoverProps = {
  anchor: AnchorRect
  dose: string
  unit: string
  units: readonly string[]
  title: string
  /** The warning for a dose outside the patient's range; Apply stays possible. */
  notice?: string | null
  onDoseChange: (dose: string) => void
  onUnitChange: (unit: string) => void
  onApply: () => void
  onDismiss: () => void
}

export function DoseEditPopover({
  anchor,
  dose,
  unit,
  units,
  title,
  notice,
  onDoseChange,
  onUnitChange,
  onApply,
  onDismiss,
}: DoseEditPopoverProps) {
  const copy = useIntraopUiCopy()
  const box = useDoseBox({ value: dose, unit, onAccept: onDoseChange })
  if (typeof document === "undefined") return null

  return createPortal(
    <div className="fixed inset-0 z-50" onClick={onDismiss}>
      <div
        className="absolute bg-white dark:bg-[#2a2a2a] rounded-xl shadow-2xl p-3 space-y-2 w-52 border border-slate-200 dark:border-[#3a3a3a]"
        style={{
          top: Math.min(anchor.bottom + 4, window.innerHeight - 160),
          left: Math.min(anchor.left, window.innerWidth - 220),
        }}
        onClick={event => event.stopPropagation()}
      >
        <PopoverClose onClose={onDismiss} className="absolute right-1.5 top-1.5 z-10" />
        <p className="text-xs font-semibold text-violet-500 uppercase tracking-wide">{title}</p>
        <div className="flex items-center gap-1.5">
          <input
            type="number"
            value={dose}
            onKeyDown={box.onKeyDown}
            onChange={box.onChange}
            autoFocus
            className="flex-1 text-sm border border-slate-200 dark:border-[#3a3a3a] rounded-lg px-2 py-1 bg-white dark:bg-[#1e1e1e] focus:outline-none focus:ring-1 focus:ring-violet-400 [appearance:textfield]"
            placeholder="0"
          />
          <select
            value={unit}
            onChange={event => onUnitChange(event.target.value)}
            className="text-xs border border-slate-200 dark:border-[#3a3a3a] rounded-lg px-1 py-1 bg-white dark:bg-[#1e1e1e] focus:outline-none"
          >
            {/* A unit outside the list is the dose's own and stays; none at all is asked for. */}
            {!units.includes(unit) && <option value={unit}>{unit || "—"}</option>}
            {units.map(option => <option key={option}>{option}</option>)}
          </select>
        </div>
        {box.refusal && <p role="alert" data-testid="dose-refused" className="text-xs font-semibold text-amber-600 dark:text-amber-400">{box.refusal}</p>}
        {notice && <p role="alert" data-testid="dose-range-notice" className="text-xs font-semibold text-amber-600 dark:text-amber-400">{notice}</p>}
        <button
          type="button"
          onClick={onApply}
          disabled={!unit}
          className="disabled:opacity-40 w-full text-xs font-semibold bg-violet-500 hover:bg-violet-600 text-white rounded-lg py-1.5 transition-colors"
        >
          {copy.apply}
        </button>
      </div>
    </div>,
    portalHost(),
  )
}
