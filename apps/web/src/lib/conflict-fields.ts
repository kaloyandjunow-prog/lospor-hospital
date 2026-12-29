import { AIRWAY_FIELDS_FROM_LIST, SECTION_FIELDS_TOGETHER, answerSectionEdit, mergeSectionEdit, type CaseSection, type SectionMerge } from "@lospor/core/sync"
import { displayPediatricAge, type PediatricAgeUnit } from "@lospor/core/pediatric"
import type { PreopData } from "@/components/forms/PreopForm"
import type { IntraopData } from "@/components/forms/IntraopForm"
import type { PostopData } from "@/components/forms/PostopForm"
import type { CaseDetailIntraop, CaseDetailPostop, CaseDetailPreop } from "@/types/case-detail"
import { dbIntraopToForm, dbPostopToForm, dbPreopToForm, sectionPayload } from "@/app/(app)/cases/new/case-record-mapping"

type Values = Record<string, unknown>

/**
 * A section as the server has it, in the shape the forms save it (10.18.0). The conflict window compared a queued
 * edit with the raw record, where times are instants, lists are text and dozens of stored columns have no field:
 * one changed answer was shown as forty-four.
 */
export function serverSectionValues(section: CaseSection, record: Values): Values {
  const saved = record[section]
  if (!saved || typeof saved !== "object") return {}
  if (section === "preop") return sectionPayload("preop", dbPreopToForm(saved as CaseDetailPreop, record.clinicalMode as PreopData["clinicalMode"]) as PreopData)
  if (section === "intraop") return sectionPayload("intraop", dbIntraopToForm(saved as CaseDetailIntraop) as IntraopData)
  return sectionPayload("postop", dbPostopToForm(saved as CaseDetailPostop) as PostopData)
}

// Worked out from other fields, or read off the chart: never the clinician's own answer to choose between.
const NOT_ASKED = new Set([
  "id", "caseId", "updatedAt", "createdAt", "syncRevision", "timezone", "bmi", "rcriScore", "gutaScore", "apfelScore", "stopBangScore",
  "vitals", "drugsAdministered", "timetableData", "keyEvents", "crystalloidsMl", "colloidsMl", "bloodMl", "infusionsMl",
])

const derivedFields = (local: Values): ReadonlySet<string> => new Set([...NOT_ASKED, ...("airwayDeviceEntries" in local ? AIRWAY_FIELDS_FROM_LIST : [])])

/**
 * What is still to be saved of an edit made here on a copy another device has changed since, and the fields to ask
 * about: changed on both sides, to different values (10.18.0; lists put together entry by entry, 10.21.1). `base` is
 * what the screen held before the edit; a field missing in it is asked about whenever the two differ.
 */
export function mergeConflict(section: CaseSection, { local, server, base }: { local: Values; server: Values; base: Values | null }): SectionMerge {
  return mergeSectionEdit({ mine: local, base: base ?? {}, theirs: server, derived: derivedFields(local), together: SECTION_FIELDS_TOGETHER[section] })
}

/** The values once the question is answered: `theirs` are the asked fields where the other version was chosen. */
export function answeredConflict(section: CaseSection, { local, base }: { local: Values; base: Values | null }, { send, asked }: SectionMerge, theirs: ReadonlySet<string>): Values {
  const resolved = { ...send }
  for (const { field } of asked) answerSectionEdit(resolved, { mine: local, base: base ?? {}, field, keepTheirs: theirs.has(field), derived: derivedFields(local), together: SECTION_FIELDS_TOGETHER[section] })
  return resolved
}

/** An age is read with its unit: "5 months" against "5 years" is the whole of the difference. */
export function conflictShown(values: Values, base: Values | null, locale: string): Values {
  const unit = values.ageUnit ?? base?.ageUnit
  if (values.ageValue == null || !unit) return values
  return { ...values, ageValue: displayPediatricAge({ value: Number(values.ageValue), unit: unit as PediatricAgeUnit }, locale === "bg" ? "bg" : "en") }
}
