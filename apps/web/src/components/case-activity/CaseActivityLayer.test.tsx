// @vitest-environment jsdom
import { act, render } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type { CaseActivitySnapshot } from "@/lib/case-activity-store"

const state = vi.hoisted(() => ({ snapshot: null as unknown as CaseActivitySnapshot }))
vi.mock("@/lib/case-activity-store", () => ({
  useCaseActivityStore: () => state.snapshot,
  reportCaseSection: vi.fn(),
}))

import { CaseActivityLayer } from "./CaseActivityLayer"

const snapshot = (sectionOfColleague: string | null): CaseActivitySnapshot => ({
  caseId: "c1",
  presence: {
    activity: true,
    screens: 2,
    people: [
      { name: "Д-р Мария Петрова", you: false, userId: "maria", section: sectionOfColleague },
      { name: "Д-р Иван Иванов", you: true, userId: "ivan", section: null },
    ],
  },
  activity: null,
  glow: { entries: {}, sections: {}, fields: {} },
})

// Editing cues (10.15.0): the layer draws onto the page's own elements and leaves them as it found them.
describe("the editing cues layer", () => {
  let observers = 0
  beforeEach(() => {
    vi.useFakeTimers()
    observers = 0
    vi.stubGlobal("CSS", { escape: (value: string) => value }) // jsdom has none
    vi.stubGlobal("IntersectionObserver", class { constructor() { observers += 1 } observe() {} disconnect() {} })
    document.body.innerHTML = `<a id="link" data-activity-anchor="preop-sec-airway">Airway</a><section id="preop-sec-airway"><div>card</div></section>`
    state.snapshot = snapshot("preop:airway")
  })
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

  const slots = () => document.querySelectorAll("[data-activity-slot]").length

  it("does not start over every two seconds while the page has not changed", async () => {
    render(<CaseActivityLayer caseId="c1" part="preop" />)
    await act(async () => { await vi.advanceTimersByTimeAsync(10) })
    const started = observers
    expect(started).toBeGreaterThan(0)
    await act(async () => { await vi.advanceTimersByTimeAsync(10_000) })
    expect(observers).toBe(started)
  })

  it("puts a colleague on the section's link, takes the container out when they leave, and when it closes", async () => {
    const view = render(<CaseActivityLayer caseId="c1" part="preop" />)
    await act(async () => { await vi.advanceTimersByTimeAsync(10) })
    expect(document.getElementById("link")!.textContent).toContain("МП")
    expect(slots()).toBe(1)

    state.snapshot = snapshot(null) // Maria left the section
    view.rerender(<CaseActivityLayer caseId="c1" part="preop" />)
    await act(async () => { await vi.advanceTimersByTimeAsync(10) })
    expect(slots()).toBe(0)
    expect(document.getElementById("link")!.style.position).toBe("")

    state.snapshot = snapshot("preop:airway")
    view.rerender(<CaseActivityLayer caseId="c1" part="preop" />)
    await act(async () => { await vi.advanceTimersByTimeAsync(10) })
    expect(slots()).toBe(1)
    view.unmount()
    expect(slots()).toBe(0)
  })

  it("glows a colleague's entry that reaches the chart after the cue was heard, and takes the glow off again", async () => {
    state.snapshot = { ...snapshot(null), glow: { entries: { e1: "maria" }, sections: {}, fields: {} } }
    const view = render(<CaseActivityLayer caseId="c1" part="intraop" />)
    await act(async () => { await vi.advanceTimersByTimeAsync(10) })
    expect(document.querySelector("[data-activity-glow]")).toBeNull() // not on the chart yet

    const entry = document.createElement("div")
    entry.setAttribute("data-tt-point", "e1")
    document.body.appendChild(entry) // the pull brought it in
    await act(async () => { await vi.advanceTimersByTimeAsync(2_100) })
    expect(entry.hasAttribute("data-activity-glow")).toBe(true)

    state.snapshot = snapshot(null) // the glow time is over
    view.rerender(<CaseActivityLayer caseId="c1" part="intraop" />)
    await act(async () => { await vi.advanceTimersByTimeAsync(2_100) })
    expect(entry.hasAttribute("data-activity-glow")).toBe(false)
  })
})

describe("the chart's lane names", () => {
  it("covers the lanes named after their contents, not only the fixed ones", async () => {
    const { activityLaneOf } = await import("./CaseActivityLayer")
    expect(activityLaneOf("drugs")).toBe("drugs")
    expect(activityLaneOf("gas")).toBe("agents")
    expect(activityLaneOf("infusion:Noradrenaline")).toBe("infusions")
    expect(activityLaneOf("fluid:Ringer")).toBe("fluids")
    expect(activityLaneOf("agent:Sevoflurane")).toBe("agents")
    expect(activityLaneOf("unknown")).toBeUndefined()
  })
})
