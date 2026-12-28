import { vitalAbbreviations } from "./intraop-summary"
import { ageSexLabel, type PediatricAgeUnit } from "./pediatric"
import { plannedProcedureLabel } from "./procedure-codes"
import { riskBandReady, type RiskSeverity } from "./risk"
import { displayApfelRisk, displayRcriRisk, displayStopBangRisk } from "./risk-band-display"

/**
 * What the case summary (PWA) and the printed record (web) both say about the preoperative visit, worked out once so the
 * two never disagree: the age as it was entered, every diagnosis, the vitals, and each score with how much was asked.
 */
export type RecordPreop = {
  ageYears?: number | null
  ageValue?: number | null
  ageUnit?: PediatricAgeUnit | null
  sex?: string | null
  [field: string]: unknown
}

const bulgarian = (locale: string) => locale.toLowerCase().startsWith("bg")

/** "5 дни", "60 дни", "24 месеца", "58 г.": the unit it was entered in, never turned into another. */
export function recordAge(preop: RecordPreop | null | undefined, locale: string): string {
  return ageSexLabel({ ageYears: preop?.ageYears, ageValue: preop?.ageValue, ageUnit: preop?.ageUnit }, bulgarian(locale) ? "bg" : "en")
}

function labels(items: unknown): string {
  if (!Array.isArray(items)) return ""
  return items.map(item => (item as { label?: unknown } | null)?.label).filter((label): label is string => typeof label === "string" && !!label.trim()).join("; ")
}

/** Every diagnosis, not only the first. */
export function recordDiagnoses(preop: RecordPreop | null | undefined): string {
  return labels(preop?.diagnosesJson) || (typeof preop?.diagnosis === "string" ? preop.diagnosis.trim() : "")
}

/** Every planned procedure, or that its extent is decided during surgery. */
export function recordProcedures(preop: RecordPreop | null | undefined, locale: string): string {
  return plannedProcedureLabel(preop as Parameters<typeof plannedProcedureLabel>[0], locale) ?? labels(preop?.proceduresJson)
}

/** The vitals of the visit, only those measured: "АН 130/80", "СЧ 72", … */
export function recordPreopVitals(preop: RecordPreop | null | undefined, locale: string): string[] {
  const p = preop as Record<string, number | null | undefined> | null | undefined
  if (!p) return []
  const ab = vitalAbbreviations(locale)
  const out: string[] = []
  if (p.bpSystolic != null && p.bpDiastolic != null) out.push(`${ab.bp} ${p.bpSystolic}/${p.bpDiastolic}`)
  else if (p.bpSystolic != null) out.push(`${ab.sbp} ${p.bpSystolic}`)
  if (p.heartRate != null) out.push(`${ab.hr} ${p.heartRate}`)
  if (p.spO2 != null) out.push(`SpO₂ ${p.spO2}%`)
  if (p.temperature != null) out.push(`${ab.temp} ${p.temperature}°C`)
  if (p.respiratoryRate != null) out.push(`${ab.rr} ${p.respiratoryRate}${ab.perMinute}`)
  return out
}

export type RecordRiskScore = {
  name: "RCRI" | "Apfel" | "STOP-BANG"
  score: number
  max: number
  /** The band's word; null while unanswered questions could still change it (riskBandReady). */
  risk: string | null
  severity: RiskSeverity
  answered: number
  criteria: number
}

const QUESTIONS = {
  rcri: ["rcriIschemicHeart", "rcriCHF", "rcriCVD", "rcriInsulinDM", "rcriCreatinine"],
  apfel: ["smoking", "apfelPONVHistory", "apfelPostopOpioids"],
  stopBang: ["stopbangSnoring", "stopbangTired", "stopbangObserved", "stopbangBP", "stopbangNeck"],
} as const

export function recordRiskScores(preop: RecordPreop | null | undefined, locale: string): RecordRiskScore[] {
  const lang = bulgarian(locale) ? "bg" : "en"
  const row = (name: RecordRiskScore["name"], score: unknown, max: number, questions: readonly string[], band: typeof displayRcriRisk): RecordRiskScore[] => {
    if (typeof score !== "number") return []
    const shown = band(score, lang)
    const answered = questions.filter(field => preop?.[field] != null).length
    return [{ name, score, max, severity: shown.severity, answered, criteria: questions.length, risk: riskBandReady(shown, answered, questions.length) ? shown.label : null }]
  }
  return [
    ...row("RCRI", preop?.rcriScore, 6, QUESTIONS.rcri, displayRcriRisk),
    ...row("Apfel", preop?.apfelScore, 4, QUESTIONS.apfel, displayApfelRisk),
    ...row("STOP-BANG", preop?.stopBangScore, 8, QUESTIONS.stopBang, displayStopBangRisk),
  ]
}

/** One line for the printed record: "2 / 6 — Среден риск", or "0 / 6 · 1/5 критерия отговорени". */
export function recordRiskText(item: RecordRiskScore, locale: string): string {
  const asked = item.answered < item.criteria ? ` · ${item.answered}/${item.criteria} ${bulgarian(locale) ? "критерия отговорени" : "criteria answered"}` : ""
  return `${item.score} / ${item.max}${item.risk ? ` — ${item.risk}` : ""}${asked}`
}
