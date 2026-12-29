import {
  intraopVitalHardError,
  type IntraopVitalHardError,
  type IntraopVitalKey,
} from "@lospor/core/intraop-vitals"
import { cvpToCanonical } from "@lospor/core/monitoring-values"

export type WebVitalFeedback = {
  value: number | undefined
  error: IntraopVitalHardError | null
}

export type VitalFeedbackMessageKey =
  | "vitalErrorBis"
  | "vitalErrorTofRatio"
  | "vitalErrorSpo2"
  | "vitalErrorWhole400"
  | "vitalErrorNonnegative"
  | "vitalErrorNumber"

/** Pressures and the pulse: whole numbers up to Core's INTRAOP_PRESSURE_MAX and INTRAOP_HEART_RATE_MAX (both 400). */
const WHOLE_TO_400: ReadonlySet<IntraopVitalKey> = new Set(["systolic", "diastolic", "nibpMap", "ibpSystolic", "ibpDiastolic", "ibpMap", "heartRate"])

export function evaluateVitalInput(
  key: IntraopVitalKey,
  raw: string,
  cvpUnit: "cmH2O" | "mmHg" = "mmHg",
): WebVitalFeedback {
  const normalized = raw.trim().replace(",", ".")
  if (normalized === "") return { value: undefined, error: null }
  const displayValue = Number(normalized)
  const value = key === "cvp" && Number.isFinite(displayValue)
    ? cvpToCanonical(displayValue, cvpUnit)
    : displayValue
  return { value, error: intraopVitalHardError(key, value) }
}

export function evaluateVitalValue(
  key: IntraopVitalKey,
  value: number | undefined,
): WebVitalFeedback {
  if (value == null) return { value: undefined, error: null }
  return { value, error: intraopVitalHardError(key, value) }
}

/** Why a value was refused. An unusual one that is kept is asked about by Core (value-checks). */
export function vitalFeedbackMessageKey(
  key: IntraopVitalKey,
  feedback: Pick<WebVitalFeedback, "error">,
): VitalFeedbackMessageKey | null {
  if (feedback.error) {
    if (key === "bis") return "vitalErrorBis"
    if (key === "tofRatio") return "vitalErrorTofRatio"
    if (key === "spO2") return "vitalErrorSpo2"
    if (WHOLE_TO_400.has(key)) return "vitalErrorWhole400"
    if (key === "etco2") return "vitalErrorNonnegative"
    return "vitalErrorNumber"
  }
  return null
}
