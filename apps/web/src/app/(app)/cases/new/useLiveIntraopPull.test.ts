// @vitest-environment jsdom
import { renderHook } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const manager = vi.hoisted(() => ({ revision: 3 as number | null, confirmed: {} as Record<string, unknown> | null, queued: [] as string[], hydrate: [] as unknown[][] }))
const look = vi.hoisted(() => ({ listener: null as null | ((caseId: string, version: Record<string, unknown>) => void) }))
vi.mock("@/lib/autosave-manager", () => ({
  autosaveManager: {
    getRevision: () => manager.revision, confirmedAt: () => manager.confirmed, getState: () => ({ queuedSections: manager.queued }),
    hydrateSection: (...args: unknown[]) => { manager.hydrate.push(args) },
    runExclusive: <T,>(_caseId: string, operation: () => Promise<T>) => operation(),
  },
}))
vi.mock("@/lib/case-version-watch", () => ({ onCaseVersion: (listener: typeof look.listener) => { look.listener = listener; return () => { look.listener = null } } }))

import { pullIntraopOnce, useLiveIntraopPull } from "./useLiveIntraopPull"
import { intraopFormDefaults } from "@/lib/intraop-form-defaults"
import { resetChartActivityForTests } from "@/lib/chart-live-pull"

const serve = (intraop: Record<string, unknown>) => vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ intraop: { syncRevision: 4, timezone: "UTC", ...intraop } }))))
function form(values: Record<string, unknown>) {
  const state: Record<string, unknown> = { timezone: "UTC", endTimeNextDay: false, ...values }
  return { state, getValues: () => ({ ...state }), setValue: vi.fn((name: string, value: unknown) => { state[name] = value }) }
}

describe("the open intraop form taking in a change from another device", () => {
  beforeEach(() => {
    resetChartActivityForTests()
    manager.confirmed = { timezone: "UTC", endTimeNextDay: false, techniques: ["GA"], bloodLossMl: 100, airwayNotes: null }
    manager.queued = []
    manager.hydrate = []
    document.body.innerHTML = ""
  })
  afterEach(() => vi.unstubAllGlobals())

  it("fills in what changed there and records it as the saved copy", async () => {
    serve({ techniques: ["GA", "Epidural"], bloodLossMl: 300, airwayNotes: null })
    const f = form({ techniques: ["GA"], bloodLossMl: 100, airwayNotes: "" })
    await expect(pullIntraopOnce("c1", f)).resolves.toBe("done")
    expect(f.state).toMatchObject({ techniques: ["GA", "Epidural"], bloodLossMl: 300, airwayNotes: "" })
    expect(manager.hydrate).toHaveLength(1)
    expect(manager.hydrate[0]).toMatchObject(["c1", "intraop", { techniques: ["GA", "Epidural"], bloodLossMl: 300 }, 4])
  })

  it("keeps a value typed here and not saved yet, beside what changed there", async () => {
    serve({ techniques: ["Spinal"], bloodLossMl: 100 })
    const f = form({ techniques: ["GA"], bloodLossMl: 450 })
    await expect(pullIntraopOnce("c1", f)).resolves.toBe("done")
    expect(f.state).toMatchObject({ techniques: ["Spinal"], bloodLossMl: 450 })
    // The saved copy holds the server's figure, so 450 still counts as unsaved.
    expect(manager.hydrate[0]).toMatchObject(["c1", "intraop", { bloodLossMl: 100 }, 4])
  })

  it("leaves a field changed in both places to the save, which asks", async () => {
    serve({ techniques: ["GA"], bloodLossMl: 300 })
    const f = form({ techniques: ["GA"], bloodLossMl: 450 })
    await expect(pullIntraopOnce("c1", f)).resolves.toBe("busy")
    expect(f.setValue).not.toHaveBeenCalled()
    expect(manager.hydrate).toHaveLength(0)
  })

  it("takes in a case started elsewhere after this form was opened, before it had an intraop record", async () => {
    manager.confirmed = null
    serve({ startTime: "10:05", startedAt: "2026-12-29T10:05:00.000Z", techniques: ["GA"], ecg: false, nbpMonitor: true, spO2Monitor: true })
    const f = form({ ...intraopFormDefaults(), timezone: undefined, bloodLossMl: 50 })
    await expect(pullIntraopOnce("c1", f)).resolves.toBe("done")
    // What was only the form's own starting value gives way; what was typed here stays.
    expect(f.state).toMatchObject({ startTime: "10:05", startedAt: "2026-12-29T10:05:00.000Z", techniques: ["GA"], ecg: false, bloodLossMl: 50 })
    expect(manager.hydrate[0]).toMatchObject(["c1", "intraop", { startTime: "10:05", ecg: false }, 4])
    expect((manager.hydrate[0][2] as Record<string, unknown>).bloodLossMl ?? null).toBeNull()
  })

  it("treats the empty copy a case without a record is opened with the same way", async () => {
    manager.confirmed = { monthYear: undefined, startTime: undefined, endTimeNextDay: false }
    serve({ techniques: ["GA"], ecg: false, nbpMonitor: null, monthYear: null })
    const f = form({ ...intraopFormDefaults() })
    await expect(pullIntraopOnce("c1", f)).resolves.toBe("done")
    // Nothing was said about the cuff or the month: the form keeps its own.
    expect(f.state).toMatchObject({ techniques: ["GA"], ecg: false, nbpMonitor: true, monthYear: intraopFormDefaults().monthYear })
  })

  it("leaves a field entered in both before the first save here to the save", async () => {
    manager.confirmed = null
    serve({ techniques: ["GA"] })
    const f = form({ ...intraopFormDefaults(), techniques: ["Spinal"] })
    await expect(pullIntraopOnce("c1", f)).resolves.toBe("busy")
    expect(f.state.techniques).toEqual(["Spinal"])
  })

  it("reads the record once after this screen's own first save made its revision the latest", async () => {
    manager.revision = null
    serve({ techniques: ["GA"] })
    const f = form({ techniques: ["GA"] })
    renderHook(() => useLiveIntraopPull(f, "c1", false))
    manager.revision = 4
    look.listener!("c1", { intraopRevision: 4 })
    expect(fetch).toHaveBeenCalledTimes(1)
    await vi.waitFor(() => expect(manager.hydrate).toHaveLength(1))
    await Promise.resolve()
    look.listener!("c1", { intraopRevision: 4 })
    expect(fetch).toHaveBeenCalledTimes(1)
    manager.revision = 3
  })

  it("empties what was emptied there", async () => {
    serve({ techniques: ["GA"], bloodLossMl: null })
    const f = form({ techniques: ["GA"], bloodLossMl: 100 })
    await pullIntraopOnce("c1", f)
    expect(f.state.bloodLossMl ?? null).toBeNull()
  })

  it("does not read while the cursor is in a box or something waits to be sent", async () => {
    serve({ techniques: ["Spinal"] })
    document.body.innerHTML = "<input id='x'>"
    document.getElementById("x")!.focus()
    await expect(pullIntraopOnce("c1", form({}))).resolves.toBe("busy")
    document.body.innerHTML = ""
    manager.queued = ["intraop"]
    await expect(pullIntraopOnce("c1", form({}))).resolves.toBe("busy")
    expect(fetch).not.toHaveBeenCalled()
  })

  it("reads the case only when its revision is news, and not while an airway device is being chosen", () => {
    serve({ techniques: ["GA"] })
    const f = form({ techniques: ["GA"], bloodLossMl: 100 })
    const hook = renderHook(({ paused }) => useLiveIntraopPull(f, "c1", paused), { initialProps: { paused: true } })
    look.listener!("c1", { intraopRevision: 4 })
    hook.rerender({ paused: false })
    look.listener!("c1", { intraopRevision: 3 })
    look.listener!("other", { intraopRevision: 4 })
    expect(fetch).not.toHaveBeenCalled()
    look.listener!("c1", { intraopRevision: 4 })
    expect(fetch).toHaveBeenCalledTimes(1)
  })
})
