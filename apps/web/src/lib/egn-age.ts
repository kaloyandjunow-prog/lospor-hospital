import { ageFromEgn, egnBirthDate, isValidEgnChecksum, type ResolvedAge } from "@lospor/core/ehr-age"
import type { ClinicalMode } from "@lospor/core/pediatric"
import { localCalendarToday } from "@/lib/egn-typing"

/**
 * The age a valid ЕГН gives, as the form's fields (2026-11-24). The ЕГН holds the date of birth, so the age needs no
 * hospital information system: Core's `ageFromEgn` is calendar arithmetic, the one the EHR review uses.
 *
 * What it will not do is change the case's clinical mode. An adult case never gets a child's age written into it, nor
 * the other way round: the mode decides the dosing and the vitals, and it is the clinician's switch (the same rule the
 * EHR review has). The plan says so instead (`other-mode`) and the form shows it.
 */
export type EgnAgePlan =
  | { kind: "set"; age: ResolvedAge; patch: Record<string, unknown> }
  | { kind: "other-mode"; age: ResolvedAge; mode: ClinicalMode }

const DAY_MS = 86_400_000

/**
 * Core's age, with one correction that matters for babies. Core counts whole calendar months, so a child of 28 to 30
 * days is "0 months" (and 31 days into a short month, too). The form then reads 0 months as 0 days, which puts a four-week
 * old into the newborn group (under 28 days) with the newborn's vital-sign reference and age-based formulas. A child
 * whose months have not reached one is kept in days, which the form takes up to 6573: the days are exact and the group
 * is right. From one month the months are used as Core gives them (they never round up, so a group is never overshot).
 */
function preciseAge(egn: string, asOf: Date): ResolvedAge | null {
  const age = ageFromEgn(egn, asOf)
  if (!age || age.unit !== "MONTHS" || age.value >= 1) return age
  const born = egnBirthDate(egn)
  if (!born) return age
  const today = Date.UTC(asOf.getUTCFullYear(), asOf.getUTCMonth(), asOf.getUTCDate())
  return { value: Math.floor((today - born.getTime()) / DAY_MS), unit: "DAYS" }
}

const isAdultAge = (age: ResolvedAge) => age.unit === "YEARS" && age.value >= 18

/**
 * The plan for a valid ЕГН in a case of this mode, or null when the ЕГН gives no age (not valid, or not a real date).
 *
 * `asOf` is the clinician's calendar date, not the UTC one: Core counts days by UTC date, and between midnight and 2-3 in
 * the morning in Bulgaria the UTC date is still yesterday, which made a newborn a day younger and an eighteenth birthday
 * a day late, in the hours of the night shift.
 */
export function egnAgePlan(egn: string | null | undefined, mode: ClinicalMode, asOf: Date = localCalendarToday()): EgnAgePlan | null {
  if (!egn) return null
  const age = preciseAge(egn, asOf)
  if (!age) return null
  // The form takes ages up to 149 (ageYears); an ЕГН older than that is a typo, not a patient.
  if (age.unit === "YEARS" && age.value > 149) return null
  if (mode === "ADULT") {
    return isAdultAge(age)
      ? { kind: "set", age, patch: { ageYears: age.value } }
      : { kind: "other-mode", age, mode: "PEDIATRIC" }
  }
  return isAdultAge(age)
    ? { kind: "other-mode", age, mode: "ADULT" }
    : { kind: "set", age, patch: { ageValue: age.value, ageUnit: age.unit, ageYears: age.unit === "YEARS" ? age.value : undefined } }
}

/** Whether the form already holds this plan's age (so there is nothing to write and nothing to ask). */
export function formHoldsEgnAge(
  plan: Extract<EgnAgePlan, { kind: "set" }>,
  current: { ageYears?: number | null; ageValue?: number | null; ageUnit?: string | null },
): boolean {
  return "ageUnit" in plan.patch
    ? current.ageValue === plan.age.value && current.ageUnit === plan.age.unit
    : current.ageYears === plan.age.value
}

/** Whether the form has no age at all yet (neither mode's field). */
export function formHasNoAge(current: { ageYears?: number | null; ageValue?: number | null }): boolean {
  return current.ageYears == null && current.ageValue == null
}

// ── Sex ────────────────────────────────────────────────────────────────────────────────────────────────────────────
export type EgnSex = "MALE" | "FEMALE"

/** The sex the ЕГН records: its ninth digit is even for a man and odd for a woman. Null unless it is a valid ЕГН. */
export function egnSex(egn: string | null | undefined): EgnSex | null {
  if (!egn || !isValidEgnChecksum(egn)) return null
  return Number(egn[8]) % 2 === 0 ? "MALE" : "FEMALE"
}
