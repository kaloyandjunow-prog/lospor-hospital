import { serverNow } from "@/lib/intraop-clock"
import { useCallback, useEffect, useRef, useState } from "react"
import { toast } from "sonner"
import type { LogEvent } from "@/types/timetable"
import { autosaveManager, onEventRefused } from "@/lib/autosave-manager"
import { randomId } from "@/lib/random-id"
import { applyIntraopEventOps, type IntraopEventOps } from "@lospor/core/intraop-timetable-edit"
import { withChangedVitals } from "@lospor/core/intraop-vitals"
import { withArrestEndRespace } from "@lospor/core/intraop-suggestions"
import { whileEditIsHeld } from "@/lib/chart-live-pull"
import { resolveRemoteEdits } from "@/lib/remote-edit-conflict"
import { useLiveEventLogPull } from "./useLiveEventLogPull"

const EVENT_SAVE_RETRY_DELAYS_MS = [250, 750, 1_500] as const

async function settleEventSave(caseId: string): Promise<void> {
  for (const delay of [0, ...EVENT_SAVE_RETRY_DELAYS_MS]) {
    if (delay > 0) await new Promise(resolve => setTimeout(resolve, delay))
    await autosaveManager.waitForCase(caseId)
    const state = autosaveManager.getState(caseId)
    if (state.pending === 0) return
    await autosaveManager.flushCase(caseId)
  }
  await autosaveManager.waitForCase(caseId)
  if (autosaveManager.getState(caseId).pending > 0) throw new Error("Event change remains queued")
}

/** The timeline rules with a message of their own (intraop.timelineRules.refused). */
const TIMELINE_RULE_CODES = new Set([
  "STOP_BEFORE_START", "NOT_RUNNING", "STOP_BEFORE_LATER_CHANGE", "ALREADY_RUNNING",
  "FUTURE_VITAL", "BEFORE_CASE_START", "AFTER_CASE_END",
  // A later change to the entry was made on another screen (9.13.0).
  "SUPERSEDED",
])

/**
 * The intraoperative event journal. Every chart change is one set of Core
 * operations (applyEventOps), staged through the outbox so an entry made in
 * theatre survives losing the network. The older per-entry handlers were
 * removed in 9.13.0: nothing called them, and they read the log as last
 * rendered, so an edit right after an add could be sent as a second add.
 */
export function useCaseEventLog(caseIdRef: { current: string | null }, t: (key: string) => string, locale = "en") {
  const [eventLog, setEventLog] = useState<LogEvent[]>([])
  // The log as last written, for the edit that follows before a re-render.
  const logRef = useRef<LogEvent[]>([])
  // Refusals by a timeline rule, shown in a dialog one after another until each is closed: a second one never hides the first.
  const [refusals, setRefusals] = useState<string[]>([])
  const dismissRefusal = useCallback(() => setRefusals(queue => queue.slice(1)), [])
  useEffect(() => { logRef.current = eventLog }, [eventLog])
  // With editing cues on, a colleague's entries come in while the chart is open (10.15.0).
  useLiveEventLogPull(caseIdRef, logRef, setEventLog)

  // A refused entry is said so and taken off the chart; an edit or removal the
  // server refused is undone by reading the saved log back (9.12.1).
  useEffect(() => onEventRefused(({ caseId, eventId, code }) => {
    if (caseId !== caseIdRef.current) return
    // A timeline rule is said in a dialog that waits for the clinician (10.9.0); anything else stays a toast.
    // A later change made on another screen is not a mistake to correct: a toast says it.
    if (code === "SUPERSEDED") toast.error(t(`intraop.timelineRules.refused.${code}`))
    else if (code && TIMELINE_RULE_CODES.has(code)) setRefusals(queue => [...queue, t(`intraop.timelineRules.refused.${code}`)])
    else toast.error(t("case.timelineEditRefused"))
    fetch(`/api/cases/${caseId}`)
      .then(response => response.ok ? response.json() : null)
      .then(record => {
        const log = record?.intraop?.keyEvents?.log
        if (Array.isArray(log)) setEventLog(log as LogEvent[])
        else setEventLog(prev => prev.filter(event => event.id !== eventId))
      })
      .catch(() => setEventLog(prev => prev.filter(event => event.id !== eventId)))
  }), [caseIdRef, t])

  /**
   * Applies one timeline edit (1.4.9): the adds, updates and removals the
   * Core edit translation produced, in one state change, each staged in the
   * outbox. The chart is the projection of this log; nothing else is saved.
   */
  async function applyEventOps(requested: IntraopEventOps) {
    const caseId = caseIdRef.current
    if (!caseId) return
    // ROSC or Death logged from anywhere spreads the doses tapped during that arrest (10.2.0).
    const ops = withArrestEndRespace(logRef.current as Parameters<typeof withArrestEndRespace>[0], requested)
    // An edited reading is sent with what this edit changed, so a correction made meanwhile on another screen stays.
    const shown = new Map(logRef.current.map(event => [event.id ?? "", event]))
    logRef.current = applyIntraopEventOps(logRef.current as Parameters<typeof applyIntraopEventOps>[0], ops) as LogEvent[]
    setEventLog(prev => applyIntraopEventOps(prev as Parameters<typeof applyIntraopEventOps>[0], ops) as LogEvent[])
    // Where a colleague changed something meanwhile, only what this edit changed is written; the same number is asked about.
    const settled = await whileEditIsHeld(async () => {
      const kept = await resolveRemoteEdits({ caseId, opened: shown, updates: ops.update as LogEvent[], language: locale === "bg" ? "bg" : "en" })
      if (kept.some((event, index) => event !== ops.update[index])) {
        const byId = new Map(kept.map(event => [event.id, event]))
        logRef.current = logRef.current.map(event => byId.get(event.id) ?? event)
        setEventLog(prev => prev.map(event => byId.get(event.id) ?? event))
      }
      return kept
    })
    const updates = settled.map(event => withChangedVitals(shown.get(event.id ?? ""), event) as unknown as Record<string, unknown> & { id: string })
    const base = () => autosaveManager.getRevision(caseId, "intraop")
    try {
      const operationCount = ops.add.length + ops.update.length + ops.remove.length
      if (operationCount > 1) {
        await autosaveManager.stageEventMutation({
          operationId: `web-batch-${randomId()}`,
          caseId,
          kind: "event.batch",
          eventId: `web-batch-${randomId()}`,
          ops: {
            add: ops.add as unknown as Record<string, unknown>[],
            update: updates,
            remove: [...ops.remove],
          },
          baseRevision: base(),
          queuedAt: serverNow().toISOString(),
        })
        await settleEventSave(caseId)
        return
      }
      for (const eventId of ops.remove) {
        await autosaveManager.stageEventMutation({
          operationId: `web-delete-${randomId()}`, caseId, kind: "event.delete", eventId,
          baseRevision: base(), queuedAt: serverNow().toISOString(),
        })
      }
      for (const event of updates) {
        await autosaveManager.stageEventMutation({
          operationId: `web-upsert-${randomId()}`, caseId, kind: "event.upsert", eventId: event.id,
          event, baseRevision: base(), queuedAt: serverNow().toISOString(),
        })
      }
      for (const event of ops.add) {
        await autosaveManager.appendEvent(caseId, event as Record<string, unknown> & { id: string })
      }
      // stageEventMutation/appendEvent normally flush immediately. A transient
      // socket reset can leave the durable entry queued, though; retry this
      // concrete user action before reporting failure rather than relying on
      // the 15-second background heartbeat to make the chart appear saved.
      await settleEventSave(caseId)
    } catch {
      // A fixed code only: runtime logs never carry case data (9.12.1).
      console.error("[intraop event] EVENT_JOURNAL_FAILED")
      toast.error(t("case.timelineEditFailed"))
    }
  }

  return { eventLog, setEventLog, applyEventOps, refusal: refusals[0] ?? null, dismissRefusal }
}
