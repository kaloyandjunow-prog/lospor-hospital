// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("sonner", () => ({ toast: { error: vi.fn() } }))
vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }))

import { useIntraopEventTimeline } from "./useIntraopEventTimeline"

it("takes the untouched copies away with the reading they were copied from (10.18.0)", () => {
  const START = "2026-11-02T09:00:00.000Z"
  const bp = (id: string, minute: string, autoFilled: boolean) => ({ id, ts: `2026-11-02T09:${minute}:00.000Z`, type: "vital", systolic: 180, diastolic: 95, ...(autoFilled ? { autoFilled: true } : {}) })
  const eventLog = [bp("read", "05", false), bp("copy1", "10", true), bp("copy2", "15", true), bp("next", "20", false)]
  const onEventOps = vi.fn()
  type Options = Parameters<typeof useIntraopEventTimeline>[0]
  const { result } = renderHook(() => useIntraopEventTimeline({ eventLog, log: eventLog, startedAt: START, timezone: "UTC", endedAt: "2026-11-02T10:00:00.000Z", legacyTimetable: {}, onEventOps, readOnly: false } as unknown as Options))
  act(() => { result.current.removeEvent("read") })
  expect([...onEventOps.mock.calls[0]![0].remove].sort()).toEqual(["copy1", "copy2", "read"])
})

describe("what counts as running now", () => {
  const START = "2026-11-02T09:00:00.000Z"
  type Options = Parameters<typeof useIntraopEventTimeline>[0]
  const legacyTimetable = {}
  const options = (eventLog: unknown[]) => ({ eventLog, startedAt: START, timezone: "UTC", endedAt: null, legacyTimetable }) as unknown as Options
  const fluid = (ts: string) => ({ id: "f", ts, type: "fluid_start", fluidId: "fl", name: "Ringer's lactate", volume: "500", unit: "mL", fluidEntryMode: "VOLUME" })

  beforeEach(() => { vi.useFakeTimers() })
  afterEach(() => { vi.useRealTimers() })

  it("a fluid started in the same five minutes is running, not planned", () => {
    vi.setSystemTime("2026-11-02T09:30:10.000Z")
    const { result, rerender } = renderHook((props: Options) => useIntraopEventTimeline(props), { initialProps: options([]) })
    vi.setSystemTime("2026-11-02T09:32:00.000Z")
    rerender(options([fluid("2026-11-02T09:32:00.000Z")]))
    expect(result.current.timetable.fluids).toHaveLength(1)
    expect(result.current.timetable.fluids![0]!.planned).toBeFalsy()
  })

  it("a planned fluid counts as running when its time comes", () => {
    vi.setSystemTime("2026-11-02T09:31:00.000Z")
    const { result } = renderHook((props: Options) => useIntraopEventTimeline(props), { initialProps: options([fluid("2026-11-02T09:33:00.000Z")]) })
    expect(result.current.timetable.fluids![0]!.planned).toBe(true)
    act(() => { vi.advanceTimersByTime(130_000) })
    expect(result.current.timetable.fluids![0]!.planned).toBeFalsy()
  })
})
