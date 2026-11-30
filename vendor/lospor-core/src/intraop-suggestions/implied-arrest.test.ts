import { describe, expect, it } from "vitest"
import { parseIntraopAutomation } from "../intraop-automation"
import type { LogEvent } from "../intraop-types"
import { IMPLIED_ARREST_PREFIX, withImpliedArrest } from "./implied-arrest"
import { dueTimers } from "./timers"
import { suggestionLines, type SuggestionContext } from "./waiting"

const T0 = Date.parse("2026-11-02T10:00:00.000Z")
const at = (minutes: number) => new Date(T0 + minutes * 60_000).toISOString()
const ALL_ON = parseIntraopAutomation({
  enabled: true,
  groups: { treatmentSuggestions: true, reverseQuestions: true, readingQuestions: true, labQuestions: true, reminders: true, timers: true },
  vitalQuestions: { enabled: true },
})
let seq = 0
const clinical = (label: string, minutes: number): LogEvent => ({ id: `e${++seq}`, ts: at(minutes), type: "clinical_event", label })
const complication = (label: string, minutes: number): LogEvent => ({ id: `c${++seq}`, ts: at(minutes), type: "complication", label })
const context = (now = 5): SuggestionContext => ({ settings: ALL_ON, patient: { ageDays: 40 * 365, weightKg: 80 }, preop: {}, tofMonitor: false, keepLogging: true, labs: [], now: at(now) })
const arrestCards = (log: LogEvent[]) => suggestionLines(log, context()).filter(line => line.item.type === "card" && line.item.complication.label === "Cardiac arrest")

describe("a CPR started without the arrest logged", () => {
  it("is an arrest: the arrest card waits, anchored at the CPR", () => {
    const cpr = clinical("CPR started", 0)
    const lines = arrestCards([cpr])
    expect(lines).toHaveLength(1)
    expect(lines[0]!.ts).toBe(cpr.ts)
    expect(lines[0]!.key).toBe(`card:${IMPLIED_ARREST_PREFIX}${cpr.id}`)
  })

  it("starts the arrest timers too: the 2-minute rhythm check and adrenaline", () => {
    const kinds = dueTimers([clinical("CPR started", 0)], { ...context(3), startedAt: at(-10) } as never).map(item => item.kind)
    expect(kinds).toContain("arrestRhythmCheck")
    expect(kinds).toContain("arrestAdrenaline")
  })

  it("makes no second arrest when the arrest is logged too, in either order", () => {
    expect(arrestCards([complication("Cardiac arrest", 0), clinical("CPR started", 0.2)])).toHaveLength(1)
    // The arrest logged after the CPR is the same arrest, taken into the implied one: one card, still the implied one (its
    // answers and doses kept), and one set of timers.
    const cprFirst = [clinical("CPR started", 0), complication("Cardiac arrest", 0.2)]
    expect(arrestCards(cprFirst)).toHaveLength(1)
    expect(arrestCards(cprFirst)[0]!.key.startsWith(`card:${IMPLIED_ARREST_PREFIX}`)).toBe(true)
    const timers = dueTimers(cprFirst, { ...context(3), startedAt: at(-10) } as never).filter(item => item.kind === "arrestRhythmCheck")
    expect(timers).toHaveLength(1)
  })

  it("covers every CPR in the same arrest, and makes a new arrest for a CPR after ROSC", () => {
    expect(withImpliedArrest([clinical("CPR started", 0), clinical("CPR started", 4)]).filter(event => event.id.startsWith(IMPLIED_ARREST_PREFIX))).toHaveLength(1)
    const again = withImpliedArrest([clinical("CPR started", 0), clinical("ROSC", 6), clinical("CPR started", 9)])
    expect(again.filter(event => event.id.startsWith(IMPLIED_ARREST_PREFIX))).toHaveLength(2)
  })

  it("is not made when a logged arrest is still open, and does not touch the record", () => {
    const log = [complication("Cardiac arrest", 0), clinical("CPR started", 1)]
    expect(withImpliedArrest(log)).toEqual(log)
    const original = [clinical("CPR started", 0)]
    withImpliedArrest(original)
    expect(original).toHaveLength(1)
  })

  it("does nothing for a log without a CPR", () => {
    expect(withImpliedArrest([clinical("ROSC", 0)])).toEqual([clinical("ROSC", 0)].map(event => ({ ...event, id: expect.any(String) })))
  })
})
