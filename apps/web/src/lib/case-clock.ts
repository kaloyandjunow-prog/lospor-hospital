import { isValidTimeZone, localTimeOf } from "@lospor/core/intraop-time"

/**
 * "HH:MM" of an instant in the case's own zone (10.9.0), never this computer's: an entry shows the time it has in the hospital,
 * whatever the zone of the browser that looks at it. Without a valid zone, the browser's own clock, as before.
 */
export function caseClockOf(ts: string | number | Date, zone: string | null | undefined): string {
  const date = new Date(ts || 0)
  if (zone && isValidTimeZone(zone)) {
    const local = localTimeOf(date, zone)
    if (local) return local
  }
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`
}
