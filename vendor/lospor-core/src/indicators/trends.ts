import { aggregateIndicators, caseDay, share, SUPPRESS_BELOW, type IndicatorRow, type ObservedExpected, type Share, type Spread, type Tally } from "./aggregate"
import type { IndicatorConfig } from "./config"

/**
 * The trends of the all-time report (10.10): the main figures month by month, and year by year for the table.
 * Each point is the report itself worked out over that month's (or year's) cases, so a point means exactly what the
 * same figure means above it, five-case rule included. Months with no cases are kept, so a gap shows as a gap.
 */
export type TrendPoint = {
  /** "2026-03" for a month, "2026" for a year. */
  key: string
  cases: number | null
  adults: number | null
  children: number | null
  asa3OrAbove: Share
  pediatric: Share
  cancelled: Share
  cancellationReasons: Tally[]
  hypotension: { band: string; withHypotension: Share; minutes: Spread }[]
  desaturation: Share
  hypothermia: Share
  complicationsPer100: number | null
  airwayComplications: Share
  cormackLehane3or4: Share
  painAboveThreshold: Share
  ponv: Share
  ponvObservedExpected: ObservedExpected
  emergenceDelirium: Share
  icu: Share
  ponvProphylaxisHighRisk: Share
  kgCo2ePerCase: Spread
  tiva: Share
  volatile: Share
  desflurane: Share
  nitrousOxide: Share
  videoLaryngoscope: Share
  sugammadex: Share
  neostigmine: Share
  morphineMgPerKg: Spread
  neuraxialOpioid: Share
  transfused: Share
  crystalloidMlPerKgH: Spread
  duration: Spread
  turnover: Spread
  hoursToFinalise: Spread
  autoEnded: Share
}

export type IndicatorTrends = { months: TrendPoint[]; years: TrendPoint[] }

/** A procedure cancelled before anaesthesia: its reason and the day it was cancelled, in the hospital's timezone. */
export type DatedCancellation = { reason: string; day: string }

const ASA_3_OR_ABOVE = new Set(["III", "IV", "V"])

function point(key: string, rows: readonly IndicatorRow[], cancellations: readonly DatedCancellation[], config: IndicatorConfig): TrendPoint {
  const report = aggregateIndicators(rows, { config, viewerId: "", names: {}, cancellations: cancellations.map(item => item.reason) })
  const count = (value: number) => value > 0 && value < SUPPRESS_BELOW ? null : value
  const withAsa = rows.filter(row => row.asa)
  return {
    key,
    cases: count(rows.length),
    adults: count(rows.filter(row => row.mode === "ADULT").length),
    children: count(rows.filter(row => row.mode === "PEDIATRIC").length),
    asa3OrAbove: share(withAsa.filter(row => ASA_3_OR_ABOVE.has(row.asa!)).length, withAsa.length),
    pediatric: report.caseMix.pediatric,
    cancelled: report.activity.cancelled,
    cancellationReasons: report.activity.cancellationReasons,
    hypotension: report.intraopEvents.hypotension.map(band => ({ band: band.band, withHypotension: band.withHypotension, minutes: band.minutes })),
    desaturation: report.intraopEvents.desaturation,
    hypothermia: report.intraopEvents.hypothermia,
    complicationsPer100: report.intraopEvents.complicationsPer100,
    airwayComplications: report.airway.airwayComplications,
    cormackLehane3or4: report.airway.cormackLehane3or4,
    painAboveThreshold: report.recovery.painAboveThreshold,
    ponv: report.recovery.ponv,
    ponvObservedExpected: report.recovery.ponvObservedExpected,
    emergenceDelirium: report.recovery.emergenceDelirium,
    icu: report.recovery.icu,
    ponvProphylaxisHighRisk: report.drugs.ponvProphylaxisHighRisk,
    kgCo2ePerCase: report.environment.kgCo2ePerCase,
    tiva: report.drugs.tiva,
    volatile: report.drugs.volatile,
    desflurane: report.environment.desflurane,
    nitrousOxide: report.environment.nitrousOxide,
    videoLaryngoscope: report.airway.videoLaryngoscope,
    sugammadex: report.drugs.sugammadex,
    neostigmine: report.drugs.neostigmine,
    morphineMgPerKg: report.drugs.morphineMgPerKg,
    neuraxialOpioid: report.drugs.neuraxialOpioid,
    transfused: report.fluids.transfused,
    crystalloidMlPerKgH: report.fluids.crystalloidMlPerKgH,
    duration: report.time.duration,
    turnover: report.time.turnover,
    hoursToFinalise: report.documentation.hoursToFinalise,
    autoEnded: report.documentation.autoEnded,
  }
}

/** Every month from `first` to `last` ("YYYY-MM"), both included. */
export function monthsBetween(first: string, last: string): string[] {
  const months: string[] = []
  let [year, month] = first.split("-").map(Number)
  const [lastYear, lastMonth] = last.split("-").map(Number)
  while (year < lastYear || (year === lastYear && month <= lastMonth)) {
    months.push(`${year}-${String(month).padStart(2, "0")}`)
    month += 1
    if (month > 12) { month = 1; year += 1 }
  }
  return months
}

/**
 * The trends over `rows` (already filtered), from the first month with a case or a cancellation to `through`
 * ("YYYY-MM", the current month). Nothing when there is nothing.
 */
export function indicatorTrends(
  rows: readonly IndicatorRow[],
  options: { config: IndicatorConfig; cancellations?: readonly DatedCancellation[]; through: string },
): IndicatorTrends {
  const cancellations = options.cancellations ?? []
  const keys = [...rows.map(row => caseDay(row).slice(0, 7)), ...cancellations.map(item => item.day.slice(0, 7))].sort()
  if (keys.length === 0) return { months: [], years: [] }
  const last = keys[keys.length - 1] > options.through ? keys[keys.length - 1] : options.through
  const byMonth = new Map<string, IndicatorRow[]>()
  for (const row of rows) {
    const key = caseDay(row).slice(0, 7)
    const list = byMonth.get(key)
    if (list) list.push(row)
    else byMonth.set(key, [row])
  }
  const cancelledIn = (prefix: string) => cancellations.filter(item => item.day.startsWith(prefix))
  const months = monthsBetween(keys[0], last).map(month => point(month, byMonth.get(month) ?? [], cancelledIn(month), options.config))
  const yearKeys = [...new Set(months.map(item => item.key.slice(0, 4)))]
  const years = yearKeys.map(year => point(year, rows.filter(row => caseDay(row).startsWith(year)), cancelledIn(year), options.config))
  return { months, years }
}
