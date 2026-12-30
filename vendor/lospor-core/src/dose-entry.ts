import { UNRANGED_DOSE_MAX } from "./dose-range"
import { infusionEntrySurface, type InfusionEntryInput } from "./infusion-entry"

/**
 * Entering a drug dose by hand, one rule for the PWA and the web, whichever way
 * the number came: the in-app keypad, a keyboard or the row panel's search
 * (clinical owner, 2026-12-24).
 *
 * The range belongs to the slider. A number a clinician types is kept exactly as
 * typed, above the range too: extreme situations are not in the data, and a dose
 * that was given has to be recordable. What is outside the range says so beside
 * the number, and never holds the entry back.
 */

export { UNRANGED_DOSE_MAX } from "./dose-range"

export type DoseEntryNotice = {
  kind: "ABOVE" | "BELOW" | "CAUTION"
  text: string
}

/** The number typed, unchanged: not rounded to the step, not brought into the range. Null for an empty or unreadable box. */
export function typedDose(text: string): number | null {
  const normalized = text.trim().replace(",", ".")
  if (!normalized) return null
  const value = Number(normalized)
  return Number.isFinite(value) && value >= 0 ? value : null
}

/** The units offered when a drug comes with none: the clinician picks, nothing is assumed. */
export const DOSE_UNITS: readonly string[] = ["mg", "mcg", "g", "ml", "IU"]

/**
 * The most a dose or rate box takes, in its unit. Not a clinical limit - that is
 * the warning's work - but the end of what can be a number and not a slip of the
 * finger, so that no sum, chart or report has to carry it. International units run
 * far higher than any other (penicillin is given in tens of millions).
 */
export function maxTypedDose(unit: string | null | undefined): number {
  return /^(iu|u|units?)(\/|$)/i.test(unit?.trim() ?? "") ? 100_000_000 : 100_000
}

export type DoseEntryRefusal = { kind: "NOT_A_NUMBER" | "TOO_HIGH"; text: string }

/**
 * Why a box does not take this text, to be said beside it: a refused key that
 * says nothing leaves 1000000 standing as 100000 unnoticed. Null when it takes
 * it: digits and one decimal point or comma, up to the most a box holds.
 */
export function doseEntryRefusal(input: { text: string; unit?: string | null; locale: string }): DoseEntryRefusal | null {
  const bg = input.locale === "bg"
  if (!/^\d*(?:[.,]\d*)?$/.test(input.text)) return { kind: "NOT_A_NUMBER", text: bg ? "Само числа." : "Numbers only." }
  if (!/\d/.test(input.text)) return null
  const max = maxTypedDose(input.unit)
  if (Number(input.text.replace(",", ".")) <= max) return null
  const most = `${max}${input.unit ? ` ${input.unit}` : ""}`
  return {
    kind: "TOO_HIGH",
    text: bg
      ? `Най-много може да се въведе ${most}. Проверете дозата и мерната единица.`
      : `The most that can be entered is ${most}. Check the dose and the unit.`,
  }
}

/**
 * For a sheet opened from an entry that was refused before it: the number typed
 * did not come along, and why. The box is left empty with it, so that a suggested
 * dose is not taken for the one typed.
 */
export function notEnteredText(input: { typed: string; reason: string; locale: string }): string {
  const typed = input.typed.trim()
  const shown = typed.length > 20 ? `${typed.slice(0, 20)}…` : typed
  return input.locale === "bg" ? `${shown} не е въведено. ${input.reason}` : `${shown} was not entered. ${input.reason}`
}

/** The reason for notEnteredText when the sheet's box is in another unit than the entry: never converted, never dropped in silence. */
export function otherUnitReason(input: { unit: string; locale: string }): string {
  if (input.locale === "bg") return input.unit ? `Тук дозата се въвежда в ${input.unit}.` : "Изберете мерната единица."
  return input.unit ? `This sheet uses ${input.unit}.` : "Choose the unit."
}

/**
 * Where - and + go from a dose. They stay in the range, and from a number typed
 * outside it they move towards the range, never jump to its end: - on 100000
 * must not turn it into the maximum, and + must not lower it.
 */
export function stepDose(input: { value: number | null | undefined; direction: 1 | -1; step: number; min: number; max: number }): number {
  const from = input.value ?? input.min
  const next = Number((from + input.direction * input.step).toPrecision(12))
  return Math.min(Math.max(input.max, from), Math.max(Math.min(input.min, from), next))
}

const MASS_IN_MCG: Readonly<Record<string, number>> = { mcg: 1, "µg": 1, "μg": 1, ug: 1, mg: 1_000, g: 1_000_000 }
const unitKey = (unit: string) => unit.trim().toLowerCase()

/** `value` of `from` in `to`; null when the two cannot be compared (mg and mL). */
function inUnit(value: number, from: string, to: string): number | null {
  if (unitKey(from) === unitKey(to)) return value
  const source = MASS_IN_MCG[unitKey(from)]
  const target = MASS_IN_MCG[unitKey(to)]
  return source && target ? Number((value * source / target).toPrecision(12)) : null
}

/**
 * The warning for a dose outside the range; null inside it, for an empty box, and
 * where no range is known for this drug and patient (`max` missing or
 * UNRANGED_DOSE_MAX): a warning needs something to compare with. `rangeUnit` is
 * the range's own unit when the dose may be entered in another.
 */
export function doseEntryNotice(input: {
  dose: number | string | null | undefined
  unit: string
  min?: number | null
  max?: number | null
  /** The most usually given, inside the range: above it a warning of its own. */
  cautionAbove?: number | null
  rangeUnit?: string | null
  locale: string
}): DoseEntryNotice | null {
  const { max } = input
  // The web enters a local anaesthetic in "ml"; the ranges say "mL", and one sentence must not say both.
  const unit = input.unit === "ml" ? "mL" : input.unit
  const min = input.min ?? 0
  if (max == null || !(max > 0) || max >= UNRANGED_DOSE_MAX) return null
  const dose = typeof input.dose === "string" ? typedDose(input.dose) : input.dose
  if (dose == null || !Number.isFinite(dose) || dose <= 0) return null
  const rangeUnit = input.rangeUnit || unit
  const compared = inUnit(dose, unit, rangeUnit)
  if (compared == null) return null
  const kind = compared > max * (1 + 1e-9) ? "ABOVE" : compared < min * (1 - 1e-9) ? "BELOW" : null
  if (!kind) {
    const usual = input.cautionAbove
    if (usual == null || compared <= usual * (1 + 1e-9)) return null
    return {
      kind: "CAUTION",
      text: input.locale === "bg"
        ? `${dose} ${unit} е повече от обичайното за този път (до ${usual} ${rangeUnit}). Проверете дозата.`
        : `${dose} ${unit} is more than usual for this route (up to ${usual} ${rangeUnit}). Check the dose.`,
    }
  }
  const range = `${min}–${max} ${rangeUnit}`
  return {
    kind,
    text: input.locale === "bg"
      ? `${dose} ${unit} е ${kind === "ABOVE" ? "над" : "под"} обичайния обхват (${range}). Проверете дозата и мерната единица.`
      : `${dose} ${unit} is ${kind === "ABOVE" ? "above" : "below"} the usual range (${range}). Check the dose and the unit.`,
  }
}

/**
 * The same for an infusion's rate, which may be entered in another unit than the
 * range's own (mg/hr, or the pump's mL/hr): the range is converted as the slider's
 * is, and where it cannot be (no strength, no weight) nothing is claimed.
 */
export function infusionEntryNotice(input: InfusionEntryInput & {
  value: number | string | null | undefined
  entryUnit: string
  locale: string
}): DoseEntryNotice | null {
  if (input.max >= UNRANGED_DOSE_MAX) return null
  const surface = infusionEntrySurface(input)
  return doseEntryNotice({ dose: input.value, unit: input.entryUnit, min: surface.min, max: surface.max, locale: input.locale })
}
