import { describe, expect, it } from "vitest"
import { intraopResume, intraopResumeFromStop } from "./intraop-resume"
import { intraopContinuousMenu } from "./intraop-menu"
import type { LogEvent } from "./intraop-types"

const T0 = Date.parse("2026-11-29T20:30:00.000Z")
const at = (min: number) => new Date(T0 + min * 60_000).toISOString()
const ids = () => { let n = 0; return () => `new-${++n}` }

const sevo: LogEvent[] = [
  { id: "s1", ts: at(10), type: "agent_start", name: "Sevoflurane", value: "2", agentMode: "concurrent" },
  { id: "s2", ts: at(70), type: "agent_stop", name: "Sevoflurane", agentMode: "concurrent" },
]
const ITEM = { kind: "agent", key: "Sevoflurane" } as const

describe("continuing something that was stopped (10.9.1)", () => {
  it("writes a new start at the clicked cell with what the agent started with, and the gap stays", () => {
    const result = intraopResume(sevo, ITEM, at(90), at(95), ids())
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.events).toHaveLength(3)
    expect(result.events[2]).toMatchObject({ id: "new-1", type: "agent_start", name: "Sevoflurane", value: "2", ts: at(90), recordedAt: at(95) })
    expect(result.events.map(event => event.id)).toContain("s2")
  })

  it("refuses before the stop, and anything that was not stopped", () => {
    expect(intraopResume(sevo, ITEM, at(60), at(95), ids())).toEqual({ ok: false, refusal: "BEFORE_STOP" })
    expect(intraopResume([sevo[0]!], ITEM, at(90), at(95), ids())).toEqual({ ok: false, refusal: "NOT_STOPPED" })
    expect(intraopResume(sevo, { kind: "agent", key: "Desflurane" }, at(90), at(95), ids())).toEqual({ ok: false, refusal: "NOT_STOPPED" })
  })

  it("brings back the latest run only: an agent started again and still running is not stopped", () => {
    const again = [...sevo, { id: "s3", ts: at(80), type: "agent_start", name: "Sevoflurane", value: "1.5", agentMode: "concurrent" } as LogEvent]
    expect(intraopResume(again, ITEM, at(90), at(95), ids())).toEqual({ ok: false, refusal: "NOT_STOPPED" })
  })

  it("works the same for the gas and an infusion", () => {
    const gas: LogEvent[] = [
      { id: "g1", ts: at(10), type: "gas_start", fgf: 2, fio2: 50 } as LogEvent,
      { id: "g2", ts: at(40), type: "gas_stop" } as LogEvent,
    ]
    const inf: LogEvent[] = [
      { id: "i1", ts: at(10), type: "infusion_start", infId: "inf-1", name: "Propofol", rate: "10", unit: "mL/h" } as LogEvent,
      { id: "i2", ts: at(40), type: "infusion_stop", infId: "inf-1" } as LogEvent,
    ]
    expect(intraopResume(gas, { kind: "gas", key: "gas" }, at(50), at(50), ids())).toMatchObject({ ok: true })
    const resumed = intraopResume(inf, { kind: "infusion", key: "inf-1" }, at(50), at(50), ids())
    expect(resumed.ok && resumed.events[2]).toMatchObject({ type: "infusion_start", infId: "inf-1", rate: "10", ts: at(50) })
  })

  describe("a fluid", () => {
    const bag = (given: number | undefined): LogEvent[] => [
      { id: "f1", ts: at(10), type: "fluid_start", fluidId: "fl-1", name: "Ringer", volume: "500", rate: "", unit: "mL", fluidEntryMode: "VOLUME" } as LogEvent,
      { id: "f2", ts: at(40), type: "fluid_end", fluidId: "fl-1", ...(given == null ? {} : { administeredVolumeMl: given }) } as LogEvent,
    ]
    const FLUID = { kind: "fluid", key: "fl-1" } as const
    const rate: LogEvent[] = [
      { id: "r1", ts: at(10), type: "fluid_start", fluidId: "fl-2", name: "Ringer", volume: "", rate: "600", unit: "mL/h", fluidEntryMode: "RATE" } as LogEvent,
      { id: "r2", ts: at(40), type: "fluid_end", fluidId: "fl-2" } as LogEvent,
    ]

    it("on a bag starts again with what was left, not the full bag", () => {
      const result = intraopResume(bag(180), FLUID, at(50), at(50), ids())
      expect(result.ok && result.events[2]).toMatchObject({ type: "fluid_start", fluidId: "fl-1", volume: "320", ts: at(50) })
    })

    it("a bag with no recorded volume given starts again with the whole bag; an empty bag is refused", () => {
      const whole = intraopResume(bag(undefined), FLUID, at(50), at(50), ids())
      expect(whole.ok && whole.events[2]).toMatchObject({ volume: "500" })
      expect(intraopResume(bag(500), FLUID, at(50), at(50), ids())).toEqual({ ok: false, refusal: "BAG_EMPTY" })
    })

    it("on a rate starts again at the same rate; there is no bag to count", () => {
      const result = intraopResume(rate, { kind: "fluid", key: "fl-2" }, at(50), at(50), ids())
      expect(result.ok && result.events[2]).toMatchObject({ type: "fluid_start", fluidId: "fl-2", rate: "600", volume: "", ts: at(50) })
    })
  })

  describe("from the stop", () => {
    it("takes the stop away: it runs on, with nothing written in its place", () => {
      expect(intraopResumeFromStop(sevo, ITEM)).toEqual({ ok: true, events: [sevo[0]] })
    })

    it("a bag goes on from what it had given: the stop goes, the bag stays", () => {
      const bag: LogEvent[] = [
        { id: "f1", ts: at(10), type: "fluid_start", fluidId: "fl-1", volume: "500", rate: "", unit: "mL", fluidEntryMode: "VOLUME" } as LogEvent,
        { id: "f2", ts: at(40), type: "fluid_end", fluidId: "fl-1", administeredVolumeMl: 180 } as LogEvent,
      ]
      expect(intraopResumeFromStop(bag, { kind: "fluid", key: "fl-1" })).toEqual({ ok: true, events: [bag[0]] })
    })

    it("refuses what is not stopped, and what already runs again", () => {
      expect(intraopResumeFromStop([sevo[0]!], ITEM)).toEqual({ ok: false, refusal: "NOT_STOPPED" })
      const again = [...sevo, { id: "s3", ts: at(80), type: "agent_start", name: "Sevoflurane", value: "1.5", agentMode: "concurrent" } as LogEvent]
      expect(intraopResumeFromStop(again, ITEM)).toEqual({ ok: false, refusal: "NOT_STOPPED" })
    })
  })

  it("the menu offers both ways after a stop, and Delete here in the stop's own cell", () => {
    expect(intraopContinuousMenu(sevo, ITEM, { start: at(90), end: at(95) }, { now: at(100) })).toEqual(["resume", "resume_from_stop", "fix_start", "fix_end", "delete_whole"])
    expect(intraopContinuousMenu(sevo, ITEM, { start: at(70), end: at(75) }, { now: at(100) })).toEqual(["resume", "resume_from_stop", "fix_start", "fix_end", "delete_here", "delete_whole"])
    expect(intraopContinuousMenu(sevo, ITEM, { start: at(90), end: at(95) }, { now: at(100), endedAt: at(80) })).toEqual([])
  })
})
