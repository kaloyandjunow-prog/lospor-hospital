/**
 * The patient questionnaire (10.17.0): a page at questionnaire.lospor.org the patient, or a parent, fills in on their
 * own phone before the visit. Nothing is sent anywhere: the page shows the answers as a QR code, and the doctor scans
 * it into the preoperative form.
 *
 * Two codes travel, and this module reads and writes both:
 *
 * - The hospital's code, after "#" in the ward QR that Status prints: which questions the hospital asks, for adults
 *   and for children. `1.<adult>.<child>`, each part a bit set in base64url over the main questions below, in order.
 * - The answer code the page shows: `LOSPORQ1D:` + base64url of deflate-raw JSON (`LOSPORQ1J:` when the phone cannot
 *   compress). The JSON is `{ v, c, l, p, q, x?, a?, s?, h?, w?, i?, o?, m? }`: version, question version, language,
 *   population (A or C), one Y/N/U/"." per question in `patientQuestionnaireFlatKeys` order, other answers by key,
 *   age, sex (M/F), height, weight, illness codes, another illness as written, and medications as written.
 *
 * The lists only ever grow at the end, and a change to their order is a new VERSION: a printed ward code and a
 * phone's saved answers must keep reading the same. The page's own copy (lospor-landing questionnaire/questions.js)
 * carries the patient's wording in six languages; this one carries what the form needs.
 */
import type { PreopAnswerInput, PreopPopulation } from "./preop-assessment"
import { PREOP_LEGACY_FIELD_BY_QUESTION } from "./preop-assessment"

export const PATIENT_QUESTIONNAIRE_VERSION = 1

/** Where the ward QR points; the hospital's code follows "#", which a browser never sends to the server. */
export const PATIENT_QUESTIONNAIRE_URL = "https://questionnaire.lospor.org/"

export type PatientQuestionnaireItem = {
  key: string
  /** Absent: yes / no / don't know. */
  type?: "text" | "number" | "choice" | "multi"
  options?: readonly string[]
  /** Not asked below this age. */
  minAge?: number
  /** Not asked of a man or a boy. */
  female?: true
  /** Asked only after Yes. */
  follow?: readonly PatientQuestionnaireItem[]
}

const ADULT: readonly PatientQuestionnaireItem[] = [
  { key: "BASE_ALLERGIES", follow: [
    { key: "BASE_ALLERGIES_DETAIL", type: "text" },
  ] },
  { key: "BASE_LATEX_ALLERGY" },
  { key: "BASE_UNEXPLAINED_ANAESTHESIA_COMPLICATIONS", follow: [
    { key: "A6_POST_ANAESTHESIA_CONFUSION" },
  ] },
  { key: "BASE_MALIGNANT_HYPERTHERMIA_HISTORY" },
  { key: "BASE_FAMILY_ANAESTHESIA_PROBLEMS", follow: [
    { key: "S5_FAMILY_MALIGNANT_HYPERTHERMIA" },
    { key: "S5_FAMILY_SUXAMETHONIUM_APNOEA" },
    { key: "S5_FAMILY_MUSCULAR_DYSTROPHY" },
    { key: "S5_FAMILY_MYASTHENIA" },
  ] },
  { key: "S3_DARK_URINE" },
  { key: "S4_HEAT_STROKE" },
  { key: "BASE_DENTAL_PROSTHETICS" },
  { key: "BASE_LOOSE_TEETH" },
  { key: "BASE_RCRI_ISCHEMIC_HEART" },
  { key: "BASE_RCRI_CHF" },
  { key: "BASE_HEART_ARRHYTHMIA" },
  { key: "A12_PACEMAKER_ICD" },
  { key: "BASE_STOPBANG_BP" },
  { key: "BASE_RCRI_CVD" },
  { key: "A7_VTE_HISTORY", follow: [
    { key: "A7_DVT" },
    { key: "A7_PE" },
  ] },
  { key: "BASE_STOPBANG_SNORING" },
  { key: "BASE_STOPBANG_TIRED" },
  { key: "BASE_STOPBANG_OBSERVED" },
  { key: "A1_RECENT_INFECTION", follow: [
    { key: "A1_RECENT_INFECTION_TWO_WEEKS" },
  ] },
  { key: "BASE_RCRI_INSULIN_DM" },
  { key: "A8_ABNORMAL_BLEEDING", follow: [
    { key: "A8_BLEEDING_AFTER_PROCEDURE" },
    { key: "A8_FAMILY_BLEEDING" },
  ] },
  { key: "A9_TRANSFUSION_HISTORY", follow: [
    { key: "A9_TRANSFUSION_REACTION" },
    { key: "A9_BLOOD_ANTIBODIES" },
  ] },
  { key: "A11_DYSPHAGIA_ASPIRATION", follow: [
    { key: "A11_SOLID_FOOD" },
    { key: "A11_LIQUIDS" },
    { key: "A11_PREVIOUS_ASPIRATION" },
  ] },
  { key: "S1_PREVIOUS_ICU_ADMISSION" },
  { key: "BASE_SMOKING", minAge: 12 },
  { key: "S2_ALCOHOL_USE", minAge: 12, follow: [
    { key: "S2_ALCOHOL_HEAVY" },
    { key: "S2_ALCOHOL_WITHDRAWAL" },
  ] },
  { key: "BASE_SUBSTANCE_ABUSE", minAge: 12 },
  { key: "A2_REDUCED_EXERCISE_TOLERANCE", follow: [
    { key: "A2_CAN_CLIMB_TWO_FLIGHTS" },
  ] },
  { key: "A15_FUNCTIONAL_STATUS", type: "choice", options: ["INDEPENDENT", "PARTIAL", "TOTAL"] },
  { key: "A4_ADL_DEPENDENCE", follow: [
    { key: "A4_ADL", type: "multi", options: ["A4_ADL_WASHING", "A4_ADL_DRESSING", "A4_ADL_WALKING", "A4_ADL_TOILETING"] },
  ] },
  { key: "A5_FALLS_LAST_12_MONTHS", follow: [
    { key: "A5_FALL_INJURY_MEDICAL_ATTENTION" },
  ] },
  { key: "A3_UNINTENTIONAL_WEIGHT_LOSS" },
  { key: "A13_PREGNANCY", female: true, follow: [
    { key: "A13_GESTATIONAL_AGE_KNOWN", type: "number" },
  ] },
  { key: "A14_BREASTFEEDING", female: true, follow: [
    { key: "A14_CONTINUE_BREASTFEEDING" },
  ] },
]

const CHILD: readonly PatientQuestionnaireItem[] = [
  { key: "BASE_ALLERGIES", follow: [
    { key: "BASE_ALLERGIES_DETAIL", type: "text" },
  ] },
  { key: "BASE_LATEX_ALLERGY" },
  { key: "BASE_UNEXPLAINED_ANAESTHESIA_COMPLICATIONS" },
  { key: "BASE_MALIGNANT_HYPERTHERMIA_HISTORY" },
  { key: "BASE_FAMILY_ANAESTHESIA_PROBLEMS", follow: [
    { key: "S5_FAMILY_MALIGNANT_HYPERTHERMIA" },
    { key: "S5_FAMILY_SUXAMETHONIUM_APNOEA" },
    { key: "S5_FAMILY_MUSCULAR_DYSTROPHY" },
    { key: "S5_FAMILY_MYASTHENIA" },
  ] },
  { key: "S3_DARK_URINE" },
  { key: "S4_HEAT_STROKE" },
  { key: "P10_FAMILY_CHILD_UNEXPLAINED_DEATH" },
  { key: "BASE_DENTAL_PROSTHETICS" },
  { key: "BASE_LOOSE_TEETH" },
  { key: "P8_DIFFICULT_VENOUS_ACCESS" },
  { key: "P1_PREMATURITY_NICU", follow: [
    { key: "P1_BORN_BEFORE_37_WEEKS" },
    { key: "P1_GESTATIONAL_AGE_KNOWN", type: "number" },
    { key: "P1_NICU_ADMISSION" },
  ] },
  { key: "BASE_COLDS_APPLICABLE" },
  { key: "P4_SLEEP_DISORDERED_BREATHING", follow: [
    { key: "P4_LOUD_SNORING" },
    { key: "P4_OBSERVED_PAUSES" },
  ] },
  { key: "P2_HOME_OXYGEN_NIV" },
  { key: "P3_FEEDING_SWALLOWING", follow: [
    { key: "P3_CHOKING_FEEDING" },
    { key: "P3_ASPIRATION_FEEDING" },
    { key: "P3_FEEDING_TUBE" },
  ] },
  { key: "P9_RECENT_VACCINATION" },
  { key: "BASE_HEART_ARRHYTHMIA" },
  { key: "A8_ABNORMAL_BLEEDING", follow: [
    { key: "A8_BLEEDING_AFTER_PROCEDURE" },
    { key: "A8_FAMILY_BLEEDING" },
  ] },
  { key: "A9_TRANSFUSION_HISTORY", follow: [
    { key: "A9_TRANSFUSION_REACTION" },
    { key: "A9_BLOOD_ANTIBODIES" },
  ] },
  { key: "S1_PREVIOUS_ICU_ADMISSION" },
  { key: "BASE_POVOC_HISTORY" },
  { key: "BASE_SMOKING", minAge: 12 },
  { key: "BASE_SUBSTANCE_ABUSE", minAge: 12 },
  { key: "S2_ALCOHOL_USE", minAge: 12 },
]

export const PATIENT_QUESTIONNAIRE: Readonly<Record<PreopPopulation, readonly PatientQuestionnaireItem[]>> = Object.freeze({ ADULT, PEDIATRIC: CHILD })

export type PatientQuestionnaireIllness = {
  /** The code the page sends. */
  code: string
  /** The ICD-10 code the comorbidity is recorded under; null for "another illness", recorded as written. */
  icd10: string | null
  labelEn: string
  labelBg: string
}

const illness = (code: string, icd10: string | null, labelEn: string, labelBg: string): PatientQuestionnaireIllness => ({ code, icd10, labelEn, labelBg })

/** The illnesses the patient ticks, with the clinical wording the comorbidity is recorded in. */
export const PATIENT_QUESTIONNAIRE_ILLNESSES: Readonly<Record<PreopPopulation, readonly PatientQuestionnaireIllness[]>> = Object.freeze({
  ADULT: [
    illness("J45", "J45", "Asthma", "Бронхиална астма"),
    illness("J44", "J44", "Chronic obstructive pulmonary disease", "Хронична обструктивна белодробна болест"),
    illness("E03", "E03", "Hypothyroidism", "Хипотиреоидизъм"),
    illness("E05", "E05", "Hyperthyroidism", "Хипертиреоидизъм"),
    illness("E04", "E04", "Goitre", "Гуша"),
    illness("G40", "G40", "Epilepsy", "Епилепсия"),
    illness("G43", "G43", "Migraine", "Мигрена"),
    illness("G20", "G20", "Parkinson's disease", "Болест на Паркинсон"),
    illness("F32", "F32", "Depression", "Депресия"),
    illness("F41", "F41", "Anxiety disorder", "Тревожно разстройство"),
    illness("K25–K27", "K27", "Peptic ulcer", "Пептична язва"),
    illness("K21", "K21", "Gastro-oesophageal reflux disease", "Гастроезофагеална рефлуксна болест"),
    illness("K73", "K73", "Chronic hepatitis or cirrhosis", "Хроничен хепатит или цироза"),
    illness("D64", "D64", "Anaemia", "Анемия"),
    illness("M05", "M05", "Rheumatoid arthritis", "Ревматоиден артрит"),
    illness("M81", "M81", "Osteoporosis", "Остеопороза"),
    illness("I83", "I83", "Varicose veins of the lower limbs", "Варикозни вени на долните крайници"),
    illness("I73", "I73", "Peripheral vascular disease", "Периферна съдова болест"),
    illness("N18", "N18", "Chronic kidney disease", "Хронично бъбречно заболяване"),
    illness("Z99.2", "Z99.2", "Dependence on renal dialysis", "Зависимост от бъбречна диализа"),
    illness("OTHER", null, "Other illness", "Друго заболяване"),
  ],
  PEDIATRIC: [
    illness("J45", "J45", "Asthma", "Бронхиална астма"),
    illness("G40", "G40", "Epilepsy", "Епилепсия"),
    illness("Q24.9", "Q24.9", "Congenital heart defect", "Вроден сърдечен порок"),
    illness("D64", "D64", "Anaemia", "Анемия"),
    illness("K21", "K21", "Gastro-oesophageal reflux disease", "Гастроезофагеална рефлуксна болест"),
    illness("OTHER", null, "Other illness", "Друго заболяване"),
  ],
})

/** Every key of a population's list, follow-ups after their question: the order of the answer code's `q`. */
export function patientQuestionnaireFlatKeys(population: PreopPopulation): string[] {
  const out: string[] = []
  const walk = (item: PatientQuestionnaireItem) => { out.push(item.key); item.follow?.forEach(walk) }
  PATIENT_QUESTIONNAIRE[population].forEach(walk)
  return out
}

// ── base64url, without Buffer or btoa, so it runs the same in Node, a browser and React Native ──

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"

export function base64UrlEncode(bytes: Uint8Array): string {
  let out = ""
  for (let i = 0; i < bytes.length; i += 3) {
    const n = (bytes[i]! << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0)
    out += ALPHABET[(n >> 18) & 63]! + ALPHABET[(n >> 12) & 63]!
    if (i + 1 < bytes.length) out += ALPHABET[(n >> 6) & 63]!
    if (i + 2 < bytes.length) out += ALPHABET[n & 63]!
  }
  return out
}

/** The bytes, or null when the text is not base64url. */
export function base64UrlDecode(text: string): Uint8Array | null {
  if (!/^[A-Za-z0-9_-]*$/.test(text) || text.length % 4 === 1) return null
  const out: number[] = []
  let bits = 0
  let value = 0
  for (const ch of text) {
    value = (value << 6) | ALPHABET.indexOf(ch)
    bits += 6
    if (bits >= 8) { bits -= 8; out.push((value >> bits) & 255) }
  }
  return Uint8Array.from(out)
}

// ── The hospital's code ──────────────────────────────────────────────────

function encodeBits(list: readonly PatientQuestionnaireItem[], enabled: ReadonlySet<string>): string {
  const bytes = new Uint8Array(Math.ceil(list.length / 8))
  list.forEach((item, i) => { if (enabled.has(item.key)) bytes[i >> 3]! |= 1 << (i & 7) })
  return base64UrlEncode(bytes)
}

/**
 * The code after "#" in the ward QR: the questions the hospital has switched on, per population. A population left
 * out, or with the questionnaire off, is all zeros, and the page asks it nothing but the illnesses and medications.
 */
export function patientQuestionnaireHospitalCode(enabled: Partial<Record<PreopPopulation, ReadonlySet<string> | null>>): string {
  const empty = new Set<string>()
  return `${PATIENT_QUESTIONNAIRE_VERSION}.${encodeBits(PATIENT_QUESTIONNAIRE.ADULT, enabled.ADULT ?? empty)}.${encodeBits(PATIENT_QUESTIONNAIRE.PEDIATRIC, enabled.PEDIATRIC ?? empty)}`
}

/** The address the ward QR holds. */
export function patientQuestionnaireWardUrl(code: string): string {
  return `${PATIENT_QUESTIONNAIRE_URL}#${code}`
}

/** Which questions a hospital code switches on; null for a code this version cannot read. */
export function readPatientQuestionnaireHospitalCode(code: string): Record<PreopPopulation, Set<string>> | null {
  const match = /^1\.([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]+)$/.exec(code.replace(/^#/, ""))
  if (!match) return null
  const read = (list: readonly PatientQuestionnaireItem[], text: string) => {
    const bytes = base64UrlDecode(text)
    if (!bytes) return null
    return new Set(list.filter((_, i) => ((bytes[i >> 3] ?? 0) & (1 << (i & 7))) !== 0).map(item => item.key))
  }
  const adult = read(PATIENT_QUESTIONNAIRE.ADULT, match[1]!)
  const child = read(PATIENT_QUESTIONNAIRE.PEDIATRIC, match[2]!)
  return adult && child ? { ADULT: adult, PEDIATRIC: child } : null
}

// ── The answer code ──────────────────────────────────────────────────────

/** A scanned text split into its bytes; `compressed` bytes are deflate-raw and the caller inflates them. Null: not ours. */
export function splitPatientQuestionnaireQr(text: string): { compressed: boolean; bytes: Uint8Array } | null {
  const match = /^LOSPORQ1([DJ]):([A-Za-z0-9_-]+)$/.exec(text.trim())
  if (!match) return null
  const bytes = base64UrlDecode(match[2]!)
  return bytes ? { compressed: match[1] === "D", bytes } : null
}

export type PatientQuestionnairePayload = {
  population: PreopPopulation
  language: string | null
  marks: string
  other: Record<string, unknown>
  age: number | null
  sex: "MALE" | "FEMALE" | null
  heightCm: number | null
  weightKg: number | null
  illnesses: string[]
  otherIllness: string | null
  medications: string | null
}

const MAX_TEXT = 2000

function finiteIn(value: unknown, min: number, max: number): number | null {
  return typeof value === "number" && Number.isFinite(value) && value >= min && value <= max ? value : null
}

function shortText(value: unknown): string | null {
  return typeof value === "string" && value.trim() !== "" ? value.trim().slice(0, MAX_TEXT) : null
}

/** The answer code's JSON, checked; null for anything this version cannot read. */
export function parsePatientQuestionnairePayload(json: unknown): PatientQuestionnairePayload | null {
  if (!json || typeof json !== "object" || Array.isArray(json)) return null
  const value = json as Record<string, unknown>
  if (value.v !== 1 || value.c !== PATIENT_QUESTIONNAIRE_VERSION || (value.p !== "A" && value.p !== "C")) return null
  const population: PreopPopulation = value.p === "C" ? "PEDIATRIC" : "ADULT"
  const marks = typeof value.q === "string" ? value.q : ""
  if (!/^[YNU.]*$/.test(marks) || marks.length > patientQuestionnaireFlatKeys(population).length) return null
  const other = value.x && typeof value.x === "object" && !Array.isArray(value.x) ? value.x as Record<string, unknown> : {}
  const codes = new Set(PATIENT_QUESTIONNAIRE_ILLNESSES[population].map(item => item.code))
  return {
    population,
    language: typeof value.l === "string" ? value.l.slice(0, 8) : null,
    marks,
    other,
    age: finiteIn(value.a, 0, 130),
    sex: value.s === "M" ? "MALE" : value.s === "F" ? "FEMALE" : null,
    heightCm: finiteIn(value.h, 20, 260),
    weightKg: finiteIn(value.w, 0.3, 400),
    illnesses: Array.isArray(value.i) ? [...new Set(value.i.filter((code): code is string => typeof code === "string" && codes.has(code)))] : [],
    otherIllness: shortText(value.o),
    medications: shortText(value.m),
  }
}

export type PatientQuestionnaireFill = {
  population: PreopPopulation
  /** For checking it is this patient; the form's own height and weight win. */
  age: number | null
  sex: "MALE" | "FEMALE" | null
  heightCm: number | null
  weightKg: number | null
  /** Baseline questions, by the form field their control writes (a "don't know" leaves the field as it is). */
  fields: Record<string, boolean>
  /** Every other answer, as the form's preopAnswers hold it. */
  answers: PreopAnswerInput[]
  /** Allergens as the patient wrote them, one per entry. */
  allergens: string[]
  /** Comorbidities: coded where the page offered the illness, as written for another one. */
  comorbidities: Array<{ code: string | null; labelEn: string; labelBg: string }>
  /** Current medications as the patient wrote them, one per entry. */
  medications: string[]
}

/** "Don't know" (U) fills nothing: the profile's questions have no such answer, and the server refuses a save that holds one. */
const STATE = { Y: "YES", N: "NO", U: null } as const

/** Only the baseline questions with a control of their own are form fields; everything else, follow-ups included, is a preopAnswers row. */
const FIELD_OF = PREOP_LEGACY_FIELD_BY_QUESTION

/** A15's three answers on the page, as Gupta's functional status records them. */
const FUNCTIONAL_STATUS: Readonly<Record<string, string>> = { INDEPENDENT: "INDEPENDENT", PARTIAL: "PARTIALLY_DEPENDENT", TOTAL: "TOTALLY_DEPENDENT" }

/** A list as written, split at commas, semicolons and new lines. */
export function splitWrittenList(text: string | null | undefined): string[] {
  return (text ?? "").split(/[,;\n]+/).map(part => part.trim()).filter(Boolean).slice(0, 50).map(part => part.slice(0, 200))
}

/** What a scanned answer code puts in the form. */
export function patientQuestionnaireFill(payload: PatientQuestionnairePayload): PatientQuestionnaireFill {
  const fields: Record<string, boolean> = {}
  const answers: PreopAnswerInput[] = []
  const answer = (stableKey: string, state: "YES" | "NO", extra: Partial<PreopAnswerInput> = {}) => {
    answers.push({ stableKey, state, optionKey: state, ...extra })
  }
  const keys = patientQuestionnaireFlatKeys(payload.population)
  keys.forEach((key, index) => {
    const mark = payload.marks[index] as keyof typeof STATE | "." | undefined
    if (!mark || mark === ".") return
    const state = STATE[mark]
    if (!state) return
    const field = FIELD_OF[key]
    if (field) fields[field] = state === "YES"
    else answer(key, state)
    // The form asks whether there was a transfusion and then what happened; the page asks the first only once.
    if (key === "A9_TRANSFUSION_HISTORY" && state === "YES") answer("A9_PREVIOUS_TRANSFUSION", "YES")
  })

  const items = new Map<string, PatientQuestionnaireItem>()
  const index = (item: PatientQuestionnaireItem) => { items.set(item.key, item); item.follow?.forEach(index) }
  PATIENT_QUESTIONNAIRE[payload.population].forEach(index)
  let allergens: string[] = []
  for (const [key, value] of Object.entries(payload.other)) {
    const item = items.get(key)
    if (!item?.type) continue
    if (key === "BASE_ALLERGIES_DETAIL") { allergens = splitWrittenList(typeof value === "string" ? value : null); continue }
    if (item.type === "number") {
      const weeks = finiteIn(value, 1, 45)
      if (weeks !== null) answer(key, "YES", { valueNumber: Math.round(weeks) })
    } else if (item.type === "choice") {
      const optionKey = key === "A15_FUNCTIONAL_STATUS" && typeof value === "string" ? FUNCTIONAL_STATUS[value] : undefined
      if (optionKey) answers.push({ stableKey: key, state: "YES", optionKey })
    } else if (item.type === "multi" && Array.isArray(value)) {
      // Each activity is its own yes/no question in the form: ticked is yes, left is no.
      for (const option of item.options ?? []) answer(option, value.includes(option) ? "YES" : "NO")
    }
  }

  const illnesses = PATIENT_QUESTIONNAIRE_ILLNESSES[payload.population]
  const comorbidities: PatientQuestionnaireFill["comorbidities"] = []
  for (const code of payload.illnesses) {
    const item = illnesses.find(entry => entry.code === code)
    if (!item) continue
    if (item.icd10) comorbidities.push({ code: item.icd10, labelEn: item.labelEn, labelBg: item.labelBg })
    else if (payload.otherIllness) for (const text of splitWrittenList(payload.otherIllness)) comorbidities.push({ code: null, labelEn: text, labelBg: text })
  }

  return {
    population: payload.population,
    age: payload.age,
    sex: payload.sex,
    heightCm: payload.heightCm,
    weightKg: payload.weightKg,
    fields,
    answers,
    allergens,
    comorbidities,
    medications: splitWrittenList(payload.medications),
  }
}
