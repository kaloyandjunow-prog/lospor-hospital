"use client"

import { Controller, useWatch, type Control, type UseFormSetValue } from "react-hook-form"
import { useTranslations } from "next-intl"
import { calculateColds } from "@lospor/core/pediatric"
import { Badge } from "@/components/ui/badge"
import { ToggleCard } from "@/components/forms/ToggleCard"
import type { PreopData } from "@/components/forms/preopSchema"

const COLDS_OPTIONS = {
  coldsCurrentSymptoms: ["NONE", "MILD", "MODERATE_OR_SEVERE"],
  coldsOnset: ["MORE_THAN_4_WEEKS", "TWO_TO_4_WEEKS", "LESS_THAN_2_WEEKS"],
  coldsLungDisease: ["NONE", "MILD", "MODERATE_OR_SEVERE"],
  coldsAirwayDevice: ["FACE_MASK_OR_NONE", "SUPRAGLOTTIC", "TRACHEAL_TUBE"],
  coldsSurgery: ["NON_AIRWAY", "MINOR_AIRWAY", "MAJOR_AIRWAY"],
} as const

type ColdsField = keyof typeof COLDS_OPTIONS

/** The COLDS score card of the pediatric risk section, drawn while the profile asks it. */
export function PediatricColdsCard({ control, setValue }: {
  control: Control<PreopData>
  setValue: UseFormSetValue<PreopData>
}) {
  const t = useTranslations("pediatric")
  const [coldsApplicable, coldsCurrentSymptoms, coldsOnset, coldsLungDisease, coldsAirwayDevice, coldsSurgery] = useWatch({
    control,
    name: ["coldsApplicable", "coldsCurrentSymptoms", "coldsOnset", "coldsLungDisease", "coldsAirwayDevice", "coldsSurgery"],
  })
  const colds = coldsApplicable
    && coldsCurrentSymptoms && coldsOnset && coldsLungDisease && coldsAirwayDevice && coldsSurgery
    ? calculateColds({
        currentSymptoms: coldsCurrentSymptoms,
        onset: coldsOnset,
        lungDisease: coldsLungDisease,
        airwayDevice: coldsAirwayDevice,
        surgery: coldsSurgery,
      })
    : null
  const coldsValues: Partial<Record<ColdsField, string>> = {
    coldsCurrentSymptoms,
    coldsOnset,
    coldsLungDisease,
    coldsAirwayDevice,
    coldsSurgery,
  }

  // Back to "Choose" is no answer (undefined), never "": the schema allows only the
  // listed values, and an "" failed the form with an error this card does not show,
  // so Continue scrolled to the risk scores with nothing marked (10.9.2).
  function setColds(field: ColdsField, value: string) {
    setValue(field, (value === "" ? undefined : value) as never, { shouldDirty: true, shouldValidate: true })
  }

  return (
    <div className="border-t border-slate-200 pt-4 dark:border-[#2e2e2e]">
      <Controller name="coldsApplicable" control={control} render={({ field }) => (
        <ToggleCard testId="colds-applicable" checked={!!field.value} onChange={field.onChange} label={t("coldsApplicable")} />
      )} />
      {coldsApplicable && (
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {(Object.keys(COLDS_OPTIONS) as ColdsField[]).map(field => (
            <div key={field} className="space-y-1.5 sm:col-span-2">
              <div id={`colds-label-${field}`} className="text-xs font-semibold text-slate-500">{t(`coldsFields.${field}`)}</div>
              {/* Pills, as in the planned anaesthesia (10.9.2): one tap chooses, a tap on the chosen one clears it. */}
              <div role="radiogroup" aria-labelledby={`colds-label-${field}`} className="flex flex-wrap gap-2" data-testid={`colds-${field}`}>
                {COLDS_OPTIONS[field].map(value => {
                  const on = coldsValues[field] === value
                  return (
                    <button key={value} type="button" role="radio" aria-checked={on} data-testid={`colds-${field}-${value}`}
                      onClick={() => setColds(field, on ? "" : value)}
                      className={`rounded-full border px-3 py-1.5 text-xs transition-colors ${on
                        ? "border-blue-600 bg-blue-50 font-semibold text-blue-800 dark:border-blue-400 dark:bg-blue-950 dark:text-blue-200"
                        : "border-slate-200 text-slate-600 hover:border-slate-300 dark:border-[#3a3a3a] dark:text-slate-400 dark:hover:border-[#555]"}`}>
                      {t(`coldsValues.${value}`)}
                    </button>
                  )
                })}
              </div>
            </div>
          ))}
          <div className="flex items-end">
            <Badge variant="outline">{t("coldsScore")}: {colds?.score ?? "—"}/25</Badge>
          </div>
        </div>
      )}
    </div>
  )
}
