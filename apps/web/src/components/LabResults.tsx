"use client"

import { useState } from "react"
import { useLocale, useTranslations } from "next-intl"
import { ChevronDown, ChevronUp, Plus, X } from "lucide-react"
import { LabScanControls } from "@/components/LabScanControls"
import { LabCheck } from "@/components/ValueCheck"
import { aiScanFailureKey } from "@/lib/ai-scan-failure"
import { Input } from "@/components/ui/input"
import { displayClinicalCode } from "@/lib/clinical-display"
import {
  getLabByName,
  getLabSeverity,
  parseLabValue,
  suppliedRange,
  LAB_CATEGORIES,
  searchLabs,
  type LabTest,
} from "@/lib/labs"
import { useClinicalAiCapabilities } from "@/lib/deployment-capabilities"
import { RefBadge } from "@/components/LabResultBadges"
import { LabScanPreview } from "@/components/LabScanPreview"
import {
  labEntryShown, labUnitOptions,
  scannedShown,
  scannedToResult,
  withLabEntry,
  withScannedEntry,
} from "@lospor/core/lab-unit-conversion"
import { LabUnitWheel } from "@/components/LabUnitWheel"

// Re-exported rather than redeclared: mobile needs the identical shape, and
// maintaining it separately is how the two drift.
import type { LabResult, ScannedLabResult } from "@lospor/core/labs"
import { uprightImageBase64 } from "@/lib/upright-image"
export type { LabResult }



export function LabResults({
  value = [],
  onChange,
  // Scanning a lab report sends a photograph of it — patient name and EGN in
  // the header included — to an external provider. Nothing can redact text in
  // an image, so this control belongs behind the same consent as the rest of
  // the AI features, and the server refuses the call without it.
  aiOptIn = false,
  // Scanning is case-scoped so the server reads consent from the record rather
  // than the request. Null until autosave has created the case.
  caseId = null,
}: {
  value?: LabResult[]
  onChange: (v: LabResult[]) => void
  aiOptIn?: boolean
  caseId?: string | null
}) {
  const locale = useLocale()
  const t = useTranslations()
  const clinicalAi = useClinicalAiCapabilities()
  const [search, setSearch] = useState("")
  const [aiLoading, setAiLoading] = useState(false)
  const [aiPreview, setAiPreview] = useState<ScannedLabResult[] | null>(null)
  const [aiSelected, setAiSelected] = useState<Set<number>>(new Set())
  const [aiError, setAiError] = useState<string | null>(null)
  const [presetsOpen, setPresetsOpen] = useState(false)

  const q = search.trim()
  const filtered = q.length >= 2 ? searchLabs(q) : null

  function addTest(test: LabTest) {
    if (value.some(row => row.test === test.name)) return
    onChange([...value, { test: test.name, value: "", unit: test.unit, source: "manual" }])
    setSearch("")
  }

  // The field holds what was typed, in the unit chosen on the wheel; the row
  // stores our unit, and the typed value is kept beside it (10.16.0).
  function updateEntry(idx: number, typed: string, unit: string) {
    onChange(value.map((row, rowIdx) => rowIdx === idx ? withLabEntry(row, typed, unit) : row))
  }

  // A scan row whose printed unit was corrected on the wheel is converted again,
  // and ticked once it converts.
  function setScannedUnit(idx: number, unit: string) {
    if (!aiPreview) return
    const next = withScannedEntry(aiPreview[idx], scannedShown(aiPreview[idx]).value, unit)
    setAiPreview(aiPreview.map((row, rowIdx) => rowIdx === idx ? next : row))
    if (next.confident) setAiSelected(prev => new Set(prev).add(idx))
  }

  function remove(idx: number) {
    onChange(value.filter((_, rowIdx) => rowIdx !== idx))
  }

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    if (!clinicalAi.labImageExtraction.enabled || !aiOptIn || !caseId) return
    const file = e.target.files?.[0]
    if (!file) return
    e.target.value = ""
    setAiLoading(true)
    setAiPreview(null)
    setAiError(null)
    try {
      const { imageBase64, mimeType } = await uprightImageBase64(file) // upright, no EXIF (10.4.1)
      const res = await fetch(`/api/cases/${caseId}/ai/read-labs`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageBase64, mimeType }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || data.error) {
        setAiError(t(res.ok ? "intraop.lab.scanFailed" : aiScanFailureKey(res.status, data.code)))
      } else if (!data.results?.length) {
        setAiError(t("intraop.lab.noImageResults"))
      } else {
        setAiPreview(data.results)
        // Only rows converted from a recognised unit are offered ticked. A row whose
        // printed unit was not understood is shown with its source value, to check
        // against the report, but is never accepted by default.
        setAiSelected(new Set(
          data.results
            .map((row: { confident?: boolean }, i: number) => (row.confident === false ? -1 : i))
            .filter((i: number) => i >= 0),
        ))
      }
    } catch {
      setAiError(t("intraop.lab.networkError"))
    } finally {
      setAiLoading(false)
    }
  }

  function confirmAiPreview() {
    if (!aiPreview) return
    const toAdd = aiPreview
      .filter((_, i) => aiSelected.has(i))
      .filter(row => !value.some(existing => existing.test.toLowerCase() === row.test.toLowerCase()))
      // These rows were read off a photograph by AI, not typed in — tag them
      // so the API stores real per-item provenance instead of defaulting the
      // whole case to "manual".
      .map(row => ({ ...scannedToResult(row), source: "ai-scan" as const }))
    onChange([...value, ...toAdd])
    setAiPreview(null)
    setAiSelected(new Set())
  }

  function toggleAiRow(idx: number) {
    setAiSelected(prev => {
      const next = new Set(prev)
      if (next.has(idx)) next.delete(idx)
      else next.add(idx)
      return next
    })
  }

  return (
    <div className="space-y-4">
      <LabScanControls
        loading={aiLoading}
        error={aiError}
        onFileSelected={handleFileSelect}
        capability={clinicalAi.labImageExtraction}
        aiOptIn={aiOptIn}
        caseId={caseId}
      />

      {clinicalAi.labImageExtraction.enabled && aiPreview && (
        <LabScanPreview
          preview={aiPreview}
          selected={aiSelected}
          existing={value}
          onToggle={toggleAiRow}
          onUnit={setScannedUnit}
          onConfirm={confirmAiPreview}
          onClose={() => setAiPreview(null)}
        />
      )}

      {value.length > 0 && (
        <div className="rounded-lg border border-slate-200 dark:border-[#2e2e2e] overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 dark:bg-[#1a1a1a] text-xs text-slate-500 uppercase tracking-wide">
                <th className="text-left px-3 py-2.5 font-medium w-[32%]">{t("intraop.lab.test")}</th>
                <th className="text-left px-3 py-2.5 font-medium w-[16%]">{t("intraop.lab.value")}</th>
                <th className="text-left px-3 py-2.5 font-medium w-[20%]">{t("intraop.lab.unit")}</th>
                <th className="text-left px-3 py-2.5 font-medium">{t("intraop.lab.referenceRange")}</th>
                <th className="w-8" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#2a2a2a]">
              {value.map((row, idx) => {
                const test = getLabByName(row.test)
                // Strict, unlike the parseFloat this replaces: that read
                // "5.2 (H)" as 5.2 and judged it, and read "<0.01" as 0.01 --
                // a result reported as below the limit of detection treated as
                // a number near it.
                const numeric = row.unconverted ? null : parseLabValue(row.value)
                const shown = labEntryShown(row)
                // The laboratory's own range where it sent one. Judging
                // against the bundled catalogue while the summary and the
                // export judge against the supplied range is how the same
                // result reads high on one screen and normal on another.
                const supplied = suppliedRange(row)
                const flag = test && numeric !== null
                  ? getLabSeverity(test, numeric, supplied)
                  : null
                return (
                  <tr key={idx} className="group align-middle">
                    <td className="px-3 py-2">
                      <span className="font-medium text-slate-700 dark:text-slate-300 text-sm">{displayClinicalCode("labTest", row.test, locale, { label: row.test })}</span>
                    </td>
                    <td className="px-3 py-2">
                      <Input
                        value={shown.value}
                        onChange={e => updateEntry(idx, e.target.value, shown.unit)}
                        className={`h-7 text-sm px-2 w-full ${flag === "low" || flag === "high" ? "border-amber-300 dark:border-amber-700" : ""}`}
                        placeholder="-"
                      /><LabCheck test={row.test} value={numeric} unit={row.unit} />
                    </td>
                    <td className="px-3 py-2">
                      <LabUnitWheel
                        options={labUnitOptions(row.test)}
                        unit={shown.unit}
                        onChange={unit => updateEntry(idx, shown.value, unit)}
                        unitless={t("intraop.lab.unitless")}
                        chooseLabel={t("intraop.lab.chooseUnit")}
                        setLabel={t("intraop.lab.unitSet")}
                        testId={`lab-entry-${idx}`}
                      />
                      {shown.converted && (
                        <span className="ml-1.5 text-xs text-slate-400">
                          {t("intraop.lab.convertedTo", { value: row.value, unit: row.unit })}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2">
                      {test && flag ? <RefBadge test={test} flag={flag} supplied={supplied} /> : null}
                    </td>
                    <td className="px-2 py-2 text-right">
                      <button
                        type="button"
                        aria-label={t("intraop.lab.removeResult")}
                        onClick={() => remove(idx)}
                        className="opacity-0 group-hover:opacity-100 [@media(hover:none)]:opacity-100 [@media(any-pointer:coarse)]:opacity-100 text-slate-300 hover:text-red-400 transition-all"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      <div>
        <button
          type="button"
          onClick={() => setPresetsOpen(open => !open)}
          className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors"
        >
          {presetsOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          {t("intraop.lab.addManually")}
        </button>

        {presetsOpen && (
          <div className="space-y-2 mt-3">
            <Input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder={t("intraop.lab.search")}
              className="h-7 text-sm w-48 mb-1"
            />

            {filtered ? (
              filtered.length > 0 ? (
                <div className="rounded-lg border border-slate-200 dark:border-[#2e2e2e] overflow-hidden w-full max-w-xl">
                  {filtered.slice(0, 10).map(({ category, test }) => {
                    const added = value.some(row => row.test === test.name)
                    return (
                      <button
                        key={test.name}
                        type="button"
                        onClick={() => addTest(test)}
                        disabled={added}
                        className={`w-full text-left px-3 py-2 border-b last:border-b-0 border-slate-100 dark:border-[#2a2a2a] transition-colors ${
                          added
                            ? "bg-blue-50 dark:bg-blue-900/20 text-blue-500 dark:text-blue-400 cursor-default"
                            : "hover:bg-slate-50 dark:hover:bg-[#1a1a1a]"
                        }`}
                      >
                        <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">{displayClinicalCode("labTest", test.name, locale, { label: test.name })}</span>
                        <span className="block text-xs text-slate-400">{displayClinicalCode("labCategory", category.id, locale, { label: category.label })} — {test.unit || t("intraop.lab.unitless")}</span>
                      </button>
                    )
                  })}
                </div>
              ) : (
                <p className="text-xs text-slate-400">{t("intraop.lab.noCanonicalMatch")}</p>
              )
            ) : LAB_CATEGORIES.map(category => (
              <div key={category.id} className="flex items-start gap-2 flex-wrap">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-400 w-24 shrink-0 pt-1">
                  {displayClinicalCode("labCategory", category.id, locale, { label: category.label })}
                </span>
                <div className="flex flex-wrap gap-1">
                  {category.tests.map(test => {
                    const added = value.some(row => row.test === test.name)
                    return (
                      <button
                        key={test.name}
                        type="button"
                        onClick={() => addTest(test)}
                        disabled={added}
                        className={`text-xs px-2.5 py-1 rounded-md border transition-colors ${
                          added
                            ? "border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-900/20 text-blue-500 dark:text-blue-400 cursor-default"
                            : "border-slate-200 dark:border-[#3a3a3a] text-slate-500 dark:text-slate-400 hover:border-blue-300 hover:text-blue-600 dark:hover:border-blue-700 dark:hover:text-blue-400"
                        }`}
                      >
                        <Plus className="inline h-3 w-3 mr-1" />
                        {displayClinicalCode("labTest", test.name, locale, { label: test.name })}
                      </button>
                    )
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
