/**
 * Quick login on a hospital's registered tablets (2026-12-11): a person who signed in there with their password
 * picks their name and types a short PIN. Off unless the hospital switches it on in Status; the cloud has no
 * Status, so it never offers it. Shared by the API (which decides), the PWA (which asks) and Status (which sets).
 */

export const QUICK_LOGIN_PIN_LENGTHS = [4, 6] as const
export type QuickLoginPinLength = typeof QUICK_LOGIN_PIN_LENGTHS[number]

export const QUICK_LOGIN_IDLE_MINUTES = [15, 30, 60] as const
export type QuickLoginIdleMinutes = typeof QUICK_LOGIN_IDLE_MINUTES[number]

export type QuickLoginPolicy = {
  enabled: boolean
  pinLength: QuickLoginPinLength
  /** Wrong PINs in a row before the person must use the full password. */
  maxAttempts: number
  /** The full password is asked again after this many days. */
  passwordEveryDays: number
  /** Names shown on a tablet: people who signed in on it within this many days. */
  recentDays: number
  /** Signed out after this many minutes without use, on registered tablets only; null = never. */
  idleLogoutMinutes: QuickLoginIdleMinutes | null
}

export const QUICK_LOGIN_LIMITS = {
  maxAttempts: { min: 3, max: 10 },
  passwordEveryDays: { min: 1, max: 90 },
  recentDays: { min: 1, max: 60 },
} as const

export const DEFAULT_QUICK_LOGIN_POLICY: QuickLoginPolicy = {
  enabled: false,
  pinLength: 4,
  maxAttempts: 5,
  passwordEveryDays: 30,
  recentDays: 14,
  idleLogoutMinutes: null,
}

/** How many names a tablet shows at most, newest first. */
export const QUICK_LOGIN_MAX_PEOPLE = 12

/** The header a registered tablet sends its own secret in. */
export const QUICK_LOGIN_DEVICE_HEADER = "x-lospor-tablet"

/** One-time pairing code: 8 characters a person can read off Status and type on a tablet. */
export const QUICK_LOGIN_PAIRING_CODE_LENGTH = 8
export const QUICK_LOGIN_PAIRING_CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"
export const QUICK_LOGIN_PAIRING_TTL_MINUTES = 30

function wholeIn(value: unknown, min: number, max: number, fallback: number): number {
  return typeof value === "number" && Number.isInteger(value) && value >= min && value <= max ? value : fallback
}

/** A stored or received policy, with anything out of range replaced by the default. */
export function normalizeQuickLoginPolicy(value: unknown): QuickLoginPolicy {
  const input = value !== null && typeof value === "object" ? value as Record<string, unknown> : {}
  const d = DEFAULT_QUICK_LOGIN_POLICY
  const L = QUICK_LOGIN_LIMITS
  return {
    enabled: input.enabled === true,
    pinLength: (QUICK_LOGIN_PIN_LENGTHS as readonly unknown[]).includes(input.pinLength) ? input.pinLength as QuickLoginPinLength : d.pinLength,
    maxAttempts: wholeIn(input.maxAttempts, L.maxAttempts.min, L.maxAttempts.max, d.maxAttempts),
    passwordEveryDays: wholeIn(input.passwordEveryDays, L.passwordEveryDays.min, L.passwordEveryDays.max, d.passwordEveryDays),
    recentDays: wholeIn(input.recentDays, L.recentDays.min, L.recentDays.max, d.recentDays),
    idleLogoutMinutes: (QUICK_LOGIN_IDLE_MINUTES as readonly unknown[]).includes(input.idleLogoutMinutes)
      ? input.idleLogoutMinutes as QuickLoginIdleMinutes : null,
  }
}

export type QuickLoginPinProblem = "LENGTH" | "DIGITS" | "SAME_DIGIT" | "SEQUENCE"

/**
 * Why a new PIN is refused, or null when it is acceptable. Digits only, exactly the hospital's length, and not one
 * of the PINs anyone guesses first: one digit repeated, or a straight run up or down (1234, 9876, 012345).
 */
export function quickLoginPinProblem(pin: string, length: QuickLoginPinLength): QuickLoginPinProblem | null {
  if (!/^\d*$/.test(pin)) return "DIGITS"
  if (pin.length !== length) return "LENGTH"
  if (/^(\d)\1+$/.test(pin)) return "SAME_DIGIT"
  const digits = [...pin].map(Number)
  const step = digits[1] - digits[0]
  if ((step === 1 || step === -1) && digits.every((digit, i) => i === 0 || digit - digits[i - 1] === step)) return "SEQUENCE"
  return null
}

const PIN_PROBLEM_TEXT: Record<QuickLoginPinProblem, { bg: string; en: string }> = {
  LENGTH: { bg: "ПИН кодът трябва да е от {n} цифри.", en: "The PIN must have {n} digits." },
  DIGITS: { bg: "ПИН кодът може да съдържа само цифри.", en: "The PIN may contain digits only." },
  SAME_DIGIT: { bg: "ПИН кодът не може да е една и съща цифра.", en: "The PIN cannot be one digit repeated." },
  SEQUENCE: { bg: "ПИН кодът не може да е поредица (1234, 4321).", en: "The PIN cannot be a run of digits (1234, 4321)." },
}

export function quickLoginPinProblemText(problem: QuickLoginPinProblem, length: QuickLoginPinLength, language: "bg" | "en"): string {
  return PIN_PROBLEM_TEXT[problem][language].replace("{n}", String(length))
}

/** Administrators keep the password and the second factor; everyone else with clinical work may use a PIN. */
export function quickLoginAllowedForRole(role: string | null | undefined): boolean {
  return !!role && role !== "ADMIN"
}

/** Whether the last full-password sign-in is too old for a PIN to stand in for it. */
export function quickLoginPasswordDue(passwordVerifiedAt: Date | string | null | undefined, policy: QuickLoginPolicy, now: Date = new Date()): boolean {
  if (!passwordVerifiedAt) return true
  const at = new Date(passwordVerifiedAt).getTime()
  if (!Number.isFinite(at)) return true
  return now.getTime() - at >= policy.passwordEveryDays * 24 * 60 * 60 * 1000
}

/** Whether a pairing code as typed (any case, spaces or dashes) has the right shape; returns it cleaned, or null. */
export function normalizeQuickLoginPairingCode(input: string): string | null {
  const code = input.toUpperCase().replace(/[\s-]/g, "")
  if (code.length !== QUICK_LOGIN_PAIRING_CODE_LENGTH) return null
  return [...code].every(ch => QUICK_LOGIN_PAIRING_CODE_ALPHABET.includes(ch)) ? code : null
}

/** A pairing code shown in two halves, easier to read aloud: "K7MQ-3XPA". */
export function formatQuickLoginPairingCode(code: string): string {
  return code.length === QUICK_LOGIN_PAIRING_CODE_LENGTH ? `${code.slice(0, 4)}-${code.slice(4)}` : code
}

/** The answer a registered tablet gets before anyone signs in. */
export type QuickLoginTabletView = {
  /** The hospital has quick login switched on (so an unregistered tablet may offer to register). */
  enabled: boolean
  /** This tablet is registered and quick login works on it. */
  available: boolean
  tabletName: string | null
  pinLength: QuickLoginPinLength
  idleLogoutMinutes: QuickLoginIdleMinutes | null
  people: { id: string; name: string }[]
}

export type QuickLoginFailure =
  | "UNAVAILABLE"        // switched off, or this tablet is not (or no longer) registered
  | "WRONG_PIN"          // with attemptsLeft
  | "LOCKED"             // too many wrong PINs: the full password unlocks it
  | "PASSWORD_DUE"       // the full password is due again
  | "NO_PIN"             // this person has no PIN
  | "NOT_ALLOWED"        // an administrator, or the account cannot sign in

export const QUICK_LOGIN_FAILURE_TEXT: Record<QuickLoginFailure, { bg: string; en: string }> = {
  UNAVAILABLE: { bg: "Бързият вход не е наличен на този таблет.", en: "Quick login is not available on this tablet." },
  WRONG_PIN: { bg: "Грешен ПИН код.", en: "Wrong PIN." },
  LOCKED: { bg: "Твърде много грешни опити. Влезте с паролата си.", en: "Too many wrong attempts. Sign in with your password." },
  PASSWORD_DUE: { bg: "Време е да влезете отново с паролата си.", en: "Please sign in with your password again." },
  NO_PIN: { bg: "Нямате ПИН код. Влезте с паролата си и го задайте в Настройки.", en: "You have no PIN. Sign in with your password and set one in Settings." },
  NOT_ALLOWED: { bg: "Този профил не може да използва бърз вход.", en: "This account cannot use quick login." },
}
