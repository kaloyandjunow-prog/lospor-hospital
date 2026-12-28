"use client"

import { volumeEntry } from "@lospor/core/value-checks"
import { NumberStepper } from "@/components/NumberStepper"
import { ValueCheck, useValueCheckPatient } from "@/components/ValueCheck"

/**
 * A urine output or a blood loss, in mL. For a child the slider and the steps go by the child's size, and there are quick
 * buttons by weight: each sets the whole volume of the case, never adds to it.
 */
export function VolumeStepper({ field, value, onChange }: {
  field: "urineMl" | "bloodLossMl"
  value: number | null | undefined
  onChange: (value: number | null) => void
}) {
  const entry = volumeEntry(field, useValueCheckPatient())
  const byWeight = entry.quick.filter(item => item.mlPerKg != null)
  return <>
    {byWeight.length > 0 && (
      <div className="mb-2 flex flex-wrap gap-1.5" data-testid={`${field}-quick`}>
        {byWeight.map(item => (
          <button key={item.mlPerKg} type="button" aria-pressed={value === item.ml} onClick={() => onChange(item.ml)}
            className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${value === item.ml
              ? "border-blue-500 bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300"
              : "border-slate-200 text-slate-600 hover:border-blue-400 dark:border-[#3a3a3a] dark:text-slate-300"}`}>
            {item.mlPerKg} mL/kg · {item.ml} mL
          </button>
        ))}
      </div>
    )}
    <NumberStepper value={value} onChange={onChange} min={0} max={20000} sliderMax={entry.sliderMax ?? undefined} step={entry.step} unit="mL" showSlider />
    <ValueCheck field={field} value={value} />
  </>
}
