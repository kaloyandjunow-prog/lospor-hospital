import { isValidTimeZone, resolvedTimeZone } from "./intraop-time"

/**
 * The time zone a case's wall clock is read and written in (10.9.0).
 *
 * A moment is stored in UTC; the zone only turns it into "08:00" and back. Three answers, in this order:
 *  1. The case's own saved zone. A case keeps the zone it was started in, for good: it is never moved to another one,
 *     so a printed record and the screen always agree, and a finalised case is never rewritten.
 *  2. The deployment's zone, when it declares one: on Hospital, the hospital's time zone set in Status, so every new
 *     case is started in it whatever the zone of the phone or the computer it is started from.
 *  3. This device's zone: the serverless deployment declares none, and a case is started in the zone it is charted in.
 *
 * Summer and winter time follow from the zone's own rules; nothing is moved by hand.
 */
let deploymentZone: string | null = null

/** What the deployment declared (`clock.zone` in /v1/capabilities); anything that is not a valid zone is none. */
export function setDeploymentClockZone(zone: unknown): void {
  deploymentZone = typeof zone === "string" && isValidTimeZone(zone) ? zone : null
}

export function deploymentClockZone(): string | null {
  return deploymentZone
}

export function clinicalTimeZone(saved?: string | null): string | null {
  if (saved && isValidTimeZone(saved)) return saved
  return deploymentZone ?? resolvedTimeZone()
}

/** The deployment's declared zone from a capabilities answer, or null. */
export function parseClockZone(value: unknown): string | null {
  if (!value || typeof value !== "object") return null
  const clock = (value as { clock?: unknown }).clock
  if (!clock || typeof clock !== "object") return null
  const zone = (clock as { zone?: unknown }).zone
  return typeof zone === "string" && isValidTimeZone(zone) ? zone : null
}
