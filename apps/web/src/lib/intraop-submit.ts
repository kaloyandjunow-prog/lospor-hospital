import { clinicalTimeZone } from "@lospor/core/clinical-zone"
import { serverNow } from "@/lib/intraop-clock"
import { buildIntraopEndTiming } from "@/lib/intraop-time"

/**
 * Which of the two time fields a readiness blocker is about.
 *
 * The readiness check reports codes; the form highlights fields. An invalid
 * *range* implicates both ends, because from the form's side there is no way to
 * know which of the two the user meant to be different.
 */
export function intraopTimeErrors(blockerCodes: Iterable<string>): {
  startTime: boolean
  endTime: boolean
} {
  const codes = new Set(blockerCodes)
  const invalidRange = codes.has("invalid_intraop_times")
  return {
    startTime: codes.has("missing_start_time") || invalidRange,
    endTime: codes.has("missing_end_time") || invalidRange,
  }
}

/**
 * The form values an intraoperative autosave sends (9.12.1). `vitals` and
 * `drugsAdministered` are read off the chart, which is saved as events; the
 * form never edits them. The server does not return them either, so an
 * autosave that included them always differed from what was loaded: each save
 * refreshed the case, and the refresh saved again, several times a second.
 * Continue leaves them out too (10.18.0): sent, they came back as a conflict.
 */
export function intraopAutosaveValues<T extends {
  vitals?: unknown
  drugsAdministered?: unknown
  crystalloidsMl?: unknown
  colloidsMl?: unknown
  bloodMl?: unknown
  infusionsMl?: unknown
}>(
  values: T,
): Omit<T, "vitals" | "drugsAdministered" | "crystalloidsMl" | "colloidsMl" | "bloodMl" | "infusionsMl"> {
  const { vitals, drugsAdministered, crystalloidsMl, colloidsMl, bloodMl, infusionsMl, ...rest } = values
  void vitals; void drugsAdministered; void crystalloidsMl; void colloidsMl; void bloodMl; void infusionsMl
  return rest
}

/**
 * The form values End case sets: the end in the case's zone (the browser's
 * when none is saved) and whether it falls on the next day. Moved out of the
 * form unchanged in 9.12.1.
 */
/** End case at the server-corrected now (9.13.0). */
export function intraopEndCaseValuesNow(savedZone: string | null | undefined, startTime: string | null | undefined) {
  return intraopEndCaseValues(serverNow(), savedZone, startTime)
}

export function intraopEndCaseValues(now: Date, savedZone: string | null | undefined, startTime: string | null | undefined): {
  endTime: string
  endedAt: string | null
  timezone: string | null
  endTimeNextDay: boolean
} {
  const zone = clinicalTimeZone(savedZone)
  const timing = zone ? buildIntraopEndTiming(now, zone) : null
  const [sh, sm] = (startTime || "00:00").split(":").map(Number)
  const endTime = timing?.endTime ?? `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`
  const [eh, em] = endTime.split(":").map(Number)
  return {
    endTime,
    endedAt: timing?.endedAt ?? null,
    timezone: timing?.timezone ?? null,
    // The case crossed midnight: the end's wall clock in the case zone against the start's, not this computer's clock (10.9.0).
    endTimeNextDay: eh * 60 + em < sh * 60 + sm,
  }
}
