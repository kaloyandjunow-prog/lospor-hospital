"use client"

import { administrationRouteLabel, normalizeAdministrationRoute } from "@lospor/core/clinical-rule-vocabulary"
import type { QuickMedicationItem, QuickMedicationRow } from "./quick-medication"

const TEXT = {
  en: { outOfRange: "Outside the usual range" },
  bg: { outOfRange: "Извън обичайния обхват" },
} as const

/** The search results as rows once a number is typed: the medicine, the amount, its route, and what is wrong with it. */
export function QuickMedicationResults<T extends QuickMedicationItem>({ rows, numbersOnly, enter, locale, display, onPick }: {
  rows: QuickMedicationRow<T>[]
  numbersOnly: string | null
  enter: number | null
  locale: "en" | "bg"
  display: (name: string) => string
  onPick: (row: QuickMedicationRow<T>) => void
}) {
  const route = (value?: string) => {
    const code = value ? normalizeAdministrationRoute(value) : null
    return code ? administrationRouteLabel(code, locale) : value
  }
  const amber = "block text-xs font-semibold text-amber-600 dark:text-amber-400"
  return (
    <div data-testid="quick-medication-results" className="space-y-1">
      {numbersOnly ? <p role="alert" className={amber}>{numbersOnly}</p> : null}
      {rows.map((row, index) => (
        <button key={`${row.item.name}:${row.item.manualEntryOnly ? "m" : ""}:${row.proposal?.amount}:${row.proposal?.unit}:${row.proposal?.concentration}:${row.proposal?.route}`}
          type="button" onClick={() => onPick(row)}
          className={`w-full rounded-lg border px-2.5 py-1.5 text-left transition-colors hover:bg-slate-50 dark:hover:bg-[#2a2a2a] ${index === enter
            ? "border-violet-400 ring-1 ring-violet-400" : "border-slate-200 dark:border-[#3a3a3a]"}`}>
          <span className="flex items-baseline gap-2 text-xs text-slate-800 dark:text-slate-200">
            <span className="font-semibold">{display(row.item.name)}</span>
            {row.proposal ? <span className="font-bold">{row.proposal.concentration ?? `${row.proposal.amount} ${row.proposal.unit}`}</span> : null}
            {index === enter ? <span aria-hidden className="ml-auto text-slate-400">↵</span> : null}
          </span>
          {row.proposal?.route ? <span className="block text-xs text-slate-500 dark:text-slate-400">{route(row.proposal.route)}</span> : null}
          {row.proposal?.outOfRange ? <span className={amber}>{TEXT[locale].outOfRange}</span> : null}
          {row.refusal ? <span className={amber}>{row.refusal}</span> : null}
        </button>
      ))}
    </div>
  )
}
