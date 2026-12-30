"use client"

import { useEffect, useState } from "react"
import { withUnfinishedInstructions } from "@lospor/core/preop-orders"
import { differingFieldKeys } from "@lospor/core/sync"
import type { CaseDetailPostop, CaseDetailPreop } from "@/types/case-detail"
import type { PreopData } from "@/components/forms/PreopForm"
import type { PostopData } from "@/components/forms/PostopForm"
import { autosaveManager } from "@/lib/autosave-manager"
import { onCaseActivityFreshFields } from "@/lib/case-activity-store"
import { formLooksBusy } from "@/lib/chart-live-pull"
import { onCaseVersion } from "@/lib/case-version-watch"
import { useLatestRef } from "@/hooks/useLatestRef"
import { dbPostopToForm, dbPreopToForm, sectionPayload } from "./case-record-mapping"
import { LIVE_PULL_RETRY_MS } from "./useLiveEventLogPull"

type Part = "preop" | "postop"
type Values = Record<string, unknown>
type Form = {
  getValues: () => Values
  setValue: (name: string, value: unknown, options?: { shouldDirty?: boolean }) => void
}
type CaseRecord = { clinicalMode?: PreopData["clinicalMode"]; preop?: CaseDetailPreop | null; postop?: CaseDetailPostop | null }

/**
 * An open preop or postop form takes in what a colleague changed in it (10.15.0): at once where
 * editing cues are on, and otherwise at the next look at the case's version (case-version-watch, every 10 s).
 *
 * It never writes and never decides between two versions of a field. It waits until everything typed on this
 * screen has been saved and the person is not in the middle of something (the cursor in a box, a tap or key in
 * the last 3 s, a popup open), then reads the case and fills in the fields that differ. The case is read again
 * if this screen saved meanwhile. The confirmed copy and revision move with it, so the next save sends only
 * what is typed after, and is not refused as stale.
 * With `onOpen` the form is also brought up to date as it opens (10.19.2): the page may have read the case long
 * before a colleague started this part. The answer is true once that first read is in; until then nothing may be
 * filled in by itself, as it could go over what the colleague entered. Offline it stays false until the server answers.
 * Only for the case it is given: a form with no case yet (a new case before its first save) has nothing to follow.
 */
export function useLiveSectionPull(part: Part, form: Form, caseId?: string | null, { onOpen = false }: { onOpen?: boolean } = {}): boolean {
  const formRef = useLatestRef(form)
  const [readCase, setReadCase] = useState<string | null>(null)
  useEffect(() => {
    if (!caseId) return
    let timer: ReturnType<typeof setTimeout> | null = null
    let stopped = false
    // One read at a time: a change that arrives while one is under way is read after it, not alongside it.
    let running = false
    let again = false
    const attempt = async (id: string, opening = false) => {
      timer = null
      if (stopped || running) return
      running = true
      again = false
      const done = await pullSectionOnce(id, part, formRef.current, { opening }).catch(() => "busy" as const)
      running = false
      if (stopped) return
      if (done === "done") setReadCase(id)
      if (done === "done" && !again) return
      timer = setTimeout(() => { void attempt(id) }, done === "done" ? 0 : LIVE_PULL_RETRY_MS)
    }
    const offCues = onCaseActivityFreshFields((changedCase, changedPart) => {
      if (changedCase !== caseId || changedPart !== part) return
      if (running) again = true
      else if (!timer) void attempt(changedCase)
    })
    const offVersion = onCaseVersion((changedCase, version) => {
      const revision = version[`${part}Revision`]
      if (changedCase !== caseId || revision == null || running || timer) return
      if (revision !== autosaveManager.getRevision(caseId, part)) void attempt(caseId)
    })
    if (onOpen) void attempt(caseId, true)
    return () => {
      stopped = true
      offCues()
      offVersion()
      if (timer) clearTimeout(timer)
    }
  }, [caseId, part, formRef, onOpen])
  return !caseId || readCase === caseId
}

/** What an emptied field holds in a form: the saved copy has none (the mappers turn "nothing" into undefined). */
const emptied = (held: unknown) => Array.isArray(held) ? [] : typeof held === "string" ? "" : undefined

const payloadOf = (part: Part, values: Values) => sectionPayload(part, values as PreopData & PostopData)
const unsaved = (caseId: string, part: Part, form: Form) => autosaveManager.hasUnsavedChanges(caseId, part, payloadOf(part, form.getValues()))

/** `opening`: the tap that opened the form is not someone at work in it; only something still to be saved holds the read back. */
export async function pullSectionOnce(caseId: string, part: Part, form: Form, { opening = false }: { opening?: boolean } = {}): Promise<"done" | "busy"> {
  const busy = () => (!opening && formLooksBusy()) || unsaved(caseId, part, form)
  if (busy()) return "busy"
  const mark = autosaveManager.changeMark(caseId, part)
  const response = await fetch(`/api/cases/${caseId}`, { cache: "no-store" })
  if (!response.ok) return "busy"
  const record = await response.json() as CaseRecord
  const saved = record[part]
  if (!saved) return "done"
  // Typed, saved or tapped while the case was read: this read may be older than the screen. Read again.
  if (busy() || autosaveManager.changeMark(caseId, part) !== mark) return "busy"
  const theirs = (part === "preop" ? dbPreopToForm(saved as CaseDetailPreop, record.clinicalMode) : dbPostopToForm(saved as CaseDetailPostop)) as Values
  const current = form.getValues()
  if ("preopMedicationInstructions" in theirs) theirs.preopMedicationInstructions = withUnfinishedInstructions(theirs.preopMedicationInstructions, current.preopMedicationInstructions)
  // A field the other person emptied comes back from the server as nothing: it empties here too, or this screen
  // would go on showing it, record it as saved, and could write it back.
  const keys = differingFieldKeys(current, theirs, { undefinedClears: true })
  const incoming = (key: string) => theirs[key] === undefined ? emptied(current[key]) : theirs[key]
  const merged = { ...current }
  for (const key of keys) merged[key] = incoming(key)
  autosaveManager.hydrateSection(caseId, part, payloadOf(part, merged), saved.syncRevision ?? saved.updatedAt ?? null)
  for (const key of keys) form.setValue(key, incoming(key), { shouldDirty: false })
  return "done"
}
