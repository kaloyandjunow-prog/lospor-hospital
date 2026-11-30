"use client"

import { useTranslations } from "next-intl"
import { isPlacedPreopError, PREOP_ERROR_SUMMARY } from "@/lib/readiness-focus"

/** The required fields, in form order, with the label each is listed by. */
const PLACED: readonly [keys: readonly string[], label: string][] = [
  [["ageYears", "ageValue"], "preop.fieldAge"],
  [["sex"], "preop.sex"],
  [["heightCm"], "preop.fieldHeight"],
  [["weightKg"], "preop.fieldWeight"],
  [["diagnoses"], "preop.fieldDiagnosis"],
  [["procedures"], "preop.fieldPlannedProcedure"],
  [["bp"], "preop.fieldBloodPressure"],
  [["heartRate"], "preop.fieldHeartRate"],
  [["respiratoryRate"], "preop.fieldRespiratoryRate"],
  [["airway"], "preop.fieldAirwayEvaluation"],
  [["asaScore"], "preop.fieldAsaClass"],
]

const COLDS_FIELDS = new Set(["coldsCurrentSymptoms", "coldsOnset", "coldsLungDisease", "coldsAirwayDevice", "coldsSurgery"])

/**
 * What stops Continue, under the form (10.9.2). Besides the required fields it
 * names any field the form refused that is not marked where it is, so an error
 * is never invisible: Continue scrolls here when that is the only one.
 */
export function PreopErrorSummary({ fieldErrors }: { fieldErrors: ReadonlySet<string> }) {
  const t = useTranslations()
  if (fieldErrors.size === 0) return null
  const unplaced = [...fieldErrors].filter(key => !isPlacedPreopError(key))
  const unplacedLabel = (key: string) => COLDS_FIELDS.has(key)
    ? `COLDS: ${t(`pediatric.coldsFields.${key}`)}`
    : t("preop.fieldOther", { field: key })
  return (
    <div data-readiness={PREOP_ERROR_SUMMARY} role="alert" data-testid="preop-error-summary"
      className="rounded-lg border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-sm text-red-700 dark:text-red-300">
      <p className="font-semibold mb-1">{t(unplaced.length > 0 ? "preop.checkFields" : "preop.completeRequiredFields")}</p>
      <ul className="list-disc list-inside space-y-0.5 text-xs">
        {PLACED.filter(([keys]) => keys.some(key => fieldErrors.has(key))).map(([, label]) => <li key={label}>{t(label)}</li>)}
        {unplaced.map(key => <li key={key}>{unplacedLabel(key)}</li>)}
      </ul>
    </div>
  )
}
