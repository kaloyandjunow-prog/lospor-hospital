"use client"

import { useEffect, useRef, useState, type RefObject } from "react"
import { INTRAOP_REMOTE_LOG_EVENT } from "@/lib/chart-live-pull"

export function useTimetableHistory<T>(dataRef: RefObject<T>, rawOnChangeRef: RefObject<(data: T) => void>) {
  const pastRef = useRef<T[]>([])
  const futureRef = useRef<T[]>([])
  // lastAt (10.8.0): when the chart last changed through here, so Undo takes the newer of this and the menu's history.
  const [depth, setDepth] = useState({ past: 0, future: 0, lastAt: 0 })
  const sync = (changed = false) => setDepth(current => ({ past: pastRef.current.length, future: futureRef.current.length, lastAt: changed ? Date.now() : current.lastAt }))
  const onChangeRef = useRef((next: T) => {
    if (dataRef.current) pastRef.current = [...pastRef.current.slice(-99), dataRef.current]
    futureRef.current = []
    sync(true)
    rawOnChangeRef.current(next)
  })
  // These steps are pictures of the whole chart: after a colleague's entries came in (10.15.0), going back to
  // one would take their entries out again. Only steps from then on can be undone.
  useEffect(() => {
    const forget = () => { pastRef.current = []; futureRef.current = []; setDepth(current => ({ ...current, past: 0, future: 0 })) }
    window.addEventListener(INTRAOP_REMOTE_LOG_EVENT, forget)
    return () => window.removeEventListener(INTRAOP_REMOTE_LOG_EVENT, forget)
  }, [])
  const undoRef = useRef(() => {
    const previous = pastRef.current.pop()
    if (previous) { futureRef.current.push(dataRef.current); rawOnChangeRef.current(previous) }
    sync()
  })
  const redoRef = useRef(() => {
    const next = futureRef.current.pop()
    if (next) { pastRef.current.push(dataRef.current); rawOnChangeRef.current(next) }
    sync()
  })
  return { onChangeRef, undoRef, redoRef, depth }
}
