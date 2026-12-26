import type { LogEvent } from "../intraop-types"

/**
 * A CPR that was started without the arrest being logged still is an arrest (10.9.0).
 *
 * The arrest card, its 2-minute rhythm check and its adrenaline timer hang from the "Cardiac arrest" complication. A
 * clinician who logs "CPR started" first, because compressions are what the hands are doing, got no card at all. Here
 * such a CPR gets an arrest of its own, at the same time, for the cards and timers to read: not stored in the record and
 * not added to the chart, only present in the log those two are given. Its id is fixed by the CPR event, so an answer given
 * to its card ("Done", "Not now") keeps pointing at it.
 *
 * It is only made when no arrest is open: a "Cardiac arrest" already logged and not yet ended by ROSC or death covers
 * every CPR after it, and a CPR again after ROSC is a new arrest. An arrest logged after the CPR, before ROSC or death, is the
 * same arrest: it is taken into the implied one, which goes on (10.9.0). There is one card and one set of timers, not two, and
 * the answers already given on the card, the doses tapped on it and their numbering are kept. The logged arrest stays in the
 * record and on the chart; only the cards, the timers and the spreading of the doses read it as part of the implied one.
 */
export const IMPLIED_ARREST_PREFIX = "implied-arrest:"

const ARREST = "Cardiac arrest"
const ENDS = new Set(["ROSC", "Death (exitus letalis)"])
export const isArrestStart = (event: LogEvent) => (event.type === "complication" || event.type === "clinical_event") && event.label === ARREST

export const isArrestEnd = (event: LogEvent) => event.type === "clinical_event" && event.label != null && ENDS.has(event.label)

export function withImpliedArrest(log: readonly LogEvent[]): LogEvent[] {
  const ordered = [...log].sort((a, b) => Date.parse(a.ts) - Date.parse(b.ts))
  let open = false
  // The implied arrest still open, which a logged arrest is taken into.
  let openImplied: LogEvent | null = null
  const implied: LogEvent[] = []
  // Logged arrests taken into an implied one.
  const absorbed = new Set<string>()
  for (const event of ordered) {
    if (isArrestStart(event)) {
      if (openImplied) absorbed.add(event.id)
      open = true
    } else if (isArrestEnd(event)) { open = false; openImplied = null }
    else if (event.type === "clinical_event" && event.label === "CPR started" && !open) {
      openImplied = { id: `${IMPLIED_ARREST_PREFIX}${event.id}`, ts: event.ts, type: "complication", label: ARREST } as LogEvent
      implied.push(openImplied)
      open = true
    }
  }
  if (implied.length === 0) return [...log]
  return [...log.filter(event => !absorbed.has(event.id)), ...implied]
}
