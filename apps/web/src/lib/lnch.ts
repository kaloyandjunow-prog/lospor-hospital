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
