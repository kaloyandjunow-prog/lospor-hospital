"use client"
import { Controller, type Control, type UseFormWatch } from "react-hook-form"
import { SectionCard } from "@/components/forms/shared/SectionCard"
import { Label } from "@/components/ui/label"
import { VolumeStepper } from "@/components/VolumeStepper"
import type { IntraopFormFields } from "@/components/forms/IntraopForm"
import type { FluidProductTotal } from "@lospor/core/intraop-totals"
import type { LiveFluidTotals } from "@/components/forms/intraop-form/useLiveFluidTotals"
import { FluidTotalsEditor } from "@/components/intraop/FluidTotalsEditor"
import { DrugsFluidTotalsHybrid } from "@/components/forms/sections/DrugsFluidTotalsHybrid"

export type DrugTotals = {
  bolusList: { name: string; concentration?: string; total: number; unit: string; count: number; mgTotal: number | null }[]
  infusionList: { name: string; total: number; unit: string; display: string; mgTotal: number | null; weightUsed: number | null; weightBasis: "IBW" | "TBW" | "none" | null; volumeMl?: number | null
    tci?: { calculated: number | null; pump: number | null; unavailable?: "patient" | "model"; pumpNeedsStrength?: true } }[]
  weightNote: string | null
}

export type DrugsFluidTotalsProps = {
  /** Part of these totals is not yet on the server: "≈"; the numbers are unchanged (9.13.0). */
  provisional?: boolean
  t: (key: string, values?: Record<string, string | number>) => string
  control: Control<IntraopFormFields>
  watch: UseFormWatch<IntraopFormFields>
  liveDrugTotals: DrugTotals
  liveFluidTotals?: LiveFluidTotals | null
  /** A fluid's total entered by hand; null goes back to the calculated one. Absent while the case is only watched. */
  onSetFluidTotal?: (row: FluidProductTotal, volumeMl: number | null) => void
  screen?: "smart" | "legacy"
}

export function DrugsFluidTotalsSection(props: DrugsFluidTotalsProps) {
  if (props.screen !== "legacy") return <DrugsFluidTotalsHybrid {...props} />
  return <LegacyDrugsFluidTotalsSection {...props} />
}

function LegacyDrugsFluidTotalsSection({ t, control, watch, liveDrugTotals, liveFluidTotals, onSetFluidTotal, provisional = false }: DrugsFluidTotalsProps) {
  const fluidValue = (field: "crystalloidsMl" | "colloidsMl" | "bloodMl" | "infusionsMl") => liveFluidTotals?.[field] ?? watch(field)
  return (
    <SectionCard title={t("intraop.fluidsSection")} collapsible defaultCollapsed
      badge={(() => { const n = liveDrugTotals.bolusList.length + liveDrugTotals.infusionList.length; return n ? t("intraop.totals.drugCount", { count: n }) : undefined })()}>

      <p className="text-xs text-slate-400 -mt-1">{t("intraop.totals.description")}</p>

      {/* Infusion totals */}
      {liveDrugTotals.infusionList.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-xs font-semibold uppercase tracking-wide text-violet-500 dark:text-violet-400">{provisional ? "≈ " : ""}{t("intraop.totals.infusions")}</p>
          {liveDrugTotals.infusionList.map(row => (
            <div key={row.name} className="flex items-center gap-2 text-sm">
              <span className="font-medium text-slate-700 dark:text-slate-200 w-44 truncate">{row.name}</span>
              <span className="font-mono text-slate-600 dark:text-slate-300">
                {row.total} {row.unit}
                {row.weightUsed != null && <span className="text-xs text-slate-400 ml-1">†</span>}
              </span>
              {row.mgTotal !== null && (
                <span className="text-xs text-slate-400 dark:text-slate-500">({row.mgTotal} mg)</span>
              )}
              {row.volumeMl != null && <span className="text-xs text-slate-400 dark:text-slate-500">· {row.volumeMl} mL</span>}
              {row.tci && (
                <span data-testid="tci-total-note" className="text-xs text-slate-400 dark:text-slate-500">
                  {row.tci.pump != null
                    ? t("intraop.totals.tciPump", { calculated: row.tci.calculated ?? "—", unit: row.unit })
                    : row.tci.pumpNeedsStrength ? t("intraop.totals.tciPumpNeedsStrength")
                    : row.tci.calculated != null ? t("intraop.totals.tciCalculated") : t(row.tci.unavailable === "patient" ? "intraop.totals.tciNeedsPatient" : "intraop.totals.tciModelUnusable")}
                </span>
              )}
            </div>
          ))}
          {liveDrugTotals.weightNote && (
            <p className="text-xs text-slate-400 dark:text-slate-500 italic mt-1">{liveDrugTotals.weightNote}</p>
          )}
        </div>
      )}

      {/* Bolus drug totals */}
      {liveDrugTotals.bolusList.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-xs font-semibold uppercase tracking-wide text-violet-500 dark:text-violet-400">{provisional ? "≈ " : ""}{t("intraop.totals.bolusDrugs")}</p>
          {liveDrugTotals.bolusList.map(row => (
            <div key={`${row.name}-${row.unit}-${row.concentration ?? ""}`} className="flex items-center gap-2 text-sm">
              <span className="font-medium text-slate-700 dark:text-slate-200 w-44 truncate">{row.name}{row.concentration ? ` ${row.concentration}` : ""}</span>
              <span className="font-mono text-slate-600 dark:text-slate-300">{row.total} {row.unit}</span>
              {row.count > 1 && <span className="text-xs text-slate-400">({t("intraop.totals.doseCount", { count: row.count })})</span>}
            </div>
          ))}
        </div>
      )}

      {/* Fluid balance */}
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-teal-500 dark:text-teal-400 mb-2">{t("intraop.totals.fluidBalance")}</p>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
          {([
            { label: t("intraop.crystalloids"), field: "crystalloidsMl" as const },
            { label: t("intraop.colloids"),     field: "colloidsMl"     as const },
            { label: t("intraop.bloodTransfusion"), field: "bloodMl"   as const },
            { label: t("intraop.drugInfusions"), field: "infusionsMl" as const },
          ] as const).map(({ label, field }) => (
            <div key={field} className="space-y-1">
              <Label>{label}</Label>
              <div className="flex h-9 items-center rounded-md border border-slate-100 dark:border-[#2e2e2e] bg-slate-50 dark:bg-[#1e1e1e] px-3 text-sm font-medium text-slate-700 dark:text-slate-200">
                {fluidValue(field) ? `${fluidValue(field)} mL` : <span className="text-slate-400">0 mL</span>}
              </div>
            </div>
          ))}
          <div className="space-y-1">
            <Label>{t("intraop.totalIn")}</Label>
            <div className="flex h-9 items-center rounded-md border border-slate-100 dark:border-[#2e2e2e] bg-slate-50 dark:bg-[#1e1e1e] px-3 text-sm font-semibold text-slate-800 dark:text-slate-100">
              {(["crystalloidsMl", "colloidsMl", "bloodMl", "infusionsMl"] as const).reduce((sum, field) => sum + (Number(fluidValue(field)) || 0), 0)} mL
            </div>
          </div>
          {watch("urinaryCatheter") && (
            <div className="space-y-1 sm:col-span-3">
              <Label>{t("intraop.urineOutput")}</Label>
              <Controller name="urineMl" control={control} render={({ field }) => <VolumeStepper field="urineMl" value={field.value} onChange={field.onChange} />} />
            </div>
          )}
          <div className="sm:col-span-3"><FluidTotalsEditor rows={liveFluidTotals?.rows ?? []} onSet={onSetFluidTotal} /></div>
          <div className="space-y-1 sm:col-span-3">
            <Label>{t("intraop.bloodLoss")}</Label>
            {/* Optional, and never a finalisation gate. onChange coalesces the
                stepper's cleared `undefined` to null so the clear reaches the
                server: left as undefined it would be dropped from the patch and
                the previous figure would silently stand. */}
            <Controller name="bloodLossMl" control={control} render={({ field }) => (
              <VolumeStepper field="bloodLossMl" value={field.value} onChange={v => field.onChange(v ?? null)} />
            )} />
          </div>
        </div>
      </div>
    </SectionCard>
  )
}
