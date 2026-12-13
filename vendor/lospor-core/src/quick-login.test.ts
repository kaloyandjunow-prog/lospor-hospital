import { describe, expect, it } from "vitest"
import {
  DEFAULT_QUICK_LOGIN_POLICY,
  formatQuickLoginPairingCode,
  normalizeQuickLoginPairingCode,
  normalizeQuickLoginPolicy,
  quickLoginAllowedForRole,
  quickLoginPasswordDue,
  quickLoginPinProblem,
  quickLoginPinProblemText,
} from "./quick-login"

describe("quick login policy", () => {
  it("is off with the agreed defaults when nothing is stored", () => {
    expect(normalizeQuickLoginPolicy(null)).toEqual(DEFAULT_QUICK_LOGIN_POLICY)
    expect(DEFAULT_QUICK_LOGIN_POLICY).toEqual({ enabled: false, pinLength: 4, maxAttempts: 5, passwordEveryDays: 30, recentDays: 14, idleLogoutMinutes: null })
  })
  it("keeps values in range and replaces the rest", () => {
    expect(normalizeQuickLoginPolicy({ enabled: true, pinLength: 6, maxAttempts: 3, passwordEveryDays: 90, recentDays: 1, idleLogoutMinutes: 30 }))
      .toEqual({ enabled: true, pinLength: 6, maxAttempts: 3, passwordEveryDays: 90, recentDays: 1, idleLogoutMinutes: 30 })
    expect(normalizeQuickLoginPolicy({ enabled: "yes", pinLength: 5, maxAttempts: 11, passwordEveryDays: 0, recentDays: 2.5, idleLogoutMinutes: 20 }))
      .toEqual(DEFAULT_QUICK_LOGIN_POLICY)
  })
})

describe("PIN rules", () => {
  it("accepts an ordinary PIN of the hospital's length", () => {
    expect(quickLoginPinProblem("2580", 4)).toBeNull()
    expect(quickLoginPinProblem("1357", 4)).toBeNull()
    expect(quickLoginPinProblem("193746", 6)).toBeNull()
  })
  it("refuses the wrong length, non-digits, one digit repeated and straight runs", () => {
    expect(quickLoginPinProblem("258", 4)).toBe("LENGTH")
    expect(quickLoginPinProblem("2580", 6)).toBe("LENGTH")
    expect(quickLoginPinProblem("25a0", 4)).toBe("DIGITS")
    expect(quickLoginPinProblem("0000", 4)).toBe("SAME_DIGIT")
    expect(quickLoginPinProblem("1234", 4)).toBe("SEQUENCE")
    expect(quickLoginPinProblem("9876", 4)).toBe("SEQUENCE")
    expect(quickLoginPinProblem("012345", 6)).toBe("SEQUENCE")
    expect(quickLoginPinProblem("1243", 4)).toBeNull()
  })
  it("explains a refusal in both languages", () => {
    expect(quickLoginPinProblemText("LENGTH", 6, "bg")).toBe("ПИН кодът трябва да е от 6 цифри.")
    expect(quickLoginPinProblemText("SEQUENCE", 4, "en")).toContain("run of digits")
  })
})

describe("who and when", () => {
  it("never lets an administrator use a PIN", () => {
    expect(quickLoginAllowedForRole("ADMIN")).toBe(false)
    expect(quickLoginAllowedForRole("MEMBER")).toBe(true)
    expect(quickLoginAllowedForRole("HEAD_OF_DEPT")).toBe(true)
    expect(quickLoginAllowedForRole(null)).toBe(false)
  })
  it("asks for the full password again after the set number of days", () => {
    const now = new Date("2026-12-31T12:00:00Z")
    const policy = DEFAULT_QUICK_LOGIN_POLICY
    expect(quickLoginPasswordDue(new Date("2026-12-02T12:00:01Z"), policy, now)).toBe(false)
    expect(quickLoginPasswordDue(new Date("2026-12-01T12:00:00Z"), policy, now)).toBe(true)
    expect(quickLoginPasswordDue(null, policy, now)).toBe(true)
    expect(quickLoginPasswordDue("not a date", policy, now)).toBe(true)
  })
})

describe("pairing code", () => {
  it("reads a code as typed and shows it in two halves", () => {
    expect(normalizeQuickLoginPairingCode("k7mq-3xpa")).toBe("K7MQ3XPA")
    expect(normalizeQuickLoginPairingCode(" K7MQ 3XPA ")).toBe("K7MQ3XPA")
    expect(normalizeQuickLoginPairingCode("K7MQ3XP")).toBeNull()
    expect(normalizeQuickLoginPairingCode("K7MQ3XP0")).toBeNull() // 0 is not in the alphabet (O/0 confusion)
    expect(formatQuickLoginPairingCode("K7MQ3XPA")).toBe("K7MQ-3XPA")
  })
})
