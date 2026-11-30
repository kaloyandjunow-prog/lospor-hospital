// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { TimeWheel } from "./TimeWheel"

const labels = { hours: "Hours", minutes: "Minutes", typed: "Time" }

describe("typing a time on the wheels (10.9.0)", () => {
  afterEach(() => { vi.useRealTimers() })

  it("has no box to type in: digits on the keyboard turn the wheels, 2243 to 22:43", () => {
    const onChange = vi.fn()
    render(<TimeWheel value={{ hour: 8, minute: 0 }} onChange={onChange} labels={labels} />)
    expect(document.querySelector("input")).toBeNull()
    const wheel = screen.getByTestId("time-wheel")
    expect(document.activeElement).toBe(wheel)
    for (const key of "2243") fireEvent.keyDown(wheel, { key })
    expect(onChange).toHaveBeenLastCalledWith({ hour: 22, minute: 43 })
  })

  it("takes a digit back with Backspace, and begins a new time after a pause", () => {
    vi.useFakeTimers({ toFake: ["Date"] })
    vi.setSystemTime(new Date("2026-11-29T10:00:00Z"))
    const onChange = vi.fn()
    render(<TimeWheel value={{ hour: 8, minute: 0 }} onChange={onChange} labels={labels} />)
    const wheel = screen.getByTestId("time-wheel")
    for (const key of "2243") fireEvent.keyDown(wheel, { key })
    fireEvent.keyDown(wheel, { key: "Backspace" })
    fireEvent.keyDown(wheel, { key: "5" })
    expect(onChange).toHaveBeenLastCalledWith({ hour: 22, minute: 45 })
    vi.setSystemTime(new Date("2026-11-29T10:00:05Z"))
    for (const key of "0930") fireEvent.keyDown(wheel, { key })
    expect(onChange).toHaveBeenLastCalledWith({ hour: 9, minute: 30 })
  })
})
