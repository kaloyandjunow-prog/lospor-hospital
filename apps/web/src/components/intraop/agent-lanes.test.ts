import { describe, expect, it } from "vitest"
import { agentLanes } from "./agent-lanes"

const seg = (name: string, startCol: number, stopped = false) => ({ name, startCol, stopped })

describe("the lanes of the volatile agents (10.9.1)", () => {
  it("is one empty lane, to start the first agent, while there is none", () => {
    expect(agentLanes([], name => name, "Inh. Agent")).toEqual([{ key: "agent-new", label: "Inh. Agent", agents: [] }])
  })

  it("is only the started agent's own row once one is started: no empty row beside it", () => {
    const lanes = agentLanes([seg("Sevoflurane", 2)], name => name, "Inh. Agent")
    expect(lanes.map(lane => lane.key)).toEqual(["agent-Sevoflurane"])
  })

  it("keeps the row of a stopped agent, with its cells empty after the stop", () => {
    const lanes = agentLanes([seg("Sevoflurane", 2, true)], name => name, "Inh. Agent")
    expect(lanes).toHaveLength(1)
    expect(lanes[0]!.agents[0]!.stopped).toBe(true)
  })

  it("gives a second agent its own row, and keeps the runs of one agent in one row", () => {
    const lanes = agentLanes([seg("Sevoflurane", 2, true), seg("Desflurane", 5), seg("Sevoflurane", 9)], name => name.toUpperCase(), "x")
    expect(lanes.map(lane => lane.label)).toEqual(["SEVOFLURANE", "DESFLURANE"])
    expect(lanes[0]!.agents).toHaveLength(2)
  })
})
