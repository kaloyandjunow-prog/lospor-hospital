import { useEffect, useState } from "react"
import type { TimetableData } from "@/components/IntraopTimetable"
import { calculateDeliveredFluidTotals, fluidProductTotals, type FluidProductTotal } from "@lospor/core/intraop-totals"
import { tciPatientFrom } from "@/lib/intraop-drug-totals"
import { serverNow } from "@/lib/intraop-clock"
import { withFluidTotal } from "@/lib/fluid-total-edit"

export type LiveFluidTotals = Partial<Record<"crystalloidsMl" | "colloidsMl" | "bloodMl" | "infusionsMl", number | null>> & {
  /** Each fluid given, with its calculated total and the one entered by hand. */
  rows?: FluidProductTotal[]
}

/** Records a total entered by hand: for everything given up to now, or to the end of a case that has ended. */
export function fluidTotalSetter(timetable: TimetableData, endedAt: string | null | undefined, onTimetableChange: (next: TimetableData) => void) {
  return (row: FluidProductTotal, volumeMl: number | null) => {
    const now = serverNow().toISOString()
    onTimetableChange(withFluidTotal(timetable, row, volumeMl, endedAt && Date.parse(endedAt) < Date.parse(now) ? endedAt : now))
  }
}

const TOTAL_KEYS = ["crystalloidsMl", "colloidsMl", "bloodMl", "infusionsMl"] as const
function sameTotals(a: LiveFluidTotals, b: LiveFluidTotals): boolean {
  return TOTAL_KEYS.every(key => (a[key] ?? null) === (b[key] ?? null)) && JSON.stringify(a.rows) === JSON.stringify(b.rows)
}

/**
 * Auto-calculated fluid totals from the one canonical delivered-volume path.
 * Running rate entries advance against the real clock; bag entries retain
 * their selected size until a full/partial actual amount is confirmed.
 */
export function useLiveFluidTotals(timetable: TimetableData, preop: Parameters<typeof tciPatientFrom>[0] | null | undefined): LiveFluidTotals | null {
  const [totals, setTotals] = useState<LiveFluidTotals | null>(null)
  useEffect(() => {
    function updateFluidTotals() {
      const asOf = serverNow()
      // Core's sums, the same as the PWA, the server and the printed record: mannitol and the like count too.
      const { crystalloids, colloids, blood, infusions } = calculateDeliveredFluidTotals(timetable.fluids ?? [], asOf, timetable.infusions ?? [], tciPatientFrom(preop ?? {}), timetable.fluidTotals)
      // These are derived display values. They must not enter the form state:
      // doing so makes the 30-second clock look like a clinician edit and
      // sends a full PATCH whose mapper intentionally ignores these columns.
      const next: LiveFluidTotals = {
        crystalloidsMl: crystalloids || null,
        colloidsMl: colloids || null,
        bloodMl: blood || null,
        infusionsMl: infusions || null,
        rows: fluidProductTotals(timetable, asOf),
      }
      // The same totals keep the same object. A fresh object each time re-rendered the whole intraop form every
      // time the effect ran, and the effect runs again whenever the form re-renders with new arrays (11.0).
      setTotals(previous => (previous && sameTotals(previous, next) ? previous : next))
    }

    updateFluidTotals()
    const hasRunningRate = (timetable.fluids ?? []).some(
      fluid => fluid.fluidEntryMode === "RATE" && !fluid.stopped,
    ) || (timetable.infusions ?? []).some(infusion => !infusion.stopped && (infusion.volumeRateMlPerHour != null || !!infusion.tciModel))
    if (!hasRunningRate) return
    const timer = window.setInterval(updateFluidTotals, 30_000)
    return () => window.clearInterval(timer)
  // The chart object itself is new with every render of its parent; only these three of it are read.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preop, timetable.fluids, timetable.fluidTotals, timetable.infusions])
  return totals
}
