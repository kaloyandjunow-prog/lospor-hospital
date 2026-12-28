"use client"

import { useState, useMemo } from "react"
import { useLocale, useTranslations } from "next-intl"
import { Button } from "@/components/ui/button"
import { AlertCircle } from "lucide-react"
import { conflictValueText, type ConflictWords } from "@/lib/conflict-value"

type Choice = "local" | "server"

interface ConflictField {
  key: string
  label: string
  localValue: unknown
  serverValue: unknown
}

export interface ConflictModalProps {
  open: boolean
  onClose: () => void
  localValues: Record<string, unknown>
  serverValues: Record<string, unknown>
  /** The fields changed on both sides, the only ones asked about (10.18.0). */
  keys: readonly string[]
  /** Called with the fields where the other version was chosen, and its values. */
  onResolve: (theirs: Record<string, unknown>) => void
}

export function ConflictModal({ open, onClose, localValues, serverValues, keys, onResolve }: ConflictModalProps) {
  const t = useTranslations()
  const locale = useLocale()
  const words: ConflictWords = {
    yes: t("common.yes"), no: t("common.no"), bg: locale === "bg",
    field: key => t.has(`case.conflict.fields.${key}`) ? t(`case.conflict.fields.${key}`) : null,
    time: iso => new Date(iso).toLocaleString(locale === "bg" ? "bg-BG" : "en-GB", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }),
  }
  const fields = useMemo<ConflictField[]>(() => keys.map(key => ({
    key,
    label: t.has(`case.conflict.fields.${key}`) ? t(`case.conflict.fields.${key}`) : t("case.conflict.otherField", { field: key }),
    localValue: localValues[key],
    serverValue: serverValues[key],
  })), [keys, localValues, serverValues, t])

  const [choices, setChoices] = useState<Record<string, Choice>>({})

  if (!open) return null

  const allResolved = fields.every(f => (choices[f.key] ?? "local") !== undefined)

  function handleResolve() {
    onResolve(Object.fromEntries(fields.filter(field => choices[field.key] === "server").map(field => [field.key, field.serverValue])))
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="conflict-modal-title"
        aria-describedby="conflict-modal-description"
        className="bg-white dark:bg-[#1e1e1e] rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start gap-3 px-5 py-4 border-b border-slate-200 dark:border-[#2a2a2a]">
          <div className="flex items-center justify-center w-8 h-8 rounded-full bg-amber-100 dark:bg-amber-900/30 shrink-0 mt-0.5">
            <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
          </div>
          <div className="flex-1 min-w-0">
            <h2 id="conflict-modal-title" className="text-base font-semibold text-slate-800 dark:text-slate-100">{t("case.conflict.title")}</h2>
            <p id="conflict-modal-description" className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              {t("case.conflict.description")}
            </p>
          </div>
        </div>

        {/* Fields */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
          {fields.length === 0 ? (
            <p className="text-sm text-slate-500 text-center py-6">{t("case.conflict.none")}</p>
          ) : (
            <>
              {/* Column headers */}
              <div className="grid grid-cols-[repeat(3,minmax(0,1fr))] gap-2 text-xs font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500 pb-1 border-b border-slate-100 dark:border-[#2a2a2a]">
                <span>{t("case.conflict.field")}</span>
                <span>{t("case.conflict.yourEdit")}</span>
                <span>{t("case.conflict.serverVersion")}</span>
              </div>

              {fields.map(field => {
                const choice = choices[field.key] ?? "local"
                return (
                  <div key={field.key} className="grid grid-cols-[repeat(3,minmax(0,1fr))] gap-2 items-start py-2 border-b border-slate-50 dark:border-[#252525] last:border-0">
                    {/* Field name */}
                    <div className="text-sm text-slate-600 dark:text-slate-400 font-medium pr-2 break-words">
                      {field.label}
                    </div>

                    {/* Local value + button */}
                    <button
                      type="button"
                      onClick={() => setChoices(prev => ({ ...prev, [field.key]: "local" }))}
                      className={`text-left rounded-lg border-2 px-3 py-2 text-sm transition-all ${
                        choice === "local"
                          ? "border-blue-500 bg-blue-50 dark:bg-blue-950/30 dark:border-blue-400"
                          : "border-slate-200 dark:border-[#333] hover:border-slate-300 dark:hover:border-[#444]"
                      }`}
                    >
                      <span className="block text-xs font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500 mb-0.5">{t("case.conflict.keepMine")}</span>
                      <span className={`block break-words ${choice === "local" ? "text-blue-700 dark:text-blue-300 font-medium" : "text-slate-700 dark:text-slate-300"}`}>
                        {conflictValueText(field.localValue, words)}
                      </span>
                    </button>

                    {/* Server value + button */}
                    <button
                      type="button"
                      onClick={() => setChoices(prev => ({ ...prev, [field.key]: "server" }))}
                      className={`text-left rounded-lg border-2 px-3 py-2 text-sm transition-all ${
                        choice === "server"
                          ? "border-amber-500 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-400"
                          : "border-slate-200 dark:border-[#333] hover:border-slate-300 dark:hover:border-[#444]"
                      }`}
                    >
                      <span className="block text-xs font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500 mb-0.5">{t("case.conflict.useTheirs")}</span>
                      <span className={`block break-words ${choice === "server" ? "text-amber-700 dark:text-amber-300 font-medium" : "text-slate-700 dark:text-slate-300"}`}>
                        {conflictValueText(field.serverValue, words)}
                      </span>
                    </button>
                  </div>
                )
              })}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-t border-slate-200 dark:border-[#2a2a2a] bg-slate-50 dark:bg-[#181818]">
          <p className="text-xs text-slate-400 dark:text-slate-500">
            {t("case.conflict.count", { count: fields.length })}
          </p>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={onClose}>
              {t("common.cancel")}
            </Button>
            <Button
              size="sm"
              className="bg-blue-600 hover:bg-blue-700 text-white"
              disabled={!allResolved}
              onClick={handleResolve}
            >
              {t("case.conflict.saveResolved")}
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
