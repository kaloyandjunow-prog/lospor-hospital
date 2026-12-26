import { DRUG_CATALOG } from "./catalog"
import type { PediatricDrugProfileRulePayload } from "./clinical-rules"
import {
  PEDIATRIC_V2_EXACT_AUTO_SURFACES,
  profilePayload,
  routeSurface,
  YEAR,
  type RouteSurface,
} from "./pediatric-drug-profiles-v2"
import { kg } from "./pediatric-drug-profiles-v3"

/**
 * Paediatric v6: fentanyl from birth, approved by the clinical owner on
 * 2026-12-24.
 *
 * 1 mcg/kg IV or IM is suggested at every age, on a slider from 1 mcg to
 * 3 mcg/kg. Before, the rule began at 1 year, so an infant had no dose, no
 * range and no mcg. Intranasal stays as it was, from 1 year: its dose is another
 * one (1.5 mcg/kg) and was not approved for infants.
 */

const MCG_PER_KG = 1
const MAX_MCG_PER_KG = 3
/** The maximum when no weight is recorded: 3 mcg/kg of a heavy one-year-old (about 13 kg). */
const INFANT_CEILING_MCG = 40

const injection = (route: "IV" | "IM", max: number, quickValues: number[]): RouteSurface => ({
  routes: [route],
  unit: "mcg",
  min: 1,
  max,
  maxCalc: { perKg: MAX_MCG_PER_KG, basis: "IBW" },
  step: 1,
  quickValues,
  calculation: kg(MCG_PER_KG, 1, 100),
})

export function createPediatricFentanylV6Payloads(): PediatricDrugProfileRulePayload[] {
  const entry = DRUG_CATALOG.find(item => item.name === "Fentanyl")
  const intranasal = PEDIATRIC_V2_EXACT_AUTO_SURFACES.Fentanyl?.().routeModes?.IN
  if (!entry || !intranasal) throw new Error("The catalogue has no fentanyl with an intranasal route")
  const infant = [1, 2, 3, 5, 10, 15, 20]
  const child = [5, 10, 20, 25, 50, 100, 200]
  const older = routeSurface({
    IV: injection("IV", 500, child),
    IM: injection("IM", 500, child),
  }, "IV")
  return [
    profilePayload(entry, {
      availability: "AUTO",
      maximumAgeDaysExclusive: YEAR,
      profile: routeSurface({
        IV: injection("IV", INFANT_CEILING_MCG, infant),
        IM: injection("IM", INFANT_CEILING_MCG, infant),
      }, "IV"),
    }),
    profilePayload(entry, {
      availability: "AUTO",
      minimumAgeDays: YEAR,
      profile: { ...older, routes: [...older.routes, "IN"], routeModes: { ...older.routeModes, IN: intranasal } },
    }),
  ]
}
