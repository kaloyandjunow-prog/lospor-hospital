import { maxTypedDose } from "./dose-entry"
import { invalidIntraopVitalFields } from "./intraop-vitals"
import { administrationRouteLabel, normalizeAdministrationRoute, type AdministrationRouteCode } from "./clinical-rule-vocabulary"

/**
 * An amount typed after a name in a search ("propofol 160", "lido 2%"), one rule for the PWA's row search and the web's
 * drug menu: numbers only, nothing guessed, nothing over what a dose box takes, and only in the units and strengths the
 * library gives the medicine. What it makes is offered, never charted: the dose panel opens filled in.
 */

/** The words a route is typed with, in both alphabets (dots left out). "in" is not one: it is a word of names. */
const ROUTE_WORDS: ReadonlyArray<readonly [AdministrationRouteCode, readonly string[]]> = [
  ["PO", ["po", "per os", "peros", "oral", "orally", "по", "перо", "пер ос", "перос", "орално", "перорално"]],
  ["IV", ["iv", "intravenous", "ив", "в/в", "венозно", "интравенозно"]],
  ["IM", ["im", "intramuscular", "им", "м/м", "мускулно", "интрамускулно"]],
  ["SC", ["sc", "subcutaneous", "сц", "п/к", "подкожно"]],
  ["PR", ["pr", "rectal", "пр", "рект", "ректално"]],
  ["IN", ["intranasal", "nasal", "назално", "интраназално"]],
  ["SL", ["sl", "sublingual", "сублингвално"]],
  ["BUCCAL", ["buccal", "букално"]],
  ["INTRAOSSEOUS", ["io", "intraosseous", "ио", "интраосално"]],
  ["EPIDURAL", ["epidural", "епидурално"]],
  ["INTRATHECAL", ["intrathecal", "spinal", "интратекално", "спинално"]],
  ["PERINEURAL", ["perineural", "периневрално"]],
  ["INFILTRATION", ["infiltration", "инфилтрация", "инфилтрационно"]],
]
const routeText = (text: string) => text.toLowerCase().replace(/\./g, "")
const routeOf = (text: string) => ROUTE_WORDS.find(([, words]) => words.includes(routeText(text)))?.[0] ?? null
const routeBegun = (text: string) => ROUTE_WORDS.some(([, words]) => words.some(word => word.startsWith(routeText(text))))

/**
 * The route typed beside an amount, before it or after it ("мидаз 8мг по", "мидаз перо 8 мг"), taken out of the query.
 * The beginning of a route word after an amount is a route still being typed: left out, with no route read from it.
 */
function takeRoute(query: string): { rest: string; route: AdministrationRouteCode | null } {
  const words = query.trim().split(/\s+/)
  for (const length of [2, 1]) {
    const before = words.slice(0, -length).join(" ")
    const tail = words.slice(-length).join(" ")
    if (/\p{L}.*\d\s*(?:%|[a-zа-яµμ/]+)?$/iu.test(before)) {
      const route = routeOf(tail)
      if (route) return { rest: before, route }
      const unitFirst = /\d$/.test(before) && typedUnit(tail)
      if (!/\d/.test(tail) && !unitFirst && routeBegun(tail)) return { rest: before, route: null }
    }
    for (let at = 1; at + length < words.length; at += 1) {
      const route = /^\d/.test(words[at + length]) ? routeOf(words.slice(at, at + length).join(" ")) : null
      if (route) return { rest: [...words.slice(0, at), ...words.slice(at + length)].join(" "), route }
    }
  }
  return { rest: query.trim(), route: null }
}

/** The search split into its words and a trailing number, with the unit and the route typed beside it, if any. */
export function parseAmountQuery(query: string): { text: string; amount: number; unitHint: string | null; route?: AdministrationRouteCode } | null {
  const { rest, route } = takeRoute(query)
  const match = /^(.*?\S)\s*(\d+(?:[.,]\d+)?)\s*(%|[a-zа-яµμ][a-zа-яµμ/]*)?\s*$/iu.exec(rest)
  if (!match || !/\p{L}/u.test(match[1])) return null
  const amount = Number(match[2].replace(",", "."))
  return Number.isFinite(amount) && amount > 0
    ? { text: match[1].trim(), amount, unitHint: match[3]?.toLowerCase() ?? null, ...(route ? { route } : {}) } : null
}

/** Why a medicine offers nothing for the route typed: it is not given that way here. Null when it is. */
export function routeRefusal(source: ProposalSource, route: AdministrationRouteCode | undefined, locale: string): string | null {
  const routes = source.routes?.length ? source.routes : Object.keys(source.profiles ?? {})
  if (!route || routes.length === 0 || routes.some(item => codeOf(item) === route)) return null
  const label = administrationRouteLabel(route, locale === "bg" ? "bg" : "en")
  return locale === "bg" ? `За този медикамент няма път „${label}“.` : `This medicine is not listed by the route "${label}".`
}
const codeOf = (route: string) => normalizeAdministrationRoute(route) ?? route

/** The units a number is typed with, in both alphabets; the beginning of one is a unit still being typed. */
const TYPED_UNITS = ["mg", "mcg", "ug", "µg", "μg", "ng", "g", "ml", "l", "iu", "u", "units", "mmol", "meq", "bar", "j", "%", "мг", "мкг", "нг", "г", "мл", "л", "ме", "ед", "единици", "ммол", "бар", "дж"]
const typedUnit = (text: string) => { const head = text.toLowerCase().split("/")[0]; return TYPED_UNITS.some(unit => unit.startsWith(head)) }

/**
 * A name found, followed by something that is meant as a number and is not one ("fent -5", "fent 1e5", "fent 10o"): the
 * name, to show it with "numbers only" and no amount, and what was typed for the number. Never read as the digits in it. Null when nothing is wrong, and for
 * a name that has digits of its own (D5W). `finds` says whether a text finds anything in the caller's list.
 */
export function mistypedAmount(query: string, finds: (text: string) => boolean): { name: string; typed: string } | null {
  const parts = /^(\D*?\p{L}\D*?)\s*([-+.,]*\d.*)$/u.exec(takeRoute(query).rest)
  if (!parts || finds(query)) return null
  const [, name, number] = parts
  const parsed = parseAmountQuery(query)
  // A name with digits of its own, then a proper amount ("vit b12 5").
  if (parsed && parsed.text !== name && !/[-+.,]$/.test(parsed.text) && finds(parsed.text)) return null
  const proper = /^\d+(?:[.,]\d*)?(\s*)([^\d\s.,+-]*)$/u.exec(number)
  if (proper && (proper[1] || typedUnit(proper[2]))) return null
  return finds(name) ? { name, typed: number } : null
}

/** The number of a proper entry as it was typed ("1000000000", not 1e9). */
export function typedAmount(query: string): string {
  return /(\d+(?:[.,]\d+)?)\D*$/.exec(query.trim())?.[1] ?? ""
}

export type ProposalProfile = { unit: string; min: number; max: number; concentrationOptions?: readonly string[] }

/** One medicine's ways of being given, as the sheets offer them: each route with its rules, in the library's order. */
export type ProposalSource = {
  unit?: string
  routes?: readonly string[]
  profiles?: Readonly<Record<string, ProposalProfile>>
  base?: ProposalProfile
}

/** The unit in which this amount is more than a box takes, when that is why the medicine offers none; else null. */
export function overLimitUnit(source: ProposalSource, amount: number): string | null {
  const units = [...(source.routes ?? Object.keys(source.profiles ?? {})).map(route => source.profiles?.[route]?.unit), source.base?.unit, source.unit]
  const unit = units.find(value => !!value) ?? ""
  return amount > maxTypedDose(unit) ? unit : null
}

export type AmountProposal = {
  amount?: number
  unit: string
  route?: string
  concentration?: string
  /** The infusion box's unit when it is not the drug's own: the pump rate. */
  entryUnit?: string
  /** Outside the range the library sets for this route. */
  outOfRange: boolean
}

const PUMP = "mL/hr"
const norm = (unit: string) => unit.toLowerCase().replace(/\s+/g, "").replace(/^(µg|μg|ug)/, "mcg").replace(/hour$/, "hr").replace(/\/h$/, "/hr")
const percent = (value: string) => value.replace(/\s+/g, "").replace(",", ".")

/** Whether two units are the same one, however they are spelled ("mcg", "µg"; "mL/h", "ml/hr"). */
export const sameTypedUnit = (a?: string | null, b?: string | null): boolean => !!a && !!b && norm(a) === norm(b)

/**
 * The entries a number makes for one medicine: the amount in each unit it is given in (the first route of each unit), a
 * strength where the library lists that %, and for an infusion the pump rate in mL/hr too. Nothing is invented: a unit
 * or strength the library does not give this medicine is not offered. A unit typed after the number keeps only the
 * entries in that unit, and a route typed beside it only that route.
 */
export function amountProposals(kind: "drug" | "infusion", source: ProposalSource, amount: number, unitHint: string | null, wantedRoute?: AdministrationRouteCode): AmountProposal[] {
  // Grams of a medicine the library gives in milligrams ("цефазолин 2 г"): the same amount, in its own unit.
  if (unitHint === "g" || unitHint === "г") {
    const inGrams = proposalsAsTyped(kind, source, amount, "g", wantedRoute).filter(item => norm(item.unit) === "g")
    return inGrams.length ? inGrams : proposalsAsTyped(kind, source, Math.round(amount * 1e6) / 1000, "mg", wantedRoute).filter(item => norm(item.unit) === "mg")
  }
  return proposalsAsTyped(kind, source, amount, unitHint, wantedRoute)
}

function proposalsAsTyped(kind: "drug" | "infusion", source: ProposalSource, amount: number, unitHint: string | null, wantedRoute?: AdministrationRouteCode): AmountProposal[] {
  const all = source.routes?.length ? source.routes : Object.keys(source.profiles ?? {})
  const routes = wantedRoute && all.length > 0 ? all.filter(route => codeOf(route) === wantedRoute) : all
  if (all.length > 0 && routes.length === 0) return []
  const ways = (routes.length ? routes : [undefined]).map(route => {
    const profile = (route ? source.profiles?.[route] : undefined) ?? source.base
    return { route, profile, unit: profile?.unit ?? source.unit ?? "" }
  }).filter(way => way.unit)
  const out: AmountProposal[] = []
  const units = new Set<string>()
  const wantsPercent = unitHint === "%"
  for (const way of ways) {
    const range = way.profile
    const outOfRange = !!range && range.max > 0 && (amount < range.min || amount > range.max)
    if (!wantsPercent && !units.has(norm(way.unit)) && amount <= maxTypedDose(way.unit)) {
      units.add(norm(way.unit))
      out.push({ amount, unit: way.unit, route: way.route, outOfRange })
    }
    const strength = way.profile?.concentrationOptions?.find(option => percent(option) === `${amount}%`)
    if (strength && !out.some(item => item.concentration === strength)) {
      out.push({ unit: "%", route: way.route, concentration: strength, outOfRange: false })
    }
  }
  // The pump rate on the first route, unless that route is already charted in mL/hr (an epidural, say).
  if (kind === "infusion" && amount <= maxTypedDose(PUMP) && !wantsPercent && ways[0] && norm(ways[0].unit) !== norm(PUMP)) {
    out.push({ amount, unit: PUMP, route: ways[0]?.route, entryUnit: PUMP, outOfRange: false })
  }
  if (!unitHint || wantsPercent) return out
  const hint = norm(unitHint).replace(/^мл/, "ml").replace(/^мг/, "mg").replace(/^мкг/, "mcg")
  return out.filter(item => norm(item.unit).startsWith(hint))
}

/** The words a blood pressure may be typed after; any other word before "120/70" is not one. */
const PRESSURE_WORDS = /^(?:bp|nibp|rr|blood pressure|кн|ан|ра|рр|кръвно|кръвно налягане|налягане|артериално налягане)$/iu

/**
 * A blood pressure typed in a search ("120/70", "BP 120/70", "кръвно 120/70"). `refused` when it cannot be charted: a
 * value nobody has, or a diastolic that is not below the systolic. Null when it is not a blood pressure.
 */
export function parsePressureQuery(query: string): { systolic: number; diastolic: number; refused: boolean } | null {
  const match = /^(.*?)\s*(\d{2,3})\s*\/\s*(\d{2,3})$/u.exec(query.trim())
  if (!match || (match[1] && !PRESSURE_WORDS.test(match[1].replace(/\s+/g, " ")))) return null
  const systolic = Number(match[2])
  const diastolic = Number(match[3])
  return { systolic, diastolic, refused: diastolic >= systolic || invalidIntraopVitalFields({ systolic, diastolic }).length > 0 }
}
