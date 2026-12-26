import { useWatch, type Control } from "react-hook-form"
import type { IntraopFormFields } from "./intraopSchema"

const MONITORS = ["nbpMonitor", "invasiveBP", "ecg", "spO2Monitor", "etco2Monitor", "tempMonitor"] as const

/** Which monitors are ticked, as the chart shows their rows. */
export function useWatchedMonitoring(control: Control<IntraopFormFields>): Record<(typeof MONITORS)[number], boolean> {
  const [nbpMonitor, invasiveBP, ecg, spO2Monitor, etco2Monitor, tempMonitor] = useWatch({ control, name: MONITORS })
  return { nbpMonitor: !!nbpMonitor, invasiveBP: !!invasiveBP, ecg: !!ecg, spO2Monitor: !!spO2Monitor, etco2Monitor: !!etco2Monitor, tempMonitor: !!tempMonitor }
}
