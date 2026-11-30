import { describe, expect, it } from "vitest"
import { intraopRunningAtEnd } from "./intraop-menu"

import { evaluateCaseFinalization, evaluateIntraopReadiness } from "./clinical-validation"
import {
  intraopCanFinalise,
  intraopConfirmStop,
  intraopEndCaseStopIds,
  intraopMoveToEnd,
  intraopUnconfirmedStops,
} from "./intraop-commands"
import { projectIntraopEvents, stopEnteredAhead } from "./intraop-engine"
import { fluidRateAtColumn, gasSettingsAtColumn, rateAtColumn } from "./intraop-summary"
import { timetableEditToEventOps } from "./intraop-timetable-edit"
import { calcInfusionTotal, calculateDeliveredFluidTotals } from "./intraop-totals"
import { parseLegacyKeyEvents, type LogEvent, type TimetableData } from "./intraop-types"

// The time engine in 9.13.0: what is still to come is drawn and counts for
// nothing; a stop dated ahead of its entry is asked about when it arrives.

const start = "2026-09-27T14:00:00.000Z"
const at = (minutes: number) => new Date(Date.parse(start) + minutes * 60_000).toISOString()
const read = (events: LogEvent[], minutes: number, endedAt?: number) =>
  projectIntraopEvents(events, {
    start,
    openThrough: at(minutes),
    ...(endedAt != null ? { endedAt: at(endedAt) } : {}),
  })

describe("a change dated after now", () => {
  const infusion: LogEvent[] = [
    { id: "s", ts: at(0), type: "infusion_start", infId: "i", name: "Nitroglycerin", rate: "60", unit: "mcg/min" },
    { id: "r", ts: at(45), type: "infusion_rate", infId: "i", rate: "120", unit: "mcg/min" },
  ]

  it("is drawn as planned and changes neither the rate nor the total", () => {
    const [bar] = read(infusion, 13).infusions
    expect(bar.rateChanges).toEqual([expect.objectContaining({ eventId: "r", col: 9, planned: true })])
    expect(rateAtColumn(bar, 9).rate).toBe(60)
    expect(bar.rate).toBe(60)
    expect(calcInfusionTotal(bar).amount).toBe(60 * 13)
  })

  it("counts from its own minute once that minute has passed", () => {
    const [bar] = read(infusion, 60).infusions
    expect(bar.rateChanges?.[0].planned).toBeUndefined()
    expect(calcInfusionTotal(bar).amount).toBe(60 * 45 + 120 * 15)
  })

  it("is not counted even when it falls in the current five-minute column", () => {
    const [bar] = read([infusion[0], { ...infusion[1], ts: at(14) }], 13).infusions
    expect(bar.endCol).toBe(2)
    expect(bar.rateChanges?.[0]).toMatchObject({ col: 2, planned: true })
    expect(calcInfusionTotal(bar).amount).toBe(60 * 13)
  })

  it("works the same for a fluid rate and a gas setting", () => {
    const chart = read([
      { id: "f", ts: at(0), type: "fluid_start", fluidId: "fl", name: "Ringer", category: "Crystalloids", fluidEntryMode: "RATE", rate: "600", unit: "mL/h" },
      { id: "fr", ts: at(40), type: "fluid_rate", fluidId: "fl", rate: "1200", unit: "mL/h" },
      { id: "g", ts: at(0), type: "gas_start", fgf: 2, carrierGas: "air", fio2: 50 },
      { id: "gc", ts: at(40), type: "gas_change", fgf: 1, carrierGas: "air", fio2: 40 },
    ], 30)
    expect(chart.fluids[0].rateChanges?.[0]).toMatchObject({ planned: true })
    expect(fluidRateAtColumn(chart.fluids[0], 8).rate).toBe(600)
    expect(calculateDeliveredFluidTotals(chart.fluids, at(30)).crystalloids).toBe(300)
    expect(chart.gasSettings?.[0].settingsChanges?.[0]).toMatchObject({ planned: true })
    expect(gasSettingsAtColumn(chart.gasSettings![0], 6)?.fgf).toBe(2)
  })
})

describe("a stop entered ahead of its time", () => {
  // Dragged at 14:13 to stop at 14:43.
  const events: LogEvent[] = [
    { id: "s", ts: at(0), type: "infusion_start", infId: "i", name: "Remifentanil", rate: "0.1", unit: "mcg/kg/min" },
    { id: "stop", ts: at(43), recordedAt: at(13), type: "infusion_stop", infId: "i" },
  ]

  it("is planned until its time", () => {
    const [bar] = read(events, 20).infusions
    expect(bar).toMatchObject({ plannedStopCol: 8 })
    expect(bar.stopped).toBeFalsy()
    expect(bar.stopUnconfirmed).toBeUndefined()
  })

  it("then applies, and asks whether it really stopped", () => {
    const [bar] = read(events, 50).infusions
    expect(bar).toMatchObject({ stopped: true, endCol: 8, stopUnconfirmed: true })
    expect(intraopUnconfirmedStops(events, at(50)).map(event => event.id)).toEqual(["stop"])
  })

  it("stops asking once confirmed", () => {
    const confirmed = events.map(event => event.id === "stop" ? intraopConfirmStop(event) : event)
    expect(read(confirmed, 50).infusions[0].stopUnconfirmed).toBeUndefined()
    expect(intraopUnconfirmedStops(confirmed, at(50))).toEqual([])
  })

  it("is not asked about when it was entered at its own time, or saved before 9.13.0", () => {
    expect(stopEnteredAhead({ ts: at(20), recordedAt: at(20) })).toBe(false)
    expect(stopEnteredAhead({ ts: at(20), recordedAt: at(19.5) })).toBe(false)
    expect(stopEnteredAhead({ ts: at(20) })).toBe(false)
    // Charted late: dated before it was entered.
    expect(stopEnteredAhead({ ts: at(20), recordedAt: at(35) })).toBe(false)
  })

  it("blocks finalising while unconfirmed", () => {
    expect(intraopCanFinalise(events, at(60))).toBe(false)
    const result = evaluateCaseFinalization({
      clinicalMode: "ADULT",
      intraop: { startedAt: start, endedAt: at(60), keyEvents: { log: events } },
    } as Parameters<typeof evaluateCaseFinalization>[0])
    expect(result.issues.map(issue => issue.code)).toContain("unconfirmed_stops")
  })

  // Asked while still in intraop (10.9.0), where it can be settled, not first at finalising from the postoperative screen.
  it("blocks leaving intraop while unconfirmed, and says so once, not twice at finalising", () => {
    const intraop = { startedAt: start, endedAt: at(60), techniques: ["GENERAL"], keyEvents: { log: events } }
    const blockers = evaluateIntraopReadiness(intraop).blockers.map(issue => issue.code)
    expect(blockers).toContain("unconfirmed_stops")
    const confirmed = events.map(event => event.id === "stop" ? intraopConfirmStop(event) : event)
    expect(evaluateIntraopReadiness({ ...intraop, keyEvents: { log: confirmed } }).blockers.map(issue => issue.code)).not.toContain("unconfirmed_stops")
    const finalising = evaluateCaseFinalization({ clinicalMode: "ADULT", intraop } as Parameters<typeof evaluateCaseFinalization>[0])
    expect(finalising.issues.filter(issue => issue.code === "unconfirmed_stops")).toHaveLength(1)
  })

  it("blocks leaving intraop with a planned entry still dated after the end", () => {
    const planned: LogEvent = { id: "late", ts: at(90), type: "drug", name: "Ondansetron", dose: "4", unit: "mg" }
    const blockers = evaluateIntraopReadiness({ startedAt: start, endedAt: at(60), techniques: ["GENERAL"], keyEvents: { log: [...events, planned] } }).blockers.map(issue => issue.code)
    expect(blockers).toContain("entries_after_case_end")
  })
})

describe("an entry after the end, marked as having happened", () => {
  it("moves to the end, and a stop moved there is one Resume offers to remove", () => {
    const stop: LogEvent = { id: "stop", ts: at(45), recordedAt: at(13), type: "infusion_stop", infId: "i" }
    const moved = intraopMoveToEnd(stop, at(30))
    expect(moved).toMatchObject({ ts: at(30), endCaseStop: true })
    expect(intraopEndCaseStopIds([moved])).toEqual(["stop"])
    const drug: LogEvent = { id: "d", ts: at(45), type: "drug", name: "Ondansetron", dose: "4", unit: "mg" }
    expect(intraopMoveToEnd(drug, at(30)).endCaseStop).toBeUndefined()
  })
})

describe("web chart edits", () => {
  const log: LogEvent[] = [
    { id: "s", ts: at(0), type: "infusion_start", infId: "i", name: "Propofol", rate: "6", unit: "mg/kg/hr" },
    { id: "stop", ts: at(20), recordedAt: at(5), stopConfirmed: true, type: "infusion_stop", infId: "i" },
  ]

  it("record when each change was entered, and a moved stop is a new guess", () => {
    const before = read(log, 13)
    const after = JSON.parse(JSON.stringify(before)) as TimetableData
    after.infusions = after.infusions.map(bar => ({ ...bar, plannedStopCol: 9 }))
    const ops = timetableEditToEventOps({ log, before, after, chartStart: start, now: at(13), newId: () => "n" })
    const stop = ops.update.find(event => event.id === "stop")
    expect(stop).toMatchObject({ ts: at(45), recordedAt: at(13) })
    expect(stop?.stopConfirmed).toBeUndefined()
  })
})

describe("a saved chart read back", () => {
  it("keeps the instants, the recorded basis, the planned marks and the event links", () => {
    const chart = read([
      { id: "s", ts: at(0), type: "infusion_start", infId: "i", name: "Propofol", rate: "6", unit: "mg/kg/hr", calculationBasis: "TBW" },
      { id: "r", ts: at(40), type: "infusion_rate", infId: "i", rate: "4", unit: "mg/kg/hr" },
      { id: "e", ts: at(50), recordedAt: at(10), type: "infusion_stop", infId: "i" },
    ], 20)
    const [bar] = parseLegacyKeyEvents(JSON.parse(JSON.stringify(chart))).infusions ?? []
    expect(bar).toMatchObject({
      startTs: at(0), calculationBasis: "TBW", startEventId: "s", stopEventId: "e", plannedStopCol: 10,
    })
    expect(bar.rateChanges?.[0]).toMatchObject({ eventId: "r", ts: at(40), planned: true })
  })
})

describe("entry times on the PWA's own edits", () => {
  it("stamp new and re-timed events, and a re-timed stop loses its confirmation", async () => {
    const { stampEnteredEvents } = await import("./intraop-commands")
    const previous: LogEvent[] = [
      { id: "s", ts: at(0), recordedAt: at(0), type: "infusion_start", infId: "i", name: "Propofol", rate: "6", unit: "mg/kg/hr" },
      { id: "stop", ts: at(20), recordedAt: at(5), stopConfirmed: true, type: "infusion_stop", infId: "i" },
    ]
    const next: LogEvent[] = [
      previous[0],
      { ...previous[1], ts: at(40) },
      { id: "d", ts: at(12), type: "drug", name: "Ondansetron", dose: "4", unit: "mg" },
    ]
    const stamped = stampEnteredEvents(previous, next, at(13))
    expect(stamped[0]).toBe(previous[0])
    expect(stamped[1]).toMatchObject({ ts: at(40), recordedAt: at(13) })
    expect(stamped[1].stopConfirmed).toBeUndefined()
    expect(stamped[2]).toMatchObject({ recordedAt: at(13) })
  })
})

describe("rows on the PWA chart", () => {
  it("show a planned change in its own row with its new rate, and an unconfirmed stop in the stop's row", async () => {
    const { runningItemsByColumn } = await import("./intraop-summary")
    const chart = read([
      { id: "s", ts: at(0), type: "infusion_start", infId: "i", name: "Nitroglycerin", rate: "60", unit: "mcg/min" },
      { id: "r", ts: at(45), type: "infusion_rate", infId: "i", rate: "120", unit: "mcg/min" },
      { id: "s2", ts: at(0), type: "infusion_start", infId: "j", name: "Remifentanil", rate: "0.1", unit: "mcg/kg/min" },
      { id: "stop", ts: at(10), recordedAt: at(2), type: "infusion_stop", infId: "j" },
    ], 13)
    const rows = runningItemsByColumn(chart, [2, 9])
    expect(rows.get(9)).toEqual([expect.objectContaining({ name: "Nitroglycerin", rate: 120, plannedChange: true })])
    expect(rows.get(2)).toEqual(expect.arrayContaining([
      expect.objectContaining({ name: "Remifentanil", stopUnconfirmed: true, stopEventId: "stop" }),
      expect.objectContaining({ name: "Nitroglycerin", rate: 60 }),
    ]))
  })
})

describe("what is still running at the case end (10.9.0)", () => {
  const infusionStart: LogEvent = { id: "i1", ts: at(5), type: "infusion_start", infId: "prop", name: "Propofol", rate: "4", unit: "mg/kg/hr" }
  const infusionStop: LogEvent = { id: "i2", ts: at(40), type: "infusion_stop", infId: "prop" }
  const intraop = (log: LogEvent[]) => ({ startedAt: start, endedAt: at(60), techniques: ["GENERAL"], keyEvents: { log } })

  it("is a blocker for leaving intraop: it ran and was neither stopped nor marked as continuing", () => {
    expect(intraopRunningAtEnd([infusionStart], at(60))).toEqual([{ kind: "infusion", key: "prop" }])
    expect(evaluateIntraopReadiness(intraop([infusionStart])).blockers.map(issue => issue.code)).toContain("running_at_case_end")
  })

  it("is settled by a stop before the end, and by a stop at the end marked as continuing after the case", () => {
    expect(intraopRunningAtEnd([infusionStart, infusionStop], at(60))).toEqual([])
    const continuing: LogEvent = { ...infusionStop, ts: at(60), endCaseStop: true, continuesAfterEnd: true }
    expect(intraopRunningAtEnd([infusionStart, continuing], at(60))).toEqual([])
    expect(evaluateIntraopReadiness(intraop([infusionStart, continuing])).blockers.map(issue => issue.code)).not.toContain("running_at_case_end")
  })

  it("reads agents as the chart does: a switch ends the agent before it, and a stop with no name stops whatever runs", () => {
    const sevo: LogEvent = { id: "a1", ts: at(5), type: "agent_start", name: "Sevoflurane" } as LogEvent
    const des: LogEvent = { id: "a2", ts: at(20), type: "agent_start", name: "Desflurane" } as LogEvent
    const stop: LogEvent = { id: "a3", ts: at(50), type: "agent_stop" } as LogEvent
    expect(intraopRunningAtEnd([sevo, des, stop], at(60))).toEqual([])
    expect(intraopRunningAtEnd([sevo, des], at(60))).toEqual([{ kind: "agent", key: "Desflurane" }])
  })

  it("does not ask about an item whose stop is planned after the end: that stop is its own question", () => {
    const plannedStop: LogEvent = { ...infusionStop, ts: at(90) }
    expect(intraopRunningAtEnd([infusionStart, plannedStop], at(60))).toEqual([])
    const codes = evaluateIntraopReadiness(intraop([infusionStart, plannedStop])).blockers.map(issue => issue.code)
    expect(codes).toContain("entries_after_case_end")
    expect(codes).not.toContain("running_at_case_end")
  })

  it("leaves jet ventilation out: End case offers no stop for it, so it would block leaving for good", () => {
    const jet: LogEvent = { id: "j1", ts: at(5), type: "jet_start" } as LogEvent
    expect(intraopRunningAtEnd([jet], at(60))).toEqual([])
    const gas: LogEvent = { id: "g1", ts: at(5), type: "gas_start" } as LogEvent
    expect(intraopRunningAtEnd([gas], at(60))).toEqual([{ kind: "gas", key: "gas" }])
  })

  it("does not count what had not started by the end, and counts each item once", () => {
    const later: LogEvent = { ...infusionStart, id: "i9", ts: at(70), infId: "other", name: "Remifentanil" }
    expect(intraopRunningAtEnd([infusionStart, later], at(60))).toEqual([{ kind: "infusion", key: "prop" }])
  })

  it("is asked once when finalising, with the intraop issues", () => {
    const result = evaluateCaseFinalization({ clinicalMode: "ADULT", intraop: intraop([infusionStart]) } as Parameters<typeof evaluateCaseFinalization>[0])
    expect(result.issues.filter(issue => issue.code === "running_at_case_end")).toHaveLength(1)
  })
})
