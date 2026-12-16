"use client"

import { useLocale, useTranslations } from "next-intl"
import { X } from "lucide-react"
import { displayClinicalCode } from "@/lib/clinical-display"
import { LabUnitWheel } from "@/components/LabUnitWheel"
import type { LabResult, ScannedLabResult } from "@lospor/core/labs"
import { labUnitOptions, scannedShown } from "@lospor/core/lab-unit-conversion"

/**
 * The rows read off a scanned report, for checking before they are added
 * (split from LabResults in 10.16.0). Each shows the value as printed and its
 * unit on the wheel of our units, with what it becomes in ours beside it.
 */
export function LabScanPreview({ preview, selected, existing, onToggle, onUnit, onConfirm, onClose }: {
  preview: ScannedLabResult[]
  selected: Set<number>
  existing: LabResult[]
  onToggle: (idx: number) => void
  onUnit: (idx: number, unit: string) => void
  onConfirm: () => void
  onClose: () => void
}) {
  const locale = useLocale()
  const t = useTranslations()
  return (
    <div className="rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50/50 dark:bg-blue-900/10 overflow-hidden">
      <div className="px-3 py-2 border-b border-blue-200 dark:border-blue-800 flex items-center justify-between">
        <span className="text-xs font-semibold text-blue-700 dark:text-blue-400">
          {t("intraop.lab.resultsFound", { count: preview.length })}
        </span>
        <button type="button" aria-label={t("intraop.lab.closePreview")} onClick={onClose} className="text-slate-400 hover:text-slate-600">
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
      <div className="max-h-52 overflow-y-auto">
        <table className="w-full text-xs">
          <tbody className="divide-y divide-blue-100 dark:divide-blue-900">
            {preview.map((row, idx) => {
              const alreadyAdded = existing.some(existing => existing.test.toLowerCase() === row.test.toLowerCase())
              const shown = scannedShown(row)
              return (
                <tr key={idx} className={alreadyAdded ? "opacity-40" : ""}>
                  <td className="px-3 py-1.5 w-6">
                    <input
                      type="checkbox"
                      checked={selected.has(idx) && !alreadyAdded}
                      disabled={alreadyAdded}
                      onChange={() => !alreadyAdded && onToggle(idx)}
                      className="rounded"
                    />
                  </td>
                  <td className="py-1.5 font-medium text-slate-700 dark:text-slate-300">
                    {displayClinicalCode("labTest", row.test, locale, { label: row.test })} {alreadyAdded && <span className="text-xs text-slate-400">{t("intraop.lab.alreadyAdded")}</span>}
                  </td>
                  <td className="py-1.5 px-2 text-slate-600 dark:text-slate-400">
                    {/* The value as the report printed it, in the unit it was
                        printed in, so it can be checked against the paper; what
                        it becomes in our unit is shown beside it. */}
                    {shown.value}
                    {shown.converted && (
                      <span className="ml-1.5 text-xs text-slate-400">
                        {t("intraop.lab.convertedTo", { value: row.value, unit: row.unit })}
                      </span>
                    )}
                  </td>
                  <td className="py-1.5 pr-3 text-slate-400">
                    <LabUnitWheel
                      options={labUnitOptions(row.test)}
                      unit={shown.unit}
                      onChange={unit => onUnit(idx, unit)}
                      unitless={t("intraop.lab.unitless")}
                      chooseLabel={t("intraop.lab.chooseUnit")}
                      setLabel={t("intraop.lab.unitSet")}
                      testId={`lab-scan-${idx}`}
                    />
                    {!shown.known && (
                      <span className="ml-1 text-xs text-amber-600 dark:text-amber-500">
                        {t("intraop.lab.unitUnrecognised")}
                      </span>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <div className="px-3 py-2 border-t border-blue-200 dark:border-blue-800 flex gap-2">
        <button
          type="button"
          onClick={onConfirm}
          className="text-xs px-3 py-1 rounded-md bg-blue-500 hover:bg-blue-600 text-white font-medium transition-colors"
        >
          {t("intraop.lab.addSelected", { count: preview.filter((_, i) => selected.has(i) && !existing.some(e => e.test.toLowerCase() === preview[i].test.toLowerCase())).length })}
        </button>
        <button
          type="button"
          onClick={onClose}
          className="text-xs px-3 py-1 rounded-md border border-slate-200 dark:border-[#3a3a3a] text-slate-500 hover:border-slate-300 transition-colors"
        >
          {t("common.dismiss")}
        </button>
      </div>
    </div>
  )
}
