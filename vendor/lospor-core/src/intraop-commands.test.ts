import { describe, expect, it } from "vitest"
import { caseEndCovering, formatCaseDuration, intraopClockSpanEnd, intraopEventsAfter, intraopRunningItemsAt, startAsksForEnd } from "./intraop-commands"
import type { LogEvent } from "./intraop-types"

describe("a case ended at a clock time", () => {
  const fluid = { id: "f", type: "fluid_start", ts: "2026-12-27T10:33:40.000Z", fluidId: "f", name: "Ringer" } as LogEvent
  const later = { ...fluid, id: "g", fluidId: "g", ts: "2026-12-27T10:34:00.000Z" } as LogEvent
  it("covers what was charted within that minute, and nothing after it", () => {
    const end = caseEndCovering([fluid, later], "2026-12-27T10:33:00.000Z")
    expect(end.toISOString()).toBe(fluid.ts)
    expect(intraopEventsAfter([fluid, later], end)).toEqual([later])
    expect(intraopRunningItemsAt([fluid, later], end).map(item => item.key)).toEqual(["f"])
  })
  it("never moves an end back", () => {
    expect(caseEndCovering([fluid], "2026-12-27T10:33:50.000Z").toISOString()).toBe("2026-12-27T10:33:50.000Z")
  })
})

describe("a start far in the past (10.9.0)", () => {
  const now = new Date("2026-11-29T12:00:00Z")
  it("asks about the end from 12 hours back, and not before", () => {
    expect(startAsksForEnd("2026-11-28T23:59:00Z", now)).toBe(true)
    expect(startAsksForEnd("2026-11-29T00:00:00Z", now)).toBe(true)
    expect(startAsksForEnd("2026-11-29T00:01:00Z", now)).toBe(false)
    expect(startAsksForEnd(null, now)).toBe(false)
  })
  it("lets the clock stretch the chart to now, but no further than 48 hours from the start", () => {
    expect(intraopClockSpanEnd("2026-11-29T08:00:00Z", now)).toBe(now.getTime())
    expect(intraopClockSpanEnd("2026-11-26T12:00:00Z", now)).toBe(Date.parse("2026-11-28T12:00:00Z"))
  })
  it("goes on to an entry charted later", () => {
    expect(intraopClockSpanEnd("2026-11-26T12:00:00Z", now, "2026-11-28T20:00:00Z")).toBe(Date.parse("2026-11-28T20:00:00Z"))
  })
  it("says a length of time in English units", () => {
    expect(formatCaseDuration(135 * 60_000)).toBe("2 h 15 min")
    expect(formatCaseDuration(120 * 60_000)).toBe("2 h")
    expect(formatCaseDuration(7 * 60_000)).toBe("7 min")
  })
})
