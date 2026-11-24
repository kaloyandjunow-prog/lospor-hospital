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
 * The other kind a complete number belongs to, when it is valid as that and not as the one the clinician chose. Never
 * switches anything: the field says so and offers the switch. A number valid as both (about one in ten) is taken as
 * what the clinician chose.
 */
export function looksLikeOtherKind(value: string | null | undefined, chosen: NationalIdKind): NationalIdKind | null {
  const digits = (value ?? "").replace(/\s+/g, "")
  if (!/^\d{10}$/.test(digits)) return null
  const validEgn = egnBirthDate(digits) !== null
  const validLnch = isValidLnchChecksum(digits)
  if (chosen === "EGN") return !validEgn && validLnch ? "LNCH" : null
  return !validLnch && validEgn ? "EGN" : null
}

/**
 * What the field holds after an edit. An ЛНЧ takes digits only. An ЕГН refuses digits that can no longer be a date of
 * birth, except a whole ten-digit number that is a valid ЛНЧ (pasted, say): it is kept, and the field tells the clinician
 * to switch, instead of cutting a foreigner's number down to its first digits.
 */
export function acceptNationalIdTyping(kind: NationalIdKind, previous: string, raw: string): { value: string; reason: EgnTypingReason | null } {
  if (kind === "LNCH") return { value: acceptLnchTyping(raw), reason: null }
  const digits = raw.replace(/\D/g, "")
  if (digits.length === 10 && looksLikeOtherKind(digits, "EGN") === "LNCH") return { value: digits, reason: null }
  return acceptEgnTyping(previous, raw)
}
