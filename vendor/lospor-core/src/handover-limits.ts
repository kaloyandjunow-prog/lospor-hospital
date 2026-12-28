import type { VitalBandKey } from "./intraop-automation"
import { vitalBandFor } from "./vital-questions"

/**
 * "Alert if…" in the postoperative handover, by age. The items used to carry an adult's limits for every patient, so a
 * newborn's sheet said "HR < 50 or > 120". The children's limits are the RCUK 2025 ranges (pediatric.ts) rounded over
 * each age group, approved by the clinical lead on 27.12.2026; an adult's are the ones the items always had.
 */
type Alert = { rr: readonly [number, number]; hr: readonly [number, number] }

const CHILD: Partial<Record<VitalBandKey, Alert>> = {
  NEWBORN:    { rr: [25, 60], hr: [100, 180] },
  INFANT:     { rr: [20, 60], hr: [100, 180] },
  TODDLER:    { rr: [18, 50], hr: [80, 170] },
  PRESCHOOL:  { rr: [16, 40], hr: [70, 150] },
  SCHOOL:     { rr: [14, 30], hr: [60, 140] },
  ADOLESCENT: { rr: [12, 25], hr: [50, 120] },
}

/** A handover item's text for this patient: the item's own text, but a child's limits where it names some. */
export function handoverItemText(code: string, text: string, ageDays: number | null | undefined, locale: string): string {
  const band = vitalBandFor(ageDays)
  const alert = band ? CHILD[band.key] : undefined
  if (!alert) return text
  const bg = locale.toLowerCase().startsWith("bg")
  if (code === "alert_resp") {
    const [low, high] = alert.rr
    return bg ? `Сигнализирай при SpO₂ < 92% или ДЧ < ${low} или > ${high}/min` : `Alert if SpO₂ < 92% or RR < ${low} or > ${high}/min`
  }
  if (code === "alert_hr") {
    const [low, high] = alert.hr
    return bg ? `Сигнализирай при СЧ < ${low} или > ${high} bpm` : `Alert if HR < ${low} or > ${high} bpm`
  }
  return text
}
