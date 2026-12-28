// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react"
import { calculateDeliveredFluidTotals, fluidProductTotals } from "@lospor/core/intraop-totals"
import { describe, expect, it, vi } from "vitest"
import type { PendingFluidEntry } from "@/components/intraop/timetable-types"
import type { TimetableData } from "@/components/IntraopTimetable"
import { withFluidTotal } from "@/lib/fluid-total-edit"
import { useFluidChartActions } from "./useFluidChartActions"

const NOW = "2026-12-27T10:00:00.000Z"
const running = (over: object) => ({ id: "f1", name: "Ringer", category: "Crystalloids", color: "#06b6d4", startCol: 0, endCol: 12, startTs: "2026-12-27T09:00:00.000Z", volume: "0", ...over })
const pending = (over: Partial<PendingFluidEntry> = {}): PendingFluidEntry => ({ name: "Ringer", category: "Crystalloids", color: "#06b6d4", fluidEntryMode: "VOLUME", volume: "100", bagVolumeMl: 100, ...over })
const anchor = { top: 0, bottom: 0, left: 0, right: 0, width: 0 }

function setup(fluids: object[]) {
  const dataRef = { current: { fluids } as unknown as TimetableData }
  const onChange = vi.fn((next: TimetableData) => { dataRef.current = next })
  const hook = renderHook(() => useFluidChartActions({
    dataRef, onChangeRef: { current: onChange }, nowCol: 20, tsForCol: () => NOW, uid: () => "new", getFluidCategory: () => "Crystalloids",
  } as never))
  return { hook, onChange, dataRef, crystalloids: () => calculateDeliveredFluidTotals(dataRef.current.fluids, NOW, [], null, dataRef.current.fluidTotals).crystalloids }
}

describe("a fluid bolus", () => {
  it("is added to a fluid running at a rate, without a question and without touching its rate", () => {
    const { hook, dataRef, crystalloids } = setup([running({ fluidEntryMode: "RATE", rate: 120, unit: "mL/h" })])
    act(() => hook.result.current.addFluidBolus(pending(), 11, anchor))
    expect(hook.result.current.fluidConflict).toBeNull()
    expect(dataRef.current.fluids![0]).toMatchObject({ id: "f1", rate: 120 })
    expect(dataRef.current.fluids![0].stopped).toBeFalsy()
    expect(dataRef.current.fluids![1]).toMatchObject({ bolus: true, stopped: true, startCol: 11, endCol: 11, bagVolumeMl: 100 })
    expect(crystalloids()).toBe(220)
  })

  it("asks about the bag of the same fluid, and one from that bag is not counted twice", () => {
    const { hook, onChange, dataRef, crystalloids } = setup([running({ fluidEntryMode: "VOLUME", volume: "500", bagVolumeMl: 500 })])
    act(() => hook.result.current.addFluidBolus(pending(), 11, anchor))
    expect(onChange).not.toHaveBeenCalled()
    expect(hook.result.current.fluidConflict).toMatchObject({ phase: "same_bag", existingVolumeMl: 500 })
    act(() => hook.result.current.fluidConflictSameBag(true))
    expect(dataRef.current.fluids![1]).toMatchObject({ bolus: true, fromRunningBag: true })
    expect(crystalloids()).toBe(500)
  })

  it("on top of the bag counts, and another fluid's bag is not asked about", () => {
    const same = setup([running({ fluidEntryMode: "VOLUME", volume: "500", bagVolumeMl: 500 })])
    act(() => same.hook.result.current.addFluidBolus(pending(), 11, anchor))
    act(() => same.hook.result.current.fluidConflictSameBag(false))
    expect(same.crystalloids()).toBe(600)

    const other = setup([running({ name: "Saline", fluidEntryMode: "VOLUME", volume: "500", bagVolumeMl: 500 })])
    act(() => other.hook.result.current.addFluidBolus(pending(), 11, anchor))
    expect(other.hook.result.current.fluidConflict).toBeNull()
    expect(other.crystalloids()).toBe(600)
  })

  it("has its volume corrected, never to nothing", () => {
    const { hook, dataRef } = setup([])
    act(() => hook.result.current.addFluidBolus(pending(), 11, anchor))
    act(() => hook.result.current.setFluidBolusVolume(dataRef.current.fluids![0].id, 250))
    expect(dataRef.current.fluids![0]).toMatchObject({ bagVolumeMl: 250, volume: "250" })
    act(() => hook.result.current.setFluidBolusVolume(dataRef.current.fluids![0].id, 0))
    expect(dataRef.current.fluids![0]).toMatchObject({ bagVolumeMl: 250 })
  })
})

describe("one bag after another", () => {
  it("ends the first in the column the second starts in, with no gap between them", () => {
    const { hook, dataRef } = setup([running({ endCol: 20, fluidEntryMode: "VOLUME", volume: "500", bagVolumeMl: 500 })])
    act(() => hook.result.current.setFluidConflict({ phase: "finished", pending: pending({ volume: "500", bagVolumeMl: 500 }), newCol: 20, existingId: "f1", anchor } as never))
    act(() => hook.result.current.fluidConflictFinishedAnswer(true))
    const [first, second] = dataRef.current.fluids!
    expect(first).toMatchObject({ stopped: true, endCol: 20, administeredVolumeMl: 500 })
    expect(second).toMatchObject({ startCol: 20 })
  })
})

describe("a total entered by hand on the chart", () => {
  it("replaces one fluid's own total, one for each fluid, and null goes back to the calculated amount", () => {
    let data = { fluids: [
      running({ fluidEntryMode: "VOLUME", volume: "500", bagVolumeMl: 500 }),
      running({ id: "f2", fluidEntryMode: "VOLUME", volume: "500", bagVolumeMl: 500 }),
      running({ id: "f3", name: "Saline", fluidEntryMode: "VOLUME", volume: "250", bagVolumeMl: 250 }),
    ] } as unknown as TimetableData
    const sum = () => calculateDeliveredFluidTotals(data.fluids, NOW, [], null, data.fluidTotals).crystalloids
    const ringer = () => fluidProductTotals(data, NOW).find(row => row.name === "Ringer")!
    expect(fluidProductTotals(data, NOW)).toHaveLength(2)
    data = withFluidTotal(data, ringer(), 700, NOW)
    data = withFluidTotal(data, ringer(), 800, NOW)
    expect(data.fluidTotals).toHaveLength(1)
    expect(sum()).toBe(1050)
    data = withFluidTotal(data, ringer(), null, NOW)
    expect(sum()).toBe(1250)
  })
})
