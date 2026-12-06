import type { Share, Spread } from "./aggregate"
import type { TrendPoint } from "./trends"

/**
 * The figures of the trends section (10.10), in order, for both apps: each names its section, how it reads (a share
 * of cases, a median with its middle half, a rate per 100, a count, or an observed ÷ expected ratio) and its unit.
 * The apps add only the words. Hypotension is per age band, so it is listed apart (trendHypotension).
 */
export type TrendSection = "activity" | "safety" | "recovery" | "practice" | "work"
export type TrendKind = "share" | "spread" | "rate" | "count" | "ratio"
export type TrendFigure = { id: TrendFigureId; section: TrendSection; kind: TrendKind; unit?: string }

export type TrendFigureId =
  | "cases" | "asa3OrAbove" | "pediatric" | "cancelled"
  | "desaturation" | "hypothermia" | "complicationsPer100" | "airwayComplications" | "cormackLehane3or4"
  | "painAboveThreshold" | "ponv" | "ponvObservedExpected" | "emergenceDelirium" | "icu"
  | "ponvProphylaxisHighRisk" | "kgCo2ePerCase" | "tiva" | "volatile" | "desflurane" | "nitrousOxide" | "videoLaryngoscope"
  | "sugammadex" | "neostigmine" | "morphineMgPerKg" | "neuraxialOpioid" | "transfused" | "crystalloidMlPerKgH"
  | "duration" | "turnover" | "hoursToFinalise" | "autoEnded"

export const TREND_FIGURES: readonly TrendFigure[] = Object.freeze([
  { id: "cases", section: "activity", kind: "count" },
  { id: "asa3OrAbove", section: "activity", kind: "share" },
  { id: "pediatric", section: "activity", kind: "share" },
  { id: "cancelled", section: "activity", kind: "share" },
  { id: "desaturation", section: "safety", kind: "share" },
  { id: "hypothermia", section: "safety", kind: "share" },
  { id: "complicationsPer100", section: "safety", kind: "rate" },
  { id: "airwayComplications", section: "safety", kind: "share" },
  { id: "cormackLehane3or4", section: "safety", kind: "share" },
  { id: "painAboveThreshold", section: "recovery", kind: "share" },
  { id: "ponv", section: "recovery", kind: "share" },
  { id: "ponvObservedExpected", section: "recovery", kind: "ratio" },
  { id: "emergenceDelirium", section: "recovery", kind: "share" },
  { id: "icu", section: "recovery", kind: "share" },
  { id: "ponvProphylaxisHighRisk", section: "practice", kind: "share" },
  { id: "kgCo2ePerCase", section: "practice", kind: "spread", unit: "kg CO₂e" },
  { id: "tiva", section: "practice", kind: "share" },
  { id: "volatile", section: "practice", kind: "share" },
  { id: "desflurane", section: "practice", kind: "share" },
  { id: "nitrousOxide", section: "practice", kind: "share" },
  { id: "videoLaryngoscope", section: "practice", kind: "share" },
  { id: "sugammadex", section: "practice", kind: "share" },
  { id: "neostigmine", section: "practice", kind: "share" },
  { id: "morphineMgPerKg", section: "practice", kind: "spread", unit: "mg/kg" },
  { id: "neuraxialOpioid", section: "practice", kind: "share" },
  { id: "transfused", section: "practice", kind: "share" },
  { id: "crystalloidMlPerKgH", section: "practice", kind: "spread", unit: "mL/kg/h" },
  { id: "duration", section: "work", kind: "spread", unit: "min" },
  { id: "turnover", section: "work", kind: "spread", unit: "min" },
  { id: "hoursToFinalise", section: "work", kind: "spread", unit: "h" },
  { id: "autoEnded", section: "work", kind: "share" },
] as TrendFigure[])

export const TREND_SECTIONS: readonly TrendSection[] = Object.freeze(["activity", "safety", "recovery", "practice", "work"] as TrendSection[])

/**
 * One figure's value at one point, ready to draw: `value` is the line (a share as a percentage, a median, a rate,
 * a count or a ratio), `low`/`high` the middle half of a median, `count`/`of` what a share was counted from.
 * Null where it is withheld (fewer than five) or there were no cases.
 */
export type TrendValue = { value: number | null; low?: number | null; high?: number | null; count?: number | null; of?: number }

const fromShare = (share: Share): TrendValue => ({ value: share.share == null ? null : Math.round(share.share * 1000) / 10, count: share.count, of: share.of })
const fromSpread = (spread: Spread): TrendValue => ({ value: spread.median, low: spread.q1, high: spread.q3, of: spread.n })

export function trendValue(point: TrendPoint, id: TrendFigureId): TrendValue {
  switch (id) {
    case "cases": return { value: point.cases }
    case "complicationsPer100": return { value: point.complicationsPer100, of: point.cases ?? undefined }
    case "ponvObservedExpected": return { value: point.ponvObservedExpected.ratio, count: point.ponvObservedExpected.observed, of: point.ponvObservedExpected.of }
    case "kgCo2ePerCase": case "morphineMgPerKg": case "crystalloidMlPerKgH": case "duration": case "turnover": case "hoursToFinalise":
      return fromSpread(point[id])
    default: return fromShare(point[id])
  }
}

/** Cases with hypotension (%) and minutes per case, for one age band at one point. */
export function trendHypotension(point: TrendPoint, band: string): { withHypotension: TrendValue; minutes: TrendValue } {
  const entry = point.hypotension.find(item => item.band === band)
  if (!entry) return { withHypotension: { value: null }, minutes: { value: null } }
  return { withHypotension: fromShare(entry.withHypotension), minutes: fromSpread(entry.minutes) }
}
