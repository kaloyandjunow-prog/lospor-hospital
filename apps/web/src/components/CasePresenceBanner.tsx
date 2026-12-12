"use client"

import { useLocale, useTranslations } from "next-intl"
import { Users } from "lucide-react"
import { casePresenceLabel } from "@lospor/core/case-presence"
import { useCaseActivityStore } from "@/lib/case-activity-store"
import { useCaseActivitySectionLabel, useCaseActivityView } from "@/hooks/useCaseActivity"
import { ActivityChip } from "@/components/case-activity/ActivityChip"

/**
 * "Case open by: ..." above a case while more than one screen is on it (10.8.0). Not a lock: only a notice.
 * While the hospital has editing cues on (10.15.0) it names each other person, in their colour, and where in
 * the case they are.
 */
export function CasePresenceBanner({ caseId, enabled = true }: { caseId: string | null; enabled?: boolean }) {
  const locale = useLocale()
  const t = useTranslations("caseActivity")
  const snapshot = useCaseActivityStore(caseId, enabled)
  const view = useCaseActivityView(snapshot)
  const sectionLabel = useCaseActivitySectionLabel()
  const box = "no-print flex items-center gap-2 rounded-lg border border-sky-300/50 bg-sky-50 px-3 py-2 text-sm font-semibold text-sky-800 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-200"

  if (view.enabled) {
    if (view.others.length === 0) return null
    return (
      <div role="status" data-testid="case-presence" className={`${box} flex-wrap`}>
        <Users className="h-4 w-4 shrink-0" aria-hidden />
        <span>{`${t("inCaseNow")}:`}</span>
        {view.others.map(person => (
          <span key={person.userId} className="inline-flex items-center gap-1.5">
            <ActivityChip name={person.name} colour={view.colourOf(person.userId)} testId={`case-presence-person-${person.userId}`} />
            {person.section ? <span className="font-medium text-sky-700 dark:text-sky-300">{`— ${sectionLabel(person.section)}`}</span> : null}
          </span>
        ))}
      </div>
    )
  }

  const label = casePresenceLabel(snapshot.presence, locale === "bg" ? "bg" : "en")
  if (!label) return null
  return (
    <div role="status" data-testid="case-presence" className={box}>
      <Users className="h-4 w-4 shrink-0" aria-hidden />
      <span className="min-w-0 break-words">{label}</span>
    </div>
  )
}
