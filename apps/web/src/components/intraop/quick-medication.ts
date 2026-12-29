import { catalogueNameBg, catalogueNameMatches, soundScore } from "@lospor/core/bulgarian-search"
import { doseEntryRefusal, notEnteredText, otherUnitReason } from "@lospor/core/dose-entry"
import { eventSearchScore } from "@lospor/core/event-synonyms"
import {
  amountProposals, mistypedAmount, overLimitUnit, parseAmountQuery, routeRefusal, sameTypedUnit, typedAmount,
  type AmountProposal, type ProposalProfile, type ProposalSource,
} from "@lospor/core/quick-amount"
import { bolusOnRoute, infusionOnRoute, type FlyoutRouteContext } from "./flyout-routes"
import type { TtFP } from "./timetable-types"

/**
 * An amount typed after the medicine's name in the drug and infusion menus ("propofol 160"), by the PWA's rules (Core's
 * quick-amount). It opens the dose panel filled in; recording it is still the panel's own Administer.
 */
export type QuickMedicationEntry = Omit<AmountProposal, "outOfRange"> & { notEntered?: string }
export type QuickMedicationItem = { name: string; unit?: string; manualEntryOnly?: boolean }
export type QuickMedicationRow<T extends QuickMedicationItem> = { item: T; proposal?: AmountProposal; refusal?: string; notEntered?: string }

const moved = (fp: TtFP, route: string, context: FlyoutRouteContext) =>
  route === fp.route ? fp : fp.mode === "infusion" ? infusionOnRoute(fp, route, context) : bolusOnRoute(fp, route, context)

/** The ways this medicine is given to this patient, as the panel itself would open on each route. */
export function quickMedicationSource(fp: TtFP, context: FlyoutRouteContext): ProposalSource {
  const { surfaces, isPediatric } = context
  const profileOn = (route: string): ProposalProfile => {
    const on = moved(fp, route, context)
    if (fp.mode === "infusion") {
      return { unit: on.rateUnit, min: on.rateMin, max: on.rateMax,
        concentrationOptions: isPediatric ? on.concentrationOptions : surfaces.infusionRouteSurface(fp.name, route)?.concentrationOptions }
    }
    const range = fp.searchOnlyManualEntry ? null : surfaces.doseRangeFor(fp.name, route)
    const surface = fp.searchOnlyManualEntry ? undefined
      : (isPediatric ? surfaces.pediatricSurfaceFor(fp.name, route) : surfaces.adultBolusSurface(fp.name, route)) ?? surfaces.bolusRouteSurface(fp.name, route)
    // No range known: nothing to be outside of.
    return { unit: on.unit, min: range?.min ?? 0, max: range?.max ?? 0, concentrationOptions: surface?.concentrationOptions }
  }
  const routes = fp.routes ?? []
  return { unit: fp.mode === "infusion" ? fp.rateUnit : fp.unit, routes, profiles: Object.fromEntries(routes.map(route => [route, profileOn(route)])) }
}

/** The dose panel with what was typed in the search: on its route, in its unit, or empty with the reason. */
export function withQuickEntry(fp: TtFP, entry: QuickMedicationEntry, context: FlyoutRouteContext, locale: string): TtFP {
  let next = entry.route ? moved(fp, entry.route, context) : fp
  if (entry.concentration) next = { ...next, concentration: entry.concentration, customConc: "" }
  // Not the suggested dose in place of the one refused: it would be taken for it.
  const empty = (reason?: string): TtFP => ({ ...next, dose: "", doseHint: "", rate: 0, notEntered: reason })
  if (entry.notEntered) return empty(entry.notEntered)
  if (entry.amount == null) return next
  if (fp.mode === "infusion" && entry.entryUnit) {
    return { ...next, rate: entry.amount, entryUnit: entry.entryUnit, doseUnit: next.doseUnit ?? next.rateUnit }
  }
  const unit = fp.mode === "infusion" ? next.rateUnit : next.unit
  if (!sameTypedUnit(unit, entry.unit)) {
    return empty(notEnteredText({ typed: `${entry.amount} ${entry.unit}`, reason: otherUnitReason({ unit, locale }), locale }))
  }
  return fp.mode === "infusion" ? { ...next, rate: entry.amount } : { ...next, dose: String(entry.amount) }
}

/** How well a name matches, best first; null when it does not. */
function matchScore(query: string, name: string, shown: string): number | null {
  const bg = catalogueNameBg(name)
  const sound = soundScore(query, name)
  const scores = [eventSearchScore(query, name, bg ? [shown, bg] : [shown]), sound == null ? null : sound + 1].filter((score): score is number => score != null)
  if (scores.length > 0) return Math.min(...scores)
  return catalogueNameMatches(query, name, [shown]) ? 9 : null
}

/**
 * The menu's results for what is typed. `enter` is the row the Enter key takes: only when one medicine matches better
 * than every other ("фент" is fentanyl, though sufentanil holds it too); with two alike nothing is chosen for the clinician.
 */
export function quickMedicationRows<T extends QuickMedicationItem>({ query, items, kind, locale, display, sourceOf }: {
  query: string
  items: readonly T[]
  kind: "drug" | "infusion"
  locale: string
  display: (name: string) => string
  /** Null where a rule hides the medicine for this patient: no amount is offered. */
  sourceOf: (item: T) => ProposalSource | null
}): { rows: QuickMedicationRow<T>[]; numbersOnly: string | null; enter: number | null } {
  const found = (text: string) => items
    .map(item => ({ item, score: matchScore(text, item.name, display(item.name)) }))
    .filter((hit): hit is { item: T; score: number } => hit.score != null)
    .sort((a, b) => a.score - b.score || Number(!!a.item.manualEntryOnly) - Number(!!b.item.manualEntryOnly))
  const slip = mistypedAmount(query, text => found(text).length > 0)
  const parsed = slip ? null : parseAmountQuery(query)
  const whole = slip ? [] : found(query)
  // A name with digits of its own ("D5W") is not a name and an amount.
  const amount = whole.length > 0 ? null : parsed
  const hits = slip ? found(slip.name) : amount ? found(amount.text) : whole
  const only = doseEntryRefusal({ text: "-", locale })?.text ?? null
  const rows: QuickMedicationRow<T>[] = []
  for (const { item } of hits) {
    if (slip) { rows.push({ item, notEntered: notEnteredText({ typed: slip.typed, reason: only ?? "", locale }) }); continue }
    // More amounts than anyone reads: the rest are listed by name.
    const source = amount && rows.length < 24 ? sourceOf(item) : null
    if (!amount || !source) { rows.push({ item }); continue }
    const proposals = amountProposals(kind, source, amount.amount, amount.unitHint, amount.route)
    if (proposals.length > 0) {
      const usual = proposals.filter(proposal => !proposal.outOfRange)
      rows.push(...[...usual, ...proposals.filter(proposal => proposal.outOfRange)].map(proposal => ({ item, proposal })))
      continue
    }
    const unit = overLimitUnit(source, amount.amount)
    const refusal = routeRefusal(source, amount.route, locale) ?? (unit == null ? undefined : doseEntryRefusal({ text: typedAmount(query), unit, locale })?.text)
    rows.push({ item, refusal, ...(refusal ? { notEntered: notEnteredText({ typed: typedAmount(query), reason: refusal, locale }) } : {}) })
  }
  const best = new Set(hits.filter(hit => hit.score === hits[0].score).map(hit => hit.item.name))
  return { rows, numbersOnly: slip ? only : null, enter: best.size === 1 && rows.length > 0 ? 0 : null }
}
