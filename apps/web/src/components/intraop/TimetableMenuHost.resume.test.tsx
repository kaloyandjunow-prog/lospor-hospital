// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import type { LogEvent } from "@lospor/core/intraop-types"
import type { IntraopItemKind } from "@lospor/core/intraop-commands"

vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key, useLocale: () => "en" }))

import { TimetableMenuHost, useTimetableMenu } from "./TimetableMenuHost"

// 10.9.1: Resume, for everything that continues (an agent, the gas, jet ventilation, an infusion, a fluid): from now, a new start at
// the clicked cell; from the stop, the stop taken away. A second agent is started from a running agent's menu.
afterEach(cleanup)

const T0 = Date.parse("2026-11-29T20:30:00.000Z")
const at = (min: number) => new Date(T0 + min * 60_000).toISOString()

type Item = { kind: IntraopItemKind; key: string }
const logs: Record<string, { item: Item; events: LogEvent[] }> = {
  agent: { item: { kind: "agent", key: "Sevoflurane" }, events: [
    { id: "a1", ts: at(10), type: "agent_start", name: "Sevoflurane", value: "2", agentMode: "concurrent" },
    { id: "a2", ts: at(70), type: "agent_stop", name: "Sevoflurane", agentMode: "concurrent" }] },
  gas: { item: { kind: "gas", key: "gas" }, events: [
    { id: "g1", ts: at(10), type: "gas_start", fgf: 2, fio2: 50 } as LogEvent, { id: "g2", ts: at(70), type: "gas_stop" } as LogEvent] },
  jet: { item: { kind: "jet", key: "jet" }, events: [
    { id: "j1", ts: at(10), type: "jet_start" } as LogEvent, { id: "j2", ts: at(70), type: "jet_stop" } as LogEvent] },
  infusion: { item: { kind: "infusion", key: "inf-1" }, events: [
    { id: "i1", ts: at(10), type: "infusion_start", infId: "inf-1", name: "Propofol", rate: "10", unit: "mL/h" } as LogEvent,
    { id: "i2", ts: at(70), type: "infusion_stop", infId: "inf-1" } as LogEvent] },
  bag: { item: { kind: "fluid", key: "fl-1" }, events: [
    { id: "f1", ts: at(10), type: "fluid_start", fluidId: "fl-1", name: "Ringer", volume: "500", rate: "", unit: "mL", fluidEntryMode: "VOLUME" } as LogEvent,
    { id: "f2", ts: at(70), type: "fluid_end", fluidId: "fl-1", administeredVolumeMl: 180 } as LogEvent] },
  rate: { item: { kind: "fluid", key: "fl-2" }, events: [
    { id: "r1", ts: at(10), type: "fluid_start", fluidId: "fl-2", name: "Ringer", volume: "", rate: "600", unit: "mL/h", fluidEntryMode: "RATE" } as LogEvent,
    { id: "r2", ts: at(70), type: "fluid_end", fluidId: "fl-2" } as LogEvent] },
}

function setup(name: keyof typeof logs, col = 18, events: LogEvent[] = logs[name]!.events) {
  const applyOps = vi.fn()
  const dialogs = { changeDose: vi.fn(), changeSyringe: vi.fn(), switchAgent: vi.fn(), secondAgent: vi.fn(), stopWithData: vi.fn(() => false), editPoint: vi.fn(), repeatDose: vi.fn() }
  function Opener() {
    const menu = useTimetableMenu()
    return <button data-testid="open" onClick={() => menu?.openContinuous({ ...logs[name]!.item, col, rect: new DOMRect(10, 10, 30, 30), title: String(name) })}>open</button>
  }
  render(
    <TimetableMenuHost log={events} applyOps={applyOps} gridStartMs={T0} startedAt={new Date(at(0))} endedAt={null} timeZone="UTC" locale="en"
      readOnly={false} now={() => new Date(at(120))} dialogs={dialogs as never} facts={{ ibw: null, tbw: null, tciPatient: null, nowCol: 24 }} cursor={false}>
      <Opener />
    </TimetableMenuHost>,
  )
  fireEvent.click(screen.getByTestId("open"))
  return { applyOps, dialogs }
}

describe("Resume, from now, for everything that continues (10.9.1)", () => {
  for (const name of ["agent", "gas", "jet", "infusion", "bag", "rate"] as const) {
    it(`a stopped ${name}: the menu offers both ways, and Resume starts it again at the clicked cell`, () => {
      const { applyOps } = setup(name)
      expect(screen.getByTestId("cell-menu-resume")).toBeTruthy()
      expect(screen.getByTestId("cell-menu-resume_from_stop")).toBeTruthy()
      fireEvent.click(screen.getByTestId("cell-menu-resume"))
      const ops = applyOps.mock.calls[0]![0] as { add: LogEvent[]; remove: string[] }
      expect(ops.remove).toEqual([])
      expect(ops.add).toHaveLength(1)
      expect(ops.add[0]).toMatchObject({ ts: at(18 * 5) })
      expect(ops.add[0]!.type).toBe(logs[name]!.events[0]!.type)
    })

    it(`a stopped ${name}: Resume from the stop takes the stop away and writes nothing`, () => {
      const { applyOps } = setup(name)
      fireEvent.click(screen.getByTestId("cell-menu-resume_from_stop"))
      const ops = applyOps.mock.calls[0]![0] as { add: LogEvent[]; remove: string[] }
      expect(ops.remove).toEqual([logs[name]!.events[1]!.id])
      expect(ops.add).toEqual([])
    })
  }

  it("a bag starts again with what was left in it, not the whole bag", () => {
    const { applyOps } = setup("bag")
    fireEvent.click(screen.getByTestId("cell-menu-resume"))
    expect((applyOps.mock.calls[0]![0] as { add: LogEvent[] }).add[0]).toMatchObject({ type: "fluid_start", fluidId: "fl-1", volume: "320" })
  })

  it("a bag with nothing left says so, and writes nothing", () => {
    const events = logs.bag!.events.map(event => event.type === "fluid_end" ? { ...event, administeredVolumeMl: 500 } : event) as LogEvent[]
    const { applyOps } = setup("bag", 18, events)
    fireEvent.click(screen.getByTestId("cell-menu-resume"))
    expect(applyOps).not.toHaveBeenCalled()
    expect(screen.getByText("The bag is empty: nothing to resume.")).toBeTruthy()
  })

  it("a rate starts again at the same rate", () => {
    const { applyOps } = setup("rate")
    fireEvent.click(screen.getByTestId("cell-menu-resume"))
    expect((applyOps.mock.calls[0]![0] as { add: LogEvent[] }).add[0]).toMatchObject({ type: "fluid_start", fluidId: "fl-2", rate: "600" })
  })

  it("there is nothing to resume in a cell before the stop, or while it runs", () => {
    setup("agent", 8)
    expect(screen.queryByTestId("cell-menu-resume")).toBeNull()
    expect(screen.getByTestId("cell-menu-stop")).toBeTruthy()
  })
})

describe("a second agent (10.9.1)", () => {
  it("is offered in a running agent's menu and opens the agent picker at that cell", () => {
    const running = [logs.agent!.events[0]!]
    const { dialogs } = setup("agent", 8, running)
    fireEvent.click(screen.getByTestId("cell-menu-second_agent"))
    expect(dialogs.secondAgent).toHaveBeenCalledWith(expect.objectContaining({ kind: "agent", key: "Sevoflurane", col: 8 }))
  })

  it("is not offered for anything that is not an agent", () => {
    setup("infusion", 8, [logs.infusion!.events[0]!])
    expect(screen.queryByTestId("cell-menu-second_agent")).toBeNull()
  })
})
