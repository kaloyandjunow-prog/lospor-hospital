import { suggestedAirwayDetails, type AirwayPatient } from "./airway-smart"
import { INTRAOP_VITAL_WARNING_RULES, intraopVitalHardError, type IntraopVitalKey } from "./intraop-vitals"
import type { VitalBandKey } from "./intraop-automation"
import { preopAgeDays, vitalBandFor } from "./vital-questions"

/**
 * "Are you sure?" under a field: a value that is possible, but far more often a slip of the finger (a weight of 750 for
 * 75, a haemoglobin of 13 in g/L). It never stops a save. The limits by age were approved by the clinical lead on
 * 27.12.2026. They are far wider than the ones a complication is asked about at (vital-questions).
 */
export type ValueCheckPatient = {
  ageDays: number | null
  weightKg?: number | null
  /** What a tube is sized by; without it no tube size is asked about. */
  airway?: AirwayPatient | null
}

type Limits = readonly [low: number | null, high: number | null]
type AgeField = "weightKg" | "heightCm" | "heartRate" | "systolic" | "respiratoryRate"
export type CheckedField = AgeField | "spO2" | "temperature" | "fluidMl" | "bloodLossMl" | "urineMl"

const CHILD: Record<Exclude<VitalBandKey, "ADULT" | "OLDER">, Record<AgeField, Limits>> = {
  NEWBORN:    { weightKg: [0.5, 6],  heightCm: [30, 60],   heartRate: [80, 220], systolic: [40, 110], respiratoryRate: [15, 80] },
  INFANT:     { weightKg: [1, 15],   heightCm: [45, 90],   heartRate: [70, 220], systolic: [50, 130], respiratoryRate: [12, 70] },
  TODDLER:    { weightKg: [6, 25],   heightCm: [65, 110],  heartRate: [60, 200], systolic: [55, 140], respiratoryRate: [10, 50] },
  PRESCHOOL:  { weightKg: [9, 45],   heightCm: [80, 135],  heartRate: [50, 190], systolic: [60, 150], respiratoryRate: [10, 50] },
  SCHOOL:     { weightKg: [14, 100], heightCm: [95, 175],  heartRate: [45, 180], systolic: [65, 170], respiratoryRate: [8, 40] },
  ADOLESCENT: { weightKg: [25, 180], heightCm: [120, 205], heartRate: [40, 180], systolic: [70, 200], respiratoryRate: [8, 40] },
}
const ADULT: Record<AgeField, Limits> = { weightKg: [35, 200], heightCm: [130, 210], heartRate: [40, 180], systolic: [60, 230], respiratoryRate: [6, 40] }
const BY_BAND: Record<VitalBandKey, Record<AgeField, Limits>> = { ...CHILD, ADULT, OLDER: ADULT }

/** Millilitres of blood per kilogram: one whole blood volume lost is asked about. */
const BLOOD_ML_PER_KG: Record<VitalBandKey, number> = { NEWBORN: 90, INFANT: 80, TODDLER: 75, PRESCHOOL: 75, SCHOOL: 75, ADOLESCENT: 70, ADULT: 70, OLDER: 70 }
const CHILD_ML_PER_KG = 50
const ADULT_FLUID_ML = 3000
const URINE_ML = 5000

/** By the names of the lab catalogue, in its units. */
const LABS: Readonly<Record<string, Limits | undefined>> = {
  "Haemoglobin (Hb)": [40, 220],
  "Haematocrit (Hct)": [10, 70],
  "Platelets": [5, 1500],
  "Leucocytes (WBC)": [0.1, 200],
  "Sodium (Na⁺)": [110, 175],
  "Potassium (K⁺)": [1.5, 8],
  "Ionised Ca²⁺": [0.5, 2.5],
  "Glucose": [1, 40],
  "Creatinine": [10, 1500],
  "Urea (BUN)": [0.5, 60],
  "Lactate": [null, 20],
  "INR": [0.5, 10],
  "aPTT": [10, 150],
  "Fibrinogen": [0.3, 12],
}
export const CHECKED_LABS: readonly string[] = Object.keys(LABS)

const isBg = (locale: string) => locale.toLowerCase().startsWith("bg")
const isNumber = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value)

export function valueCheckPatient(
  preop: (Parameters<typeof preopAgeDays>[0] & { weightKg?: number | null }) | null | undefined,
  airway?: AirwayPatient | null,
): ValueCheckPatient {
  return { ageDays: preopAgeDays(preop), weightKg: preop?.weightKg ?? null, airway: airway ?? null }
}

/** The limits of the patient's age. Without an age, only what is unusual at every age. */
export function ageLimits(field: AgeField, ageDays: number | null | undefined): Limits {
  const band = vitalBandFor(ageDays)
  if (band) return BY_BAND[band.key][field]
  const all = Object.values(BY_BAND).map(limits => limits[field])
  return [Math.min(...all.map(([low]) => low ?? 0)), Math.max(...all.map(([, high]) => high ?? Infinity))]
}

function limitsOf(field: CheckedField, patient: ValueCheckPatient): Limits {
  const band = vitalBandFor(patient.ageDays)
  const weight = isNumber(patient.weightKg) && patient.weightKg > 0 ? patient.weightKg : null
  const child = band != null && band.key !== "ADULT" && band.key !== "OLDER"
  const perKg = child ? (weight == null ? null : Math.round(weight * CHILD_ML_PER_KG)) : undefined
  switch (field) {
    case "spO2": return [80, null]
    case "temperature": return [34, 41]
    // An adolescent's 50 mL/kg may pass the adult figure; the lower of the two asks.
    case "fluidMl": return [null, perKg === undefined ? ADULT_FLUID_ML : Math.min(perKg ?? ADULT_FLUID_ML, ADULT_FLUID_ML)]
    case "urineMl": return [null, perKg === undefined ? URINE_ML : Math.min(perKg ?? URINE_ML, URINE_ML)]
    case "bloodLossMl": return [null, band && weight ? Math.round(weight * BLOOD_ML_PER_KG[band.key]) : null]
    default: return ageLimits(field, patient.ageDays)
  }
}

/** The quick buttons for a child's urine and blood loss, in mL/kg (approved by the clinical lead on 27.12.2026). */
const QUICK_ML_PER_KG = { urineMl: [1, 2, 5, 10], bloodLossMl: [5, 10, 20, 40] } as const
const ADULT_QUICK_ML = [100, 250, 500, 1000] as const

export type VolumeEntry = {
  /** What each button enters, in mL; `mlPerKg` only for a child. Empty for a child with no weight. */
  quick: readonly { ml: number; mlPerKg?: number }[]
  step: number
  /** Where a slider ends; null: at the field's own maximum. A larger volume can still be typed. */
  sliderMax: number | null
}

/** How a urine output or a blood loss is entered: by weight for a child, by the usual volumes for an adult. */
export function volumeEntry(field: "urineMl" | "bloodLossMl", patient: ValueCheckPatient): VolumeEntry {
  const band = vitalBandFor(patient.ageDays)
  if (!band || band.key === "ADULT" || band.key === "OLDER") return { quick: ADULT_QUICK_ML.map(ml => ({ ml })), step: 50, sliderMax: null }
  const weight = isNumber(patient.weightKg) && patient.weightKg > 0 ? patient.weightKg : null
  if (weight == null) return { quick: [], step: 5, sliderMax: null }
  const rounded = (ml: number) => ml < 20 ? Math.max(1, Math.round(ml)) : Math.round(ml / 5) * 5
  return {
    quick: QUICK_ML_PER_KG[field].map(mlPerKg => ({ ml: rounded(weight * mlPerKg), mlPerKg })),
    step: 5,
    sliderMax: Math.ceil((weight * BLOOD_ML_PER_KG[band.key]) / 50) * 50,
  }
}

const UNIT: Record<CheckedField, string> = {
  weightKg: "kg", heightCm: "cm", heartRate: "bpm", systolic: "mmHg", respiratoryRate: "/min", spO2: "%", temperature: "°C",
  fluidMl: "mL", bloodLossMl: "mL", urineMl: "mL",
}

/** "Сигурни ли сте? Под обичайното за възрастта (40 bpm)." */
function question(value: number, [low, high]: Limits, unit: string, locale: string, byAge = false): string | null {
  const below = low != null && value < low
  if (!below && !(high != null && value > high)) return null
  const bg = isBg(locale)
  const limit = String(below ? low : high)
  const shown = `${bg ? limit.replace(".", ",") : limit}${unit ? ` ${unit}` : ""}`
  return bg
    ? `Сигурни ли сте? ${below ? "Под" : "Над"} ${shown} е необичайно${byAge ? " за тази възраст" : ""}.`
    : `Are you sure? ${below ? "Below" : "Above"} ${shown} is unusual${byAge ? " at this age" : ""}.`
}

const AGE_FIELDS: readonly string[] = ["weightKg", "heightCm", "heartRate", "systolic", "respiratoryRate"]

export type UsualVital = "systolic" | "diastolic" | "heartRate" | "spO2" | "temperature" | "respiratoryRate"
const USUAL: Record<VitalBandKey, readonly [systolic: number, diastolic: number, heartRate: number, respiratoryRate: number]> = {
  NEWBORN: [70, 40, 140, 40], INFANT: [85, 50, 130, 32], TODDLER: [90, 55, 110, 26], PRESCHOOL: [95, 60, 100, 24],
  SCHOOL: [105, 65, 90, 20], ADOLESCENT: [115, 70, 80, 16], ADULT: [120, 75, 75, 14], OLDER: [130, 75, 75, 14],
}

/**
 * Where + and − begin in an empty vital sign: about the usual value at this age, so the clinician does not count up from
 * the lowest the field takes. Only a starting point for the finger; nothing is entered until a button is pressed.
 */
export function usualVital(field: UsualVital, ageDays: number | null | undefined): number {
  if (field === "spO2") return 98
  if (field === "temperature") return 36.6
  const [systolic, diastolic, heartRate, respiratoryRate] = USUAL[vitalBandFor(ageDays)?.key ?? "ADULT"]
  return { systolic, diastolic, heartRate, respiratoryRate }[field]
}

/** The line under a field, or null. Values in the record's own units, whatever the screen shows. */
export function valueCheck(field: CheckedField, value: unknown, patient: ValueCheckPatient, locale: string): string | null {
  if (!isNumber(value)) return null
  return question(value, limitsOf(field, patient), UNIT[field], locale, AGE_FIELDS.includes(field) && vitalBandFor(patient.ageDays) != null)
}

/** A diastolic that is not below the systolic: nearly always the two were swapped or mistyped. */
export function pressureOrderCheck(systolic: unknown, diastolic: unknown, locale: string): string | null {
  if (!isNumber(systolic) || !isNumber(diastolic) || diastolic < systolic) return null
  return isBg(locale) ? "Сигурни ли сте? Диастолното не е под систолното." : "Are you sure? The diastolic is not below the systolic."
}

/** A lab result, in the catalogue's unit (LabResult.value). */
export function labCheck(test: string, value: unknown, unit: string, locale: string): string | null {
  const limits = Object.prototype.hasOwnProperty.call(LABS, test) ? LABS[test] : undefined
  const number = typeof value === "string" && value.trim() !== "" ? Number(value.trim().replace(",", ".")) : value
  return limits && isNumber(number) ? question(number, limits, unit, locale) : null
}

/** A tube more than 1 mm from the size suggested for this patient. */
export function tubeSizeCheck(device: string, size: unknown, patient: AirwayPatient | null | undefined, locale: string): string | null {
  if (!patient || !isNumber(size)) return null
  const details = suggestedAirwayDetails(device, patient)
  const suggested = device === "ORAL_ETT" ? details.oralTubeSize : device === "NASAL_ETT" ? details.nasalTubeSize : null
  if (!isNumber(suggested) || Math.abs(size - suggested) <= 1) return null
  const bg = isBg(locale)
  const shown = bg ? String(suggested).replace(".", ",") : String(suggested)
  return bg ? `Сигурни ли сте? Предложеният размер е ${shown}.` : `Are you sure? The suggested size is ${shown}.`
}

/** The limits a charted vital sign is asked about at: by age for the systolic and the heart rate, one for all otherwise. */
function intraopLimits(key: IntraopVitalKey, ageDays: number | null | undefined): { limits: Limits; byAge: boolean } {
  const known = vitalBandFor(ageDays) != null
  if (key === "systolic" || key === "ibpSystolic") return { limits: ageLimits("systolic", ageDays), byAge: known }
  if (key === "heartRate") return { limits: ageLimits("heartRate", ageDays), byAge: known }
  const rule = INTRAOP_VITAL_WARNING_RULES[key]
  return { limits: [rule?.min ?? null, rule?.max ?? null], byAge: false }
}

export type IntraopVitalValues = Partial<Record<IntraopVitalKey, unknown>>

/** The line under a charted vital sign. EtCO₂ in mmHg, named in both units. `reading` is the rest of the same reading. */
export function intraopVitalCheck(key: IntraopVitalKey, value: unknown, ageDays: number | null | undefined, locale: string, reading: IntraopVitalValues = {}): string | null {
  if (!isNumber(value) || intraopVitalHardError(key, value)) return null
  const systolicKey = key === "diastolic" ? "systolic" : key === "ibpDiastolic" ? "ibpSystolic" : null
  const order = systolicKey ? pressureOrderCheck(reading[systolicKey], value, locale) : null
  if (order) return order
  const { limits, byAge } = intraopLimits(key, ageDays)
  const unit = key === "heartRate" ? "bpm" : key === "spO2" ? "%" : key === "temp" ? "°C" : "mmHg"
  const text = question(value, limits, unit, locale, byAge)
  if (!text || key !== "etco2") return text
  const kPa = value < 25 ? "3.3" : "8"
  return text.replace(" mmHg", ` mmHg / ${isBg(locale) ? kPa.replace(".", ",") : kPa} kPa`)
}
