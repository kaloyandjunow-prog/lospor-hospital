import type { TimetableData, VitalsEntry } from "../intraop-types"
import { INTRAOP_COLUMN_MINUTES } from "../intraop-engine"
import { durationMinutesBetween } from "../intraop-time"
import { calculateDeliveredFluidTotals, calcInfusionTotal } from "../intraop-totals"
import { idealBodyWeightKg } from "../dosing"
import { hypotensionBandFor, type IndicatorConfig } from "./config"
import { morphineEquivalents, opioidFactorFor, type OpioidDose } from "./opioids"
import { gasFootprint } from "./volatile"

/**
 * One case's contribution to the unit indicators (10.0.0), worked out once
 * from its record and kept until the case or the thresholds change. Plain
 * numbers and flags only: no free text, no identifiers beyond the theatre and
 * the anaesthesiologist the ward figures are grouped by.
 */
export const CASE_SUMMARY_VERSION = 6

export type CaseIndicatorSummary = {
  v: number
  startedAt: string
  endedAt: string | null
  durationMin: number | null
  /** Day of the week (0 Sunday) and hour, in the case's own timezone. */
  weekday: number
  hour: number
  /** The calendar day it started (YYYY-MM-DD), in the case's own timezone (10.10; absent before version 4). */
  day?: string
  mode: "ADULT" | "PEDIATRIC"
  ageBand: string | null
  ageYears: number | null
  asa: string | null
  procedure: string | null
  techniques: string[]
  apfel: number | null

  /** Minutes of the case covered by a blood pressure reading, and those below the band's threshold. */
  bpCoveredMin: number
  hypotensionMin: number
  spo2CoveredMin: number
  desaturationMin: number
  lowestTemp: number | null
  hypothermia: boolean | null

  /** Parenteral morphine equivalents (mg); null when no opioid was given. */
  morphineMg: number | null
  morphineMgPerKg: number | null
  neuraxialOpioid: boolean
  opioidsUnconverted: string[]
  drugs: string[]
  infusions: string[]
  sugammadex: boolean
  neostigmine: boolean
  /** Propofol infusion with no volatile agent. */
  tiva: boolean
  volatile: boolean
  antiemetics: number

  crystalloidMl: number
  crystalloidMlPerKgH: number | null
  colloidMl: number
  bloodMl: number
  transfused: boolean

  co2eKg: number | null
  agents: string[]
  nitrousOxide: boolean

  airwayDevice: string | null
  videoLaryngoscope: boolean
  cormackLehane: string | null
  airwayComplication: boolean

  complications: string[]

  painScale: "NRS" | "FLACC" | "NIPS" | "FPS_R" | null
  painScore: number | null
  painAboveThreshold: boolean | null
  ponv: boolean | null
  paedScore: number | null
  emergenceDelirium: boolean | null
  /** The recovery score and its scale: Aldrete (0-10) for adults, Steward (0-6) for children. */
  recoveryScore: number | null
  recoveryScale: "ALDRETE" | "STEWARD" | null
  disposition: string | null

  status: string
  finalizedLagMin: number | null
  autoEnded: boolean
  missing: string[]
}

export type CaseIndicatorInput = {
  status: string
  clinicalMode: "ADULT" | "PEDIATRIC"
  startedAt: Date
  endedAt: Date | null
  timezone: string | null
  finalizedAt: Date | null
  autoEndedAt: Date | null
  ageDays: number | null
  sex: string | null
  weightKg: number | null
  heightCm: number | null
  asa: string | null
  apfel: number | null
  procedure: string | null
  techniques: string[]
  airwayDevice: string | null
  airwayTools: string[]
  cormackLehane: string | null
  complications: string[]
  postop: {
    painNRS: number | null
    flaccTotal: number | null
    nipsTotal: number | null
    fpsrScore: number | null
    ponv: boolean | null
    paedScore: number | null
    aldreteTotal: number | null
    stewardTotal: number | null
    temperature: number | null
    disposition: string | null
  } | null
  timetable: TimetableData
  /** Finalisation issue codes, for a case not yet finalised. */
  missing: string[]
}

const ANTIEMETICS = /ondansetron|granisetron|tropisetron|palonosetron|dexamethasone|droperidol|haloperidol|metoclopramide|dimenhydrinate|cyclizine|aprepitant|fosaprepitant|promethazine|scopolamine|hyoscine|amisulpride/i
const AIRWAY_COMPLICATIONS = /laryngospasm|bronchospasm|aspiration|hypoxia|desaturation/i

const NOTHING_HAPPENED = /^(няма|не|без|none|no|nil|n\/?a|[-–—]|б\.? ?о\.?|без особености|гладко|гладко протичане|неусложнен[оа]?|неусложнен[оа]? (ход|протичане|анестезия|интервенция)|uneventful|uncomplicated|(uncomplicated|uneventful) (course|anaesthetic|anesthetic|anaesthesia|anesthesia|procedure|case)|(хемодинамично )?стабил(ен|на|но)( пациент(ка)?)?|(стабилна хемодинамика|хемодинамиката? (е )?стабилна)|(haemo|hemo)dynamically stable|stable (haemo|hemo)dynamics|stable)$/
const NO_COMPLICATIONS = /^(няма|без|не са|не се|no|nil|none|without)\s(?!.*(?:^|\s)(но|после|след|освен|but|except|then|until|до)(?:\s|$)).*(усложнени|инцидент|нежелани събития|complication|adverse event|incident|\sevents?$|\sevents?\s(noted|observed|recorded))/

/**
 * Whether the free text of the complications box says that something happened (10.18.0). "No complications",
 * "гладко протичане" or "stable haemodynamics" was counted as a complication of its own.
 */
export function isRealComplication(label: string): boolean {
  const text = label.trim().toLowerCase().replace(/[.!;,\s]+$/, "").replace(/\s+/g, " ")
  return text !== "" && !NOTHING_HAPPENED.test(text) && !NO_COMPLICATIONS.test(text)
}

/** The lowest mean pressure a column carries, from the cuff and the arterial line. */
function meanArterial(entry: VitalsEntry | undefined): number | null {
  if (!entry) return null
  const means = [
    entry.systolic != null && entry.diastolic != null ? (entry.systolic + 2 * entry.diastolic) / 3 : null,
    entry.ibpSystolic != null && entry.ibpDiastolic != null ? (entry.ibpSystolic + 2 * entry.ibpDiastolic) / 3 : null,
    entry.nibpMap ?? null, entry.ibpMap ?? null,
  ].filter((value): value is number => value != null)
  return means.length > 0 ? Math.min(...means) : null
}

const lowestSystolic = (entry: VitalsEntry): number | null => {
  const values = [entry.systolic, entry.ibpSystolic].filter((value): value is number => value != null)
  return values.length > 0 ? Math.min(...values) : null
}

/** A reading stands for its own column and, until the next one, up to two more (15 minutes). */
const CARRY_COLUMNS = 2

function minutesBelow(
  vitals: readonly (VitalsEntry | undefined)[],
  lastColumn: number,
  has: (entry: VitalsEntry) => boolean,
  below: (entry: VitalsEntry) => boolean,
): { covered: number; below: number } {
  let covered = 0
  let low = 0
  let current: VitalsEntry | null = null
  let age = 0
  for (let column = 0; column <= lastColumn; column += 1) {
    const entry = vitals[column]
    if (entry && has(entry)) { current = entry; age = 0 } else if (current) age += 1
    if (!current || age > CARRY_COLUMNS) continue
    covered += INTRAOP_COLUMN_MINUTES
    if (below(current)) low += INTRAOP_COLUMN_MINUTES
  }
  return { covered, below: low }
}

function localParts(date: Date, timezone: string | null): { weekday: number; hour: number; day: string } {
  try {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: timezone ?? "Europe/Sofia", weekday: "short", hour: "2-digit", hour12: false, year: "numeric", month: "2-digit", day: "2-digit",
    }).formatToParts(date)
    const part = (type: string) => parts.find(item => item.type === type)?.value ?? ""
    const weekday = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(part("weekday"))
    const hour = Number(part("hour")) % 24
    const day = /^\d{4}$/.test(part("year")) ? `${part("year")}-${part("month")}-${part("day")}` : date.toISOString().slice(0, 10)
    return { weekday: weekday < 0 ? date.getUTCDay() : weekday, hour: Number.isFinite(hour) ? hour : date.getUTCHours(), day }
  } catch {
    return { weekday: date.getUTCDay(), hour: date.getUTCHours(), day: date.toISOString().slice(0, 10) }
  }
}

function round(value: number, places = 1): number {
  const factor = 10 ** places
  return Math.round(value * factor) / factor
}

export function summarizeCaseIndicators(input: CaseIndicatorInput, config: IndicatorConfig): CaseIndicatorSummary {
  const { timetable } = input
  const end = input.endedAt ?? null
  const durationMin = end ? durationMinutesBetween(input.startedAt, end) ?? 0 : null
  const lastColumn = Math.max(0, durationMin != null ? Math.ceil(durationMin / INTRAOP_COLUMN_MINUTES) - 1 : timetable.vitals.length - 1)
  const band = hypotensionBandFor(config, input.ageDays)

  const bp = minutesBelow(
    timetable.vitals,
    lastColumn,
    entry => lowestSystolic(entry) != null,
    entry => {
      const map = meanArterial(entry)
      return !!band && ((band.mapBelow != null && map != null && map < band.mapBelow)
        || (band.sbpBelow != null && lowestSystolic(entry) != null && lowestSystolic(entry)! < band.sbpBelow))
    },
  )
  const spo2 = minutesBelow(timetable.vitals, lastColumn, entry => entry.spO2 != null, entry => (entry.spO2 ?? 100) < config.spo2Below)
  const temps = [
    ...timetable.vitals.map(entry => entry?.temp).filter((value): value is number => value != null && Number.isFinite(value)),
    ...(input.postop?.temperature != null ? [input.postop.temperature] : []),
  ]
  const lowestTemp = temps.length ? Math.min(...temps) : null

  // Opioids: boluses, and infusions as the chart totals them.
  const ibw = idealBodyWeightKg(input.heightCm, input.sex)
  const doses: OpioidDose[] = timetable.drugs
    .filter(drug => !drug.planned)
    .map(drug => ({ name: drug.name, amount: Number(drug.dose), unit: drug.unit, route: drug.route }))
  for (const infusion of timetable.infusions) {
    if (infusion.planned || !opioidFactorFor(infusion.name)) continue
    const total = calcInfusionTotal(infusion, ibw, input.weightKg)
    if (!total.weightMissing) doses.push({ name: infusion.name, amount: total.amount, unit: total.unit, route: (infusion as { route?: string }).route })
  }
  const opioids = morphineEquivalents(doses)
  const drugNames = [...new Set(timetable.drugs.filter(drug => !drug.planned).map(drug => drug.name))]
  const infusionNames = [...new Set(timetable.infusions.filter(infusion => !infusion.planned).map(infusion => infusion.name))]
  const all = [...drugNames, ...infusionNames]
  const volatile = timetable.agents.some(agent => !agent.planned)

  const fluids = calculateDeliveredFluidTotals(timetable.fluids, end ?? new Date(input.startedAt.getTime() + (lastColumn + 1) * INTRAOP_COLUMN_MINUTES * 60_000), undefined, null, timetable.fluidTotals)
  const hours = durationMin && durationMin > 0 ? durationMin / 60 : null
  const footprint = gasFootprint(timetable.agents, timetable.gasSettings ?? [])

  const postop = input.postop
  const pain: [CaseIndicatorSummary["painScale"], number | null] =
    postop?.painNRS != null ? ["NRS", postop.painNRS]
      : postop?.flaccTotal != null ? ["FLACC", postop.flaccTotal]
        : postop?.nipsTotal != null ? ["NIPS", postop.nipsTotal]
          : postop?.fpsrScore != null ? ["FPS_R", postop.fpsrScore]
            : [null, null]
  const local = localParts(input.startedAt, input.timezone)
  const complications = input.complications.filter(isRealComplication)
  const finalizedLagMin = input.finalizedAt && end ? Math.max(0, Math.round((input.finalizedAt.getTime() - end.getTime()) / 60_000)) : null

  return {
    v: CASE_SUMMARY_VERSION,
    startedAt: input.startedAt.toISOString(),
    endedAt: end?.toISOString() ?? null,
    durationMin,
    weekday: local.weekday,
    hour: local.hour,
    day: local.day,
    mode: input.clinicalMode,
    ageBand: band?.key ?? null,
    ageYears: input.ageDays != null ? Math.floor(input.ageDays / 365.25) : null,
    asa: input.asa,
    procedure: input.procedure?.trim() || null,
    techniques: input.techniques,
    apfel: input.apfel,

    bpCoveredMin: bp.covered,
    hypotensionMin: bp.below,
    spo2CoveredMin: spo2.covered,
    desaturationMin: spo2.below,
    lowestTemp,
    hypothermia: lowestTemp == null ? null : lowestTemp < config.tempBelow,

    morphineMg: opioids.given ? opioids.mg : null,
    morphineMgPerKg: opioids.given && input.weightKg ? round(opioids.mg / input.weightKg, 3) : null,
    neuraxialOpioid: opioids.neuraxial,
    opioidsUnconverted: opioids.unconverted,
    drugs: drugNames,
    infusions: infusionNames,
    sugammadex: all.some(name => /sugammadex/i.test(name)),
    neostigmine: all.some(name => /neostigmine/i.test(name)),
    tiva: !volatile && infusionNames.some(name => /propofol/i.test(name)),
    volatile,
    antiemetics: new Set(all.filter(name => ANTIEMETICS.test(name)).map(name => name.toLowerCase())).size,

    crystalloidMl: fluids.crystalloids,
    crystalloidMlPerKgH: input.weightKg && hours ? round(fluids.crystalloids / input.weightKg / hours, 2) : null,
    colloidMl: fluids.colloids,
    bloodMl: fluids.blood,
    transfused: fluids.blood > 0 || timetable.fluids.some(fluid => !fluid.planned && fluid.category === "Blood products"),

    co2eKg: footprint.kgCo2e,
    agents: footprint.agents,
    nitrousOxide: footprint.nitrousOxide,

    airwayDevice: input.airwayDevice,
    videoLaryngoscope: input.airwayTools.includes("VIDEO_LARY"),
    cormackLehane: input.cormackLehane,
    airwayComplication: complications.some(label => AIRWAY_COMPLICATIONS.test(label)),

    complications,

    painScale: pain[0],
    painScore: pain[1],
    painAboveThreshold: pain[1] == null ? null : pain[1] > config.painAbove,
    ponv: postop?.ponv ?? null,
    paedScore: postop?.paedScore ?? null,
    emergenceDelirium: postop?.paedScore == null ? null : postop.paedScore >= config.paedAtLeast,
    // The two scales are never pooled: a median across 0-10 and 0-6 means nothing.
    recoveryScore: postop?.aldreteTotal ?? postop?.stewardTotal ?? null,
    recoveryScale: postop?.aldreteTotal != null ? "ALDRETE" : postop?.stewardTotal != null ? "STEWARD" : null,
    disposition: postop?.disposition ?? null,

    status: input.status,
    finalizedLagMin,
    autoEnded: input.autoEndedAt != null,
    missing: input.status === "COMPLETE" ? [] : input.missing,
  }
}
