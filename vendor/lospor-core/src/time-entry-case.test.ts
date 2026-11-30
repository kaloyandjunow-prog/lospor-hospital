import { describe, expect, it } from "vitest"
import { clockTimeFromHhmm, instantWithinCase } from "./time-entry"

const ZONE = "Europe/Sofia"
// 2026-11-25 is winter time in Sofia (UTC+2).
const local = (day: string, hhmm: string) => new Date(`${day}T${hhmm}:00+02:00`)
const within = (hhmm: string, opts: { start?: string; end?: string; now: string }) =>
  instantWithinCase(clockTimeFromHhmm(hhmm)!, {
    timeZone: ZONE,
    startedAt: opts.start ? new Date(opts.start) : null,
    endedAt: opts.end ? new Date(opts.end) : null,
    now: new Date(opts.now),
  })

describe("a time of day inside a case", () => {
  const start = local("2026-11-25", "23:50").toISOString()
  const now = local("2026-11-26", "00:22").toISOString()

  it("is the day it falls within the case: 23:55 after a 23:50 start is five minutes in, not 23 hours later", () => {
    expect(within("23:55", { start, now })?.toISOString()).toBe(local("2026-11-25", "23:55").toISOString())
  })

  it("is the next day after midnight: 00:05 after a 23:50 start", () => {
    expect(within("00:05", { start, now })?.toISOString()).toBe(local("2026-11-26", "00:05").toISOString())
  })

  it("is null before the start: 23:45 belongs to no day of the case", () => {
    expect(within("23:45", { start, now })).toBeNull()
  })

  it("is null after now while the case runs, apart from five minutes of slack for the clock", () => {
    expect(within("00:40", { start, now })).toBeNull()
    expect(within("00:25", { start, now })?.toISOString()).toBe(local("2026-11-26", "00:25").toISOString())
  })

  it("is bounded by the end of a finished case", () => {
    const end = local("2026-11-26", "01:10").toISOString()
    const later = local("2026-11-26", "09:00").toISOString()
    expect(within("01:05", { start, end, now: later })?.toISOString()).toBe(local("2026-11-26", "01:05").toISOString())
    expect(within("01:30", { start, end, now: later })).toBeNull()
  })

  it("takes the first occurrence at or after the start, so a case of one evening never lands on the next evening", () => {
    const evening = local("2026-11-25", "18:00").toISOString()
    expect(within("18:00", { start: evening, now: local("2026-11-25", "19:00").toISOString() })?.toISOString()).toBe(evening)
    expect(within("17:59", { start: evening, now: local("2026-11-25", "19:00").toISOString() })).toBeNull()
  })

  it("is exact across the clock change at the end of October (a 25-hour day)", () => {
    // 2026-10-25: clocks go back from 04:00 to 03:00 in Sofia. A case starting at 22:00 on the 24th and picked 02:30 on the 25th.
    const s = new Date("2026-10-24T22:00:00+03:00").toISOString()
    const result = within("02:30", { start: s, now: new Date("2026-10-25T05:00:00Z").toISOString() })
    expect(result).not.toBeNull()
    expect(result!.getTime()).toBeGreaterThan(Date.parse(s))
  })

  it("without a start, is the latest such time not after now", () => {
    const n = local("2026-11-25", "10:00").toISOString()
    expect(within("09:30", { now: n })?.toISOString()).toBe(local("2026-11-25", "09:30").toISOString())
    expect(within("23:00", { now: n })?.toISOString()).toBe(local("2026-11-24", "23:00").toISOString())
  })

  it("reads HH:MM and refuses what is not a time", () => {
    expect(clockTimeFromHhmm("7:05")).toEqual({ hour: 7, minute: 5 })
    expect(clockTimeFromHhmm("24:00")).toBeNull()
    expect(clockTimeFromHhmm("12:60")).toBeNull()
    expect(clockTimeFromHhmm("12")).toBeNull()
  })

  it("takes the start minute itself when the case was started with seconds, as with Start now (10.9.0)", () => {
    const startedAt = new Date("2026-11-25T21:50:37.000Z") // 23:50:37 in Sofia
    const now = new Date("2026-11-25T22:10:00.000Z")
    expect(instantWithinCase({ hour: 23, minute: 50 }, { timeZone: "Europe/Sofia", startedAt, now })?.toISOString()).toBe("2026-11-25T21:50:00.000Z")
    expect(instantWithinCase({ hour: 23, minute: 49 }, { timeZone: "Europe/Sofia", startedAt, now })).toBeNull()
  })
})
