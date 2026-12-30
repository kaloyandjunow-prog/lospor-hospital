import type {
  DoseCalc,
  DoseLimit,
  DoseProfile,
  LocalAnaestheticFormulation,
  MaxCalc,
  RouteMode,
  WeightBasis,
} from "./catalog/dose-profile"
import {
  canonicalConcentrationUnit,
  canonicalizeDoseProfile,
  normalizeAdministrationRoute,
  type ConcentrationUnit,
} from "./clinical-rule-vocabulary"
import { roundToPracticalDose } from "./dose-rounding"
import { canonicalTechnique } from "./intraop-domain"

export type DrugSelectionPatientContext = {
  totalBodyWeightKg?: number | null
  idealBodyWeightKg?: number | null
  idealBodyWeightMethod?: string | null
  bodySurfaceAreaM2?: number | null
}

export type DrugDoseCalculationAudit = {
  basis: "FLAT" | Exclude<WeightBasis, "none">
  calculationWeight?: number
  calculationMethod?: string
}

export type CanonicalConcentrationSelection = {
  label: string
  value: number
  unit: ConcentrationUnit
}

export type DrugSelectionSurface = {
  route: string
  routes: string[]
  mode: RouteMode["mode"]
  min: number
  max: number
  step: number
  quickValues: number[]
  unit: string
  dose: string
  concentrationOptions: string[]
  concentration: string
  concentrationUnit?: string
  formulationOptions: LocalAnaestheticFormulation[]
  formulation?: LocalAnaestheticFormulation
  /** A volume route whose limit is a dose; see volume-dose.ts. */
  doseLimit?: DoseLimit
  /** Above this a warning, inside the range (see RouteMode.cautionAbove). */
  cautionAbove?: number
  calculation?: DrugDoseCalculationAudit
  calculationUnavailableReason?:
    | "MISSING_TBW"
    | "MISSING_IBW"
    | "MISSING_BSA"
    | "NO_AUTOFILL"
}

function finitePositive(value: number | null | undefined): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0
}

/**
 * How far above the calculated dose a one-tap quick value may sit.
 *
 * Quick values are authored per drug, not per patient: a paediatric band
 * commonly spans a 4 kg neonate and an 80 kg adolescent, so its pills are sized
 * for the top of the band. Left alone, a neonate whose calculated propofol dose
 * is 10 mg is offered 400 mg on the same row, looking exactly as legitimate.
 *
 * The multiple is deliberately generous. It is not a dose limit — the slider,
 * its declared maximum and manual entry are all untouched, so any dose the
 * profile permits can still be given and recorded. It only decides which values
 * are worth a single tap, and a tap is where a mis-selection happens silently.
 *
 * Applied on the paediatric path only, via `clampQuickValuesToCalculatedDose`.
 * Adult ladders are authored for adults, and several carry a legitimate dose far
 * above the routine calculated one — sugammadex 16 mg/kg for immediate reversal
 * against a 2 mg/kg routine reversal, heparin for bypass against a ward dose.
 * Clamping those would remove the pill exactly when it is needed most.
 */
export const QUICK_DOSE_CEILING_MULTIPLE = 3

/**
 * Keeps the quick values a patient of this size could plausibly receive.
 *
 * Applies only when a dose was actually calculated: with no weight, no
 * calculation or a profile that declares none, the authored pills are all the
 * clinician has and are returned untouched. That is the same reason a LOCAL or
 * manual-entry band is unaffected — it has no calculation to measure against.
 *
 * When every pill sits above the ceiling — a small enough patient on an
 * adult-authored ladder — the calculated dose is offered as the single quick
 * value rather than leaving an empty row. That value is not invented here; it
 * is the same suggestion the surface already reports in `dose`.
 */
function clampQuickValues(input: {
  quickValues: number[]
  calculatedDose: string
  max: number
}): number[] {
  const calculated = Number(input.calculatedDose)
  if (!finitePositive(calculated)) return input.quickValues
  const ceiling = calculated * QUICK_DOSE_CEILING_MULTIPLE
  const kept = input.quickValues.filter(value => value <= ceiling)
  if (kept.length) return kept
  return calculated <= input.max ? [calculated] : []
}

function activeRoute(profile: DoseProfile, requestedRoute?: string | null): string {
  const requested = requestedRoute ? normalizeAdministrationRoute(requestedRoute) : null
  if (requested && profile.routes.includes(requested)) return requested
  return profile.defaultRoute || profile.routes[0] || "IV"
}

function roundCalculatedDose(value: number, increment: number | undefined, mode: DoseProfile["rounding"]): number {
  // Snaps to the declared increment, or to a drawable one when the declared
  // increment is missing or finer than a clinician could measure. Adult profiles
  // declare sensible increments already (propofol 10 mg) and are unaffected;
  // this rescues the paediatric profiles, whose roundTo came from the UI step.
  return roundToPracticalDose(value, increment, mode)
}

function calculatedDose(input: {
  calculation?: DoseCalc
  profileBasis: WeightBasis
  rounding: DoseProfile["rounding"]
  patient: DrugSelectionPatientContext
  allowWeightBasisFallback: boolean
}): Pick<DrugSelectionSurface, "dose" | "calculation" | "calculationUnavailableReason"> {
  const calculation = input.calculation
  if (!calculation) return { dose: "", calculationUnavailableReason: "NO_AUTOFILL" }
  const total = input.patient.totalBodyWeightKg
  const belowFlatWeight = calculation.flatFromKg != null && calculation.perKg != null
    && finitePositive(total) && total < calculation.flatFromKg
  if (calculation.flat != null && !belowFlatWeight) {
    const amount = calculation.cap == null
      ? calculation.flat
      : Math.min(calculation.flat, calculation.cap)
    return { dose: String(roundCalculatedDose(amount, calculation.roundTo, input.rounding)), calculation: { basis: "FLAT" } }
  }

  const basis = calculation.basis
    ?? (input.profileBasis === "none" ? "IBW" : input.profileBasis)
  // No initialiser: every branch below assigns it, so `= null` was dead and
  // TypeScript's definite-assignment analysis proves the same thing the lint
  // rule flagged.
  let scalar: number | null
  let unavailable: DrugSelectionSurface["calculationUnavailableReason"]
  if (basis === "TBW") {
    scalar = finitePositive(input.patient.totalBodyWeightKg)
      ? input.patient.totalBodyWeightKg
      : input.allowWeightBasisFallback && finitePositive(input.patient.idealBodyWeightKg)
        ? input.patient.idealBodyWeightKg
        : null
    unavailable = "MISSING_TBW"
  } else if (basis === "IBW") {
    scalar = finitePositive(input.patient.idealBodyWeightKg)
      ? input.patient.idealBodyWeightKg
      : input.allowWeightBasisFallback && finitePositive(input.patient.totalBodyWeightKg)
        ? input.patient.totalBodyWeightKg
        : null
    if (
      scalar != null
      && (calculation.capAtActualWeight ?? true)
      && finitePositive(input.patient.totalBodyWeightKg)
    ) {
      scalar = Math.min(scalar, input.patient.totalBodyWeightKg)
    }
    unavailable = "MISSING_IBW"
  } else {
    scalar = finitePositive(input.patient.bodySurfaceAreaM2) ? input.patient.bodySurfaceAreaM2 : null
    unavailable = "MISSING_BSA"
  }
  if (scalar == null) return { dose: "", calculationUnavailableReason: unavailable }

  const multiplier = basis === "BSA_M2" ? calculation.perM2 : calculation.perKg
  if (multiplier == null) return { dose: "", calculationUnavailableReason: "NO_AUTOFILL" }
  let amount = roundCalculatedDose(scalar * multiplier, calculation.roundTo, input.rounding)
  if (calculation.cap != null) amount = Math.min(amount, calculation.cap)
  return {
    dose: String(amount),
    calculation: {
      basis,
      calculationWeight: scalar,
      ...(basis === "IBW" && input.patient.idealBodyWeightMethod
        ? { calculationMethod: input.patient.idealBodyWeightMethod }
        : {}),
    },
  }
}

/**
 * The slider maximum for this patient. Weight-based where the route declares
 * `maxCalc`: rounded down to the step, never above the authored maximum, and
 * always at least one step above the minimum so the slider keeps a range. The
 * ideal weight is capped at the actual one, as the dose is, and the actual
 * weight serves when no ideal weight is known.
 */
function patientMaximum(input: {
  maxCalc?: MaxCalc
  min: number
  max: number
  step: number
  patient: DrugSelectionPatientContext
}): number {
  if (!input.maxCalc) return input.max
  const actual = finitePositive(input.patient.totalBodyWeightKg) ? input.patient.totalBodyWeightKg : null
  const ideal = finitePositive(input.patient.idealBodyWeightKg) ? input.patient.idealBodyWeightKg : null
  const weight = input.maxCalc.basis === "TBW" || ideal == null
    ? actual ?? ideal
    : Math.min(ideal, actual ?? ideal)
  if (weight == null) return input.max
  const steps = Math.floor(Number((weight * input.maxCalc.perKg / input.step).toPrecision(12)))
  const calculated = Number((steps * input.step).toPrecision(12))
  return Math.min(input.max, Math.max(calculated, input.min + input.step))
}

export function resolveDrugSelectionSurface(input: {
  profile: DoseProfile
  route?: string | null
  patient?: DrugSelectionPatientContext
  allowWeightBasisFallback?: boolean
  /** See QUICK_DOSE_CEILING_MULTIPLE. Paediatric callers opt in; adults do not. */
  clampQuickValuesToCalculatedDose?: boolean
}): DrugSelectionSurface {
  const profile = canonicalizeDoseProfile(input.profile)
  const route = activeRoute(profile, input.route)
  const routeProfile = profile.routeModes?.[route]
  const min = routeProfile?.min ?? profile.min ?? 0
  const step = routeProfile?.step ?? profile.step ?? profile.variableStep?.[0]?.step ?? 1
  const max = patientMaximum({
    maxCalc: routeProfile?.maxCalc,
    min,
    max: routeProfile?.max ?? profile.max ?? Math.max(min + 1, 100),
    step,
    patient: input.patient ?? {},
  })
  const concentrationOptions = routeProfile?.concentrationOptions
    ?? profile.concentrationOptions
    ?? []
  const preferredConcentration = routeProfile?.defaultConcentration
    ?? routeProfile?.suggestedConcentration
    ?? profile.defaultConcentration
    ?? profile.suggestedConcentration
  const concentration = preferredConcentration && concentrationOptions.includes(preferredConcentration)
    ? preferredConcentration
    : concentrationOptions[0] ?? ""
  const formulationOptions = routeProfile?.formulationOptions
    ?? profile.formulationOptions
    ?? []
  const preferredFormulation = routeProfile?.defaultFormulation ?? profile.defaultFormulation
  const formulation = preferredFormulation && formulationOptions.includes(preferredFormulation)
    ? preferredFormulation
    : formulationOptions[0]
  const calculation = calculatedDose({
    calculation: routeProfile?.doseCalc ?? profile.doseCalcByRoute?.[route] ?? profile.doseCalc,
    profileBasis: routeProfile?.weightBasis ?? profile.weightBasis,
    rounding: profile.rounding,
    patient: input.patient ?? {},
    allowWeightBasisFallback: input.allowWeightBasisFallback ?? false,
  })
  // A quick button above this patient's own maximum is not offered.
  const quickValues = (routeProfile?.quickValues ?? profile.quickValues)
    .filter(value => !routeProfile?.maxCalc || value <= max)
  return {
    route,
    routes: [...profile.routes],
    mode: routeProfile?.mode ?? profile.mode,
    min,
    max,
    step,
    quickValues: input.clampQuickValuesToCalculatedDose
      ? clampQuickValues({
          quickValues,
          calculatedDose: calculation.dose,
          max,
        })
      : quickValues,
    unit: routeProfile?.unit ?? profile.unit ?? "",
    ...calculation,
    concentrationOptions: [...concentrationOptions],
    concentration,
    concentrationUnit: routeProfile?.concentrationUnit ?? profile.concentrationUnit,
    formulationOptions: [...formulationOptions],
    formulation,
    ...(routeProfile?.doseLimit ? { doseLimit: { ...routeProfile.doseLimit } } : {}),
    ...(routeProfile?.cautionAbove == null ? {} : { cautionAbove: routeProfile.cautionAbove }),
  }
}

export function canonicalConcentrationSelection(
  label: string | null | undefined,
  explicitUnit?: string | null,
): CanonicalConcentrationSelection | null {
  const normalized = label?.trim()
  if (!normalized) return null
  const match = normalized.match(/^([0-9]+(?:\.[0-9]+)?)\s*(%|mcg\/mL|mg\/mL|IU\/mL|mmol\/mL|mEq\/mL)$/i)
  if (!match) return null
  const value = Number(match[1])
  const unit = canonicalConcentrationUnit(explicitUnit ?? match[2] ?? "")
  if (!Number.isFinite(value) || value <= 0 || !unit) return null
  return { label: normalized, value, unit: unit.kind }
}

/**
 * The baricity a case calls for (10.2.0): a unilateral spinal is given hyperbaric, so its intrathecal dose
 * opens on HYPERBARIC. Only a pre-set; the clinician can still pick another. Nothing for any other case.
 */
export function caseFormulationPreference(
  route: string | null | undefined,
  techniques: readonly string[] | null | undefined,
): LocalAnaestheticFormulation | undefined {
  if (!route || normalizeAdministrationRoute(route) !== "INTRATHECAL") return undefined
  return (techniques ?? []).some(technique => canonicalTechnique(technique) === "SPINAL_UNILATERAL") ? "HYPERBARIC" : undefined
}

/** The surface with the case's baricity chosen, when the drug offers it. */
export function withCaseFormulation<T extends { route?: string | null; formulationOptions?: readonly LocalAnaestheticFormulation[]; formulation?: LocalAnaestheticFormulation }>(
  surface: T,
  techniques: readonly string[] | null | undefined,
): T {
  const preferred = caseFormulationPreference(surface.route, techniques)
  return preferred && surface.formulationOptions?.includes(preferred) && surface.formulation !== preferred
    ? { ...surface, formulation: preferred }
    : surface
}
