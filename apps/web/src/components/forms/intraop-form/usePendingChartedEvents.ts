import { useCallback, useEffect, useRef, useState } from "react"
import type { IntraopEventOps } from "@lospor/core/intraop-timetable-edit"
import type { LogEvent } from "@lospor/core/intraop-types"

/** The events charted on this screen, by id. */
export function createOwnEvents() {
  const ids = new Set<string>()
  return { add: (id: string) => { ids.add(id) }, has: (id: string) => ids.has(id) }
}

export type SendEventOps = (ops: IntraopEventOps) => void | Promise<void>

/** Remembers what was charted on this screen: its picker opens at once, another screen's waits for the device entered there. */
export function useOwnEventOps(send: SendEventOps | undefined) {
  const [own] = useState(createOwnEvents)
  const record = useCallback((ops: IntraopEventOps) => {
    for (const event of ops.add ?? []) own.add(String(event.id))
    return send?.(ops)
  }, [own, send])
  return { onEventOps: send ? record : undefined, isOwnEvent: (event: LogEvent) => own.has(event.id) }
}

/** How long an event charted on another screen waits for the device entered there: two looks at the case. */
export const OTHER_SCREEN_WAIT_MS = 15_000

/**
 * Events charted on the timeline that the record has no entry for yet, handed
 * out one at a time, oldest first, each only once. Events already present when
 * the screen opens are never offered. Used for airway and vascular pickers that
 * open on a charted "Intubated", "IV line in" and the like.
 *
 * An event from another screen arrives before the tube or line entered with it, so it waits (10.19.2): the picker used
 * to open at once and ask again for what the phone had just recorded. Whether the record holds the entry is looked at
 * again right before anything opens.
 */
export function usePendingChartedEvents({ log, readOnly, matches, isLinked, isOwn, canOpen, onOpen }: {
  log: readonly LogEvent[]
  readOnly: boolean
  matches: (event: LogEvent) => boolean
  /** Whether the record already holds an entry for this event. */
  isLinked: (event: LogEvent) => boolean
  /** Whether the event was charted on this screen: its picker opens at once. */
  isOwn: (event: LogEvent) => boolean
  /** False while something else holds the screen; pending events wait. */
  canOpen: boolean
  onOpen: (event: LogEvent) => void
}) {
  const seen = useRef<Set<string> | null>(null)
  const pending = useRef<Map<string, { event: LogEvent; from: number }>>(new Map())
  const latest = useRef({ matches, isLinked, isOwn, onOpen })
  const [look, setLook] = useState(0)
  useEffect(() => { latest.current = { matches, isLinked, isOwn, onOpen } })
  useEffect(() => {
    if (readOnly) return
    const events = log.filter(event => event.type === "clinical_event" && latest.current.matches(event))
    if (seen.current == null) { seen.current = new Set(events.map(event => event.id)); return }
    const now = Date.now()
    for (const event of events) {
      if (seen.current.has(event.id)) continue
      seen.current.add(event.id)
      pending.current.set(event.id, { event, from: latest.current.isOwn(event) ? now : now + OTHER_SCREEN_WAIT_MS })
    }
    const present = new Map(events.map(event => [event.id, event]))
    for (const [id, item] of pending.current) {
      const current = present.get(id)
      // Removed meanwhile, or its device has come: nothing to ask.
      if (!current || latest.current.isLinked(current)) pending.current.delete(id)
      else item.event = current
    }
    if (!canOpen || pending.current.size === 0) return
    const waiting = [...pending.current.values()].sort((a, b) => Date.parse(a.event.ts) - Date.parse(b.event.ts))
    const fresh = waiting.find(item => item.from <= now)
    if (fresh) {
      pending.current.delete(fresh.event.id)
      latest.current.onOpen(fresh.event)
      return
    }
    const timer = setTimeout(() => setLook(count => count + 1), Math.min(...waiting.map(item => item.from)) - now)
    return () => clearTimeout(timer)
  }, [log, readOnly, canOpen, look])
}
