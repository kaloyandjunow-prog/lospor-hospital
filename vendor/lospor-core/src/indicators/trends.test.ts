import { describe, expect, it } from "vitest"
import type { TimetableData } from "../intraop-types"
import {
  aggregateIndicators,
  DEFAULT_INDICATOR_CONFIG,
  indicatorTrends,
  monthsBetween,
  summarizeCaseIndicators,
  TREND_FIGURES,
  TREND_SECTIONS,
  trendHypotension,
  trendValue,
  type CaseIndicatorInput,
  type IndicatorRow,
} from "./index"

const empty: TimetableData = { vitals: [], drugs: [], fluids: [], agents: [], infusions: [], gasSettings: [] }
const config = DEFAULT_INDICATOR_CONFIG

function row(startedAt: string, overrides: Partial<CaseIndicatorInput> = {}, extra: Partial<IndicatorRow> = {}): IndicatorRow {
  const start = new Date(startedAt)
  const input: CaseIndicatorInput = {
    status: "COMPLETE", clinicalMode: "ADULT", startedAt: start, endedAt: new Date(start.getTime() + 60 * 60_000), timezone: "Europe/Sofia",
    finalizedAt: new Date(start.getTime() + 3 * 60 * 60_000), autoEndedAt: null, ageDays: 50 * 365, sex: "MALE", weightKg: 80, heightCm: 180,
    asa: "II", apfel: 2, procedure: "Cholecystectomy", techniques: ["GENERAL_BALANCED"], airwayDevice: "ORAL_ETT", airwayTools: [],
    cormackLehane: "I", complications: [], postop: null, timetable: empty, missing: [], ...overrides,
  }
  return { ...summarizeCaseIndicators(input, config), caseId: startedAt, theatreId: "t1", theatreName: "Theatre 1", assigneeId: "u1", ...extra }
}

describe("the day a case belongs to (10.10)", () => {
  it("is the hospital's day: 01:30 in Sofia on 1 March is March, not February", () => {
    const early = row("2026-02-28T23:30:00Z") // 01:30 on 1 March in Sofia (UTC+2)
    expect(early.day).toBe("2026-03-01")
    const report = aggregateIndicators([early], { config, viewerId: "u1", names: {} })
    expect(report.activity.byMonth.map(item => item.key)).toEqual(["2026-03"])
  })

  it("counts turnover between two cases of the same local day even across midnight UTC", () => {
    // Sofia (UTC+2): one case 01:00–02:00 local (23:00 UTC the day before), the next at 02:30 local (00:30 UTC):
    // the same day where the hospital is, two different days in UTC.
    const rows = Array.from({ length: 5 }, (_, index) => {
      const base = Date.UTC(2026, 2, 2 + index * 2) - 60 * 60_000
      return [row(new Date(base).toISOString()), row(new Date(base + 90 * 60_000).toISOString())]
    }).flat()
    const report = aggregateIndicators(rows, { config, viewerId: "u1", names: {} })
    expect(report.time.turnover.n).toBe(5)
    expect(report.time.turnover.median).toBe(30)
  })

  it("reads an older summary without its day by the UTC date", () => {
    const old = { ...row("2026-04-10T08:00:00Z"), day: undefined }
    expect(aggregateIndicators([old], { config, viewerId: "u1", names: {} }).activity.byMonth[0]?.key).toBe("2026-04")
  })
})

describe("PONV seen against expected (10.10)", () => {
  it("compares the cases with PONV with what their Apfel scores predict", () => {
    // Ten Apfel 2 patients (39% each, so 3.9 expected), six with PONV.
    const rows = Array.from({ length: 10 }, (_, index) => row(`2026-05-${String(index + 1).padStart(2, "0")}T08:00:00Z`, {
      postop: { painNRS: null, flaccTotal: null, nipsTotal: null, fpsrScore: null, ponv: index < 6, paedScore: null, aldreteTotal: 9, stewardTotal: null, temperature: null, disposition: "WARD" },
    }))
    const { ponvObservedExpected } = aggregateIndicators(rows, { config, viewerId: "u1", names: {} }).recovery
    expect(ponvObservedExpected).toEqual({ of: 10, observed: 6, expected: 3.9, ratio: 1.54 })
  })

  it("says nothing below five cases", () => {
    const rows = [row("2026-05-01T08:00:00Z")]
    expect(aggregateIndicators(rows, { config, viewerId: "u1", names: {} }).recovery.ponvObservedExpected.ratio).toBeNull()
  })
})

describe("trends by month and year (10.10)", () => {
  it("lists every month from the first case to now, empty ones included", () => {
    expect(monthsBetween("2025-11", "2026-02")).toEqual(["2025-11", "2025-12", "2026-01", "2026-02"])
    const rows = [
      ...Array.from({ length: 6 }, (_, index) => row(`2025-11-${String(index + 1).padStart(2, "0")}T08:00:00Z`)),
      ...Array.from({ length: 7 }, (_, index) => row(`2026-01-${String(index + 1).padStart(2, "0")}T08:00:00Z`, { asa: index < 5 ? "III" : "II" })),
    ]
    const trends = indicatorTrends(rows, { config, through: "2026-02" })
    expect(trends.months.map(point => [point.key, point.cases])).toEqual([["2025-11", 6], ["2025-12", 0], ["2026-01", 7], ["2026-02", 0]])
    expect(trends.months[2].asa3OrAbove).toEqual({ count: 5, of: 7, share: 0.714 })
    expect(trends.years.map(point => [point.key, point.cases])).toEqual([["2025", 6], ["2026", 7]])
  })

  it("hides a month of fewer than five cases, as the report does", () => {
    const trends = indicatorTrends([row("2026-03-01T08:00:00Z"), row("2026-03-02T08:00:00Z")], { config, through: "2026-03" })
    expect(trends.months[0].cases).toBeNull()
    expect(trends.months[0].duration.median).toBeNull()
  })

  it("puts cancellations in the month they were cancelled, against that month's scheduled cases", () => {
    const rows = Array.from({ length: 8 }, (_, index) => row(`2026-06-${String(index + 1).padStart(2, "0")}T08:00:00Z`))
    const cancellations = [{ reason: "PATIENT_CONDITION", day: "2026-06-10" }, { reason: "OTHER", day: "2026-06-11" }]
    const trends = indicatorTrends(rows, { config, cancellations, through: "2026-06" })
    // Two of ten is too few to show (10.18.0); five of thirteen is not.
    expect(trends.months[0].cancelled).toEqual({ count: null, of: 10, share: null })
    const five = [...cancellations, ...Array.from({ length: 3 }, () => ({ reason: "OTHER", day: "2026-06-12" }))]
    expect(indicatorTrends(rows, { config, cancellations: five, through: "2026-06" }).months[0].cancelled).toEqual({ count: 5, of: 13, share: 0.385 })
  })

  it("is empty with nothing recorded", () => {
    expect(indicatorTrends([], { config, through: "2026-06" })).toEqual({ months: [], years: [] })
  })
})

describe("the trend figures both apps draw (10.10)", () => {
  const rows = Array.from({ length: 10 }, (_, index) => row(`2026-07-${String(index + 1).padStart(2, "0")}T08:00:00Z`, { asa: index < 5 ? "III" : "II" }))
  const [july] = indicatorTrends(rows, { config, through: "2026-07" }).months

  it("reads every listed figure, each in its section, with no figure twice", () => {
    expect(new Set(TREND_FIGURES.map(figure => figure.id)).size).toBe(TREND_FIGURES.length)
    for (const figure of TREND_FIGURES) {
      expect(TREND_SECTIONS).toContain(figure.section)
      expect(() => trendValue(july, figure.id)).not.toThrow()
    }
  })

  it("gives a share as a percentage with what it was counted from, and a median with its middle half", () => {
    expect(trendValue(july, "asa3OrAbove")).toEqual({ value: 50, count: 5, of: 10 })
    expect(trendValue(july, "duration")).toEqual({ value: 60, low: 60, high: 60, of: 10 })
    expect(trendValue(july, "cases")).toEqual({ value: 10 })
  })

  it("gives hypotension per age band", () => {
    expect(trendHypotension(july, "ADULT").withHypotension.of).toBe(0)
    expect(trendHypotension(july, "NO_SUCH_BAND").withHypotension.value).toBeNull()
  })
})
