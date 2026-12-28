import { MORE_DIAGNOSIS_SYNONYMS, MORE_PROCEDURE_SYNONYMS } from "./bulgarian-search-words"
import { MEDICATION_NAMES_BG } from "./catalog/medication-names-bg"

/**
 * Finding things typed in Bulgarian (10.18.0).
 *
 * The medicine list, most of the operation list and the ICD-10 search are written in one way only: medicines in
 * Latin letters ("Metformin"), diagnoses by their full name. A clinician types "метформин", "ХОББ", "секцио".
 * Three small lists and one spelling rule close that gap, here so the server, the phone offline and the
 * timeline's own search answer alike.
 *
 * The lists below, and the longer ones in bulgarian-search-words.ts, are for the clinical lead to read and correct:
 * nothing else needs to change.
 */

/* ---------- diagnoses: abbreviations and everyday names → ICD-10 ---------- */

/** What is typed (whole, any case) and the ICD-10 codes it means, the likeliest first. */
export const DIAGNOSIS_SYNONYMS: ReadonlyArray<{ words: readonly string[]; codes: readonly string[] }> = Object.freeze([
  { words: ["ХОББ", "COPD"], codes: ["J44", "J44.9", "J44.1", "J44.0"] },
  { words: ["БА", "бронхиална астма"], codes: ["J45", "J45.0", "J45.9"] },
  { words: ["ОСА", "СОСА", "OSA", "OSAS", "сънна апнея"], codes: ["G47.3"] },
  { words: ["БТЕ", "PE"], codes: ["I26", "I26.0", "I26.9"] },
  { words: ["АХ", "ЕХ", "ХБ", "HTN", "артериална хипертония", "високо кръвно"], codes: ["I10", "I11", "I11.9"] },
  { words: ["ИБС", "CAD", "IHD"], codes: ["I25", "I25.1", "I25.9", "I20"] },
  { words: ["ОМИ", "AMI", "STEMI", "NSTEMI"], codes: ["I21", "I21.9"] },
  { words: ["прекаран инфаркт", "стар инфаркт", "прекаран миокарден инфаркт"], codes: ["I25.2"] },
  { words: ["ПМ", "ПММ", "AF", "предсърдно мъждене"], codes: ["I48", "I48.0", "I48.9"] },
  { words: ["СН", "ХСН", "ЗСН", "CHF", "HF"], codes: ["I50", "I50.0", "I50.9"] },
  { words: ["АоС", "аортна стеноза"], codes: ["I35.0"] },
  { words: ["АоИ", "аортна инсуфициенция"], codes: ["I35.1"] },
  { words: ["МИ", "митрална инсуфициенция"], codes: ["I34.0"] },
  { words: ["ИМИ", "исхемичен инсулт", "исхемичен мозъчен инсулт", "CVA"], codes: ["I63", "I63.9", "I64"] },
  { words: ["ХМИ", "хеморагичен инсулт"], codes: ["I61", "I61.9"] },
  { words: ["ТИА", "TIA"], codes: ["G45", "G45.9"] },
  { words: ["ДВТ", "DVT", "дълбока венозна тромбоза"], codes: ["I80.2", "I82"] },
  { words: ["ПАБ", "ХАНК", "PAD"], codes: ["I70.2", "I73.9"] },
  { words: ["ААА", "AAA", "аневризма на коремна аорта"], codes: ["I71.4", "I71.3"] },
  { words: ["ЗД", "DM"], codes: ["E11", "E10", "E14"] },
  { words: ["ЗД1", "ЗД 1", "ЗД тип 1", "T1DM"], codes: ["E10", "E10.9"] },
  { words: ["ЗД2", "ЗД 2", "ЗД тип 2", "T2DM"], codes: ["E11", "E11.9"] },
  { words: ["ГД", "гестационен диабет", "GDM"], codes: ["O24.4"] },
  { words: ["ДЛП", "дислипидемия", "висок холестерол"], codes: ["E78", "E78.0", "E78.5"] },
  { words: ["ХБН", "ХБЗ", "ХПН", "CKD", "CKF"], codes: ["N18", "N18.9", "N18.3", "N18.4", "N18.5"] },
  { words: ["ОБН", "ОПН", "ОБУ", "AKI"], codes: ["N17", "N17.9"] },
  { words: ["ДПХ", "ДБПХ", "ДХП", "BPH", "аденом на простатата"], codes: ["N40"] },
  { words: ["ИПП", "ИПЯ", "UTI", "уроинфекция"], codes: ["N39.0"] },
  { words: ["БКБ", "бъбречна колика"], codes: ["N20", "N23"] },
  { words: ["ГЕРБ", "GERD", "рефлукс"], codes: ["K21", "K21.9", "K21.0"] },
  { words: ["ЯБ", "язва"], codes: ["K25", "K26", "K27"] },
  { words: ["ЖКБ", "камъни в жлъчката", "камъни в жлъчния мехур", "камък в жлъчката"], codes: ["K80", "K80.2", "K80.0"] },
  { words: ["апендицит"], codes: ["K35", "K37"] },
  { words: ["РА", "ревматоиден артрит"], codes: ["M06", "M06.9", "M05"] },
  { words: ["СЛЕ", "SLE", "лупус"], codes: ["M32", "M32.9"] },
  { words: ["МС", "MS"], codes: ["G35"] },
  { words: ["ХИВ", "СПИН", "HIV"], codes: ["B20", "B24", "Z21"] },
  { words: ["хепатит В", "хепатит B", "ХВГ B"], codes: ["B18.1", "B16"] },
  { words: ["хепатит С", "хепатит C", "ХВГ C"], codes: ["B18.2"] },
  { words: ["прееклампсия", "ПЕ"], codes: ["O14", "O14.1", "O14.0", "O14.9"] },
  { words: ["HELLP", "ХЕЛП"], codes: ["O14.2"] },
  { words: ["ЖДА", "желязодефицитна анемия"], codes: ["D50", "D50.9"] },
  ...MORE_DIAGNOSIS_SYNONYMS,
])

/* ---------- operations: everyday names → the operation list's groups ---------- */

/** What is typed (whole, any case) and the groups it means, the likeliest first. */
export const PROCEDURE_SYNONYMS: ReadonlyArray<{ words: readonly string[]; groups: readonly string[] }> = Object.freeze([
  { words: ["секцио", "секцио цезарея", "цс", "цезар", "sectio", "sectio caesarea", "caesarean", "caesarean section", "c-section"], groups: ["Cesarean section"] },
  { words: ["апендицит", "апендикс"], groups: ["Appendectomy"] },
  { words: ["жлъчка", "жлъчен мехур", "лхе", "лап хол", "lap chole"], groups: ["Cholecystectomy"] },
  { words: ["ерцп", "ерхпг", "ercp"], groups: ["Diagnostic ERCP with or without biopsy", "Pancreatic and proximal biliary dilation and stenting"] },
  { words: ["гастроскопия", "фгс", "егдс", "gastroscopy"], groups: ["Esophagogastroduodenoscopy (EGD) with biopsy", "GI system endoscopy without biopsy (diagnostic)"] },
  { words: ["тпт", "тбс", "тазобедрена протеза", "смяна на тазобедрена става", "thr", "tha"], groups: ["Hip arthroplasty"] },
  { words: ["тпк", "колянна протеза", "смяна на колянна става", "tkr", "tka"], groups: ["Knee arthroplasty"] },
  { words: ["тур", "тур-п", "турп", "turp", "тур на простатата"], groups: ["Prostate and seminal vesicle procedures (excluding prostatectomy)", "Prostatectomy"] },
  { words: ["тур-б", "турб", "turbt", "тур на пикочен мехур"], groups: ["Cystectomy (including fulguration) and urethrectomy"] },
  { words: ["акб", "аортокоронарен байпас"], groups: ["Coronary artery bypass grafts (CABG)"] },
  { words: ["дискова херния", "дискектомия"], groups: ["Vertebral discectomy"] },
  { words: ["ламинектомия"], groups: ["Spinal cord decompression"] },
  { words: ["варици", "разширени вени", "варикозни вени", "флебектомия", "стрипинг"], groups: ["Saphenous vein harvest and other therapeutic vessel removal", "Ligation and embolization of vessels"] },
  { words: ["перде", "катаракта"], groups: ["Eye procedures"] },
  { words: ["сливици", "трета сливица", "аденоиди"], groups: ["Tonsilectomy and adenoidectomy"] },
  { words: ["щитовидна жлеза", "струма", "гуша"], groups: ["Thyroidectomy"] },
  ...MORE_PROCEDURE_SYNONYMS,
])

/* ---------- medicines the spelling rule cannot reach ---------- */

/** A Bulgarian name that is not the Latin one spelled in Cyrillic, and the ATC codes it means. */
export const MEDICINE_SYNONYMS: ReadonlyArray<{ words: readonly string[]; atc: readonly string[] }> = Object.freeze([
  { words: ["ацетилсалицилова", "ацетилсалицилова киселина", "асетизал"], atc: ["B01AC06", "N02BA01"] },
  { words: ["адреналин"], atc: ["C01CA24"] },
  { words: ["норадреналин"], atc: ["C01CA03"] },
  { words: ["фолиева киселина"], atc: ["B03BB01"] },
  { words: ["валпроева киселина", "валпроат"], atc: ["N03AG01"] },
  { words: ["транексамова киселина"], atc: ["B02AA02"] },
  { words: ["морфин"], atc: ["N02AA01"] },
])

/* ---------- the rules ---------- */

const plain = (text: string) => text.normalize("NFC").trim().toLowerCase().replace(/[.„“"]/g, "").replace(/\s+/g, " ")

/** What a word is found by: "рак на гърдата" and "рак гърдата" are one. */
export const synonymKey = (text: string): string => plain(text).replace(/ на(?= |$)/g, "")

function lookup<T extends { words: readonly string[] }>(list: readonly T[]): Map<string, T> {
  const map = new Map<string, T>()
  for (const entry of list) for (const word of entry.words) map.set(synonymKey(word), entry)
  return map
}
const DIAGNOSES = lookup(DIAGNOSIS_SYNONYMS)
const PROCEDURES = lookup(PROCEDURE_SYNONYMS)
const MEDICINES = lookup(MEDICINE_SYNONYMS)

/** From this many letters on, a name still being typed already shows what it is on its way to. */
const UNFINISHED_MIN = 4
const UNFINISHED_TAKE = 10

/** What every name beginning with these letters means first, in the list's order. */
function startingWith<T>(map: ReadonlyMap<string, T>, query: string, first: (entry: T) => string): string[] {
  if (plain(query).length < UNFINISHED_MIN) return []
  const q = synonymKey(query), found = new Set<string>()
  for (const [word, entry] of map) {
    if (word.startsWith(q)) found.add(first(entry))
    if (found.size >= UNFINISHED_TAKE) break
  }
  return [...found]
}

/** The ICD-10 codes an abbreviation or everyday name means, whole or still being typed; empty when it is not one. */
export const diagnosisSynonymCodes = (query: string): readonly string[] =>
  DIAGNOSES.get(synonymKey(query))?.codes ?? startingWith(DIAGNOSES, query, entry => entry.codes[0]!)
/** The operation groups an everyday name means; empty when it is not one. */
export const procedureSynonymGroups = (query: string): readonly string[] => PROCEDURES.get(synonymKey(query))?.groups ?? []
/** The operation groups a name still being typed is on its way to. */
export const unfinishedProcedureGroups = (query: string): readonly string[] => startingWith(PROCEDURES, query, entry => entry.groups[0]!)
/**
 * Whether a case in a list is found by what is typed: its text, or an everyday name ("сливици") for its operation or
 * diagnosis. `procedureGroups` are the operations' English group names, `diagnosisCodes` their ICD-10 codes.
 */
export function caseMatchesQuery(query: string, item: {
  texts: readonly (string | null | undefined)[]
  procedureGroups?: readonly string[] | null
  diagnosisCodes?: readonly string[] | null
}): boolean {
  const typed = query.trim().toLowerCase()
  if (!typed) return true
  if (item.texts.filter(Boolean).join(" ").toLowerCase().includes(typed)) return true
  const groups = new Set([...procedureSynonymGroups(query), ...unfinishedProcedureGroups(query)])
  if (item.procedureGroups?.some(group => groups.has(group))) return true
  const codes = diagnosisSynonymCodes(query)
  return !!item.diagnosisCodes?.some(code => codes.some(meant => code === meant || code.startsWith(`${meant}.`)))
}

/** The ATC codes a Bulgarian medicine name means; empty when the spelling rule covers it. */
export const medicineSynonymAtc = (query: string): readonly string[] => MEDICINES.get(synonymKey(query))?.atc ?? []

export const hasCyrillic = (text: string): boolean => /[а-я]/i.test(text)

const CYRILLIC: Record<string, string> = {
  а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ж: "j", з: "s", и: "i", й: "i", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p",
  р: "r", с: "s", т: "t", у: "u", ф: "f", х: "h", ц: "c", ч: "ch", ш: "sh", щ: "sht", ъ: "a", ь: "i", ю: "iu", я: "ia",
}

/**
 * A medicine's name as it sounds in Bulgarian, so the two spellings meet: "Metformin" and "метформин",
 * "Fentanyl" and "фентанил", "Ceftriaxone" and "цефтриаксон". Bulgarian writes both з and с where Latin has s
 * ("бизопролол", "бисопролол"), so they count as one letter.
 */
export function soundOfName(text: string): string {
  let word = text.toLowerCase().normalize("NFC")
  if (hasCyrillic(word)) {
    word = [...word].map(letter => CYRILLIC[letter] ?? letter).join("")
  } else {
    word = word.normalize("NFD").replace(/[̀-ͯ]/g, "")
      .replace(/ph/g, "f").replace(/th/g, "t").replace(/(^|[^a-z]|r)rh/g, "$1r").replace(/sch|sh/g, "ш").replace(/ch/g, "h")
      .replace(/ae|oe/g, "e").replace(/x/g, "ks").replace(/qu/g, "kv").replace(/w/g, "v").replace(/y/g, "i").replace(/z/g, "s")
      .replace(/cc(?=[ei])/g, "kc").replace(/c(?![ei])/g, "k").replace(/ш/g, "sh")
      .replace(/e(?=[^a-z]|$)/g, "")
  }
  // One letter where either spelling doubles it, and no punctuation between the parts of a name.
  return word.replace(/([a-z])\1+/g, "$1").replace(/[^a-z0-9%]+/g, " ").trim()
}

// The list's names are the same few thousand on every keystroke: each is spelled out once.
const nameSounds = new Map<string, string>()
function soundOfListedName(name: string): string {
  let sound = nameSounds.get(name)
  if (sound === undefined) {
    sound = soundOfName(name)
    if (nameSounds.size < 20_000) nameSounds.set(name, sound)
  }
  return sound
}

/** The names on the box that clinicians say instead of the medicine's own (10.18.0). */
const TRADE_NAMES: Readonly<Record<string, readonly string[]>> = {
  Bupivacaine: ["Marcaine"], Levobupivacaine: ["Chirocaine"], Ropivacaine: ["Naropin"], Lidocaine: ["Xylocaine"], Mepivacaine: ["Scandonest", "Scandicaine"],
}

/** Three letters at least: "мар" is on its way to "маркаин". */
function foundByTradeName(query: string, name: string): boolean {
  const names = TRADE_NAMES[name]
  const q = soundOfName(query)
  return !!names && q.length >= 3 && names.some(trade => soundOfListedName(trade).startsWith(q))
}

/** How well a Bulgarian query matches a Latin name by sound: 0 when the name starts with it, 1 for a word that does, 2 inside a word; null when it does not. */
export function soundScore(query: string, name: string): 0 | 1 | 2 | null {
  if (foundByTradeName(query, name)) return 0
  if (!hasCyrillic(query)) return null
  const q = soundOfName(query)
  if (q.length < 2) return null
  const sound = soundOfListedName(name)
  if (sound.startsWith(q)) return 0
  if (sound.includes(` ${q}`)) return 1
  // Short pieces inside a word match half the list.
  return q.length >= 4 && sound.includes(q) ? 2 : null
}

/** A medicine of the chart's catalogues found by its Bulgarian name, whichever language names are shown in. */
export function catalogueNameMatches(query: string, name: string, shown: readonly string[] = []): boolean {
  const q = plain(query)
  if (!q) return false
  return [name, MEDICATION_NAMES_BG[name] ?? "", ...shown].some(text => plain(text).includes(q)) || soundScore(query, name) !== null
}

/** The Bulgarian name of a catalogue medicine, as a word to search by. */
export const catalogueNameBg = (name: string): string | undefined => MEDICATION_NAMES_BG[name]
