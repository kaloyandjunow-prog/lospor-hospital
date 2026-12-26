"use client"

import { Lightbulb } from "lucide-react"
import { useLocale, useTranslations } from "next-intl"
import { asaReasonLabel, type suggestASAFromTags } from "@/lib/icd-categories"

/** The ASA class the comorbidities point to, with the reasons: a prompt to choose, never a choice. */
export function AsaSuggestionNotice({ suggestion, bmi }: { suggestion: NonNullable<ReturnType<typeof suggestASAFromTags>>; bmi: number | null }) {
  const t = useTranslations()
  const locale = useLocale() === "bg" ? "bg" : "en"
  return (
    <div className="bg-blue-50 border border-blue-200 dark:bg-blue-950/30 dark:border-blue-900 rounded-lg px-3 py-2 space-y-1">
      <div className="flex items-center gap-2 text-sm text-blue-700 dark:text-blue-300">
        <Lightbulb className="h-4 w-4 shrink-0" />
        <span>{t("preop.asaSuggested")}: <strong>ASA {suggestion.cls}</strong>{suggestion.considerV ? ` (${t("preop.asaConsiderV")})` : ""} — {t("preop.asaReview")}</span>
      </div>
      {suggestion.reasons.length > 0 && (
        <ul className="text-xs text-blue-600 dark:text-blue-300 pl-6 list-disc space-y-0.5">
          {suggestion.reasonCodes.map(code => <li key={code}>{asaReasonLabel(code, locale, bmi)}</li>)}
        </ul>
      )}
    </div>
  )
}
