import { egnBirthDate } from "@lospor/core/ehr-age"

/**
 * What a ЕГН may look like while it is being typed (2026-11-24): a digit that can no longer lead to a real date of birth
 * is not accepted, so a month of 13 or 53, a 31st of April or a 29th of February in a year that has none never gets
 * into the field. Only the date part (the first six digits) is checked here; the serial and the check digit are
 * judged when the number is complete (`egnFieldIssue`).
 *
 * The century rule is Core's (`egnBirthDate`): month 01-12 is the 1900s, 21-32 the 1800s, 41-52 the 2000s. Core's
 * function needs a valid check digit, which a prefix cannot have, so the date is read here by the same rule, and the
 * test compares the two over every date.
 */
export type EgnTypingReason = "digits" | "month" | "day" | "date" | "future" | "old"

/** The oldest age the form takes (ageYears max 149). */
const MAX_AGE_YEARS = 149

const CENTURIES = [
  { min: 41, max: 52, century: 2000, shift: 40 },
  { min: 21, max: 32, century: 1800, shift: 20 },
  { min: 1, max: 12, century: 1900, shift: 0 },
] as const

/** The date the first six digits say, or null when it is not a real date (a month or day that does not exist). */
export function egnDateOfSix(six: string): Date | null {
  if (!/^\d{6}$/.test(six)) return null
  const yy = Number(six.slice(0, 2))
  const rawMonth = Number(six.slice(2, 4))
  const day = Number(six.slice(4, 6))
  const era = CENTURIES.find(e => rawMonth >= e.min && rawMonth <= e.max)
  if (!era) return null
  const year = era.century + yy
  const month = rawMonth - era.shift
  const date = new Date(Date.UTC(year, month - 1, day))
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day ? date : null
}

/** Today as the clinician's calendar date, held as that date at UTC midnight (what Core's age arithmetic reads). */
export function localCalendarToday(now: Date = new Date()): Date {
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()))
}

function inRange(date: Date, today: Date): "future" | "old" | null {
  if (date.getTime() > today.getTime()) return "future"
  const oldest = new Date(Date.UTC(today.getUTCFullYear() - MAX_AGE_YEARS - 1, today.getUTCMonth(), today.getUTCDate()))
  return date.getTime() <= oldest.getTime() ? "old" : null
}

/** Why no completion of this prefix can be a real, possible date of birth; null when one can. */
export function egnPrefixProblem(digits: string, today: Date = localCalendarToday()): EgnTypingReason | null {
  if (!/^\d*$/.test(digits) || digits.length > 10) return "digits"
  if (digits.length < 3) return null
  const known = digits.slice(0, 6)
  const missing = 6 - known.length
  let sawDate = false
  let sawRange: "future" | "old" | null = null
  for (let fill = 0; fill < 10 ** missing; fill++) {
    const date = egnDateOfSix(known + (missing ? String(fill).padStart(missing, "0") : ""))
    if (!date) continue
    sawDate = true
    const problem = inRange(date, today)
    if (!problem) return null
    sawRange = problem
  }
  if (sawDate) return sawRange
  // No real date at all: say which part is wrong, by how far the digits got.
  if (digits.length <= 4) return "month"
  return digits.length === 5 ? "day" : "date"
}

/**
 * The value the field should hold after an edit, and why part of it was refused. An edit that adds digits at the end
 * (typing, or a paste) keeps the longest part that can still be a date of birth. Any other edit that would make the
 * number impossible is undone whole, so correcting a digit in the middle never throws away the rest of the number.
 */
export function acceptEgnTyping(previous: string, raw: string, today: Date = localCalendarToday()): { value: string; reason: EgnTypingReason | null } {
  const stripped = raw.replace(/\D/g, "").slice(0, 10)
  const cleaned = stripped
  const reason: EgnTypingReason | null = /[^\d\s]/.test(raw) ? "digits" : null
  // The problem is the one at the first digit that cannot be: the digits after it only inherit it.
  let firstBad = 0
  for (let length = 3; length <= cleaned.length && !firstBad; length++) {
    if (egnPrefixProblem(cleaned.slice(0, length), today)) firstBad = length
  }
  if (!firstBad) return { value: cleaned, reason }
  const problem = egnPrefixProblem(cleaned.slice(0, firstBad), today)!
  const appended = cleaned.startsWith(previous.replace(/\D/g, ""))
  if (!appended) return { value: previous, reason: problem }
  return { value: cleaned.slice(0, firstBad - 1), reason: problem }
}

/** The ЕГН's date, for the cross-check in tests: Core's reading needs a valid check digit, so only complete numbers. */
export function egnDateAgrees(egn: string): boolean {
  const core = egnBirthDate(egn)
  const local = egnDateOfSix(egn.slice(0, 6))
  return core === null || (local !== null && core.getTime() === local.getTime())
}

/** The message each refusal says (phone: the STRINGS catalog). */
export const EGN_TYPING_MESSAGE_KEYS = { digits: "patientEgnTypeDigits", month: "patientEgnTypeMonth", day: "patientEgnTypeDay", date: "patientEgnTypeDate", future: "patientEgnTypeFuture", old: "patientEgnTypeOld" } as const satisfies Record<EgnTypingReason, string>
