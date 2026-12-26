// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react"
import { expect, it, vi } from "vitest"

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
