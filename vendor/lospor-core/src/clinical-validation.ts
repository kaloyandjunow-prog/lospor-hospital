import { hasPerformedProcedure, hasPlannedProcedure } from "./procedure-codes"
import { isPediatricAge, normalizePediatricAge, type ClinicalMode, type PediatricAgeUnit } from "./pediatric"
import { intraopEventsAfter, intraopUnconfirmedStops } from "./intraop-commands"
import { intraopRunningAtEnd } from "./intraop-menu"
import { techniqueFamily } from "./intraop-domain"
import { parseLogEvents, type LogEvent } from "./intraop-types"
import { isArrestStart } from "./intraop-suggestions/implied-arrest"
import { allergyConflicts, allergyRecords } from "./allergy-drug-check"

export type ClinicalSection = "preop" | "intraop" | "postop"
export type ClinicalIssueSeverity = "error" | "warning"

export type ClinicalIssueCode =
  | "invalid_type"
  | "invalid_value"
  | "out_of_range"
  | "too_long"
  | "missing_age"
  | "missing_sex"
  | "missing_height"
  | "missing_weight"
  | "missing_diagnosis"
  | "missing_procedure"
  | "missing_blood_pressure"
  | "missing_heart_rate"
  | "missing_respiratory_rate"
  | "missing_airway"
  | "missing_asa"
  | "missing_preop"
  | "incomplete_preop"
  | "missing_intraop"
  | "missing_start_time"
  | "missing_end_time"
  | "entries_after_case_end"
  | "unconfirmed_stops"
  | "running_at_case_end"
  | "missing_technique"
  | "missing_airway_documentation"
  | "missing_position"
  | "missing_monitoring"
  | "missing_vascular_access"
  | "missing_vitals"
  | "missing_medications"
  | "missing_fluids"
  | "missing_complication_documentation"
  | "invalid_intraop_times"
  | "missing_postop"
  | "missing_aldrete"
  | "missing_steward"
  | "missing_disposition"
  | "missing_performed_procedure"
  | "unacknowledged_allergy_conflict"

export type ClinicalIssue = {
  code: ClinicalIssueCode
  path: string[]
  severity: ClinicalIssueSeverity
  min?: number
  max?: number
  allowed?: readonly string[]
}

export type ClinicalValidationResult = {
  valid: boolean
  issues: ClinicalIssue[]
}

export type ClinicalReadinessResult = ClinicalValidationResult & {
  blockers: ClinicalIssue[]
  warnings: ClinicalIssue[]
}

/** `step`: the value must be a multiple of it (FPS-R's six faces score 0, 2 ... 10). */
type NumberRule = { min: number; max: number; integer?: boolean; step?: number }

const NUMBER_RULES: Record<ClinicalSection, Record<string, NumberRule>> = {
  preop: {
    ageYears: { min: 0, max: 149, integer: true },
    ageValue: { min: 0, max: 6574, integer: true },
    heightCm: { min: 20, max: 280 },
    weightKg: { min: 0.1, max: 700 },
    bmi: { min: 0, max: 500 },
    bodySurfaceAreaM2: { min: 0.01, max: 5 },
    bpSystolic: { min: 10, max: 300, integer: true },
    bpDiastolic: { min: 5, max: 200, integer: true },
    heartRate: { min: 10, max: 350, integer: true },
    spO2: { min: 0, max: 100 },
    temperature: { min: 25, max: 45 },
    respiratoryRate: { min: 0, max: 150, integer: true },
    mouthOpeningCm: { min: 0, max: 10 },
    thyromental: { min: 0, max: 15 },
    rcriScore: { min: 0, max: 6, integer: true },
    gutaScore: { min: 0, max: 100 },
    apfelScore: { min: 0, max: 4, integer: true },
    stopBangScore: { min: 0, max: 8, integer: true },
    povocScore: { min: 0, max: 4, integer: true },
    povocRiskPercent: { min: 0, max: 100 },
    coldsScore: { min: 5, max: 25, integer: true },
  },
  intraop: {
    durationMinutes: { min: 0, max: 1440, integer: true },
    tubeSize: { min: 2, max: 12 },
    peepCmH2O: { min: 0, max: 40 },
    lmaSize: { min: 1, max: 5 },
    oralTubeSize: { min: 2, max: 10 },
    nasalTubeSize: { min: 2, max: 10 },
    dltSize: { min: 20, max: 50 },
    endobronchialSize: { min: 2, max: 10 },
    crystalloidsMl: { min: 0, max: 50_000, integer: true },
    colloidsMl: { min: 0, max: 20_000, integer: true },
    bloodMl: { min: 0, max: 20_000, integer: true },
    infusionsMl: { min: 0, max: 20_000, integer: true },
    urineMl: { min: 0, max: 20_000, integer: true },
    bloodLossMl: { min: 0, max: 20_000, integer: true },
    // The three monitoring values. Each is bound to its modality flag and is
    // cleared when that flag goes, so a stored value always has a monitor
    // behind it.
    bisValue: { min: 0, max: 100, integer: true },
    tofRatio: { min: 0, max: 1 },
    // Stored in mmHg whatever unit was typed, so the bound is stated in mmHg.
    cvpMmHg: { min: 0.1, max: 50 },
  },
  postop: {
    aldreteActivity: { min: 0, max: 2, integer: true },
    aldreteRespiration: { min: 0, max: 2, integer: true },
    aldreteCirculation: { min: 0, max: 2, integer: true },
    aldreteConsciousness: { min: 0, max: 2, integer: true },
    aldreteSpO2: { min: 0, max: 2, integer: true },
    aldreteTotal: { min: 0, max: 10, integer: true },
    stewardConsciousness: { min: 0, max: 2, integer: true },
    stewardAirway: { min: 0, max: 2, integer: true },
    stewardMovement: { min: 0, max: 2, integer: true },
    stewardTotal: { min: 0, max: 6, integer: true },
    recoveryBpSystolic: { min: 10, max: 300, integer: true },
    recoveryBpDiastolic: { min: 5, max: 200, integer: true },
    recoveryHeartRate: { min: 10, max: 350, integer: true },
    recoverySpO2: { min: 0, max: 100 },
    painScoreNRS: { min: 0, max: 10, integer: true },
    pediatricPainScore: { min: 0, max: 10, integer: true },
    paedScore: { min: 0, max: 20, integer: true },
    flaccFace: { min: 0, max: 2, integer: true },
    flaccLegs: { min: 0, max: 2, integer: true },
    flaccActivity: { min: 0, max: 2, integer: true },
    flaccCry: { min: 0, max: 2, integer: true },
    flaccConsolability: { min: 0, max: 2, integer: true },
    flaccTotal: { min: 0, max: 10, integer: true },
    fpsrScore: { min: 0, max: 10, integer: true, step: 2 },
    nipsFacialExpression: { min: 0, max: 1, integer: true },
    nipsCry: { min: 0, max: 2, integer: true },
    nipsBreathing: { min: 0, max: 1, integer: true },
    nipsArms: { min: 0, max: 1, integer: true },
    nipsLegs: { min: 0, max: 1, integer: true },
    nipsArousal: { min: 0, max: 1, integer: true },
    nipsTotal: { min: 0, max: 7, integer: true },
    paedEyeContact: { min: 0, max: 4, integer: true },
    paedPurposeful: { min: 0, max: 4, integer: true },
    paedAware: { min: 0, max: 4, integer: true },
    paedRestless: { min: 0, max: 4, integer: true },
    paedInconsolable: { min: 0, max: 4, integer: true },
    temperatureCelsius: { min: 25, max: 45 },
  },
}

export const CLINICAL_NUMBER_RULES: Readonly<Record<ClinicalSection, Readonly<Record<string, NumberRule>>>> = NUMBER_RULES

/**
 * How a client must spell "nobody has answered this".
 *
 * There is one answer and it is `null`. Not `undefined`, and never a value.
 *
 * `undefined` is dropped from a patch before it reaches the wire, so a field
 * that says "not answered" with `undefined` can record an answer but can never
 * take one back: a PONV ticked by mistake and then cleared stays ticked in the
 * database. Only an explicit `null` clears a stored value.
 *
 * Nor may absence become a number. `Number(null)` is `0`, and zero on an
 * Aldrete component is not "not assessed" -- it is a specific clinical finding
 * about an unresponsive, apnoeic patient. Any client validator that coerces
 * has to admit `null` before the coercion runs.
 *
 * The two clients each answered this differently and each was half right, so
 * the list lives here and both derive their form schemas from it.
 */
export const CLINICAL_CLEARABLE_FIELDS: Readonly<Record<ClinicalSection, readonly string[]>> = {
  preop: [
    "ageYears", "ageValue", "ageUnit",
    "bpSystolic", "bpDiastolic", "heartRate", "spO2", "temperature", "respiratoryRate",
    "mouthOpeningCm", "thyromental",
  ],
  intraop: [
    "bisValue", "tofRatio", "cvpMmHg", "bloodLossMl",
  ],
  postop: [
    "aldreteActivity", "aldreteRespiration", "aldreteCirculation",
    "aldreteConsciousness", "aldreteSpO2",
    "stewardConsciousness", "stewardAirway", "stewardMovement",
    "recoveryBpSystolic", "recoveryBpDiastolic", "recoveryHeartRate", "recoverySpO2",
    "painScoreNRS", "pediatricPainScore", "paedScore", "temperatureCelsius",
    "flaccFace", "flaccLegs", "flaccActivity", "flaccCry", "flaccConsolability",
    "fpsrScore",
    "nipsFacialExpression", "nipsCry", "nipsBreathing", "nipsArms", "nipsLegs", "nipsArousal",
    "paedEyeContact", "paedPurposeful", "paedAware", "paedRestless", "paedInconsolable",
    "ponv",
  ],
}

const ENUM_RULES: Record<ClinicalSection, Record<string, readonly string[]>> = {
  preop: {
    ageUnit: ["DAYS", "MONTHS", "YEARS"],
    sex: ["MALE", "FEMALE", "OTHER", "UNKNOWN"],
    coldsCurrentSymptoms: ["NONE", "MILD", "MODERATE_OR_SEVERE"],
    coldsOnset: ["MORE_THAN_4_WEEKS", "TWO_TO_4_WEEKS", "LESS_THAN_2_WEEKS"],
    coldsLungDisease: ["NONE", "MILD", "MODERATE_OR_SEVERE"],
    coldsAirwayDevice: ["FACE_MASK_OR_NONE", "SUPRAGLOTTIC", "TRACHEAL_TUBE"],
    coldsSurgery: ["NON_AIRWAY", "MINOR_AIRWAY", "MAJOR_AIRWAY"],
    bloodType: ["A", "B", "AB", "O"],
    rhFactor: ["POSITIVE", "NEGATIVE"],
    mallampati: ["I", "II", "III", "IV"],
    neckMobility: ["FULL", "LIMITED", "FIXED"],
    upperLipBiteTest: ["CLASS_I", "CLASS_II", "CLASS_III"],
    cormackLehane: ["I", "IIa", "IIb", "III", "IV"],
    asaScore: ["I", "II", "III", "IV", "V", "VI"],
  },
  intraop: {
    airwayDevice: ["FACE_MASK", "LMA", "ORAL_ETT", "NASAL_ETT", "SURGICAL_AIRWAY"],
    volatileAgent: ["SEVOFLURANE", "DESFLURANE", "ISOFLURANE"],
    cormackLehane: ["I", "IIa", "IIb", "III", "IV"],
  },
  postop: {
    disposition: POSTOP_DISPOSITIONS,
    pediatricPainScale: ["FLACC", "FPS_R", "NRS"],
  },
}

export const CLINICAL_ENUM_RULES: Readonly<Record<ClinicalSection, Readonly<Record<string, readonly string[]>>>> = ENUM_RULES

const STRING_MAX: Record<ClinicalSection, Record<string, number>> = {
  preop: {
    diagnosis: 1000,
    plannedProcedure: 1000,
    icdCode: 20,
    teamNotes: 500,
    physicalExamReport: 500,
    notes: 2000,
    familyAnesthesiaDetails: 500,
    difficultAirwayNotes: 500,
  },
  intraop: {
    airwayNotes: 2000,
    dltType: 50,
    dltSide: 20,
    premedicationEvening: 500,
    premedicationMorning: 500,
    bloodProductsNote: 1000,
    complications: 2000,
  },
  postop: {
    complications: 2000,
    dispositionNotes: 1000,
  },
}

export const CLINICAL_STRING_LIMITS: Readonly<Record<ClinicalSection, Readonly<Record<string, number>>>> = STRING_MAX

const BOOLEAN_FIELDS: Record<ClinicalSection, Set<string>> = {
  preop: new Set([
    "aiOptIn", "allergies", "latexAllergy", "familyAnesthesiaProblems",
    "unexplainedAnaesthesiaComplications", "malignantHyperthermiaHistory",
    "dentalProsthetics", "looseTeeth", "smoking", "substanceAbuse",
    "heartArrhythmia", "bpUnobtainable", "heartRateUnobtainable",
    "spO2Unobtainable", "temperatureUnobtainable",
    "respiratoryRateUnobtainable", "retrognathia", "prominentIncisors",
    "facialHair", "difficultAirwayHistory", "anticipatedDifficultAirway",
    "airwayUnobtainable",
    "elective", "emergencySurgery",
    "povocSurgeryAtLeast30Minutes", "povocAgeAtLeast3Years",
    "povocStrabismusSurgery", "povocHistory", "coldsApplicable",
  ]),
  intraop: new Set([
    "cuffed", "ippv", "jetVentilation", "fob", "oralCuffed", "nasalCuffed",
    "ecg", "urinaryCatheter", "stomachTube", "spO2Monitor", "invasiveBP",
    "cvpMonitor", "bglMonitor", "bloodGasMonitor", "neuroMonitor", "nbpMonitor",
    "etco2Monitor", "tempMonitor", "paCatheter", "tee", "bis",
    "entropyMonitor", "nirsMonitor", "evokedPotentials", "tofMonitor",
  ]),
  postop: new Set([
    "ponv", "recoveryBpUnobtainable", "recoveryHeartRateUnobtainable",
    "recoverySpO2Unobtainable", "recoveryTemperatureUnobtainable",
  ]),
}

function issue(
  code: ClinicalIssueCode,
  path: string,
  extra: Partial<ClinicalIssue> = {},
): ClinicalIssue {
  return { code, path: [path], severity: "error", ...extra }
}

function readinessResult(issues: ClinicalIssue[]): ClinicalReadinessResult {
  const blockers = issues.filter(candidate => candidate.severity === "error")
  const warnings = issues.filter(candidate => candidate.severity === "warning")
  return { valid: blockers.length === 0, issues, blockers, warnings }
}

function validatePatch(section: ClinicalSection, patch: Record<string, unknown>): ClinicalValidationResult {
  const issues: ClinicalIssue[] = []
  for (const [field, rule] of Object.entries(NUMBER_RULES[section])) {
    const raw = patch[field]
    if (raw === undefined || raw === null || raw === "") continue
    const value = typeof raw === "number" ? raw : Number(raw)
    if (!Number.isFinite(value)) {
      issues.push(issue("invalid_type", field))
      continue
    }
    const normalized = rule.integer ? Math.round(value) : value
    if (normalized < rule.min || normalized > rule.max || (rule.step && normalized % rule.step !== 0)) {
      issues.push(issue("out_of_range", field, { min: rule.min, max: rule.max }))
    }
  }
  for (const [field, allowed] of Object.entries(ENUM_RULES[section])) {
    const value = patch[field]
    if (value === undefined || value === null || value === "") continue
    if (typeof value !== "string" || !allowed.includes(value)) {
      issues.push(issue("invalid_value", field, { allowed }))
    }
  }
  for (const [field, max] of Object.entries(STRING_MAX[section])) {
    const value = patch[field]
    if (value === undefined || value === null) continue
    if (typeof value !== "string") issues.push(issue("invalid_type", field))
    else if (value.length > max) issues.push(issue("too_long", field, { max }))
  }
  for (const field of BOOLEAN_FIELDS[section]) {
    const value = patch[field]
    if (value !== undefined && value !== null && typeof value !== "boolean") {
      issues.push(issue("invalid_type", field))
    }
  }
  return { valid: issues.length === 0, issues }
}

export const validatePreopPatch = (patch: Record<string, unknown>) => validatePatch("preop", patch)
export const validateIntraopPatch = (patch: Record<string, unknown>) => validatePatch("intraop", patch)
export const validatePostopPatch = (patch: Record<string, unknown>) => validatePatch("postop", patch)

function isFilledNumber(value: unknown): boolean {
  return typeof value === "number" && Number.isFinite(value)
}

function isNonEmptyArray(value: unknown): boolean {
  return Array.isArray(value) && value.length > 0
}

function wallClockMinutes(value: unknown): number | null {
  if (typeof value !== "string") return null
  const match = value.match(/^(\d{1,2}):(\d{2})/)
  if (!match) return null
  const hours = Number(match[1])
  const minutes = Number(match[2])
  if (hours > 23 || minutes > 59) return null
  return hours * 60 + minutes
}

function hasInvalidIntraopOrder(intraop: Record<string, unknown>): boolean {
  if (intraop.startedAt && intraop.endedAt) {
    const startedAt = Date.parse(String(intraop.startedAt))
    const endedAt = Date.parse(String(intraop.endedAt))
    return Number.isFinite(startedAt) && Number.isFinite(endedAt) && startedAt >= endedAt
  }
  const storedInstant = (value: unknown): number | null => {
    if (value instanceof Date) {
      const timestamp = value.getTime()
      return Number.isFinite(timestamp) ? timestamp : null
    }
    if (typeof value !== "string" || !value.includes("T")) return null
    const timestamp = Date.parse(value)
    return Number.isFinite(timestamp) ? timestamp : null
  }
  const storedStart = storedInstant(intraop.startTime)
  const storedEnd = storedInstant(intraop.endTime)
  if (storedStart != null && storedEnd != null) return storedStart >= storedEnd

  const start = wallClockMinutes(intraop.startTime)
  const end = wallClockMinutes(intraop.endTime)
  if (start == null || end == null) return false
  if (start === end) return true
  return intraop.endTimeNextDay !== true && end < start
}

/**
 * An age is complete only where it agrees with the mode it was recorded under.
 *
 * A twelve-year-old carried in an adult-mode record is not a complete adult
 * age, and the server refuses that write in any case -- accepting it here only
 * moves the refusal to the moment the clinician presses save. The web form
 * already checked both directions; this side checked only the paediatric one,
 * so the two clients disagreed about whether the same case was finished.
 */
function hasCompleteClinicalAge(preop: Record<string, unknown>): boolean {
  if (preop.clinicalMode !== "PEDIATRIC") {
    return isFilledNumber(preop.ageYears)
      && !isPediatricAge({ value: Number(preop.ageYears), unit: "YEARS" })
  }
  const value = preop.ageValue
  const unit = preop.ageUnit
  return typeof value === "number"
    && Number.isFinite(value)
    && (unit === "DAYS" || unit === "MONTHS" || unit === "YEARS")
    && isPediatricAge({ value, unit: unit as PediatricAgeUnit })
}

function hasAnyClinicalAge(preop: Record<string, unknown>): boolean {
  return preop.ageYears !== undefined
    || preop.ageValue !== undefined
    || preop.ageUnit !== undefined
}

/**
 * Which preoperative vital signs a site requires, per population, from Status
 * (10.6.0). A paediatric list often has no preoperative vitals at all, so a
 * hospital can make the section optional, or keep it and let individual
 * readings go. Leaving a reading out of the requirement never hides it: the
 * form still offers it and the record keeps whatever was entered.
 *
 * Absent (an older server, or before the case read arrives) means all three,
 * the rule every release before 10.6.0 applied. SpO2 and temperature were
 * never required and are not part of it.
 */
export type PreopVitalsRequirement = {
  bloodPressure: boolean
  heartRate: boolean
  respiratoryRate: boolean
}

export const ALL_PREOP_VITALS_REQUIRED: Readonly<PreopVitalsRequirement> = Object.freeze({
  bloodPressure: true,
  heartRate: true,
  respiratoryRate: true,
})

function preopVitalsMissing(
  preop: Record<string, unknown>,
  required: PreopVitalsRequirement,
): { bloodPressure: boolean; heartRate: boolean; respiratoryRate: boolean } {
  return {
    bloodPressure: required.bloodPressure
      && preop.bpUnobtainable !== true
      && (!isFilledNumber(preop.bpSystolic) || !isFilledNumber(preop.bpDiastolic)),
    heartRate: required.heartRate && preop.heartRateUnobtainable !== true && !isFilledNumber(preop.heartRate),
    respiratoryRate: required.respiratoryRate
      && preop.respiratoryRateUnobtainable !== true
      && !isFilledNumber(preop.respiratoryRate),
  }
}

/** Below this a child does not open the mouth on request, and Mallampati cannot be scored. */
export const MALLAMPATI_FROM_DAYS = 5 * 365.25

/** Whether the Mallampati class is asked for before the case can go on (10.18.0): not of a child under 5 years. */
export function mallampatiRequired(preop: Record<string, unknown>): boolean {
  if (preop.airwayUnobtainable === true) return false
  if (preop.clinicalMode !== "PEDIATRIC") return true
  const { ageValue: value, ageUnit: unit } = preop
  if (typeof value !== "number" || (unit !== "DAYS" && unit !== "MONTHS" && unit !== "YEARS")) return true
  const age = normalizePediatricAge({ value, unit })
  return !age || age.approximateDays < 0 || age.approximateDays >= Math.floor(MALLAMPATI_FROM_DAYS)
}

export function evaluatePreopReadiness(
  preop: Record<string, unknown> | null | undefined,
  vitals: PreopVitalsRequirement = ALL_PREOP_VITALS_REQUIRED,
): ClinicalValidationResult {
  if (!preop) return { valid: false, issues: [issue("missing_preop", "preop")] }
  const issues: ClinicalIssue[] = []
  if (!hasCompleteClinicalAge(preop)) issues.push(issue("missing_age", preop.clinicalMode === "PEDIATRIC" ? "ageValue" : "ageYears"))
  if (preop.sex == null || preop.sex === "" || preop.sex === "UNKNOWN") issues.push(issue("missing_sex", "sex"))
  if (!isFilledNumber(preop.heightCm)) issues.push(issue("missing_height", "heightCm"))
  if (!isFilledNumber(preop.weightKg)) issues.push(issue("missing_weight", "weightKg"))
  if (!isNonEmptyArray(preop.diagnoses) && !String(preop.diagnosis ?? "").trim()) {
    issues.push(issue("missing_diagnosis", "diagnoses"))
  }
  if (!hasPlannedProcedure(preop)) {
    issues.push(issue("missing_procedure", "procedures"))
  }
  const missingVitals = preopVitalsMissing(preop, vitals)
  if (missingVitals.bloodPressure) issues.push(issue("missing_blood_pressure", "bpSystolic"))
  if (missingVitals.heartRate) issues.push(issue("missing_heart_rate", "heartRate"))
  if (missingVitals.respiratoryRate) issues.push(issue("missing_respiratory_rate", "respiratoryRate"))
  if (!preop.mallampati && mallampatiRequired(preop)) {
    issues.push(issue("missing_airway", "mallampati"))
  }
  if (!preop.asaScore) issues.push(issue("missing_asa", "asaScore"))
  return { valid: issues.length === 0, issues }
}

function endedLog(intraop: Record<string, unknown>): { endedAt: string | Date; log: ReturnType<typeof parseLogEvents> } | null {
  const endedAt = intraop.endedAt
  if (!(typeof endedAt === "string" || endedAt instanceof Date)) return null
  const keyEvents = intraop.keyEvents
  const raw = Array.isArray(keyEvents)
    ? keyEvents
    : keyEvents && typeof keyEvents === "object" && Array.isArray((keyEvents as { log?: unknown }).log)
      ? (keyEvents as { log: unknown[] }).log
      : []
  return { endedAt, log: parseLogEvents(raw) }
}

function hasEntriesAfterEnd(intraop: Record<string, unknown>): boolean {
  const ended = endedLog(intraop)
  return ended != null && intraopEventsAfter(ended.log, ended.endedAt).length > 0
}

function hasRunningAtEnd(intraop: Record<string, unknown>): boolean {
  const ended = endedLog(intraop)
  return ended != null && intraopRunningAtEnd(ended.log, ended.endedAt).length > 0
}

function hasUnconfirmedStops(intraop: Record<string, unknown>): boolean {
  const ended = endedLog(intraop)
  return ended != null && intraopUnconfirmedStops(ended.log, ended.endedAt).length > 0
}

export function evaluateIntraopReadiness(
  intraop: Record<string, unknown> | null | undefined,
): ClinicalReadinessResult {
  const issues: ClinicalIssue[] = []
  if (!intraop || (!intraop.startedAt && !intraop.startTime)) {
    issues.push(issue("missing_start_time", "intraop.startedAt"))
  }
  if (!intraop || (!intraop.endedAt && !intraop.endTime)) {
    issues.push(issue("missing_end_time", "intraop.endedAt"))
  }
  if (!isNonEmptyArray(intraop?.techniques)) {
    issues.push(issue("missing_technique", "intraop.techniques"))
  }
  if (
    intraop
    && (intraop.startedAt || intraop.startTime)
    && (intraop.endedAt || intraop.endTime)
    && hasInvalidIntraopOrder(intraop)
  ) {
    issues.push(issue("invalid_intraop_times", "intraop.endTime"))
  }

  // What is left open at the end is asked while still in intraop (10.9.0), where it can be settled: a planned entry still dated
  // after the case end (happened or not), and a stop entered ahead of its time (stopped, or still running). Finalising used to be
  // the first to refuse, from the postoperative screen, after Continue had let the case through.
  if (intraop && hasEntriesAfterEnd(intraop)) issues.push(issue("entries_after_case_end", "intraop.keyEvents"))
  if (intraop && hasUnconfirmedStops(intraop)) issues.push(issue("unconfirmed_stops", "intraop.keyEvents"))
  // Something that ran and was never stopped nor marked as continuing after the case (10.9.0).
  if (intraop && hasRunningAtEnd(intraop)) issues.push(issue("running_at_case_end", "intraop.keyEvents"))

  if (intraop) {
    const warning = (code: ClinicalIssueCode, path: string) =>
      issues.push(issue(code, path, { severity: "warning" }))
    const timetableData = (
      intraop.timetableData
      && typeof intraop.timetableData === "object"
      && !Array.isArray(intraop.timetableData)
    ) ? intraop.timetableData as Record<string, unknown> : {}
    const projectedKeyEvents = (
      intraop.keyEvents
      && typeof intraop.keyEvents === "object"
      && !Array.isArray(intraop.keyEvents)
    ) ? intraop.keyEvents as Record<string, unknown> : {}
    const timetable = Object.keys(timetableData).length > 0
      ? timetableData
      : projectedKeyEvents
    const keyEvents = Array.isArray(intraop.keyEvents)
      ? intraop.keyEvents
      : Array.isArray(projectedKeyEvents.log) ? projectedKeyEvents.log : []
    const eventTypes = new Set(keyEvents.flatMap(event =>
      event && typeof event === "object" && typeof (event as { type?: unknown }).type === "string"
        ? [(event as { type: string }).type]
        : [],
    ))
    const hasArray = (key: string) =>
      isNonEmptyArray(intraop[key]) || isNonEmptyArray(timetable[key])
    const hasAirway = hasArray("airwayDevices")
      || hasArray("ventilationModes")
      || typeof intraop.airwayDevice === "string"
    const hasMonitoring = [
      "ecg", "spO2Monitor", "nbpMonitor", "etco2Monitor", "tempMonitor",
      "invasiveBP", "cvpMonitor", "paCatheter", "tee", "bis",
      "entropyMonitor", "nirsMonitor", "evokedPotentials", "tofMonitor",
      "bglMonitor", "bloodGasMonitor", "urinaryCatheter", "stomachTube",
    ].some(field => intraop[field] === true)
    const hasVitals = hasArray("vitals")
      || isNonEmptyArray(intraop.timeSeriesData)
      || eventTypes.has("vital")
    const hasMedication = hasArray("drugs")
      || hasArray("infusions")
      || hasArray("agents")
      || isNonEmptyArray(intraop.drugsAdministered)
      || ["drug", "infusion_start", "agent_start"].some(type => eventTypes.has(type))
    const hasFluids = hasArray("fluids")
      || ["fluid_start", "fluid_bolus"].some(type => eventTypes.has(type))
      || ["crystalloidsMl", "colloidsMl", "bloodMl", "infusionsMl"].some(field =>
        typeof intraop[field] === "number" && Number(intraop[field]) > 0,
      )
    // A spinal, a block or infiltration alone has no airway device to record (10.18.0).
    const techniques = Array.isArray(intraop.techniques) ? intraop.techniques.filter((code): code is string => typeof code === "string") : []
    const airwayExpected = techniques.length === 0 || techniques.some(code => !["neuraxial", "block", "local"].includes(techniqueFamily(code)))
    if (!hasAirway && airwayExpected) warning("missing_airway_documentation", "intraop.airwayDevices")
    if (!hasArray("positions")) warning("missing_position", "intraop.positions")
    if (!hasMonitoring) warning("missing_monitoring", "intraop.monitoring")
    if (!hasArray("vascularAccesses")) warning("missing_vascular_access", "intraop.vascularAccesses")
    if (!hasVitals) warning("missing_vitals", "intraop.vitals")
    if (!hasMedication) warning("missing_medications", "intraop.medications")
    if (!hasFluids) warning("missing_fluids", "intraop.fluids")
    // A complication entered on the timeline is documentation too (10.18.0).
    const hasTimelineComplication = eventTypes.has("complication") || keyEvents.some(event => isArrestStart(event as LogEvent))
    if (!String(intraop.complications ?? "").trim() && !hasTimelineComplication) {
      warning("missing_complication_documentation", "intraop.complications")
    }
  }
  return readinessResult(issues)
}

export type PreopAllocationInput = {
  diagnosis?: string | null
  diagnoses?: unknown[] | null
  plannedProcedure?: string | null
  procedures?: unknown[] | null
  /** The planned procedure is not yet known (10.0.0). */
  procedureUndetermined?: boolean | null
  asaScore?: string | null
  sex?: string | null
  ageYears?: number | null
  /** A neonate or infant is recorded as a value plus a unit, not in years. */
  ageValue?: number | null
  ageUnit?: string | null
}

/**
 * Whether a preoperative assessment carries enough to schedule the case --
 * the dashboard's "awaiting allocation", as distinct from "still in
 * consultation".
 *
 * The two clients had answered this differently, and not merely by degree:
 * web asked for diagnosis, procedure and ASA; mobile asked for procedure,
 * ASA, age and sex. Each demanded something the other did not, so the same
 * case could be shown as ready to schedule on one and not the other.
 *
 * This is the union, which is the only merge that makes neither client more
 * permissive than it already was. It is a product rule rather than a clinical
 * safety one -- nothing is refused on the strength of it, it only decides
 * which badge a row wears -- so if the department wants a different bar, this
 * is the single place to move it.
 *
 * Age counts either way it can be recorded: `ageYears`, or the value+unit an
 * infant is entered as.
 */
export function preopReadyForAllocation(preop: PreopAllocationInput | null | undefined): boolean {
  if (!preop) return false
  const hasDiagnosis = !!preop.diagnosis || (preop.diagnoses?.length ?? 0) > 0
  const hasProcedure = hasPlannedProcedure(preop)
  const hasAge = preop.ageYears != null || (preop.ageValue != null && !!preop.ageUnit)
  // UNKNOWN is a truthy string meaning "nobody has recorded this yet", so it
  // has to fail here exactly as a blank does.
  const hasSex = !!preop.sex && preop.sex !== "UNKNOWN"
  return hasDiagnosis && hasProcedure && !!preop.asaScore && hasAge && hasSex
}

export function evaluatePostopReadiness(
  postop: Record<string, unknown> | null | undefined,
  clinicalMode: ClinicalMode = "ADULT",
): ClinicalValidationResult {
  if (!postop) return { valid: false, issues: [issue("missing_postop", "postop")] }
  const issues: ClinicalIssue[] = []
  // Every component, not merely one. Accepting a single subscore let a partial
  // assessment finalise, and the missing components were then counted as zero
  // — documenting a patient nobody had looked at as unresponsive and apnoeic.
  // A child is scored on Steward instead of Aldrete (10.0.0), and only on it.
  if (recoveryScoreFor(clinicalMode) === "STEWARD") {
    const missingSteward = STEWARD_FIELDS.filter(field => postop[field] == null)
    if (missingSteward.length) issues.push(issue("missing_steward", `postop.${missingSteward[0]}`))
  } else {
    const missingAldrete = ALDRETE_FIELDS.filter(field => postop[field] == null)
    if (missingAldrete.length) {
      issues.push(issue("missing_aldrete", `postop.${missingAldrete[0]}`))
    }
  }
  if (!postop.disposition) issues.push(issue("missing_disposition", "postop.disposition"))
  return { valid: issues.length === 0, issues }
}

export type CaseReadinessInput = {
  /**
   * The mode recorded on the Case row is authoritative. Preoperative rows
   * predate the mode column and cannot safely select the age scale on their
   * own.
   */
  clinicalMode: ClinicalMode
  preop?: Record<string, unknown> | null
  intraop?: Record<string, unknown> | null
  postop?: Record<string, unknown> | null
  /**
   * The site's preoperative vitals rule for this case's population (10.6.0).
   * The server reads it from the profile; absent means all three required.
   */
  preopVitals?: PreopVitalsRequirement
}

export function evaluateCaseFinalization(input: CaseReadinessInput): ClinicalValidationResult {
  const issues: ClinicalIssue[] = []
  if (!input.preop) {
    issues.push(issue("missing_preop", "preop"))
  } else {
    // Existence was the only test, so a draft with nothing but an id could be
    // finalised through the API. The clients do block it, but client validation
    // cannot be the invariant for a hospital record: a direct call, an older
    // client, or an offline patch replayed out of order all bypass it.
    //
    // The optional sections report "optional" rather than "empty", so this
    // reduces to the five that are genuinely required: demographics, case
    // details, physical examination, airway and ASA.
    // The Case row is the source of truth for the clinical mode. The
    // preoperative row may not carry it (especially for imported/older
    // records), and trusting that row would silently evaluate a pediatric
    // age using adult rules.
    const preop = { ...input.preop, clinicalMode: input.clinicalMode }
    const sections = evaluatePreopSectionCompletion(preop, input.preopVitals)
    for (const [section, completion] of Object.entries(sections)) {
      if (completion === "empty" || completion === "incomplete") {
        issues.push(issue("incomplete_preop", `preop.${section}`))
      }
    }
  }
  issues.push(...evaluateIntraopReadiness(input.intraop).issues)
  // Nothing may remain after the end (1.4.9) and a stop entered ahead of its time is confirmed or withdrawn first (9.13.0): both
  // are intraop readiness blockers now (10.9.0), so they are in the intraop issues above.
  issues.push(...evaluatePostopReadiness(input.postop, input.clinicalMode).issues)
  // A procedure planned as not yet known is finalised only once the
  // procedure done is recorded (10.0.0).
  if (input.postop && input.preop?.procedureUndetermined === true && !hasPerformedProcedure(input.postop)) {
    issues.push(issue("missing_performed_procedure", "postop.performedProcedures"))
  }
  if (hasUnacknowledgedAllergyConflict(input.preop, input.intraop)) {
    issues.push(issue("unacknowledged_allergy_conflict", "intraop.medications", { severity: "warning" }))
  }
  return { valid: issues.every(candidate => candidate.severity !== "error"), issues }
}

/**
 * A drug given that clashes with a recorded allergy, without the clinician
 * having acknowledged it (1.5.0). Happens when the allergy was recorded after
 * the dose -- typed later, or arriving from the hospital system mid-case. A
 * warning, never a blocker: the dose was given, and what is wanted is that
 * somebody looks.
 */
function hasUnacknowledgedAllergyConflict(
  preop: Record<string, unknown> | null | undefined,
  intraop: Record<string, unknown> | null | undefined,
): boolean {
  const allergies = allergyRecords(preop)
  if (allergies.length === 0 || !intraop) return false
  const keyEvents = intraop.keyEvents
  const log = parseLogEvents(Array.isArray(keyEvents)
    ? keyEvents
    : keyEvents && typeof keyEvents === "object" ? (keyEvents as { log?: unknown }).log : [])
  const timetable = (intraop.timetableData && typeof intraop.timetableData === "object"
    ? intraop.timetableData
    : keyEvents && typeof keyEvents === "object" && !Array.isArray(keyEvents) ? keyEvents : {}) as {
    drugs?: unknown[]; infusions?: unknown[]
  }
  const given = [
    ...log.filter(event => event.type === "drug" || event.type === "infusion_start"),
    ...[...(timetable.drugs ?? []), ...(timetable.infusions ?? [])]
      .filter((row): row is Record<string, unknown> => !!row && typeof row === "object"),
  ]
  return given.some(dose => {
    const name = typeof dose.name === "string" ? dose.name : ""
    if (!name) return false
    const acknowledged = new Set(
      Array.isArray(dose.allergyAck) ? dose.allergyAck.map(ack => (ack as { allergy?: unknown }).allergy) : [],
    )
    return allergyConflicts(allergies, {
      name,
      atcCode: typeof dose.atcCode === "string" ? dose.atcCode : null,
      inn: typeof dose.inn === "string" ? dose.inn : null,
    }).some(conflict => !acknowledged.has(conflict.allergy))
  })
}

export const PREOP_SECTIONS = [
  "demographics",
  "case_details",
  "medical_history",
  "current_medications",
  "anamnesis",
  "physical_exam",
  "airway",
  "labs",
  "risk_scores",
] as const

export type PreopSection = (typeof PREOP_SECTIONS)[number]
export type SectionCompletion = "empty" | "incomplete" | "complete" | "optional"

export function evaluatePreopSectionCompletion(
  preop: Record<string, unknown> | null | undefined,
  vitals: PreopVitalsRequirement = ALL_PREOP_VITALS_REQUIRED,
): Record<PreopSection, SectionCompletion> {
  const value = preop ?? {}
  const filled = (...fields: string[]) => fields.some(field => {
    const candidate = value[field]
    return candidate !== undefined
      && candidate !== null
      && candidate !== ""
      && (!Array.isArray(candidate) || candidate.length > 0)
  })
  const demographicsComplete = hasCompleteClinicalAge(value)
    && typeof value.sex === "string"
    && value.sex !== "UNKNOWN"
    && isFilledNumber(value.heightCm)
    && isFilledNumber(value.weightKg)
  const caseComplete = (
    isNonEmptyArray(value.diagnoses) || Boolean(String(value.diagnosis ?? "").trim())
  ) && (
    hasPlannedProcedure(value)
  )
  const missingVitals = preopVitalsMissing(value, vitals)
  const physicalComplete = !missingVitals.bloodPressure && !missingVitals.heartRate && !missingVitals.respiratoryRate
  // Nothing required: the section is optional, like medical history, until a
  // reading is entered.
  const physicalOptional = !vitals.bloodPressure && !vitals.heartRate && !vitals.respiratoryRate
  const physicalFilled = filled("bpSystolic", "bpDiastolic", "heartRate", "respiratoryRate")
  const airwayComplete = value.airwayUnobtainable === true || Boolean(value.mallampati)
  return {
    demographics: demographicsComplete
      ? "complete"
      : hasAnyClinicalAge(value) || filled("sex", "heightCm", "weightKg") ? "incomplete" : "empty",
    case_details: caseComplete
      ? "complete"
      : filled("diagnoses", "diagnosis", "procedures", "plannedProcedure", "procedureUndetermined") ? "incomplete" : "empty",
    medical_history: filled("comorbidities", "allergies", "smoking", "substanceAbuse") ? "complete" : "optional",
    current_medications: filled("currentMedications") ? "complete" : "optional",
    anamnesis: filled(
      "familyAnesthesiaProblems", "unexplainedAnaesthesiaComplications",
      "malignantHyperthermiaHistory", "dentalProsthetics", "looseTeeth",
      "difficultAirwayHistory",
    ) ? "complete" : "optional",
    physical_exam: physicalOptional
      ? physicalFilled ? "complete" : "optional"
      : physicalComplete
        ? "complete"
        : physicalFilled ? "incomplete" : "empty",
    airway: airwayComplete
      ? "complete"
      : mallampatiRequired(value)
        ? filled("mallampati", "mouthOpeningCm", "thyromental", "neckMobility") ? "incomplete" : "empty"
        : filled("mouthOpeningCm", "thyromental", "neckMobility") ? "complete" : "optional",
    labs: filled("labResults") ? "complete" : "optional",
    risk_scores: value.asaScore ? "complete" : "incomplete",
  }
}
import { ALDRETE_FIELDS, POSTOP_DISPOSITIONS, STEWARD_FIELDS, recoveryScoreFor } from "./postop"
