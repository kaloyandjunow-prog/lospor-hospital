/**
 * What Adult / Paediatric clears on the preop form, and what comes back (10.18.0).
 *
 * Changing the kind of patient empties the age and the vitals, as they belong to the other kind. A tap on the wrong
 * one used to lose them for good: now what a mode held is remembered, and changing back brings it back. The age
 * always; a vital sign only where nothing newer has been entered since.
 */
export const MODE_AGE_FIELDS = ["ageYears", "ageValue", "ageUnit"] as const
export const MODE_VITAL_FIELDS = ["bpSystolic", "bpDiastolic", "heartRate", "spO2", "temperature", "respiratoryRate"] as const
export type ModeField = (typeof MODE_AGE_FIELDS)[number] | (typeof MODE_VITAL_FIELDS)[number]
export type ModeValues = Partial<Record<ModeField, unknown>>

/** The fields to set after the switch to `next`: what that mode held before, given what the form holds now. */
export function valuesToBringBack(next: "ADULT" | "PEDIATRIC", held: ModeValues | undefined, now: ModeValues): Array<[ModeField, unknown]> {
  if (!held) return []
  const vitals = MODE_VITAL_FIELDS.filter(field => next === "PEDIATRIC" || now[field] == null)
  return [...MODE_AGE_FIELDS, ...vitals].filter(field => held[field] != null).map(field => [field, held[field]])
}
