"use client"

import { useCallback, useMemo, useState } from "react"
import { useWatch, type Control, type UseFormSetValue } from "react-hook-form"
import { useTranslations } from "next-intl"
import {
  fastingAssignmentsFor,
  fastingCategoriesFor,
  fastingMinimumHours,
  HOSPITAL_FASTING_POLICY_ID,
  isAssignmentBelowPolicy,
  PEDIATRIC_FASTING_POLICY,
  type FastingAssignment,
  type FastingCategory,
  type FastingPolicy,
} from "@lospor/core/fasting"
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

/** The words for a policy: the guideline by name, or the hospital's own times. */
function policyWording(policy: FastingPolicy): "Pediatric" | "Adult" | "Hospital" {
  if (policy.id === HOSPITAL_FASTING_POLICY_ID) return "Hospital"
  return policy.population === "PEDIATRIC" ? "Pediatric" : "Adult"
}

/**
 * The nil-by-mouth assignment of a planned case: hours before surgery per
 * intake, a wheel each. Children (APAGBI) since 4.6.0, adults (ASA/ESAIC)
 * since 10.14.0, either following the hospital's own times from Status.
 */
export function PediatricFastingFields({ control, setValue, policy = PEDIATRIC_FASTING_POLICY }: {
  control: Control<PreopData>
  setValue: UseFormSetValue<PreopData>
  policy?: FastingPolicy
}) {
  const t = useTranslations("pediatric")
  const field = policy.population === "PEDIATRIC" ? "pediatricFasting" : "adultFasting"
  const fastingRows = useWatch({ control, name: field }) as FastingAssignment[] | undefined
  const fastingByCategory = useMemo(() => new Map((fastingRows ?? []).map(row => [row.category, row])), [fastingRows])
  const wording = policyWording(policy)
  const write = (rows: FastingAssignment[]) => setValue(field, rows as never, { shouldDirty: true })

  function assignFasting(category: FastingCategory, hoursBefore: number | null) {
    const remaining = (fastingRows ?? []).filter(row => row.category !== category)
    if (hoursBefore == null || !Number.isFinite(hoursBefore) || hoursBefore < 0) {
      write(remaining)
      return
    }
    write([...remaining, { category, hoursBefore: Math.min(hoursBefore, 24), policyId: policy.id, policyVersion: policy.version }])
  }

  return <div data-testid="preop-fasting">
    <div className="mb-1 flex flex-wrap items-center justify-between gap-2"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t("npoTitle")}</p><Button type="button" size="sm" variant="outline" onClick={() => write(fastingAssignmentsFor(policy))}>{wording === "Pediatric" ? t("npoUsePolicy") : t(`npoUse${wording}`)}</Button></div>
    <p className="mb-3 text-xs text-slate-500">{t("npoHint")}</p>
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {fastingCategoriesFor(policy.population).map(category => {
        const row = fastingByCategory.get(category)
        const minimum = fastingMinimumHours(policy, category)
        return <div key={category} className="space-y-1 text-xs font-semibold text-slate-500" data-testid={`npo-${category}`}>
          <span className="block">{t(`fastingCategories.${category}`)}</span>
          <HoursWheel
            testId={`npo-${category}`}
            value={row?.hoursBefore ?? null}
            minimum={minimum}
            unit={t("npoHoursBefore")}
            setLabel={t("npoSet")}
            clearLabel={t("npoClear")}
            onChange={hours => assignFasting(category, hours)}
          />
          {row && isAssignmentBelowPolicy(row, policy) && <span className="block font-normal text-amber-600">{wording === "Pediatric" ? t("npoBelowMinimum", { hours: minimum }) : t(`npoBelowMinimum${wording}`, { hours: minimum })}</span>}
        </div>
      })}
    </div>
    <p className="mt-2 text-xs text-slate-400">{wording === "Hospital" ? t("npoHospitalPolicy") : policy.name ?? `${policy.id} ${policy.version}`}</p>
  </div>
}
