// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type { LogEvent } from "@lospor/core/intraop-types"
import { OTHER_SCREEN_WAIT_MS, usePendingChartedEvents } from "./usePendingChartedEvents"

const intubated = { id: "e1", ts: "2026-12-28T11:28:00.000Z", type: "clinical_event", label: "Intubated" } as unknown as LogEvent

describe("a charted tube or line whose device is not entered yet", () => {
  beforeEach(() => { vi.useFakeTimers() })
  afterEach(() => { vi.useRealTimers() })
  function open(own: boolean) {
    const onOpen = vi.fn()
    const record = { linked: false }
    const hook = renderHook(({ log }: { log: LogEvent[] }) => usePendingChartedEvents({
      log, readOnly: false, matches: () => true, isLinked: () => record.linked, isOwn: () => own, canOpen: true, onOpen,
    }), { initialProps: { log: [] as LogEvent[] } })
    hook.rerender({ log: [intubated] })
    return { onOpen, record }
  }

  it("opens at once for an event charted here", () => {
    expect(open(true).onOpen).toHaveBeenCalledTimes(1)
  })

  it("does not ask when the device arrives from the other screen a little later (10.19.2)", () => {
    const { onOpen, record } = open(false)
    act(() => { vi.advanceTimersByTime(5_000) })
    record.linked = true
    act(() => { vi.advanceTimersByTime(OTHER_SCREEN_WAIT_MS * 2) })
    expect(onOpen).not.toHaveBeenCalled()
  })

  it("asks once when no device came", () => {
    const { onOpen } = open(false)
    act(() => { vi.advanceTimersByTime(OTHER_SCREEN_WAIT_MS - 1) })
    expect(onOpen).not.toHaveBeenCalled()
    act(() => { vi.advanceTimersByTime(OTHER_SCREEN_WAIT_MS) })
    expect(onOpen).toHaveBeenCalledTimes(1)
  })
})
