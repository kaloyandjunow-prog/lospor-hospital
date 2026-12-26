"use client"

import { withFollowingCopies } from "@lospor/core/intraop-timetable-edit"
import { clinicalTimeZone } from "@lospor/core/clinical-zone"
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import { toast } from "sonner"
import { useTranslations } from "next-intl"

import { projectIntraopEvents } from "@lospor/core/intraop-engine"
import { intraopCascadeDeleteIds, newIntraopTimelineIssues } from "@lospor/core/intraop-commands"
import {
  applyIntraopEventOps,
  isEmptyIntraopEventOps,
  timetableEditToEventOps,
  type IntraopEventOps,
} from "@lospor/core/intraop-timetable-edit"
import { parseLogEvents, type LogEvent as CoreLogEvent } from "@lospor/core/intraop-types"
import { gridOriginMs, serverNow } from "@/lib/intraop-clock"
import { startInstantForWallClock } from "@lospor/core/intraop-time"
import { randomId } from "@/lib/random-id"
import type { LogEvent, TimetableData } from "@/types/timetable"

const COLUMN_MS = 5 * 60_000

type Args = {
  /** The saved event log: the only source of the chart. */
  eventLog: LogEvent[] | undefined
  /** The case start instant; column 0 is its five-minute row. */
  startedAt: string | null | undefined
  /**
   * The start as typed ("HH:MM") and the case's zone. Without a start instant
   * (a start time typed rather than stamped by Start Case, before the server
   * has resolved it) the instant is derived from these, as the server does.
   */
  startTime?: string | null
  timezone?: string | null
  /** The case end instant once ended: the chart is read there. */
  endedAt: string | null | undefined
  /** Writes the operations (outbox). Absent in read-only use. */
  onEventOps?: (ops: IntraopEventOps) => void | Promise<void>
  /** Another screen holds the case (9.12.1): every edit is refused. */
  readOnly?: boolean
  /** Shown when there is no start instant to position events against. */
  legacyTimetable: TimetableData
}

/**
 * The web intraoperative chart as a projection of the event log (1.4.9).
 *
 * The timetable component still edits a chart; `onTimetableChange` turns that
 * edit into event operations with Core (only the events that changed, stamped
 * by the row rule), checks them against the timeline rules and writes them.
 * The chart shown is always re-projected from the log, so an edit the log
 * cannot express simply does not stick, and the whole chart is never saved.
 */
/**
 * The instant the chart counts from. Without a saved start instant (a start
 * time typed rather than stamped, or a case saved before the time model) it
 * is the typed "HH:MM" in the case's zone on the most recent such day not
 * after the first entry (or now): the day the case happened, even when it is
 * reopened days later.
 */
export function timelineStartInstant({ startedAt, startTime, timezone, log, now = serverNow() }: {
  startedAt: string | null | undefined
  startTime?: string | null
  timezone?: string | null
  log: readonly { ts: string }[]
  now?: Date
}): string | null {
  if (startedAt && Number.isFinite(Date.parse(startedAt))) return startedAt
  if (!startTime || !/^\d{2}:\d{2}$/.test(startTime)) return null
  const zone = clinicalTimeZone(timezone)
  if (!zone) return null
  const first = log.reduce<number | null>((min, event) => {
    const ms = Date.parse(event.ts)
    return Number.isFinite(ms) && (min === null || ms < min) ? ms : min
  }, null)
  return startInstantForWallClock(first === null ? now : new Date(first), startTime, zone)?.toISOString() ?? null
}

export function useIntraopEventTimeline({ eventLog, startedAt, startTime, timezone, endedAt, onEventOps, readOnly = false, legacyTimetable }: Args) {
  const t = useTranslations("intraop.timelineRules")
  const log = useMemo(() => parseLogEvents(eventLog ?? []), [eventLog])
  const effectiveStartedAt = useMemo(
    () => timelineStartInstant({ startedAt, startTime, timezone, log }),
    [log, startTime, startedAt, timezone],
  )
  const startMs = effectiveStartedAt ? Date.parse(effectiveStartedAt) : NaN
  const chartStartMs = Number.isFinite(startMs) ? gridOriginMs(startMs) : null

  // "Now", advanced when the five-minute row changes (running bars end there) and when a planned entry's time comes.
  const [nowMs, setNowMs] = useState(() => serverNow().getTime())
  useEffect(() => {
    if (endedAt) return
    const timer = setInterval(() => {
      setNowMs(previous => {
        const now = serverNow().getTime()
        const due = log.some(event => { const at = Date.parse(event.ts); return at > previous && at <= now })
        return due || Math.floor(now / COLUMN_MS) !== Math.floor(previous / COLUMN_MS) ? now : previous
      })
    }, 10_000)
    return () => clearInterval(timer)
  }, [endedAt, log])

  const timetable = useMemo<TimetableData>(() => {
    if (chartStartMs === null) return legacyTimetable
    // Read afresh with every change of the log: against the "now" of the last row, an entry made since would still count
    // as planned, and End case would not ask about a fluid that has just been started.
    const openThrough = Math.max(nowMs, serverNow().getTime())
    return projectIntraopEvents(log, { start: chartStartMs, openThrough, endedAt: endedAt ?? null }) as TimetableData
  }, [chartStartMs, endedAt, legacyTimetable, log, nowMs])

  // What the last render showed: an edit is compared with this.
  const logRef = useRef(log)
  const timetableRef = useRef(timetable)
  // The entries this screen deleted, so an undo that brings one back keeps
  // its own minute rather than its column's start (10.0.0).
  const retiredRef = useRef(new Map<string, CoreLogEvent>())
  useLayoutEffect(() => {
    logRef.current = log
    timetableRef.current = timetable
  }, [log, timetable])

  /** Validates operations against the Core timeline rules, then writes them. */
  const commit = useCallback((asked: IntraopEventOps): boolean => {
    if (isEmptyIntraopEventOps(asked)) return true
    if (readOnly) {
      toast.error(t("watching"))
      return false
    }
    // Readings copied from one that is removed or corrected follow it (10.18.0).
    const ops = withFollowingCopies(logRef.current, asked)
    const next = applyIntraopEventOps(logRef.current, ops)
    const [issue] = newIntraopTimelineIssues(logRef.current, next, { now: serverNow() })
    if (issue) {
      toast.error(t(`refused.${issue.code}`))
      return false
    }
    for (const id of ops.remove) {
      const gone = logRef.current.find(event => event.id === id)
      if (gone) retiredRef.current.set(id, gone)
    }
    void onEventOps?.(ops)
    return true
  }, [onEventOps, readOnly, t])

  const onTimetableChange = useCallback((after: TimetableData) => {
    if (chartStartMs === null) {
      toast.error(t("needsStart"))
      return false
    }
    return commit(timetableEditToEventOps({
      log: logRef.current,
      before: timetableRef.current as Parameters<typeof timetableEditToEventOps>[0]["before"],
      after: after as Parameters<typeof timetableEditToEventOps>[0]["after"],
      chartStart: chartStartMs,
      now: serverNow(),
      startedAt: effectiveStartedAt,
      newId: randomId,
      retired: retiredRef.current,
    }))
  }, [chartStartMs, commit, effectiveStartedAt, t])

  /** Deleting a start deletes its changes and its stop. */
  const removeEvent = useCallback((eventId: string) => {
    commit({ add: [], update: [], remove: intraopCascadeDeleteIds(logRef.current, eventId) })
  }, [commit])

  /** Adds ready-made events (autofill, End case stops). */
  const addEvents = useCallback((events: CoreLogEvent[]) => commit({ add: events, update: [], remove: [] }), [commit])

  return { timetable, log, chartStartMs, startedAt: effectiveStartedAt, nowMs, onTimetableChange, removeEvent, addEvents, commit }
}
