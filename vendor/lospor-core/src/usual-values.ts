/**
 * Where a number wheel starts when nothing is entered yet: near the usual answer, never a value put in for the
 * clinician. The same starts as the patient questionnaire (lospor-landing/questionnaire).
 */
export const USUAL_ADULT_AGE = 40

/** Height in cm and weight in kg by whole years, 0 to 17. */
const TYPICAL: ReadonlyArray<readonly [number, number]> = [
  [70, 8], [76, 10], [87, 12], [95, 14], [102, 16], [110, 18], [116, 21], [122, 23], [128, 26],
  [133, 29], [138, 32], [143, 36], [149, 40], [156, 45], [163, 50], [167, 55], [170, 60], [172, 63],
]

/** The usual height and weight at this age; without an age, a child of seven or an adult. */
export function usualBodySize(ageYears: number | null | undefined, child = false): { heightCm: number; weightKg: number } {
  const known = ageYears != null && Number.isFinite(ageYears) && ageYears >= 0
  const typical = known ? TYPICAL[Math.floor(ageYears)] : child ? TYPICAL[7] : undefined
  return typical ? { heightCm: typical[0], weightKg: typical[1] } : { heightCm: 170, weightKg: 75 }
}
