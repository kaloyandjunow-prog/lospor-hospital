import { fluidProductKey, type FluidProductTotal } from "@lospor/core/intraop-totals"
import type { TimetableData } from "@/types/timetable"

/**
 * The chart with one fluid's total entered by hand, for everything of it given up to `at`; null goes back to the calculated
 * amount. Each fluid has one such total: a new one replaces it.
 */
export function withFluidTotal(data: TimetableData, row: FluidProductTotal, volumeMl: number | null, at: string): TimetableData {
  const others = (data.fluidTotals ?? []).filter(total => fluidProductKey(total) !== row.key)
  if (volumeMl == null || !Number.isFinite(volumeMl) || volumeMl < 0) return { ...data, fluidTotals: others }
  return {
    ...data,
    fluidTotals: [...others, {
      ts: at, name: row.name, volumeMl: Math.round(volumeMl),
      ...(row.category ? { category: row.category } : {}),
      ...(row.concentration ? { concentration: row.concentration } : {}),
      ...(row.color ? { color: row.color } : {}),
    }],
  }
}
