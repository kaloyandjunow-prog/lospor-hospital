import { localDateKey, localTimeOf, startInstantForWallClock } from "./intraop-time"
import {
  APAGBI_FASTING_POLICY_2023,
  PEDIATRIC_FASTING_CATEGORIES,
  type PediatricFastingCategory,
} from "./pediatric"

/**
 * Nil by mouth for both populations (10.14.0).
 *
 * A planned case gets an assignment: stop each kind of intake so many hours
 * before surgery (children APAGBI 2023, adults the ASA 2017 / ESAIC 2011 times),
 * which the ward reads as an order. An emergency gets a record instead: when
 * the patient last ate and drank, or that nobody knows. The record is never
 * judged against the moment of the visit (the 4.6.0 lesson); it says from
 * when the patient counts as fasted, which stays true whenever it is read.
 */

export type FastingPopulation = "ADULT" | "PEDIATRIC"

export type AdultFastingCategory =
  | "CLEAR_FLUIDS"
  | "NON_HUMAN_MILK"
  | "LIGHT_MEAL"
  | "FATTY_MEAL"

export type FastingCategory = PediatricFastingCategory | AdultFastingCategory

export const ADULT_FASTING_CATEGORIES: readonly AdultFastingCategory[] = [
  "CLEAR_FLUIDS",
  "NON_HUMAN_MILK",
  "LIGHT_MEAL",
  "FATTY_MEAL",
]

export type FastingPolicy = {
  id: string
  version: string
  sourceId: string
  /** The guideline as people name it, for the form's footnote. */
  name?: string
  population: FastingPopulation
  minimumHours: Partial<Record<FastingCategory, number>>
}

/**
 * Adults: clear fluids 2 h, non-human milk and a light meal 6 h, fried or
 * fatty food 8 h (ASA practice guidelines 2017, unchanged in the 2023 update;
 * ESAIC 2011 gives the same 2 h and 6 h).
 */
export const ADULT_FASTING_POLICY: FastingPolicy = {
  id: "ASA_ESAIC_ADULT_FASTING",
  version: "2017",
  sourceId: "ASA_FASTING_2017",
  name: "ASA 2017 · ESAIC 2011",
  population: "ADULT",
  minimumHours: { CLEAR_FLUIDS: 2, NON_HUMAN_MILK: 6, LIGHT_MEAL: 6, FATTY_MEAL: 8 },
}

export const PEDIATRIC_FASTING_POLICY: FastingPolicy = { ...APAGBI_FASTING_POLICY_2023, name: "APAGBI 2023", population: "PEDIATRIC" }

/** The id an assignment carries when the hospital set its own times in Status. */
export const HOSPITAL_FASTING_POLICY_ID = "HOSPITAL"

export function fastingCategoriesFor(population: FastingPopulation): readonly FastingCategory[] {
  return population === "PEDIATRIC" ? PEDIATRIC_FASTING_CATEGORIES : ADULT_FASTING_CATEGORIES
}

/** Whole and half hours, 0 to 24: what a time in Status or on the form may be. */
export function isFastingHours(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 24 && Math.round(value * 2) === value * 2
}

/**
 * The hospital's own minimums, kept to the population's categories and to
 * valid hours. Anything else is dropped, so a bad row reads as the guideline.
 */
export function hospitalFastingHoursOf(
  population: FastingPopulation,
  hours: Partial<Record<string, unknown>> | null | undefined,
): Partial<Record<FastingCategory, number>> {
  const out: Partial<Record<FastingCategory, number>> = {}
  for (const category of fastingCategoriesFor(population)) {
    const value = hours?.[category]
    if (isFastingHours(value)) out[category] = value
  }
  return out
}

/**
 * The policy a case follows: the guideline, with the hospital's own minimums
 * over it where Status set them. Any change from the guideline makes it the
 * hospital's policy, so a printed sheet never credits a guideline with times
 * it does not give.
 */
export function fastingPolicyFor(
  population: FastingPopulation,
  hospitalHours?: Partial<Record<string, unknown>> | null,
): FastingPolicy {
  const guideline = population === "PEDIATRIC" ? PEDIATRIC_FASTING_POLICY : ADULT_FASTING_POLICY
  const own = hospitalFastingHoursOf(population, hospitalHours)
  const changed = Object.entries(own).some(([category, value]) => guideline.minimumHours[category as FastingCategory] !== value)
  if (!changed) return guideline
  return {
    id: HOSPITAL_FASTING_POLICY_ID,
    version: guideline.version,
    sourceId: guideline.sourceId,
    population,
    minimumHours: { ...guideline.minimumHours, ...own },
  }
}

export function fastingMinimumHours(policy: FastingPolicy, category: FastingCategory): number {
  return policy.minimumHours[category] ?? 0
}

// ── Planned cases: the assignment ──────────────────────────────────────────

export type FastingAssignment = {
  category: FastingCategory
  hoursBefore: number
  policyId: string
  policyVersion: string
}

/** The policy's minimum for every category of its population, as a starting assignment. */
export function fastingAssignmentsFor(policy: FastingPolicy): FastingAssignment[] {
  return fastingCategoriesFor(policy.population).map(category => ({
    category,
    hoursBefore: fastingMinimumHours(policy, category),
    policyId: policy.id,
    policyVersion: policy.version,
  }))
}

export function isAssignmentBelowPolicy(
  assignment: Pick<FastingAssignment, "category" | "hoursBefore">,
  policy: FastingPolicy,
): boolean {
  return assignment.hoursBefore < fastingMinimumHours(policy, assignment.category)
}

// ── Emergencies: the record of the last intake ─────────────────────────────

export type FastingIntake = {
  category: FastingCategory
  /** ISO instant of the last intake of this kind. */
  lastAt: string
}

/**
 * A last-intake time typed as a clock time ("22:30"), as the instant it
 * meant: the latest such time not after now, so 22:30 typed at 03:00 is
 * last night. Null for a time that is not HH:MM or a zone that is not one.
 */
export function lastIntakeInstant(hhmm: string, now: Date, timeZone: string): string | null {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(hhmm)) return null
  const instant = startInstantForWallClock(now, hhmm, timeZone, 0)
  return instant ? instant.toISOString() : null
}

export type FastedFrom = {
  category: FastingCategory
  /** The last intake, "HH:MM" in the case's zone. */
  lastClock: string
  /** From when the patient counts as fasted for this intake, "HH:MM". */
  fastedClock: string
  /** The fasted time falls on a later day than the intake. */
  nextDay: boolean
  fastedAt: Date
}

/**
 * Each recorded intake with the time the patient counts as fasted from it.
 * Longest wait first: the line that matters most leads.
 */
export function fastedFromTimes(
  intakes: readonly FastingIntake[] | null | undefined,
  policy: FastingPolicy,
  timeZone: string | null | undefined,
): FastedFrom[] {
  if (!intakes?.length || !timeZone) return []
  const rows: FastedFrom[] = []
  for (const intake of intakes) {
    const last = new Date(intake.lastAt)
    if (Number.isNaN(last.getTime())) continue
    const fastedAt = new Date(last.getTime() + fastingMinimumHours(policy, intake.category) * 3_600_000)
    const lastClock = localTimeOf(last, timeZone)
    const fastedClock = localTimeOf(fastedAt, timeZone)
    const lastKey = localDateKey(last, timeZone)
    const fastedKey = localDateKey(fastedAt, timeZone)
    if (!lastClock || !fastedClock || !lastKey || !fastedKey) continue
    rows.push({ category: intake.category, lastClock, fastedClock, nextDay: fastedKey > lastKey, fastedAt })
  }
  return rows.sort((a, b) => b.fastedAt.getTime() - a.fastedAt.getTime())
}

// ── Aspiration risk ────────────────────────────────────────────────────────

export type AspirationRiskFactor =
  | "EMERGENCY"
  | "INTAKE_UNKNOWN"
  | "GLP1_AGONIST"
  | "DIABETIC_GASTROPARESIS"
  | "GERD_HIATAL_HERNIA"
  | "BOWEL_OBSTRUCTION"
  | "PREGNANCY"
  | "OPIOIDS"

/**
 * The factors read from the record (10.14.0), in the order they are listed.
 * Nobody ticks them: a diagnosis, a home medication or the pregnancy answer
 * puts one on the list, and taking it off the record takes it off the list.
 */
export const ASPIRATION_RISK_FACTORS: readonly { key: AspirationRiskFactor; labelEn: string; labelBg: string }[] = Object.freeze([
  { key: "GLP1_AGONIST", labelEn: "GLP-1 agonist (semaglutide, tirzepatide…)", labelBg: "GLP-1 агонист (семаглутид, тирзепатид…)" },
  { key: "DIABETIC_GASTROPARESIS", labelEn: "Diabetes with gastroparesis", labelBg: "Диабет с гастропареза" },
  { key: "GERD_HIATAL_HERNIA", labelEn: "Reflux or hiatal hernia", labelBg: "Рефлукс или хиатална херния" },
  { key: "BOWEL_OBSTRUCTION", labelEn: "Bowel obstruction", labelBg: "Чревна непроходимост" },
  { key: "PREGNANCY", labelEn: "Pregnancy", labelBg: "Бременност" },
  { key: "OPIOIDS", labelEn: "Opioids", labelBg: "Опиоиди" },
])

export const ASPIRATION_RISK_LABELS: Readonly<Record<AspirationRiskFactor, { en: string; bg: string }>> = Object.freeze({
  EMERGENCY: { en: "Emergency surgery", bg: "Спешна операция" },
  INTAKE_UNKNOWN: { en: "Last intake unknown", bg: "Последният прием е неизвестен" },
  GLP1_AGONIST: { en: "GLP-1 agonist", bg: "GLP-1 агонист" },
  DIABETIC_GASTROPARESIS: { en: "Diabetic gastroparesis", bg: "Диабетна гастропареза" },
  GERD_HIATAL_HERNIA: { en: "Reflux / hiatal hernia", bg: "Рефлукс / хиатална херния" },
  BOWEL_OBSTRUCTION: { en: "Bowel obstruction", bg: "Чревна непроходимост" },
  PREGNANCY: { en: "Pregnancy", bg: "Бременност" },
  OPIOIDS: { en: "Opioids", bg: "Опиоиди" },
})

type Tag = { label?: string | null; sub?: string | null; code?: string | null; icd10Code?: string | null; atcCode?: string | null }

const codeOf = (tag: Tag) => (tag.icd10Code ?? tag.code ?? "").toUpperCase().replace(/\s+/g, "")
const atcOf = (tag: Tag) => (tag.atcCode ?? tag.code ?? "").toUpperCase().replace(/\s+/g, "")
const textOf = (tag: Tag) => `${tag.label ?? ""} ${tag.sub ?? ""}`.toLowerCase()

/** A yes to the pregnancy question, in any shape the screens hold the answers in. */
export function pregnancyOnRecord(answers: unknown): boolean {
  if (!Array.isArray(answers)) return false
  return answers.some(raw => {
    const row = (raw ?? {}) as { stableKey?: unknown; question?: { stableKey?: unknown } | null; state?: unknown; answer?: unknown }
    const key = row.stableKey ?? row.question?.stableKey
    return key === "A13_PREGNANCY" && (row.state ?? row.answer) === "YES"
  })
}

const icdCoded = (tag: Tag) => /^[A-Z]\d/.test(codeOf(tag))
// A label is read only when the tag carries no ICD-10 code (a code is exact, and a different code is a different
// disease), and only the gastro-intestinal meanings: vesicoureteral reflux and a urinary or arterial obstruction are not
// reasons for a full stomach.
// \b does not see Cyrillic letters, so the Bulgarian abbreviation is bounded by what is not a letter instead.
const GERD_TEXT = /gastro-?o?esophageal|gastro-?oesophageal|(?<![\p{L}])gerd(?![\p{L}])|reflux (disease|oesophagitis|esophagitis)|hiatal|гастро-?езофагеал|(?<![\p{L}])герб(?![\p{L}])|рефлуксна болест|рефлуксен езофагит|хиатал/u
// A bare "reflux" or "рефлукс" is read as gastro-oesophageal unless it names the urinary tract or kidney.
const OTHER_REFLUX = /ureter|vesico|urinary|renal|kidney|nephr|уретер|везико|урин|бъбре|пикочн|нефр/u
const BARE_REFLUX = /reflux|рефлукс/u
const gerdText = (text: string) => GERD_TEXT.test(text) || (BARE_REFLUX.test(text) && !OTHER_REFLUX.test(text))
const BOWEL_OBSTRUCTION_TEXT = /(bowel|intestinal|gastrointestinal|small[- ]bowel|large[- ]bowel|pyloric|gastric outlet) obstruction|obstruction of (the )?(small |large )?(intestine|bowel|colon|pylorus|stomach)|gastric outlet|ileus|илеус|(чревна|механична|адхезивна|пилорна|дуоденална|странгулационна|обтурационна)\s+непроходимост|непроходимост на (червата|червото|тънките? черва|дебелите? черва|тънкото|дебелото|пилора|дванадесетопръстника|стомаха|сигмата|ректума)|непроходимост на (тънк|дебел|черв)/u

/**
 * The aspiration-risk factors on the record.
 * GLP-1: ATC A10BJ, tirzepatide A10BX16, or the name. Opioids: ATC N02A.
 * Gastroparesis K31.84 or a gastroparesis label; reflux K21, hiatal hernia
 * K44; obstruction K56; pregnancy a recorded yes.
 */
export function aspirationRisksOnRecord(record: {
  diagnoses?: readonly Tag[] | null
  comorbidities?: readonly Tag[] | null
  medications?: readonly Tag[] | null
  pregnant?: boolean | null
}): AspirationRiskFactor[] {
  const conditions = [...(record.diagnoses ?? []), ...(record.comorbidities ?? [])]
  const medications = record.medications ?? []
  const found = new Set<AspirationRiskFactor>()
  if (medications.some(tag => /^A10BJ|^A10BX16/.test(atcOf(tag)) || /semaglutid|liraglutid|dulaglutid|exenatid|tirzepatid|семаглутид|лираглутид|дулаглутид|ексенатид|тирзепатид/.test(textOf(tag)))) found.add("GLP1_AGONIST")
  if (medications.some(tag => /^N02A/.test(atcOf(tag)))) found.add("OPIOIDS")
  if (conditions.some(tag => /^K31\.?84/.test(codeOf(tag)) || /gastropares|гастропарез/.test(textOf(tag)))) found.add("DIABETIC_GASTROPARESIS")
  if (conditions.some(tag => /^K2[1]|^K44/.test(codeOf(tag)) || (!icdCoded(tag) && gerdText(textOf(tag))))) found.add("GERD_HIATAL_HERNIA")
  if (conditions.some(tag => /^K56/.test(codeOf(tag)) || (!icdCoded(tag) && BOWEL_OBSTRUCTION_TEXT.test(textOf(tag))))) found.add("BOWEL_OBSTRUCTION")
  if (record.pregnant === true) found.add("PREGNANCY")
  return ASPIRATION_RISK_FACTORS.map(item => item.key).filter(key => found.has(key))
}

/**
 * Why the patient is treated as having a full stomach: an emergency, an
 * unknown last intake, or any factor on the record. Empty means no reason.
 */
export function fullStomachReasons(input: {
  emergency?: boolean | null
  intakeUnknown?: boolean | null
  risks?: readonly unknown[] | null
}): AspirationRiskFactor[] {
  const reasons: AspirationRiskFactor[] = []
  if (input.emergency === true) reasons.push("EMERGENCY")
  if (input.emergency === true && input.intakeUnknown === true) reasons.push("INTAKE_UNKNOWN")
  const known = new Set<AspirationRiskFactor>(ASPIRATION_RISK_FACTORS.map(item => item.key))
  const risks = new Set((input.risks ?? []).filter((value): value is AspirationRiskFactor => typeof value === "string" && known.has(value as AspirationRiskFactor)))
  return [...reasons, ...ASPIRATION_RISK_FACTORS.map(item => item.key).filter(key => risks.has(key))]
}

// ── The ward's order, in words ─────────────────────────────────────────────

const CATEGORY_LABELS: Readonly<Record<FastingCategory, { en: string; bg: string }>> = Object.freeze({
  CLEAR_FLUIDS: { en: "Clear fluids", bg: "Бистри течности" },
  BREAST_MILK: { en: "Breast milk", bg: "Кърма" },
  INFANT_FORMULA_UNDER_1_YEAR: { en: "Infant formula", bg: "Адаптирано мляко" },
  SOLID_FOOD_OR_COW_MILK: { en: "Solid food or cow's milk", bg: "Твърда храна или краве мляко" },
  NON_HUMAN_MILK: { en: "Milk", bg: "Мляко" },
  LIGHT_MEAL: { en: "Light meal", bg: "Лека храна" },
  FATTY_MEAL: { en: "Fatty or fried food", bg: "Мазна или пържена храна" },
})

export function fastingCategoryLabel(category: FastingCategory, locale: "en" | "bg"): string {
  return CATEGORY_LABELS[category][locale]
}

/**
 * The assignment as the ward reads it: "Clear fluids 2 h, light meal 6 h
 * before surgery", shortest first. Empty for no assignment.
 */
export function fastingOrderText(
  assignments: readonly Pick<FastingAssignment, "category" | "hoursBefore">[] | null | undefined,
  locale: "en" | "bg",
): string {
  const rows = [...(assignments ?? [])].filter(row => isFastingHours(row.hoursBefore) && row.category in CATEGORY_LABELS)
  rows.sort((a, b) => a.hoursBefore - b.hoursBefore)
  if (rows.length === 0) return ""
  // One sentence: "Бистри течности 2 h, мляко 6 h, лека храна 6 h преди операцията".
  const parts = rows.map((row, index) => {
    const label = fastingCategoryLabel(row.category, locale)
    return `${index === 0 ? label : label.toLocaleLowerCase(locale)} ${row.hoursBefore} h`
  })
  return `${parts.join(", ")} ${locale === "bg" ? "преди операцията" : "before surgery"}`
}

// ── One reading for every screen ───────────────────────────────────────────

export type FastingOverview = {
  population: FastingPopulation
  /** The planned order, shortest first; empty for an emergency with a record. */
  order: { category: FastingCategory; hoursBefore: number }[]
  /** An emergency's record, longest wait first; with a start of surgery, whether each was fasted by then. */
  fastedFrom: (FastedFrom & { notFastedAtStart: boolean })[]
  intakeUnknown: boolean
  /** The aspiration-risk factors on the record (diagnoses, home medications, the pregnancy answer). */
  risks: AspirationRiskFactor[]
  /** Why the stomach counts as full; empty when nothing on record says so. */
  fullStomach: AspirationRiskFactor[]
}

/**
 * The nil-by-mouth state of a case as every screen shows it (10.14.0): the
 * form, the summary, the printout and the intraop record read it the same
 * way. The API keeps only one population's assignment, so whichever is
 * filled is the case's. An emergency shows its record; one with no record
 * (from before 10.14.0, or nothing entered yet) still shows any order.
 */
export function fastingOverview(
  preop: {
    clinicalMode?: unknown
    emergencySurgery?: unknown
    pediatricFasting?: unknown
    adultFasting?: unknown
    fastingIntake?: unknown
    fastingIntakeUnknown?: unknown
    diagnoses?: unknown
    comorbidities?: unknown
    currentMedications?: unknown
    preopAnswers?: unknown
    assessmentAnswers?: unknown
  } | null | undefined,
  opts: {
    timeZone?: string | null
    hospitalHours?: Partial<Record<string, number | null>> | null
    surgeryStart?: Date | string | null
    /** The pregnancy answer, where the screen holds the answers apart from the preop (the printout's questionnaire). */
    pregnant?: boolean | null
  } = {},
): FastingOverview {
  const p = preop ?? {}
  const assignments = (value: unknown) => Array.isArray(value)
    ? (value as { category?: unknown; hoursBefore?: unknown }[])
      .filter((row): row is { category: FastingCategory; hoursBefore: number } => typeof row?.category === "string" && typeof row.hoursBefore === "number")
      .map(row => ({ category: row.category, hoursBefore: row.hoursBefore }))
    : []
  const child = assignments(p.pediatricFasting)
  const population: FastingPopulation = p.clinicalMode === "PEDIATRIC" || child.length > 0 ? "PEDIATRIC" : "ADULT"
  const order = child.length > 0 ? child : assignments(p.adultFasting)
  const emergency = p.emergencySurgery === true
  const intakes = Array.isArray(p.fastingIntake)
    ? (p.fastingIntake as { category?: unknown; lastAt?: unknown }[])
      .filter((row): row is FastingIntake => typeof row?.category === "string" && typeof row.lastAt === "string")
    : []
  const unknown = p.fastingIntakeUnknown === true
  const record = emergency && (intakes.length > 0 || unknown)
  const start = opts.surgeryStart ? new Date(opts.surgeryStart) : null
  const startMs = start && !Number.isNaN(start.getTime()) ? start.getTime() : null
  const tags = (value: unknown) => Array.isArray(value) ? value.filter((tag): tag is Tag => !!tag && typeof tag === "object") : []
  const risks = aspirationRisksOnRecord({
    diagnoses: tags(p.diagnoses),
    comorbidities: tags(p.comorbidities),
    medications: tags(p.currentMedications),
    pregnant: opts.pregnant ?? (pregnancyOnRecord(p.preopAnswers) || pregnancyOnRecord(p.assessmentAnswers)),
  })
  return {
    population,
    order: record ? [] : order.sort((a, b) => a.hoursBefore - b.hoursBefore),
    fastedFrom: record
      ? fastedFromTimes(intakes, fastingPolicyFor(population, opts.hospitalHours), opts.timeZone)
        .map(row => ({ ...row, notFastedAtStart: startMs != null && row.fastedAt.getTime() > startMs }))
      : [],
    intakeUnknown: record && unknown,
    risks,
    fullStomach: fullStomachReasons({ emergency, intakeUnknown: unknown, risks }),
  }
}
