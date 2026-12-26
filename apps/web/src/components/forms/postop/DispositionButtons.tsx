"use client"

import { useLocale } from "next-intl"
import type { LibraryOption } from "@lospor/core/option-library"
import { displayOption } from "@/lib/clinical-display"

/** Where the patient goes; a second tap takes the choice back. */
export function DispositionButtons({ options, value, onChange }: {
  options: readonly LibraryOption[]
  value: string | null | undefined
  onChange: (next: string | undefined) => void
}) {
  const locale = useLocale()
  return (
    <div className="flex gap-3">
      {options.map(opt => (
        <button key={opt.value} type="button"
          onClick={() => onChange(value === opt.value ? undefined : opt.value)}
          className={`flex-1 rounded-lg border-2 py-3 font-semibold text-sm transition-all ${
            value === opt.value
              ? opt.color + " scale-105 shadow-sm"
              : "border-slate-200 dark:border-[#3a3a3a] text-slate-500 dark:text-slate-400 hover:border-slate-300 dark:hover:border-[#555] hover:bg-slate-50 dark:hover:bg-[#1e1e1e]"
          }`}>
          {displayOption("DISPOSITION", opt, locale)}
        </button>
      ))}
    </div>
  )
}
