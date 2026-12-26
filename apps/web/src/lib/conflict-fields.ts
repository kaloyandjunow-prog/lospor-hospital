import { differingFieldKeys, type CaseSection } from "@lospor/core/sync"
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

const same = (a: unknown, b: unknown) => differingFieldKeys({ v: a }, { v: b }, { undefinedClears: true }).length === 0

/**
 * Fields sent though nobody changed them here (an empty box goes as "" where the record has nothing): what the other
 * side wrote in them stays, unasked.
 */
export function untouchedFields(local: Values, server: Values, base: Values | null): Values {
  if (!base) return {}
  return Object.fromEntries(Object.keys(local)
    .filter(key => !NOT_ASKED.has(key) && same(local[key], base[key]) && !same(local[key], server[key]))
    .map(key => [key, server[key] ?? null]))
}

/**
 * The fields to ask about: changed here, changed there, and not to the same thing. `base` is the copy the edit was
 * made on; without it (a reload since) every field changed here that the server holds differently is asked.
 */
export function conflictingFields(local: Values, server: Values, base: Values | null): string[] {
  const theirs = untouchedFields(local, server, base)
  return Object.keys(local).filter(key => !Object.hasOwn(theirs, key)).filter(key => !NOT_ASKED.has(key) && !same(local[key], server[key]) && !(base && same(base[key], server[key])))
}
