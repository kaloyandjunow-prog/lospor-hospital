import { egnBirthDate } from "@lospor/core/ehr-age"
import { acceptEgnTyping, type EgnTypingReason } from "@/lib/egn-typing"

/**
 * ЛНЧ, the personal number of a foreigner (2026-11-24): ten digits, no date of birth in it, and a check digit that is the
 * weighted sum of the first nine, modulo 10 (weights 21, 19, 17, 13, 11, 9, 7, 3, 1). It tells nothing about age or sex.
 */
const LNCH_WEIGHTS = [21, 19, 17, 13, 11, 9, 7, 3, 1]

export function isValidLnchChecksum(value: string): boolean {
  const digits = value.replace(/\s+/g, "")
  if (!/^\d{10}$/.test(digits)) return false
  const sum = LNCH_WEIGHTS.reduce((total, weight, index) => total + weight * Number(digits[index]), 0)
  return sum % 10 === Number(digits[9])
}

export type LnchFieldIssue = "invalid" | "incomplete"

/** What is wrong with an ЛНЧ while it is typed; an unfinished number is only called unfinished once the field is left. */
export function lnchFieldIssue(value: string | null | undefined, left: boolean): LnchFieldIssue | null {
  const digits = (value ?? "").replace(/\s+/g, "")
  if (!digits) return null
  if (!/^\d+$/.test(digits) || digits.length > 10) return "invalid"
  if (digits.length < 10) return left ? "incomplete" : null
  return isValidLnchChecksum(digits) ? null : "invalid"
}

/** Digits only, at most ten: an ЛНЧ has no date, so nothing else can be refused while it is typed. */
export function acceptLnchTyping(raw: string): string {
  return raw.replace(/\D/g, "").slice(0, 10)
}

/** Which national number the clinician is entering. ЕГН unless they choose ЛНЧ: the digits alone never decide it. */
export type NationalIdKind = "EGN" | "LNCH"

// ── Telling the two apart ─────────────────────────────────────────────────────────────────────────────────────────

/**
 * The other kind a complete number could be, when it is valid as that kind (whether or not it is valid as the one chosen).
 * Never switches anything: the field says so and offers the switch. A number valid as both (about one in ten) gets the
 * hint too, because nothing in the digits can tell an ЕГН from an ЛНЧ then; it stays what the clinician chose.
 */
export function looksLikeOtherKind(value: string | null | undefined, chosen: NationalIdKind): NationalIdKind | null {
  const digits = (value ?? "").replace(/\s+/g, "")
  if (!/^\d{10}$/.test(digits)) return null
  const validEgn = egnBirthDate(digits) !== null
  const validLnch = isValidLnchChecksum(digits)
  return chosen === "EGN" ? (validLnch ? "LNCH" : null) : (validEgn ? "EGN" : null)
}

/**
 * What the field holds after an edit, and a warning when an ЕГН could not be this (2026-11-25). Nothing is refused: the
 * kind is not chosen up front, so a number that cannot be an ЕГН (a month of 13) may well be an ЛНЧ, and the field only
 * knows at ten digits. Digits only, at most ten; an ЛНЧ takes the same. The warning says what is wrong with the date while
 * an ЕГН is being typed and is dropped as soon as the whole number is seen to be a valid ЛНЧ.
 */
export function acceptNationalIdTyping(kind: NationalIdKind, previous: string, raw: string): { value: string; reason: EgnTypingReason | null } {
  const value = acceptLnchTyping(raw)
  if (kind === "LNCH") return { value, reason: null }
  return { value, reason: acceptEgnTyping(previous, raw).reason }
}
