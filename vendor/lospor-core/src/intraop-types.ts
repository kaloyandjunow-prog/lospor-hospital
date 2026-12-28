import type { FluidEntryMode } from "./intraop-fluids"
import type { LocalAnaestheticFormulation } from "./catalog/dose-profile"
import type { ConcentrationUnit } from "./clinical-rule-vocabulary"
import { TCI_MODELS, TCI_SITES, type TciModel, type TciSite } from "./tci-models"

/** The unit a pump's own total was read in. */
export type PumpTotalUnit = "mL" | "mg" | "mcg"
export const PUMP_TOTAL_UNITS: readonly PumpTotalUnit[] = ["mL", "mg", "mcg"]

/**
 * A recorded allergy the clinician acknowledged before giving this dose
 * (1.5.0). Kept on the dose itself, so the record says what was known when it
 * was given.
 */
export type AllergyAck = { allergy: string; level: "same_substance" | "same_class" | "cross_reaction" }

export type EventType =
  | "drug" | "vital" | "clinical_event"
  | "infusion_start" | "infusion_rate" | "infusion_stop"
  | "fluid_start" | "fluid_rate" | "fluid_end"
  // The total of one fluid, entered by hand: it replaces what was calculated up to its time.
  | "fluid_total"
  | "agent_start" | "agent_stop"
  | "gas_start" | "gas_change" | "gas_stop"
  | "position_change" | "phase_change"
  // 10.1.0: a complication with its time (and, for an episode, its end), a
  // shock from the defibrillator, and a "Not now" to a question from the
  // vitals -- the last never drawn and never exported.
  | "complication" | "defibrillation" | "prompt_answer"
  // 10.2.0: jet ventilation as its own lane -- driving pressure, rate, FiO2.
  | "jet_start" | "jet_change" | "jet_stop"

// Time-anchored patient-position / case-phase segments, projected from
// position_change / phase_change events the same way agent segments are:
// each change closes the previous segment and opens a new one; the last
// segment stays open-tailed to the end of the chart.
export type PositionSegment = { position: string; startCol: number; endCol: number; startEventId?: string }
export type PhaseSegment    = { phase: string; startCol: number; endCol: number; startEventId?: string }

export type LogEvent = {
  id: string
  ts: string
  sequence?: number
  type: EventType
  name?: string
  dose?: string
  unit?: string
  category?: string
  color?: string
  systolic?: number
  diastolic?: number
  heartRate?: number
  spO2?: number
  etco2?: number
  temp?: number
  // Timed like the vitals above, and for the same reason: when the reading was
  // taken is part of what it means.
  bis?: number
  tofRatio?: number
  cvp?: number
  // The arterial line reads its own pressure (10.2.0). systolic and diastolic above are the cuff (NIBP);
  // these four are stored beside them, never in place of them, and nibpMap is the cuff's mean.
  ibpSystolic?: number
  ibpDiastolic?: number
  ibpMap?: number
  nibpMap?: number
  label?: string
  value?: string
  infId?: string
  rate?: string
  fluidId?: string
  volume?: string
  fluidEntryMode?: FluidEntryMode
  bagVolumeMl?: number
  administeredVolumeMl?: number
  /** On a fluid_start: a volume given at once (a pump bolus). It has no end of its own and never runs. */
  bolus?: boolean
  /** With `bolus`: taken from the bag already hanging, whose volume is counted, so it adds nothing to the balance. */
  fromRunningBag?: boolean
  drugRoute?: string
  concentration?: string
  concentrationValue?: number
  concentrationUnit?: ConcentrationUnit
  formulation?: LocalAnaestheticFormulation
  calculationBasis?: "FLAT" | "TBW" | "IBW" | "BSA_M2"
  calculationWeightKg?: number
  calculationMethod?: string
  /**
   * An infusion's pump rate beside its dose rate (2026-10-18): both are
   * recorded, the dose rate in `rate`/`unit` and this, when the syringe
   * strength (or a volume unit) made it knowable. Absent means unknown.
   */
  volumeRateMlPerHour?: number
  /**
   * Target-controlled infusion (2026-10-18): the model and the site it
   * targets. With these, `rate`/`unit` carry the target (µg/mL or ng/mL)
   * and the amount is the model's calculation. Fixed for the infusion: a new
   * model or site is a new infusion.
   */
  tciModel?: TciModel
  tciSite?: TciSite
  /** Eleveld propofol: given with an opioid (its default). */
  tciOpioids?: boolean
  /** On a stop: the total the pump showed, which wins over the calculation. */
  pumpTotal?: number
  pumpTotalUnit?: PumpTotalUnit
  atcCode?: string
  drugId?: string
  inn?: string
  allergyAck?: AllergyAck[]
  clinicalRuleKey?: string
  clinicalRuleVersion?: string
  clinicalRuleSourceIds?: string[]
  clinicalPresetId?: string
  clinicalPresetVersion?: number
  clinicalPresetScope?: "PLATFORM" | "INSTITUTION" | "USER"
  fgf?: number
  carrierGas?: string | null
  fio2?: number
  fiAir?: number
  fiN2O?: number
  syncStatus?: "pending" | "failed"
  /**
   * Written by vitals autofill, not by a clinician. Shown as auto-filled and
   * never counted as manual activity (see intraop-autofill).
   */
  autoFilled?: boolean
  /**
   * A stop the end-case sheet created for an item the clinician chose to stop
   * at the end. Resuming the case offers to remove exactly these.
   */
  endCaseStop?: boolean
  /**
   * On a stop at the case end (10.8.0): the item went on after the
   * intraoperative stage (an infusion continued on the ward). The chart still
   * ends it at the end line; this only records that it did not really stop.
   */
  continuesAfterEnd?: boolean
  /**
   * Volatile-agent semantics. "concurrent" (1.4.9 onwards): several agents may
   * run at once, and agent_start / agent_stop name their agent. Absent (every
   * event saved before 1.4.9): the historical rule, where starting a different
   * agent ended the previous one without a stop event. Finalised cases are
   * never rewritten, so the old meaning is kept for those events.
   */
  agentMode?: "concurrent"
  /**
   * When the clinician entered this event, from the device's server-corrected
   * clock (9.13.0). `ts` is when it happened clinically; the two differ for
   * anything charted late or ahead. A stop entered ahead of its time is asked
   * about when that time comes (see `stopEnteredAhead`).
   */
  recordedAt?: string
  /** A stop entered ahead of its time, confirmed as having happened. */
  stopConfirmed?: boolean
  /**
   * A complication's end (10.1.0): the end of an episode logged from the
   * vitals questions, or the same instant as `ts` for one that is a moment.
   * Absent on a timeline complication (a moment) and on an episode still open.
   */
  endTs?: string
  /**
   * Where a complication came from: the timeline, a question from the vitals
   * (10.1.0), a question from SpO2, EtCO2 or temperature that keeps an episode
   * open like the vitals do ("readings"), or another suggestion (10.2.0).
   */
  complicationSource?: "timeline" | "vitals" | "readings" | "suggestion"
  /**
   * The suggestion an entry was made from (10.2.0), e.g. "card:Hypotension:ephedrine"
   * or "reverse:lipid". Exported as a flag so research can see how often
   * suggestions are taken; absent on everything charted by hand.
   */
  suggestion?: string
  /** Stable clinical relation used to coalesce concurrent automation answers. */
  clinicalRelation?: string
  /** Structured airway/vascular record that this event is linked to. */
  sourceEventId?: string
  /**
   * A structured airway/vascular change carried with its clinical event.
   * The API applies this patch and the event under one case lock, so an
   * offline replay cannot leave the record and event log out of sync.
   * This is transport metadata, not a second clinical event.
   */
  intraopPatch?: Record<string, unknown>
  /** Where a tourniquet went on or came off (10.2.0): "lThigh", "rForearm", ... */
  site?: string
  /** The reading a complication from the vitals questions was logged from. */
  triggerReadingId?: string
  /** Jet ventilation (10.2.0): driving pressure in bar and rate per minute; FiO2 in fio2. */
  jetPressureBar?: number
  jetRate?: number
  /** A shock's energy in joules (10.1.0). */
  energyJ?: number
  /** A shock: synchronised (cardioversion) or not (defibrillation). */
  synchronized?: boolean
  /** The time was reconstructed, not charted as it happened (10.2.0): a dose given during an arrest and charted afterwards. */
  timeApproximate?: boolean
  /** The prompt or succession rule this answer belongs to. */
  answerFor?: string
  answerKind?: string
  /**
   * "not_now" is retained for ordinary questions; "dismissed" is the
   * definitive case-scoped answer for a succession prompt; "done" closes a
   * card or checklist so it no longer waits (10.2.0).
   */
  answer?: "not_now" | "dismissed" | "done"
}

export type ActiveInfusion = {
  infId: string
  name: string
  rate: string
  unit: string
  color: string
  concentration?: string
  formulation?: LocalAnaestheticFormulation
  route?: string
  drugId?: string
  atcCode?: string
  inn?: string
  allergyAck?: AllergyAck[]
  clinicalRuleKey?: string
  clinicalRuleVersion?: string
  clinicalRuleSourceIds?: string[]
  clinicalPresetId?: string
  clinicalPresetVersion?: number
  clinicalPresetScope?: "PLATFORM" | "INSTITUTION" | "USER"
  /** A target-controlled infusion: `rate` is the target (2026-10-18). */
  tciModel?: TciModel
  tciSite?: TciSite
  tciOpioids?: boolean
}

export type ActiveFluid = {
  fluidId: string
  name: string
  category?: string
  volume: string
  color: string
  fluidEntryMode: FluidEntryMode
  startTs: string
  bagVolumeMl?: number
  administeredVolumeMl?: number
  concentration?: string
  initialRate?: string
  rate?: string
  unit?: string
  rateChanges?: ActiveFluidRateChange[]
  clinicalRuleKey?: string
  clinicalRuleVersion?: string
  clinicalRuleSourceIds?: string[]
  clinicalPresetId?: string
  clinicalPresetVersion?: number
  clinicalPresetScope?: "PLATFORM" | "INSTITUTION" | "USER"
}

export type ActiveFluidRateChange = {
  ts: string
  rate: string
  unit: string
}

export type ActiveGasSettings = {
  fgf: number
  carrierGas: string | null
  fio2: number
  fiAir?: number
  fiN2O?: number
} | null

export type NumericText = number | string

/**
 * Which saved events a drawn item came from (1.4.9). An editor changes the
 * chart by changing these events -- never by rewriting the projection -- so
 * one edit moves exactly one thing.
 */
export type SegmentEventRefs = {
  startEventId?: string
  /** The stop event, when the item was stopped (or has a planned stop). */
  stopEventId?: string
  /**
   * The stop was entered ahead of its time, that time has come, and nobody has
   * said whether it really stopped (9.13.0). It counts as a stop until someone
   * answers; "still running" removes it.
   */
  stopUnconfirmed?: boolean
  /**
   * The stop was made by End case (the case ended with this item stopped).
   * Set by the projection from the stop event; an editor sets it on a bar it
   * stops at End case so the stop is written with that marker.
   */
  endCaseStop?: boolean
  /** 10.8.0: stopped on the record at the end, but it goes on after the case (to recovery or ICU). */
  continuesAfterEnd?: boolean
}

export type VitalsEntry = {
  /** The vital event this reading came from. */
  eventId?: string
  /** Filled by vitals autofill rather than typed by a clinician. */
  autoFilled?: boolean
  systolic?: number
  diastolic?: number
  heartRate?: number
  spO2?: number
  etco2?: number
  temp?: number
  /**
   * The monitors that read a number rather than only being switched on.
   *
   * Timed like every other vital, because the timing is the information: a BIS
   * that sat at 55 and one that dropped to 22 for twenty minutes are the same
   * case without it, and a train-of-four means one thing at incision and
   * another at extubation.
   *
   * cvp is always mmHg, whatever unit the clinician entered.
   */
  bis?: number
  tofRatio?: number
  cvp?: number
  // The arterial line reads its own pressure (10.2.0). systolic and diastolic above are the cuff (NIBP);
  // these four are stored beside them, never in place of them, and nibpMap is the cuff's mean.
  ibpSystolic?: number
  ibpDiastolic?: number
  ibpMap?: number
  nibpMap?: number
}

export type TimetableDrug = {
  /** The drug event this dose came from. */
  eventId?: string
  colIdx: number
  /** A bolus saved for a time still after "now" (or after the case end). */
  planned?: boolean
  name: string
  dose: string
  unit: string
  drugId?: string
  atcCode?: string
  inn?: string
  allergyAck?: AllergyAck[]
  /** The suggestion it was saved from (10.2.0). */
  suggestion?: string
  clinicalRuleKey?: string
  clinicalRuleVersion?: string
  clinicalRuleSourceIds?: string[]
  route?: string
  concentration?: string
  concentrationValue?: number
  concentrationUnit?: ConcentrationUnit
  formulation?: LocalAnaestheticFormulation
  calculationBasis?: "FLAT" | "TBW" | "IBW" | "BSA_M2"
  calculationWeightKg?: number
  calculationMethod?: string
  clinicalPresetId?: string
  clinicalPresetVersion?: number
  clinicalPresetScope?: "PLATFORM" | "INSTITUTION" | "USER"
}

/** One fluid's total as entered by hand: all of it given up to `ts`, whatever was calculated. */
export type TimetableFluidTotal = {
  eventId?: string
  ts: string
  name: string
  category?: string
  concentration?: string
  color?: string
  volumeMl: number
  /** Dated ahead: counts for nothing until its time passes. */
  planned?: boolean
}

export type TimetableFluid = SegmentEventRefs & {
  id: string
  name: string
  category?: string
  volume: string
  color: string
  startCol: number
  endCol: number
  stopped?: boolean
  /** Starts after "now" or after the case end: a planned marker, left out of every total. */
  planned?: boolean
  /** A stop saved for a time still in the future: shown as a marker, not yet applied. */
  plannedStopCol?: number
  fluidEntryMode?: FluidEntryMode
  startTs?: string
  endTs?: string
  bagVolumeMl?: number
  administeredVolumeMl?: number
  /** A volume given at once, drawn in its own cell. */
  bolus?: boolean
  /** Taken from the bag already hanging: shown, and not counted a second time. */
  fromRunningBag?: boolean
  concentration?: string
  rate?: NumericText
  unit?: string
  rateChanges?: TimetableFluidRateChange[]
  clinicalRuleKey?: string
  /** The suggestion it was saved from (10.2.0). */
  suggestion?: string
  clinicalRuleVersion?: string
  clinicalRuleSourceIds?: string[]
  clinicalPresetId?: string
  clinicalPresetVersion?: number
  clinicalPresetScope?: "PLATFORM" | "INSTITUTION" | "USER"
}

export type TimetableFluidRateChange = {
  eventId?: string
  col: number
  ts: string
  rate: NumericText
  unit: string
  /** Dated after the reading time: drawn as planned, applied to nothing yet. */
  planned?: boolean
}

export type TimetableRateChange = {
  eventId?: string
  col: number
  /** When the change was made; absent on charts saved before 9.12.3. */
  ts?: string
  /** Dated after the reading time: drawn as planned, applied to nothing yet. */
  planned?: boolean
  rate: NumericText
  unit: string
  concentration?: string
  /** The pump rate from this change on; see LogEvent.volumeRateMlPerHour. */
  volumeRateMlPerHour?: number
}

export type TimetableInfusion = SegmentEventRefs & {
  id: string
  name: string
  rate: NumericText
  unit: string
  startCol: number
  endCol: number
  /** Real start and stop (or read-through) instants; absent on charts saved before 9.12.3. */
  startTs?: string
  endTs?: string
  /**
   * The body-size basis in force when the infusion was started, recorded on
   * its start event (9.12.3). Totals use it rather than today's library, so a
   * later change to the library does not reach back into this infusion.
   */
  calculationBasis?: "FLAT" | "TBW" | "IBW" | "BSA_M2"
  /** The weight the dose and pump rates were worked out on, recorded at the start. */
  calculationWeightKg?: number
  /** The pump rate at the start; see LogEvent.volumeRateMlPerHour. */
  volumeRateMlPerHour?: number
  /** A target-controlled infusion; see LogEvent.tciModel. */
  tciModel?: TciModel
  tciSite?: TciSite
  tciOpioids?: boolean
  /** The pump's own total, entered on the stop. */
  pumpTotal?: number
  pumpTotalUnit?: PumpTotalUnit
  color: string
  stopped?: boolean
  /** Starts after "now" or after the case end: a planned marker, left out of every total. */
  planned?: boolean
  /** A stop saved for a time still in the future: shown as a marker, not yet applied. */
  plannedStopCol?: number
  concentration?: string
  formulation?: LocalAnaestheticFormulation
  route?: string
  drugId?: string
  atcCode?: string
  inn?: string
  allergyAck?: AllergyAck[]
  /** The suggestion it was saved from (10.2.0). */
  suggestion?: string
  rateChanges?: TimetableRateChange[]
  clinicalRuleKey?: string
  clinicalRuleVersion?: string
  clinicalRuleSourceIds?: string[]
  clinicalPresetId?: string
  clinicalPresetVersion?: number
  clinicalPresetScope?: "PLATFORM" | "INSTITUTION" | "USER"
}

/**
 * A new concentration of an agent already running: another agent_start of the
 * same agent, as the phone writes it (10.0.0). Before, the chart kept only the
 * last value, so 2% then 1.5% then 1% read as one bar at 1%.
 */
export type AgentPercentChange = {
  eventId?: string
  col: number
  ts?: string
  /** Dated after the reading time: drawn as planned, applied to nothing yet. */
  planned?: boolean
  percent: number
}

export type AgentSegment = SegmentEventRefs & {
  /** When it was stopped, by its stop event (10.19.2). */
  endTs?: string
  name: string
  color?: string
  startCol: number
  endCol: number
  n2o?: number
  /** The concentration it was started at; later ones are in percentChanges. */
  percent?: number
  percentChanges?: AgentPercentChange[]
  stopped?: boolean
  /** Starts after "now" or after the case end: a planned marker, left out of every total. */
  planned?: boolean
  /** A stop saved for a time still in the future: shown as a marker, not yet applied. */
  plannedStopCol?: number
}

export type ClinicalEvent = {
  /** The clinical_event this marker came from. */
  eventId?: string
  colIdx: number
  /** An event saved for a time still after "now" (or after the case end). */
  planned?: boolean
  label: string
  color: string
  /** Provenance of a suggestion that charted this marker. */
  suggestion?: string
  /**
   * 10.1.0: the marker of a complication or a shock, drawn in the same lane.
   * Absent on an ordinary clinical event.
   */
  kind?: "complication" | "defibrillation"
  /** A shock: its energy and synchronisation, shown beside the label. */
  energyJ?: number
  synchronized?: boolean
  /** A complication episode: the column it ended in (absent while open, or for a moment). */
  endColIdx?: number
  /** Where on the body (10.2.0): a tourniquet's limb. */
  site?: string
}

export type GasSettingsChange = {
  eventId?: string
  col: number
  /** Dated after the reading time: drawn as planned, applied to nothing yet. */
  planned?: boolean
  fgf: number
  carrierGas: string | null
  fio2: number
  fiAir?: number
  fiN2O?: number
  /** The suggestion it was saved from (10.2.0), e.g. "card:Hypoxia / desaturation:oxygen". */
  suggestion?: string
}

export type GasSettingsSegment = SegmentEventRefs & {
  /** When it was stopped, by its stop event (10.19.2). */
  endTs?: string
  id: string
  startCol: number
  endCol: number
  stopped?: boolean
  /** Starts after "now" or after the case end: a planned marker, left out of every total. */
  planned?: boolean
  /** A stop saved for a time still in the future: shown as a marker, not yet applied. */
  plannedStopCol?: number
  fgf: number
  carrierGas: string | null
  fio2: number
  fiAir?: number
  fiN2O?: number
  /** The suggestion the run was started from (10.2.0). */
  suggestion?: string
  settingsChanges?: GasSettingsChange[]
}

export type JetSettingsChange = {
  eventId?: string
  col: number
  planned?: boolean
  pressureBar: number
  rate: number
  fio2: number
}

/** A run of jet ventilation (10.2.0), drawn as its own lane like the gas settings. */
export type JetSegment = SegmentEventRefs & {
  /** When it was stopped, by its stop event (10.19.2). */
  endTs?: string
  id: string
  startCol: number
  endCol: number
  stopped?: boolean
  planned?: boolean
  plannedStopCol?: number
  pressureBar: number
  rate: number
  fio2: number
  settingsChanges?: JetSettingsChange[]
}

export type TimetableData = {
  vitals: VitalsEntry[]
  drugs: TimetableDrug[]
  fluids: TimetableFluid[]
  /** Totals entered by hand, one per fluid at most. */
  fluidTotals?: TimetableFluidTotal[]
  agents: AgentSegment[]
  infusions: TimetableInfusion[]
  gasSettings?: GasSettingsSegment[]
  jetSettings?: JetSegment[]
  clinicalEvents?: ClinicalEvent[]
  positions?: PositionSegment[]
  phases?: PhaseSegment[]
}

export type LegacyKeyEvents = Partial<TimetableData> & {
  log?: LogEvent[]
}

const EVENT_TYPES = new Set<EventType>([
  "drug",
  "vital",
  "clinical_event",
  "infusion_start",
  "infusion_rate",
  "infusion_stop",
  "fluid_start",
  "fluid_rate",
  "fluid_end",
  "fluid_total",
  "agent_start",
  "agent_stop",
  "gas_start",
  "gas_change",
  "gas_stop",
  "jet_start",
  "jet_change",
  "jet_stop",
  "position_change",
  "phase_change",
  "complication",
  "defibrillation",
  "prompt_answer",
])

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function optionalString(record: Record<string, unknown>, key: string): string | undefined {
  return typeof record[key] === "string" ? record[key] : undefined
}

function optionalNumber(record: Record<string, unknown>, key: string): number | undefined {
  const value = record[key]
  return typeof value === "number" && Number.isFinite(value) ? value : undefined
}

function requiredString(record: Record<string, unknown>, key: string): string | null {
  const value = optionalString(record, key)
  return value !== undefined && value.length > 0 ? value : null
}

function requiredNumber(record: Record<string, unknown>, key: string): number | null {
  return optionalNumber(record, key) ?? null
}

function numericText(value: unknown): NumericText | null {
  if (typeof value === "number" && Number.isFinite(value)) return value
  if (typeof value === "string" && value.length > 0) return value
  return null
}

function optionalBoolean(record: Record<string, unknown>, key: string): boolean | undefined {
  return typeof record[key] === "boolean" ? record[key] : undefined
}

function parseArray<T>(value: unknown, parser: (item: unknown) => T | null): T[] {
  if (!Array.isArray(value)) return []
  return value.map(parser).filter((item): item is T => item !== null)
}

export function parseLogEvent(value: unknown): LogEvent | null {
  if (!isRecord(value)) return null
  const { id, ts, type } = value
  if (typeof id !== "string" || typeof ts !== "string" || typeof type !== "string") return null
  const canonicalType = type === "event" ? "clinical_event" : type
  if (!EVENT_TYPES.has(canonicalType as EventType)) return null

  const event: LogEvent = {
    id,
    ts,
    type: canonicalType as EventType,
  }
  const stringFields = [
    "name", "unit", "category", "color", "label", "value", "infId",
    "fluidId", "drugRoute", "concentration", "atcCode",
    "drugId", "inn", "clinicalRuleKey", "clinicalRuleVersion", "calculationMethod",
    "clinicalPresetId", "triggerReadingId", "answerFor", "answerKind",
    "suggestion", "clinicalRelation", "sourceEventId", "site",
  ] as const
  for (const key of stringFields) {
    const parsed = optionalString(value, key)
    if (parsed !== undefined) event[key] = parsed
  }
  const allergyAck = parseAllergyAck(value.allergyAck)
  if (allergyAck) event.allergyAck = allergyAck
  const numberFields = [
    "systolic", "diastolic", "heartRate", "spO2", "etco2", "temp",
    "bis", "tofRatio", "cvp", "ibpSystolic", "ibpDiastolic", "ibpMap", "nibpMap",
    "fgf", "fio2", "fiAir", "fiN2O", "sequence", "concentrationValue",
    "calculationWeightKg", "clinicalPresetVersion",
    "bagVolumeMl", "administeredVolumeMl", "volumeRateMlPerHour", "pumpTotal", "energyJ",
    "jetPressureBar", "jetRate",
  ] as const
  for (const key of numberFields) {
    const parsed = optionalNumber(value, key)
    if (parsed !== undefined) event[key] = parsed
  }
  if (value.carrierGas === null || typeof value.carrierGas === "string") {
    event.carrierGas = value.carrierGas
  }
  if (typeof value.recordedAt === "string" && Number.isFinite(Date.parse(value.recordedAt))) {
    event.recordedAt = value.recordedAt
  }
  // Dropped here until 10.18.0: once a chart was read back, a copied reading looked measured.
  if (value.autoFilled === true) event.autoFilled = true
  if (value.bolus === true) event.bolus = true
  if (value.fromRunningBag === true) event.fromRunningBag = true
  if (value.stopConfirmed === true) event.stopConfirmed = true
  if (value.continuesAfterEnd === true) event.continuesAfterEnd = true
  if (typeof value.endTs === "string" && Number.isFinite(Date.parse(value.endTs))) event.endTs = value.endTs
  if (value.complicationSource === "timeline" || value.complicationSource === "vitals"
    || value.complicationSource === "readings" || value.complicationSource === "suggestion") event.complicationSource = value.complicationSource
  if (typeof value.synchronized === "boolean") event.synchronized = value.synchronized
  if (value.timeApproximate === true) event.timeApproximate = true
  if (value.answer === "not_now" || value.answer === "dismissed" || value.answer === "done") event.answer = value.answer
  if (TCI_MODELS.includes(value.tciModel as TciModel)) event.tciModel = value.tciModel as TciModel
  if (TCI_SITES.includes(value.tciSite as TciSite)) event.tciSite = value.tciSite as TciSite
  if (typeof value.tciOpioids === "boolean") event.tciOpioids = value.tciOpioids
  if (PUMP_TOTAL_UNITS.includes(value.pumpTotalUnit as PumpTotalUnit)) event.pumpTotalUnit = value.pumpTotalUnit as PumpTotalUnit
  for (const key of ["dose", "rate", "volume"] as const) {
    const parsed = numericText(value[key])
    if (parsed !== null) event[key] = String(parsed)
  }
  if (
    value.concentrationUnit === "PERCENT"
    || value.concentrationUnit === "MCG_PER_ML"
    || value.concentrationUnit === "MG_PER_ML"
    || value.concentrationUnit === "IU_PER_ML"
    || value.concentrationUnit === "MMOL_PER_ML"
    || value.concentrationUnit === "MEQ_PER_ML"
  ) event.concentrationUnit = value.concentrationUnit
  if (
    value.formulation === "HYPOBARIC"
    || value.formulation === "ISOBARIC"
    || value.formulation === "HYPERBARIC"
  ) event.formulation = value.formulation
  if (
    value.calculationBasis === "FLAT"
    || value.calculationBasis === "TBW"
    || value.calculationBasis === "IBW"
    || value.calculationBasis === "BSA_M2"
  ) event.calculationBasis = value.calculationBasis
  if (Array.isArray(value.clinicalRuleSourceIds) && value.clinicalRuleSourceIds.every(item => typeof item === "string")) {
    event.clinicalRuleSourceIds = [...value.clinicalRuleSourceIds]
  }
  if (
    value.clinicalPresetScope === "PLATFORM"
    || value.clinicalPresetScope === "INSTITUTION"
    || value.clinicalPresetScope === "USER"
  ) event.clinicalPresetScope = value.clinicalPresetScope
  if (value.syncStatus === "pending" || value.syncStatus === "failed") {
    event.syncStatus = value.syncStatus
  }
  if (value.fluidEntryMode === "VOLUME" || value.fluidEntryMode === "RATE") {
    event.fluidEntryMode = value.fluidEntryMode
  }
  return event
}

export function parseLogEvents(value: unknown): LogEvent[] {
  return parseArray(value, parseLogEvent)
}

function parseVitalsEntry(value: unknown): VitalsEntry | null {
  if (!isRecord(value)) return null
  const result: VitalsEntry = {}
  const fields = ["systolic", "diastolic", "heartRate", "spO2", "etco2", "temp", "bis", "tofRatio", "cvp", "ibpSystolic", "ibpDiastolic", "ibpMap", "nibpMap"] as const
  for (const key of fields) {
    const parsed = optionalNumber(value, key)
    if (parsed !== undefined) result[key] = parsed
  }
  return result
}

function parseTimetableDrug(value: unknown): TimetableDrug | null {
  if (!isRecord(value)) return null
  const colIdx = requiredNumber(value, "colIdx")
  const name = requiredString(value, "name")
  const dose = numericText(value.dose)
  const unit = requiredString(value, "unit")
  if (colIdx === null || name === null || dose === null || unit === null) return null
  return {
    colIdx,
    name,
    dose: String(dose),
    unit,
    ...optionalIdentity(value),
    ...(optionalString(value, "route") !== undefined ? { route: optionalString(value, "route") } : {}),
    ...(optionalString(value, "concentration") !== undefined ? { concentration: optionalString(value, "concentration") } : {}),
    ...(optionalNumber(value, "concentrationValue") !== undefined ? { concentrationValue: optionalNumber(value, "concentrationValue") } : {}),
    ...(value.concentrationUnit === "PERCENT"
      || value.concentrationUnit === "MCG_PER_ML"
      || value.concentrationUnit === "MG_PER_ML"
      || value.concentrationUnit === "IU_PER_ML"
      || value.concentrationUnit === "MMOL_PER_ML"
      || value.concentrationUnit === "MEQ_PER_ML"
      ? { concentrationUnit: value.concentrationUnit }
      : {}),
    ...(value.formulation === "HYPOBARIC"
      || value.formulation === "ISOBARIC"
      || value.formulation === "HYPERBARIC"
      ? { formulation: value.formulation }
      : {}),
    ...(value.calculationBasis === "FLAT"
      || value.calculationBasis === "TBW"
      || value.calculationBasis === "IBW"
      || value.calculationBasis === "BSA_M2"
      ? { calculationBasis: value.calculationBasis }
      : {}),
    ...(optionalNumber(value, "calculationWeightKg") !== undefined ? { calculationWeightKg: optionalNumber(value, "calculationWeightKg") } : {}),
    ...(optionalNumber(value, "volumeRateMlPerHour") !== undefined ? { volumeRateMlPerHour: optionalNumber(value, "volumeRateMlPerHour") } : {}),
    ...(optionalString(value, "calculationMethod") !== undefined ? { calculationMethod: optionalString(value, "calculationMethod") } : {}),
    ...(optionalString(value, "clinicalRuleKey") !== undefined ? { clinicalRuleKey: optionalString(value, "clinicalRuleKey") } : {}),
    ...(optionalString(value, "clinicalRuleVersion") !== undefined ? { clinicalRuleVersion: optionalString(value, "clinicalRuleVersion") } : {}),
    ...(optionalString(value, "clinicalPresetId") !== undefined ? { clinicalPresetId: optionalString(value, "clinicalPresetId") } : {}),
    ...(optionalNumber(value, "clinicalPresetVersion") !== undefined ? { clinicalPresetVersion: optionalNumber(value, "clinicalPresetVersion") } : {}),
    ...(value.clinicalPresetScope === "PLATFORM"
      || value.clinicalPresetScope === "INSTITUTION"
      || value.clinicalPresetScope === "USER"
      ? { clinicalPresetScope: value.clinicalPresetScope }
      : {}),
    ...(Array.isArray(value.clinicalRuleSourceIds) && value.clinicalRuleSourceIds.every(item => typeof item === "string")
      ? { clinicalRuleSourceIds: [...value.clinicalRuleSourceIds] as string[] }
      : {}),
  }
}

function parseAllergyAck(value: unknown): AllergyAck[] | undefined {
  if (!Array.isArray(value)) return undefined
  const acks = value.flatMap((item): AllergyAck[] => {
    if (!isRecord(item) || typeof item.allergy !== "string") return []
    const level = item.level
    if (level !== "same_substance" && level !== "same_class" && level !== "cross_reaction") return []
    return [{ allergy: item.allergy, level }]
  })
  return acks.length > 0 ? acks : undefined
}

function optionalIdentity(record: Record<string, unknown>) {
  const allergyAck = parseAllergyAck(record.allergyAck)
  return {
    ...(allergyAck ? { allergyAck } : {}),
    ...(optionalString(record, "drugId") !== undefined ? { drugId: optionalString(record, "drugId") } : {}),
    ...(optionalString(record, "atcCode") !== undefined ? { atcCode: optionalString(record, "atcCode") } : {}),
    ...(optionalString(record, "inn") !== undefined ? { inn: optionalString(record, "inn") } : {}),
  }
}

function parseTimetableFluidTotal(value: unknown): TimetableFluidTotal | null {
  if (!isRecord(value)) return null
  const name = requiredString(value, "name")
  const ts = requiredString(value, "ts")
  const volumeMl = requiredNumber(value, "volumeMl")
  if (name === null || ts === null || volumeMl === null) return null
  return {
    name, ts, volumeMl,
    ...(optionalString(value, "eventId") !== undefined ? { eventId: optionalString(value, "eventId") } : {}),
    ...(optionalString(value, "category") !== undefined ? { category: optionalString(value, "category") } : {}),
    ...(optionalString(value, "concentration") !== undefined ? { concentration: optionalString(value, "concentration") } : {}),
    ...(optionalString(value, "color") !== undefined ? { color: optionalString(value, "color") } : {}),
    ...(value.planned === true ? { planned: true } : {}),
  }
}

function parseTimetableFluid(value: unknown): TimetableFluid | null {
  if (!isRecord(value)) return null
  const id = requiredString(value, "id")
  const name = requiredString(value, "name")
  const volume = numericText(value.volume)
  const startCol = requiredNumber(value, "startCol")
  const endCol = requiredNumber(value, "endCol")
  if (id === null || name === null || volume === null || startCol === null || endCol === null) return null
  return {
    id,
    name,
    volume: String(volume),
    color: optionalString(value, "color") ?? "#38bdf8",
    startCol,
    endCol,
    ...(optionalString(value, "category") !== undefined ? { category: optionalString(value, "category") } : {}),
    ...(optionalBoolean(value, "stopped") !== undefined ? { stopped: optionalBoolean(value, "stopped") } : {}),
    ...(value.fluidEntryMode === "VOLUME" || value.fluidEntryMode === "RATE"
      ? { fluidEntryMode: value.fluidEntryMode }
      : {}),
    ...(optionalString(value, "startTs") !== undefined ? { startTs: optionalString(value, "startTs") } : {}),
    ...(optionalString(value, "endTs") !== undefined ? { endTs: optionalString(value, "endTs") } : {}),
    ...(optionalNumber(value, "bagVolumeMl") !== undefined ? { bagVolumeMl: optionalNumber(value, "bagVolumeMl") } : {}),
    ...(optionalNumber(value, "administeredVolumeMl") !== undefined
      ? { administeredVolumeMl: optionalNumber(value, "administeredVolumeMl") }
      : {}),
    ...(value.bolus === true ? { bolus: true } : {}),
    ...(value.fromRunningBag === true ? { fromRunningBag: true } : {}),
    ...(optionalString(value, "concentration") !== undefined
      ? { concentration: optionalString(value, "concentration") }
      : {}),
    ...(numericText(value.rate) !== null ? { rate: numericText(value.rate) ?? undefined } : {}),
    ...(optionalString(value, "unit") !== undefined ? { unit: optionalString(value, "unit") } : {}),
    ...(Array.isArray(value.rateChanges)
      ? { rateChanges: parseArray(value.rateChanges, parseTimetableFluidRateChange) }
      : {}),
    ...(optionalString(value, "clinicalRuleKey") !== undefined ? { clinicalRuleKey: optionalString(value, "clinicalRuleKey") } : {}),
    ...(optionalString(value, "clinicalRuleVersion") !== undefined ? { clinicalRuleVersion: optionalString(value, "clinicalRuleVersion") } : {}),
    ...(Array.isArray(value.clinicalRuleSourceIds) && value.clinicalRuleSourceIds.every(item => typeof item === "string")
      ? { clinicalRuleSourceIds: [...value.clinicalRuleSourceIds] as string[] }
      : {}),
    ...(optionalString(value, "clinicalPresetId") !== undefined ? { clinicalPresetId: optionalString(value, "clinicalPresetId") } : {}),
    ...(optionalNumber(value, "clinicalPresetVersion") !== undefined ? { clinicalPresetVersion: optionalNumber(value, "clinicalPresetVersion") } : {}),
    ...(value.clinicalPresetScope === "PLATFORM"
      || value.clinicalPresetScope === "INSTITUTION"
      || value.clinicalPresetScope === "USER"
      ? { clinicalPresetScope: value.clinicalPresetScope }
      : {}),
  }
}

function parseTimetableFluidRateChange(value: unknown): TimetableFluidRateChange | null {
  if (!isRecord(value)) return null
  const col = requiredNumber(value, "col")
  const ts = requiredString(value, "ts")
  const rate = numericText(value.rate)
  const unit = requiredString(value, "unit")
  if (col === null || ts === null || rate === null || unit === null) return null
  return {
    col, ts, rate, unit,
    ...(optionalString(value, "eventId") !== undefined ? { eventId: optionalString(value, "eventId") } : {}),
    ...(value.planned === true ? { planned: true } : {}),
  }
}

function parseTimetableRateChange(value: unknown): TimetableRateChange | null {
  if (!isRecord(value)) return null
  const col = requiredNumber(value, "col")
  const rate = numericText(value.rate)
  const unit = requiredString(value, "unit")
  if (col === null || rate === null || unit === null) return null
  return {
    col,
    rate,
    unit,
    ...(optionalString(value, "concentration") !== undefined
      ? { concentration: optionalString(value, "concentration") }
      : {}),
    ...(optionalString(value, "eventId") !== undefined ? { eventId: optionalString(value, "eventId") } : {}),
    ...(optionalString(value, "ts") !== undefined ? { ts: optionalString(value, "ts") } : {}),
    ...(value.planned === true ? { planned: true } : {}),
  }
}

function parseTimetableInfusion(value: unknown): TimetableInfusion | null {
  if (!isRecord(value)) return null
  const id = requiredString(value, "id")
  const name = requiredString(value, "name")
  const rate = numericText(value.rate)
  const unit = requiredString(value, "unit")
  const startCol = requiredNumber(value, "startCol")
  const endCol = requiredNumber(value, "endCol")
  if (id === null || name === null || rate === null || unit === null || startCol === null || endCol === null) {
    return null
  }
  return {
    id,
    name,
    rate,
    unit,
    startCol,
    endCol,
    color: optionalString(value, "color") ?? "#3b82f6",
    ...optionalIdentity(value),
    ...(optionalBoolean(value, "stopped") !== undefined ? { stopped: optionalBoolean(value, "stopped") } : {}),
    ...(TCI_MODELS.includes(value.tciModel as TciModel) ? { tciModel: value.tciModel as TciModel } : {}),
    ...(TCI_SITES.includes(value.tciSite as TciSite) ? { tciSite: value.tciSite as TciSite } : {}),
    ...(optionalBoolean(value, "tciOpioids") !== undefined ? { tciOpioids: optionalBoolean(value, "tciOpioids") } : {}),
    ...(optionalNumber(value, "pumpTotal") !== undefined ? { pumpTotal: optionalNumber(value, "pumpTotal") } : {}),
    ...(PUMP_TOTAL_UNITS.includes(value.pumpTotalUnit as PumpTotalUnit) ? { pumpTotalUnit: value.pumpTotalUnit as PumpTotalUnit } : {}),
    ...(optionalString(value, "concentration") !== undefined
      ? { concentration: optionalString(value, "concentration") }
      : {}),
    ...(value.formulation === "HYPOBARIC"
      || value.formulation === "ISOBARIC"
      || value.formulation === "HYPERBARIC"
      ? { formulation: value.formulation }
      : {}),
    ...(optionalString(value, "route") !== undefined ? { route: optionalString(value, "route") } : {}),
    ...(optionalString(value, "clinicalRuleKey") !== undefined ? { clinicalRuleKey: optionalString(value, "clinicalRuleKey") } : {}),
    ...(optionalString(value, "clinicalRuleVersion") !== undefined ? { clinicalRuleVersion: optionalString(value, "clinicalRuleVersion") } : {}),
    ...(Array.isArray(value.clinicalRuleSourceIds) && value.clinicalRuleSourceIds.every(item => typeof item === "string")
      ? { clinicalRuleSourceIds: [...value.clinicalRuleSourceIds] as string[] }
      : {}),
    ...(optionalString(value, "clinicalPresetId") !== undefined ? { clinicalPresetId: optionalString(value, "clinicalPresetId") } : {}),
    ...(optionalNumber(value, "clinicalPresetVersion") !== undefined ? { clinicalPresetVersion: optionalNumber(value, "clinicalPresetVersion") } : {}),
    ...(value.clinicalPresetScope === "PLATFORM"
      || value.clinicalPresetScope === "INSTITUTION"
      || value.clinicalPresetScope === "USER"
      ? { clinicalPresetScope: value.clinicalPresetScope }
      : {}),
    ...(Array.isArray(value.rateChanges)
      ? { rateChanges: parseArray(value.rateChanges, parseTimetableRateChange) }
      : {}),
    ...(optionalString(value, "startTs") !== undefined ? { startTs: optionalString(value, "startTs") } : {}),
    ...(optionalString(value, "endTs") !== undefined ? { endTs: optionalString(value, "endTs") } : {}),
    ...(value.calculationBasis === "FLAT"
      || value.calculationBasis === "TBW"
      || value.calculationBasis === "IBW"
      || value.calculationBasis === "BSA_M2"
      ? { calculationBasis: value.calculationBasis }
      : {}),
    ...(value.planned === true ? { planned: true } : {}),
    ...(optionalNumber(value, "plannedStopCol") !== undefined ? { plannedStopCol: optionalNumber(value, "plannedStopCol") } : {}),
    ...segmentRefs(value),
  }
}

/** The links from a drawn item back to the events it came from. */
function segmentRefs(value: Record<string, unknown>): SegmentEventRefs {
  return {
    ...(optionalString(value, "startEventId") !== undefined ? { startEventId: optionalString(value, "startEventId") } : {}),
    ...(optionalString(value, "stopEventId") !== undefined ? { stopEventId: optionalString(value, "stopEventId") } : {}),
    ...(value.endCaseStop === true ? { endCaseStop: true } : {}),
    ...(value.stopUnconfirmed === true ? { stopUnconfirmed: true } : {}),
  }
}

function parseAgentSegment(value: unknown): AgentSegment | null {
  if (!isRecord(value)) return null
  const name = requiredString(value, "name")
  const startCol = requiredNumber(value, "startCol")
  const endCol = requiredNumber(value, "endCol")
  if (name === null || startCol === null || endCol === null) return null
  return {
    name,
    startCol,
    endCol,
    ...(optionalString(value, "color") !== undefined ? { color: optionalString(value, "color") } : {}),
    ...(optionalNumber(value, "n2o") !== undefined ? { n2o: optionalNumber(value, "n2o") } : {}),
    ...(optionalNumber(value, "percent") !== undefined ? { percent: optionalNumber(value, "percent") } : {}),
    ...(Array.isArray(value.percentChanges)
      ? { percentChanges: parseArray(value.percentChanges, parseAgentPercentChange) }
      : {}),
    ...(optionalBoolean(value, "stopped") !== undefined ? { stopped: optionalBoolean(value, "stopped") } : {}),
  }
}

function parseAgentPercentChange(value: unknown): AgentPercentChange | null {
  if (!isRecord(value)) return null
  const col = requiredNumber(value, "col")
  const percent = requiredNumber(value, "percent")
  if (col === null || percent === null) return null
  return {
    col,
    percent,
    ...(optionalString(value, "eventId") !== undefined ? { eventId: optionalString(value, "eventId") } : {}),
    ...(optionalString(value, "ts") !== undefined ? { ts: optionalString(value, "ts") } : {}),
    ...(value.planned === true ? { planned: true } : {}),
  }
}

function parseClinicalEvent(value: unknown): ClinicalEvent | null {
  if (!isRecord(value)) return null
  const colIdx = requiredNumber(value, "colIdx")
  const label = requiredString(value, "label")
  if (colIdx === null || label === null) return null
  const suggestion = optionalString(value, "suggestion")
  return { colIdx, label, color: optionalString(value, "color") ?? "#ef4444", ...(suggestion ? { suggestion } : {}) }
}

function parseGasSettingsChange(value: unknown): GasSettingsChange | null {
  if (!isRecord(value)) return null
  const col = requiredNumber(value, "col")
  const fgf = requiredNumber(value, "fgf")
  const fio2 = requiredNumber(value, "fio2")
  if (col === null || fgf === null || fio2 === null) return null
  return {
    col,
    fgf,
    carrierGas: value.carrierGas === null || typeof value.carrierGas === "string" ? value.carrierGas : null,
    fio2,
    ...(optionalNumber(value, "fiAir") !== undefined ? { fiAir: optionalNumber(value, "fiAir") } : {}),
    ...(optionalNumber(value, "fiN2O") !== undefined ? { fiN2O: optionalNumber(value, "fiN2O") } : {}),
    ...(optionalString(value, "suggestion") ? { suggestion: optionalString(value, "suggestion") } : {}),
  }
}

function parseGasSettingsSegment(value: unknown): GasSettingsSegment | null {
  if (!isRecord(value)) return null
  const id = requiredString(value, "id")
  const startCol = requiredNumber(value, "startCol")
  const endCol = requiredNumber(value, "endCol")
  const fgf = requiredNumber(value, "fgf")
  const fio2 = requiredNumber(value, "fio2")
  if (id === null || startCol === null || endCol === null || fgf === null || fio2 === null) return null
  return {
    id,
    startCol,
    endCol,
    fgf,
    carrierGas: value.carrierGas === null || typeof value.carrierGas === "string" ? value.carrierGas : null,
    fio2,
    ...(optionalBoolean(value, "stopped") !== undefined ? { stopped: optionalBoolean(value, "stopped") } : {}),
    ...(optionalNumber(value, "fiAir") !== undefined ? { fiAir: optionalNumber(value, "fiAir") } : {}),
    ...(optionalNumber(value, "fiN2O") !== undefined ? { fiN2O: optionalNumber(value, "fiN2O") } : {}),
    ...(optionalString(value, "suggestion") ? { suggestion: optionalString(value, "suggestion") } : {}),
    ...(Array.isArray(value.settingsChanges)
      ? { settingsChanges: parseArray(value.settingsChanges, parseGasSettingsChange) }
      : {}),
  }
}

function parsePositionSegment(value: unknown): PositionSegment | null {
  if (!isRecord(value)) return null
  const position = requiredString(value, "position")
  const startCol = requiredNumber(value, "startCol")
  const endCol = requiredNumber(value, "endCol")
  return position !== null && startCol !== null && endCol !== null ? { position, startCol, endCol } : null
}

function parsePhaseSegment(value: unknown): PhaseSegment | null {
  if (!isRecord(value)) return null
  const phase = requiredString(value, "phase")
  const startCol = requiredNumber(value, "startCol")
  const endCol = requiredNumber(value, "endCol")
  return phase !== null && startCol !== null && endCol !== null ? { phase, startCol, endCol } : null
}

export function parseLegacyKeyEvents(value: unknown): LegacyKeyEvents {
  if (!isRecord(value)) return {}
  return {
    ...(Array.isArray(value.vitals)
      ? { vitals: value.vitals.map(item => parseVitalsEntry(item) ?? {}) }
      : {}),
    ...(Array.isArray(value.drugs) ? { drugs: parseArray(value.drugs, parseTimetableDrug) } : {}),
    ...(Array.isArray(value.fluids) ? { fluids: parseArray(value.fluids, parseTimetableFluid) } : {}),
    ...(Array.isArray(value.fluidTotals) ? { fluidTotals: parseArray(value.fluidTotals, parseTimetableFluidTotal) } : {}),
    ...(Array.isArray(value.agents) ? { agents: parseArray(value.agents, parseAgentSegment) } : {}),
    ...(Array.isArray(value.infusions) ? { infusions: parseArray(value.infusions, parseTimetableInfusion) } : {}),
    ...(Array.isArray(value.gasSettings)
      ? { gasSettings: parseArray(value.gasSettings, parseGasSettingsSegment) }
      : {}),
    ...(Array.isArray(value.clinicalEvents)
      ? { clinicalEvents: parseArray(value.clinicalEvents, parseClinicalEvent) }
      : {}),
    ...(Array.isArray(value.positions) ? { positions: parseArray(value.positions, parsePositionSegment) } : {}),
    ...(Array.isArray(value.phases) ? { phases: parseArray(value.phases, parsePhaseSegment) } : {}),
    ...(Array.isArray(value.log) ? { log: parseLogEvents(value.log) } : {}),
  }
}
