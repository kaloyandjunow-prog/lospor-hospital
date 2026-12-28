import { rcriHistory } from "@lospor/core/risk"
import { recordRiskScores, recordRiskText, type RecordPreop } from "@lospor/core/record-facts"
import { displayResearchScore } from "@lospor/core/research-scores"
import { calculateMostellerBsa } from "@lospor/core/pediatric-calculators"
import {
  CONSENT_PARENT_ONLY_BELOW_YEARS,
  preopAgeInYears,
  type PreopDocumentsResponse,
  type PreopQuestionnaireItem,
  allergyLine,
  titledName,
} from "@lospor/core/preop-documents"
import { plannedAnaesthesiaText } from "@lospor/core/preop-plan"
import { broselowZone } from "@lospor/core/broselow"
import { specialtyLabel } from "@lospor/core/nhis-specialties"
import { holdHoursText, medicationInstructionText, wardOrderText, type PreopMedicationInstruction, type PreopWardOrder } from "@lospor/core/preop-orders"
import { premedicationEntries } from "@lospor/core/premedication"
import { getLabByName, getLabSeverity, parseLabValue, suppliedRange, type LabResult } from "@lospor/core/labs"
import { ASPIRATION_RISK_LABELS, fastingOrderText, fastingOverview, pregnancyOnRecord } from "@lospor/core/fasting"
import { resolvedTimeZone } from "@lospor/core/intraop-time"
import { reportLabels } from "./report-labels"
import { displayOptionEntry } from "@/lib/clinical-display"
import type { CaseDetail } from "@/types/case-detail"
import { printGeneratedDate } from "@/components/case-summary/print-format"
import { preopSummaryLabels, type PreopSummaryLabels } from "./labels"

/** The print data the sheets read: the case, who consulted, who has it, the questionnaire. */
export type PreopSummaryData = CaseDetail & {
  createdBy?: { name: string; title?: string | null } | null
  user?: { name: string; title?: string | null } | null
  preopDocuments?: PreopDocumentsResponse | null
  preopQuestionnaire?: PreopQuestionnaireItem[] | null
  /** The hospital's own fasting minimums (10.14.0), for an emergency's "fasted from". */
  fastingMinimumHours?: Partial<Record<string, number>> | null
}

export type Tag = { label?: string; code?: string }

export function listOfLabels(raw: unknown): Tag[] {
  if (Array.isArray(raw)) return raw.filter((item): item is Tag => !!item && typeof item === "object")
  if (typeof raw !== "string" || !raw.trim()) return []
  const trimmed = raw.trim()
  if (trimmed.startsWith("[")) {
    try {
      const parsed = JSON.parse(trimmed) as unknown
      if (Array.isArray(parsed)) return parsed.map(item => {
        const value = item as { label?: unknown; inn?: unknown; name?: unknown; atcCode?: unknown; code?: unknown }
        const label = value.label ?? value.inn ?? value.name
        const code = value.atcCode ?? value.code
        return { label: typeof label === "string" ? label : undefined, code: typeof code === "string" ? code : undefined }
      }).filter(tag => !!tag.label)
    } catch {}
  }
  return [{ label: trimmed }]
}

/** The comorbidities, with an illness answered "Yes" only for the RCRI (10.18.0). */
function withRcriHistory(preop: unknown, locale: string): Tag[] {
  const p = preop as Record<string, unknown> | null | undefined
  const recorded = listOfLabels(p?.comorbidities)
  return [...recorded, ...rcriHistory(p, recorded, locale).map(label => ({ label }))]
}

const personName = titledName

/**
 * Nil by mouth on the sheet (10.14.0): a planned case's order (also in words
 * for the ward), or an emergency's last intakes with from when it counts as
 * fasted; and the full-stomach reasons, whichever it is.
 */
function fastingFacts(data: PreopSummaryData, lang: "en" | "bg", zone: string | null) {
  const p = data.preop
  // The record the aspiration-risk factors are read from, as the sheet reads it; the pregnancy answer from its questionnaire.
  const record = p ? {
    ...p, clinicalMode: data.clinicalMode,
    diagnoses: listOfLabels(p.diagnosesJson).length > 0 ? listOfLabels(p.diagnosesJson) : listOfLabels(p.diagnosis),
    comorbidities: listOfLabels(p.comorbidities),
    currentMedications: listOfLabels(p.currentMedications),
  } : null
  const overview = fastingOverview(record, { timeZone: zone ?? resolvedTimeZone(), hospitalHours: data.fastingMinimumHours, pregnant: pregnancyOnRecord(data.preopQuestionnaire) })
  return {
    fasting: overview.order,
    fastingOrder: fastingOrderText(overview.order, lang),
    fastedFrom: overview.fastedFrom,
    intakeUnknown: overview.intakeUnknown,
    fullStomach: overview.fullStomach.map(key => ASPIRATION_RISK_LABELS[key][lang]),
  }
}

/**
 * What every layout prints about the case, worked out once: the sheets only
 * arrange it. Nothing here is the patient's name or ID -- those are lines
 * for the pen on every layout.
 */
export function summaryFacts(data: PreopSummaryData, locale: string, printedAt: Date) {
  const L: PreopSummaryLabels = preopSummaryLabels(locale)
  const lang: "en" | "bg" = locale === "bg" ? "bg" : "en"
  const p = data.preop
  // Free text the API sends with every preop column, not in Core's case shape.
  const text = p as (typeof p & { physicalExamReport?: string | null; notes?: string | null }) | null | undefined
  const R = reportLabels(lang)
  const zone = data.intraop?.timezone ?? null
  const ageYears = preopAgeInYears(p)

  const ageText = p?.ageValue != null && p.ageUnit
    ? `${p.ageValue} ${p.ageUnit === "YEARS" ? L.years : p.ageUnit === "MONTHS" ? L.months : L.days}`
    : p?.ageYears != null ? `${p.ageYears} ${L.years}` : null
  const bsaResult = p?.heightCm && p?.weightKg ? calculateMostellerBsa({ heightCm: p.heightCm, weightKg: p.weightKg }) : null
  const bsa = bsaResult?.available ? Math.round(bsaResult.value.squareMetres * 100) / 100 : null
  const diagnoses = listOfLabels(p?.diagnosesJson).length > 0 ? listOfLabels(p?.diagnosesJson) : listOfLabels(p?.diagnosis)
  const procedures = listOfLabels(p?.proceduresJson).length > 0 ? listOfLabels(p?.proceduresJson) : listOfLabels(p?.plannedProcedure)

  const scores: string[] = []
  if (p?.asaScore) scores.push(`ASA ${p.asaScore}${p.emergencySurgery ? "E" : ""}`)
  // The same words as the case summary and the record: no risk while unanswered questions could still change it.
  for (const item of recordRiskScores(p as RecordPreop | null | undefined, lang)) scores.push(`${item.name} ${recordRiskText(item, lang)}`)
  if (p?.povocScore != null) scores.push(`POVOC ${displayResearchScore("povoc", p.povocScore, lang)}`)
  if (p?.coldsScore != null) scores.push(`COLDS ${displayResearchScore("colds", p.coldsScore, lang)}`)

  const vitals = [
    p?.bpSystolic && p?.bpDiastolic ? `${L.bp} ${p.bpSystolic}/${p.bpDiastolic}` : null,
    p?.heartRate ? `${L.hr} ${p.heartRate}` : null,
    p?.respiratoryRate ? `${L.rr} ${p.respiratoryRate}` : null,
    p?.spO2 ? `SpO₂ ${p.spO2} %` : null,
    p?.temperature ? `${L.temp} ${p.temperature} °C` : null,
  ].filter(Boolean).join(" · ")

  // The vital signs one by one, for the sheet's side column; a reading that could not be taken says so.
  const reading = (label: string, value: string | null, unobtainable: boolean | null | undefined) =>
    unobtainable === true ? { label, value: R.notMeasurable } : value ? { label, value } : null
  const vitalRows = [
    reading(L.bp, p?.bpSystolic && p?.bpDiastolic ? `${p.bpSystolic}/${p.bpDiastolic}` : null, p?.bpUnobtainable),
    reading(L.hr, p?.heartRate ? String(p.heartRate) : null, p?.heartRateUnobtainable),
    reading(L.rr, p?.respiratoryRate ? String(p.respiratoryRate) : null, p?.respiratoryRateUnobtainable),
    reading("SpO₂", p?.spO2 ? `${p.spO2} %` : null, p?.spO2Unobtainable),
    reading(L.temp, p?.temperature ? `${p.temperature} °C` : null, p?.temperatureUnobtainable),
  ].filter((row): row is { label: string; value: string } => row !== null)

  // Every laboratory result, flagged against the laboratory's own range when it sent one, LOSPOR's otherwise.
  const labRows = (p?.labResults ?? []).filter(lab => lab?.value).map(lab => {
    const test = getLabByName(lab.test)
    const number = parseLabValue(lab.value)
    const severity = test && number != null ? getLabSeverity(test, number, suppliedRange(lab as unknown as LabResult)) : null
    const takenAt = typeof lab.takenAt === "string" ? lab.takenAt : null
    return { test: lab.test, value: lab.value, unit: lab.unit, flag: severity === "normal" ? null : severity, takenAt }
  })
  const drawTimes = [...new Set(labRows.map(row => row.takenAt).filter((at): at is string => !!at))]

  // The case's own copy of each order, printed in the sheet's language.
  const wardOrders = Array.isArray(p?.preopWardOrders) ? p.preopWardOrders as PreopWardOrder[] : []
  const instructions = Array.isArray(p?.preopMedicationInstructions) ? p.preopMedicationInstructions as PreopMedicationInstruction[] : []
  const orders = {
    none: wardOrders.some(order => order.kind === "NONE"),
    consults: wardOrders.filter(order => order.kind === "CONSULT").map(order => (order.specialtyKey ? specialtyLabel(order.specialtyKey, lang) : null) ?? (lang === "bg" ? order.specialtyLabelBg : order.specialtyLabelEn) ?? ""),
    others: wardOrders.filter(order => order.kind !== "NONE" && order.kind !== "CONSULT").map(order => wardOrderText(order, lang)),
    all: wardOrders.map(order => wardOrderText(order, lang)),
  }
  const medicationOrders = {
    stop: instructions.filter(row => row.optionKey === "STOP_BEFORE_SURGERY").map(row => ({ drug: row.medicationLabel, hours: row.hoursBefore == null ? null : holdHoursText(row.hoursBefore, lang) })),
    keep: instructions.filter(row => row.optionKey === "DO_NOT_STOP").map(row => row.medicationLabel),
    others: instructions.filter(row => row.optionKey !== "STOP_BEFORE_SURGERY" && row.optionKey !== "DO_NOT_STOP").map(row => medicationInstructionText(row, lang)),
    all: instructions.map(row => medicationInstructionText(row, lang)),
  }

  // The premedication ordered for the ward to give, a phase each, drug names in the sheet's language.
  const premedOrders = (p?.preopPremedicationOrders ?? {}) as Record<string, string | null | undefined>
  const premedication = {
    night: premedicationEntries(premedOrders.DAY_BEFORE).map(entry => displayOptionEntry("PREMED_DRUG", entry, lang)),
    morning: premedicationEntries(premedOrders.MORNING).map(entry => displayOptionEntry("PREMED_DRUG", entry, lang)),
  }

  const consultant = personName(data.createdBy)
  const holder = personName(data.user)

  return {
    L,
    lang,
    p,
    zone,
    ageYears,
    ageText,
    broselow: broselowZone({ clinicalMode: data.clinicalMode ?? "ADULT", heightCm: p?.heightCm, weightKg: p?.weightKg }),
    child: ageYears != null && ageYears < CONSENT_PARENT_ONLY_BELOW_YEARS,
    bsa,
    bloodGroup: p?.bloodType ? `${p.bloodType}${p.rhFactor === "POSITIVE" ? " Rh+" : p.rhFactor === "NEGATIVE" ? " Rh−" : ""}` : null,
    diagnosisText: diagnoses.map(tag => [tag.code, tag.label].filter(Boolean).join(" ")).join("; "),
    procedureText: procedures.map(tag => tag.label).join("; "),
    urgencyText: p?.emergencySurgery ? L.emergency : p?.elective ? L.elective : null,
    comorbidities: withRcriHistory(p, locale),
    medications: listOfLabels(p?.currentMedications),
    hasAllergy: p?.allergies === true || p?.latexAllergy === true,
    allergyLine: allergyLine(listOfLabels(p?.allergyDetails).map(tag => tag.label), p?.latexAllergy === true, L.latex),
    labs: (p?.labResults ?? []).filter(lab => lab?.value),
    labRows,
    /** One draw: its time goes in the heading. Several: each row says when. */
    labDrawnAt: drawTimes.length === 1 ? printGeneratedDate(new Date(drawTimes[0]!), locale, zone) : null,
    labsDrawnApart: drawTimes.length > 1,
    labTime: (at: string | null) => at ? printGeneratedDate(new Date(at), locale, zone) : "",
    vitalRows,
    asaText: p?.asaScore ? `${p.asaScore}${p.emergencySurgery ? " E" : ""}` : null,
    otherScores: scores.filter(score => !score.startsWith("ASA ")),
    examReport: text?.physicalExamReport?.trim() || null,
    notes: text?.notes?.trim() || null,
    R,
    ...fastingFacts(data, lang, zone),
    orders,
    medicationOrders,
    premedication,
    plannedText: plannedAnaesthesiaText(p?.plannedAnaesthesia, lang),
    scores,
    vitals,
    questionnaire: data.preopQuestionnaire ?? [],
    consultedAt: p?.updatedAt ? printGeneratedDate(new Date(p.updatedAt), locale, zone) : null,
    consultant,
    holder,
    handedOn: holder && holder !== consultant ? holder : null,
    printedText: printGeneratedDate(printedAt, locale, zone),
    institution: [data.institution?.name, data.institution?.city].filter(Boolean).join(" · "),
  }
}

export type SummaryFacts = ReturnType<typeof summaryFacts>
