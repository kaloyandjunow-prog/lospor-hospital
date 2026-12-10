"use client"

import { useEffect, useRef, useState } from "react"

/**
 * End case asked for from the time section (10.12.4): `at` is an end that has passed, null for now; a new `nonce` asks
 * again. It opens the chart's own End case window, so what still runs is stopped or continued at that end before the
 * case ends.
 */
export type EndCaseRequest = { at: string | null; nonce: number }

/**
 * The chart's End case window: open or not, and the end it was opened at (null: now). A request from the time section
 * runs the readiness check first, as the chart's End now does, then opens the window; it is asked once per nonce, with
 * the request and callbacks read at that moment. Leaving the chart while the window is open ends the request, so it does
 * not open again on the next visit.
 */
export function useEndCaseWindow(
  request: EndCaseRequest | null,
  before: ((endAt?: string | null) => boolean) | undefined,
  done: (() => void) | undefined,
) {
  const [open, setOpen] = useState(false)
  const [at, setAt] = useState<string | null>(null)
  const ask = useRef({ request, before, done })
  useEffect(() => { ask.current = { request, before, done } })
  const nonce = request?.nonce
  useEffect(() => {
    const { request: current, before: check, done: finish } = ask.current
    if (nonce == null || !current) return
    if (check?.(current.at) === false) { finish?.(); return }
    setAt(current.at)
    setOpen(true)
  }, [nonce])
  useEffect(() => () => { ask.current.done?.() }, [])
  return {
    open,
    at,
    show: () => setOpen(true),
    close: () => { setOpen(false); setAt(null); ask.current.done?.() },
  }
}

/** The column the stops of a chosen end fall in: from the grid's origin, as now's column is, never past the last; now's without one. */
export function endCaseColumn(at: string | null, gridStartMs: number | null | undefined, intervalMin: number, colCount: number, nowCol: number | null | undefined): number {
  const endMs = at ? Date.parse(at) : NaN
  return Number.isFinite(endMs) && gridStartMs != null
    ? Math.min(Math.max(0, Math.floor((endMs - gridStartMs) / (intervalMin * 60_000))), colCount - 1)
    : nowCol ?? 0
}
