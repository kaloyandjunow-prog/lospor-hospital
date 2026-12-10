// @vitest-environment jsdom

import { act, fireEvent, render, screen } from "@testing-library/react"
import { useForm } from "react-hook-form"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type { IntraopFormFields } from "@/components/forms/IntraopForm"
import { TimelineSection } from "./TimelineSection"

// 10.9.0: a time is typed on the wheels with the keyboard; there is no box to type in.
function typeTime(digits: string, within: { getByTestId: (id: string) => HTMLElement } = screen) {
  const wheel = within.getByTestId("time-wheel")
  for (const key of String(digits).replace(/D/g, "")) fireEvent.keyDown(wheel, { key })
}


const SOFIA = "Europe/Sofia"

// 10.9.0: the end time is a chip that opens the floating card with the 24-hour wheel; this sets its minute, keeping its hour.
function setEndMinute(minute: string) {
  const end = screen.getByTestId("intraop-end-time")
  const hour = ((end.textContent ?? "").match(/\d{2}:\d{2}/)?.[0] ?? "").slice(0, 2)
  act(() => { fireEvent.click(end) })
  act(() => { typeTime(`${hour}${minute}`) })
  act(() => { fireEvent.click(screen.getByTestId("intraop-end-confirm")) })
}
// The start is set from the card the Start case button opens: the wheel, typed, and Confirm.
function startAt(digits: string) {
  fireEvent.click(screen.getByText("intraop.timeline.startCase"))
  typeTime(digits)
  fireEvent.click(screen.getByTestId("intraop-start-confirm"))
}
// 16 Oct 2026, 10:00 in Sofia.
const NOW = new Date("2026-10-16T07:00:00Z")

function Harness({ defaults, onSave, onEndCorrectionOpen, onEndCase }: { defaults: Partial<IntraopFormFields>; onSave: (data: Record<string, unknown>) => void; onEndCorrectionOpen?: (open: boolean) => void; onEndCase?: (at: string | null) => void }) {
  const { control, watch, setValue, getValues } = useForm<IntraopFormFields>({ defaultValues: { timezone: SOFIA, ...defaults } as never })
  return (
    <TimelineSection
      t={(key: string) => key}
      control={control}
      watch={watch}
      setValue={setValue}
      getValues={getValues}
      onAutoSave={data => onSave(data as unknown as Record<string, unknown>)}
      timeErrors={{}}
      setTimeErrors={() => {}}
      onEndCorrectionOpen={onEndCorrectionOpen}
      onEndCase={onEndCase}
    />
  )
}

vi.mock("next-intl", () => ({ useLocale: () => "en" }))

describe("the date beside the start and end of surgery", () => {
  beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(NOW) })
  afterEach(() => { vi.useRealTimers() })

  it("starts now with today's date and takes the case month from it", () => {
    const saves: Record<string, unknown>[] = []
    render(<Harness defaults={{}} onSave={data => saves.push(data)} />)
    fireEvent.click(screen.getByText("intraop.timeline.startCase"))
    fireEvent.click(screen.getByText("intraop.timeline.startNow"))
    const saved = saves.at(-1)!
    expect(saved.startedAt).toBe(NOW.toISOString())
    expect(saved.monthYear).toBe("2026-10")
    expect(screen.getByTestId("intraop-start-locked").textContent).toContain("Fri 16.10 · 10:00")
  })

  // Left at "Today", a start time ahead of now still means yesterday, as before.
  it("keeps the old rule when the date is left at today", () => {
    const saves: Record<string, unknown>[] = []
    render(<Harness defaults={{}} onSave={data => saves.push(data)} />)
    startAt("2330")
    // 23:30 on 15 Oct in Sofia.
    expect(saves.at(-1)!.startedAt).toBe("2026-10-15T20:30:00.000Z")
  })

  it("places the start time on a date stepped back", () => {
    const saves: Record<string, unknown>[] = []
    render(<Harness defaults={{}} onSave={data => saves.push(data)} />)
    fireEvent.click(screen.getByText("intraop.timeline.startCase"))
    const stepper = screen.getByTestId("intraop-start-day")
    expect(stepper.textContent).toContain("Today")
    fireEvent.click(stepper.querySelectorAll("button")[0]!)
    fireEvent.click(stepper.querySelectorAll("button")[0]!)
    expect(stepper.textContent).toContain("Wed 14.10")
    // The stepper stops at today.
    expect((stepper.querySelectorAll("button")[1] as HTMLButtonElement).disabled).toBe(false)
    typeTime("0830")
    fireEvent.click(screen.getByTestId("intraop-start-confirm"))
    expect(saves.at(-1)!.startedAt).toBe("2026-10-14T05:30:00.000Z")
    expect(saves.at(-1)!.monthYear).toBe("2026-10")
  })

  it("moves the end to another day with the end stepper, and back", () => {
    const saves: Record<string, unknown>[] = []
    render(<Harness
      defaults={{ startTime: "22:40", startedAt: "2026-10-15T19:40:00.000Z", endTime: "23:50", endedAt: "2026-10-15T20:50:00.000Z" } as never}
      onSave={data => saves.push(data)}
    />)
    const stepper = screen.getByTestId("intraop-end-day")
    expect(stepper.textContent).toContain("Yesterday")
    // The case has ended: moving its end asks why before anything is saved (10.1.0).
    const before = saves.length
    act(() => { fireEvent.click(stepper.querySelectorAll("button")[1]!) })
    expect(saves.length).toBe(before)
    act(() => { fireEvent.click(screen.getByTestId("end-correction-WRONG_TIME_ENTERED")) })
    expect(saves.at(-1)).toMatchObject({ endedAt: "2026-10-16T20:50:00.000Z", endTimeNextDay: true, endCorrectionReason: "WRONG_TIME_ENTERED" })
    // It cannot go before the start's date.
    const back = screen.getByTestId("intraop-end-day").querySelectorAll("button")[0] as HTMLButtonElement
    act(() => { fireEvent.click(back) })
    act(() => { fireEvent.click(screen.getByTestId("end-correction-DEVICE_CLOCK")) })
    expect(saves.at(-1)).toMatchObject({ endedAt: "2026-10-15T20:50:00.000Z", endTimeNextDay: false, endCorrectionReason: "DEVICE_CLOCK" })
    expect((screen.getByTestId("intraop-end-day").querySelectorAll("button")[0] as HTMLButtonElement).disabled).toBe(true)
  })

  it("keeps the saved end when the reason is cancelled, and asks nothing when the end does not move (10.1.0)", () => {
    const saves: Record<string, unknown>[] = []
    render(<Harness
      defaults={{ startTime: "09:00", startedAt: "2026-10-16T06:00:00.000Z", endTime: "09:50", endedAt: "2026-10-16T06:50:00.000Z" } as never}
      onSave={data => saves.push(data)}
    />)
    setEndMinute("40")
    expect(screen.getByTestId("end-correction-reasons")).toBeTruthy()
    act(() => { fireEvent.click(screen.getByTestId("end-correction-cancel")) })
    expect(screen.queryByTestId("end-correction-reasons")).toBeNull()
    expect(saves).toEqual([])
    setEndMinute("50")
    expect(screen.queryByTestId("end-correction-reasons")).toBeNull()
  })

  // The floating "Waiting for your answer" panel covered the last reasons.
  it("tells the form while the reasons are open, so the floating questions step aside", () => {
    const open = vi.fn()
    const view = render(<Harness
      defaults={{ startTime: "09:00", startedAt: "2026-10-16T06:00:00.000Z", endTime: "09:50", endedAt: "2026-10-16T06:50:00.000Z" } as never}
      onSave={() => {}}
      onEndCorrectionOpen={open}
    />)
    expect(open).toHaveBeenLastCalledWith(false)
    setEndMinute("40")
    expect(open).toHaveBeenLastCalledWith(true)
    act(() => { fireEvent.click(screen.getByTestId("end-correction-DEVICE_CLOCK")) })
    expect(open).toHaveBeenLastCalledWith(false)
    setEndMinute("30")
    expect(open).toHaveBeenLastCalledWith(true)
    // Leaving the section while they are open brings the questions back.
    view.unmount()
    expect(open).toHaveBeenLastCalledWith(false)
  })

  describe("the start and end cards (10.9.0)", () => {
    // 16 Oct 2026, 10:00 in Sofia: a typed 18:00 is yesterday evening, sixteen hours back.
    it("asks whether the case has ended when it is started 12 hours back or more, in the end card, and shows the length", () => {
      render(<Harness defaults={{}} onSave={() => {}} />)
      startAt("1800")
      expect(screen.getByTestId("intraop-end-popover")).toBeTruthy()
      expect(screen.getByTestId("intraop-end-asked")).toBeTruthy()
      // The wheel opens on the start time, so the length is nothing yet; typing an end gives it.
      act(() => { typeTime("2045") })
      expect(screen.getByTestId("intraop-end-duration").textContent).toContain("2 h 45 min")
    })

    it("does not set an end at the start itself: the card opened on the start time must be moved first", () => {
      render(<Harness defaults={{}} onSave={() => {}} />)
      startAt("1800")
      expect((screen.getByTestId("intraop-end-confirm") as HTMLButtonElement).disabled).toBe(true)
      act(() => { typeTime("2045") })
      expect((screen.getByTestId("intraop-end-confirm") as HTMLButtonElement).disabled).toBe(false)
    })

    it("leaves the case running when the question is closed, and does not ask for a start made now or a few hours back", () => {
      const saves: Record<string, unknown>[] = []
      render(<Harness defaults={{}} onSave={data => saves.push(data)} />)
      startAt("1800")
      fireEvent.keyDown(document, { key: "Escape" })
      expect(screen.queryByTestId("intraop-end-popover")).toBeNull()
      expect(saves.at(-1)).not.toHaveProperty("endTime", expect.stringMatching(/./))
    })

    it("offers End case only once the case is started, so an end can never hide Start case", () => {
      render(<Harness defaults={{}} onSave={() => {}} />)
      expect(screen.getByText("intraop.timeline.startCase")).toBeTruthy()
      expect(screen.queryByText("intraop.timeline.endCase")).toBeNull()
      startAt("0600")
      expect(screen.getByText("intraop.timeline.endCase")).toBeTruthy()
    })

    it("offers Start case on a case saved with an end and no start", () => {
      render(<Harness defaults={{ endTime: "10:00" }} onSave={() => {}} />)
      expect(screen.getByText("intraop.timeline.startCase")).toBeTruthy()
    })

    it("does not ask for a start a few hours back", () => {
      render(<Harness defaults={{}} onSave={() => {}} />)
      startAt("0600")
      expect(screen.queryByTestId("intraop-end-popover")).toBeNull()
    })

    it("has no time picker beside the Start case button: the time is chosen in the card the button opens", () => {
      render(<Harness defaults={{}} onSave={() => {}} />)
      expect(screen.queryByTestId("time-picker")).toBeNull()
      expect(screen.queryByTestId("intraop-start-popover")).toBeNull()
      fireEvent.click(screen.getByText("intraop.timeline.startCase"))
      expect(screen.getByTestId("intraop-start-popover")).toBeTruthy()
      expect(document.querySelector("input[type=time]")).toBeNull()
    })

    it("floats over the form, taking no room: it is positioned out of the flow", () => {
      render(<Harness defaults={{}} onSave={() => {}} />)
      fireEvent.click(screen.getByText("intraop.timeline.startCase"))
      expect(screen.getByTestId("intraop-start-popover").className).toContain("absolute")
    })

    it("closes on Escape and on a press outside, and again on the same button", () => {
      render(<Harness defaults={{}} onSave={() => {}} />)
      fireEvent.click(screen.getByText("intraop.timeline.startCase"))
      fireEvent.keyDown(document, { key: "Escape" })
      expect(screen.queryByTestId("intraop-start-popover")).toBeNull()
      fireEvent.click(screen.getByText("intraop.timeline.startCase"))
      fireEvent.pointerDown(document.body)
      expect(screen.queryByTestId("intraop-start-popover")).toBeNull()
      fireEvent.click(screen.getByText("intraop.timeline.startCase"))
      fireEvent.click(screen.getByText("intraop.timeline.startCase"))
      expect(screen.queryByTestId("intraop-start-popover")).toBeNull()
    })

    it("gives the length on the saved end's own day, for an end two days after the start", () => {
      // Start 14 Oct 08:00, end 16 Oct 09:00 (Sofia): reopening the end card on 09:30 is 49 h 30 min, not 1 h 30 min.
      render(<Harness defaults={{ startTime: "08:00", startedAt: "2026-10-14T05:00:00.000Z", endTime: "09:00", endedAt: "2026-10-16T06:00:00.000Z" } as never} onSave={() => {}} />)
      act(() => { fireEvent.click(screen.getByTestId("intraop-end-time")) })
      act(() => { typeTime("0930") })
      expect(screen.getByTestId("intraop-end-duration").textContent).toContain("49 h 30 min")
    })

    it("closes on a press of the button that opened it, as a real press does it (pointer down, then click), and stays closed", () => {
      render(<Harness defaults={{}} onSave={() => {}} />)
      const opener = screen.getByText("intraop.timeline.startCase")
      fireEvent.click(opener)
      expect(screen.getByTestId("intraop-start-popover")).toBeTruthy()
      fireEvent.pointerDown(opener)
      fireEvent.click(opener)
      expect(screen.queryByTestId("intraop-start-popover")).toBeNull()
    })

    it("has a close button on the card, for a touch screen with no Escape", () => {
      render(<Harness defaults={{}} onSave={() => {}} />)
      fireEvent.click(screen.getByText("intraop.timeline.startCase"))
      fireEvent.click(screen.getByTestId("intraop-start-popover-close"))
      expect(screen.queryByTestId("intraop-start-popover")).toBeNull()
    })

    it("takes an end planned after now: it is saved, not refused", () => {
      const saves: Record<string, unknown>[] = []
      render(<Harness defaults={{ startTime: "09:00", startedAt: "2026-10-16T06:00:00.000Z" } as never} onSave={data => saves.push(data)} />)
      fireEvent.click(screen.getByText("intraop.timeline.endCase"))
      typeTime("1500")
      fireEvent.click(screen.getByTestId("intraop-end-confirm"))
      expect(saves.at(-1)).toMatchObject({ endTime: "15:00" })
    })

    it("ends the case from its own card: now, or a time on the wheel", () => {
      const saves: Record<string, unknown>[] = []
      render(<Harness defaults={{ startTime: "09:00", startedAt: "2026-10-16T06:00:00.000Z" } as never} onSave={data => saves.push(data)} />)
      fireEvent.click(screen.getByText("intraop.timeline.endCase"))
      expect(screen.getByTestId("intraop-end-popover").className).toContain("absolute")
      typeTime("0945")
      fireEvent.click(screen.getByTestId("intraop-end-confirm"))
      expect(saves.at(-1)).toMatchObject({ endTime: "09:45" })
      expect(screen.getByTestId("intraop-end-time").textContent).toContain("09:45")
      expect(screen.queryByTestId("intraop-end-popover")).toBeNull()
    })
  })
})

describe("ending a running case from the time section", () => {
  beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(NOW) })
  afterEach(() => { vi.useRealTimers() })
  // Started at 08:00 in Sofia, running at 10:00.
  const STARTED = { startTime: "08:00", startedAt: "2026-10-16T05:00:00.000Z" }

  it("End now opens End case, which stops or continues what runs, instead of saving a bare end", () => {
    const saves: Record<string, unknown>[] = []
    const onEndCase = vi.fn()
    render(<Harness defaults={STARTED} onSave={data => saves.push(data)} onEndCase={onEndCase} />)
    fireEvent.click(screen.getByText("intraop.timeline.endCase"))
    fireEvent.click(screen.getByTestId("intraop-end-now"))
    expect(onEndCase).toHaveBeenCalledWith(null)
    expect(saves).toHaveLength(0)
    expect(screen.queryByTestId("intraop-end-popover")).toBeNull()
  })

  it("an end that has come opens End case at that end", () => {
    const saves: Record<string, unknown>[] = []
    const onEndCase = vi.fn()
    render(<Harness defaults={STARTED} onSave={data => saves.push(data)} onEndCase={onEndCase} />)
    fireEvent.click(screen.getByText("intraop.timeline.endCase"))
    act(() => { typeTime("0930") })
    fireEvent.click(screen.getByTestId("intraop-end-confirm"))
    expect(onEndCase).toHaveBeenCalledWith("2026-10-16T06:30:00.000Z")
    expect(saves).toHaveLength(0)
  })

  it("with a planned end tomorrow, an end time passed today ends the case today", () => {
    const onEndCase = vi.fn()
    render(<Harness defaults={{ ...STARTED, endTime: "07:00", endTimeNextDay: true, endedAt: "2026-10-17T04:00:00.000Z" }} onSave={() => {}} onEndCase={onEndCase} />)
    fireEvent.click(screen.getByTestId("intraop-end-time"))
    act(() => { typeTime("0930") })
    expect(screen.getByTestId("intraop-end-duration").textContent).toContain("1 h 30 min")
    fireEvent.click(screen.getByTestId("intraop-end-confirm"))
    expect(onEndCase).toHaveBeenCalledWith("2026-10-16T06:30:00.000Z")
  })

  it("an end still ahead stays a planned end, and the case keeps running", () => {
    const saves: Record<string, unknown>[] = []
    const onEndCase = vi.fn()
    render(<Harness defaults={STARTED} onSave={data => saves.push(data)} onEndCase={onEndCase} />)
    fireEvent.click(screen.getByText("intraop.timeline.endCase"))
    act(() => { typeTime("1130") })
    fireEvent.click(screen.getByTestId("intraop-end-confirm"))
    expect(onEndCase).not.toHaveBeenCalled()
    expect(saves.at(-1)!.endedAt).toBe("2026-10-16T08:30:00.000Z")
  })
})
