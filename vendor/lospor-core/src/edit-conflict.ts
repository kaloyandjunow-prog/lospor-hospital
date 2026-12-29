/**
 * Two people on one entry: while a sheet is open on it, another person saves a change to the same thing. The one saving
 * second is asked which value stays. Only then: other fields of the entry are kept from both without a question, and
 * nothing is asked about a change made before the sheet was opened.
 */
export type EditConflict = { field: string; theirs: unknown; mine: unknown }

const same = (a: unknown, b: unknown) => (a ?? null) === (b ?? null) || JSON.stringify(a ?? null) === JSON.stringify(b ?? null)

/** The fields both changed, to different values: `opened` as the sheet took it, `stored` as it is now, `edited` as it would be saved. */
export function editConflicts(opened: object | undefined, stored: object | undefined, edited: object, fields: readonly string[]): EditConflict[] {
  if (!opened || !stored) return []
  const [was, now, mine] = [opened, stored, edited] as Record<string, unknown>[]
  return fields
    .filter(field => !same(was[field], now[field]) && !same(was[field], mine[field]) && !same(now[field], mine[field]))
    .map(field => ({ field, theirs: now[field], mine: mine[field] }))
}

/** The numbers of an entry a second person may have changed meanwhile, for the entries that are not a reading. */
export const ENTRY_CONFLICT_FIELDS = ["dose", "value", "unit", "rate", "volume", "bagVolumeMl", "administeredVolumeMl", "volumeRateMlPerHour", "percent", "n2o", "fgf", "fio2", "drugRoute", "concentration", "ts"] as const

/**
 * "Междувременно д-р Цветанов записа пулс 105. Да остане 105 или да се запише 120?"
 * Without a name only the device is said: it may have been the same person, on their phone.
 */
export function editConflictText(input: { who: string | null; items: ReadonlyArray<{ name: string; theirs: string; mine: string }>; language: "bg" | "en" }): { message: string; keep: string; replace: string } {
  const bg = input.language === "bg"
  const list = (pick: (item: { name: string; theirs: string; mine: string }) => string) => input.items.map(pick).join(", ")
  const theirs = list(item => `${item.name} ${item.theirs}`)
  const one = input.items.length === 1 ? input.items[0] : null
  return bg ? {
    message: `${input.who ? `Междувременно ${input.who} записа` : "Междувременно от друго устройство е записано:"} ${theirs}. ${one ? `Да остане ${one.theirs} или да се запише ${one.mine}?` : `Да остане така или да се запише ${list(item => `${item.name} ${item.mine}`)}?`}`,
    keep: one ? `Остави ${one.theirs}` : "Остави записаното",
    replace: one ? `Запиши ${one.mine}` : "Запиши моето",
  } : {
    message: `Meanwhile ${input.who ?? "another device"} recorded ${theirs}. ${one ? `Keep ${one.theirs} or record ${one.mine}?` : `Keep it, or record ${list(item => `${item.name} ${item.mine}`)}?`}`,
    keep: one ? `Keep ${one.theirs}` : "Keep theirs",
    replace: one ? `Record ${one.mine}` : "Record mine",
  }
}

/**
 * A free text saved here after it was changed elsewhere (10.21.1): "known" is what this screen last read or saved.
 * Added to on both sides, both additions stay; anything else both changed is asked about (null).
 */
export function mergeNoteText({ known, mine, stored, max }: { known: string; mine: string; stored: string; max: number }): string | null {
  if (stored === known || stored === mine) return mine
  if (mine === known) return stored
  if (!stored.startsWith(known) || !mine.startsWith(known)) return null
  const [there, here] = [stored, mine.slice(known.length)].map((text) => text.trim())
  const both = [there, here].filter(Boolean).join("\n")
  return both.length <= max ? both : null
}

/**
 * What an edit writes, over the entry as it is stored now: only the fields this edit changed. A sheet still holds the
 * numbers it was opened with, and saving them whole wrote them back over what another screen corrected meanwhile.
 */
export function rebaseEdit<T extends object>(opened: object | undefined, stored: object | undefined, edited: T, fields: readonly string[]): T {
  if (!opened || !stored) return edited
  const [was, now] = [opened, stored] as Record<string, unknown>[]
  const next = { ...edited } as Record<string, unknown>
  for (const field of fields) if (same(was[field], next[field]) && !same(was[field], now[field])) next[field] = now[field]
  return next as T
}

const FIELD_NAMES: Record<string, readonly [bg: string, en: string]> = {
  systolic: ["систолно", "systolic"], diastolic: ["диастолно", "diastolic"], nibpMap: ["средно налягане", "mean pressure"],
  heartRate: ["пулс", "heart rate"], spO2: ["SpO₂", "SpO₂"], etco2: ["EtCO₂", "EtCO₂"], temp: ["температура", "temperature"],
  bis: ["BIS", "BIS"], tofRatio: ["TOF", "TOF"], cvp: ["ЦВН", "CVP"], ibpSystolic: ["инвазивно систолно", "arterial systolic"],
  ibpDiastolic: ["инвазивно диастолно", "arterial diastolic"], ibpMap: ["инвазивно средно", "arterial mean"],
  dose: ["доза", "dose"], value: ["концентрация", "concentration"], unit: ["единица", "unit"], rate: ["скорост", "rate"],
  volume: ["обем", "volume"], bagVolumeMl: ["обем", "volume"], administeredVolumeMl: ["влят обем", "volume given"],
  volumeRateMlPerHour: ["скорост на помпата", "pump rate"], percent: ["концентрация", "concentration"], concentration: ["концентрация", "concentration"],
  fgf: ["поток", "flow"], fio2: ["FiO₂", "FiO₂"], drugRoute: ["път", "route"], ts: ["час", "time"],
}
/** How a field is named in the question. */
export const conflictFieldName = (field: string, language: "bg" | "en"): string => FIELD_NAMES[field]?.[language === "bg" ? 0 : 1] ?? field
