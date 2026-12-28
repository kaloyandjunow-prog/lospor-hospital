import { describe, expect, it } from "vitest"

import type { LogEvent } from "./intraop-types"
import {
  INTRAOP_VITAL_KEYS,
  INTRAOP_VITAL_RULES,
  activeTimetableColumnForTimestamp,
  applyChangedVitals,
  intraopVitalHardError,
  invalidIntraopVitalFields,
  isAutoFillPaused,
  latestVitalSnapshot,
  normalizeAutoFillVitalsPreferences,
  planAutoFillVitalEvents,
  vitalFieldVisibility,
  withChangedVitals,
} from "./intraop-vitals"

const vital = (ts: string, patch: Partial<LogEvent>): LogEvent => ({
  id: `vital-${ts}`,
  ts,
  type: "vital",
  ...patch,
})

describe("intraop auto-fill vitals", () => {
  it("treats BP and reopen backfill as children of the master toggle", () => {
    expect(normalizeAutoFillVitalsPreferences({
      enabled: false,
      includeBloodPressure: true,
      backfillOnReopen: true,
    })).toEqual({
      enabled: false,
      includeBloodPressure: false,
      backfillOnReopen: false,
    })

    expect(normalizeAutoFillVitalsPreferences({
      enabled: true,
      includeBloodPressure: true,
      backfillOnReopen: true,
    })).toEqual({
      enabled: true,
      includeBloodPressure: true,
      backfillOnReopen: true,
    })
  })

  it("returns null for timestamps before the chart start", () => {
    const chartStart = new Date("2026-07-01T10:00:00.000Z")
    expect(activeTimetableColumnForTimestamp(chartStart, new Date("2026-07-01T09:59:59.000Z").getTime())).toBeNull()
    expect(activeTimetableColumnForTimestamp(chartStart, new Date("2026-07-01T10:14:59.000Z").getTime())).toBe(2)
  })

  it("plans all missed columns during a multi-column jump", () => {
    const chartStart = new Date("2026-07-01T10:00:00.000Z")
    const planned = planAutoFillVitalEvents({
      chartStart,
      fromCol: 1,
      toCol: 3,
      preferences: { enabled: true },
      log: [vital("2026-07-01T10:00:00.000Z", { etco2: 35, spO2: 98, temp: 36.7 })],
    })

    expect(planned.map(event => event.col)).toEqual([1, 2, 3])
    expect(planned.map(event => event.ts)).toEqual([
      "2026-07-01T10:05:00.000Z",
      "2026-07-01T10:10:00.000Z",
      "2026-07-01T10:15:00.000Z",
    ])
    expect(planned[2].event).toEqual({ type: "vital", autoFilled: true, etco2: 35, temp: 36.7, spO2: 98 })
  })

  it("skips columns that already have a vital event", () => {
    const chartStart = new Date("2026-07-01T10:00:00.000Z")
    const planned = planAutoFillVitalEvents({
      chartStart,
      fromCol: 1,
      toCol: 3,
      preferences: { enabled: true },
      log: [
        vital("2026-07-01T10:00:00.000Z", { etco2: 35 }),
        vital("2026-07-01T10:10:00.000Z", { heartRate: 72 }),
      ],
    })

    expect(planned.map(event => event.col)).toEqual([1])
  })

  it("does not carry an EtCO2 past the extubation, but carries one measured after it", () => {
    const plan = (log: LogEvent[]) => planAutoFillVitalEvents({ chartStart: new Date("2026-07-01T10:00:00.000Z"), fromCol: 1, toCol: 2, preferences: { enabled: true }, log })
      .map(row => [row.col, row.event.etco2, row.event.spO2])
    const out: LogEvent = { id: "x", type: "clinical_event", label: "Extubated", ts: "2026-07-01T10:06:00.000Z" }
    expect(plan([vital("2026-07-01T10:00:00.000Z", { etco2: 41, spO2: 99 }), out])).toEqual([[1, undefined, 99], [2, undefined, 99]])
    expect(plan([vital("2026-07-01T10:06:30.000Z", { etco2: 41, spO2: 99 }), out])).toEqual([[2, undefined, 99]])
    expect(plan([vital("2026-07-01T10:05:00.000Z", { etco2: 38, spO2: 97 }), { ...out, ts: "2026-07-01T10:01:00.000Z" }])).toEqual([[2, 38, 97]])
  })

  it("copies BP and heart rate only when the option is enabled", () => {
    const chartStart = new Date("2026-07-01T10:00:00.000Z")
    const base = {
      chartStart,
      fromCol: 1,
      toCol: 1,
      log: [vital("2026-07-01T10:00:00.000Z", {
        etco2: 35,
        systolic: 120,
        diastolic: 70,
        heartRate: 80,
      })],
    }

    expect(planAutoFillVitalEvents({
      ...base,
      preferences: { enabled: true, includeBloodPressure: false },
    })[0].event).toEqual({ type: "vital", autoFilled: true, etco2: 35 })

    expect(planAutoFillVitalEvents({
      ...base,
      preferences: { enabled: true, includeBloodPressure: true },
    })[0].event).toEqual({
      type: "vital",
      autoFilled: true,
      etco2: 35,
      systolic: 120,
      diastolic: 70,
      heartRate: 80,
    })
  })
})

describe("intraoperative vital entry contract", () => {
  it("keeps device scales hard while preserving chartable clinical extremes", () => {
    expect(intraopVitalHardError("bis", 101)).toBe("above_max")
    expect(intraopVitalHardError("bis", 38.5)).toBe("not_integer")
    expect(intraopVitalHardError("tofRatio", 1.1)).toBe("above_max")
    expect(intraopVitalHardError("spO2", 101)).toBe("above_max")
    expect(intraopVitalHardError("systolic", 301)).toBeNull()
    expect(intraopVitalHardError("heartRate", 39)).toBeNull()
    expect(intraopVitalHardError("temp", 27)).toBeNull()
    expect(intraopVitalHardError("cvp", -2)).toBeNull()
  })

  it("does not refuse a value that is only asked about (value-checks)", () => {
    expect(invalidIntraopVitalFields({ systolic: 301, heartRate: 39, temp: 42 })).toEqual([])
  })

  it("builds the cockpit snapshot from the latest observation of each field", () => {
    expect(latestVitalSnapshot([
      vital("2026-09-15T20:05:00.000Z", { bis: 50, tofRatio: 0.9 }),
      vital("2026-09-15T20:00:00.000Z", { systolic: 120, diastolic: 70, heartRate: 75 }),
    ])).toEqual({ bis: 50, tofRatio: 0.9, systolic: 120, diastolic: 70, heartRate: 75 })
  })
})

describe("intraop auto-fill limits (1.4.9)", () => {
  const chartStart = new Date("2026-09-26T10:00:00.000Z")
  const on = { enabled: true }
  const minutes = (m: number) => new Date(chartStart.getTime() + m * 60_000)
  const log = [vital("2026-09-26T10:00:00.000Z", { etco2: 35 })]

  it("never reaches more than 30 minutes back from now", () => {
    const planned = planAutoFillVitalEvents({
      log: [...log, vital("2026-09-26T11:31:00.000Z", { etco2: 35 })], chartStart, fromCol: 1, toCol: 24, preferences: on, now: minutes(122),
    })
    // now is column 24; the last 30 minutes are columns 19..24.
    expect(planned.map(item => item.col)).toEqual([19, 20, 21, 22, 23, 24])
  })

  it("copies a reading for 30 minutes after it was measured, then leaves the rows empty (10.18.0)", () => {
    const cols = (entries: typeof log) => planAutoFillVitalEvents({ log: entries, chartStart, fromCol: 1, toCol: 20, preferences: on }).map(item => item.col)
    expect(cols(log)).toEqual([1, 2, 3, 4, 5, 6])
    // A copy does not start the 30 minutes again; a new reading does.
    expect(cols([...log, vital("2026-09-26T10:30:00.000Z", { etco2: 35, autoFilled: true })])).toEqual([1, 2, 3, 4, 5])
    expect(cols([...log, vital("2026-09-26T10:50:00.000Z", { etco2: 38 })])).toEqual([1, 2, 3, 4, 5, 6, 11, 12, 13, 14, 15, 16])
  })

  it("copies nothing from an arrest until a reading made after it (10.18.0)", () => {
    const event = (minute: number, type: "complication" | "clinical_event", label: string) => ({ id: `${label}${minute}`, ts: minutes(minute).toISOString(), type, label })
    const cols = (entries: typeof log) => planAutoFillVitalEvents({ log: entries, chartStart, fromCol: 1, toCol: 6, preferences: on }).map(item => item.col)
    const arrest = event(12, "complication", "Cardiac arrest")
    const rosc = event(16, "clinical_event", "ROSC")
    expect(cols([...log, arrest])).toEqual([1])
    expect(cols([...log, event(12, "clinical_event", "CPR started")])).toEqual([1])
    expect(cols([...log, arrest, rosc])).toEqual([1])
    expect(cols([...log, arrest, rosc, vital(minutes(20).toISOString(), { etco2: 40 })])).toEqual([1, 5, 6])
    // A reading taken during the compressions is not carried past them either.
    expect(cols([...log, arrest, vital(minutes(14).toISOString(), { etco2: 12 }), rosc])).toEqual([1])
  })

  it("never fills the future or past the case end", () => {
    expect(planAutoFillVitalEvents({
      log, chartStart, fromCol: 1, toCol: 10, preferences: on, now: minutes(12),
    }).map(item => item.col)).toEqual([1, 2])
    expect(planAutoFillVitalEvents({
      log, chartStart, fromCol: 1, toCol: 10, preferences: on, now: minutes(30), endedAt: minutes(14),
    }).map(item => item.col)).toEqual([1, 2])
  })

  it("stops at the pause instant", () => {
    expect(planAutoFillVitalEvents({
      log: [...log, vital("2026-09-26T10:41:00.000Z", { etco2: 35 })], chartStart, fromCol: 1, toCol: 20, preferences: on, now: minutes(70), pauseAt: minutes(60).getTime(),
    }).map(item => item.col)).toEqual([9, 10, 11])
  })

  it("pauses 60 minutes after the last manual entry, not an auto-filled one", () => {
    const withAuto = [...log, vital("2026-09-26T10:40:00.000Z", { etco2: 35, autoFilled: true })]
    expect(isAutoFillPaused({ log: withAuto, chartStart, now: minutes(59) })).toBe(false)
    expect(isAutoFillPaused({ log: withAuto, chartStart, now: minutes(60) })).toBe(true)
    expect(isAutoFillPaused({ log: withAuto, chartStart, now: minutes(60), acknowledgedAt: minutes(50) })).toBe(false)
    // A future-dated draft is not activity.
    const planned = [...log, { id: "d", ts: "2026-09-26T13:00:00.000Z", type: "drug" as const, name: "X" }]
    expect(isAutoFillPaused({ log: planned, chartStart, now: minutes(61) })).toBe(true)
  })
})

describe("arterial line vitals (10.2.0)", () => {
  it("shows the IBP fields only when the invasive pressure monitor is ticked", () => {
    expect(vitalFieldVisibility(false, ["invasiveBP"]).showIbp).toBe(true)
    expect(vitalFieldVisibility(true, ["nbpMonitor"]).showIbp).toBe(false)
  })

  it("accepts the four new pressures as whole numbers from 0 to 400", () => {
    for (const key of ["ibpSystolic", "ibpDiastolic", "ibpMap", "nibpMap"] as const) {
      expect(INTRAOP_VITAL_KEYS).toContain(key)
      expect(INTRAOP_VITAL_RULES[key]).toEqual({ min: 0, max: 400, integer: true })
    }
  })
})

describe("an edit of a reading that another screen has corrected", () => {
  const seen = { id: "v", type: "vital", ts: "2026-12-26T10:00:00.000Z", systolic: 120, diastolic: 70, heartRate: 80 }
  const stored = { ...seen, systolic: 90, diastolic: 50 }

  it("keeps the other screen's correction and takes what this edit changed", () => {
    const sent = withChangedVitals(seen, { ...seen, heartRate: 60 })
    expect(sent).toMatchObject({ changedVitals: ["heartRate"] })
    expect(applyChangedVitals(stored, sent)).toEqual({ ...stored, heartRate: 60 })
  })

  it("a cleared value and a changed time count as changes", () => {
    const { heartRate: _cleared, ...rest } = seen
    const sent = withChangedVitals(seen, { ...rest, ts: "2026-12-26T10:05:00.000Z" })
    expect(applyChangedVitals(stored, sent)).toEqual({ id: "v", type: "vital", ts: "2026-12-26T10:05:00.000Z", systolic: 90, diastolic: 50 })
  })

  it("a value the other screen cleared stays cleared", () => {
    const { diastolic: _gone, ...cleared } = stored
    expect(applyChangedVitals(cleared, withChangedVitals(seen, { ...seen, heartRate: 60 }))).toEqual({ ...cleared, heartRate: 60 })
  })

  it("a copied reading never replaces one a clinician has taken over", () => {
    const copy = { ...seen, autoFilled: true }
    expect(applyChangedVitals(stored, withChangedVitals(copy, { ...copy, systolic: 130 }))).toEqual(stored)
  })

  it("nor does a late copy sent as a new entry, without the list; a measured reading replaces a copy", () => {
    expect(applyChangedVitals(stored, { ...seen, autoFilled: true })).toEqual(stored)
    expect(applyChangedVitals({ ...seen, autoFilled: true }, stored)).toEqual(stored)
  })

  it("is the edit as sent from an older app, for a new reading, and for anything but a reading; the list is never kept", () => {
    expect(applyChangedVitals(stored, seen)).toEqual(seen)
    expect(applyChangedVitals(undefined, { ...seen, changedVitals: ["systolic"] })).toEqual(seen)
    const drug = { id: "d", type: "drug", dose: "4" }
    expect(withChangedVitals(drug, { ...drug, dose: "8" })).toEqual({ ...drug, dose: "8" })
    expect(applyChangedVitals(drug, { ...drug, dose: "8", changedVitals: [] })).toEqual({ ...drug, dose: "8" })
  })
})
