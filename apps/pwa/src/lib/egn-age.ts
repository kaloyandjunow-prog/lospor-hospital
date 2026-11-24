import { ageFromEgn, type ResolvedAge } from "@lospor/core/ehr-age"
import type { ClinicalMode } from "@lospor/core/pediatric"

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

const isAdultAge = (age: ResolvedAge) => age.unit === "YEARS" && age.value >= 18

/** The plan for a valid ЕГН in a case of this mode, or null when the ЕГН gives no age (not valid, or not a real date). */
export function egnAgePlan(egn: string | null | undefined, mode: ClinicalMode, asOf: Date = new Date()): EgnAgePlan | null {
  if (!egn) return null
  const age = ageFromEgn(egn, asOf)
  if (!age) return null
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
