"use client"

import { useEffect, type Dispatch, type MutableRefObject, type SetStateAction } from "react"
import type { LogEvent } from "@/types/timetable"
import { autosaveManager } from "@/lib/autosave-manager"
import { onCaseActivityFreshEntries } from "@/lib/case-activity-store"
import { INTRAOP_REMOTE_LOG_EVENT, chartLooksBusy } from "@/lib/chart-live-pull"

/** How often a waiting pull looks again (a local check; the case is read only once the screen is quiet). */
export const LIVE_PULL_RETRY_MS = 2_000

/**
 * The web chart takes in a colleague's entries while it is open (10.15.0). Only with editing cues on: the cues
 * are what notice another person's change, so the cloud and a hospital with them off are as before.
 *
 * Read-only and careful: it never touches the save queue or the section revision (an entry saved with an older
 * revision is re-sent with the newer one by the queue itself). It waits while this screen has anything of its own
 * still to save, and while the person is in the middle of something (chartLooksBusy); and it gives up the
 * result if an edit of theirs landed while the case was being read.
 */
export function useLiveEventLogPull(
  caseIdRef: { current: string | null },
  logRef: MutableRefObject<LogEvent[]>,
  setEventLog: Dispatch<SetStateAction<LogEvent[]>>,
) {
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null
    let stopped = false
    // One read at a time: an entry that arrives while one is under way is read once after it, not alongside it.
    let running = false
    let again = false

    const attempt = async (caseId: string) => {
      timer = null
      if (stopped || running || caseIdRef.current !== caseId) return
      running = true
      again = false
      const done = await pullOnce(caseId, logRef, setEventLog).catch(() => "busy" as const)
      running = false
      if (stopped) return
      if (done === "done" && !again) return
      timer = setTimeout(() => { void attempt(caseId) }, done === "done" ? 0 : LIVE_PULL_RETRY_MS)
    }

    const off = onCaseActivityFreshEntries(caseId => {
      if (caseId !== caseIdRef.current) return
      if (running) again = true
      else if (!timer) void attempt(caseId)
    })
    return () => {
      stopped = true
      off()
      if (timer) clearTimeout(timer)
    }
  }, [caseIdRef, logRef, setEventLog])
}

export async function pullOnce(
  caseId: string,
  logRef: MutableRefObject<LogEvent[]>,
  setEventLog: Dispatch<SetStateAction<LogEvent[]>>,
): Promise<"done" | "busy"> {
  if (chartLooksBusy()) return "busy"
  // Inside the case's write queue: no save of this screen is on its way while the case is read.
  return autosaveManager.runExclusive(caseId, async () => {
    if (await autosaveManager.refreshPending(caseId) > 0) return "busy" as const
    const before = logRef.current
    const response = await fetch(`/api/cases/${caseId}`, { cache: "no-store" })
    if (!response.ok) return "busy" as const
    const record = await response.json() as { intraop?: { keyEvents?: { log?: unknown } } }
    const log = record.intraop?.keyEvents?.log
    if (!Array.isArray(log)) return "done" as const
    // Something of theirs happened meanwhile: drop this read, the next try reads again.
    if (logRef.current !== before || chartLooksBusy()) return "busy" as const
    if (JSON.stringify(log) === JSON.stringify(before)) return "done" as const
    logRef.current = log as LogEvent[]
    setEventLog(log as LogEvent[])
    window.dispatchEvent(new CustomEvent(INTRAOP_REMOTE_LOG_EVENT, { detail: { caseId } }))
    return "done" as const
  })
}
