// @vitest-environment jsdom
import { describe, it, expect, vi, beforeAll } from "vitest"
import { render, fireEvent, screen } from "@testing-library/react"
import { useState } from "react"
import { NumberStepper } from "./NumberStepper"

vi.mock("next-intl", () => ({ useLocale: () => "en" }))

/** The box as a form holds it. */
function Held({ start = null, min = 30, max = 250, onValue, onInvalid }: { start?: number | null; min?: number; max?: number; onValue?: (v: number | null) => void; onInvalid?: (invalid: boolean) => void }) {
  const [value, setValue] = useState<number | null>(start)
  return <NumberStepper value={value} onChange={v => { setValue(v); onValue?.(v) }} min={min} max={max} unit="cm" onInvalid={onInvalid} />
}
const box = () => screen.getByRole("spinbutton") as HTMLInputElement
const type = (text: string) => { fireEvent.focus(box()); for (let i = 1; i <= text.length; i++) fireEvent.change(box(), { target: { value: text.slice(0, i) } }) }

beforeAll(() => {
  // jsdom doesn't implement Pointer Capture, which the +/- buttons call.
  const proto = HTMLElement.prototype as unknown as Record<string, unknown>
  if (!proto.setPointerCapture) proto.setPointerCapture = () => {}
  if (!proto.releasePointerCapture) proto.releasePointerCapture = () => {}
})

describe("NumberStepper", () => {
  it("takes a number digit by digit: 170 is 170, not 30 and then 250", () => {
    const onValue = vi.fn()
    render(<Held onValue={onValue} />)
    type("170")
    expect(box().value).toBe("170")
    expect(onValue.mock.calls.map(call => call[0])).toEqual([null, null, 170])
    expect(screen.queryByRole("alert")).toBeNull()
    fireEvent.blur(box())
    expect(box().value).toBe("170")
  })

  it("keeps a number outside the range in the box with the range beside it, and records nothing for it", () => {
    const onValue = vi.fn()
    const onInvalid = vi.fn()
    render(<Held start={170} onValue={onValue} onInvalid={onInvalid} />)
    type("17")
    // Still being typed: no warning yet.
    expect(screen.queryByRole("alert")).toBeNull()
    fireEvent.blur(box())
    expect(box().value).toBe("17")
    expect(screen.getByRole("alert").textContent).toContain("30–250 cm")
    expect(onValue).toHaveBeenLastCalledWith(null)
    expect(onInvalid).toHaveBeenLastCalledWith(true)
    type("165")
    fireEvent.blur(box())
    expect(screen.queryByRole("alert")).toBeNull()
    expect(onValue).toHaveBeenLastCalledWith(165)
    expect(onInvalid).toHaveBeenLastCalledWith(false)
  })

  it("keeps a typed number between two steps", () => {
    const onChange = vi.fn()
    render(<NumberStepper value={null} onChange={onChange} min={0} max={5000} step={50} />)
    type("120")
    expect(onChange).toHaveBeenLastCalledWith(120)
  })

  it("says at once that a number is too high", () => {
    render(<Held />)
    type("300")
    expect(box().value).toBe("300")
    expect(screen.getByRole("alert")).toBeTruthy()
  })

  it("reports null when cleared, so the clear reaches the server", () => {
    // Not undefined. A patch carries undefined as "the client did not mention
    // this field", so the server keeps its stored value: clearing a blood
    // pressure left the old reading on the record while the form showed empty.
    // null is the clear, and it survives JSON.stringify and the API's
    // three-way undefined / null / value distinction.
    const onChange = vi.fn()
    render(<NumberStepper value={50} onChange={onChange} min={0} max={100} />)
    fireEvent.change(screen.getByRole("spinbutton"), { target: { value: "" } })
    expect(onChange).toHaveBeenLastCalledWith(null)
  })

  it("steps up and down by the step within range", () => {
    const onChange = vi.fn()
    render(<NumberStepper value={50} onChange={onChange} min={0} max={100} step={5} />)
    const [minus, plus] = screen.getAllByRole("button")
    fireEvent.pointerDown(plus); fireEvent.pointerUp(plus)
    expect(onChange).toHaveBeenLastCalledWith(55)
    fireEvent.pointerDown(minus); fireEvent.pointerUp(minus)
    expect(onChange).toHaveBeenLastCalledWith(45)
  })
})
