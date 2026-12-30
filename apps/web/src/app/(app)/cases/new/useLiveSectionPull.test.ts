// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const manager = vi.hoisted(() => ({
  unsaved: false,
  revision: 3 as number | null,
  hydrate: [] as unknown[][],
}))
vi.mock("@/lib/autosave-manager", () => ({
  autosaveManager: {
    hasUnsavedChanges: () => manager.unsaved,
    getRevision: () => manager.revision, changeMark: () => String(manager.revision),
    hydrateSection: (...args: unknown[]) => { manager.hydrate.push(args) },
  },
}))

import { act, renderHook } from "@testing-library/react"
import { pullSectionOnce, useLiveSectionPull } from "./useLiveSectionPull"
import { CHART_QUIET_MS, resetChartActivityForTests } from "@/lib/chart-live-pull"

function serve(postop: Record<string, unknown>, during?: () => void) {
  vi.stubGlobal("fetch", vi.fn(async () => {
    during?.()
    return new Response(JSON.stringify({ postop: { syncRevision: 4, ...postop } }), { status: 200 })
  }))
}

// What the form holds for these switches from the start, as the mapping gives them.
const UNOBTAINABLE = { recoveryBpUnobtainable: false, recoveryHeartRateUnobtainable: false, recoverySpO2Unobtainable: false, recoveryTemperatureUnobtainable: false }

function form(values: Record<string, unknown>) {
  const state = { ...values }
  return {
    state,
    getValues: () => ({ ...state }),
    setValue: vi.fn((name: string, value: unknown) => { state[name] = value }),
  }
}

// Editing cues (10.15.0): an open postop or preop form takes in a colleague's change.
describe("an open form taking in a colleague's change", () => {
  beforeEach(() => {
    resetChartActivityForTests()
    manager.unsaved = false
    manager.revision = 3
    manager.hydrate = []
    document.body.innerHTML = ""
  })
  afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers() })

  it("fills in only what differs, and moves the confirmed copy and revision with it", async () => {
    serve({ disposition: "ICU", complications: "Shivering" })
    const f = form({ disposition: "WARD", complications: "Shivering", ponv: null, ...UNOBTAINABLE })
    await expect(pullSectionOnce("c1", "postop", f)).resolves.toBe("done")
    expect(f.setValue).toHaveBeenCalledTimes(1)
    expect(f.setValue).toHaveBeenCalledWith("disposition", "ICU", { shouldDirty: false })
    expect(manager.hydrate).toHaveLength(1)
    const [caseId, part, payload, revision] = manager.hydrate[0] as [string, string, Record<string, unknown>, number]
    expect([caseId, part, revision]).toEqual(["c1", "postop", 4])
    expect(payload.disposition).toBe("ICU")
  })

  it("empties a field the colleague emptied, and records it as saved", async () => {
    serve({ disposition: "ICU", dispositionNotes: null })
    const f = form({ disposition: "ICU", dispositionNotes: "Oxygen overnight", ...UNOBTAINABLE })
    await expect(pullSectionOnce("c1", "postop", f)).resolves.toBe("done")
    expect(f.setValue).toHaveBeenCalledWith("dispositionNotes", "", { shouldDirty: false })
    expect(f.state.dispositionNotes).toBe("")
    expect((manager.hydrate[0] as unknown[])[2]).toMatchObject({ dispositionNotes: "" })
  })

  it("waits while something typed here is still to be saved, without reading", async () => {
    serve({ disposition: "ICU" })
    manager.unsaved = true
    const f = form({ disposition: "WARD" })
    await expect(pullSectionOnce("c1", "postop", f)).resolves.toBe("busy")
    expect(fetch).not.toHaveBeenCalled()
    expect(f.setValue).not.toHaveBeenCalled()
  })

  it("reads again when this screen saved while the case was read", async () => {
    serve({ disposition: "ICU" }, () => { manager.revision = 5 })
    const f = form({ disposition: "WARD" })
    await expect(pullSectionOnce("c1", "postop", f)).resolves.toBe("busy")
    expect(f.setValue).not.toHaveBeenCalled()
    expect(manager.hydrate).toHaveLength(0)
  })

  it("reads a colleague's part as the form opens, right after the tap that opened it, and says when it has (10.19.2)", async () => {
    serve({ ponv: true, handoverItems: ["A"] })
    window.dispatchEvent(new Event("pointerdown"))
    window.dispatchEvent(new Event("pointerup"))
    const f = form({ ponv: null, handoverItems: [], ...UNOBTAINABLE })
    const { result } = renderHook(() => useLiveSectionPull("postop", f, "c1", { onOpen: true }))
    expect(result.current).toBe(false)
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 20)) })
    expect(result.current).toBe(true)
    expect(f.state).toMatchObject({ ponv: true, handoverItems: ["A"] })
  })

  it("is not read while the server does not answer", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("offline") }))
    const { result, unmount } = renderHook(() => useLiveSectionPull("postop", form({}), "c1", { onOpen: true }))
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 20)) })
    expect(result.current).toBe(false)
    unmount()
  })

  it("waits while the cursor is in a box or a key was just pressed", async () => {
    serve({ disposition: "ICU" })
    const f = form({ disposition: "WARD" })
    document.body.innerHTML = `<main><textarea id="t"></textarea><input id="c" type="checkbox"></main>`
    ;(document.getElementById("t") as HTMLTextAreaElement).focus()
    await expect(pullSectionOnce("c1", "postop", f)).resolves.toBe("busy")
    ;(document.getElementById("c") as HTMLInputElement).focus()
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "a" }))
    await expect(pullSectionOnce("c1", "postop", f)).resolves.toBe("busy")
    vi.useFakeTimers({ now: Date.now() + CHART_QUIET_MS + 10, toFake: ["Date"] })
    await expect(pullSectionOnce("c1", "postop", f)).resolves.toBe("done")
    expect(f.setValue).toHaveBeenCalledWith("disposition", "ICU", { shouldDirty: false })
  })
})

describe("an instruction for a home medicine still being filled in", () => {
  beforeEach(() => { resetChartActivityForTests(); manager.unsaved = false; manager.revision = 3; manager.hydrate = []; document.body.innerHTML = "" })
  afterEach(() => vi.unstubAllGlobals())
  it("stays in the form when the case is read again", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ preop: { syncRevision: 4, diagnosis: "X", preopMedicationInstructions: [] } }), { status: 200 })))
    const row = { id: "a", optionKey: "STOP_BEFORE_SURGERY", medicationLabel: "", hoursBefore: 0 }
    const f = form({ preopMedicationInstructions: [row] })
    await pullSectionOnce("c1", "preop", f)
    expect(f.state.preopMedicationInstructions).toEqual([row])
  })
})
