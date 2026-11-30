import { describe, expect, it } from "vitest"
import { formatCaseDuration, intraopClockSpanEnd, startAsksForEnd } from "./intraop-commands"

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
