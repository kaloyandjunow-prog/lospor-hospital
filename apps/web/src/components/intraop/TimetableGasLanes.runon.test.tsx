// @vitest-environment jsdom
import { cleanup, fireEvent, render } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key, useLocale: () => "en" }))
vi.mock("./ui-copy", () => ({
  useIntraopUiCopy: () => ({ gas: new Proxy({}, { get: (_t, key) => String(key) }) }),
}))
const openContinuous = vi.fn(() => true)
vi.mock("./TimetableMenuHost", () => ({
  useTimetableMenu: () => ({ openContinuous, facts: { nowCol: 1, ibw: null, tbw: null, tciPatient: null } }),
}))

import { AgentLane } from "./TimetableGasLanes"

afterEach(() => { cleanup(); openContinuous.mockClear() })

// Sevoflurane started in cell 0 and running at now (cell 1): the cells after it are empty, and a click there opens its menu.
const agent = { name: "Sevoflurane", startCol: 0, endCol: 1, percent: 2 }

function lane(over: Record<string, unknown> = {}) {
  const openPickerEmpty = vi.fn()
  const view = render(
    <AgentLane
      label="Agent" labelWidth={80} rowLabelClass="" rowCols={Array.from({ length: 8 }, (_, index) => index)} colStart={0} colEnd={8} colW={30}
      sel={null} setSel={() => {}} nowCol={1} discConfirmId={null} setDiscConfirmId={() => {}} agents={[{ ...agent, ...over } as never]} segmentAt={col => (col <= 1 ? ({ ...agent, ...over } as never) : null)}
      agentStyle={{ Sevoflurane: { bar: "", grip: "", text: "", border: "" } } as never} displayAgentName={name => name}
      drag={{ extendingAgent: null, extendHoverCol: null } as never}
      onCellDragOver={() => {}} onCellDrop={() => {}} onGripDragStart={() => {}} onDragEnd={() => {}}
      openPickerForSeg={() => {}} openPickerEmpty={openPickerEmpty} resumeSegment={() => {}} extendSegment={() => {}} removeSegment={() => {}} continueAgent={() => {}}
    />,
  )
  const cells = () => Array.from(view.container.querySelectorAll("[data-agent-cell]")) as HTMLElement[]
  return { cells, openPickerEmpty }
}

describe("an empty cell after a running agent, on the web (10.9.0)", () => {
  it("opens the agent's own menu dated to that cell, not the agent picker", () => {
    const { cells, openPickerEmpty } = lane()
    fireEvent.click(cells()[4]!)
    expect(openContinuous).toHaveBeenCalledWith(expect.objectContaining({ kind: "agent", key: "Sevoflurane", col: 4 }))
    expect(openPickerEmpty).not.toHaveBeenCalled()
  })

  it("does not take the cell after a stopped agent for a running one: that one has its own menu", () => {
    const { cells } = lane({ stopped: true })
    fireEvent.click(cells()[4]!)
    expect(openContinuous).toHaveBeenCalledWith(expect.objectContaining({ kind: "agent", key: "Sevoflurane", col: 4 }))
  })

  it("falls back to the picker when the cell is past the planned stop", () => {
    const { cells, openPickerEmpty } = lane({ plannedStopCol: 3 })
    fireEvent.click(cells()[6]!)
    expect(openPickerEmpty).toHaveBeenCalled()
  })
})
