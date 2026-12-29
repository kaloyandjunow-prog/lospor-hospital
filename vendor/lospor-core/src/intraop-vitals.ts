import { isArrestEnd, isArrestStart, withImpliedArrest } from "./intraop-suggestions/implied-arrest"
import type { LogEvent, VitalsEntry } from "./intraop-types"
import { INTRAOP_COLUMN_MS } from "./intraop-engine"

export type AutoFillVitalKey = "etco2" | "temp" | "spO2" | "systolic" | "diastolic" | "heartRate"
export type AutoFillVitalsPreferences = {
  enabled: boolean
  includeBloodPressure: boolean
  backfillOnReopen: boolean
}
export type AutoFillVitalsPreferenceInput = Partial<AutoFillVitalsPreferences>
export type PlannedAutoFilledVitalEvent = {
  col: number
  ts: string
  event: Omit<LogEvent, "id" | "ts">
}

const COLUMN_INTERVAL_MS = INTRAOP_COLUMN_MS

/**
 * Autofill never reaches further back than this. A reopened chart offers at
 * most the last 30 minutes, not the whole gap since it was closed.
 */
export const INTRAOP_AUTOFILL_MAX_BACKFILL_MS = 30 * 60_000
export const INTRAOP_AUTOFILL_MAX_BACKFILL_COLUMNS = INTRAOP_AUTOFILL_MAX_BACKFILL_MS / COLUMN_INTERVAL_MS
/**
 * Autofill pauses after this long without a manual entry and asks whether the
 * case is still running, so a forgotten chart cannot grow on its own.
 */
export const INTRAOP_AUTOFILL_PAUSE_MS = 60 * 60_000
/** A reading is copied forward for this long after it was measured; then the rows stay empty until a new one (10.18.0). */
export const INTRAOP_AUTOFILL_MAX_AGE_MS = 30 * 60_000

export function latestVitalEvent(log: LogEvent[]): LogEvent | undefined {
  return log.find(event => event.type === "vital")
}

export const INTRAOP_VITAL_KEYS = [
  "systolic",
  "diastolic",
  "heartRate",
  "spO2",
  "etco2",
  "temp",
  "bis",
  "tofRatio",
  "cvp",
  "ibpSystolic",
  "ibpDiastolic",
  "ibpMap",
  "nibpMap",
] as const

export type IntraopVitalKey = (typeof INTRAOP_VITAL_KEYS)[number]

/**
 * The newest observed value for each field, rather than the fields that happen
 * to share the newest event. A BIS-only observation must not blank the last BP
 * and heart rate in the cockpit header.
 */
export function latestVitalSnapshot(log: LogEvent[]): VitalsEntry | undefined {
  const snapshot: VitalsEntry = {}
  const vitals = log
    .filter(event => event.type === "vital")
    .sort((a, b) => new Date(b.ts).getTime() - new Date(a.ts).getTime())
  for (const event of vitals) {
    for (const key of INTRAOP_VITAL_KEYS) {
      if (snapshot[key] != null) continue
      const value = event[key]
      if (typeof value === "number" && Number.isFinite(value)) snapshot[key] = value
    }
  }
  return Object.keys(snapshot).length > 0 ? snapshot : undefined
}

export function previousVitalAfterIndex(log: LogEvent[], index: number): LogEvent | undefined {
  for (let i = index + 1; i < log.length; i += 1) {
    if (log[i].type === "vital") return log[i]
  }
}

export function autoFillVitalKeys(includeBloodPressure: boolean): AutoFillVitalKey[] {
  return includeBloodPressure
    ? ["etco2", "temp", "spO2", "systolic", "diastolic", "heartRate"]
    : ["etco2", "temp", "spO2"]
}

export function normalizeAutoFillVitalsPreferences(
  input: AutoFillVitalsPreferenceInput,
): AutoFillVitalsPreferences {
  const enabled = input.enabled === true
  return {
    enabled,
    includeBloodPressure: enabled && input.includeBloodPressure === true,
    backfillOnReopen: enabled && input.backfillOnReopen === true,
  }
}

export function timetableColumnForTimestamp(chartStart: Date, timestampMs: number): number {
  return Math.max(0, Math.floor((timestampMs - chartStart.getTime()) / COLUMN_INTERVAL_MS))
}

export function activeTimetableColumnForTimestamp(chartStart: Date, timestampMs: number): number | null {
  const chartStartMs = chartStart.getTime()
  if (!Number.isFinite(chartStartMs) || !Number.isFinite(timestampMs) || timestampMs < chartStartMs) {
    return null
  }
  return Math.floor((timestampMs - chartStartMs) / COLUMN_INTERVAL_MS)
}

export function latestVitalColumn(log: LogEvent[], chartStart: Date): number | null {
  let latest: number | null = null
  for (const event of log) {
    if (event.type !== "vital") continue
    const col = activeTimetableColumnForTimestamp(chartStart, new Date(event.ts).getTime())
    if (col === null) continue
    latest = latest === null ? col : Math.max(latest, col)
  }
  return latest
}

export function buildAutoFilledVitalEvent(
  source: LogEvent,
  includeBloodPressure: boolean,
): Omit<LogEvent, "id" | "ts"> | null {
  const copied: Omit<LogEvent, "id" | "ts"> = { type: "vital", autoFilled: true }
  const keys = autoFillVitalKeys(includeBloodPressure)
  for (const key of keys) {
    const value = source[key]
    if (typeof value === "number") copied[key] = value
  }
  return keys.some(key => typeof copied[key] === "number") ? copied : null
}

/**
 * The auto-filled copies made from a reading: the copies after it and before the next reading a clinician made,
 * still holding its values. A copy a clinician edited is theirs (it lost its mark) and is never among them.
 */
export function autoFilledCopiesOf(log: readonly LogEvent[], source: LogEvent): LogEvent[] {
  const from = vitalTimestampMs(source)
  if (from === null || source.autoFilled) return []
  const until = log.reduce((nearest, event) => {
    const ms = vitalTimestampMs(event)
    return event.id !== source.id && !event.autoFilled && ms !== null && ms > from ? Math.min(nearest, ms) : nearest
  }, Infinity)
  return log.filter(event => {
    const ms = vitalTimestampMs(event)
    if (!event.autoFilled || ms === null || ms <= from || ms >= until) return false
    const carried = autoFillVitalKeys(true).filter(key => typeof event[key] === "number")
    return carried.length > 0 && carried.every(key => event[key] === source[key])
  })
}

/**
 * Copies follow the reading they were made from: when an edit removes a clinician's reading its copies go with
 * it, and when an edit corrects it they take the corrected values. Without this a mistyped pressure that was
 * undone stayed on the chart in every row it had been carried into.
 *
 * Give it the log before and after an edit; it returns the after log (the same array when nothing follows).
 */
export function followAutoFilledCopies(before: readonly LogEvent[], after: LogEvent[]): LogEvent[] {
  const afterById = new Map(after.map(event => [event.id, event]))
  const gone = new Set<string>()
  const corrected = new Map<string, LogEvent>()
  for (const source of before) {
    if (source.type !== "vital" || source.autoFilled) continue
    const now = afterById.get(source.id)
    const changed = !now || autoFillVitalKeys(true).some(key => now[key] !== source[key])
    if (!changed) continue
    for (const copy of autoFilledCopiesOf(before, source)) {
      // Already handled by the edit itself, or taken over by the clinician in it.
      const current = afterById.get(copy.id)
      if (!current?.autoFilled) continue
      const next: LogEvent = { ...current }
      for (const key of autoFillVitalKeys(true)) {
        if (typeof copy[key] !== "number") continue
        if (typeof now?.[key] === "number") next[key] = now[key]
        else delete next[key]
      }
      if (autoFillVitalKeys(true).some(key => typeof next[key] === "number")) corrected.set(copy.id, next)
      else gone.add(copy.id)
    }
  }
  if (gone.size === 0 && corrected.size === 0) return after
  return after.filter(event => !gone.has(event.id)).map(event => corrected.get(event.id) ?? event)
}

function vitalTimestampMs(event: LogEvent): number | null {
  if (event.type !== "vital") return null
  const ms = new Date(event.ts).getTime()
  return Number.isFinite(ms) ? ms : null
}

function hasVitalInColumn(log: LogEvent[], colStartMs: number, colEndMs: number): boolean {
  return log.some(event => {
    const ms = vitalTimestampMs(event)
    return ms !== null && ms >= colStartMs && ms < colEndMs
  })
}

/** When the last reading a clinician made was measured, before an instant; copies do not count. */
function lastMeasuredVitalMs(log: readonly LogEvent[], beforeMs: number): number | null {
  let latest: number | null = null
  for (const event of log) {
    if (event.autoFilled || !autoFillVitalKeys(true).some(key => typeof event[key] === "number")) continue
    const ms = vitalTimestampMs(event)
    if (ms !== null && ms < beforeMs && (latest === null || ms > latest)) latest = ms
  }
  return latest
}

/** Each cardiac arrest (or CPR nobody logged an arrest for) until ROSC, death or its own end; open-ended when none came. */
function arrestPeriods(log: readonly LogEvent[]): { from: number; to: number }[] {
  const events = withImpliedArrest(log)
  const ends = events.filter(isArrestEnd).map(event => Date.parse(event.ts))
  return events.filter(isArrestStart).map(event => {
    const from = Date.parse(event.ts)
    const own = event.endTs ? Date.parse(event.endTs) : NaN
    return { from, to: Math.min(...ends.filter(end => end >= from), own > from ? own : Infinity) }
  }).filter(period => Number.isFinite(period.from))
}

export const AIRWAY_REMOVED: ReadonlySet<string> = new Set(["Extubated", "LMA out"])

/**
 * Whether the airway came out between a reading's five minutes and an instant. The EtCO2 read before is then not the
 * patient's any more: it is neither copied forward nor offered in a new reading (10.19.2). A value measured after the
 * extubation, over a mask or a nasal cannula, is carried as any other.
 */
export function airwayRemovedSince(log: readonly LogEvent[], readingTs: string, untilMs: number): boolean {
  const from = Math.floor(Date.parse(readingTs) / COLUMN_INTERVAL_MS) * COLUMN_INTERVAL_MS
  return log.some(event => {
    if (event.type !== "clinical_event" || !AIRWAY_REMOVED.has(event.label ?? "")) return false
    const at = Date.parse(event.ts)
    return at >= from && at < untilMs
  })
}

function latestVitalBeforeColumn(log: LogEvent[], chartStartMs: number, colStartMs: number): LogEvent | undefined {
  let source: LogEvent | undefined
  let sourceMs = -Infinity
  for (const event of log) {
    const ms = vitalTimestampMs(event)
    if (ms === null || ms < chartStartMs || ms >= colStartMs || ms <= sourceMs) continue
    sourceMs = ms
    source = event
  }
  return source
}

/**
 * When a clinician last entered something by hand: anything that is not an auto-filled vital, by the time it is charted
 * at or the time it was entered, whichever is later -- an earlier hour filled in now is work done now. Null when there is none.
 */
export function lastManualEntryMs(log: LogEvent[], until = Infinity): number | null {
  let latest: number | null = null
  for (const event of log) {
    if (event.autoFilled) continue
    for (const at of [event.ts, event.recordedAt]) {
      const ms = at ? new Date(at).getTime() : NaN
      if (Number.isFinite(ms) && ms <= until) latest = latest === null ? ms : Math.max(latest, ms)
    }
  }
  return latest
}

/**
 * The instant autofill pauses: 60 minutes after the last manual entry, the
 * case start, or the clinician's last "still running" answer, whichever is
 * newest. A planned (future-dated) entry counts by when it was entered, not
 * by the hour it is planned for.
 */
export function autoFillPauseAtMs({
  log,
  chartStart,
  now,
  acknowledgedAt,
}: {
  log: LogEvent[]
  chartStart: Date
  now: Date | number
  acknowledgedAt?: Date | number | null
}): number {
  const nowMs = typeof now === "number" ? now : now.getTime()
  const candidates = [chartStart.getTime(), lastManualEntryMs(log, nowMs) ?? -Infinity]
  if (acknowledgedAt != null) {
    candidates.push(typeof acknowledgedAt === "number" ? acknowledgedAt : acknowledgedAt.getTime())
  }
  return Math.max(...candidates.filter(Number.isFinite)) + INTRAOP_AUTOFILL_PAUSE_MS
}

/** True when autofill has paused and the chart should ask "Is this case still running?". */
export function isAutoFillPaused(input: Parameters<typeof autoFillPauseAtMs>[0]): boolean {
  const nowMs = typeof input.now === "number" ? input.now : input.now.getTime()
  return nowMs >= autoFillPauseAtMs(input)
}

export function planAutoFillVitalEvents({
  log,
  chartStart,
  fromCol,
  toCol,
  preferences,
  now,
  endedAt,
  pauseAt,
}: {
  log: LogEvent[]
  chartStart: Date
  fromCol: number
  toCol: number
  preferences: AutoFillVitalsPreferenceInput
  /** Never fill a column that starts after now, and never more than 30 minutes back. */
  now?: Date | number
  /** Never fill past the case end. */
  endedAt?: Date | string | number | null
  /** Never fill at or after this instant (see autoFillPauseAtMs). */
  pauseAt?: number | null
}): PlannedAutoFilledVitalEvent[] {
  const effective = normalizeAutoFillVitalsPreferences(preferences)
  const chartStartMs = chartStart.getTime()
  if (!effective.enabled || !Number.isFinite(chartStartMs) || !Number.isFinite(fromCol) || !Number.isFinite(toCol)) {
    return []
  }

  let firstCol = Math.max(0, Math.floor(fromCol))
  let lastCol = Math.floor(toCol)
  const limitMs = Math.min(
    now == null ? Infinity : typeof now === "number" ? now : now.getTime(),
    endedAt == null ? Infinity : new Date(endedAt).getTime(),
    pauseAt == null ? Infinity : pauseAt - 1,
  )
  if (Number.isFinite(limitMs)) {
    if (limitMs < chartStartMs) return []
    lastCol = Math.min(lastCol, Math.floor((limitMs - chartStartMs) / COLUMN_INTERVAL_MS))
  }
  if (now != null) {
    const nowCol = Math.floor(((typeof now === "number" ? now : now.getTime()) - chartStartMs) / COLUMN_INTERVAL_MS)
    firstCol = Math.max(firstCol, nowCol - INTRAOP_AUTOFILL_MAX_BACKFILL_COLUMNS + 1)
  }
  if (lastCol < firstCol) return []

  const arrests = arrestPeriods(log)
  const workingLog = [...log]
  const planned: PlannedAutoFilledVitalEvent[] = []

  for (let col = firstCol; col <= lastCol; col += 1) {
    const colStartMs = chartStartMs + col * COLUMN_INTERVAL_MS
    const colEndMs = colStartMs + COLUMN_INTERVAL_MS
    if (hasVitalInColumn(workingLog, colStartMs, colEndMs)) continue

    const measuredMs = lastMeasuredVitalMs(log, colStartMs)
    if (measuredMs === null || colStartMs - measuredMs > INTRAOP_AUTOFILL_MAX_AGE_MS) continue
    // Never a reading from before an arrest carried into it or past it: nothing during it, then only what was measured since.
    if (arrests.some(arrest => colEndMs > arrest.from && (colStartMs < arrest.to || measuredMs < arrest.to))) continue

    const source = latestVitalBeforeColumn(workingLog, chartStartMs, colStartMs)
    if (!source) continue

    const carried = airwayRemovedSince(log, source.ts, colEndMs) ? { ...source, etco2: undefined } : source
    const event = buildAutoFilledVitalEvent(carried, effective.includeBloodPressure)
    if (!event) continue

    const ts = new Date(colStartMs).toISOString()
    planned.push({ col, ts, event })
    workingLog.push({ id: `auto-fill-${col}`, ts, ...event })
  }

  return planned
}

export function vitalFieldVisibility(
  isGeneralAnesthesiaCase: boolean,
  monitoringSelections: string[],
): {
  showEtco2: boolean
  showTemperature: boolean
  showBis: boolean
  showTofRatio: boolean
  showCvp: boolean
  showIbp: boolean
} {
  const selected = new Set(monitoringSelections)
  return {
    showEtco2: isGeneralAnesthesiaCase
      || selected.has("etco2Monitor")
      || monitoringSelections.some(label => label.includes("EtCO")),
    showTemperature: isGeneralAnesthesiaCase
      || selected.has("tempMonitor")
      || monitoringSelections.some(label => label.includes("Temperature")),
    // The three monitors that read a number. Unlike EtCO2 and temperature
    // these are not implied by a general anaesthetic -- plenty of general
    // cases run without a BIS or a central line -- so only an explicit
    // selection reveals them, and an unasked-for field is not left to be
    // scrolled past at 2am.
    showBis: selected.has("bis"),
    showTofRatio: selected.has("tofMonitor"),
    showCvp: selected.has("cvpMonitor"),
    // The arterial line reads its own pressure, shown only when the monitor is ticked.
    showIbp: selected.has("invasiveBP"),
  }
}

/**
 * The bounds a charted vital must satisfy, keyed by the field an event carries.
 *
 * The case-patch route has validated its numbers since it was written; the
 * events route never has. Its schema bounds doses, rates and volumes and then
 * declares no vital at all, so every reading arrives through `.passthrough()`
 * and is coerced with a bare `Number()`. A BIS of -500 or a train-of-four of 20
 * is accepted and stored, and the only thing standing between the database and
 * either is a control in a client the server does not run.
 *
 * Stated here rather than in the schema so the two routes cannot drift: the
 * same numbers govern a value typed into the form and the same value charted on
 * the timetable. The field names are the event's, which differ from the
 * intraoperative record's columns -- `bis` against `bisValue`, `cvp` against
 * `cvpMmHg` -- so they are written out rather than derived from a lookup that
 * would silently return nothing when a name changed.
 */
export type IntraopVitalRule = { min?: number; max?: number; integer?: boolean }

/**
 * The most a pressure or a heart rate can be saved as. Nothing real is refused: the limits sit well above any
 * reading a monitor shows, so what they stop is a slip ("4984" for a rate of 98).
 */
export const INTRAOP_PRESSURE_MAX = 400
export const INTRAOP_HEART_RATE_MAX = 400

export const INTRAOP_VITAL_RULES: Readonly<Record<IntraopVitalKey, IntraopVitalRule>> = Object.freeze({
  // These observations can legitimately reach alarming extremes. Persistence
  // checks their shape; the warning bands below ask for confirmation without
  // rewriting or refusing what the clinician observed.
  systolic:  { min: 0, max: INTRAOP_PRESSURE_MAX, integer: true },
  diastolic: { min: 0, max: INTRAOP_PRESSURE_MAX, integer: true },
  heartRate: { min: 0, max: INTRAOP_HEART_RATE_MAX, integer: true },
  spO2:      { min: 0, max: 100 },
  etco2:     { min: 0 },
  temp:      {},
  bis:       { min: 0, max: 100, integer: true },
  tofRatio:  { min: 0, max: 1 },
  // Millimetres of mercury, whatever unit the clinician entered.
  cvp:       {},
  // The arterial line and the cuff mean. Persistence checks shape only; the warning bands below ask.
  ibpSystolic:  { min: 0, max: INTRAOP_PRESSURE_MAX, integer: true },
  ibpDiastolic: { min: 0, max: INTRAOP_PRESSURE_MAX, integer: true },
  ibpMap:       { min: 0, max: INTRAOP_PRESSURE_MAX, integer: true },
  nibpMap:      { min: 0, max: INTRAOP_PRESSURE_MAX, integer: true },
})

export type IntraopVitalHardError = "not_finite" | "not_integer" | "below_min" | "above_max"

// Values in the canonical unit: EtCO2 in mmHg whatever the clinician typed.
// SpO2 and EtCO2 were set by the clinical lead in 9.14.3. The systolic and the heart rate are by age: value-checks.
export const INTRAOP_VITAL_WARNING_RULES: Readonly<Partial<Record<IntraopVitalKey, { min?: number; max?: number }>>> = Object.freeze({
  diastolic: { max: 150 },
  ibpDiastolic: { max: 150 },
  spO2: { min: 80 },
  etco2: { min: 25, max: 60 },
  temp: { min: 28, max: 41 },
})

export function intraopVitalHardError(
  key: IntraopVitalKey,
  value: number,
): IntraopVitalHardError | null {
  if (!Number.isFinite(value)) return "not_finite"
  const rule = INTRAOP_VITAL_RULES[key]
  if (rule.integer && !Number.isInteger(value)) return "not_integer"
  if (rule.min != null && value < rule.min) return "below_min"
  if (rule.max != null && value > rule.max) return "above_max"
  return null
}

/**
 * Whether what is typed in a vitals box is finished, so the cursor may move to the next box. A box used to
 * move on after two digits, which cut a diastolic of 114 to 11. Two digits are finished only when a third
 * would make a value nobody has: a diastolic of 300 or more, an EtCO2 of 200 mmHg or more. In kPa a value is
 * finished with its first decimal.
 */
export function vitalEntryIsComplete(
  key: "systolic" | "diastolic" | "heartRate" | "spO2" | "etco2",
  text: string,
  unit?: "mmHg" | "kPa",
): boolean {
  const typed = text.trim()
  if (key === "etco2" && unit === "kPa") return /^\d{1,2}[.,]\d$/.test(typed)
  if (!/^\d+$/.test(typed)) return false
  if (typed.length >= 3) return true
  if (typed.length < 2) return false
  if (key === "diastolic") return Number(typed) >= 30
  if (key === "etco2") return Number(typed) >= 20
  return false
}

export function invalidIntraopVitalFields(
  values: Partial<Record<IntraopVitalKey, unknown>>,
): Array<{ field: IntraopVitalKey; error: IntraopVitalHardError }> {
  const issues: Array<{ field: IntraopVitalKey; error: IntraopVitalHardError }> = []
  for (const key of INTRAOP_VITAL_KEYS) {
    const value = values[key]
    if (value == null || value === "") continue
    if (typeof value !== "number") {
      issues.push({ field: key, error: "not_finite" })
      continue
    }
    const error = intraopVitalHardError(key, value)
    if (error) issues.push({ field: key, error })
  }
  return issues
}

/**
 * Which of a reading's numbers an edit changed, sent beside the edited reading under this name. Another screen may
 * have corrected the same reading meanwhile: the server then takes only these from the edit, so a heart rate typed on
 * a screen that still shows the old pressure does not write that pressure back. Never stored.
 */
export const CHANGED_VITALS_FIELD = "changedVitals"

const EDITABLE_VITAL_FIELDS = ["ts", ...INTRAOP_VITAL_KEYS] as const

/** The edited reading as it is sent, naming what the edit changed; anything but an edit of a reading goes as it is. */
export function withChangedVitals<T extends object>(before: object | undefined, after: T): T {
  const was = before as Record<string, unknown> | undefined
  const now = after as Record<string, unknown>
  if (was?.type !== "vital" || now.type !== "vital") return after
  return { ...after, [CHANGED_VITALS_FIELD]: EDITABLE_VITAL_FIELDS.filter(key => (was[key] ?? null) !== (now[key] ?? null)) }
}

/** An edit that replaces one still waiting to be sent carries what both changed. */
export function mergeChangedVitals<T extends Record<string, unknown>>(waiting: Record<string, unknown>, next: T): T {
  const later = next[CHANGED_VITALS_FIELD]
  if (!Array.isArray(later)) return next
  const earlier = waiting[CHANGED_VITALS_FIELD]
  if (Array.isArray(earlier)) return { ...next, [CHANGED_VITALS_FIELD]: [...new Set([...earlier, ...later])] }
  // The one waiting was to be sent whole (a new reading, or an older app's edit), so this one is too.
  const whole = { ...next }
  delete whole[CHANGED_VITALS_FIELD]
  return whole
}

const PRESSURE_MEANS = [["systolic", "diastolic", "nibpMap"], ["ibpSystolic", "ibpDiastolic", "ibpMap"]] as const

/**
 * A reading whose pressure was changed, without the mean that belonged to the old one: it is then worked out from the
 * new two. A mean the edit gives itself is kept, and so is one charted before there was a pressure beside it.
 */
export function withoutStaleMeans<T extends object>(before: object | undefined, after: T): T {
  const was = (before ?? {}) as Record<string, unknown>
  const next = { ...after } as Record<string, unknown>
  for (const [systolic, diastolic, mean] of PRESSURE_MEANS) {
    const changed = [systolic, diastolic].some(key => was[key] != null && (next[key] ?? null) !== was[key])
    if (changed && next[mean] != null && next[mean] === was[mean]) next[mean] = undefined
  }
  return next as T
}

export type PressureReading = { systolic?: number | null; diastolic?: number | null; ibpSystolic?: number | null; ibpDiastolic?: number | null; ibpMap?: number | null; nibpMap?: number | null }

/**
 * The one blood pressure a curve draws for a reading (10.19.2): the arterial line's where it was read, else the cuff's.
 * Never the systolic of one with the diastolic of the other. The numbers of both stay in their own rows and columns.
 */
export function drawnPressure(reading: PressureReading): { systolic?: number; diastolic?: number; map?: number; source: "line" | "cuff" } {
  const line = { systolic: reading.ibpSystolic ?? undefined, diastolic: reading.ibpDiastolic ?? undefined, map: reading.ibpMap ?? undefined, source: "line" as const }
  const cuff = { systolic: reading.systolic ?? undefined, diastolic: reading.diastolic ?? undefined, map: reading.nibpMap ?? undefined, source: "cuff" as const }
  const whole = (pressure: { systolic?: number; diastolic?: number }) => pressure.systolic != null && pressure.diastolic != null
  if (whole(line)) return line
  if (whole(cuff)) return cuff
  return line.systolic != null || line.diastolic != null || line.map != null ? line : cuff
}

/**
 * The reading to store for an edit: what the edit changed, over the reading as it is stored now. Without the list (an
 * older app) or a stored reading, the edit as it came. An auto-filled copy never replaces a reading a clinician made or
 * took over meanwhile, with the list or without it: a copy that waited offline was sent as a new entry, with no list, and
 * wrote over the measured values (10.19.2).
 */
export function applyChangedVitals<T extends object>(stored: object | undefined, edit: T): T {
  const { [CHANGED_VITALS_FIELD]: changed, ...sent } = edit as Record<string, unknown>
  const current = stored as Record<string, unknown> | undefined
  if (sent.type !== "vital" || current?.type !== "vital") return sent as T
  if (sent.autoFilled && !current.autoFilled) return current as T
  if (!Array.isArray(changed)) return sent as T
  const next = { ...sent }
  for (const key of EDITABLE_VITAL_FIELDS) {
    if (changed.includes(key)) continue
    if (current[key] == null) delete next[key]
    else next[key] = current[key]
  }
  return next as T
}
