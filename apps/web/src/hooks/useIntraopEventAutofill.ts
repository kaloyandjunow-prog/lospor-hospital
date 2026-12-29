"use client"

import { useCallback, useEffect, useRef } from "react"
import { serverNow } from "@/lib/intraop-clock"
import { toast } from "sonner"
import { useTranslations } from "next-intl"

import {
  activeTimetableColumnForTimestamp,
  autoFillPauseAtMs,
  latestVitalColumn,
  planAutoFillVitalEvents,
} from "@lospor/core/intraop-vitals"
import type { LogEvent } from "@lospor/core/intraop-types"
import { useWebAutoFillPreferences } from "@/lib/intraop-autofill-vitals"
import { autoFillVitalEventId } from "@/lib/intraop-autofill-id"

type Args = {
  log: LogEvent[]
  chartStartMs: number | null
  endedAt: string | null | undefined
  /** Writes ready-made events through the timeline rules. */
  addEvents: (events: LogEvent[]) => boolean
  /** Another screen holds the case (9.12.1): only that screen fills. */
  disabled?: boolean
}

/**
 * Vitals autofill on the web, as saved events (1.4.9), with the Core rules the
 * PWA uses: never the future, never past the case end, at most 30 minutes
 * back, marked auto-filled, and paused 60 minutes after something was last entered
 * until the clinician says the case is still running. The preferences are the
 * account's (synced through /api/user by the settings menu).
 */
export function useIntraopEventAutofill({ log, chartStartMs, endedAt, addEvents, disabled = false }: Args) {
  const t = useTranslations("intraop.timelineRules")
  const preferences = useWebAutoFillPreferences()
  const logRef = useRef(log)
  const addRef = useRef(addEvents)
  useEffect(() => {
    logRef.current = log
    addRef.current = addEvents
  }, [log, addEvents])
  const acknowledgedAtRef = useRef<number | null>(null)
  const pausePromptRef = useRef(false)
  /** The pause whose question was closed: not asked about again; the next entry makes a later one. */
  const declinedPauseRef = useRef<number | null>(null)
  const backfillOfferedRef = useRef(false)
  // The prompts belong to this screen (10.9.0): "Is the case still running?" has no end of its own, and left in the toaster it
  // stayed over every other page, the dashboard included. Leaving the screen takes them away.
  const pausedToastRef = useRef<string | number | null>(null)
  const backfillToastRef = useRef<string | number | null>(null)
  useEffect(() => () => {
    if (pausedToastRef.current != null) toast.dismiss(pausedToastRef.current)
    if (backfillToastRef.current != null) toast.dismiss(backfillToastRef.current)
    pausePromptRef.current = false
  }, [])

  const plan = useCallback((fromCol: number, toCol: number) => {
    if (chartStartMs === null) return []
    const chartStart = new Date(chartStartMs)
    const now = serverNow()
    return planAutoFillVitalEvents({
      log: logRef.current,
      chartStart,
      fromCol,
      toCol,
      preferences,
      now,
      endedAt: endedAt ?? null,
      pauseAt: autoFillPauseAtMs({ log: logRef.current, chartStart, now, acknowledgedAt: acknowledgedAtRef.current }),
    })
  }, [chartStartMs, endedAt, preferences])
  const planRef = useRef(plan)
  useEffect(() => { planRef.current = plan }, [plan])

  const writeRef = useRef((planned: ReturnType<typeof planAutoFillVitalEvents>) => {
    if (planned.length === 0) return
    // One id per row: a second run for the same row (a stale log after coming back to the app) is another version
    // of this entry, not a second entry.
    addRef.current(planned.map(item => ({ ...item.event, id: autoFillVitalEventId(item.ts), ts: item.ts }) as LogEvent))
  })

  // Live: fill each new row as the clock reaches it, until paused.
  useEffect(() => {
    if (disabled || !preferences.enabled || chartStartMs === null || endedAt) return
    let previous: number | null = activeTimetableColumnForTimestamp(new Date(chartStartMs), serverNow().getTime())
    const timer = setInterval(() => {
      const chartStart = new Date(chartStartMs)
      const column = activeTimetableColumnForTimestamp(chartStart, serverNow().getTime())
      if (column === null || previous === null || column <= previous) { previous = column; return }
      const pauseAt = autoFillPauseAtMs({ log: logRef.current, chartStart, now: serverNow().getTime(), acknowledgedAt: acknowledgedAtRef.current })
      if (serverNow().getTime() >= pauseAt) {
        if (!pausePromptRef.current && declinedPauseRef.current !== pauseAt) {
          pausePromptRef.current = true
          pausedToastRef.current = toast(t("autofillPausedTitle"), {
            description: t("autofillPausedMessage"),
            duration: Infinity,
            action: {
              label: t("autofillStillRunning"),
              onClick: () => { acknowledgedAtRef.current = serverNow().getTime(); pausePromptRef.current = false },
            },
            onDismiss: () => { pausePromptRef.current = false; declinedPauseRef.current = pauseAt },
          })
        }
        return
      }
      writeRef.current(planRef.current(previous + 1, column))
      previous = column
    }, 10_000)
    return () => clearInterval(timer)
  }, [disabled, preferences.enabled, preferences.includeBloodPressure, chartStartMs, endedAt, t])

  // Reopen: offer the empty rows of the last 30 minutes, once.
  useEffect(() => {
    if (disabled || backfillOfferedRef.current || !preferences.enabled || !preferences.backfillOnReopen) return
    if (chartStartMs === null || endedAt || log.length === 0) return
    backfillOfferedRef.current = true
    const chartStart = new Date(chartStartMs)
    const lastDataCol = latestVitalColumn(log, chartStart)
    const currentCol = activeTimetableColumnForTimestamp(chartStart, serverNow().getTime())
    if (lastDataCol === null || currentCol === null || currentCol <= lastDataCol) return
    const planned = planRef.current(lastDataCol + 1, currentCol)
    if (planned.length === 0) return
    backfillToastRef.current = toast(t("autofillBackfillTitle"), {
      description: t("autofillBackfillMessage", { count: planned.length }),
      duration: 30_000,
      action: { label: t("autofillFill"), onClick: () => writeRef.current(planRef.current(lastDataCol + 1, currentCol)) },
    })
  }, [chartStartMs, disabled, endedAt, log, preferences.backfillOnReopen, preferences.enabled, t])
}
