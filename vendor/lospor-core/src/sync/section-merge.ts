import { differingFieldKeys } from "./field-diff"

/**
 * One section of a case changed on two devices (10.21.1). `mine` is what this device wants to save, `base` what its
 * screen held in those fields before the change, `theirs` what the server holds now. A field changed on one side only
 * keeps that change; a list or a record keeps what each side added and removed; and a field both changed to different
 * values is left to the person saving.
 */
export type SectionMergeInput = {
  mine: Record<string, unknown>
  /** Only the fields known: one missing here is asked about when the two sides differ. */
  base: Record<string, unknown>
  theirs: Record<string, unknown>
  /** A field as it is compared: the two sides may write one value in different shapes. */
  comparable?: (field: string, value: unknown) => unknown
  /** Worked out from other fields: never asked about. This device's own value goes with its change. */
  derived?: ReadonlySet<string>
  /** Fields that say one thing together (an age and its unit): asked about once, by the first, and never mixed from both. */
  together?: readonly (readonly string[])[]
  /** A field with a merge of its own; undefined when it cannot be merged. */
  merge?: (field: string, mine: unknown, base: unknown, theirs: unknown) => unknown
}

export type SectionMerge = {
  /** What is still to be saved, the asked fields left out. */
  send: Record<string, unknown>
  /** Changed on both sides to different values. */
  asked: { field: string; mine: unknown; theirs: unknown }[]
}

type Item = Record<string, unknown>
const isItem = (value: unknown): value is Item => !!value && typeof value === "object" && !Array.isArray(value)
const same = (a: unknown, b: unknown) => differingFieldKeys({ v: a }, { v: b }, { undefinedClears: true }).length === 0
const ASK = Symbol("ask")

/** What an entry of a list is recognised by; null when the list cannot be merged entry by entry. */
function keyed(list: readonly unknown[]): Map<string, unknown> | null {
  const map = new Map<string, unknown>()
  for (const value of list) {
    const key = typeof value === "string" ? value : isItem(value) && typeof value.id === "string" && value.id ? value.id : null
    if (key === null || map.has(key)) return null
    map.set(key, value)
  }
  return map
}

function mergeEntries(mine: Map<string, unknown>, base: Map<string, unknown>, theirs: Map<string, unknown>): Map<string, unknown> | typeof ASK {
  const merged = new Map(theirs)
  for (const [key, value] of mine) {
    if (same(value, base.get(key)) && base.has(key)) continue
    // Changed here: the same entry changed or removed there, to something else, is a choice for the person.
    const untouchedThere = base.has(key) === theirs.has(key) && same(base.get(key), theirs.get(key))
    if (!untouchedThere && !same(value, theirs.get(key))) return ASK
    merged.set(key, value)
  }
  for (const [key, value] of base) {
    if (mine.has(key) || !theirs.has(key)) continue
    if (!same(value, theirs.get(key))) return ASK
    merged.delete(key)
  }
  return merged
}

function mergeValue(mine: unknown, base: unknown, theirs: unknown): unknown {
  const lists = [mine, base ?? [], theirs ?? []]
  if (Array.isArray(mine) && lists.every(Array.isArray)) {
    const maps = lists.map(list => keyed(list as unknown[]))
    if (maps.some(map => map === null)) return ASK
    const merged = mergeEntries(maps[0]!, maps[1]!, maps[2]!)
    return merged === ASK ? ASK : [...merged.values()]
  }
  if (isItem(mine) && (base == null || isItem(base)) && (theirs == null || isItem(theirs))) {
    const entries = (value: unknown) => new Map(Object.entries((value ?? {}) as Item))
    const merged = mergeEntries(entries(mine), entries(base), entries(theirs))
    return merged === ASK ? ASK : Object.fromEntries(merged)
  }
  return ASK
}

export function mergeSectionEdit({ mine, base, theirs, comparable = (_field, value) => value, derived, together = [], merge }: SectionMergeInput): SectionMerge {
  const send: Record<string, unknown> = {}
  const asked: SectionMerge["asked"] = []
  const equal = (field: string, a: unknown, b: unknown) => same(comparable(field, a), comparable(field, b))
  for (const [field, value] of Object.entries(mine)) {
    const known = field in base
    if (known && equal(field, value, base[field])) continue
    if (equal(field, value, theirs[field])) continue
    if (derived?.has(field) || (known && equal(field, base[field], theirs[field]))) { send[field] = value; continue }
    const own = known ? merge?.(field, value, base[field], theirs[field]) : undefined
    const merged = !known ? ASK : own !== undefined ? own : mergeValue(value, base[field], theirs[field])
    if (merged === ASK) asked.push({ field, mine: value, theirs: theirs[field] ?? null })
    else if (!equal(field, merged, theirs[field])) send[field] = merged
  }
  for (const group of together) {
    if (group.some((field) => asked.some((item) => item.field === field))) continue
    // One half changed here and the other there ("6 years" and "5 months") would be put together into neither.
    const shown = (field: string) => field in mine ? mine[field] : base[field]
    const changedThere = group.some((field) => field in base && !derived?.has(field) && !equal(field, base[field], theirs[field]) && !equal(field, shown(field), theirs[field]))
    const lead = group.find((field) => field in mine && !derived?.has(field))
    if (lead && changedThere && group.some((field) => field in send)) asked.push({ field: lead, mine: mine[lead], theirs: theirs[lead] ?? null })
  }
  const lead = (field: string) => companionFields(field, together).find((name) => asked.some((item) => item.field === name))
  return { send, asked: asked.filter(({ field }) => lead(field) === field) }
}

/** The fields of an edit and those said together with them: the copy it was made on is kept for all of these. */
export function withCompanionFields(section: "preop" | "intraop" | "postop", fields: readonly string[]): string[] {
  return [...new Set(fields.flatMap((field) => [field, ...companionFields(field, SECTION_FIELDS_TOGETHER[section])]))]
}

const companionFields = (field: string, together: readonly (readonly string[])[]): readonly string[] =>
  together.find((group) => group.includes(field)) ?? [field]

/** Puts one answer into what is still to be saved, with the fields that go with it: "6" was recorded here as 6 years. */
export function answerSectionEdit(
  send: Record<string, unknown>,
  { mine, base, field, keepTheirs, derived, together = [] }: {
    mine: Record<string, unknown>
    base: Record<string, unknown>
    field: string
    keepTheirs: boolean
    derived?: ReadonlySet<string>
    together?: readonly (readonly string[])[]
  },
): void {
  for (const name of companionFields(field, together)) {
    if (keepTheirs) delete send[name]
    else if (name in mine) send[name] = mine[name]
    else if (name in base && !derived?.has(name)) send[name] = base[name]
  }
}

/** The airway in the old fields: the server writes them from the list of devices when that is sent. */
export const AIRWAY_FIELDS_FROM_LIST = ["airwayDevices", "lmaSize", "oralTubeSize", "oralCuffed", "nasalTubeSize", "nasalCuffed", "dltType", "dltSide", "dltSize", "endobronchialSize"] as const

export const SECTION_FIELDS_TOGETHER: Record<"preop" | "intraop" | "postop", readonly (readonly string[])[]> = {
  preop: [["ageValue", "ageUnit", "ageYears"], ["diagnoses", "diagnosis"], ["procedures", "plannedProcedure", "procedureUndetermined"]],
  postop: [],
  intraop: [["startTime", "startedAt"], ["endTime", "endedAt", "endTimeNextDay", "endCorrectionReason"], ["airwayDeviceEntries", ...AIRWAY_FIELDS_FROM_LIST]],
}
