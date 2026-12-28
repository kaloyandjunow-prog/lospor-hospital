// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest"

// The module registers browser listeners and an IndexedDB-backed outbox on
// import; neither is needed to exercise the failure classifier.
vi.mock("./kv-idb", () => ({ idbKV: { get: vi.fn(), set: vi.fn(), delete: vi.fn() } }))

const { AutosaveHttpError, autosaveManager, classifyError, isNetworkSaveError, resolveConflict, SECTION_VALUES_EVENT } =
  await import("./autosave-manager")

/**
 * How a failed save is classified decides what happens to the clinician's data:
 * a "network" failure is queued and retried, a 409 must carry the server's
 * revision so the stale-write guard can fire, and anything else must not be
 * mistaken for either. This repo's history includes a save path that erased
 * data, so these branches are worth pinning.
 */
describe("classifyError", () => {
  it("treats a fetch TypeError as a retryable network failure", () => {
    // fetch() rejects with TypeError when the device is offline — the case must
    // be queued, never dropped.
    expect(classifyError(new TypeError("Failed to fetch"))).toEqual({ kind: "network" })
  })

  /**
   * A fetch aborted by a client-side timeout used to fall through to "other"
   * here, and mobile's equivalent classifier already treated it as "network".
   * The effect was cosmetic rather than a lost edit -- `saveSection` queues
   * durably before it ever attempts the network, so the patch survived either
   * way -- but a save that was actually queued and would retry surfaced as a
   * "Save failed" error banner instead of the quiet "queued" status mobile
   * showed for the identical failure.
   */
  it("treats an aborted request the same as a dropped connection", () => {
    const abort = new Error("The operation was aborted")
    abort.name = "AbortError"
    expect(classifyError(abort)).toEqual({ kind: "network" })
  })

  it("carries a numeric server revision on a conflict", () => {
    const failure = classifyError(new AutosaveHttpError(409, 7))
    expect(failure).toMatchObject({ kind: "http", status: 409, serverRevision: 7 })
  })

  it("carries a timestamp revision as serverUpdatedAt, not serverRevision", () => {
    // The two are different wire shapes; conflating them breaks stale detection.
    const failure = classifyError(new AutosaveHttpError(409, "2026-08-04T10:00:00.000Z"))
    expect(failure).toMatchObject({
      kind: "http",
      status: 409,
      serverUpdatedAt: "2026-08-04T10:00:00.000Z",
    })
    expect(failure).not.toHaveProperty("serverRevision")
  })

  it("omits both when the server sent no revision", () => {
    const failure = classifyError(new AutosaveHttpError(500))
    expect(failure).toMatchObject({ kind: "http", status: 500 })
    expect(failure).not.toHaveProperty("serverRevision")
    expect(failure).not.toHaveProperty("serverUpdatedAt")
  })

  it("passes a blocked-save issue through so the reason can be shown", () => {
    const blocked = { code: "CASE_LOCKED" } as never
    expect(classifyError(new AutosaveHttpError(423, undefined, blocked)))
      .toMatchObject({ kind: "http", status: 423, blocked })
  })

  it("classifies anything unrecognised as other, never as network", () => {
    // Misreading an unknown failure as "network" would retry forever; misreading
    // it as a conflict would discard the local edit.
    for (const value of [new Error("boom"), "string", null, undefined, 42, {}]) {
      expect(classifyError(value)).toEqual({ kind: "other" })
    }
  })
})

describe("the first save of a section", () => {
  afterEach(() => { vi.unstubAllGlobals() })

  it("sends only what differs from the empty form it started as", async () => {
    const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => ({ ok: true, status: 200, json: async () => ({ postopRevision: 1 }) }))
    vi.stubGlobal("fetch", fetchMock)
    const { idbKV } = await import("./kv-idb")
    const stored = new Map<string, string>()
    vi.mocked(idbKV.get).mockImplementation(async key => stored.get(key) ?? null)
    vi.mocked(idbKV.set).mockImplementation(async (key, value) => { stored.set(key, value) })
    vi.mocked(idbKV.delete).mockImplementation(async key => { stored.delete(key) })
    const empty = { ponv: null, handoverItems: [], performedProcedures: [] }
    autosaveManager.hydrateSection("first-save", "postop", empty, null)
    await autosaveManager.saveSection("first-save", "postop", { ...empty, performedProcedures: [{ label: "A" }] })
    const body = String(fetchMock.mock.calls.find(call => call[1]?.method === "PATCH")![1]!.body)
    expect(body).toContain("performedProcedures")
    expect(body).not.toContain("ponv")
    expect(body).not.toContain("handoverItems")
  })
})

describe("resolveConflict", () => {
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it("PATCHes with overrideConflict, then clears the queued patch and adopts the echoed revision", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ preopRevision: 11 }),
    })
    vi.stubGlobal("fetch", fetchMock)
    const clearOne = vi.spyOn(autosaveManager.outbox, "clearOne").mockResolvedValue(undefined)
    const setRevision = vi.spyOn(autosaveManager, "setRevision")

    // The other version was chosen for the notes: they are not sent, and the open form is told of them.
    const told = vi.fn()
    window.addEventListener(SECTION_VALUES_EVENT, told)
    await resolveConflict({ caseId: "case-1", section: "preop", localPayload: { asaScore: "III", notes: "mine" }, serverRevision: 10 }, { notes: "theirs" })
    window.removeEventListener(SECTION_VALUES_EVENT, told)
    expect((told.mock.calls[0]![0] as CustomEvent).detail).toEqual({ caseId: "case-1", section: "preop", values: { notes: "theirs" } })

    expect(fetchMock).toHaveBeenCalledWith("/api/cases/case-1", expect.objectContaining({
      method: "PATCH",
      body: JSON.stringify({ preop: { asaScore: "III" }, overrideConflict: true }),
    }))
    expect(clearOne).toHaveBeenCalledWith("case-1", "preop")
    expect(setRevision).toHaveBeenCalledWith("case-1", "preop", 11)
  })

  it("sends nothing when the other version was chosen for everything (10.18.0)", async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal("fetch", fetchMock)
    const clearOne = vi.spyOn(autosaveManager.outbox, "clearOne").mockResolvedValue(undefined)
    await resolveConflict({ caseId: "case-2", section: "preop", localPayload: { notes: "mine" }, serverRevision: 10 }, { notes: "theirs" })
    expect(fetchMock).not.toHaveBeenCalled()
    expect(clearOne).toHaveBeenCalledWith("case-2", "preop")
    expect(autosaveManager.getRevision("case-2", "preop")).toBe(10)
  })

  it("throws and leaves the patch queued when the override itself fails", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: false,
      status: 500,
      json: async () => ({ error: "db unavailable" }),
    }))
    const clearOne = vi.spyOn(autosaveManager.outbox, "clearOne").mockResolvedValue(undefined)

    await expect(resolveConflict({ caseId: "case-1", section: "preop", localPayload: { asaScore: "III" }, serverRevision: 10 }, {})).rejects.toThrow("db unavailable")
    expect(clearOne).not.toHaveBeenCalled()
  })
})

describe("isNetworkSaveError", () => {
  it("is true for a dropped connection or an aborted request", () => {
    expect(isNetworkSaveError(new TypeError("Failed to fetch"))).toBe(true)
    const abort = new Error("Aborted")
    abort.name = "AbortError"
    expect(isNetworkSaveError(abort)).toBe(true)
    expect(isNetworkSaveError(new AutosaveHttpError(500))).toBe(false)
    expect(isNetworkSaveError(new Error("boom"))).toBe(false)
    expect(isNetworkSaveError(null)).toBe(false)
  })
})
