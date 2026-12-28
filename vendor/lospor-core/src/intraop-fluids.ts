import { roundDoseToStep } from "./dosing"

/** Canonical fluid-entry modes shared by the web, mobile and API projection. */
export const FLUID_ENTRY_MODES = ["VOLUME", "RATE"] as const
export type FluidEntryMode = typeof FLUID_ENTRY_MODES[number]

export const FLUID_RATE_CALCULATIONS = ["HOLLIDAY_SEGAR_4_2_1"] as const
export type FluidRateCalculation = typeof FLUID_RATE_CALCULATIONS[number]

export type FluidRateSliderProfile = {
  min: number
  max: number
  step: number
  allowManualOutsideRange: boolean
  calculation?: FluidRateCalculation
  /**
   * A starting rate by actual weight, in mL/kg/h (10.2.0): lipid emulsion 20%
   * starts at 0.25 mL/kg/min = 15 mL/kg/h. Only the suggestion; the slider
   * keeps its shared range.
   */
  suggestedMlPerKgPerHour?: number
}

export const FLUID_RATE_SLIDER = Object.freeze({
  min: 1,
  max: 200,
  step: 1,
  allowManualOutsideRange: true,
} satisfies FluidRateSliderProfile)

export type FluidEntryModeProfile = {
  fluidEntryModes?: FluidEntryMode[]
  defaultFluidEntryMode?: FluidEntryMode
  fluidRate?: FluidRateSliderProfile
}

export function normalizeFluidEntryMode(value: unknown): FluidEntryMode {
  return value === "RATE" ? "RATE" : "VOLUME"
}

function finiteNonNegative(value: unknown): number | null {
  if (value == null || value === "") return null
  const parsed = typeof value === "number" ? value : Number(value)
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null
}

function canonicalMl(value: unknown): number | null {
  const parsed = finiteNonNegative(value)
  if (parsed == null) return null
  return Math.min(Number.MAX_SAFE_INTEGER, Math.round(parsed))
}

function instantMs(value: Date | string | number): number | null {
  const parsed = value instanceof Date ? value.getTime() : new Date(value).getTime()
  return Number.isFinite(parsed) ? parsed : null
}

export type FluidRateChangeInput = {
  ts: Date | string | number
  rate: number | string
  unit?: string
}

export type RateFluidVolumeInput = {
  startTs: Date | string | number
  endTs: Date | string | number
  rate: number | string
  rateChanges?: readonly FluidRateChangeInput[]
  administeredVolumeMl?: number | null
}

/**
 * Integrates mL/h against real event instants. Five-minute chart columns are
 * deliberately not used: they are a display projection and would lose partial
 * intervals. The returned volume is a canonical integer number of millilitres.
 */
export function calculateRateFluidVolumeMl(input: RateFluidVolumeInput): number {
  const override = canonicalMl(input.administeredVolumeMl)
  if (override != null) return override

  const start = instantMs(input.startTs)
  const end = instantMs(input.endTs)
  if (start == null || end == null || end <= start) return 0

  let previousTs = start
  let previousRate = finiteNonNegative(input.rate) ?? 0
  let deliveredMl = 0
  const changes = (input.rateChanges ?? [])
    .map((change, index) => ({
      index,
      ts: instantMs(change.ts),
      rate: finiteNonNegative(change.rate),
    }))
    .filter((change): change is { index: number; ts: number; rate: number } =>
      change.ts != null && change.rate != null && change.ts <= end,
    )
    .sort((left, right) => left.ts - right.ts || left.index - right.index)

  for (const change of changes) {
    if (change.ts <= start) {
      previousRate = change.rate
      continue
    }
    deliveredMl += previousRate * (change.ts - previousTs) / 3_600_000
    previousTs = change.ts
    previousRate = change.rate
  }
  deliveredMl += previousRate * (end - previousTs) / 3_600_000
  return canonicalMl(deliveredMl) ?? 0
}

export type FluidVolumeInput = {
  fluidEntryMode?: FluidEntryMode | null
  bagVolumeMl?: number | string | null
  administeredVolumeMl?: number | string | null
  legacyVolume?: number | string | null
  startTs?: Date | string | number | null
  endTs?: Date | string | number | null
  rate?: number | string | null
  rateChanges?: readonly FluidRateChangeInput[]
}

/** One canonical volume path prevents bag and rate quantities being counted together. */
export function calculateFluidVolumeMl(input: FluidVolumeInput): number {
  const override = canonicalMl(input.administeredVolumeMl)
  if (override != null) return override
  if (normalizeFluidEntryMode(input.fluidEntryMode) === "RATE") {
    if (input.startTs == null || input.endTs == null || input.rate == null) return 0
    return calculateRateFluidVolumeMl({
      startTs: input.startTs,
      endTs: input.endTs,
      rate: input.rate,
      rateChanges: input.rateChanges,
    })
  }
  return canonicalMl(input.bagVolumeMl) ?? canonicalMl(input.legacyVolume) ?? 0
}

/** 4/2/1 hourly maintenance rate with the product-approved display rounding. */
export function calculatePediatricMaintenanceRateMlPerHour(weightKg: number): number | null {
  if (!Number.isFinite(weightKg) || weightKg <= 0) return null
  const raw = weightKg <= 10
    ? weightKg * 4
    : weightKg <= 20
      ? 40 + (weightKg - 10) * 2
      : 60 + (weightKg - 20)
  return raw < 10 ? Math.round(raw) : Math.round(raw / 10) * 10
}

/** Explicit weight choice; resolving McLaren IBW does not itself diagnose obesity. */
export function resolvePediatricMaintenanceWeightKg(input: {
  totalBodyWeightKg?: number | null
  mclarenIdealBodyWeightKg?: number | null
  useIdealBodyWeight?: boolean
}): number | null {
  const total = finiteNonNegative(input.totalBodyWeightKg)
  const ideal = finiteNonNegative(input.mclarenIdealBodyWeightKg)
  if (input.useIdealBodyWeight && ideal != null && ideal > 0) return ideal
  return total != null && total > 0 ? total : null
}

export type FluidProductIdentity = {
  name?: string | null
  category?: string | null
  concentration?: string | null
}

function normalized(value: string | null | undefined): string {
  return value?.trim().toUpperCase().replace(/\s+/g, " ") ?? ""
}

function percentStrength(value: string): number | null {
  const match = value.match(/(?:^|\s)(\d+(?:\.\d+)?)\s*%(?:\s|$)/)
  if (!match) return null
  const parsed = Number(match[1])
  return Number.isFinite(parsed) ? parsed : null
}

function salinePercentStrength(name: string, concentration: string): number | null {
  const selected = percentStrength(concentration)
  if (selected != null) return selected
  const afterSaline = name.match(/\bSALINE\b[^0-9]*(\d+(?:\.\d+)?)\s*%/)
  const beforeSaline = name.match(/(?:^|\s)(\d+(?:\.\d+)?)\s*%\s+SALINE\b/)
  const parsed = Number(afterSaline?.[1] ?? beforeSaline?.[1])
  return Number.isFinite(parsed) ? parsed : null
}

export function isBloodProductFluid(input: FluidProductIdentity): boolean {
  const category = normalized(input.category)
  const name = normalized(input.name)
  return category === "BLOOD PRODUCTS"
    || /\b(PRBC|PACKED RED|FRESH FROZEN PLASMA|FFP|PLATELETS?|CRYOPRECIPITATE|WHOLE BLOOD|CELL SALVAGE|AUTOLOGOUS BLOOD)\b/.test(name)
}

/**
 * The volume a fluid's sheet opens with (10.18.0), the same on the phone and the web; null leaves the box empty.
 *
 * By weight when the rule says so (10 mL/kg for a child, blood products too), and empty without a weight. A child is
 * never started on an adult bag because a rule has no volume of its own, and a strength that is not a maintenance
 * fluid (saline 3%, 20%) never inherits a volume by weight.
 */
export function fluidStartVolume(input: FluidProductIdentity & {
  profile?: { doseCalc?: { perKg?: number; roundTo?: number; cap?: number }; suggestedVolume?: number; suggestedVolumeByRoute?: Record<string, number>; routeModes?: Record<string, { suggestedVolume?: number } | undefined> } | null
  route?: string | null
  quickValues?: readonly number[]
  clinicalMode: "ADULT" | "PEDIATRIC"
  weightKg?: number | null
}): number | null {
  const { profile, route } = input
  const calc = profile?.doseCalc
  if (calc?.perKg != null) {
    if (!input.weightKg || input.weightKg <= 0) return null
    if (normalized(input.category) === "CRYSTALLOIDS" && !isMaintenanceCompatibleFluid(input)) return null
    const volume = roundDoseToStep(input.weightKg * calc.perKg, calc.roundTo ?? 5)
    return calc.cap != null ? Math.min(volume, calc.cap) : volume
  }
  const own = (route ? profile?.routeModes?.[route]?.suggestedVolume ?? profile?.suggestedVolumeByRoute?.[route] : undefined) ?? profile?.suggestedVolume
  return own ?? (input.clinicalMode === "PEDIATRIC" ? null : input.quickValues?.[0] ?? null)
}

/** Products for which 4/2/1 is a maintenance-rate suggestion, not a special dose. */
export function isMaintenanceCompatibleFluid(input: FluidProductIdentity): boolean {
  if (isBloodProductFluid(input)) return false
  if (normalized(input.category) !== "CRYSTALLOIDS") return false
  const name = normalized(input.name)
  const concentration = normalized(input.concentration)
  if (/\b(HES|HYDROXYETHYL STARCH|GELATIN|ALBUMIN|MANNITOL|LIPID|FAT EMULSION)\b/.test(name)) {
    return false
  }
  if (/\b(D10W|DEXTROSE 10%)\b/.test(name)) return false
  if (/\bSALINE\b/.test(name)) {
    const strength = salinePercentStrength(name, concentration)
    // Only the catalogued maintenance saline strengths receive 4/2/1.
    // Unknown/custom strengths stay manual rather than treating a hypertonic
    // formulation such as 3.0% or 7.5% as maintenance fluid.
    if (strength != null && ![0.225, 0.45, 0.9].some(value => Math.abs(value - strength) < 1e-9)) {
      return false
    }
  }
  return true
}

export type ResolvedFluidEntryModeProfile = {
  fluidEntryModes: FluidEntryMode[]
  defaultFluidEntryMode: FluidEntryMode
  fluidRate: FluidRateSliderProfile
}

/**
 * Missing profile metadata preserves adult volume behavior. Pediatric
 * non-blood products default to rate entry; special-dose products simply do
 * not receive the 4/2/1 calculation marker.
 */
export function resolveFluidEntryModeProfile(input: FluidProductIdentity & {
  clinicalMode: "ADULT" | "PEDIATRIC"
  profile?: FluidEntryModeProfile | null
}): ResolvedFluidEntryModeProfile {
  if (isBloodProductFluid(input)) {
    return {
      fluidEntryModes: ["VOLUME"],
      defaultFluidEntryMode: "VOLUME",
      fluidRate: { ...FLUID_RATE_SLIDER },
    }
  }
  const authoredModes = input.profile?.fluidEntryModes?.filter(
    (mode, index, values) => FLUID_ENTRY_MODES.includes(mode) && values.indexOf(mode) === index,
  ) ?? []
  const fluidEntryModes = authoredModes.length ? authoredModes : [...FLUID_ENTRY_MODES]
  const authoredDefault = input.profile?.defaultFluidEntryMode
  const fallbackDefault: FluidEntryMode = input.clinicalMode === "PEDIATRIC" ? "RATE" : "VOLUME"
  const defaultFluidEntryMode = authoredDefault && fluidEntryModes.includes(authoredDefault)
    ? authoredDefault
    : fluidEntryModes.includes(fallbackDefault)
      ? fallbackDefault
      : fluidEntryModes[0] ?? "VOLUME"
  const authoredRate = input.profile?.fluidRate
  const maintenanceCompatible = isMaintenanceCompatibleFluid(input)
  return {
    fluidEntryModes,
    defaultFluidEntryMode,
    fluidRate: {
      // Rate entry is a shared interaction contract: the slider always spans
      // 1-200 mL/h in single-mL steps, while the numeric entry may exceed it.
      // Authored fluid metadata may select a calculation, but it must not make
      // the web and mobile rate controls behave differently.
      ...FLUID_RATE_SLIDER,
      ...(authoredRate?.suggestedMlPerKgPerHour != null ? { suggestedMlPerKgPerHour: authoredRate.suggestedMlPerKgPerHour } : {}),
      ...(authoredRate?.calculation && maintenanceCompatible
        ? { calculation: authoredRate.calculation }
        : input.clinicalMode === "PEDIATRIC" && maintenanceCompatible
          ? { calculation: "HOLLIDAY_SEGAR_4_2_1" as const }
          : {}),
    },
  }
}

/** How a fluid's sheet is entered: a bag, a rate, or a bolus on top of either. A bolus is stored as a volume. */
export const FLUID_SHEET_MODES = ["VOLUME", "RATE", "BOLUS"] as const
export type FluidSheetMode = typeof FLUID_SHEET_MODES[number]

/** A quick button for a bolus; `mlPerKg` when it was worked out from a child's weight. */
export type FluidBolusVolume = { volumeMl: number; mlPerKg: number | null }

const ADULT_BOLUS_ML = [50, 100, 250] as const
const CHILD_BOLUS_ML_PER_KG = [5, 10, 20] as const
/** A child's 20 mL/kg stops at an adult's litre. */
const CHILD_BOLUS_CAP_ML = 1000

/**
 * Whether the usual bolus volumes fit this fluid. They do not for strong saline, glucose, concentrated albumin, mannitol
 * or lipid emulsion: 20 mL/kg of any of these is a mistake, so their volume is typed and no button offers one.
 */
export function hasUsualBolusVolumes(fluid: FluidProductIdentity): boolean {
  if (isBloodProductFluid(fluid)) return true
  const name = normalized(fluid.name)
  if (/\b(GLUCOSE|DEXTROSE|D\d+W|MANNITOL|LIPID|FAT EMULSION|BICARBONATE|POTASSIUM)\b/.test(name)) return false
  if (/\bALBUMIN\b/.test(name)) {
    const strength = percentStrength(normalized(fluid.concentration)) ?? percentStrength(name)
    return strength != null && strength <= 5
  }
  return normalized(fluid.category) === "COLLOIDS" || isMaintenanceCompatibleFluid(fluid)
}

/** The quick buttons of a bolus: 50, 100 and 250 mL; for a child 5, 10 and 20 mL/kg, none without a weight. */
export function fluidBolusVolumes(input: FluidProductIdentity & { clinicalMode: "ADULT" | "PEDIATRIC"; weightKg?: number | null }): FluidBolusVolume[] {
  if (!hasUsualBolusVolumes(input)) return []
  if (input.clinicalMode === "ADULT") return ADULT_BOLUS_ML.map(volumeMl => ({ volumeMl, mlPerKg: null }))
  const weight = input.weightKg
  if (!weight || !Number.isFinite(weight) || weight <= 0) return []
  return CHILD_BOLUS_ML_PER_KG
    .map(mlPerKg => ({ volumeMl: Math.max(1, Math.min(CHILD_BOLUS_CAP_ML, roundDoseToStep(weight * mlPerKg, weight < 10 ? 1 : 5))), mlPerKg }))
    .filter((item, index, all) => all.findIndex(other => other.volumeMl === item.volumeMl) === index)
}

/** The reach of the bolus slider; a larger volume is typed. */
export function fluidBolusSlider(input: { clinicalMode: "ADULT" | "PEDIATRIC"; weightKg?: number | null }): { min: number; max: number; step: number } {
  if (input.clinicalMode === "ADULT") return { min: 0, max: 1000, step: 10 }
  const weight = input.weightKg && input.weightKg > 0 ? input.weightKg : 25
  return weight < 10 ? { min: 0, max: Math.ceil(weight * 20 / 10) * 10, step: 1 } : { min: 0, max: Math.min(CHILD_BOLUS_CAP_ML, Math.ceil(weight * 20 / 50) * 50), step: 5 }
}

/** The bag of this same fluid hanging at that moment: only then is "from the same bag?" a question. */
export function hangingBagOf<T extends { name?: string; concentration?: string; fluidEntryMode?: string; startTs?: string }>(
  running: readonly T[], fluid: { name: string; concentration?: string }, at: string,
): T | undefined {
  const same = (value: string | undefined) => (value ?? "").trim().toLowerCase()
  return running.find(item => item.fluidEntryMode !== "RATE" && same(item.name) === same(fluid.name)
    && same(item.concentration) === same(fluid.concentration)
    && !(item.startTs && Date.parse(item.startTs) > Date.parse(at)))
}
