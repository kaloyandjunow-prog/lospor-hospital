// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { CASE_ACTIVITY_GLOW_MS, CASE_ACTIVITY_POLL_MS } from "@lospor/core/case-activity"
import { STORE_GRACE_MS, onCaseActivityFreshEntries, onCaseActivityFreshFields, reportCaseSection, useCaseActivityStore } from "./case-activity-store"
import { activitySectionOfAnchor } from "@/components/case-activity/CaseActivityLayer"

const people = [{ name: "Иван", you: true, userId: "ivan", section: null }, { name: "Мария", you: false, userId: "maria", section: "preop:airway" }]
const activity = (latestAt: string, changedBy: string) => ({
  enabled: true, you: "ivan", names: { ivan: "Иван", maria: "Мария" },
  entries: { e1: { addedBy: "ivan", addedAt: "2026-12-12T08:00:00.000Z", changedBy, changedAt: latestAt } },
  sections: {}, fields: {}, latestAt,
})

function serve(activityOn: { value: boolean }, answers: unknown[]) {
  return vi.fn(async (url: string, init?: RequestInit) => {
    if (url.includes("/presence")) {
      if (init?.method === "DELETE") return new Response(null, { status: 204 })
      return new Response(JSON.stringify({ people, screens: 2, ...(activityOn.value ? { activity: true } : {}) }), { status: 200 })
    }
    const next = answers.length > 1 ? answers.shift() : answers[0]
    return new Response(JSON.stringify(next), { status: 200 })
  })
}

describe("the web editing cues store", () => {
  beforeEach(() => { vi.useFakeTimers() })
  // A closed screen's store leaves after its grace: let that happen inside the test it belongs to.
  afterEach(async () => { await vi.advanceTimersByTimeAsync(STORE_GRACE_MS); vi.useRealTimers(); vi.unstubAllGlobals() })

  it("asks who changed what only while the hospital has the cues on", async () => {
    const fetchMock = serve({ value: false }, [{ enabled: false }])
    vi.stubGlobal("fetch", fetchMock)
    const { unmount } = renderHook(() => useCaseActivityStore("case-off"))
    await act(async () => { await vi.advanceTimersByTimeAsync(CASE_ACTIVITY_POLL_MS * 3) })
    expect(fetchMock.mock.calls.some(call => String(call[0]).includes("/activity"))).toBe(false)
    unmount()
  })

  it("glows another person's change for a while, never the first answer, and reports the section", async () => {
    const fetchMock = serve({ value: true }, [activity("2026-12-12T08:00:00.000Z", "ivan"), activity("2026-12-12T08:05:00.000Z", "maria")])
    vi.stubGlobal("fetch", fetchMock)
    const { result, unmount } = renderHook(() => useCaseActivityStore("case-on"))
    await act(async () => { await vi.advanceTimersByTimeAsync(0) })
    expect(result.current.presence?.activity).toBe(true)
    expect(result.current.activity?.latestAt).toBe("2026-12-12T08:00:00.000Z")
    expect(result.current.glow.entries).toEqual({})

    await act(async () => { await vi.advanceTimersByTimeAsync(CASE_ACTIVITY_POLL_MS) })
    expect(result.current.glow.entries).toEqual({ e1: "maria" })
    expect(String(fetchMock.mock.calls.filter(call => String(call[0]).includes("/activity")).at(-1)![0])).toContain("since=")

    await act(async () => { await vi.advanceTimersByTimeAsync(CASE_ACTIVITY_GLOW_MS) })
    expect(result.current.glow.entries).toEqual({})

    act(() => reportCaseSection("case-on", "preop:airway"))
    const posts = fetchMock.mock.calls.filter(call => (call[1] as RequestInit | undefined)?.method === "POST")
    expect(JSON.parse(String((posts.at(-1)![1] as RequestInit).body))).toMatchObject({ section: "preop:airway" })
    unmount()
    await act(async () => { await vi.advanceTimersByTimeAsync(STORE_GRACE_MS) })
    expect((fetchMock.mock.calls.at(-1)![1] as RequestInit).method).toBe("DELETE")
  })

  it("reads again for the reader's own entry from another device, without a glow (10.18.0)", async () => {
    vi.stubGlobal("fetch", serve({ value: true }, [activity("2026-12-12T08:00:00.000Z", "ivan"), activity("2026-12-12T08:05:00.000Z", "ivan")]))
    const heard = vi.fn()
    const off = onCaseActivityFreshEntries(heard)
    const { result, unmount } = renderHook(() => useCaseActivityStore("case-own"))
    await act(async () => { await vi.advanceTimersByTimeAsync(0) })
    heard.mockClear()
    await act(async () => { await vi.advanceTimersByTimeAsync(CASE_ACTIVITY_POLL_MS) })
    expect(heard).toHaveBeenCalledWith("case-own")
    expect(result.current.glow.entries).toEqual({})
    off()
    unmount()
  })

  it("keeps the store, and the section it reported, when the screen is closed and opened again at once", async () => {
    const fetchMock = serve({ value: true }, [])
    vi.stubGlobal("fetch", fetchMock)
    const first = renderHook(() => useCaseActivityStore("case-remount"))
    await act(async () => { await vi.advanceTimersByTimeAsync(0) })
    act(() => reportCaseSection("case-remount", "preop:airway"))
    const before = fetchMock.mock.calls.length
    first.unmount()
    const second = renderHook(() => useCaseActivityStore("case-remount"))
    await act(async () => { await vi.advanceTimersByTimeAsync(STORE_GRACE_MS * 2) })
    // No "left" was sent, and no second start: the same store carried on, with its section.
    expect(fetchMock.mock.calls.slice(before).some(call => (call[1] as RequestInit | undefined)?.method === "DELETE")).toBe(false)
    expect(fetchMock.mock.calls.slice(before).some(call => (call[1] as RequestInit | undefined)?.method === "POST" && !JSON.parse(String((call[1] as RequestInit).body)).section)).toBe(false)
    second.unmount()
    await act(async () => { await vi.advanceTimersByTimeAsync(STORE_GRACE_MS) })
    expect((fetchMock.mock.calls.at(-1)![1] as RequestInit).method).toBe("DELETE")
  })

  it("has the forms read again for a colleague's change made just before the first answer, without a glow", async () => {
    const now = Date.now()
    const answer = (field: { by: string; at: string }) => ({
      enabled: true, you: "ivan", names: { ivan: "Иван", maria: "Мария" }, entries: {}, sections: {},
      fields: { "preop.teamNotes": field }, latestAt: field.at,
    })
    const heard = vi.fn()
    const off = onCaseActivityFreshFields(heard)
    vi.stubGlobal("fetch", serve({ value: true }, [answer({ by: "maria", at: new Date(now - 2_000).toISOString() })]))
    const { result, unmount } = renderHook(() => useCaseActivityStore("case-opened"))
    await act(async () => { await vi.advanceTimersByTimeAsync(0) })
    expect(heard).toHaveBeenCalledWith("case-opened", "preop")
    expect(result.current.glow.fields).toEqual({})
    unmount()

    // Long before the case was opened, or by this reader: nothing to read again.
    heard.mockClear()
    vi.stubGlobal("fetch", serve({ value: true }, [answer({ by: "maria", at: new Date(now - 3_600_000).toISOString() })]))
    const older = renderHook(() => useCaseActivityStore("case-old"))
    await act(async () => { await vi.advanceTimersByTimeAsync(0) })
    expect(heard).not.toHaveBeenCalled()
    older.unmount()
    off()
  })

  it("leaves at once while the tab is hidden, and comes back when shown", async () => {
    const fetchMock = serve({ value: false }, [{ enabled: false }])
    vi.stubGlobal("fetch", fetchMock)
    let visibility: DocumentVisibilityState = "visible"
    const spy = vi.spyOn(document, "visibilityState", "get").mockImplementation(() => visibility)
    const calls = (method: string) => fetchMock.mock.calls.filter(call => String(call[0]).includes("/presence") && (call[1] as RequestInit | undefined)?.method === method).length
    const { unmount } = renderHook(() => useCaseActivityStore("case-hidden"))
    await act(async () => { await vi.advanceTimersByTimeAsync(0) })

    visibility = "hidden"
    await act(async () => { document.dispatchEvent(new Event("visibilitychange")) })
    expect(calls("DELETE")).toBe(1)
    const postsHidden = calls("POST")
    await act(async () => { await vi.advanceTimersByTimeAsync(120_000) })
    expect(calls("POST")).toBe(postsHidden)

    visibility = "visible"
    await act(async () => { document.dispatchEvent(new Event("visibilitychange")); await vi.advanceTimersByTimeAsync(0) })
    expect(calls("POST")).toBe(postsHidden + 1)
    spy.mockRestore()
    unmount()
    await act(async () => { await vi.advanceTimersByTimeAsync(STORE_GRACE_MS) })
  })

  it("does not ask again while the last read is still on its way", async () => {
    let release!: () => void
    const slow = new Promise<Response>(resolve => { release = () => resolve(new Response(JSON.stringify({ enabled: true, unchanged: true, latestAt: null }), { status: 200 })) })
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (url.includes("/presence")) {
        if (init?.method === "DELETE") return new Response(null, { status: 204 })
        return new Response(JSON.stringify({ people, screens: 2, activity: true }), { status: 200 })
      }
      return slow
    })
    vi.stubGlobal("fetch", fetchMock)
    const { unmount } = renderHook(() => useCaseActivityStore("case-slow"))
    await act(async () => { await vi.advanceTimersByTimeAsync(CASE_ACTIVITY_POLL_MS * 3) })
    const reads = () => fetchMock.mock.calls.filter(call => String(call[0]).includes("/activity")).length
    expect(reads()).toBe(1)
    release()
    await act(async () => { await vi.advanceTimersByTimeAsync(CASE_ACTIVITY_POLL_MS) })
    expect(reads()).toBe(2)
    unmount()
  })

  it("names the web's anchors by the section keys the apps share", () => {
    expect(activitySectionOfAnchor("preop", "preop-sec-ward-orders")).toBe("preop:wardOrders")
    expect(activitySectionOfAnchor("preop", "preop-sec-demographics")).toBe("preop:patient")
    expect(activitySectionOfAnchor("postop", "postop-sec-score")).toBe("postop:score")
    expect(activitySectionOfAnchor("preop", "preop-sec-unknown")).toBeNull()
    expect(activitySectionOfAnchor("preop", "postop-sec-score")).toBeNull()
    expect(activitySectionOfAnchor("intraop", "intraop-sec-chart")).toBe("intraop")
    expect(activitySectionOfAnchor("intraop", "intraop-sec-overview")).toBeNull()
  })
})
