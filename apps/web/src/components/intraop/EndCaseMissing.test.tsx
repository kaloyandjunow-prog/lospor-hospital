// @vitest-environment jsdom
import { fireEvent, render, screen, within } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import type { IntraopAttentionEntry } from "@/lib/use-intraop-attention"
import { EndCaseModal, type EndCaseModalProps } from "./EndCaseModal"
import { endCaseMissing, endCaseMissingItems } from "./EndCaseMissing"

vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key, useLocale: () => "bg" }))

const DONE: Record<string, unknown> = {
  startedAt: "2026-10-04T08:00:00Z", techniques: ["GA"], airwayDevices: ["ETT"], positions: ["SUPINE"],
  ecg: true, vascularAccesses: ["PIV"], vitals: [{ hr: 70 }], drugs: [{ drugId: "propofol" }],
  fluids: [{ type: "RL" }], complications: "None",
}
const END = "2026-10-04T10:00:00Z"

/** The window over a record that its answers change, as the form does. */
function open(record: Record<string, unknown>, props: Partial<EndCaseModalProps> = {}) {
  const current = { ...record }
  const onGo = vi.fn()
  const onConfirm = vi.fn<EndCaseModalProps["onConfirm"]>()
  const onDismiss = vi.fn()
  const missing = endCaseMissing({
    record: () => current, locale: "bg", onGo,
    positions: [{ value: "SUPINE", label: "По гръб" }, { value: "PRONE", label: "По корем" }],
    setField: (field, value) => { current[field] = value },
  })
  render(<EndCaseModal agents={[]} infusions={[]} fluids={[]} weightBasis={{}} endAt={END} missing={missing} onDismiss={onDismiss} onConfirm={onConfirm} {...props} />)
  return { current, onGo, onConfirm, onDismiss }
}
const confirm = () => screen.getByRole("button", { name: "Потвърди приключването" }) as HTMLButtonElement

describe("what is missing, asked in the End case window", () => {
  it("lists nothing for a complete record", () => {
    open(DONE)
    expect(screen.queryByTestId("end-case-missing")).toBeNull()
    expect(confirm().disabled).toBe(false)
  })

  it("does not ask about a case without fluids", () => {
    expect(endCaseMissingItems({ ...DONE, fluids: [] }, END)).toEqual([])
  })

  it("takes the position and the complications in place, and shows what was answered", () => {
    const { current } = open({ ...DONE, positions: [], complications: "" })
    fireEvent.click(screen.getByRole("button", { name: "По гръб" }))
    fireEvent.click(screen.getByRole("button", { name: "Без усложнения" }))
    expect(current).toMatchObject({ positions: ["SUPINE"], complications: "Без усложнения" })
    expect(screen.getByRole("button", { name: "✓ По гръб" })).toBeTruthy()
    // A slip is taken back on the same button.
    fireEvent.click(screen.getByRole("button", { name: "✓ По гръб" }))
    expect(current.positions).toEqual([])
  })

  it("lets the case end without an optional part, and never without a required one", () => {
    const optional = open({ ...DONE, complications: "" })
    fireEvent.click(confirm())
    expect(optional.onConfirm).toHaveBeenCalledTimes(1)
  })

  it("keeps Confirm locked for a required part and leads to it", () => {
    const { onGo, onConfirm, onDismiss } = open({ ...DONE, techniques: [] })
    expect(confirm().disabled).toBe(true)
    fireEvent.click(confirm())
    expect(onConfirm).not.toHaveBeenCalled()
    fireEvent.click(within(screen.getByTestId("end-case-missing-missing_technique")).getByRole("button"))
    expect(onDismiss).toHaveBeenCalled()
    expect(onGo).toHaveBeenCalledWith("technique")
  })
})

describe("nothing running is left behind", () => {
  const infusion = { id: "i1", name: "Propofol", rate: "6", unit: "mg/kg/hr", startCol: 0, endCol: 4, color: "#8b5cf6" } as unknown as EndCaseModalProps["infusions"][number]
  const agent = { name: "Sevoflurane", startCol: 0, endCol: 4, percent: 2 } as unknown as EndCaseModalProps["agents"][number]
  const fluid = { id: "f1", name: "Ringer lactate", category: "Crystalloids", startCol: 0, endCol: 4, volume: "500", color: "#06b6d4" } as unknown as EndCaseModalProps["fluids"][number]
  const gas = { id: "g1", fgf: 2, fio2: 50, startCol: 0, endCol: 4 } as unknown as NonNullable<EndCaseModalProps["gasSettings"]>[number]

  it("stays locked until the infusion, the agent, the fluid and the gas are all answered", () => {
    const { onConfirm } = open(DONE, { infusions: [infusion], agents: [agent], fluids: [fluid], gasSettings: [gas] })
    const stops = () => screen.getAllByRole("button", { name: "Прекрати" })
    expect(stops()).toHaveLength(4)
    for (const button of stops()) {
      expect(confirm().disabled).toBe(true)
      fireEvent.click(button)
    }
    fireEvent.click(confirm())
    expect(onConfirm).toHaveBeenCalledWith(expect.objectContaining({
      discontinuedInfusionIds: ["i1"], discontinuedAgentCols: [0], discontinuedGasIds: ["g1"],
      finalizedFluidWithAmounts: [expect.objectContaining({ id: "f1", amount: 500 })],
    }))
  })

  it("skipping what is missing does not skip what is running", () => {
    const { onConfirm } = open({ ...DONE, complications: "" }, { infusions: [infusion] })
    expect(screen.getByTestId("end-case-running")).toBeTruthy()
    expect(screen.getByTestId("end-case-missing")).toBeTruthy()
    fireEvent.click(confirm())
    expect(onConfirm).not.toHaveBeenCalled()
  })

  it("stays locked with an entry after the end", () => {
    const first = open(DONE, { afterEnd: [{ key: "late", kind: "after_end", actions: [], title: "x" } as unknown as IntraopAttentionEntry] })
    expect(confirm().disabled).toBe(true)
    expect(first.onConfirm).not.toHaveBeenCalled()
  })

  it("does not record another amount than the one on screen", () => {
    const row = { key: "rl", name: "Ringer lactate", category: "Crystalloids", calculatedMl: 500, manualMl: null, manualTs: null, countedMl: 500 }
    const { onConfirm } = open(DONE, { fluids: [fluid], fluidTotalsAt: () => [row] })
    fireEvent.click(screen.getByRole("button", { name: "Прекрати" }))
    fireEvent.click(screen.getByTestId("fluid-total-edit-rl"))
    const box = screen.getByRole("spinbutton")
    fireEvent.focus(box)
    fireEvent.change(box, { target: { value: "60000" } })
    expect(confirm().disabled).toBe(true)
    fireEvent.change(box, { target: { value: "300" } })
    // Without Done: what stands in the box is what is recorded.
    fireEvent.click(confirm())
    expect(onConfirm.mock.calls[0]?.[0].fluidTotals).toEqual([{ row, volumeMl: 300 }])
  })
})

describe("what the check lists", () => {
  it("leaves out what the window's first part settles, and everything after recovery", () => {
    const running = { ...DONE, keyEvents: { log: [{ id: "i1", ts: "2026-10-04T08:05:00Z", type: "infusion_start", infId: "p1", name: "Propofol", rate: "6", unit: "mg/kg/h" }] } }
    expect(endCaseMissingItems(running, END)).toEqual([])
    expect(endCaseMissingItems({ startedAt: "2026-10-04T08:00:00Z" }, END).find(item => item.kind === "missing_technique")).toMatchObject({ required: true, area: "technique" })
  })
})
