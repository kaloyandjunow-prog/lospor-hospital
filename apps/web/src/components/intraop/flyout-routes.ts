import type { createDoseSurfaces } from "./dose-surfaces"
import type { TtFP } from "./timetable-types"
import { drugSelectorAtomicState } from "@/lib/drug-selector-surface"

/** The patient and the rules a dosing flyout is worked out with. */
export type FlyoutRouteContext = {
  surfaces: ReturnType<typeof createDoseSurfaces>
  isPediatric: boolean
  ibw?: number | null
  tbw?: number | null
}

/** The bolus flyout moved to another route: that route's unit, suggested dose, strengths and rule. */
export function bolusOnRoute(f: TtFP, r: string, { surfaces, isPediatric, ibw, tbw }: FlyoutRouteContext): TtFP {
  if (f.searchOnlyManualEntry) return { ...f, route: r }
  const nextPediatricSurface = isPediatric ? surfaces.pediatricSurfaceFor(f.name, r) : null
  const nextAdultSurface = !isPediatric ? surfaces.adultBolusSurface(f.name, r) : null
  const nextSurface = nextPediatricSurface ?? nextAdultSurface
  const sugg = surfaces.calcSuggestedDose(f.name, ibw ?? null, tbw ?? null, r)
  if (nextSurface) {
    const nextAudit = surfaces.calculationAuditFromSurface(nextSurface)
    const nextRuleAudit = nextPediatricSurface
      ? {
          clinicalRuleKey: nextPediatricSurface.ruleKey,
          clinicalRuleVersion: nextPediatricSurface.ruleVersion,
          clinicalRuleSourceIds: nextPediatricSurface.sourceIds,
        }
      : surfaces.adultDoseAudit(f.name, nextSurface)
    return {
      ...f,
      ...drugSelectorAtomicState(nextSurface),
      doseHint: isPediatric ? "" : sugg.hint,
      calculationBasis: nextAudit.calculationBasis,
      calculationWeightKg: nextAudit.calculationWeightKg,
      calculationMethod: nextAudit.calculationMethod,
      clinicalRuleKey: nextRuleAudit.clinicalRuleKey,
      clinicalRuleVersion: nextRuleAudit.clinicalRuleVersion,
      clinicalRuleSourceIds: "clinicalRuleSourceIds" in nextRuleAudit
        ? nextRuleAudit.clinicalRuleSourceIds
        : undefined,
      manualEntryOnly: nextPediatricSurface?.manualEntryOnly
        ?? (nextAdultSurface?.calculationUnavailableReason === "NO_AUTOFILL"
          && nextAdultSurface.quickValues.length === 0),
    }
  }
  const surf = surfaces.bolusRouteSurface(f.name, r)
  return {
    ...f,
    route: r,
    dose: isPediatric ? "" : sugg.dose,
    doseHint: isPediatric ? "" : sugg.hint,
    unit: surf?.unit ?? f.unit,
    quickDoses: isPediatric ? undefined : surf?.quickValues ?? f.quickDoses,
    concentration: undefined,
    concentrationUnitHint: undefined,
    customConc: "",
    formulation: undefined,
    calculationBasis: undefined,
    calculationWeightKg: undefined,
    calculationMethod: undefined,
    calculationUnavailableReason: undefined,
    clinicalRuleKey: undefined,
    clinicalRuleVersion: undefined,
    clinicalRuleSourceIds: undefined,
  }
}

/** The infusion flyout moved to another route. */
export function infusionOnRoute(f: TtFP, r: string, { surfaces, isPediatric }: FlyoutRouteContext): TtFP {
  if (f.searchOnlyManualEntry) return { ...f, route: r }
  if (isPediatric) {
    const next = surfaces.clinicalPediatricInfusionFor(f.name, r).surface
    if (!next || next.disposition === "HIDDEN") return f
    return {
      ...f,
      route: next.route,
      rate: next.suggestedRate ?? 0,
      rateUnit: next.unit,
      rateUnits: [next.unit],
      entryUnit: undefined,
      doseUnit: undefined,
      rateMin: next.min,
      rateMax: next.max,
      rateStep: next.step,
      quickRates: next.quickValues,
      concentration: next.concentration || undefined,
      concentrationOptions: next.concentrationOptions,
      concentrationUnitHint: next.concentrationUnit,
      customConc: "",
      formulation: next.formulation,
      formulationOptions: next.formulationOptions,
      manualEntryOnly: next.manualEntryOnly,
      advisory: next.advisory ?? undefined,
      doseLimit: next.doseLimit,
      clinicalRuleKey: next.ruleKey,
      clinicalRuleVersion: next.ruleVersion,
      clinicalRuleSourceIds: next.sourceIds,
    }
  }
  const surf = surfaces.infusionRouteSurface(f.name, r)
  if (!surf) return { ...f, route: r }
  return { ...f, route: r,
    rateUnit: surf.unit, rateUnits: [surf.unit], entryUnit: undefined, doseUnit: undefined,
    rateMin: surf.min, rateMax: surf.max, rateStep: surf.step,
    rate: surf.suggestedRate ?? surf.min,
    quickRates: surf.quickValues ?? f.quickRates,
    concentration: surf.suggestedConcentration, customConc: "" }
}
