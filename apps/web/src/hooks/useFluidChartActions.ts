import { useState, type RefObject } from "react"
import type { TimetableData, TimetableFluid } from "@/components/IntraopTimetable"
import type { FConflictAnchor, FluidConflict, PendingFluidEntry } from "@/components/intraop/timetable-types"
import { hangingBagOf } from "@lospor/core/intraop-fluids"
import { fluidDeliveredVolumeMl } from "@/lib/fluid-entry-ui"
import { serverNow } from "@/lib/intraop-clock"
import { clinicalProvenance } from "@/lib/intraop-provenance"

/**
 * Starting, re-rating and stopping fluids on the chart, and the conflict popover
 * shown when a second fluid of the same kind starts while one is still running.
 * The popover only renders and reports which button was pressed; every change to
 * the chart happens here, where the data lives.
 */
export function useFluidChartActions({ dataRef, onChangeRef, nowCol, tsForCol, uid, getFluidCategory, displayFluidName = name => name }: {
  dataRef: RefObject<TimetableData>
  onChangeRef: RefObject<(d: TimetableData) => void>
  nowCol: number | null
  tsForCol: (col: number) => string | null
  uid: () => string
  getFluidCategory: (name: string) => string
  displayFluidName?: (name: string) => string
}) {
  const [fluidConflict, setFluidConflict] = useState<FluidConflict | null>(null)

  function fluidActionTimestamp(col: number): string {
    const currentTimestamp = serverNow().toISOString()
    return nowCol != null && col === nowCol
      ? currentTimestamp
      : tsForCol(col) ?? currentTimestamp
  }

  function createFluidEntry(pending: PendingFluidEntry, col: number): TimetableFluid {
    return {
      id: `${pending.name}-${col}-${uid()}`,
      name: pending.name,
      category: pending.category,
      color: pending.color,
      startCol: col,
      endCol: col,
      startTs: fluidActionTimestamp(col),
      fluidEntryMode: pending.fluidEntryMode,
      volume: pending.volume,
      ...(pending.bagVolumeMl != null ? { bagVolumeMl: pending.bagVolumeMl } : {}),
      ...(pending.rate != null ? { rate: pending.rate, unit: pending.unit ?? "mL/h" } : {}),
      ...(pending.concentration ? { concentration: pending.concentration } : {}),
      ...(pending.suggestion ? { suggestion: pending.suggestion } : {}),
      ...clinicalProvenance(pending),
    }
  }

  function addFluidDirect(
    pending: PendingFluidEntry,
    col: number,
    updateExisting: (fluids: TimetableFluid[]) => TimetableFluid[] = fluids => fluids,
  ) {
    const fluid = createFluidEntry(pending, col)
    const d = dataRef.current
    onChangeRef.current({
      ...d,
      fluids: [...updateExisting(d.fluids ?? []), fluid],
    })
  }

  function checkFluidConflict(pending: PendingFluidEntry, col: number, anchor: FConflictAnchor): boolean {
    const cat = pending.category
    const existing = (dataRef.current.fluids ?? []).find(f =>
      !f.bolus && (f.category ?? getFluidCategory(f.name)) === cat && f.startCol <= col && f.endCol >= col
    )
    if (!existing) return false
    setFluidConflict({
      phase: "choose",
      pending,
      newCol: col,
      existingId: existing.id,
      existingName: existing.name,
      anchor,
    })
    return true
  }

  /** A bolus is saved whole, in its own cell: nothing starts, stops or changes its rate. */
  function saveBolus(pending: PendingFluidEntry, col: number, fromRunningBag: boolean) {
    const d = dataRef.current
    onChangeRef.current({ ...d, fluids: [...(d.fluids ?? []), {
      ...createFluidEntry(pending, col), bolus: true, stopped: true, ...(fromRunningBag ? { fromRunningBag: true } : {}),
    }] })
  }

  /** Only a bag of this same fluid is asked about: a bolus from it must not count twice. */
  function addFluidBolus(pending: PendingFluidEntry, col: number, anchor: FConflictAnchor) {
    const hanging = (dataRef.current.fluids ?? []).filter(fluid => !fluid.stopped && !fluid.planned && !fluid.bolus)
    const bag = hangingBagOf(hanging, { name: pending.name, concentration: pending.concentration }, fluidActionTimestamp(col))
    if (!bag) { saveBolus(pending, col, false); return }
    setFluidConflict({ phase: "same_bag", pending, newCol: col, existingId: bag.id, existingName: displayFluidName(bag.name), existingVolumeMl: bag.bagVolumeMl ?? (Number(bag.volume) || 0), anchor })
  }

  function fluidConflictSameBag(fromRunningBag: boolean) {
    if (fluidConflict?.phase !== "same_bag") return
    saveBolus(fluidConflict.pending, fluidConflict.newCol, fromRunningBag)
    setFluidConflict(null)
  }

  /** The corrected volume of a bolus. */
  function setFluidBolusVolume(id: string, volumeMl: number) {
    const ml = Math.round(volumeMl)
    if (!Number.isFinite(ml) || ml <= 0) return
    const d = dataRef.current
    onChangeRef.current({ ...d, fluids: (d.fluids ?? []).map(item => item.id === id && item.bolus ? { ...item, bagVolumeMl: ml, volume: String(ml) } : item) })
  }

  /**
   * A fluid's rate, changed in a cell (10.8.0, the rule every kind follows): in the cell it started in it
   * replaces the start's own rate, in a cell with a change it replaces that change, elsewhere it is a new
   * change. Without a cell (the strip's own click) it is a change now, as before.
   */
  function applyFluidRateChange(id: string, rate: number, atCol?: number) {
    if (!Number.isFinite(rate) || rate <= 0) return
    const d = dataRef.current
    const fluid = (d.fluids ?? []).find(item => item.id === id)
    if (!fluid || fluid.fluidEntryMode !== "RATE") return
    const col = atCol ?? Math.max(fluid.startCol, nowCol ?? fluid.endCol)
    const ts = atCol != null && atCol !== nowCol ? tsForCol(atCol) ?? serverNow().toISOString() : serverNow().toISOString()
    const withRate = (item: typeof fluid) => {
      if (col <= item.startCol) return { ...item, rate }
      const changes = (item.rateChanges ?? []).filter(change => change.col !== col)
      return { ...item, endCol: Math.max(item.endCol, col), rateChanges: [...changes, { col, ts, rate, unit: "mL/h" }].sort((a, b) => a.col - b.col) }
    }
    onChangeRef.current({ ...d, fluids: (d.fluids ?? []).map(item => item.id === id ? withRate(item) : item) })
  }

  function finalizedFluid(
    fluid: TimetableFluid,
    administeredVolumeMl: number,
    endTs: string,
    endCol: number,
  ): TimetableFluid {
    const actualVolumeMl = Math.max(0, Math.round(administeredVolumeMl))
    return {
      ...fluid,
      endCol: Math.max(fluid.startCol, endCol),
      endTs,
      stopped: true,
      administeredVolumeMl: actualVolumeMl,
      volume: String(actualVolumeMl),
    }
  }

  function fluidConflictRunInParallel() {
    if (!fluidConflict) return
    addFluidDirect(fluidConflict.pending, fluidConflict.newCol)
    setFluidConflict(null)
  }

  function fluidConflictStopExisting() {
    const existing = (dataRef.current.fluids ?? []).find(fluid => fluid.id === fluidConflict?.existingId)
    // A rate line's delivered volume can be computed, so offer it rather than
    // asking a question the chart can already answer.
    if (existing?.fluidEntryMode === "RATE") {
      const endTs = fluidActionTimestamp(fluidConflict!.newCol)
      setFluidConflict(fc => fc ? {
        ...fc,
        phase: "volume",
        volInput: String(fluidDeliveredVolumeMl(existing, endTs)),
      } as FluidConflict : null)
      return
    }
    setFluidConflict(fc => fc ? { ...fc, phase: "finished" } as FluidConflict : null)
  }

  function finishExistingFluidAndStart(actualVolumeMl: number) {
    if (!fluidConflict) return
    const d = dataRef.current
    const existing = (d.fluids ?? []).find(fluid => fluid.id === fluidConflict.existingId)
    if (!existing) return
    const endTs = fluidActionTimestamp(fluidConflict.newCol)
    // It ends in the column the new one starts in: the saved end takes its time from the column, so one column earlier
    // left minutes without a fluid that never were (10.19.2).
    const endCol = Math.max(existing.startCol, fluidConflict.newCol)
    const nextFluid = createFluidEntry(fluidConflict.pending, fluidConflict.newCol)
    onChangeRef.current({
      ...d,
      fluids: [
        ...(d.fluids ?? []).map(fluid => fluid.id === existing.id
          ? finalizedFluid(fluid, actualVolumeMl, endTs, endCol)
          : fluid),
        nextFluid,
      ],
    })
    setFluidConflict(null)
  }

  function fluidConflictFinishedAnswer(fullyInfused: boolean) {
    if (!fluidConflict) return
    if (fullyInfused) {
      const existing = (dataRef.current.fluids ?? []).find(fluid => fluid.id === fluidConflict.existingId)
      const fullVolume = Number(existing?.bagVolumeMl ?? existing?.volume) || 0
      finishExistingFluidAndStart(fullVolume)
      return
    }
    setFluidConflict(fc => fc ? { ...fc, phase: "volume", volInput: "" } as FluidConflict : null)
  }

  function fluidConflictConfirmVolume() {
    if (!fluidConflict || fluidConflict.phase !== "volume") return
    finishExistingFluidAndStart(Number(fluidConflict.volInput) || 0)
  }

  function stopFluid(id: string, administeredVolumeMl: number) {
    const d = dataRef.current
    const fluid = (d.fluids ?? []).find(item => item.id === id)
    if (!fluid) return
    const endTs = serverNow().toISOString()
    const endCol = Math.max(fluid.startCol, nowCol ?? fluid.endCol)
    onChangeRef.current({
      ...d,
      fluids: (d.fluids ?? []).map(item => item.id === id
        ? finalizedFluid(item, administeredVolumeMl, endTs, endCol)
        : item),
    })
  }

  return {
    fluidConflict, setFluidConflict, fluidActionTimestamp, addFluidDirect, checkFluidConflict, applyFluidRateChange, finalizedFluid,
    addFluidBolus, fluidConflictSameBag, setFluidBolusVolume,
    fluidConflictRunInParallel, fluidConflictStopExisting, fluidConflictFinishedAnswer, fluidConflictConfirmVolume, stopFluid,
  }
}
