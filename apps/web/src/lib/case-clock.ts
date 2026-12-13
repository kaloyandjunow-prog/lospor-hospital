import { clinicalTimeZone } from "@lospor/core/clinical-zone"
import { localTimeOf } from "@lospor/core/intraop-time"

/**
 * "HH:MM" of an instant in the case's own zone (10.9.0), never this computer's: an entry shows the time it has in the hospital,
 * whatever the zone of the browser that looks at it. A case without a zone of its own is read in the hospital's (10.13.2),
 * as Core's clinicalTimeZone says; only where no zone can be read at all, the browser's own clock.
 */
export function caseClockOf(ts: string | number | Date, zone: string | null | undefined): string {
  const date = new Date(ts || 0)
  const clinical = clinicalTimeZone(zone)
  const local = clinical ? localTimeOf(date, clinical) : null
  if (local) return local
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`
}
