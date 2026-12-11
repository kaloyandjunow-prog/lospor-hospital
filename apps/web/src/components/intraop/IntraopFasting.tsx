"use client"

import { useLocale, useTranslations } from "next-intl"
import { ASPIRATION_RISK_LABELS, fastingCategoryLabel, fastingOverview } from "@lospor/core/fasting"
import { fastingClockTimes } from "@lospor/core/pediatric"
import type { PreopSummary } from "@/components/forms/preop-summary"

/**
 * Nil by mouth on the intraop record (10.14.0), for every case: the
 * full-stomach warning first, then an emergency's last intakes (red when
 * the patient was not yet fasted at the start of surgery), or an adult's
 * order as clock times. A child's order stays in the paediatric reference.
 */
export function IntraopFasting({ preop, isPediatric, surgeryStart, timezone }: {
  preop: PreopSummary
  isPediatric: boolean
  surgeryStart?: string | Date | null
  timezone?: string | null
}) {
  const t = useTranslations("fasting")
  const tp = useTranslations("pediatric")
  const lang = useLocale() === "bg" ? "bg" : "en"
  const overview = fastingOverview({ ...preop, clinicalMode: isPediatric ? "PEDIATRIC" : preop.clinicalMode }, { timeZone: timezone, surgeryStart, pregnant: preop.pregnant })
  const adultOrder = isPediatric ? [] : fastingClockTimes(overview.order as never, surgeryStart, timezone)
  if (overview.fullStomach.length === 0 && overview.fastedFrom.length === 0 && !overview.intakeUnknown && adultOrder.length === 0) return null
  const label = (category: string) => fastingCategoryLabel(category as never, lang)
  return (
    <div className="space-y-1" data-testid="intraop-fasting">
      {overview.fullStomach.length > 0 && (
        <div role="alert" className="rounded-lg border-2 border-red-600 bg-red-50 px-3 py-1.5 dark:bg-red-950/40" data-testid="intraop-full-stomach">
          <p className="text-sm font-extrabold uppercase text-red-700 dark:text-red-300">{t("fullStomach")}</p>
          <p className="text-xs text-red-700 dark:text-red-300">{overview.fullStomach.map(key => ASPIRATION_RISK_LABELS[key][lang]).join(", ")}</p>
        </div>
      )}
      {overview.intakeUnknown && <p className="text-sm font-semibold text-red-700 dark:text-red-400">{t("intakeUnknownLine")}</p>}
      {overview.fastedFrom.map(row => (
        <p key={row.category} className={`text-sm ${row.notFastedAtStart ? "font-semibold text-red-700 dark:text-red-400" : "text-slate-700 dark:text-slate-200"}`} data-testid={`intraop-fasted-${row.category}`}>
          {t("fastedFrom", { category: label(row.category), last: row.lastClock, fasted: row.fastedClock })}
          {row.notFastedAtStart ? ` · ${t("notFastedAtStart")}` : ""}
        </p>
      ))}
      {adultOrder.length > 0 && (
        <p className="text-sm text-slate-700 dark:text-slate-200" data-testid="intraop-npo-clock">
          {adultOrder.map(row => tp("npoStopBy", { category: label(row.category), time: row.clock, hours: row.hoursBefore }) + (row.previousDay ? ` · ${tp("npoPreviousDay")}` : "")).join(" · ")}
        </p>
      )}
    </div>
  )
}
