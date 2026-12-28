"use client"
import { amountWithStrength } from "@lospor/core/entry-detail"
import { tciTargetText } from "@lospor/core/tci"
import { portalHost } from "@/lib/portal-host"
import { useState } from "react"
import { useLocale } from "next-intl"
import { createPortal } from "react-dom"
import type { AgentSegment, TimetableInfusion, TimetableFluid, GasSettingsSegment } from "@/components/IntraopTimetable"
import { calcInfusionTotal, formatInfusionTotal, type WeightBasisMap } from "@/lib/infusion-calc"
import { displayClinicalCode } from "@/lib/clinical-display"
import { currentFluidRate, fluidDeliveredVolumeMl } from "@/lib/fluid-entry-ui"
import { useIntraopUiCopy } from "./ui-copy"
import { serverNow } from "@/lib/intraop-clock"
import type { IntraopAttentionAction } from "@lospor/core/intraop-attention"
import type { IntraopAttentionEntry } from "@/lib/use-intraop-attention"
import { IntraopAttentionPanel } from "./IntraopAttentionPanel"
import { useTciPatient } from "./tci-patient-context"
import type { FluidProductTotal } from "@lospor/core/intraop-totals"
import { FluidTotalsEditor, type OpenFluidTotal } from "./FluidTotalsEditor"
import { EndCaseMissingPart, type EndCaseMissing } from "./EndCaseMissing"

type EndCaseDecision = "discontinue" | "continue" | null

export interface EndCaseModalProps {
  agents: AgentSegment[]
  infusions: TimetableInfusion[]
  fluids: TimetableFluid[]
  /** Every fluid given by that end, stopped ones too, with its total (one row a fluid). */
  fluidTotalsAt?: (endTs: string) => FluidProductTotal[]
  gasSettings?: GasSettingsSegment[]
  weightBasis: WeightBasisMap
  /** The patient's weights: a per-kg total was worked out on 1 kg without them (9.12.3). */
  ibw?: number | null
  tbw?: number | null
  /**
   * Entries after the end, and stops entered ahead still unconfirmed; each
   * is answered before confirming. Core's list (intraop-attention), 9.13.0.
   */
  afterEnd?: IntraopAttentionEntry[]
  onResolveAfterEnd?: (key: string, action: IntraopAttentionAction) => void
  /** The end chosen in the time section (an end that has passed), or null for now: fluids are counted up to it. */
  endAt?: string | null
  /** What the record still lacks, answered or skipped in the same window; a required part keeps Confirm locked. */
  missing?: EndCaseMissing | null
  onDismiss: () => void
  onConfirm: (result: {
    continuedItems: string[]
    infusionTotals: { name: string; total: number; unit: string }[]
    discontinuedAgentCols: number[]
    discontinuedInfusionIds: string[]
    finalizedFluidWithAmounts: { id: string; amount: number; category: string; endTs: string }[]
    discontinuedGasIds: string[]
    /** The totals changed here (null: back to the calculated amount), for everything given up to fluidTotalsAt. */
    fluidTotals: { row: FluidProductTotal; volumeMl: number | null }[]
    fluidTotalsAt: string
    /** 10.8.0: stopped on the record at the end, going on after the case (agent-col, inf-id, fluid-id, gas-id). */
    continuesAfterEnd?: string[]
  }) => void
}

export function EndCaseModal({ agents, infusions, fluids, fluidTotalsAt, gasSettings = [], weightBasis, ibw = null, tbw = null, afterEnd = [], onResolveAfterEnd, endAt = null, missing = null, onDismiss, onConfirm }: EndCaseModalProps) {
  const locale = useLocale()
  const copy = useIntraopUiCopy()
  // A TCI infusion is totalled by its model, for this patient (2026-10-18).
  const tciPatient = useTciPatient()
  const [decisions, setDecisions] = useState<Record<string, EndCaseDecision>>({})
  // Nothing is saved until the case is ended. null: back to the calculated amount.
  const [totalDrafts, setTotalDrafts] = useState<Record<string, number | null>>({})
  // A number in a box still open is on screen, so confirming the end takes it as it stands.
  const [openTotal, setOpenTotal] = useState<OpenFluidTotal | null>(null)
  const openVolume = openTotal?.volumeMl ?? null
  const openInvalid = openVolume != null && (openVolume < 0 || openVolume > 50_000)
  const savedRows = fluidTotalsAt?.(endAt ?? serverNow().toISOString()) ?? []
  const fluidRows = savedRows.map(row => {
    const draft = totalDrafts[row.key]
    return draft === undefined ? row : { ...row, manualMl: draft, countedMl: draft ?? row.calculatedMl }
  })
  const [, askAgain] = useState(0)
  const missingItems = missing?.items(endAt) ?? []

  function setDecision(key: string, val: EndCaseDecision) {
    setDecisions(prev => ({ ...prev, [key]: prev[key] === val ? null : val }))
  }

  const allDecisionsMade = agents.every(agent => decisions[`agent-${agent.startCol}`] != null)
    && infusions.every(infusion => decisions[`inf-${infusion.id}`] != null)
    && fluids.every(fluid => decisions[`fluid-${fluid.id}`] != null)
    && gasSettings.every(gas => decisions[`gas-${gas.id}`] != null)
  // Nothing may remain after the end.
  const runningSettled = allDecisionsMade && !openInvalid && afterEnd.length === 0
  const canConfirm = runningSettled && !missingItems.some(item => item.required)
  const anythingRuns = agents.length > 0 || infusions.length > 0 || fluids.length > 0 || gasSettings.length > 0

  function handleConfirm() {
    if (!canConfirm) return
    const continuedItems: string[] = []
    const infusionTotals: { name: string; total: number; unit: string }[] = []
    const discontinuedAgentCols: number[] = []
    const discontinuedInfusionIds: string[] = []
    const finalizedFluidWithAmounts: { id: string; amount: number; category: string; endTs: string }[] = []
    const discontinuedGasIds: string[] = []
    const continuesAfterEnd: string[] = []
    const fluidName = (name: string) => displayClinicalCode("option:INTRAOP_FLUID", name, locale, { label: name })
    const fluidEndTs = endAt ?? serverNow().toISOString()

    for (const a of agents) {
      const d = decisions[`agent-${a.startCol}`]
      if (d === "continue") continuedItems.push(`${displayClinicalCode("option:INHALATIONAL_AGENT", a.name, locale, { label: a.name })} (${locale === "bg" ? "инхалационен анестетик" : "inhalational agent"})`)
      // 10.8.0: either way the record stops at the end; "continue" marks it as going on after the case.
      if (d === "discontinue" || d === "continue") discontinuedAgentCols.push(a.startCol)
      if (d === "continue") continuesAfterEnd.push(`agent-${a.startCol}`)
    }
    for (const inf of infusions) {
      const d = decisions[`inf-${inf.id}`]
      if (d === "continue") continuedItems.push(`${displayClinicalCode("option:INTRAOP_INFUSION", inf.name, locale, { label: inf.name })}: ${locale === "bg" ? "инфузия" : "infusion"} (${tciTargetText(inf) ?? amountWithStrength(`${inf.rate} ${inf.unit}`, inf.unit, inf.concentration)})`)
      if (d === "continue") continuesAfterEnd.push(`inf-${inf.id}`)
      if (d === "discontinue" || d === "continue") {
        const tot = calcInfusionTotal(inf, ibw, tbw, weightBasis, null, tciPatient)
        infusionTotals.push({ name: inf.name, total: tot.amount, unit: tot.unit })
        discontinuedInfusionIds.push(inf.id)
      }
    }
    for (const f of fluids) {
      const d = decisions[`fluid-${f.id}`]
      const cat = f.category ?? "Crystalloids"
      if (d === "continue") continuedItems.push(
        f.fluidEntryMode === "RATE"
          ? `${fluidName(f.name)} (${currentFluidRate(f) ?? f.rate ?? ""} mL/h)`
          : fluidName(f.name),
      )
      if (d === "continue") continuesAfterEnd.push(`fluid-${f.id}`)
      if (d !== "discontinue" && d !== "continue") continue
      // Worked out for each line, a bag at its size; what went in otherwise is that fluid's total, below.
      const amt = fluidDeliveredVolumeMl(f, fluidEndTs)
      finalizedFluidWithAmounts.push({ id: f.id, amount: amt, category: cat, endTs: fluidEndTs })
    }
    for (const g of gasSettings) {
      const gd = decisions[`gas-${g.id}`]
      if (gd === "discontinue" || gd === "continue") discontinuedGasIds.push(g.id)
      if (gd === "continue") continuesAfterEnd.push(`gas-${g.id}`)
    }
    const drafts = openTotal && openVolume != null && openVolume !== openTotal.row.countedMl ? { ...totalDrafts, [openTotal.row.key]: openVolume } : totalDrafts
    const fluidTotals = savedRows.flatMap(row => drafts[row.key] === undefined ? [] : [{ row, volumeMl: drafts[row.key]! }])
    onConfirm({ fluidTotals, fluidTotalsAt: fluidEndTs, continuedItems, infusionTotals, discontinuedAgentCols, discontinuedInfusionIds, finalizedFluidWithAmounts, discontinuedGasIds, continuesAfterEnd })
  }

  const pillBase = "text-xs px-2.5 py-1 rounded-full border font-semibold transition-colors"

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50"
      onClick={e => { if (e.target === e.currentTarget) onDismiss() }}>
      <div className="bg-white dark:bg-[#1e1e1e] rounded-2xl shadow-2xl p-6 w-full max-w-md mx-4 max-h-[80vh] overflow-y-auto">
        <div className="mb-4">
          <h2 className="text-base font-bold text-slate-800 dark:text-slate-100">{copy.endCase.title}</h2>
        </div>

        {(anythingRuns || afterEnd.length > 0) && (
          <div data-testid="end-case-running">
            <h3 className="text-sm font-bold text-slate-700 dark:text-slate-200">{copy.endCase.running}</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{copy.endCase.instruction}</p>
          </div>
        )}

        {!anythingRuns && canConfirm && (
          <p className="text-sm text-slate-400 py-4 text-center">{copy.endCase.ready}</p>
        )}

        {agents.map(a => {
          const key = `agent-${a.startCol}`
          const d = decisions[key]
          return (
            <div key={a.startCol} className="flex flex-wrap items-center justify-between gap-2 py-3 border-b border-slate-100 dark:border-[#2e2e2e]">
              <div>
                <span className="text-sm font-semibold text-purple-700 dark:text-purple-300">{displayClinicalCode("option:INHALATIONAL_AGENT", a.name, locale, { label: a.name })}</span>
                <span className="ml-2 text-xs text-slate-400">{copy.inhalationalTag}</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button type="button" onClick={() => setDecision(key, "discontinue")}
                  className={`${pillBase} ${d === "discontinue" ? "bg-red-500 text-white border-red-500" : "border-red-300 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20"}`}>
                  {copy.discontinue}
                </button>
                <button type="button" onClick={() => setDecision(key, "continue")}
                  className={`${pillBase} ${d === "continue" ? "bg-emerald-500 text-white border-emerald-500" : "border-emerald-300 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-900/20"}`}>
                  {copy.endCase.continuePostop}
                </button>
              </div>
            </div>
          )
        })}

        {infusions.map(inf => {
          const key = `inf-${inf.id}`
          const d = decisions[key]
          const tot = d === "discontinue" ? calcInfusionTotal(inf, ibw, tbw, weightBasis, null, tciPatient) : null
          return (
            <div key={inf.id} className="py-3 border-b border-slate-100 dark:border-[#2e2e2e] space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-sm font-semibold" style={{ color: inf.color }}>{displayClinicalCode("option:INTRAOP_INFUSION", inf.name, locale, { label: inf.name })}</span>
                  <span className="ml-2 text-xs text-slate-400">{inf.rate} {inf.unit}</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button type="button" onClick={() => setDecision(key, "discontinue")}
                    className={`${pillBase} ${d === "discontinue" ? "bg-red-500 text-white border-red-500" : "border-red-300 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20"}`}>
                    {copy.discontinue}
                  </button>
                  <button type="button" onClick={() => setDecision(key, "continue")}
                    className={`${pillBase} ${d === "continue" ? "bg-emerald-500 text-white border-emerald-500" : "border-emerald-300 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-900/20"}`}>
                    {copy.endCase.continuePostop}
                  </button>
                </div>
              </div>
              {tot && (
                <p className="text-xs text-slate-500 dark:text-slate-400 pl-0.5">
                  {copy.endCase.estimatedTotal} <span className="font-semibold">{formatInfusionTotal(tot)}</span>
                </p>
              )}
            </div>
          )
        })}

        {fluids.map(f => {
          const key = `fluid-${f.id}`
          const d = decisions[key]
          const isRate = f.fluidEntryMode === "RATE"
          const currentRate = currentFluidRate(f)
          return (
            <div key={f.id} className="py-3 border-b border-slate-100 dark:border-[#2e2e2e] space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-sm font-semibold" style={{ color: f.color }}>{displayClinicalCode("option:INTRAOP_FLUID", f.name, locale, { label: f.name })}</span>
                  <span className="ml-2 text-xs text-slate-400">{displayClinicalCode("optionGroup", f.category ?? "Other", locale, { label: f.category ?? "Other" })}</span>
                  {isRate && <span className="ml-2 text-xs font-semibold text-cyan-600 dark:text-cyan-400">{currentRate ?? f.rate ?? ""} mL/h</span>}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button type="button" onClick={() => setDecision(key, "discontinue")}
                    className={`${pillBase} ${d === "discontinue" ? "bg-red-500 text-white border-red-500" : "border-red-300 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20"}`}>
                    {copy.discontinue}
                  </button>
                  <button type="button" onClick={() => setDecision(key, "continue")}
                    className={`${pillBase} ${d === "continue" ? "bg-emerald-500 text-white border-emerald-500" : "border-emerald-300 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-900/20"}`}>
                    {copy.endCase.continuePostop}
                  </button>
                </div>
              </div>
            </div>
          )
        })}

        {gasSettings.map(g => {
          const key = `gas-${g.id}`
          const d = decisions[key]
          return (
            <div key={g.id} className="flex flex-wrap items-center justify-between gap-2 py-3 border-b border-slate-100 dark:border-[#2e2e2e]">
              <div>
                <span className="text-sm font-semibold text-indigo-700 dark:text-indigo-300">{copy.endCase.gasSettings}</span>
                <span className="ml-2 text-xs text-slate-400">FGF {g.fgf}L/min · FiO2 {g.fio2}%</span>
              </div>
              <button type="button" onClick={() => setDecision(key, "discontinue")}
                className={`${pillBase} ${d === "discontinue" ? "bg-red-500 text-white border-red-500" : "border-red-300 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20"}`}>
                {copy.discontinue}
              </button>
            </div>
          )
        })}

        <FluidTotalsEditor rows={fluidRows} onDraft={setOpenTotal} onSet={(row, volumeMl) => setTotalDrafts(current => ({ ...current, [row.key]: volumeMl }))} />
        {afterEnd.length > 0 && <IntraopAttentionPanel entries={afterEnd} onAnswer={onResolveAfterEnd} endCase />}
        {openInvalid && <p role="alert" data-testid="end-case-total-invalid" className="pt-3 text-right text-xs text-red-600 dark:text-red-400">{copy.endCase.totalInvalid}</p>}
        {(!allDecisionsMade || afterEnd.length > 0) && anythingRuns && (
          <p className="pt-3 text-right text-xs text-amber-600 dark:text-amber-400">
            {copy.endCase.incomplete}
          </p>
        )}
        {missing && <EndCaseMissingPart missing={missing} items={missingItems} onChanged={() => askAgain(count => count + 1)} onLeave={onDismiss} />}
        <div className="flex justify-end gap-2 pt-4">
          <button type="button" onClick={onDismiss}
            className="text-sm px-4 py-2 rounded-lg border border-slate-200 dark:border-[#3a3a3a] text-slate-500 hover:bg-slate-50 dark:hover:bg-[#2a2a2a] transition-colors">
            {copy.cancel}
          </button>
          <button type="button" onClick={handleConfirm} disabled={!canConfirm}
            className="text-sm px-4 py-2 rounded-lg bg-red-500 text-white font-semibold hover:bg-red-600 transition-colors disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-red-500">
            {copy.endCase.confirm}
          </button>
        </div>
      </div>
    </div>,
    portalHost()
  )
}
