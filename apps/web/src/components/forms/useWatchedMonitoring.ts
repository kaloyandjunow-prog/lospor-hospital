import { useWatch, type Control } from "react-hook-form"
import type { IntraopFormFields } from "./intraopSchema"

/** Every monitor a chart row can hang on (VITAL_ROW_DEFS): one left out here has no row, ticked or not. */
const MONITORS = ["nbpMonitor", "invasiveBP", "ecg", "spO2Monitor", "etco2Monitor", "tempMonitor", "bis", "tofMonitor", "cvpMonitor"] as const

/** Which monitors are ticked, as the chart shows their rows. */
export function useWatchedMonitoring(control: Control<IntraopFormFields>): Record<(typeof MONITORS)[number], boolean> {
  const ticked = useWatch({ control, name: MONITORS })
  return Object.fromEntries(MONITORS.map((monitor, index) => [monitor, !!ticked[index]])) as Record<(typeof MONITORS)[number], boolean>
}
