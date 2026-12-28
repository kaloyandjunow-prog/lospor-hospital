// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type { LogEvent } from "@/types/timetable"

const pending = vi.fn(async () => 0)
const confirmed = vi.fn((): Record<string, unknown> | null => null)
const confirmFields = vi.fn()
const toForm = vi.fn()
vi.mock("@/lib/autosave-manager", () => ({
  sectionValuesFromServer: (detail: unknown) => toForm(detail),
  autosaveManager: {
    getRevision: () => 1, confirmedAt: () => confirmed(), confirmFields: (...args: unknown[]) => confirmFields(...args),
    refreshPending: () => pending(),
    runExclusive: <T,>(_caseId: string, operation: () => Promise<T>) => operation(),
  },
}))

import { pullOnce } from "./useLiveEventLogPull"
import { CHART_QUIET_MS, INTRAOP_REMOTE_LOG_EVENT, chartLooksBusy, chartOverlayOpen, resetChartActivityForTests } from "@/lib/chart-live-pull"
import { useTimetableHistory } from "@/components/intraop/useTimetableHistory"

const mine = { id: "mine", ts: "2026-12-12T08:30:00.000Z", type: "drug", name: "Propofol" } as unknown as LogEvent
const hers = { id: "hers", ts: "2026-12-12T08:50:00.000Z", type: "drug", name: "Ondansetron" } as unknown as LogEvent

function serve(log: LogEvent[], during?: () => void) {
  vi.stubGlobal("fetch", vi.fn(async () => {
    during?.()
    return new Response(JSON.stringify({ intraop: { keyEvents: { log } } }), { status: 200 })
  }))
}

describe("the web chart taking in a colleague's entries", () => {
  beforeEach(() => {
    resetChartActivityForTests()
    pending.mockResolvedValue(0)
    document.body.innerHTML = ""
  })
  afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers() })

  it("takes them in on a quiet screen and says so", async () => {
    serve([mine, hers])
    const logRef = { current: [mine] }
    const setEventLog = vi.fn()
    const heard = vi.fn()
    window.addEventListener(INTRAOP_REMOTE_LOG_EVENT, heard)
    await expect(pullOnce("c1", logRef, setEventLog)).resolves.toBe("done")
    expect(setEventLog).toHaveBeenCalledWith([mine, hers])
    expect(logRef.current).toEqual([mine, hers])
    expect(heard).toHaveBeenCalledTimes(1)
    window.removeEventListener(INTRAOP_REMOTE_LOG_EVENT, heard)
  })

  it("takes the end of a case ended, or resumed, on another device (10.18.0)", async () => {
    const answer = (endedAt: string | null) => vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({
      intraop: { startedAt: "2026-12-12T08:00:00.000Z", endedAt, timezone: "UTC", keyEvents: { log: [mine] } },
    }), { status: 200 })))
    confirmed.mockReturnValue({ endedAt: null })
    answer("2026-12-12T09:30:00.000Z")
    await pullOnce("c1", { current: [mine] }, vi.fn())
    expect(toForm).toHaveBeenLastCalledWith({ caseId: "c1", section: "intraop", values: { endTime: "09:30", endedAt: "2026-12-12T09:30:00.000Z", endTimeNextDay: false } })
    expect(confirmFields).toHaveBeenCalledTimes(1)

    confirmed.mockReturnValue({ endedAt: "2026-12-12T09:30:00.000Z" })
    await pullOnce("c1", { current: [mine] }, vi.fn())
    expect(toForm).toHaveBeenCalledTimes(1)

    answer(null)
    await pullOnce("c1", { current: [mine] }, vi.fn())
    expect(toForm).toHaveBeenLastCalledWith({ caseId: "c1", section: "intraop", values: { endTime: "", endedAt: null, endTimeNextDay: false } })
  })

  it("waits while something of this screen is still to be saved", async () => {
    serve([mine, hers])
    pending.mockResolvedValue(1)
    const setEventLog = vi.fn()
    await expect(pullOnce("c1", { current: [mine] }, setEventLog)).resolves.toBe("busy")
    expect(setEventLog).not.toHaveBeenCalled()
    expect(fetch).not.toHaveBeenCalled()
  })

  it("drops the read when an edit of this screen landed meanwhile", async () => {
    const logRef = { current: [mine] }
    serve([mine, hers], () => { logRef.current = [mine, { ...mine, id: "new" }] })
    const setEventLog = vi.fn()
    await expect(pullOnce("c1", logRef, setEventLog)).resolves.toBe("busy")
    expect(setEventLog).not.toHaveBeenCalled()
  })

  it("waits while a popup is open or the screen was just used", async () => {
    serve([mine, hers])
    const popup = document.createElement("div")
    popup.style.position = "fixed"
    popup.getBoundingClientRect = () => ({ width: window.innerWidth, height: window.innerHeight } as DOMRect) // the dismiss layer
    document.body.appendChild(popup)
    expect(chartOverlayOpen()).toBe(true)
    const setEventLog = vi.fn()
    await expect(pullOnce("c1", { current: [mine] }, setEventLog)).resolves.toBe("busy")
    popup.remove()
    expect(chartOverlayOpen()).toBe(false)

    // A standing bar, a corner widget or a toast is not a popup; a dialog or menu is, whatever its size.
    const bar = document.createElement("div")
    bar.style.position = "fixed"
    bar.getBoundingClientRect = () => ({ width: window.innerWidth, height: 40 } as DOMRect)
    document.body.appendChild(bar)
    expect(chartOverlayOpen()).toBe(false)
    bar.setAttribute("role", "dialog")
    expect(chartOverlayOpen()).toBe(true)
    bar.remove()

    window.dispatchEvent(new Event("keydown"))
    expect(chartLooksBusy()).toBe(true)
    expect(chartLooksBusy(Date.now() + CHART_QUIET_MS + 1)).toBe(false)
    window.dispatchEvent(new Event("pointerdown"))
    expect(chartLooksBusy(Date.now() + CHART_QUIET_MS + 1)).toBe(true)
    window.dispatchEvent(new Event("pointerup"))
    expect(chartLooksBusy(Date.now() + CHART_QUIET_MS + 1)).toBe(false)
  })

  it("is not held back by the cursor resting in a vital-sign cell with nothing typed in it", () => {
    resetChartActivityForTests()
    document.body.innerHTML = '<main><div data-intraop-chart-root><input data-idle-cell="true"></div></main>'
    const cell = document.querySelector("input")!
    cell.focus()
    expect(chartLooksBusy()).toBe(false)
    cell.removeAttribute("data-idle-cell")
    expect(chartLooksBusy()).toBe(true)
    document.body.innerHTML = ""
  })

  it("lets the toolbar's undo forget the chart pictures from before", () => {
    const dataRef = { current: { v: 1 } }
    const onChange = vi.fn()
    const { result } = renderHook(() => useTimetableHistory(dataRef, { current: onChange }))
    act(() => { result.current.onChangeRef.current({ v: 2 }) })
    expect(result.current.depth.past).toBe(1)
    act(() => { window.dispatchEvent(new CustomEvent(INTRAOP_REMOTE_LOG_EVENT)) })
    expect(result.current.depth.past).toBe(0)
    act(() => { result.current.undoRef.current() })
    expect(onChange).toHaveBeenCalledTimes(1)
  })

  it("does not believe a press for ever: its release may have been outside the window", () => {
    window.dispatchEvent(new Event("pointerdown"))
    expect(chartLooksBusy(Date.now() + 1_000)).toBe(true)
    expect(chartLooksBusy(Date.now() + 20_000)).toBe(false)
    window.dispatchEvent(new Event("pointerdown"))
    window.dispatchEvent(new Event("blur"))
    expect(chartLooksBusy(Date.now() + 20_000)).toBe(false)
  })
})

describe("what the server only adds to this screen's own entries", () => {
  it("comes in without making the chart forget its Undo", async () => {
    resetChartActivityForTests()
    pending.mockResolvedValue(0)
    const stamped = { ...mine, recordedAt: "2026-12-12T08:30:01.000Z" } as LogEvent
    const heard = vi.fn()
    window.addEventListener(INTRAOP_REMOTE_LOG_EVENT, heard)
    const logRef = { current: [mine] }
    serve([stamped])
    await pullOnce("c1", logRef, vi.fn())
    expect(logRef.current).toEqual([stamped])
    expect(heard).not.toHaveBeenCalled()
    serve([{ ...stamped, name: "Ketamine" } as LogEvent])
    await pullOnce("c1", logRef, vi.fn())
    expect(heard).toHaveBeenCalledTimes(1)
    window.removeEventListener(INTRAOP_REMOTE_LOG_EVENT, heard)
    vi.unstubAllGlobals()
  })
})
