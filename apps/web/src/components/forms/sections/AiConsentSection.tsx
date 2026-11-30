"use client"

import { Controller, type Control } from "react-hook-form"
import { useTranslations } from "next-intl"
import { AIAdvisor } from "@/components/AIAdvisor"
import type { PreopData } from "@/components/forms/preopSchema"
import { capabilityMessageKey, type ClinicalAiCapabilities } from "@/lib/deployment-capabilities"
import { SectionCard } from "@/components/forms/PreopFormPresentational"
import { ToggleCard } from "@/components/forms/ToggleCard"

/** Any AI feature this deployment has switched on (Status, with a key). */
export function anyClinicalAiEnabled(ai: ClinicalAiCapabilities): boolean {
  return ai.clinicalAdvice.enabled || ai.labImageExtraction.enabled || ai.monitorOcr.enabled
}

/**
 * The case's AI consent, and the advisor where it applies (9.14.3).
 *
 * One consent covers every AI feature the deployment has switched on: the lab
 * report scan, the monitor scan and the adult advisor. It used to live with the
 * advisor alone, so a paediatric case -- where the advisor is off -- could
 * never consent, and its scans always failed. With every AI feature off (Status,
 * or no key) nothing is shown here beyond what was shown before.
 */
export function AiConsentSection({ hidden = false, control, aiOptIn, isPediatric, clinicalAi, getFormData, caseId, onSaveBeforeAI }: {
  /** Another tab is open (tabbed layout): kept mounted, not shown. */
  hidden?: boolean
  control: Control<PreopData>
  aiOptIn: boolean
  isPediatric: boolean
  clinicalAi: ClinicalAiCapabilities
  getFormData: () => PreopData
  caseId?: string | null
  onSaveBeforeAI?: () => Promise<void>
}) {
  const t = useTranslations()
  const adviceAvailable = !isPediatric && clinicalAi.clinicalAdvice.enabled
  // Its own section after the demographics, and only with AI on in Status (10.4.1).
  if (!anyClinicalAiEnabled(clinicalAi)) return null
  return (
    <div className={hidden ? "hidden" : ""}>
    <SectionCard id="preop-sec-ai" title={t("preop.aiSection")}>
      <Controller name="aiOptIn" control={control} render={({ field }) => (
        <ToggleCard id="aiOptIn" testId="ai-opt-in" checked={!!field.value} onChange={field.onChange} label={t("preop.aiOptInLabel")} hint={t("preop.aiOptInHint")} />
      )} />
      {adviceAvailable && aiOptIn && <AIAdvisor getFormData={getFormData} caseId={caseId} onSaveBeforeAI={onSaveBeforeAI} />}
      {!isPediatric && !clinicalAi.clinicalAdvice.enabled ? (
        <p className="rounded-xl border border-slate-200 dark:border-[#2e2e2e] bg-white dark:bg-[#1c1c1c] px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
          {t(capabilityMessageKey(clinicalAi.clinicalAdvice.reason))}
        </p>
      ) : null}
    </SectionCard>
    </div>
  )
}
