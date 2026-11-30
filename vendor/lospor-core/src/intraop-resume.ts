import { sortIntraopEvents } from "./intraop-engine"
import { intraopItemRef, type IntraopItemKind } from "./intraop-commands"
import { intraopDeleteHere } from "./intraop-edits"
import type { LogEvent } from "./intraop-types"

/**
 * Resuming something that was stopped (10.9.1): an agent, the gas, jet ventilation, an infusion or a fluid. One rule for the web and the
 * phone, two ways, both in the chart's menu:
 *
 * - Resume (from now): a new start of the same, at the time of the clicked cell, with what it started with. The gap between the stop
 *   and the new start stays.
 * - Resume from the stop: the stop is taken away, so it runs on as if it had not stopped. Nothing is written in its place and the
 *   chart has no seam. A bag goes on from what it had given.
 *
 * A fluid on a bag does not start again with its full volume: it starts with what was left in it. A fluid on a rate starts again at
 * the same rate.
 */
export type IntraopResumeRefusal = "NOT_STOPPED" | "BAG_EMPTY" | "BEFORE_STOP"

type StoppedRun = { start: LogEvent; stop: LogEvent }

function ms(value: Date | string | number): number {
  return value instanceof Date ? value.getTime() : typeof value === "number" ? value : new Date(value).getTime()
}

/** The latest run of the item, when it ended in a stop: the one Continue brings back. */
function stoppedRun(events: LogEvent[], item: { kind: IntraopItemKind; key: string }): StoppedRun | null {
  let start: LogEvent | null = null
  let stop: LogEvent | null = null
  for (const event of sortIntraopEvents(events)) {
    const ref = intraopItemRef(event)
    if (!ref || ref.kind !== item.kind || ref.key !== item.key) continue
    if (ref.role === "start") { start = event; stop = null }
    else if (ref.role === "stop" && start && !stop) stop = event
  }
  return start && stop ? { start, stop } : null
}

/** The volume a fluid on a bag has left at its stop; null when it runs on a rate, or the bag size is unknown. */
export function intraopBagRemainingMl(start: LogEvent, stop: LogEvent): number | null {
  if (start.type !== "fluid_start") return null
  const byVolume = start.fluidEntryMode !== "RATE" && !start.rate
  const volume = Number(start.volume)
  if (!byVolume || !Number.isFinite(volume) || volume <= 0) return null
  const given = typeof stop.administeredVolumeMl === "number" && Number.isFinite(stop.administeredVolumeMl) ? stop.administeredVolumeMl : 0
  return Math.max(0, Math.round((volume - given) * 10) / 10)
}

export type IntraopResumeResult = { ok: true; events: LogEvent[] } | { ok: false; refusal: IntraopResumeRefusal }

/**
 * The log after Continue. `stamp` is the time of the clicked cell, `now` the moment of the click, `newId` makes the id of the new
 * start. Refused for something that is not stopped, before its stop (a start cannot come before the stop it follows), and for a bag
 * with nothing left.
 */
export function intraopResume(
  events: LogEvent[],
  item: { kind: IntraopItemKind; key: string },
  stamp: Date | string | number,
  now: Date | string | number,
  newId: () => string,
): IntraopResumeResult {
  const run = stoppedRun(events, item)
  if (!run) return { ok: false, refusal: "NOT_STOPPED" }
  const stampMs = ms(stamp)
  if (stampMs < ms(run.stop.ts)) return { ok: false, refusal: "BEFORE_STOP" }
  const { id: _id, recordedAt: _recordedAt, ...fields } = run.start
  const resumed: Record<string, unknown> = { ...fields, id: newId(), ts: new Date(stampMs).toISOString(), recordedAt: new Date(ms(now)).toISOString() }
  const left = intraopBagRemainingMl(run.start, run.stop)
  if (left != null) {
    if (left <= 0) return { ok: false, refusal: "BAG_EMPTY" }
    resumed.volume = String(left)
  }
  return { ok: true, events: [...events, resumed as LogEvent] }
}

/** Resume from the stop: the stop taken away, so the item runs on as if it had not been stopped. */
export function intraopResumeFromStop(events: LogEvent[], item: { kind: IntraopItemKind; key: string }): IntraopResumeResult {
  const run = stoppedRun(events, item)
  if (!run) return { ok: false, refusal: "NOT_STOPPED" }
  return { ok: true, events: intraopDeleteHere(events, run.stop.id) }
}
