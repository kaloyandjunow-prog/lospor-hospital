// @vitest-environment jsdom
import { renderHook } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import type { LogEvent } from "@lospor/core/intraop-types"

const toastMock = vi.hoisted(() => Object.assign(vi.fn(() => "toast-1"), { dismiss: vi.fn() }))
vi.mock("sonner", () => ({ toast: toastMock }))
vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }))
vi.mock("@/lib/intraop-clock", () => ({ serverNow: () => new Date("2026-11-30T12:00:00.000Z") }))
vi.mock("@/lib/intraop-autofill-vitals", () => ({
  useWebAutoFillPreferences: () => ({ enabled: true, includeBloodPressure: true, backfillOnReopen: true }),
}))

import { useIntraopEventAutofill } from "./useIntraopEventAutofill"

afterEach(() => { toastMock.mockClear(); toastMock.dismiss.mockClear() })

describe("the autofill prompts belong to the intraop screen (10.9.0)", () => {
  // A case that started 50 minutes ago with a reading in its first row: reopening offers to fill the rows since.
  const start = Date.parse("2026-11-30T11:10:00.000Z")
  const log = [{ id: "v1", ts: new Date(start + 60_000).toISOString(), type: "vital", hr: 70, spO2: 98 } as LogEvent]

  it("offers the backfill on reopen, and takes it away when the screen is left", () => {
    const view = renderHook(() => useIntraopEventAutofill({ log, chartStartMs: start, endedAt: null, addEvents: () => true }))
    expect(toastMock).toHaveBeenCalledTimes(1)
    expect(toastMock.dismiss).not.toHaveBeenCalled()
    view.unmount()
    expect(toastMock.dismiss).toHaveBeenCalledWith("toast-1")
  })

  it("fills each row under one id however many times it is filled, so coming back to the app cannot write it twice", () => {
    const added: Array<Array<{ id?: string; ts: string }>> = []
    renderHook(() => useIntraopEventAutofill({
      log, chartStartMs: start, endedAt: null,
      addEvents: events => { added.push(events as never); return true },
    }))
    const toastCall = (toastMock.mock.calls as unknown as Array<[string, { action: { onClick: () => void } }]>)[0]!
    // Pressing Fill twice, from a log that does not show the first fill: what a second run after coming back does.
    toastCall[1].action.onClick()
    toastCall[1].action.onClick()

    expect(added).toHaveLength(2)
    expect(added[0]!.length).toBeGreaterThan(0)
    expect(added[0]!.map(item => item.id)).toEqual(added[1]!.map(item => item.id))
    for (const item of added.flat()) expect(item.id).toBe(`autofill-${Date.parse(item.ts)}`)
  })

  it("has nothing to take away when no prompt was shown", () => {
    const view = renderHook(() => useIntraopEventAutofill({ log: [], chartStartMs: start, endedAt: null, addEvents: () => true }))
    view.unmount()
    expect(toastMock.dismiss).not.toHaveBeenCalled()
  })
})
