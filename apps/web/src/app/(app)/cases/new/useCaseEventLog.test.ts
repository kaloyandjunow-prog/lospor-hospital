// @vitest-environment jsdom
import { act, renderHook, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

// The web chart's only write path (coverage review 9.13.0): one set of Core
// operations per edit, staged in order -- removals, then edits, then new
// entries -- and a refusal said aloud and undone from the saved log.

const calls = vi.hoisted(() => ({ staged: [] as string[], refusal: null as null | ((r: { caseId: string; eventId: string; code: string | null }) => void) }))
const toastError = vi.hoisted(() => vi.fn())

vi.mock("sonner", () => ({ toast: { error: toastError } }))
vi.mock("@/lib/intraop-clock", () => ({ serverNow: () => new Date("2026-09-27T12:00:00.000Z") }))
vi.mock("@/lib/autosave-manager", () => ({
  autosaveManager: {
    getRevision: () => 4,
    stageEventMutation: vi.fn(async (operation: { kind: string; eventId: string }) => { calls.staged.push(`${operation.kind}:${operation.eventId}`) }),
    appendEvent: vi.fn(async (_caseId: string, event: { id: string }) => { calls.staged.push(`append:${event.id}`) }),
  },
  onEventRefused: (listener: typeof calls.refusal) => { calls.refusal = listener; return () => { calls.refusal = null } },
}))

import { useCaseEventLog } from "./useCaseEventLog"

const ev = (id: string, extra: Record<string, unknown> = {}) => ({ id, ts: "2026-09-27T11:00:00.000Z", type: "drug", name: "Fentanyl", ...extra })

beforeEach(() => {
  calls.staged = []
  toastError.mockReset()
})

describe("the web chart's event journal", () => {
  it("applies an edit in one state change and stages removals, then edits, then additions", async () => {
    const { result } = renderHook(() => useCaseEventLog({ current: "case-1" }, key => key))
    act(() => { result.current.setEventLog([ev("a"), ev("b")] as never) })
    await act(async () => {
      await result.current.applyEventOps({ add: [ev("c")], update: [ev("b", { dose: "50" })], remove: ["a"] } as never)
    })
    expect(calls.staged).toHaveLength(1)
    expect(calls.staged[0]).toMatch(/^event\.batch:web-batch-/)
    expect(result.current.eventLog.map(event => event.id)).toEqual(["b", "c"])
  })

  it("two edits in one tick both land: each reads the log the one before wrote", async () => {
    const { result } = renderHook(() => useCaseEventLog({ current: "case-1" }, key => key))
    const apply = result.current.applyEventOps
    await act(async () => {
      await apply({ add: [ev("x")], update: [], remove: [] } as never)
      await apply({ add: [], update: [ev("x", { dose: "25" })], remove: [] } as never)
    })
    expect(result.current.eventLog).toEqual([expect.objectContaining({ id: "x", dose: "25" })])
    expect(calls.staged).toEqual(["append:x", "event.upsert:x"])
  })

  it("sends an edited reading with what the edit changed, and keeps that note off the chart", async () => {
    const { autosaveManager } = await import("@/lib/autosave-manager")
    const reading = { id: "v", ts: "2026-09-27T11:00:00.000Z", type: "vital", systolic: 120, diastolic: 70, heartRate: 80 }
    const { result } = renderHook(() => useCaseEventLog({ current: "case-1" }, key => key))
    act(() => { result.current.setEventLog([reading] as never) })
    await act(async () => { await result.current.applyEventOps({ add: [], update: [{ ...reading, heartRate: 60 }], remove: [] } as never) })
    expect(vi.mocked(autosaveManager.stageEventMutation).mock.lastCall![0]).toMatchObject({ kind: "event.upsert", event: { heartRate: 60, changedVitals: ["heartRate"] } })
    expect(result.current.eventLog[0]).not.toHaveProperty("changedVitals")
  })

  it("a refused change is said in the timeline's words and the saved log is read back", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => ({ intraop: { keyEvents: { log: [ev("server")] } } }) })))
    const { result } = renderHook(() => useCaseEventLog({ current: "case-1" }, key => key))
    act(() => { calls.refusal?.({ caseId: "case-1", eventId: "mine", code: "SUPERSEDED" }) })
    expect(toastError).toHaveBeenCalledWith("intraop.timelineRules.refused.SUPERSEDED")
    await waitFor(() => expect(result.current.eventLog.map(event => event.id)).toEqual(["server"]))
    vi.unstubAllGlobals()
  })

  it("an entry before the case start is refused in a dialog that waits, and leaves the chart (10.9.0)", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => ({ intraop: { keyEvents: { log: [ev("server")] } } }) })))
    const { result } = renderHook(() => useCaseEventLog({ current: "case-1" }, key => key))
    act(() => { calls.refusal?.({ caseId: "case-1", eventId: "mine", code: "BEFORE_CASE_START" }) })
    expect(result.current.refusal).toBe("intraop.timelineRules.refused.BEFORE_CASE_START")
    expect(toastError).not.toHaveBeenCalled()
    await waitFor(() => expect(result.current.eventLog.map(event => event.id)).toEqual(["server"]))
    act(() => { result.current.dismissRefusal() })
    expect(result.current.refusal).toBeNull()
    vi.unstubAllGlobals()
  })

  it("shows two refusals one after the other, never the second over the first", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: false })))
    const { result } = renderHook(() => useCaseEventLog({ current: "case-1" }, key => key))
    act(() => { calls.refusal?.({ caseId: "case-1", eventId: "a", code: "BEFORE_CASE_START" }) })
    act(() => { calls.refusal?.({ caseId: "case-1", eventId: "b", code: "AFTER_CASE_END" }) })
    expect(result.current.refusal).toBe("intraop.timelineRules.refused.BEFORE_CASE_START")
    const dismiss = result.current.dismissRefusal
    act(() => { result.current.dismissRefusal() })
    expect(result.current.refusal).toBe("intraop.timelineRules.refused.AFTER_CASE_END")
    // The same function across renders, so the dialog does not take the focus again on each one.
    expect(result.current.dismissRefusal).toBe(dismiss)
    vi.unstubAllGlobals()
  })

  it("an unknown refusal code gets the general message; another case's refusal is ignored", () => {
    renderHook(() => useCaseEventLog({ current: "case-1" }, key => key))
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: false })))
    act(() => { calls.refusal?.({ caseId: "case-2", eventId: "x", code: "SUPERSEDED" }) })
    expect(toastError).not.toHaveBeenCalled()
    act(() => { calls.refusal?.({ caseId: "case-1", eventId: "x", code: "SOMETHING_NEW" }) })
    expect(toastError).toHaveBeenCalledWith("case.timelineEditRefused")
    vi.unstubAllGlobals()
  })
})
