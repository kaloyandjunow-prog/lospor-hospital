/**
 * Who is editing what in a case (10.15.0): where each person in the case is working, who entered and last
 * changed each intraoperative entry and each preop/postop section, and which of those changes another person
 * made a moment ago.
 *
 * Off unless the hospital switches it on in Status. The cloud version has no Status and so never shows it:
 * there, a case is edited by one person at a time.
 *
 * Nothing is locked by it. The last edit still wins; these are cues, so the people sharing a case see each
 * other's work as it happens.
 */
import type { EventType } from "./intraop-types"

// ── The switch ───────────────────────────────────────────────────────────────

export type CaseActivityPolicy = { enabled: boolean }

/** No policy saved -- the cloud version, or an appliance before anyone opens Status -- is off. */
export const DEFAULT_CASE_ACTIVITY_POLICY: CaseActivityPolicy = { enabled: false }

export function normalizeCaseActivityPolicy(value: unknown): CaseActivityPolicy {
  const enabled = (value as { enabled?: unknown } | null | undefined)?.enabled
  return { enabled: enabled === true }
}

// ── Where a screen is ────────────────────────────────────────────────────────

/** The parts of a case a screen can be in. */
export type CaseActivityPart = "preop" | "postop" | "intraop"

/**
 * Where in the case a screen is: the part, and within it the section -- "preop:airway", "postop:score",
 * "intraop:drugs" -- or the part alone when no section is in view.
 */
export type CaseActivitySection = `${CaseActivityPart}` | `${CaseActivityPart}:${string}`

const SECTION_PATTERN = /^(preop|postop|intraop)(?::([A-Za-z]{1,32}))?$/

/** A reported section, or null for anything that is not one. Keeps free text out of the presence table. */
export function normalizeCaseActivitySection(value: unknown): CaseActivitySection | null {
  if (typeof value !== "string") return null
  return SECTION_PATTERN.test(value) ? (value as CaseActivitySection) : null
}

export function caseActivitySection(part: CaseActivityPart, section?: string | null): CaseActivitySection {
  const candidate = section ? `${part}:${section}` : part
  return normalizeCaseActivitySection(candidate) ?? part
}

export function splitCaseActivitySection(section: string | null | undefined): { part: CaseActivityPart | null; section: string | null } {
  const match = typeof section === "string" ? SECTION_PATTERN.exec(section) : null
  if (!match) return { part: null, section: null }
  return { part: match[1] as CaseActivityPart, section: match[2] ?? null }
}

// ── Intraoperative lanes ─────────────────────────────────────────────────────

/** The intraoperative lanes a person can be entering into, as the timetable groups them. */
export type IntraopActivityLane = "vitals" | "drugs" | "infusions" | "fluids" | "agents" | "events"

export const INTRAOP_ACTIVITY_LANES: readonly IntraopActivityLane[] = ["vitals", "drugs", "infusions", "fluids", "agents", "events"]

/** The lane an entry of this kind is drawn in. */
export function intraopActivityLaneOf(type: EventType | string): IntraopActivityLane {
  switch (type) {
    case "vital": case "prompt_answer": return "vitals"
    case "drug": return "drugs"
    case "infusion_start": case "infusion_rate": case "infusion_stop": return "infusions"
    case "fluid_start": case "fluid_rate": case "fluid_end": case "fluid_total": return "fluids"
    case "agent_start": case "agent_stop":
    case "gas_start": case "gas_change": case "gas_stop":
    case "jet_start": case "jet_change": case "jet_stop": return "agents"
    default: return "events"
  }
}

// ── Preop and postop fields by section ───────────────────────────────────────

/**
 * The preop section each saved field belongs to, by the section keys both apps use. A field that is not here
 * still counts for the part as a whole; it is only not pinned to a section.
 */
export const PREOP_FIELD_SECTION: Readonly<Record<string, string>> = {
  ageYears: "patient", ageValue: "patient", ageApproxDays: "patient", ageUnit: "patient", sex: "patient",
  heightCm: "patient", weightKg: "patient", bmi: "patient", bodySurfaceAreaM2: "patient", bloodType: "patient", rhFactor: "patient",
  aiOptIn: "ai",
  diagnosis: "case", diagnosesJson: "case", diagnoses: "case", plannedProcedure: "case", proceduresJson: "case", procedures: "case",
  procedureRows: "case", procedureUndetermined: "case", icdCode: "case", teamNotes: "case", notes: "case",
  comorbidities: "history", comorbidityRows: "history",
  currentMedications: "meds", medications: "meds",
  allergies: "anamnesis", allergyDetails: "anamnesis", latexAllergy: "anamnesis", familyAnesthesiaProblems: "anamnesis",
  familyAnesthesiaDetails: "anamnesis", unexplainedAnaesthesiaComplications: "anamnesis", malignantHyperthermiaHistory: "anamnesis",
  dentalProsthetics: "anamnesis", looseTeeth: "anamnesis", smoking: "anamnesis", substanceAbuse: "anamnesis",
  assessmentAnswers: "anamnesis", assessmentSuggestions: "anamnesis",
  bpSystolic: "exam", bpDiastolic: "exam", heartRate: "exam", heartArrhythmia: "exam", spO2: "exam", temperature: "exam",
  respiratoryRate: "exam", bpUnobtainable: "exam", heartRateUnobtainable: "exam", spO2Unobtainable: "exam",
  temperatureUnobtainable: "exam", respiratoryRateUnobtainable: "exam", physicalExamReport: "exam",
  mallampati: "airway", mouthOpeningCm: "airway", thyromental: "airway", neckMobility: "airway", upperLipBiteTest: "airway",
  retrognathia: "airway", prominentIncisors: "airway", facialHair: "airway", difficultAirwayHistory: "airway",
  difficultAirwayNotes: "airway", cormackLehane: "airway", airwayUnobtainable: "airway", anticipatedDifficultAirway: "airway",
  labResults: "labs", labRows: "labs",
  asaScore: "risk", asaSuggestedScore: "risk", asaSuggestionReasons: "risk", asaSuggestionRulesVersion: "risk",
  elective: "risk", emergencySurgery: "risk", highRiskSurgery: "risk", rcriIschemicHeart: "risk", rcriCHF: "risk",
  rcriCVD: "risk", rcriInsulinDM: "risk", rcriCreatinine: "risk", rcriScore: "risk", gutaScore: "risk", apfelScore: "risk",
  stopBangScore: "risk", apfelPONVHistory: "risk", apfelPostopOpioids: "risk", stopbangSnoring: "risk", stopbangTired: "risk",
  stopbangObserved: "risk", stopbangBP: "risk", stopbangNeck: "risk", povocScore: "risk", povocRiskPercent: "risk",
  povocSurgeryAtLeast30Minutes: "risk", povocAgeAtLeast3Years: "risk", povocStrabismusSurgery: "risk", povocHistory: "risk",
  coldsApplicable: "risk", coldsScore: "risk", coldsCurrentSymptoms: "risk", coldsOnset: "risk", coldsLungDisease: "risk",
  coldsAirwayDevice: "risk", coldsSurgery: "risk",
  plannedAnaesthesia: "planned",
  pediatricFasting: "fasting", adultFasting: "fasting", fastingIntake: "fasting", fastingIntakeUnknown: "fasting",
  wardOrders: "wardOrders", preopWardOrders: "wardOrders",
  medicationInstructions: "medInstructions", preopMedicationInstructions: "medInstructions",
  premedicationOrders: "premedication", preopPremedicationOrders: "premedication",
}

/** The postop section each saved field belongs to. */
export const POSTOP_FIELD_SECTION: Readonly<Record<string, string>> = {
  recoveryBpSystolic: "vitals", recoveryBpDiastolic: "vitals", recoveryHeartRate: "vitals", recoverySpO2: "vitals",
  temperatureCelsius: "vitals", recoveryBpUnobtainable: "vitals", recoveryHeartRateUnobtainable: "vitals",
  recoverySpO2Unobtainable: "vitals", recoveryTemperatureUnobtainable: "vitals",
  aldreteActivity: "score", aldreteRespiration: "score", aldreteCirculation: "score", aldreteConsciousness: "score",
  aldreteSpO2: "score", aldreteTotal: "score", stewardConsciousness: "score", stewardAirway: "score",
  stewardMovement: "score", stewardTotal: "score",
  painScoreNRS: "pain", pediatricPainScale: "pain", pediatricPainScore: "pain", paedScore: "pain", flaccFace: "pain",
  flaccLegs: "pain", flaccActivity: "pain", flaccCry: "pain", flaccConsolability: "pain", flaccTotal: "pain",
  fpsrScore: "pain", nipsFacialExpression: "pain", nipsCry: "pain", nipsBreathing: "pain", nipsArms: "pain",
  nipsLegs: "pain", nipsArousal: "pain", nipsTotal: "pain", paedEyeContact: "pain", paedPurposeful: "pain",
  paedAware: "pain", paedRestless: "pain", paedInconsolable: "pain", ponv: "pain",
  complications: "discharge", disposition: "discharge", dispositionNotes: "discharge",
  performedProceduresJson: "discharge", performedProcedureRows: "discharge", performedProcedures: "discharge", handoverItems: "discharge",
}

/** The section a saved preop/postop field belongs to, or the part alone when it is not pinned to one. */
export function caseActivitySectionOfField(part: "preop" | "postop", field: string): CaseActivitySection {
  const table = part === "preop" ? PREOP_FIELD_SECTION : POSTOP_FIELD_SECTION
  return caseActivitySection(part, Object.prototype.hasOwnProperty.call(table, field) ? table[field] : null)
}

// ── What the server answers ──────────────────────────────────────────────────

export type CaseActivityPerson = {
  userId: string
  name: string
  you: boolean
  /** Where this person's most recent screen is, or null when it has not said. */
  section: CaseActivitySection | null
}

/** Who entered an intraoperative entry, and who changed it last when that was later. */
export type CaseActivityEntryAuthor = {
  addedBy: string | null
  addedAt: string
  changedBy: string | null
  changedAt: string | null
}

/** The last change to a preop/postop section: who, when, and which saved fields it touched. */
export type CaseActivitySectionChange = { by: string; at: string; fields: string[] }

export type CaseActivity = {
  enabled: true
  /** The reader, so a client can tell its own changes from the others'. */
  you: string
  /** Names of everyone mentioned below, by user id. */
  names: Record<string, string>
  entries: Record<string, CaseActivityEntryAuthor>
  /** By section ("preop:airway"), and by part ("preop") for fields not pinned to a section. */
  sections: Record<string, CaseActivitySectionChange>
  /** By "preop.mallampati" / "postop.disposition". */
  fields: Record<string, { by: string; at: string }>
  /** The newest change of all, so a client can ask "anything since?" cheaply. */
  latestAt: string | null
  /**
   * What the answer was made from (newest time and the number of rows). A client sends it back as `rev`, and nothing
   * is "unchanged" unless it is equal -- unlike a time alone, it also notices a row stamped earlier that only now
   * became visible.
   */
  revision?: string
  /** When the case ended, null while it runs (10.18.0): ending it, or Resume, may leave no entry of its own. */
  endedAt?: string | null
}

export type CaseActivityAnswer = CaseActivity | { enabled: false } | { enabled: true; unchanged: true; latestAt: string | null; revision?: string }

export function caseActivityFieldKey(part: "preop" | "postop", field: string): string {
  return `${part}.${field}`
}

/**
 * Builds the per-section summary from the latest change of each field. A section's change is its newest
 * field change; its fields are those changed by that same person within a minute of it, so "Mallampati"
 * and "Mouth opening" entered together read as one change.
 */
export function caseActivitySections(fields: Record<string, { by: string; at: string }>): Record<string, CaseActivitySectionChange> {
  const grouped = new Map<string, { field: string; by: string; at: string }[]>()
  for (const [key, change] of Object.entries(fields)) {
    const dot = key.indexOf(".")
    const part = key.slice(0, dot)
    if (part !== "preop" && part !== "postop") continue
    const field = key.slice(dot + 1)
    const section = caseActivitySectionOfField(part, field)
    const list = grouped.get(section) ?? []
    list.push({ field, ...change })
    grouped.set(section, list)
  }
  const out: Record<string, CaseActivitySectionChange> = {}
  for (const [section, list] of grouped) {
    list.sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
    const newest = list[0]
    const newestAt = Date.parse(newest.at)
    const fieldsTogether = list
      .filter(item => item.by === newest.by && newestAt - Date.parse(item.at) <= 60_000)
      .map(item => item.field)
    out[section] = { by: newest.by, at: newest.at, fields: fieldsTogether }
  }
  return out
}

// ── Just changed by someone else ─────────────────────────────────────────────

/** How long a change made by someone else glows. */
export const CASE_ACTIVITY_GLOW_MS = 10_000

/** How often an open case asks whether anything changed. */
export const CASE_ACTIVITY_POLL_MS = 5_000

export type CaseActivityFresh = {
  /** Intraoperative entry ids, with who changed each. */
  entries: Record<string, string>
  /** Sections ("preop:airway"), with who changed each. */
  sections: Record<string, string>
  /** Field keys ("preop.mallampati"), with who changed each. */
  fields: Record<string, string>
}

const newer = (at: string | null | undefined, since: number) => !!at && Date.parse(at) > since

/**
 * What another person changed between two answers. The first answer glows nothing: what was there when the
 * case was opened is not news. The reader's own changes never glow.
 */
export function caseActivityFresh(previous: CaseActivity | null, next: CaseActivity): CaseActivityFresh {
  const fresh: CaseActivityFresh = { entries: {}, sections: {}, fields: {} }
  if (!previous) return fresh
  const since = previous.latestAt ? Date.parse(previous.latestAt) : Number.NEGATIVE_INFINITY
  for (const [id, author] of Object.entries(next.entries)) {
    // Newer than the last answer by time, or different from what that answer held: a row stamped earlier than the
    // last answer that only became visible afterwards is still news.
    const before = previous.entries[id]
    const changed = author.changedBy && (newer(author.changedAt, since) || (before && before.changedAt !== author.changedAt))
    const added = author.addedBy && (newer(author.addedAt, since) || !before)
    const changedBy = changed ? author.changedBy : added ? author.addedBy : null
    if (changedBy && changedBy !== next.you) fresh.entries[id] = changedBy
  }
  for (const [key, change] of Object.entries(next.fields)) {
    if (change.by !== next.you && (newer(change.at, since) || previous.fields[key]?.at !== change.at)) {
      fresh.fields[key] = change.by
      const dot = key.indexOf(".")
      fresh.sections[caseActivitySectionOfField(key.slice(0, dot) as "preop" | "postop", key.slice(dot + 1))] = change.by
    }
  }
  return fresh
}

/**
 * Whether anything changed between two answers, whoever changed it (10.18.0): another person, or the reader on
 * another device. It never glows; it only tells a screen to read the case again. A screen also hears its own
 * saves this way, which costs one read that finds nothing new.
 */
export function caseActivityChanged(previous: CaseActivity | null, next: CaseActivity): { entries: boolean; parts: ("preop" | "postop")[] } {
  if (!previous) return { entries: false, parts: [] }
  const ids = new Set([...Object.keys(previous.entries), ...Object.keys(next.entries)])
  const entries = [...ids].some(id => {
    const before = previous.entries[id]
    const after = next.entries[id]
    return !before || !after || before.addedAt !== after.addedAt || before.changedAt !== after.changedAt
  })
  const parts = new Set<"preop" | "postop">()
  for (const [key, change] of Object.entries(next.fields)) {
    if (previous.fields[key]?.at !== change.at) parts.add(key.slice(0, key.indexOf(".")) as "preop" | "postop")
  }
  const ended = previous.endedAt !== undefined && next.endedAt !== undefined && previous.endedAt !== next.endedAt
  return { entries: entries || ended, parts: [...parts] }
}

// ── People: colours, initials, short names ───────────────────────────────────

/**
 * The colours given to the other people in a case (dark theme; each app passes them through its own light
 * counterpart). The reader is always the app's own blue. None of these is a vital-sign colour.
 */
export const CASE_ACTIVITY_PALETTE = ["#FF9F43", "#2DD4BF", "#F472B6", "#A3E635", "#FACC15", "#C4B5FD"] as const

function hashIndex(value: string, size: number): number {
  let hash = 0
  for (let i = 0; i < value.length; i++) hash = (hash * 31 + value.charCodeAt(i)) >>> 0
  return hash % size
}

/**
 * A colour index per person. The people in the case now (the reader among them) are given distinct colours, in the
 * same order on every screen (by user id), each starting from its own preferred colour; anyone else (an author who has
 * left) keeps its preferred colour.
 */
export function caseActivityColourIndexes(presentUserIds: readonly string[], you: string | null): Map<string, number> {
  const size = CASE_ACTIVITY_PALETTE.length
  const out = new Map<string, number>()
  const taken = new Set<number>()
  // The reader is placed too, then left out of the answer (the reader is the app's own blue): every screen resolves
  // the collisions over the same people in the same order, so a person is the same colour on all of them.
  for (const userId of [...new Set([...presentUserIds, ...(you ? [you] : [])])].sort()) {
    let index = hashIndex(userId, size)
    for (let step = 0; step < size && taken.has(index); step++) index = (index + 1) % size
    taken.add(index)
    if (userId !== you) out.set(userId, index)
  }
  return out
}

export function caseActivityColourIndex(userId: string, assigned: Map<string, number>): number {
  return assigned.get(userId) ?? hashIndex(userId, CASE_ACTIVITY_PALETTE.length)
}

const TITLES = new Set(["д-р", "др", "dr", "dr.", "проф", "проф.", "prof", "prof.", "доц", "доц.", "мед.", "сестра", "м.с.", "мс"])

function nameWords(name: string): string[] {
  return name.trim().split(/\s+/).filter(word => word && !TITLES.has(word.toLowerCase()))
}

/** "д-р Мария Иванова" → "МИ"; one word gives one letter. */
export function caseActivityInitials(name: string): string {
  const words = nameWords(name)
  if (!words.length) return "?"
  const first = words[0][0]
  const last = words.length > 1 ? words[words.length - 1][0] : ""
  return `${first}${last}`.toUpperCase()
}

/** "д-р Георги Димитров" → "Георги": the short label on a lane or a tab. */
export function caseActivityShortName(name: string): string {
  return nameWords(name)[0] ?? name.trim()
}

// ── Words ────────────────────────────────────────────────────────────────────

export type CaseActivityText = {
  inCaseNow: string
  you: string
  entered: string
  changed: string
  lastChange: string
  justNow: string
  at: string
}

export function caseActivityText(language: "bg" | "en"): CaseActivityText {
  return language === "bg"
    ? { inCaseNow: "В случая сега", you: "вие", entered: "въведе", changed: "промени", lastChange: "Последна промяна", justNow: "току-що", at: "в" }
    : { inCaseNow: "In the case now", you: "you", entered: "entered", changed: "changed", lastChange: "Last change", justNow: "just now", at: "at" }
}

/** "08:42" in the screen's own clock. */
export function caseActivityTime(at: string, timeZone?: string): string {
  const date = new Date(at)
  if (Number.isNaN(date.getTime())) return ""
  return new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, ...(timeZone ? { timeZone } : {}) }).format(date)
}

/**
 * Who entered an entry and who changed it later, in one line for its menu:
 * "Мария Иванова въведе в 08:12 · д-р Иван Петров (вие) промени в 08:20". Empty when nothing is known.
 */
export function caseActivityEntryLine(
  author: CaseActivityEntryAuthor | null | undefined,
  nameOf: (userId: string) => string,
  you: string | null,
  language: "bg" | "en",
  timeZone?: string,
): string {
  if (!author) return ""
  // Only an entry someone else entered or changed is worth a word: what you did yourself you know.
  const byOthers = [author.addedBy, author.changedBy].some(userId => userId && userId !== you)
  if (!byOthers) return ""
  const text = caseActivityText(language)
  const who = (userId: string) => (userId === you ? `${nameOf(userId)} (${text.you})` : nameOf(userId))
  const parts: string[] = []
  if (author.addedBy) parts.push(`${who(author.addedBy)} ${text.entered} ${text.at} ${caseActivityTime(author.addedAt, timeZone)}`)
  if (author.changedBy && author.changedAt) parts.push(`${who(author.changedBy)} ${text.changed} ${text.at} ${caseActivityTime(author.changedAt, timeZone)}`)
  return parts.join(" · ")
}
