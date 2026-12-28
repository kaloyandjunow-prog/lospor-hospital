/**
 * A stored value as it is read in the conflict window (10.19.2). Lists and records were shown as their raw text,
 * {"systolic":62,…}: now a list is its items' names and a record "name: value" for each thing it holds.
 */
export type ConflictWords = {
  yes: string
  no: string
  bg: boolean
  /** The reader's name for a field, or null when it has none. */
  field: (key: string) => string | null
  time: (iso: string) => string
}

type Item = Record<string, unknown>
const INTERNAL = /(^id$|Id$|Ids$|Json$|^source|^conceptId|^code$|^syncStatus$|^color$)/
const NAME_KEYS = ["label", "name", "device", "site", "type", "test", "tool"] as const
const isIso = (value: string) => /^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(value)
const text = (value: unknown): value is string => typeof value === "string" && value.trim() !== ""

export function conflictValueText(value: unknown, words: ConflictWords): string {
  return describe(value, words) || "—"
}

function describe(value: unknown, words: ConflictWords): string {
  if (value === null || value === undefined || value === "") return ""
  if (typeof value === "boolean") return value ? words.yes : words.no
  if (typeof value === "string") return isIso(value) ? words.time(value) : value
  if (Array.isArray(value)) return value.map(item => describe(item, words)).filter(Boolean).join(", ")
  if (typeof value !== "object") return String(value)
  const item = value as Item
  const nameKey = NAME_KEYS.find(key => text(item[key]))
  const name = words.bg && text(item.labelBg) ? item.labelBg : nameKey ? String(item[nameKey]) : null
  const amount = [item.dose ?? item.value ?? item.rate ?? item.volume, item.unit].filter(part => part != null && part !== "").join(" ")
  if (name) return [name, amount].filter(Boolean).join(" ")
  return Object.entries(item)
    .filter(([key]) => !INTERNAL.test(key))
    .map(([key, held]) => [words.field(key) ?? key, describe(held, words)] as const)
    .filter(([, held]) => held)
    .map(([key, held]) => `${key}: ${held}`)
    .join("; ")
}
