/**
 * A planned procedure: the group a clinician chose, and optionally the exact
 * operation inside it.
 *
 * LOSPOR's procedure list is the 330 PRCCSR groups over ICD-10-PCS. Choosing a
 * group used to store the best-matching example code beside it, and that code
 * was nearly always the group's first: every cholecystectomy was saved as
 * 0FB40ZZ, an open *partial* excision, whatever was actually done. So a group
 * now stands on its own, under its own system, and an ICD-10-PCS code is
 * stored only when the clinician picks the exact operation. ICD-10-PCS is a
 * standard OMOP procedure vocabulary, so that code is also the research code.
 */

import type { ProcedureSearchRow } from "./search"

/** The system of a tag that names a LOSPOR procedure group and nothing finer. */
export const PROCEDURE_GROUP_SYSTEM = "LOSPOR_PROCEDURE_GROUP"

/** The system of a tag carrying an exact ICD-10-PCS code. */
export const ICD10PCS_SYSTEM = "ICD-10-PCS"

/** Seven characters from ICD-10-PCS's alphabet, which leaves out I and O. */
export function isIcd10PcsCode(code: unknown): code is string {
  return typeof code === "string" && /^[0-9A-HJ-NP-Z]{7}$/.test(code)
}

export type ProcedureTag = {
  label: string
  code: string
  system: string
  /** The group's English name: the key the operation list and the research export use. */
  group: string
  domain?: string
  /** The ICD-10-PCS description, only on an exact operation. */
  description?: string
  sub?: string
  /** The group in both languages, so either reader can be shown it later. */
  labelEn?: string
  labelBg?: string
  domainBg?: string
  /** The Bulgarian name of the exact operation (hisbg-nomenclatures translation). */
  descriptionBg?: string
}

export type ProcedureLocale = "en" | "bg"

type BilingualRow = Pick<ProcedureSearchRow, "group" | "domain"> & Partial<Pick<ProcedureSearchRow, "groupBg" | "domainBg">>

/**
 * The Bulgarian names a row carries, as tag fields. Empty when it has none, so
 * a tag from a source without them is exactly what it always was.
 */
function bulgarianNames(row: BilingualRow) {
  if (!row.groupBg) return {}
  return {
    labelEn: row.group,
    labelBg: row.groupBg,
    ...(row.domainBg ? { domainBg: row.domainBg } : {}),
  }
}

/**
 * A group chosen from the procedure search, with no operation implied.
 *
 * Labelled in the clinician's language when the row has a Bulgarian name. The
 * code and `group` stay English: they are what the operation list is looked up
 * by and what research reads, so the language of the screen never changes them.
 */
export function procedureGroupTag(row: BilingualRow, locale: ProcedureLocale = "en"): ProcedureTag {
  const bg = locale === "bg"
  const domain = bg && row.domainBg ? row.domainBg : row.domain
  return {
    label: bg && row.groupBg ? row.groupBg : row.group,
    code: row.group,
    system: PROCEDURE_GROUP_SYSTEM,
    group: row.group,
    ...(row.domain ? { domain: row.domain, sub: domain } : {}),
    ...bulgarianNames(row),
  }
}

/** The exact operation, keeping the group it was chosen from as the label. */
export function exactProcedureTag(
  row: Pick<ProcedureSearchRow, "code" | "group" | "domain" | "description"> & Partial<Pick<ProcedureSearchRow, "groupBg" | "domainBg" | "descriptionBg">>,
  locale: ProcedureLocale = "en",
): ProcedureTag {
  const bg = locale === "bg"
  const description = bg && row.descriptionBg ? row.descriptionBg : row.description
  return {
    label: bg && row.groupBg ? row.groupBg : row.group,
    code: row.code,
    system: ICD10PCS_SYSTEM,
    group: row.group,
    ...(row.domain ? { domain: row.domain } : {}),
    description: row.description,
    ...(row.descriptionBg ? { descriptionBg: row.descriptionBg } : {}),
    sub: `${row.code} · ${description}`,
    ...bulgarianNames(row),
  }
}

/** Whether a stored procedure was labelled in Bulgarian when it was chosen. */
function labelledInBulgarian(tag: { label?: unknown; labelBg?: unknown }): boolean {
  return typeof tag.labelBg === "string" && tag.labelBg.trim() !== "" && tag.label === tag.labelBg
}

/** Whether a stored procedure carries a chosen ICD-10-PCS operation. */
export function isExactProcedure(tag: { system?: unknown; code?: unknown; [key: string]: unknown } | null | undefined): boolean {
  return tag?.system === ICD10PCS_SYSTEM && isIcd10PcsCode(tag.code)
}

/**
 * The group a stored procedure belongs to, for any shape it was saved in: the
 * explicit field, or the label every earlier tag carried the group in.
 */
export function procedureGroupOf(tag: { group?: unknown; label?: unknown; [key: string]: unknown } | null | undefined): string | null {
  const group = typeof tag?.group === "string" && tag.group.trim() ? tag.group.trim() : null
  if (group) return group
  return typeof tag?.label === "string" && tag.label.trim() ? tag.label.trim() : null
}

/**
 * Clinicians' words for an ICD-10-PCS approach. The classification says
 * "percutaneous endoscopic" for every laparoscopic, thoracoscopic and
 * arthroscopic operation, so a clinician typing the word they use found
 * nothing.
 */
const APPROACH_WORDS: readonly [RegExp, string][] = [
  [/^(lap|vats)$|^(laparoscop|thoracoscop|arthroscop|лапароскоп|торакоскоп|артроскоп)/, "percutaneous endoscopic"],
  [/^(endoscop|ендоскоп)/, "endoscopic"],
  [/^(open|отворен|laparotom|thoracotom|лапаротом|торакотом)/, "open"],
  [/^(percutaneous|перкутан)/, "percutaneous"],
]

/** The query words, with a clinician's approach word read as ICD-10-PCS says it. */
export function procedureQueryWords(query: string): string[] {
  return query.trim().toLowerCase().split(/\s+/).filter(Boolean)
    .map(word => APPROACH_WORDS.find(([pattern]) => pattern.test(word))?.[1] ?? word)
}

export type ProcedureCodeRow = { code: string; description: string; descriptionBg?: string; suggested?: true }

/**
 * The operations inside one group, narrowed by the words typed.
 *
 * Every word must appear in the description or start the code, so "lap
 * resection" narrows rather than widens. Ordered by code, which in ICD-10-PCS
 * keeps one body part and one operation together -- except that operations a
 * hospital code crosswalked to come first, marked, because they are the likely
 * answer for an imported procedure.
 */
export function filterProcedureCodes(
  rows: readonly ProcedureSearchRow[],
  group: string,
  query = "",
  suggested: readonly string[] = [],
): ProcedureCodeRow[] {
  const words = procedureQueryWords(query)
  const wanted = group.trim().toLowerCase()
  const likely = new Set(suggested)
  return rows
    .filter(row => row.group.trim().toLowerCase() === wanted)
    .filter(row => {
      const description = row.description.toLowerCase()
      // The Bulgarian name and its synonyms, so a word typed in Bulgarian narrows too.
      const bulgarian = row.searchBg ?? row.descriptionBg?.toLowerCase() ?? ""
      const code = row.code.toLowerCase()
      return words.every(word => description.includes(word) || bulgarian.includes(word) || code.startsWith(word))
    })
    .map(row => ({
      code: row.code,
      description: row.description,
      ...(row.descriptionBg ? { descriptionBg: row.descriptionBg } : {}),
      ...(likely.has(row.code) ? { suggested: true as const } : {}),
    }))
    .sort((a, b) => Number(!!b.suggested) - Number(!!a.suggested) || a.code.localeCompare(b.code))
}

/** What a hospital sent for a procedure, kept when the clinician refines it. */
export type ImportedProcedure = {
  code: string
  system?: string
  sourceVocabulary?: string
  sourceLabel?: string
  suggestedCodes?: string[]
}

type StoredProcedure = { [key: string]: unknown }

const optional = (value: unknown) => typeof value === "string" && value.trim() ? value : undefined

/**
 * The hospital's own coding of an imported procedure, if this is one.
 *
 * Choosing the exact operation replaces the tag, and without this the КСМП
 * code and the hospital's wording went with it: the record kept LOSPOR's
 * answer and lost the question it answered.
 */
export function importedProcedureOf(tag: StoredProcedure | null | undefined): ImportedProcedure | undefined {
  if (!tag) return undefined
  const kept = tag.imported
  if (kept && typeof kept === "object" && optional((kept as StoredProcedure).code)) return kept as ImportedProcedure
  if (tag.source !== "import" || tag.system === PROCEDURE_GROUP_SYSTEM) return undefined
  const code = optional(tag.code)
  if (!code) return undefined
  const suggestedCodes = Array.isArray(tag.suggestedCodes)
    ? tag.suggestedCodes.filter(isIcd10PcsCode)
    : []
  const system = optional(tag.system)
  const sourceVocabulary = optional(tag.sourceVocabulary)
  const sourceLabel = optional(tag.sourceLabel)
  return {
    code,
    ...(system ? { system } : {}),
    ...(sourceVocabulary ? { sourceVocabulary } : {}),
    ...(sourceLabel ? { sourceLabel } : {}),
    ...(suggestedCodes.length ? { suggestedCodes } : {}),
  }
}

/** The operations to offer first for a stored procedure. */
export function suggestedProcedureCodes(tag: StoredProcedure | null | undefined): string[] {
  return importedProcedureOf(tag)?.suggestedCodes ?? []
}

const CYRILLIC = /[а-я]/i

/**
 * A procedure as chosen, with the Bulgarian names the phone's form dropped on "Continue" before 10.18.0.
 * They are read from what it kept: the label, and the line under it ("0SRS019 · Замяна на …", or the section).
 */
export function withBulgarianNames<T extends { label?: unknown; [key: string]: unknown }>(tag: T): T {
  const group = optional(tag.group)
  const label = optional(tag.label)
  if (!group || !label || optional(tag.labelBg) || label === group || !CYRILLIC.test(label)) return tag
  if (tag.system !== ICD10PCS_SYSTEM && tag.system !== PROCEDURE_GROUP_SYSTEM) return tag
  const sub = optional(tag.sub) ?? ""
  const exact = tag.system === ICD10PCS_SYSTEM
  const prefix = `${String(tag.code)} · `
  const kept = exact ? (sub.startsWith(prefix) ? sub.slice(prefix.length) : "") : sub
  return {
    ...tag,
    labelEn: group,
    labelBg: label,
    ...(CYRILLIC.test(kept) ? { [exact ? "descriptionBg" : "domainBg"]: kept } : {}),
  }
}

/**
 * A stored procedure refined to the operation picked, keeping who recorded it
 * and what the hospital sent. Shared by the web and mobile pickers so both
 * store the same tag for the same tap.
 */
export function chooseExactOperation(
  tag: StoredProcedure,
  row: Pick<ProcedureSearchRow, "code" | "group" | "domain" | "description"> & Partial<Pick<ProcedureSearchRow, "groupBg" | "domainBg" | "descriptionBg">>,
  locale: ProcedureLocale = "en",
): ProcedureTag & { imported?: ImportedProcedure; source?: unknown } {
  const imported = importedProcedureOf(tag)
  // The group's Bulgarian name travels with the tag even when the operation
  // list did not send it again.
  const groupBg = row.groupBg ?? (typeof tag.labelBg === "string" ? tag.labelBg : undefined)
  const domainBg = row.domainBg ?? (typeof tag.domainBg === "string" ? tag.domainBg : undefined)
  return {
    ...exactProcedureTag({ ...row, ...(groupBg ? { groupBg } : {}), ...(domainBg ? { domainBg } : {}) }, locale),
    ...(imported ? { imported } : {}),
    ...(tag.source ? { source: tag.source } : {}),
  }
}

/**
 * Back to the group alone: the hospital's coding when there was one, as it
 * arrived, or the group under LOSPOR's group vocabulary.
 */
export function backToProcedureGroup(tag: StoredProcedure): Record<string, unknown> {
  const group = procedureGroupOf(tag) ?? ""
  const domain = optional(tag.domain) ?? ""
  const imported = importedProcedureOf(tag)
  const source = tag.source ? { source: tag.source } : {}
  const groupBg = optional(tag.labelBg)
  const domainBg = optional(tag.domainBg)
  if (!imported) {
    return {
      ...procedureGroupTag({ group, domain, ...(groupBg ? { groupBg } : {}), ...(domainBg ? { domainBg } : {}) }, labelledInBulgarian(tag) ? "bg" : "en"),
      ...source,
    }
  }
  return { label: group, group, ...(domain ? { domain } : {}), ...imported, ...source }
}

/**
 * How a planned procedure reads on the record and the printed sheet.
 *
 * An exact operation shows what is actually planned, not only its group:
 * "Cholecystectomy: Resection of Gallbladder, Percutaneous Endoscopic Approach
 * [0FT44ZZ]". Anything else reads as its label, as it always has.
 */
export function procedureDisplayText(stored: { label?: unknown; [key: string]: unknown } | null | undefined): string {
  if (!stored) return ""
  const tag = withBulgarianNames(stored)
  const label = typeof tag.label === "string" ? tag.label.trim() : ""
  if (!isExactProcedure(tag) || typeof tag.description !== "string" || !tag.description.trim()) return label
  // In the language the procedure was chosen in: a Bulgarian label reads on
  // with the operation's Bulgarian name, never a Bulgarian group and an English operation.
  if (labelledInBulgarian(tag) && typeof tag.descriptionBg === "string" && tag.descriptionBg.trim()) {
    return `${label}: ${tag.descriptionBg.trim()} [${String(tag.code)}]`
  }
  const group = procedureGroupOf(tag) ?? label
  return `${group}: ${tag.description.trim()} [${String(tag.code)}]`
}

/** The planned-procedure line for a list of procedures, "; "-separated. */
export function plannedProcedureText(items: unknown): string {
  if (!Array.isArray(items)) return ""
  return items
    .map(item => item && typeof item === "object" ? procedureDisplayText(item as Record<string, unknown>) : "")
    .filter(Boolean)
    .join("; ")
}

/** The line as the procedures read now, for a record whose saved line lost its Bulgarian names; otherwise as saved. */
export function plannedProcedureAsChosen(preop: { plannedProcedure?: string | null; proceduresJson?: unknown }): string | null {
  const items = preop.proceduresJson
  const lost = Array.isArray(items) && items.some(item => item && typeof item === "object" && withBulgarianNames(item) !== item)
  return lost ? plannedProcedureText(items) : preop.plannedProcedure ?? null
}

/**
 * A planned procedure not yet known (10.0.0): its extent is decided during the
 * operation. Ticked in place of a procedure, it satisfies the planned
 * procedure, and the procedure done must then be recorded in the postoperative
 * record before the case can be finalised.
 *
 * OMOP has no concept for an undetermined procedure. It is exported as SNOMED
 * 387713003 "Surgical procedure" (concept 4301351), which says truthfully that
 * a surgical procedure was planned without naming one; the source value keeps
 * why. What was done is exported from the procedure done.
 */
export const UNDETERMINED_PROCEDURE = Object.freeze({
  sourceValue: "LOSPOR:PROCEDURE_UNDETERMINED",
  vocabulary: "SNOMED",
  code: "387713003",
  conceptId: 4301351,
  labelEn: "Procedure not yet known — decided during surgery",
  labelBg: "Обемът ще се определи по време на операцията",
})

/** Whether a preoperative record names its planned procedure, or says it is not yet known. */
export function hasPlannedProcedure(preop: { procedures?: unknown; plannedProcedure?: unknown; procedureUndetermined?: unknown } | null | undefined): boolean {
  if (!preop) return false
  return preop.procedureUndetermined === true
    || (Array.isArray(preop.procedures) && preop.procedures.length > 0)
    || (typeof preop.plannedProcedure === "string" && preop.plannedProcedure.trim().length > 0)
}

/** The planned procedure as shown: the text, or "not yet known" in the reader's language. */
export function plannedProcedureLabel(preop: { plannedProcedure?: string | null; procedureUndetermined?: boolean | null } | null | undefined, language: string | null | undefined): string | null {
  if (preop?.procedureUndetermined) return language?.toLowerCase().startsWith("bg") ? UNDETERMINED_PROCEDURE.labelBg : UNDETERMINED_PROCEDURE.labelEn
  return preop?.plannedProcedure?.trim() || null
}

/** Whether a postoperative record names the procedure done. */
export function hasPerformedProcedure(postop: { performedProcedures?: unknown; performedProceduresJson?: unknown } | null | undefined): boolean {
  const list = postop?.performedProcedures ?? postop?.performedProceduresJson
  return Array.isArray(list) && list.length > 0
}
