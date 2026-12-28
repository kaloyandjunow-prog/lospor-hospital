"use client"

import { DoseSelector } from "@/components/intraop/DoseSelector"
import { useValueCheck } from "@/components/ValueCheck"
import { fluidBolusSlider, fluidBolusVolumes, type FluidSheetMode } from "@lospor/core/intraop-fluids"
import { resolveFluidSelectorDefaults } from "@/lib/fluid-entry-ui"
import type { createDoseSurfaces } from "./dose-surfaces"
import type { TtFP } from "./timetable-types"
import { useIntraopUiCopy } from "./ui-copy"

/**
 * The fluid half of the quick-entry flyout.
 *
 * A fluid is recorded one of three ways and the choice changes what is being
 * asked for. A bolus is a volume given at once on top of whatever runs: it is
 * recorded whole, never as running. By volume is a bag hung and given: a number of millilitres. By
 * rate is a line running: millilitres per hour, which keeps accruing until the
 * line is stopped and is what the delivered total is later computed from.
 *
 * They are offered as buttons rather than inferred, because a bag
 * recorded as a rate — or the reverse — produces a fluid balance that is wrong
 * in a way nobody reads back off the chart.
 *
 * Presentational: every change goes back through setFp and the commit callback.
 */

export type FluidDoseFieldsProps = {
  fp: TtFP
  setFp: React.Dispatch<React.SetStateAction<TtFP | null>>
  doseSurfaces: ReturnType<typeof createDoseSurfaces>
  clinicalMode: "ADULT" | "PEDIATRIC"
  ibw?: number | null
  tbw?: number | null
  getFluidCategory: (name: string) => string
  onCommit: () => void
}

/** Another strength or route keeps the way of entry already chosen, where it still applies. */
function keptMode(chosen: FluidSheetMode | undefined, defaults: ReturnType<typeof resolveFluidSelectorDefaults>): FluidSheetMode {
  return chosen && (chosen === "BOLUS" || defaults.availableModes.includes(chosen)) ? chosen : defaults.defaultMode
}

export function FluidDoseFields({
  fp,
  setFp,
  doseSurfaces,
  clinicalMode,
  ibw,
  tbw,
  getFluidCategory,
  onCommit,
}: FluidDoseFieldsProps) {
  const copy = useIntraopUiCopy()
  const guidanceEnabled = doseSurfaces.guidanceEnabled
  const fluidEntryMode = fp.fluidEntryMode ?? "VOLUME"
  const fluidConcentrations = fp.fluidConcentrations
  const category = getFluidCategory(fp.name)
  const modes: FluidSheetMode[] = [...(fp.fluidEntryModes?.length ? fp.fluidEntryModes : ["VOLUME" as const]), "BOLUS"]
  const isBolus = fluidEntryMode === "BOLUS"
  const bolusVolumes = isBolus && guidanceEnabled
    ? fluidBolusVolumes({ name: fp.name, category, concentration: fp.concentration, clinicalMode, weightKg: tbw })
    : []
  const bolusSlider = fluidBolusSlider({ clinicalMode, weightKg: tbw })
  // One fluid at a time: a bolus or a bag. A rate runs on, and its total is not known here.
  const volume = isBolus ? fp.fluidBolus : fluidEntryMode === "VOLUME" && fp.unit === "mL" ? fp.dose : null
  const volumeCheck = useValueCheck("fluidMl", volume ? Number(volume) : null)
  return (
    <div className="space-y-2">
      {(
        <div className="grid auto-cols-fr grid-flow-col rounded-lg border border-slate-200 bg-slate-50 p-0.5 dark:border-[#3a3a3a] dark:bg-[#252525]" role="group" aria-label={copy.fluid.entryModeAria}>
          {modes.map(mode => (
            <button
              key={mode}
              type="button"
              data-testid={`fluid-mode-${mode}`}
              aria-pressed={fluidEntryMode === mode}
              onClick={() => setFp(current => current ? { ...current, fluidEntryMode: mode } : current)}
              className={`rounded-md px-2 py-1 text-xs font-semibold transition-colors ${
                fluidEntryMode === mode
                  ? "bg-cyan-500 text-white shadow-sm"
                  : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
              }`}
            >
              {mode === "VOLUME" ? copy.fluid.bag : mode === "RATE" ? copy.fluid.rate : copy.fluid.bolus}
            </button>
          ))}
        </div>
      )}
      {fp.fluidProfileConflict && (
        <p role="alert" className="rounded-md border border-amber-300 bg-amber-50 px-2 py-1.5 text-xs font-medium text-amber-700 dark:border-amber-700 dark:bg-amber-950/30 dark:text-amber-300">
          {copy.fluid.overlappingProfiles}
        </p>
      )}
      <DoseSelector
        key={`fluid-${fp.name}-${fluidEntryMode}`}
        accent="cyan"
        quickValues={isBolus ? bolusVolumes.map(item => item.volumeMl) : fluidEntryMode === "VOLUME" ? fp.quickDoses : undefined}
        quickNotes={isBolus && bolusVolumes.some(item => item.mlPerKg != null) ? bolusVolumes.map(item => `${item.mlPerKg} mL/kg`) : undefined}
        concentrationOptions={fluidConcentrations}
        concentration={fp.concentration}
        concentrationUnit="%" concentrationName={fp.name}
        onConcentrationChange={concentration => setFp(current => {
          if (!current) return current
          if (!guidanceEnabled) {
            return { ...current, concentration, customConc: "" }
          }
          const clinicalProfile = doseSurfaces.clinicalFluidProfileFor(current.name)
          const startVolume = (strength?: string) => String(doseSurfaces.fluidDoseSurface(current.name, current.route, strength).surface.suggestedVolume ?? "")
          const defaults = resolveFluidSelectorDefaults({
            clinicalMode,
            name: current.name,
            category,
            concentration,
            profile: clinicalProfile.profile,
            totalBodyWeightKg: tbw,
            mclarenIdealBodyWeightKg: ibw,
            useIdealBodyWeight: false,
          })
          return {
            ...current,
            concentration,
            customConc: "",
            // Strong saline is not given at the volume of 0.9%: a volume nobody has changed follows the strength.
            dose: current.dose === startVolume(current.concentration) ? startVolume(concentration) : current.dose,
            fluidRate: defaults.rate,
            fluidRateHint: defaults.rateHint,
            fluidEntryModes: defaults.availableModes,
            fluidEntryMode: keptMode(current.fluidEntryMode, defaults),
            fluidProfileConflict: clinicalProfile.conflict,
          }
        })}
        customConcentration={fp.customConc}
        onCustomConcentrationChange={customConc => setFp(current => current ? { ...current, customConc } : current)}
        value={isBolus ? fp.fluidBolus ?? "" : fluidEntryMode === "VOLUME" ? fp.dose : fp.fluidRate ?? ""}
        onValueChange={value => setFp(current => current
          ? isBolus ? { ...current, fluidBolus: value }
          : fluidEntryMode === "VOLUME"
            ? { ...current, dose: value }
            : { ...current, fluidRate: value }
          : current)}
        valuePlaceholder={isBolus ? copy.fluid.bolusVolume : fluidEntryMode === "VOLUME" ? copy.fluid.bagVolume : copy.fluid.rate}
        min={isBolus ? bolusSlider.min : fluidEntryMode === "VOLUME" ? fp.fluidBagMin ?? 0 : fp.fluidRateMin ?? 1}
        max={isBolus ? bolusSlider.max : fluidEntryMode === "VOLUME" ? fp.fluidBagMax ?? 2000 : fp.fluidRateMax ?? 200}
        step={isBolus ? bolusSlider.step : fluidEntryMode === "VOLUME" ? fp.fluidBagStep ?? 50 : fp.fluidRateStep ?? 1}
        unitSuffix={isBolus ? "mL" : fluidEntryMode === "VOLUME" ? fp.unit : "mL/h"}
        notice={volumeCheck}
        extraHint={fluidEntryMode === "RATE" ? fp.fluidRateHint : undefined}
        routes={fp.routes}
        route={fp.route}
        onRouteChange={route => setFp(current => {
          if (!current) return current
          const next = doseSurfaces.fluidDoseSurface(current.name, route)
          if (!guidanceEnabled) {
            return {
              ...current,
              unit: next.surface.unit,
              route: next.surface.route,
              dose: "",
              quickDoses: [],
              concentration: undefined,
              customConc: "",
              fluidConcentrations: [],
              fluidEntryModes: ["VOLUME"],
              fluidEntryMode: "VOLUME",
              fluidRate: "",
              fluidRateHint: undefined,
              fluidProfileConflict: next.conflict,
            }
          }
          const concentration = next.surface.defaultConcentration
          const defaults = resolveFluidSelectorDefaults({
            clinicalMode,
            name: current.name,
            category,
            concentration,
            profile: next.profile,
            totalBodyWeightKg: tbw,
            mclarenIdealBodyWeightKg: ibw,
            useIdealBodyWeight: false,
          })
          return {
            ...current,
            unit: next.surface.unit,
            route: next.surface.route,
            dose: next.surface.suggestedVolume == null ? "" : String(next.surface.suggestedVolume),
            quickDoses: next.surface.quickValues,
            concentration,
            customConc: "",
            fluidConcentrations: next.surface.concentrationOptions,
            fluidBagMin: next.surface.min,
            fluidBagMax: next.surface.max,
            fluidBagStep: next.surface.step,
            fluidEntryModes: defaults.availableModes,
            fluidEntryMode: keptMode(current.fluidEntryMode, defaults),
            fluidRate: defaults.rate,
            fluidRateHint: defaults.rateHint,
            fluidRateMin: defaults.rateProfile.min,
            fluidRateMax: defaults.rateProfile.max,
            fluidRateStep: defaults.rateProfile.step,
            fluidProfileConflict: next.conflict,
            clinicalRuleKey: next.clinicalRuleKey,
            clinicalRuleVersion: next.clinicalRuleVersion,
            clinicalRuleSourceIds: next.clinicalRuleSourceIds,
          }
        })}
        confirmLabel={isBolus ? copy.fluid.addBolus(Number(fp.fluidBolus) > 0 ? fp.fluidBolus! : null) : fluidEntryMode === "VOLUME" ? copy.fluid.addBag : copy.fluid.startFluid}
        manualEntryOnly={!guidanceEnabled}
        confirmDisabled={fp.fluidProfileConflict || (isBolus ? !(Number(fp.fluidBolus) > 0) : fluidEntryMode === "VOLUME"
          ? !fp.dose
          : !fp.fluidRate || Number(fp.fluidRate) <= 0)}
        onConfirm={onCommit}
      />
    </div>
  )
}
