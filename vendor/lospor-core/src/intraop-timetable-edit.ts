import { canonicalComplicationLabel } from "./complications"
import { intraopStampForColumn } from "./intraop-commands"
import { INTRAOP_COLUMN_MS } from "./intraop-engine"
import { fluidStampAfterTotal } from "./intraop-totals"
import { followAutoFilledCopies } from "./intraop-vitals"
import type {
  AgentSegment,
  ClinicalEvent,
  GasSettingsSegment,
  JetSegment,
  LogEvent,
  PhaseSegment,
  PositionSegment,
  TimetableData,
  TimetableDrug,
  TimetableFluid,
  TimetableInfusion,
  VitalsEntry,
} from "./intraop-types"

/**
 * Turns an edit of a projected chart into event operations (1.4.9).
 *
 * The saved event log is the only source of truth; a chart is its projection.
 * An editor that works on the chart (the web timetable: drag a bar, type a
 * vital, delete a dose) proposes the chart it wants. This compares it with the
 * chart it was given and, through the event references every drawn item
 * carries, writes exactly the events that changed:
 *
 * - an item without a reference is new and gets new events;
 * - an item whose reference disappeared is deleted, a start with its changes
 *   and its stop;
 * - a moved item has only its own event re-timed. Nothing else moves.
 *
 * Times use the Core stamp rule: the exact minute in the row "now" falls in,
 * otherwise the start of the row. A change the log cannot express (resizing a
 * bar that is still running) is simply not written, and the chart snaps back.
 */

export type IntraopEventOps = {
  add: LogEvent[]
  update: LogEvent[]
  remove: string[]
}

export type TimetableEditContext = {
  log: LogEvent[]
  before: TimetableData
  after: TimetableData
  chartStart: Date | string | number
  now: Date | string | number
  /** The start of the case: nothing entered in its column is stamped before it. */
  startedAt?: Date | string | number | null
  newId: () => string
  /**
   * Entries this editor deleted earlier, by id (10.0.0). An undo brings a
   * deleted entry back as a new one; with this it keeps the minute it had,
   * rather than the start of its column, while it is still in that column.
   */
  retired?: ReadonlyMap<string, LogEvent>
}

const DRUG_FIELDS = [
  "drugId", "atcCode", "inn", "allergyAck", "concentration", "concentrationValue", "concentrationUnit", "formulation",
  "calculationBasis", "calculationWeightKg", "calculationMethod", "clinicalRuleKey", "clinicalRuleVersion",
  "clinicalRuleSourceIds", "clinicalPresetId", "clinicalPresetVersion", "clinicalPresetScope", "suggestion",
] as const

const VITAL_KEYS = ["systolic", "diastolic", "heartRate", "spO2", "etco2", "temp", "bis", "tofRatio", "cvp", "ibpSystolic", "ibpDiastolic", "ibpMap", "nibpMap"] as const

function defined<T extends object>(value: T): T {
  return Object.fromEntries(Object.entries(value).filter(([, item]) => item !== undefined)) as T
}

function sameJson(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b)
}

export function timetableEditToEventOps(context: TimetableEditContext): IntraopEventOps {
  const ops: IntraopEventOps = { add: [], update: [], remove: [] }
  const byId = new Map(context.log.map(event => [event.id, event]))
  const chartStartMs = new Date(context.chartStart).getTime()
  const stamp = (column: number, priorId?: string) => {
    const prior = priorId ? context.retired?.get(priorId) : undefined
    const priorMs = prior ? Date.parse(prior.ts) : NaN
    if (Number.isFinite(priorMs) && Math.floor((priorMs - chartStartMs) / INTRAOP_COLUMN_MS) === Math.floor(column)) return prior!.ts
    return intraopStampForColumn({ chartStart: context.chartStart, column, now: context.now, startedAt: context.startedAt })
  }
  const updated = new Map<string, LogEvent>()
  const update = (id: string | undefined, patch: Partial<LogEvent>) => {
    if (!id) return
    const current = updated.get(id) ?? byId.get(id)
    if (!current) return
    updated.set(id, defined({ ...current, ...patch }))
  }
  const add = (event: Omit<LogEvent, "id">) => { ops.add.push(defined({ ...event, id: context.newId() }) as LogEvent) }
  const remove = (...ids: (string | undefined)[]) => { for (const id of ids) if (id && byId.has(id)) ops.remove.push(id) }

  drugs(context, { stamp, update, add, remove })
  vitals(context, { stamp, update, add, remove })
  clinicalEvents(context, { stamp, update, add, remove })
  infusions(context, { stamp, update, add, remove })
  fluids(context, { stamp, update, add, remove })
  fluidTotals(context, { stamp, update, add, remove })
  agents(context, { stamp, update, add, remove })
  gas(context, { stamp, update, add, remove })
  jet(context, { stamp, update, add, remove })
  markers(context, { stamp, update, add, remove }, "positions")
  markers(context, { stamp, update, add, remove }, "phases")

  const removed = new Set(ops.remove)
  ops.remove = [...removed]
  ops.update = [...updated.values()].filter(event => !removed.has(event.id) && !sameJson(event, byId.get(event.id)))
  // When each change was entered (9.13.0), so a stop dragged to a time still to
  // come is known to be a guess and asked about when that time arrives. A
  // stop moved to a new time is a new guess: an earlier confirmation lapses.
  const recordedAt = new Date(context.now).toISOString()
  ops.add = ops.add.map(event => ({ ...event, recordedAt }))
  ops.update = ops.update.map(event => {
    const before = byId.get(event.id)
    // A time moved by hand is exact (10.9.0): an arrest dose loses its approximate mark, as from the menu.
    const { stopConfirmed: _confirmed, timeApproximate: _approximate, ...rest } = event
    return before && before.ts !== event.ts ? { ...rest, recordedAt } : { ...event, recordedAt }
  })
  return ops
}

type Writers = {
  /** The time for a column; with the entry's earlier id, its own minute if it was deleted and is in that column. */
  stamp: (column: number, priorId?: string) => string
  update: (id: string | undefined, patch: Partial<LogEvent>) => void
  add: (event: Omit<LogEvent, "id">) => void
  remove: (...ids: (string | undefined)[]) => void
}

/** Items keyed by an event reference; a copied reference (duplicate) counts as new. */
function matchByRef<T>(before: T[], after: T[], ref: (item: T) => string | undefined) {
  const beforeByRef = new Map<string, T>()
  for (const item of before) {
    const id = ref(item)
    if (id) beforeByRef.set(id, item)
  }
  const seen = new Set<string>()
  const pairs: { before?: T; after: T }[] = []
  for (const item of after) {
    const id = ref(item)
    if (id && beforeByRef.has(id) && !seen.has(id)) {
      seen.add(id)
      pairs.push({ before: beforeByRef.get(id), after: item })
    } else {
      pairs.push({ after: item })
    }
  }
  const gone = [...beforeByRef.entries()].filter(([id]) => !seen.has(id)).map(([, item]) => item)
  return { pairs, gone }
}

function drugPatch(drug: TimetableDrug): Partial<LogEvent> {
  const patch: Partial<LogEvent> = { name: drug.name, dose: drug.dose, unit: drug.unit, drugRoute: drug.route }
  for (const field of DRUG_FIELDS) (patch as Record<string, unknown>)[field] = drug[field]
  return patch
}

function drugs(context: TimetableEditContext, w: Writers) {
  const { pairs, gone } = matchByRef(context.before.drugs ?? [], context.after.drugs ?? [], drug => drug.eventId)
  for (const drug of gone) w.remove(drug.eventId)
  for (const { before, after } of pairs) {
    if (!before) {
      w.add({ type: "drug", ts: w.stamp(after.colIdx, after.eventId), ...drugPatch(after) })
      continue
    }
    if (sameJson(before, after)) continue
    w.update(after.eventId, {
      ...drugPatch(after),
      ...(before.colIdx !== after.colIdx ? { ts: w.stamp(after.colIdx) } : {}),
    })
  }
}

function vitalValues(entry: VitalsEntry | undefined): Partial<Record<(typeof VITAL_KEYS)[number], number>> {
  const values: Partial<Record<(typeof VITAL_KEYS)[number], number>> = {}
  for (const key of VITAL_KEYS) if (typeof entry?.[key] === "number") values[key] = entry[key]
  return values
}

function vitals(context: TimetableEditContext, w: Writers) {
  const before = context.before.vitals ?? []
  const after = context.after.vitals ?? []
  for (let column = 0; column < Math.max(before.length, after.length); column += 1) {
    const was = vitalValues(before[column])
    const now = vitalValues(after[column])
    if (sameJson(was, now)) continue
    const eventId = before[column]?.eventId
    const empty = Object.keys(now).length === 0
    if (eventId) {
      if (empty) { w.remove(eventId); continue }
      const cleared = Object.fromEntries(VITAL_KEYS.map(key => [key, undefined]))
      // A clinician's edit makes the reading theirs: it is no longer auto-filled.
      w.update(eventId, { ...cleared, ...now, autoFilled: after[column]?.autoFilled ? true : undefined })
    } else if (!empty) {
      w.add({ type: "vital", ts: w.stamp(column, after[column]?.eventId), ...now, ...(after[column]?.autoFilled ? { autoFilled: true } : {}) })
    }
  }
}

function clinicalEvents(context: TimetableEditContext, w: Writers) {
  const { pairs, gone } = matchByRef<ClinicalEvent>(context.before.clinicalEvents ?? [], context.after.clinicalEvents ?? [], item => item.eventId)
  for (const item of gone) w.remove(item.eventId)
  for (const { before, after } of pairs) {
    if (!before) {
      // A complication or a shock drawn on the chart is saved as what it is (10.1.0).
      w.add({
        type: after.kind ?? "clinical_event",
        ts: w.stamp(after.colIdx, after.eventId),
        label: after.kind === "complication" ? canonicalComplicationLabel(after.label) : after.label,
        color: after.color,
        ...(after.kind === "complication" ? { complicationSource: "timeline" as const } : {}),
        ...(after.kind === "defibrillation" && after.energyJ != null ? { energyJ: after.energyJ } : {}),
        ...(after.kind === "defibrillation" && after.synchronized != null ? { synchronized: after.synchronized } : {}),
        ...(after.suggestion ? { suggestion: after.suggestion } : {}),
        ...(after.site ? { site: after.site } : {}),
      })
      continue
    }
    if (sameJson(before, after)) continue
    w.update(after.eventId, {
      label: after.label,
      color: after.color,
      ...(before.suggestion !== after.suggestion ? { suggestion: after.suggestion } : {}),
      ...(before.site !== after.site ? { site: after.site } : {}),
      ...(before.colIdx !== after.colIdx ? { ts: w.stamp(after.colIdx) } : {}),
    })
  }
}

type RateChange = { eventId?: string; col: number }

/** Start/stop/change events of one bar, shared by infusions, fluids, agents and gas. */
function segmentLifecycle<S extends { startEventId?: string; stopEventId?: string; endCaseStop?: boolean; continuesAfterEnd?: boolean; startCol: number; endCol: number; stopped?: boolean; planned?: boolean; plannedStopCol?: number }>(
  w: Writers,
  before: S,
  after: S,
  startPatch: Partial<LogEvent>,
  stop: () => Omit<LogEvent, "id" | "ts">,
  changes?: {
    before: RateChange[]
    after: RateChange[]
    add: (change: RateChange) => Omit<LogEvent, "id" | "ts">
    patch: (change: RateChange) => Partial<LogEvent>
  },
  /** What the stop carries besides its time (a TCI pump total), when it changed. */
  stopPatch?: Partial<LogEvent>,
) {
  const moved = before.startCol !== after.startCol
  w.update(after.startEventId, { ...startPatch, ...(moved ? { ts: w.stamp(after.startCol) } : {}) })

  // The bar's end is a stop event. A running bar's end is "now" and is not
  // written; stopping it (or planning a stop) writes one; resuming removes it.
  const wasStopped = !!before.stopped || before.plannedStopCol != null
  const beforeEnd = before.plannedStopCol ?? before.endCol
  const afterEnd = after.plannedStopCol ?? after.endCol
  const nowStopped = !!after.stopped || after.plannedStopCol != null
  if (wasStopped && !nowStopped) {
    w.remove(before.stopEventId)
  } else if (!wasStopped && nowStopped) {
    w.add({ ...stop(), ...(after.endCaseStop ? { endCaseStop: true } : {}), ...(after.continuesAfterEnd ? { continuesAfterEnd: true } : {}), ts: w.stamp(Math.max(afterEnd, after.startCol), after.stopEventId) })
  } else if (wasStopped && nowStopped && (beforeEnd !== afterEnd || stopPatch)) {
    w.update(before.stopEventId, { ...stopPatch, ...(beforeEnd !== afterEnd ? { ts: w.stamp(Math.max(afterEnd, after.startCol)) } : {}) })
  }

  if (changes) {
    const { pairs, gone } = matchByRef(changes.before, changes.after, change => change.eventId)
    for (const change of gone) w.remove(change.eventId)
    for (const { before: was, after: now } of pairs) {
      if (!was) w.add({ ...changes.add(now), ts: w.stamp(now.col, now.eventId) })
      else if (!sameJson(was, now)) w.update(now.eventId, { ...changes.patch(now), ...(was.col !== now.col ? { ts: w.stamp(now.col) } : {}) })
    }
  }
}

function removeSegment(w: Writers, segment: { startEventId?: string; stopEventId?: string }, changes: RateChange[] = []) {
  w.remove(segment.startEventId, segment.stopEventId, ...changes.map(change => change.eventId))
}

function infusionStart(item: TimetableInfusion): Partial<LogEvent> {
  return {
    infId: item.id, name: item.name, rate: String(item.rate), unit: item.unit, color: item.color,
    concentration: item.concentration, formulation: item.formulation, drugRoute: item.route,
    drugId: item.drugId, atcCode: item.atcCode, inn: item.inn, allergyAck: item.allergyAck, calculationBasis: item.calculationBasis,
    calculationWeightKg: item.calculationWeightKg, volumeRateMlPerHour: item.volumeRateMlPerHour,
    tciModel: item.tciModel, tciSite: item.tciSite, tciOpioids: item.tciOpioids, suggestion: item.suggestion,
    clinicalRuleKey: item.clinicalRuleKey, clinicalRuleVersion: item.clinicalRuleVersion,
    clinicalRuleSourceIds: item.clinicalRuleSourceIds, clinicalPresetId: item.clinicalPresetId,
    clinicalPresetVersion: item.clinicalPresetVersion, clinicalPresetScope: item.clinicalPresetScope,
  }
}

function infusions(context: TimetableEditContext, w: Writers) {
  const { pairs, gone } = matchByRef(context.before.infusions ?? [], context.after.infusions ?? [], item => item.startEventId)
  for (const item of gone) removeSegment(w, item, item.rateChanges)
  for (const { before, after } of pairs) {
    // A stop moved on the chart keeps the pump total entered on it.
    const stop = () => ({
      type: "infusion_stop" as const, infId: after.id, name: after.name, color: after.color,
      ...(after.pumpTotal != null && after.pumpTotalUnit ? { pumpTotal: after.pumpTotal, pumpTotalUnit: after.pumpTotalUnit } : {}),
    })
    const changeOf = (change: RateChange) => {
      const rate = change as NonNullable<TimetableInfusion["rateChanges"]>[number]
      return { rate: String(rate.rate), unit: rate.unit, concentration: rate.concentration, volumeRateMlPerHour: rate.volumeRateMlPerHour }
    }
    if (!before) {
      w.add({ type: "infusion_start", ts: w.stamp(after.startCol, after.startEventId), ...infusionStart(after) })
      for (const change of after.rateChanges ?? []) w.add({ type: "infusion_rate", infId: after.id, name: after.name, ...changeOf(change), ts: w.stamp(change.col, change.eventId) })
      if (after.stopped) w.add({ ...stop(), ts: w.stamp(Math.max(after.endCol, after.startCol), after.stopEventId) })
      continue
    }
    if (sameJson(before, after)) continue
    segmentLifecycle(w, before, after, sameJson(infusionStart(before), infusionStart(after)) ? {} : infusionStart(after), stop, {
      before: before.rateChanges ?? [],
      after: after.rateChanges ?? [],
      add: change => ({ type: "infusion_rate", infId: after.id, name: after.name, ...changeOf(change) }),
      patch: changeOf,
    }, before.pumpTotal !== after.pumpTotal || before.pumpTotalUnit !== after.pumpTotalUnit
      ? { pumpTotal: after.pumpTotal, pumpTotalUnit: after.pumpTotalUnit }
      : undefined)
  }
}

function fluidStart(item: TimetableFluid): Partial<LogEvent> {
  return {
    fluidId: item.id, name: item.name, category: item.category, color: item.color, volume: item.bagVolumeMl != null ? String(item.bagVolumeMl) : item.volume,
    fluidEntryMode: item.fluidEntryMode, bagVolumeMl: item.bagVolumeMl,
    bolus: item.bolus || undefined, fromRunningBag: item.fromRunningBag || undefined,
    rate: item.rate == null ? undefined : String(item.rate), unit: item.unit, concentration: item.concentration, suggestion: item.suggestion,
    clinicalRuleKey: item.clinicalRuleKey, clinicalRuleVersion: item.clinicalRuleVersion,
    clinicalRuleSourceIds: item.clinicalRuleSourceIds, clinicalPresetId: item.clinicalPresetId,
    clinicalPresetVersion: item.clinicalPresetVersion, clinicalPresetScope: item.clinicalPresetScope,
  }
}

/** The hand-entered totals: each keeps the instant it was entered for, which is not a column of the chart. */
function fluidTotals(context: TimetableEditContext, w: Writers) {
  const { pairs, gone } = matchByRef(context.before.fluidTotals ?? [], context.after.fluidTotals ?? [], item => item.eventId)
  for (const item of gone) w.remove(item.eventId)
  for (const { before, after } of pairs) {
    if (before && sameJson(before, after)) continue
    const fields = { ts: after.ts, name: after.name, category: after.category, concentration: after.concentration, color: after.color, administeredVolumeMl: after.volumeMl }
    if (before) w.update(after.eventId, fields)
    else w.add({ type: "fluid_total", ...fields })
  }
}

function fluids(context: TimetableEditContext, w: Writers) {
  // A fluid put back by an undo keeps its own minute; a new one charted in the minute of a hand-entered total comes after it.
  const startStamp = (item: TimetableFluid) => {
    const ts = w.stamp(item.startCol, item.startEventId)
    return item.startEventId && context.retired?.has(item.startEventId) ? ts : fluidStampAfterTotal(context.log, item, ts)
  }
  const { pairs, gone } = matchByRef(context.before.fluids ?? [], context.after.fluids ?? [], item => item.startEventId)
  for (const item of gone) removeSegment(w, item, item.rateChanges)
  for (const { before, after } of pairs) {
    if (after.bolus) {
      if (!before) w.add({ type: "fluid_start", ts: startStamp(after), ...fluidStart(after) })
      else if (!sameJson(before, after)) w.update(after.startEventId, { ...fluidStart(after), ...(before.startCol !== after.startCol ? { ts: w.stamp(after.startCol) } : {}) })
      continue
    }
    const stop = () => defined({
      type: "fluid_end" as const, fluidId: after.id, name: after.name, color: after.color, fluidEntryMode: after.fluidEntryMode,
      administeredVolumeMl: after.administeredVolumeMl,
      volume: after.administeredVolumeMl != null ? String(after.administeredVolumeMl) : undefined,
    })
    const changeOf = (change: RateChange) => {
      const rate = change as NonNullable<TimetableFluid["rateChanges"]>[number]
      return { rate: String(rate.rate), unit: rate.unit }
    }
    if (!before) {
      w.add({ type: "fluid_start", ts: startStamp(after), ...fluidStart(after) })
      for (const change of after.rateChanges ?? []) w.add({ type: "fluid_rate", fluidId: after.id, name: after.name, fluidEntryMode: "RATE", ...changeOf(change), ts: w.stamp(change.col, change.eventId) })
      if (after.stopped) w.add({ ...stop(), ts: w.stamp(Math.max(after.endCol, after.startCol), after.stopEventId) })
      continue
    }
    if (sameJson(before, after)) continue
    segmentLifecycle(w, before, after, sameJson(fluidStart(before), fluidStart(after)) ? {} : fluidStart(after), stop, {
      before: before.rateChanges ?? [],
      after: after.rateChanges ?? [],
      add: change => ({ type: "fluid_rate", fluidId: after.id, name: after.name, fluidEntryMode: "RATE", ...changeOf(change) }),
      patch: changeOf,
    })
    if (before.administeredVolumeMl !== after.administeredVolumeMl && after.stopped) {
      w.update(before.stopEventId, {
        administeredVolumeMl: after.administeredVolumeMl,
        volume: after.administeredVolumeMl != null ? String(after.administeredVolumeMl) : undefined,
      })
    }
  }
}

function agents(context: TimetableEditContext, w: Writers) {
  const { pairs, gone } = matchByRef<AgentSegment>(context.before.agents ?? [], context.after.agents ?? [], item => item.startEventId)
  for (const item of gone) removeSegment(w, item, item.percentChanges)
  for (const { before, after } of pairs) {
    const start = { name: after.name, color: after.color, value: after.percent == null ? undefined : String(after.percent) }
    const stop = () => ({ type: "agent_stop" as const, name: after.name, color: after.color, agentMode: "concurrent" as const })
    // A new concentration is another start of the same agent, as the phone writes it.
    const changeOf = (change: RateChange) => ({ value: String((change as NonNullable<AgentSegment["percentChanges"]>[number]).percent) })
    const change = (item: RateChange) => ({ type: "agent_start" as const, name: after.name, color: after.color, agentMode: "concurrent" as const, ...changeOf(item) })
    if (!before) {
      w.add({ type: "agent_start", ts: w.stamp(after.startCol, after.startEventId), ...start, agentMode: "concurrent" })
      for (const item of after.percentChanges ?? []) w.add({ ...change(item), ts: w.stamp(item.col, item.eventId) })
      if (after.stopped) w.add({ ...stop(), ts: w.stamp(Math.max(after.endCol, after.startCol), after.stopEventId) })
      continue
    }
    if (sameJson(before, after)) continue
    const startChanged = before.name !== after.name || before.percent !== after.percent || before.color !== after.color
    segmentLifecycle(w, before, after, startChanged ? start : {}, stop, {
      before: before.percentChanges ?? [],
      after: after.percentChanges ?? [],
      add: change,
      patch: changeOf,
    })
  }
}

function gas(context: TimetableEditContext, w: Writers) {
  const { pairs, gone } = matchByRef<GasSettingsSegment>(context.before.gasSettings ?? [], context.after.gasSettings ?? [], item => item.startEventId)
  for (const item of gone) removeSegment(w, item, item.settingsChanges)
  for (const { before, after } of pairs) {
    const settings = (item: { fgf: number; carrierGas: string | null; fio2: number; fiAir?: number; fiN2O?: number; suggestion?: string }) =>
      ({ fgf: item.fgf, carrierGas: item.carrierGas, fio2: item.fio2, fiAir: item.fiAir, fiN2O: item.fiN2O, ...(item.suggestion ? { suggestion: item.suggestion } : {}) })
    const stop = () => ({ type: "gas_stop" as const })
    if (!before) {
      w.add({ type: "gas_start", ts: w.stamp(after.startCol, after.startEventId), ...settings(after) })
      for (const change of after.settingsChanges ?? []) w.add({ type: "gas_change", ...settings(change), ts: w.stamp(change.col, change.eventId) })
      if (after.stopped) w.add({ ...stop(), ts: w.stamp(Math.max(after.endCol, after.startCol), after.stopEventId) })
      continue
    }
    if (sameJson(before, after)) continue
    segmentLifecycle(w, before, after, sameJson(settings(before), settings(after)) ? {} : settings(after), stop, {
      before: before.settingsChanges ?? [],
      after: after.settingsChanges ?? [],
      add: change => ({ type: "gas_change", ...settings(change as NonNullable<GasSettingsSegment["settingsChanges"]>[number]) }),
      patch: change => settings(change as NonNullable<GasSettingsSegment["settingsChanges"]>[number]),
    })
  }
}

/** The jet lane (10.2.0), edited like the gas settings: pressure, rate and FiO2. */
function jet(context: TimetableEditContext, w: Writers) {
  const { pairs, gone } = matchByRef<JetSegment>(context.before.jetSettings ?? [], context.after.jetSettings ?? [], item => item.startEventId)
  for (const item of gone) removeSegment(w, item, item.settingsChanges)
  for (const { before, after } of pairs) {
    const settings = (item: { pressureBar: number; rate: number; fio2: number }) => ({ jetPressureBar: item.pressureBar, jetRate: item.rate, fio2: item.fio2 })
    const stop = () => ({ type: "jet_stop" as const })
    if (!before) {
      w.add({ type: "jet_start", ts: w.stamp(after.startCol, after.startEventId), ...settings(after) })
      for (const change of after.settingsChanges ?? []) w.add({ type: "jet_change", ...settings(change), ts: w.stamp(change.col, change.eventId) })
      if (after.stopped) w.add({ ...stop(), ts: w.stamp(Math.max(after.endCol, after.startCol), after.stopEventId) })
      continue
    }
    if (sameJson(before, after)) continue
    segmentLifecycle(w, before, after, sameJson(settings(before), settings(after)) ? {} : settings(after), stop, {
      before: before.settingsChanges ?? [],
      after: after.settingsChanges ?? [],
      add: change => ({ type: "jet_change", ...settings(change as NonNullable<JetSegment["settingsChanges"]>[number]) }),
      patch: change => settings(change as NonNullable<JetSegment["settingsChanges"]>[number]),
    })
  }
}

function markers(context: TimetableEditContext, w: Writers, lane: "positions" | "phases") {
  const type = lane === "positions" ? "position_change" : "phase_change"
  const nameOf = (item: PositionSegment | PhaseSegment) => "position" in item ? item.position : item.phase
  const { pairs, gone } = matchByRef<PositionSegment | PhaseSegment>(context.before[lane] ?? [], context.after[lane] ?? [], item => item.startEventId)
  for (const item of gone) w.remove(item.startEventId)
  for (const { before, after } of pairs) {
    if (!before) { w.add({ type, ts: w.stamp(after.startCol, after.startEventId), name: nameOf(after) }); continue }
    if (before.startCol === after.startCol && nameOf(before) === nameOf(after)) continue
    w.update(after.startEventId, { name: nameOf(after), ...(before.startCol !== after.startCol ? { ts: w.stamp(after.startCol) } : {}) })
  }
}

/**
 * The log after applying operations: removals, then updates in place, then additions.
 *
 * An addition whose id is already on the log replaces that entry instead of joining it, as the server does (the same
 * id is the same event): a tap made twice, or an answer that arrives from another screen on top of the local one,
 * must not leave two entries with one id -- two complications under one card key, two answers to one question.
 */
export function applyIntraopEventOps(log: LogEvent[], ops: IntraopEventOps): LogEvent[] {
  const removed = new Set(ops.remove)
  const updates = new Map(ops.update.map(event => [event.id, event]))
  const added = new Map<string, LogEvent>()
  const unnamed: LogEvent[] = []
  for (const event of ops.add) {
    if (typeof event.id === "string" && event.id) added.set(event.id, event)
    else unnamed.push(event)
  }
  const kept = log.filter(event => !removed.has(event.id)).map(event => updates.get(event.id) ?? added.get(event.id) ?? event)
  const present = new Set(kept.map(event => event.id))
  return [...kept, ...[...added.values()].filter(event => !present.has(event.id)), ...unnamed]
}

/**
 * The operations with the auto-filled copies following their reading (Core followAutoFilledCopies): a reading
 * removed or corrected takes its untouched copies with it.
 */
export function withFollowingCopies(log: LogEvent[], ops: IntraopEventOps): IntraopEventOps {
  const edited = applyIntraopEventOps(log, ops)
  const followed = followAutoFilledCopies(log, edited)
  if (followed === edited) return ops
  const kept = new Map(followed.map(event => [event.id, event]))
  const removed = edited.filter(event => !kept.has(event.id)).map(event => event.id)
  const updated = edited.filter(event => kept.has(event.id) && kept.get(event.id) !== event).map(event => kept.get(event.id)!)
  const touched = new Set([...removed, ...updated.map(event => event.id)])
  return {
    add: ops.add,
    update: [...ops.update.filter(event => !touched.has(event.id)), ...updated],
    remove: [...new Set([...ops.remove, ...removed])],
  }
}

/** True when there is nothing to write. */
export function isEmptyIntraopEventOps(ops: IntraopEventOps): boolean {
  return ops.add.length === 0 && ops.update.length === 0 && ops.remove.length === 0
}
