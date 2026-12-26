import { describe, expect, it } from "vitest"
import { applyIntraopEventOps, withFollowingCopies } from "./intraop-timetable-edit"
import { rowVitalLimits, buildRowSummary } from "./intraop-summary"
import { projectIntraopEvents } from "./intraop-engine"
import { parseLogEvents, type LogEvent } from "./intraop-types"
import { autoFilledCopiesOf, followAutoFilledCopies, vitalEntryIsComplete } from "./intraop-vitals"
import { layoutRecordChart } from "./record-chart-layout"

const at = (minutes: number) => new Date(Date.UTC(2026, 11, 24, 8, minutes)).toISOString()
const vital = (id: string, minutes: number, extra: Partial<LogEvent> = {}): LogEvent => ({ id, type: "vital", ts: at(minutes), systolic: 120, diastolic: 70, heartRate: 80, ...extra })
const copy = (id: string, minutes: number, extra: Partial<LogEvent> = {}) => vital(id, minutes, { autoFilled: true, ...extra })

describe("copies of a reading follow it", () => {
  const log = [vital("a", 0), copy("a1", 5), copy("a2", 10), vital("b", 15, { systolic: 100 }), copy("b1", 20, { systolic: 100 })]

  it("belong to the measured reading before them", () => {
    expect(autoFilledCopiesOf(log, log[0]!).map(event => event.id)).toEqual(["a1", "a2"])
    expect(autoFilledCopiesOf(log, log[3]!).map(event => event.id)).toEqual(["b1"])
  })
  it("go when it is removed, and nobody else's do", () => {
    expect(followAutoFilledCopies(log, log.filter(event => event.id !== "a")).map(event => event.id)).toEqual(["b", "b1"])
  })
  it("take its corrected values", () => {
    const after = followAutoFilledCopies(log, log.map(event => event.id === "a" ? { ...event, systolic: 210 } : event))
    expect(after.map(event => event.systolic)).toEqual([210, 210, 210, 100, 100])
    expect(after[1]!.autoFilled).toBe(true)
  })
  it("leave a copy the clinician confirmed or changed", () => {
    const confirmed = log.map(event => event.id === "a1" ? { ...event, autoFilled: undefined } : event)
    expect(followAutoFilledCopies(confirmed, confirmed.filter(event => event.id !== "a")).map(event => event.id)).toContain("a1")
  })
  it("change nothing when another entry changes", () => {
    const after = [...log, { id: "d", type: "drug", ts: at(3), name: "Fentanyl" } as LogEvent]
    expect(followAutoFilledCopies(log, after)).toBe(after)
  })
  it("are part of the web's edit operations", () => {
    const ops = withFollowingCopies(log, { add: [], update: [], remove: ["a"] })
    expect(applyIntraopEventOps(log, ops).map(event => event.id)).toEqual(["b", "b1"])
  })
})

describe("the mark on a copied reading", () => {
  it("survives saving and reading back, and reaches the chart", () => {
    const log = parseLogEvents(JSON.parse(JSON.stringify([vital("a", 0), copy("a1", 5)])))
    expect(log.map(event => event.autoFilled)).toEqual([undefined, true])
    const chart = projectIntraopEvents(log, { start: at(0), openThrough: at(10) })
    expect(chart.vitals!.slice(0, 2).map(entry => entry?.autoFilled)).toEqual([undefined, true])
  })
})

describe("moving on after typing", () => {
  it("waits for a third digit whenever one is possible", () => {
    expect(["1", "10", "11", "110", "70"].map(text => vitalEntryIsComplete("diastolic", text))).toEqual([false, false, false, true, true])
    expect(["10", "35", "105"].map(text => vitalEntryIsComplete("etco2", text, "mmHg"))).toEqual([false, true, true])
    expect(["4", "4.", "4.7", "4,7"].map(text => vitalEntryIsComplete("etco2", text, "kPa"))).toEqual([false, false, true, true])
    expect(["98", "100"].map(text => vitalEntryIsComplete("spO2", text))).toEqual([false, true])
  })
})

describe("red in a child's row", () => {
  it("follows the age", () => {
    const row = (age: number | null, vital: object) => buildRowSummary(vital as never, [], () => "", "en", age).criticalParts
    expect(row(90, { systolic: 80, diastolic: 45, heartRate: 140 })).toEqual([])
    expect(row(90, { systolic: 60, diastolic: 30, heartRate: 70 })).toHaveLength(2)
    expect(row(null, { systolic: 80, diastolic: 45, heartRate: 140 })).toHaveLength(2)
    expect(rowVitalLimits(40 * 365)).toEqual({ systolicBelow: 90, heartRateBelow: 50, heartRateAbove: 130 })
  })
})

describe("a single reading on the summary chart", () => {
  const chart = (vitals: object[]) => layoutRecordChart({ firstCol: 0, lastCol: 5, vitals, lanes: [], flags: [], episodes: [], time: () => "" } as never).items.filter(item => item.t === "rect")
  it("is drawn as a dot; two make a line", () => {
    expect(chart([{ col: 1, systolic: 120, diastolic: 70, heartRate: 80 }])).toHaveLength(3)
    expect(chart([{ col: 1, systolic: 120 }, { col: 2, systolic: 118 }])).toHaveLength(0)
  })
})
