"use client"

import { useMemo } from "react"
import { useWatch, type Control, type UseFormSetValue } from "react-hook-form"
import { useLocale, useTranslations } from "next-intl"
import {
  ASPIRATION_RISK_LABELS,
  ASPIRATION_RISK_FACTORS,
  fastedFromTimes,
  fastingCategoriesFor,
  fastingPolicyFor,
  fastingOrderText,
  fullStomachReasons,
  lastIntakeInstant,
  aspirationRisksOnRecord,
  pregnancyOnRecord,
  type FastingCategory,
  type FastingIntake,
  type FastingPopulation,
} from "@lospor/core/fasting"
import { localTimeOf, resolvedTimeZone } from "@lospor/core/intraop-time"
import { PediatricFastingFields } from "@/components/forms/PediatricFastingFields"
import type { PreopData } from "@/components/forms/preopSchema"

/**
 * Nil by mouth (10.14.0), both populations. A planned case gets the order:
 * hours before surgery per intake. An emergency gets a record instead: the
 * last intake of each kind, or that nobody knows, and from when the patient
 * counts as fasted. Both have the aspiration-risk ticks and, with any reason
 * on record, the full-stomach warning.
 */
export function NilByMouthSection({ control, setValue, population, hospitalHours }: {
  control: Control<PreopData>
  setValue: UseFormSetValue<PreopData>
  population: FastingPopulation
  /** The hospital's own minimums from Status; where they differ, they replace the guideline. */
  hospitalHours?: Partial<Record<string, number>>
}) {
  const policy = useMemo(() => fastingPolicyFor(population, hospitalHours), [population, hospitalHours])
  const t = useTranslations("fasting")
  const tp = useTranslations("pediatric")
  const locale = useLocale() === "bg" ? "bg" : "en"
  const [emergency, intakes, unknown, assignments, diagnoses, comorbidities, medications, answers] = useWatch({
    control,
    name: ["emergencySurgery", "fastingIntake", "fastingIntakeUnknown",
      policy.population === "PEDIATRIC" ? "pediatricFasting" : "adultFasting", "diagnoses", "comorbidities", "currentMedications", "preopAnswers"],
  })
  const zone = useMemo(() => resolvedTimeZone() ?? "UTC", [])
  // Read from the record, never ticked: a diagnosis, a home medication or the pregnancy answer.
  const risks = useMemo(() => aspirationRisksOnRecord({
    diagnoses: diagnoses as never,
    comorbidities: comorbidities as never,
    medications: medications as never,
    pregnant: pregnancyOnRecord(answers),
  }), [diagnoses, comorbidities, medications, answers])
  const reasons = fullStomachReasons({ emergency: emergency === true, intakeUnknown: unknown === true, risks })
  const rows = (intakes ?? []) as FastingIntake[]
  const byCategory = new Map(rows.map(row => [row.category, row]))
  const fasted = fastedFromTimes(rows, policy, zone)
  const orderText = fastingOrderText(assignments ?? [], locale)

  function setIntake(category: FastingCategory, hhmm: string) {
    const others = rows.filter(row => row.category !== category)
    const lastAt = hhmm ? lastIntakeInstant(hhmm, new Date(), zone) : null
    setValue("fastingIntake", (lastAt ? [...others, { category, lastAt }] : others) as never, { shouldDirty: true })
    if (lastAt && unknown) setValue("fastingIntakeUnknown", null, { shouldDirty: true })
  }

  return <div className="space-y-4" data-testid="nil-by-mouth">
    {emergency ? (
      <div data-testid="fasting-intake" className="space-y-3">
        <p className="text-sm text-slate-600 dark:text-slate-300">{t("emergencyHint")}</p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {fastingCategoriesFor(policy.population).map(category => {
            const row = byCategory.get(category)
            return <label key={category} className="space-y-1 text-xs font-semibold text-slate-500" data-testid={`intake-${category}`}>
              <span className="block">{tp(`fastingCategories.${category}`)} · {t("lastIntake")}</span>
              <input type="time" disabled={unknown === true} value={row ? localTimeOf(new Date(row.lastAt), zone) ?? "" : ""}
                onChange={event => setIntake(category, event.target.value)}
                className="h-11 w-36 rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm font-semibold text-slate-800 disabled:opacity-40 dark:border-[#3a3a3a] dark:bg-[#181818] dark:text-slate-100" />
            </label>
          })}
        </div>
        <label className="flex min-h-11 items-center gap-2 text-sm font-semibold text-slate-700 dark:text-slate-200">
          <input type="checkbox" data-testid="intake-unknown" className="h-5 w-5" checked={unknown === true}
            onChange={event => {
              setValue("fastingIntakeUnknown", event.target.checked ? true : null, { shouldDirty: true })
              if (event.target.checked) setValue("fastingIntake", [], { shouldDirty: true })
            }} />
          {t("unknown")} <span className="font-normal text-slate-500">— {t("unknownHint")}</span>
        </label>
        {fasted.length > 0 ? <ul className="space-y-0.5 text-sm text-slate-700 dark:text-slate-200" data-testid="fasted-from">
          {fasted.map(row => <li key={row.category}>{t("fastedFrom", { category: tp(`fastingCategories.${row.category}`), last: row.lastClock, fasted: row.fastedClock })}{row.nextDay ? ` (${t("nextDay")})` : ""}</li>)}
        </ul> : null}
      </div>
    ) : (
      <div className="space-y-2">
        <PediatricFastingFields control={control} setValue={setValue} policy={policy} />
        {orderText ? <p className="text-xs text-slate-500" data-testid="fasting-ward-preview">{t("wardPreview")} <span className="font-semibold text-slate-700 dark:text-slate-200">{orderText}</span></p> : null}
      </div>
    )}

    <div data-testid="aspiration-risks">
      <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">{t("risksTitle")}</p>
      {risks.length > 0 ? (
        <ul className="list-disc space-y-0.5 pl-5 text-sm font-semibold text-slate-800 dark:text-slate-100">
          {ASPIRATION_RISK_FACTORS.filter(item => risks.includes(item.key)).map(item => <li key={item.key} data-testid={`risk-${item.key}`}>{locale === "bg" ? item.labelBg : item.labelEn}</li>)}
        </ul>
      ) : <p className="text-sm text-slate-500">{t("risksNone")}</p>}
    </div>

    {reasons.length > 0 ? (
      <div role="alert" data-testid="full-stomach" className="rounded-lg border-2 border-red-500 bg-red-50 px-3 py-2 dark:bg-red-950/30">
        <p className="text-sm font-bold text-red-700 dark:text-red-300">{t("fullStomach")}</p>
        <p className="text-xs text-red-700 dark:text-red-300">{t("because", { reasons: reasons.map(key => ASPIRATION_RISK_LABELS[key][locale]).join(", ") })}</p>
      </div>
    ) : null}
  </div>
}
