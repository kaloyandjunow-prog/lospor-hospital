"use client"

import { useEffect } from "react"
import { differingFieldKeys } from "@lospor/core/sync"
import type { CaseDetailIntraop } from "@/types/case-detail"
import type { IntraopData } from "@/components/forms/IntraopForm"
import { autosaveManager } from "@/lib/autosave-manager"
import { formLooksBusy } from "@/lib/chart-live-pull"
import { onCaseVersion } from "@/lib/case-version-watch"
import { intraopFormDefaults } from "@/lib/intraop-form-defaults"
import { intraopAutosaveValues } from "@/lib/intraop-submit"
import { useKeepOnLeave } from "@/hooks/useKeepOnLeave"
import { useLatestRef } from "@/hooks/useLatestRef"
import { dbIntraopToForm, sectionPayload } from "./case-record-mapping"

type Values = Record<string, unknown>
type Form = {
  getValues: () => Values
  setValue: (name: string, value: unknown, options?: { shouldDirty?: boolean }) => void
}

/** What this form saves: the chart and the totals worked out from it are the event log's. */
const savedPart = (values: Values) => sectionPayload("intraop", intraopAutosaveValues(values) as unknown as IntraopData)
const emptied = (held: unknown) => Array.isArray(held) ? [] : typeof held === "string" ? "" : undefined

/**
 * The open intraop form takes in what changed on another device: technique, position, monitoring, airway, access,
 * premedication, labs, blood loss. (The chart's entries come in on their own: useLiveEventLogPull.)
 *
 * Field by field, against the copy the server last confirmed to this screen: a field changed only there is filled in,
 * one changed only here stays and is saved as usual, and one changed in both is left for the save, which asks.
 *
 * `onLeave` gets the values as the step is left, for when it is opened again.
 */
export function useLiveIntraopPull(form: Form, caseId: string | null | undefined, paused: boolean, onLeave?: (data: IntraopData) => void) {
  useKeepOnLeave(() => form.getValues() as unknown as IntraopData, onLeave)
  const formRef = useLatestRef(form)
  const pausedRef = useLatestRef(paused)
  useEffect(() => {
    if (!caseId) return
    let running = false
    // Opened before the case had an intraop record: this screen's first save makes its revision the latest without ever
    // having read what another device entered by then, so the record is read once whatever the revision says.
    let read = autosaveManager.getRevision(caseId, "intraop") != null
    return onCaseVersion((changed, version) => {
      if (changed !== caseId || running || pausedRef.current || version.intraopRevision == null) return
      if (read && version.intraopRevision === autosaveManager.getRevision(caseId, "intraop")) return
      running = true
      void pullIntraopOnce(caseId, formRef.current).then(result => { if (result === "done") read = true }).catch(() => "busy" as const).finally(() => { running = false })
    })
  }, [caseId, formRef, pausedRef])
}

export async function pullIntraopOnce(caseId: string, form: Form): Promise<"done" | "busy"> {
  const waiting = () => formLooksBusy() || autosaveManager.getState(caseId).queuedSections.includes("intraop")
  if (waiting()) return "busy"
  // Inside the case's write queue: no save of this screen is on its way while the case is read.
  return autosaveManager.runExclusive(caseId, async () => {
    const response = await fetch(`/api/cases/${caseId}`, { cache: "no-store" })
    if (!response.ok || waiting()) return "busy" as const
    const saved = (await response.json() as { intraop?: CaseDetailIntraop | null }).intraop
    if (!saved) return "done" as const
    const confirmed = autosaveManager.confirmedAt(caseId, "intraop", autosaveManager.getRevision(caseId, "intraop"))
    // Opened before the case had an intraop record: what the server never said is known here as what the form starts with.
    // Without this the form took in nothing until it was opened again.
    const said = Object.fromEntries(Object.entries(confirmed ?? {}).filter(([, value]) => value !== undefined))
    const known = { ...savedPart({ ...intraopFormDefaults(), endTimeNextDay: false }), ...said }
    const theirs = savedPart(dbIntraopToForm(saved) as Values)
    const mine = savedPart(form.getValues())
    const options = { undefinedClears: true }
    // Only what was saved can have been emptied there; the form's own starting values stay until something is said.
    const changedThere = differingFieldKeys(known, theirs, options).filter(key => theirs[key] != null || said[key] != null)
    const differsHere = new Set(differingFieldKeys(mine, theirs, options))
    const changedHere = new Set(differingFieldKeys(known, mine))
    if (changedThere.some(key => differsHere.has(key) && changedHere.has(key))) return "busy" as const
    autosaveManager.hydrateSection(caseId, "intraop", { ...confirmed, ...theirs }, saved.syncRevision ?? saved.updatedAt ?? null)
    for (const key of changedThere) {
      if (differsHere.has(key)) form.setValue(key, theirs[key] === undefined ? emptied(mine[key]) : theirs[key], { shouldDirty: false })
    }
    return "done" as const
  })
}
