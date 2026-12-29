import type { VitalKey } from "@/types/timetable"
import { useCallback } from "react"
import { AIRWAY_REMOVED, withoutStaleMeans } from "@lospor/core/intraop-vitals"
import type { RefObject } from "react"
import type { TimetableData } from "@/components/IntraopTimetable"

// Takes refs (not data/onChange directly) because setVital/lastVitalBefore
// are wrapped in useCallback with empty deps in the original code — they
// need the *current* data on every call without becoming a new function on
// every render (this matters for vitals specifically because the clock-tick
// auto-extend effect and rapid-fire stepper input both call these often).
export function useVitalsHandlers(
  dataRef: RefObject<TimetableData>,
  rawOnChangeRef: RefObject<(d: TimetableData) => void>,
) {
  const setVital = useCallback((col: number, key: VitalKey, raw: string) => {
    const val  = raw === "" ? undefined : Number(raw)
    const next = [...dataRef.current.vitals]
    while (next.length <= col) next.push({})
    // A clinician's entry makes the column's reading theirs: it is no longer an auto-filled copy, so the
    // vitals questions and statistics (which skip auto-filled values) count it.
    // An EtCO2 copied into the column the airway came out in is not measured by that entry (10.19.2).
    const airwayOut = !!next[col].autoFilled && (dataRef.current.clinicalEvents ?? []).some(event => event.colIdx === col && AIRWAY_REMOVED.has(event.label ?? ""))
    // A corrected pressure does not keep the mean of the old one: it is worked out from the new two.
    next[col] = withoutStaleMeans(next[col], { ...next[col], ...(airwayOut ? { etco2: undefined } : {}), [key]: val, autoFilled: undefined })
    rawOnChangeRef.current({ ...dataRef.current, vitals: next })
  // dataRef and rawOnChangeRef are stable refs — no deps needed
  }, [dataRef, rawOnChangeRef])

  const lastVitalBefore = useCallback((col: number, key: VitalKey): number | undefined => {
    for (let c = col - 1; c >= 0; c--) {
      const v = dataRef.current.vitals[c]?.[key]
      if (v != null) return v
    }
    return undefined
  }, [dataRef])

  return { setVital, lastVitalBefore }
}
