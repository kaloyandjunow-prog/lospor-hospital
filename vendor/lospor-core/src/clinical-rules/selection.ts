import { UNRANGED_DOSE_MAX } from "../dose-range"
import {
  normalizeAdministrationRoute,
} from "../clinical-rule-vocabulary"
import {
  type DrugSelectionSurface,
  resolveDrugSelectionSurface,
} from "../drug-selection"
import {
  resolveIdealBodyWeight,
} from "../ideal-body-weight"
import {
  type PediatricAgeInput,
  normalizePediatricAge,
} from "../pediatric"
import {
  calculateMostellerBsa,
} from "../pediatric-calculators"
import {
  pediatricWeightMatches,
} from "./internal"
import {
  type PediatricDrugProfileRule,
  type PediatricFluidProfileRule,
  type PediatricInfusionProfileRule,
} from "./pediatric-profiles"
import {
  type ClinicalRuleOrigin,
  type DrugProfileAvailability,
  type PediatricInfusionDisposition,
} from "./types"

export function applicablePediatricInfusionProfiles(input: {
  itemKey: string
  age: PediatricAgeInput | null
  weightKg?: number | null
  profiles: readonly PediatricInfusionProfileRule[]
}): PediatricInfusionProfileRule[] {
  if (!input.age) return []
  const age = normalizePediatricAge(input.age)
  if (!age) return []
  const key = input.itemKey.trim().toUpperCase()
  return input.profiles
    .filter(profile =>
      (profile.itemKey.trim().toUpperCase() === key
        || profile.labelEn.trim().toUpperCase() === key)
      && age.approximateDays >= profile.minimumAgeDays
      && age.approximateDays < profile.maximumAgeDaysExclusive
      && pediatricWeightMatches(profile, input.weightKg)
    )
    .sort((left, right) =>
      left.minimumAgeDays - right.minimumAgeDays
      || (left.minimumWeightKg ?? -Infinity) - (right.minimumWeightKg ?? -Infinity),
    )
}

export type PediatricInfusionSelectionResolution = DrugSelectionSurface & {
  disposition: PediatricInfusionDisposition
  suggestedRate?: number
  manualEntryOnly: boolean
  routineSuggestion: boolean
  advisory: string | null
  ruleKey: string
  ruleVersion: string
  sourceIds: string[]
  origin: ClinicalRuleOrigin
  presetId: string
}

export function resolvePediatricInfusionProfileSurface(input: {
  rule: PediatricInfusionProfileRule
  route?: string | null
}): PediatricInfusionSelectionResolution {
  const profile = input.rule.profile
  const requestedRoute = input.route ? normalizeAdministrationRoute(input.route) : null
  const route = requestedRoute && profile?.routes.includes(requestedRoute)
    ? requestedRoute
    : profile?.defaultRoute ?? profile?.routes[0] ?? requestedRoute ?? "IV"
  const disposition = input.rule.routeDispositions[route] ?? input.rule.disposition
  const manualEntryOnly = input.rule.routeManualEntryOnly[route]
    ?? input.rule.manualEntryOnly
  const surface = profile
    ? resolveDrugSelectionSurface({ profile, route })
    : {
        route,
        routes: Object.keys(input.rule.routeDispositions).length
          ? Object.keys(input.rule.routeDispositions)
          : [route],
        mode: "rate" as const,
        min: 0,
        max: UNRANGED_DOSE_MAX,
        step: 0.1,
        quickValues: [],
        unit: input.rule.manualUnit ?? "",
        dose: "",
        concentrationOptions: [],
        concentration: "",
        formulationOptions: [],
      }
  const routeProfile = profile?.routeModes?.[surface.route]
  const suggestedRate = disposition === "AUTO"
    ? routeProfile?.suggestedRate ?? profile?.suggestedRate
    : undefined
  return {
    ...surface,
    disposition,
    ...(suggestedRate == null ? {} : { suggestedRate }),
    manualEntryOnly,
    routineSuggestion: input.rule.routineSuggestion,
    advisory: input.rule.advisory,
    ruleKey: input.rule.ruleKey,
    ruleVersion: input.rule.ruleVersion,
    sourceIds: [...input.rule.sourceIds],
    origin: input.rule.origin,
    presetId: input.rule.presetId,
  }
}

export function applicablePediatricFluidProfiles(input: {
  itemKey: string
  age: PediatricAgeInput | null
  profiles: readonly PediatricFluidProfileRule[]
}): PediatricFluidProfileRule[] {
  if (!input.age) return []
  const age = normalizePediatricAge(input.age)
  if (!age) return []
  const key = input.itemKey.trim().toUpperCase()
  return input.profiles
    .filter(profile =>
      (profile.itemKey.trim().toUpperCase() === key
        || profile.labelEn.trim().toUpperCase() === key)
      && age.approximateDays >= profile.minimumAgeDays
      && age.approximateDays < profile.maximumAgeDaysExclusive
    )
    .sort((left, right) => left.minimumAgeDays - right.minimumAgeDays)
}

export function applicablePediatricDrugProfiles(input: {
  medicationKey: string
  age: PediatricAgeInput | null
  weightKg?: number | null
  profiles: readonly PediatricDrugProfileRule[]
}): PediatricDrugProfileRule[] {
  if (!input.age) return []
  const age = normalizePediatricAge(input.age)
  if (!age) return []
  const key = input.medicationKey.trim().toUpperCase()
  return input.profiles
    .filter(profile =>
      (profile.medicationKey.trim().toUpperCase() === key
        || profile.labelEn.trim().toUpperCase() === key)
      && age.approximateDays >= profile.minimumAgeDays
      && age.approximateDays < profile.maximumAgeDaysExclusive
      && pediatricWeightMatches(profile, input.weightKg)
    )
    .sort((left, right) =>
      left.minimumAgeDays - right.minimumAgeDays
      || (left.minimumWeightKg ?? -Infinity) - (right.minimumWeightKg ?? -Infinity),
    )
}

export type PediatricDrugSelectionResolution = DrugSelectionSurface & {
  availability: DrugProfileAvailability
  manualEntryOnly: boolean
  ruleKey: string
  ruleVersion: string
  sourceIds: string[]
  origin: ClinicalRuleOrigin
  presetId: string
}

export function resolvePediatricDrugProfileSurface(input: {
  rule: PediatricDrugProfileRule
  age: PediatricAgeInput
  route?: string | null
  weightKg?: number | null
  heightCm?: number | null
  sex?: string | null
  idealBodyWeightKg?: number | null
  preterm?: boolean | null
}): PediatricDrugSelectionResolution | null {
  const availability = input.rule.availability ?? "AUTO"
  const age = normalizePediatricAge(input.age)
  if (
    !age
    || age.approximateDays < input.rule.minimumAgeDays
    || age.approximateDays >= input.rule.maximumAgeDaysExclusive
    || !pediatricWeightMatches(input.rule, input.weightKg)
    || availability === "HIDDEN"
  ) return null
  if (availability === "LOCAL" || !input.rule.profile) {
    const requestedRoute = input.route ? normalizeAdministrationRoute(input.route) : null
    const route = requestedRoute ?? "IV"
    return {
      route,
      routes: [route],
      mode: "dose",
      min: 0,
      max: UNRANGED_DOSE_MAX,
      step: 0.1,
      quickValues: [],
      unit: input.rule.manualUnit ?? "",
      dose: "",
      concentrationOptions: [],
      concentration: "",
      formulationOptions: [],
      calculationUnavailableReason: "NO_AUTOFILL",
      availability,
      manualEntryOnly: true,
      ruleKey: input.rule.ruleKey,
      ruleVersion: input.rule.ruleVersion,
      sourceIds: [...input.rule.sourceIds],
      origin: input.rule.origin,
      presetId: input.rule.presetId,
    }
  }
  const bsa = input.heightCm != null && input.weightKg != null
    ? calculateMostellerBsa({ heightCm: input.heightCm, weightKg: input.weightKg })
    : null
  const resolvedIbw = input.idealBodyWeightKg == null
    ? resolveIdealBodyWeight({
        clinicalMode: "PEDIATRIC",
        heightCm: input.heightCm,
        sex: input.sex,
        age: input.age,
        preterm: input.preterm,
      })
    : null
  const idealBodyWeightKg = input.idealBodyWeightKg
    ?? (resolvedIbw?.available ? resolvedIbw.kilograms : null)
  const surface = resolveDrugSelectionSurface({
    profile: input.rule.profile,
    route: input.route,
    patient: {
      totalBodyWeightKg: input.weightKg,
      bodySurfaceAreaM2: bsa?.available ? bsa.value.squareMetres : null,
      idealBodyWeightKg,
      idealBodyWeightMethod: idealBodyWeightKg == null
        ? null
        : resolvedIbw?.available
          ? resolvedIbw.method
          : "MCLAREN_CDC_2000",
    },
    // A paediatric band spans a wide range of sizes, so its authored quick
    // values are sized for the largest child it covers. Keep only the ones this
    // child could plausibly receive; the slider and manual entry are unchanged.
    clampQuickValuesToCalculatedDose: true,
  })
  return {
    ...surface,
    ...(availability === "MANUAL"
      ? {
          dose: "",
          calculation: undefined,
          calculationUnavailableReason: "NO_AUTOFILL" as const,
        }
      : {}),
    availability,
    manualEntryOnly: false,
    ruleKey: input.rule.ruleKey,
    ruleVersion: input.rule.ruleVersion,
    sourceIds: [...input.rule.sourceIds],
    origin: input.rule.origin,
    presetId: input.rule.presetId,
  }
}

/**
 * What a client should do when more than one profile applies.
 *
 * The `applicable*` functions above return every profile whose age and weight
 * bands contain this patient, and deliberately do not choose between them:
 * overlapping bands are an authoring mistake, and core is not the place to
 * guess which one was meant.
 *
 * Choosing is still a decision, though, and it has to be the same decision
 * everywhere. Exactly one match is used; anything else — none, or several —
 * yields no profile and a `conflict` flag the caller shows instead of a dose.
 * Taking the first of several would produce a plausible number derived from a
 * band nobody chose, for a child, on two devices that disagree.
 */
export type PediatricProfileSelection<T> = {
  /** The single applicable profile, or null when there is not exactly one. */
  profile: T | null
  applicableCount: number
  /** True when several profiles matched and none may be used. */
  conflict: boolean
}

function selectExactlyOne<T>(applicable: readonly T[]): PediatricProfileSelection<T> {
  return {
    profile: applicable.length === 1 ? applicable[0] : null,
    applicableCount: applicable.length,
    conflict: applicable.length > 1,
  }
}

export function selectApplicablePediatricDrugProfile(input: {
  medicationKey: string
  age: PediatricAgeInput | null
  weightKg?: number | null
  profiles: readonly PediatricDrugProfileRule[]
}): PediatricProfileSelection<PediatricDrugProfileRule> {
  return selectExactlyOne(applicablePediatricDrugProfiles(input))
}

export function selectApplicablePediatricFluidProfile(input: {
  itemKey: string
  age: PediatricAgeInput | null
  profiles: readonly PediatricFluidProfileRule[]
}): PediatricProfileSelection<PediatricFluidProfileRule> {
  return selectExactlyOne(applicablePediatricFluidProfiles(input))
}

export function selectApplicablePediatricInfusionProfile(input: {
  itemKey: string
  age: PediatricAgeInput | null
  weightKg?: number | null
  profiles: readonly PediatricInfusionProfileRule[]
}): PediatricProfileSelection<PediatricInfusionProfileRule> {
  return selectExactlyOne(applicablePediatricInfusionProfiles(input))
}

/**
 * The routes an infusion may actually be offered by.
 *
 * A ruleset can withdraw a single route rather than the whole drug — an
 * infusion available intravenously in a given age band but not intraosseously,
 * say. That is expressed per route, so the routes a profile lists and the
 * routes it permits are not the same set.
 *
 * Offering a withdrawn route is worse than it sounds: it is selectable, and
 * then nothing resolves for it, so the box stays empty with no stated reason.
 * The web chart filtered these out and the phone did not, which is the sort of
 * difference that only shows up in front of a patient.
 */
export function visiblePediatricInfusionRoutes(
  rule: PediatricInfusionProfileRule,
): string[] {
  const offered = resolvePediatricInfusionProfileSurface({ rule }).routes
  return offered.filter(route => (
    resolvePediatricInfusionProfileSurface({ rule, route }).disposition !== "HIDDEN"
  ))
}
