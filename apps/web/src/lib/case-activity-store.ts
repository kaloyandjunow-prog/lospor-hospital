"use client"

import { useEffect, useMemo, useSyncExternalStore } from "react"
import { CASE_PRESENCE_HEARTBEAT_MS, type CasePresence } from "@lospor/core/case-presence"
import {
  CASE_ACTIVITY_GLOW_MS,
  CASE_ACTIVITY_POLL_MS,
  caseActivityFresh,
  type CaseActivity,
  type CaseActivityAnswer,
  type CaseActivitySection,
  caseActivityChanged,
} from "@lospor/core/case-activity"
import { getDeviceId } from "@/hooks/useCaseLock"

/**
 * One case's presence and editing cues (10.8.0 / 10.15.0), shared by everything on the page that shows them:
 * one heartbeat, one poll. The heartbeat says this screen has the case open and, while the hospital has
 * editing cues on, where in the case it is; while they are on the case is also asked every few seconds who
 * entered and changed what, and another person's change glows for {@link CASE_ACTIVITY_GLOW_MS}.
 */

export type CaseActivitySnapshot = {
  caseId: string | null
  presence: CasePresence | null
  activity: CaseActivity | null
  glow: { entries: Record<string, string>; sections: Record<string, string>; fields: Record<string, string> }
}

const EMPTY: CaseActivitySnapshot = { caseId: null, presence: null, activity: null, glow: { entries: {}, sections: {}, fields: {} } }

type Store = {
  snapshot: CaseActivitySnapshot
  listeners: Set<() => void>
  users: number
  /** Set while the last screen has gone and the store waits a moment to see whether another takes its place. */
  stopTimer: ReturnType<typeof setTimeout> | null
  section: CaseActivitySection | null
  stop: () => void
  report: () => void
}

const stores = new Map<string, Store>()
/** How long a store with no screen left waits before it leaves the case. */
export const STORE_GRACE_MS = 400
/** Changes this long before the cues started are read again on their first answer (clocks differ; a read is harmless). */
const MISSED_AT_OPEN_MS = 30_000
/** The case the page is showing, for components that are not handed its id (the chart's lanes, its menu). */
let current: string | null = null
const currentListeners = new Set<() => void>()
/** Told the case id as soon as another person's new or changed chart entry is seen. */
const freshEntryListeners = new Set<(caseId: string) => void>()
/** Told the case id and part ("preop", "postop") as soon as another person's changed field there is seen. */
const freshFieldListeners = new Set<(caseId: string, part: "preop" | "postop") => void>()

function emit(store: Store, next: Partial<CaseActivitySnapshot>) {
  store.snapshot = { ...store.snapshot, ...next }
  for (const listener of store.listeners) listener()
  for (const listener of currentListeners) listener()
}

function start(caseId: string): Store {
  const store: Store = { snapshot: { ...EMPTY, caseId }, listeners: new Set(), users: 0, stopTimer: null, section: null, stop: () => {}, report: () => {} }
  const deviceId = getDeviceId()
  const url = `/api/cases/${caseId}/presence`
  const controller = new AbortController()
  const startedAt = Date.now()
  let stopped = false
  let poller: ReturnType<typeof setInterval> | null = null
  const glowTimers = new Set<ReturnType<typeof setTimeout>>()

  const send = (method: "POST" | "DELETE", signal?: AbortSignal) => fetch(url, {
    method,
    signal,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(method === "POST" ? { deviceId, section: store.section } : { deviceId }),
    keepalive: method === "DELETE",
  })

  // One read at a time: two overlapping answers would both be compared with the same earlier snapshot, so every fresh
  // change would be announced twice and an older answer could overwrite a newer one.
  let reading = false
  const poll = async () => {
    if (reading || stopped) return
    reading = true
    try { await pollOnce() } finally { reading = false }
  }
  const pollOnce = async () => {
    if (stopped) return
    const previous = store.snapshot.activity
    const since = previous?.revision ? `?rev=${encodeURIComponent(previous.revision)}` : previous?.latestAt ? `?since=${encodeURIComponent(previous.latestAt)}` : ""
    try {
      const response = await fetch(`/api/cases/${caseId}/activity${since}`, { signal: controller.signal, cache: "no-store" })
      if (!response.ok || stopped) return
      const answer = await response.json() as CaseActivityAnswer
      if (!answer.enabled) { setPolling(false); emit(store, { activity: null }); return }
      if ("unchanged" in answer) return
      const fresh = caseActivityFresh(previous, answer)
      emit(store, {
        activity: answer,
        glow: {
          entries: { ...store.snapshot.glow.entries, ...fresh.entries },
          sections: { ...store.snapshot.glow.sections, ...fresh.sections },
          fields: { ...store.snapshot.glow.fields, ...fresh.fields },
        },
      })
      // The first answer glows nothing (what was there on opening is not news), but this screen may have read the
      // case a moment before another person's change: the chart and the forms read again for those.
      const heard = previous ? fresh : caseActivityFresh({ ...answer, latestAt: new Date(startedAt - MISSED_AT_OPEN_MS).toISOString() }, answer)
      // The reader's own changes from another device do not glow, but they are read all the same (10.18.0).
      const changed = caseActivityChanged(previous, answer)
      if (changed.entries || Object.keys(heard.entries).length > 0) for (const listener of freshEntryListeners) listener(caseId)
      const parts = new Set([...changed.parts, ...Object.keys(heard.fields).map(key => key.slice(0, key.indexOf(".")))])
      for (const part of ["preop", "postop"] as const) if (parts.has(part)) for (const listener of freshFieldListeners) listener(caseId, part)
      if (Object.keys(fresh.entries).length + Object.keys(fresh.sections).length + Object.keys(fresh.fields).length === 0) return
      const timer = setTimeout(() => {
        glowTimers.delete(timer)
        const left = { entries: { ...store.snapshot.glow.entries }, sections: { ...store.snapshot.glow.sections }, fields: { ...store.snapshot.glow.fields } }
        for (const [key, by] of Object.entries(fresh.entries)) if (left.entries[key] === by) delete left.entries[key]
        for (const [key, by] of Object.entries(fresh.sections)) if (left.sections[key] === by) delete left.sections[key]
        for (const [key, by] of Object.entries(fresh.fields)) if (left.fields[key] === by) delete left.fields[key]
        emit(store, { glow: left })
      }, CASE_ACTIVITY_GLOW_MS)
      glowTimers.add(timer)
    } catch { /* offline: the last answer stays */ }
  }

  function setPolling(on: boolean) {
    if (on && !poller && !stopped) {
      void poll()
      poller = setInterval(() => { void poll() }, CASE_ACTIVITY_POLL_MS)
    } else if (!on && poller) {
      clearInterval(poller)
      poller = null
    }
  }

  // A hidden tab (another tab, the window minimised, the computer asleep) is not here for the others: it leaves at
  // once and comes back when shown. Hidden, a browser slows its timers, so the heartbeat alone would leave this
  // screen listed, or blinking in and out, for as long as it stays hidden.
  let away = typeof document !== "undefined" && document.visibilityState === "hidden"
  const leave = () => { void send("DELETE").catch(() => {}) }

  const report = async () => {
    // Never report after leaving: a report that lands after the DELETE would keep this screen listed until the TTL.
    if (stopped || away) return
    try {
      const response = await send("POST", controller.signal)
      if (!response.ok || stopped) return
      // Hidden while this report was on its way: it may have landed after the DELETE, so leave again.
      if (away) { leave(); return }
      const presence = await response.json() as CasePresence
      if (stopped) return
      emit(store, { presence })
      setPolling(presence.activity === true)
    } catch { /* offline: the last answer stays until the next report */ }
  }
  store.report = () => { void report() }
  let heartbeat: ReturnType<typeof setInterval> | null = null
  const beat = () => {
    if (heartbeat || stopped || away) return
    void report()
    heartbeat = setInterval(() => { void report() }, CASE_PRESENCE_HEARTBEAT_MS)
  }
  const rest = () => {
    if (heartbeat) clearInterval(heartbeat)
    heartbeat = null
    setPolling(false)
  }
  beat()
  const onVisibility = () => {
    const hidden = document.visibilityState === "hidden"
    if (hidden === away || stopped) return
    away = hidden
    if (away) { rest(); leave() } else beat()
  }
  // Closing the tab or leaving the page does not unmount: leave then too, or the others hear of it a minute late.
  window.addEventListener("pagehide", leave)
  document.addEventListener("visibilitychange", onVisibility)

  store.stop = () => {
    stopped = true
    controller.abort()
    rest()
    for (const timer of glowTimers) clearTimeout(timer)
    window.removeEventListener("pagehide", leave)
    document.removeEventListener("visibilitychange", onVisibility)
    leave()
  }
  return store
}

function acquire(caseId: string): Store {
  let store = stores.get(caseId)
  if (!store) {
    store = start(caseId)
    stores.set(caseId, store)
  }
  if (store.stopTimer) { clearTimeout(store.stopTimer); store.stopTimer = null }
  store.users += 1
  current = caseId
  for (const listener of currentListeners) listener()
  return store
}

function release(caseId: string, store: Store) {
  store.users -= 1
  if (store.users > 0) return
  // A screen that is closed and opened again at once (a remount, the next step of the same case) takes the store
  // over: otherwise the new one's first report could reach the server before the old one's "left", and the person
  // would be missing from the case, and without a section, until the next heartbeat.
  store.stopTimer = setTimeout(() => {
    store.stopTimer = null
    store.stop()
    if (stores.get(caseId) === store) stores.delete(caseId)
  }, STORE_GRACE_MS)
  if (current === caseId) {
    current = null
    for (const listener of currentListeners) listener()
  }
}

function subscribeTo(id: string | null) {
  return (listener: () => void) => {
    if (!id) return () => {}
    // Listen once the store exists, however long that takes: one that is not there yet is looked for again, so a
    // screen that subscribed early never goes deaf.
    let detach: (() => void) | null = null
    const attach = () => {
      const store = stores.get(id)
      if (!store) return false
      store.listeners.add(listener)
      detach = () => { store.listeners.delete(listener) }
      listener()
      return true
    }
    const search = attach() ? null : setInterval(() => { if (attach() && search) clearInterval(search) }, 50)
    return () => {
      if (search) clearInterval(search)
      detach?.()
    }
  }
}

/** Presence and editing cues for a case; a null case or `enabled` false reads and reports nothing. */
export function useCaseActivityStore(caseId: string | null | undefined, enabled = true): CaseActivitySnapshot {
  const id = caseId && enabled ? caseId : null
  useEffect(() => {
    if (!id) return
    const store = acquire(id)
    return () => release(id, store)
  }, [id])
  const subscribe = useMemo(() => subscribeTo(id), [id])
  return useSyncExternalStore(subscribe, () => (id ? stores.get(id)?.snapshot ?? EMPTY : EMPTY), () => EMPTY)
}

/** The case the page has open, for the chart's lanes and menu. Reads only; the page's own reader reports. */
export function useCurrentCaseActivityStore(): CaseActivitySnapshot {
  return useSyncExternalStore(
    listener => { currentListeners.add(listener); return () => { currentListeners.delete(listener) } },
    () => (current ? stores.get(current)?.snapshot ?? EMPTY : EMPTY),
    () => EMPTY,
  )
}

/** The name of another person who last changed (or entered) a chart entry; null when it is not known, or it was the reader. */
export function caseEntryChanger(caseId: string, eventId: string): string | null {
  const activity = stores.get(caseId)?.snapshot.activity
  const author = activity?.entries[eventId]
  const userId = author?.changedBy ?? author?.addedBy
  return activity && userId && userId !== activity.you ? activity.names[userId] ?? null : null
}

/** Says where in the case this page is; reported at once so the others see the move. */
export function reportCaseSection(caseId: string, section: CaseActivitySection | null) {
  const store = stores.get(caseId)
  if (!store || store.section === section) return
  store.section = section
  store.report()
}

/** Hears of a changed preop or postop field the moment the editing cues see it; returns the unsubscribe. */
export function onCaseActivityFreshFields(listener: (caseId: string, part: "preop" | "postop") => void): () => void {
  freshFieldListeners.add(listener)
  return () => { freshFieldListeners.delete(listener) }
}

/** Hears of a new, changed or deleted chart entry, whoever made it, the moment the editing cues see it; returns the unsubscribe. */
export function onCaseActivityFreshEntries(listener: (caseId: string) => void): () => void {
  freshEntryListeners.add(listener)
  return () => { freshEntryListeners.delete(listener) }
}
