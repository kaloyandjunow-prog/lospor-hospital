"use client"

import { useCallback, useMemo, useState } from "react"
import { useWatch, type Control, type UseFormSetValue } from "react-hook-form"
import { useTranslations } from "next-intl"
import {
  APAGBI_FASTING_POLICY_2023,
  isFastingAssignmentBelowMinimum,
  PEDIATRIC_FASTING_CATEGORIES,
  policyFastingAssignments,
  type PediatricFastingCategory,
} from "@lospor/core/pediatric"
import { Button } from "@/components/ui/button"
import { Wheel } from "@/components/time/Wheel"
import { CasePopover } from "@/components/forms/sections/CasePopover"
import type { PreopData } from "@/components/forms/preopSchema"

// Whole and half hours, 0 to 24: the wheel (10.9.0) instead of a number box, with the half hours the box allowed.
const HOUR_STEPS = Array.from({ length: 49 }, (_, i) => i / 2)

/**
 * A value as one the wheel shows: the nearest half hour, 0 to 24 (10.9.0). A value saved off that grid (2.25 h, from the phone
 * or an import) would otherwise open the wheel on its first row and become 0 h.
 */
export function onWheel(hours: number): number {
  if (!Number.isFinite(hours)) return 0
  return Math.min(24, Math.max(0, Math.round(hours * 2) / 2))
}

/** The hours of one fasting category: a button with the value that opens a floating card with the scrolling wheel. */
function HoursWheel({ value, minimum, unit, setLabel, clearLabel, onChange, testId }: {
  value: number | null
  minimum: number
  unit: string
  setLabel: string
  clearLabel: string
  onChange: (hours: number | null) => void
  testId: string
}) {
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState(onWheel(value ?? minimum))
  const close = useCallback(() => setOpen(false), [])
  return (
    <span className="relative flex items-center gap-2">
      <button
        type="button"
        data-testid={`${testId}-hours`}
        data-popover-opener
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => { if (!open) setDraft(onWheel(value ?? minimum)); setOpen(!open) }}
        className="h-11 min-w-24 rounded-lg border border-slate-300 bg-white px-3 text-left font-mono text-sm font-semibold tabular-nums text-slate-800 hover:border-blue-400 dark:border-[#3a3a3a] dark:bg-[#181818] dark:text-slate-100"
      >
        {value ?? <span className="font-normal text-slate-400">{minimum}</span>}
      </button>
      <span className="font-normal">{unit}</span>
      {open ? (
        <CasePopover onClose={close} testId={`${testId}-card`} tone="start">
          <div className="flex justify-center"><Wheel values={HOUR_STEPS} value={draft} onChange={setDraft} label={unit} testId={`${testId}-wheel`} /></div>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" data-testid={`${testId}-clear`} onClick={() => { onChange(null); close() }}
              className="min-h-11 rounded-lg border border-slate-300 font-semibold dark:border-[#4a4a4a]">{clearLabel}</button>
            <button type="button" data-testid={`${testId}-set`} onClick={() => { onChange(draft); close() }}
              className="min-h-11 rounded-lg bg-indigo-500 font-semibold text-white hover:bg-indigo-600">{setLabel}</button>
          </div>
        </CasePopover>
      ) : null}
    </span>
  )
}

export function PediatricFastingFields({ control, setValue }: { control: Control<PreopData>; setValue: UseFormSetValue<PreopData> }) {
  const t = useTranslations("pediatric")
  const fastingRows = useWatch({ control, name: "pediatricFasting" })
  const fastingByCategory = useMemo(() => new Map((fastingRows ?? []).map(row => [row.category, row])), [fastingRows])

  function assignFasting(category: PediatricFastingCategory, raw: string) {
    const remaining = (fastingRows ?? []).filter(row => row.category !== category)
    const hoursBefore = raw === "" ? null : Number(raw)
    if (hoursBefore == null || !Number.isFinite(hoursBefore) || hoursBefore < 0) {
      setValue("pediatricFasting", remaining, { shouldDirty: true })
      return
    }
    setValue("pediatricFasting", [...remaining, { category, hoursBefore: Math.min(hoursBefore, 24), policyId: APAGBI_FASTING_POLICY_2023.id, policyVersion: APAGBI_FASTING_POLICY_2023.version }], { shouldDirty: true })
  }

  return <div data-testid="preop-fasting">
    <div className="mb-1 flex flex-wrap items-center justify-between gap-2"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t("npoTitle")}</p><Button type="button" size="sm" variant="outline" onClick={() => setValue("pediatricFasting", policyFastingAssignments(), { shouldDirty: true })}>{t("npoUsePolicy")}</Button></div>
    <p className="mb-3 text-xs text-slate-500">{t("npoHint")}</p>
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {PEDIATRIC_FASTING_CATEGORIES.map(category => {
        const row = fastingByCategory.get(category)
        const minimum = APAGBI_FASTING_POLICY_2023.minimumHours[category]
        return <div key={category} className="space-y-1 text-xs font-semibold text-slate-500" data-testid={`npo-${category}`}>
          <span className="block">{t(`fastingCategories.${category}`)}</span>
          <HoursWheel
            testId={`npo-${category}`}
            value={row?.hoursBefore ?? null}
            minimum={minimum}
            unit={t("npoHoursBefore")}
            setLabel={t("npoSet")}
            clearLabel={t("npoClear")}
            onChange={hours => assignFasting(category, hours == null ? "" : String(hours))}
          />
          {row && isFastingAssignmentBelowMinimum(row) && <span className="block font-normal text-amber-600">{t("npoBelowMinimum", { hours: minimum })}</span>}
        </div>
      })}
    </div>
    <p className="mt-2 text-xs text-slate-400">{APAGBI_FASTING_POLICY_2023.id} {APAGBI_FASTING_POLICY_2023.version}</p>
  </div>
}
