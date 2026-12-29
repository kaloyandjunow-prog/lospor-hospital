"use client"

import { useEffect, type Dispatch, type MutableRefObject, type SetStateAction } from "react"
import type { LogEvent } from "@/types/timetable"
import type { CaseDetailIntraop } from "@/types/case-detail"
import { dbIntraopToForm } from "./case-record-mapping"
import { autosaveManager, sectionValuesFromServer } from "@/lib/autosave-manager"
import { onCaseActivityFreshEntries } from "@/lib/case-activity-store"
import { INTRAOP_REMOTE_LOG_EVENT, chartLooksBusy, setPullPending } from "@/lib/chart-live-pull"
import { onCaseVersion } from "@/lib/case-version-watch"

/** How often a waiting pull looks again (a local check; the case is read only once the screen is quiet). */
export const LIVE_PULL_RETRY_MS = 2_000

/**
 * The web chart takes in a colleague's entries while it is open (10.15.0): at once where
 * editing cues are on, and otherwise at the next look at the case's version (case-version-watch, every 10 s).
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
      if (done === "done" && !again) { setPullPending(caseId, false); return }
      timer = setTimeout(() => { void attempt(caseId) }, done === "done" ? 0 : LIVE_PULL_RETRY_MS)
    }

    const offCues = onCaseActivityFreshEntries(caseId => {
      if (caseId !== caseIdRef.current) return
      setPullPending(caseId, true)
      if (running) again = true
      else if (!timer) void attempt(caseId)
    })
    let seen: string | null = null
    const offVersion = onCaseVersion((caseId, version) => {
      if (caseId !== caseIdRef.current) return
      const stamp = `${caseId}|${version.eventRevision}|${version.intraopRevision}`
      if (seen === stamp) return
      // The first look comes just after the case was read.
      const first = !seen?.startsWith(`${caseId}|`)
      seen = stamp
      if (first) return
      setPullPending(caseId, true)
      if (running) again = true
      else if (!timer) void attempt(caseId)
    })
    return () => {
      stopped = true
      offCues()
      offVersion()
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
    const record = await response.json() as { intraop?: CaseDetailIntraop & { keyEvents?: { log?: unknown } } }
    if (record.intraop) takeEnd(caseId, record.intraop)
    const log = record.intraop?.keyEvents?.log
    if (!Array.isArray(log)) return "done" as const
    // Something of theirs happened meanwhile: drop this read, the next try reads again.
    if (logRef.current !== before || chartLooksBusy()) return "busy" as const
    if (JSON.stringify(log) === JSON.stringify(before)) return "done" as const
    const news = changedElsewhere(before, log as LogEvent[])
    logRef.current = log as LogEvent[]
    setEventLog(log as LogEvent[])
    // Only what the server added to this screen's own entries: Undo still fits the chart.
    if (!news) return "done" as const
    window.dispatchEvent(new CustomEvent(INTRAOP_REMOTE_LOG_EVENT, { detail: { caseId } }))
    return "done" as const
  })
}

/** An entry added, removed or changed on another screen, beyond the stamps the server puts on every entry. */
function changedElsewhere(mine: LogEvent[], theirs: LogEvent[]): boolean {
  if (mine.length !== theirs.length) return true
  const known = new Map(mine.map(event => [event.id, event as unknown as Record<string, unknown>]))
  return theirs.some(event => {
    const own = known.get(event.id)
    return !own || Object.keys(own).some(key => JSON.stringify(own[key]) !== JSON.stringify((event as unknown as Record<string, unknown>)[key]))
  })
}

/**
 * The case was ended or resumed on another device (10.18.0): the open form takes that end, or it would go on
 * offering "End case" and charting. Nothing of this screen's own is waiting when this runs.
 */
function takeEnd(caseId: string, intraop: CaseDetailIntraop) {
  const known = autosaveManager.confirmedAt(caseId, "intraop", autosaveManager.getRevision(caseId, "intraop"))
  if (!known) return
  const { endTime, endedAt, endTimeNextDay } = dbIntraopToForm(intraop)
  const instant = (value: unknown) => typeof value === "string" && value ? Date.parse(value) : null
  if (instant(known.endedAt) === instant(endedAt)) return
  const values = { endTime: endTime ?? "", endedAt: endedAt ?? null, endTimeNextDay: endTimeNextDay ?? false }
  autosaveManager.confirmFields(caseId, "intraop", values)
  sectionValuesFromServer({ caseId, section: "intraop", values })
}
