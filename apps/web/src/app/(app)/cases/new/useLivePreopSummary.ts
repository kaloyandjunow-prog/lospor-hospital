"use client"

import { useEffect, type Dispatch, type SetStateAction } from "react"
import type { PreopData } from "@/components/forms/PreopForm"
import type { CaseDetailPreop } from "@/types/case-detail"
import { autosaveManager } from "@/lib/autosave-manager"
import { formLooksBusy } from "@/lib/chart-live-pull"
import { onCaseVersion } from "@/lib/case-version-watch"
import { dbPreopToForm, sectionPayload } from "./case-record-mapping"

/**
 * What the intraop and postop screens show of the preop visit (weight, allergies, the airway) follows a change to
 * it made on another device. Not while the preop form itself is open: that has its own pull.
 */
export function useLivePreopSummary(caseId: string | null, active: boolean, setPreopData: Dispatch<SetStateAction<PreopData | null>>) {
  useEffect(() => {
    if (!caseId || !active) return
    let stopped = false
    let running = false
    const waiting = () => stopped || formLooksBusy() || autosaveManager.getState(caseId).queuedSections.includes("preop")
    const off = onCaseVersion((changed, version) => {
      if (changed !== caseId || running || version.preopRevision == null) return
      if (version.preopRevision === autosaveManager.getRevision(caseId, "preop") || waiting()) return
      running = true
      // Inside the case's write queue: no save of this screen is on its way while the case is read.
      void autosaveManager.runExclusive(caseId, async () => {
        const response = await fetch(`/api/cases/${caseId}`, { cache: "no-store" })
        if (!response.ok || waiting()) return
        const record = await response.json() as { clinicalMode?: PreopData["clinicalMode"]; preop?: CaseDetailPreop | null }
        if (!record.preop) return
        const form = dbPreopToForm(record.preop, record.clinicalMode) as PreopData
        autosaveManager.hydrateSection(caseId, "preop", sectionPayload("preop", form), record.preop.syncRevision ?? record.preop.updatedAt ?? null)
        setPreopData(form)
      }).catch(() => {}).finally(() => { running = false })
    })
    return () => { stopped = true; off() }
  }, [caseId, active, setPreopData])
}
