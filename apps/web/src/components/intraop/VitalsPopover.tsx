"use client"

import { portalHost } from "@/lib/portal-host"
import { PopoverClose } from "./PopoverClose"
import { useState } from "react"
import { createPortal } from "react-dom"
import { ConvertedStepper } from "@/components/ConvertedStepper"
import { NumberStepper } from "@/components/NumberStepper"
import { useIntraopUiCopy } from "./ui-copy"
import { useLocale, useTranslations } from "next-intl"
import type { IntraopVitalKey } from "@lospor/core/intraop-vitals"
import { intraopVitalCheck, type IntraopVitalValues } from "@lospor/core/value-checks"
import { useValueCheckPatient } from "@/components/ValueCheck"
import { evaluateVitalValue, vitalFeedbackMessageKey } from "@/lib/intraop-vital-entry"

/**
 * Entering one vital sign into one chart column.
 *
 * Two of the seven are recorded in units the clinician may not be working in —
 * end-tidal CO2 and temperature — so those get the converting stepper, which
 * shows whichever unit the user has chosen while storing the canonical one. The
 * rest are unambiguous and use the plain stepper.
 *
 * Closing commits. If the cell was never touched, the value shown on screen is
 * what gets stored: the popover opens already displaying the previous column's
 * reading, and dismissing it is how an anaesthetist says "same as before"
 * without retyping. That is deliberate, and it is why dismissal goes through
 * the same path as the Done button rather than simply unmounting.
 */

export type VitalsPopoverProps = {
  anchor: { top: number; bottom: number; left: number; right: number; width: number }
  label: string
  unit: string
  color: string
  vitalKey: IntraopVitalKey
  /** Canonical measurement kind, for the two that need unit conversion. */
  converts: "etco2" | "temperature" | null
  /** The value stored for this cell, or undefined when nothing has been entered. */
  value: number | undefined
  /** The rest of this column's reading, so a diastolic is read against its systolic. */
  reading?: IntraopVitalValues
  /** A raw grid draft takes precedence over the stored value, including when invalid. */
  inputDraft?: string
  /** What the cell displays when empty — usually the previous column's reading. */
  fallbackValue: number
  min: number
  max: number
  step: number
  onChange: (value: number | null) => void
  /** Called on Done and on dismissal; both commit. cleared: the value was cleared, so nothing is carried forward. */
  onCommit: (cleared?: boolean) => void
}

export function VitalsPopover({
  anchor,
  label,
  unit,
  color,
  vitalKey,
  converts,
  value,
  reading,
  inputDraft,
  fallbackValue,
  min,
  max,
  step,
  onChange,
  onCommit,
}: VitalsPopoverProps) {
  const copy = useIntraopUiCopy()
  const t = useTranslations("intraop.timetable")
  const [draftValue, setDraftValue] = useState<number | null>(() => {
    if (inputDraft != null) {
      const parsed = Number(inputDraft.trim().replace(",", "."))
      if (Number.isFinite(parsed)) return parsed
    }
    return value ?? fallbackValue
  })
  const { ageDays } = useValueCheckPatient()
  const locale = useLocale()
  if (typeof document === "undefined") return null

  const shown = draftValue
  const feedback = evaluateVitalValue(vitalKey, shown ?? undefined)
  const errorKey = vitalFeedbackMessageKey(vitalKey, feedback)
  const message = errorKey ? t(errorKey) : intraopVitalCheck(vitalKey, feedback.value, ageDays, locale, reading)
  const commit = () => { if (!feedback.error) onCommit() }
  const change = (next: number | null) => {
    setDraftValue(next)
    onChange(next)
  }

  return createPortal(
    <div className="fixed inset-0 z-50" onClick={commit}>
      <div
        className="absolute bg-white dark:bg-[#2a2a2a] rounded-xl shadow-2xl p-4 w-64 border border-slate-200 dark:border-[#3a3a3a] space-y-3"
        style={{
          top: Math.min(anchor.bottom + 6, window.innerHeight - 220),
          left: Math.max(4, Math.min(anchor.left - 80, window.innerWidth - 280)),
        }}
        onClick={event => event.stopPropagation()}
      >
        <PopoverClose onClose={commit} className="absolute right-1.5 top-1.5 z-10" />
        <div className="flex items-center gap-2 pr-8">
          <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: color }} />
          <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">{label}</span>
          <span className="text-xs text-slate-400 ml-auto">{unit}</span>
        </div>

        {converts ? (
          <ConvertedStepper
            measurement={converts}
            canonicalValue={shown}
            onCanonicalChange={change}
            canonicalMin={min}
            canonicalMax={max}
            canonicalStep={step}
            showSlider
            clampManualInput={false}
          />
        ) : (
          <NumberStepper
            value={shown}
            onChange={change}
            min={min}
            max={max}
            step={step}
            unit={unit}
            showSlider
            clampManualInput={false}
          />
        )}

        {message ? (
          <p role={feedback.error ? "alert" : undefined}
            className={`text-xs ${feedback.error ? "text-red-600 dark:text-red-400" : "text-amber-600 dark:text-amber-400"}`}>
            {message}
          </p>
        ) : null}

        <div className="grid grid-cols-2 gap-2">
          {/* 10.8.0: the value goes, as the PWA's × beside each field does. */}
          <button
            type="button"
            data-testid="vitals-clear"
            onClick={() => { change(null); onCommit(true) }}
            className="min-h-11 w-full text-sm font-semibold rounded-lg border border-slate-300 dark:border-[#4a4a4a] text-slate-700 dark:text-slate-200"
          >
            {copy.clearValue}
          </button>
          <button
            type="button"
            onClick={commit}
            disabled={feedback.error != null}
            aria-disabled={feedback.error != null}
            className="min-h-11 w-full text-sm font-semibold bg-blue-500 hover:bg-blue-600 disabled:bg-slate-400 disabled:cursor-not-allowed text-white rounded-lg transition-colors"
          >
            {copy.done}
          </button>
        </div>
      </div>
    </div>,
    portalHost(),
  )
}
