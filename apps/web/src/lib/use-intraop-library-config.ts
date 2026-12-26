"use client"

import { routeMapForTechniques } from "@lospor/core/technique-routes"
import { useMemo } from "react"
import {
  baseProfilesMap,
  concentrationsMap,
  defaultConcentrationMap,
  doseCalcMap,
  quickNumberMap,
  routeProfilesMap,
  routesMap,
  strictRangeMap,
  weightBasisMap,
  drugOptionUnit,
} from "@lospor/core/option-library"
import { metadataNumber } from "@lospor/core/option-contracts"
import {
  isClinicalRuleHidden,
  visibleClinicalOptions,
} from "@lospor/core/clinical-rules"
import type { WeightBasisMap } from "@/lib/infusion-calc"
import { drugSolid } from "@/lib/drug-tone"

/**
 * The intraoperative option libraries, turned into the lookup tables the
 * timetable draws from.
 *
 * Pure derivation — options in, configuration out. Lifted out of
 * `IntraopTimetable` as one hook rather than three because the three are one
 * job: everything the picker, the dose ranges, the routes and the
 * concentrations need, computed from the libraries and nothing else.
 *
 * No handler, no drag, no selection logic came with it. The memo bodies are
 * unchanged, dependency arrays included, so the recomputation behaviour is the
 * same as it was inside the component.
 */
export function useIntraopLibraryConfig({
  drugLibOpts,
  fluidLibOpts,
  infusionLibOpts,
  techniques,
  dark = true,
}: {
  drugLibOpts: Parameters<typeof doseCalcMap>[0]
  fluidLibOpts: Parameters<typeof quickNumberMap>[0]
  infusionLibOpts: Parameters<typeof routesMap>[0]
  /** A local anaesthetic opens on the technique's own route (10.18.0). */
  techniques?: readonly string[]
  /** The theme in use: a hospital's own infusion colour is drawn readable in it. */
  dark?: boolean
}) {
  const { QUICK_DRUGS, HIDDEN_DRUGS, BOLUS_DOSES, BOLUS_CONFIGS, LA_CONCENTRATIONS, DRUG_ROUTES, QUICK_DOSES, BOLUS_ROUTE_PROFILES } = useMemo(() => {
    // customColor: the hospital's own colour for the drug (10.0.0), else its group's.
    const byGroup = new Map<string, { cat: string; color: string; drugs: { name: string; unit: string; customColor?: string }[] }>()
    const hiddenByGroup = new Map<string, { cat: string; color: string; drugs: { name: string; unit: string; manualEntryOnly: true; customColor?: string }[] }>()
    // Only the picker hides ruleset-hidden drugs; the maps below stay complete so
    // a drug already recorded on the case keeps its units, codes and colour.
    for (const o of visibleClinicalOptions(drugLibOpts)) {
      const cat = o.group ?? "Other"
      if (!byGroup.has(cat)) byGroup.set(cat, { cat, color: o.color ?? "", drugs: [] })
      byGroup.get(cat)!.drugs.push({
        name: o.label,
        unit: drugOptionUnit(o),
        ...(o.customColor ? { customColor: o.customColor } : {}),
      })
    }
    // A hidden canonical drug is absent from routine scenarios, favourites and
    // browse lists, but exact search must still let a clinician document it.
    for (const o of drugLibOpts.filter(isClinicalRuleHidden)) {
      const cat = o.group ?? "Other"
      if (!hiddenByGroup.has(cat)) hiddenByGroup.set(cat, { cat, color: o.color ?? "", drugs: [] })
      hiddenByGroup.get(cat)!.drugs.push({
        name: o.label,
        unit: drugOptionUnit(o),
        manualEntryOnly: true,
        ...(o.customColor ? { customColor: o.customColor } : {}),
      })
    }
    return {
      QUICK_DRUGS: [...byGroup.values()],
      HIDDEN_DRUGS: [...hiddenByGroup.values()],
      BOLUS_DOSES: doseCalcMap(drugLibOpts),
      BOLUS_CONFIGS: strictRangeMap(drugLibOpts),
      LA_CONCENTRATIONS: concentrationsMap(drugLibOpts),
      DRUG_ROUTES: routesMap(drugLibOpts),
      QUICK_DOSES: quickNumberMap(drugLibOpts),
      BOLUS_ROUTE_PROFILES: routeProfilesMap(drugLibOpts),
    }
  }, [drugLibOpts])

  const {
    QUICK_FLUIDS,
    FLUID_QUICK_VOLUMES,
    FLUID_ROUTES,
    FLUID_CONCENTRATIONS,
    FLUID_DEFAULT_CONCENTRATIONS,
    FLUID_CONFIGS,
  } = useMemo(() => {
    const byGroup = new Map<string, { cat: string; color: string; fluids: { name: string }[] }>()
    const profiles = baseProfilesMap(fluidLibOpts)
    // As with drugs above: only the picker hides ruleset-hidden fluids, while
    // the maps below stay complete so a fluid already recorded on the case
    // keeps its volumes, routes and concentrations.
    for (const o of visibleClinicalOptions(fluidLibOpts)) {
      const cat = o.group ?? "Other"
      if (!byGroup.has(cat)) byGroup.set(cat, { cat, color: o.color ?? "", fluids: [] })
      byGroup.get(cat)!.fluids.push({ name: o.label })
    }
    return {
      QUICK_FLUIDS: [...byGroup.values()],
      FLUID_QUICK_VOLUMES: quickNumberMap(fluidLibOpts),
      FLUID_ROUTES: routesMap(fluidLibOpts),
      FLUID_CONCENTRATIONS: concentrationsMap(fluidLibOpts),
      FLUID_DEFAULT_CONCENTRATIONS: defaultConcentrationMap(fluidLibOpts),
      FLUID_CONFIGS: Object.fromEntries(fluidLibOpts.map(option => {
        const profile = profiles[option.label]
        return [option.label, {
          min: profile?.min ?? 0,
          max: profile?.max ?? 2000,
          step: profile?.step ?? 50,
          unit: profile?.unit ?? "mL",
          suggestedVolume: metadataNumber(option.metadata, "suggestedVolume"),
        }]
      })),
    }
  }, [fluidLibOpts])

  const { INFUSION_CONFIGS, INFUSION_WEIGHT_BASIS, INFUSION_ROUTES, QUICK_RATES, INFUSION_ROUTE_PROFILES } = useMemo(() => {
    const configs: Record<string, { units: string[]; min: number; max: number; step: number; color: string; customColor?: string; suggestedRate?: number; group?: string }> = {}
    const profiles = baseProfilesMap(infusionLibOpts)
    for (const o of infusionLibOpts) {
      const profile = profiles[o.label]
      configs[o.label] = {
        units: [profile?.unit ?? "mg/hr"],
        min: profile?.min ?? 0,
        max: profile?.max ?? 100,
        step: profile?.step ?? 1,
        // The hospital's own colour, drawn readable in the theme in use (10.0.0).
        color: o.customColor ? drugSolid(o.customColor, dark) : o.color ?? "#64748b",
        ...(o.customColor ? { customColor: o.customColor } : {}),
        suggestedRate: profile?.suggestedRate,
        // The menu group, so the picker can be browsed by group as drugs are.
        group: o.group ?? undefined,
      }
    }
    const infusionWeightBasis: WeightBasisMap = weightBasisMap(infusionLibOpts)
    return {
      INFUSION_CONFIGS: configs,
      INFUSION_WEIGHT_BASIS: infusionWeightBasis,
      INFUSION_ROUTES: routesMap(infusionLibOpts),
      QUICK_RATES: quickNumberMap(infusionLibOpts),
      INFUSION_ROUTE_PROFILES: routeProfilesMap(infusionLibOpts),
    }
  }, [infusionLibOpts, dark])

  const drugRoutes = useMemo(() => routeMapForTechniques(DRUG_ROUTES, techniques), [DRUG_ROUTES, techniques])
  const infusionRoutes = useMemo(() => routeMapForTechniques(INFUSION_ROUTES, techniques, "infusion"), [INFUSION_ROUTES, techniques])

  return {
    QUICK_DRUGS, HIDDEN_DRUGS, BOLUS_DOSES, BOLUS_CONFIGS,
    LA_CONCENTRATIONS, DRUG_ROUTES: drugRoutes, QUICK_DOSES, BOLUS_ROUTE_PROFILES,
    QUICK_FLUIDS, FLUID_QUICK_VOLUMES, FLUID_ROUTES, FLUID_CONCENTRATIONS,
    FLUID_DEFAULT_CONCENTRATIONS, FLUID_CONFIGS,
    INFUSION_CONFIGS, INFUSION_WEIGHT_BASIS, INFUSION_ROUTES: infusionRoutes, QUICK_RATES,
    INFUSION_ROUTE_PROFILES,
  }
}
