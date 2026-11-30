// @vitest-environment jsdom
import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { OverflowCueScroll } from "./OverflowCueScroll"

describe("OverflowCueScroll (10.9.0)", () => {
  it("lets a vertical list be limited by a max-height on it: the scroller fills a column instead of growing to its content", () => {
    render(<OverflowCueScroll testId="list" style={{ maxHeight: 200 }}><div style={{ height: 900 }} /></OverflowCueScroll>)
    const outer = screen.getByTestId("list")
    expect(outer.className).toContain("flex-col")
    const scroller = outer.firstElementChild as HTMLElement
    expect(scroller.className).toContain("flex-1")
    expect(scroller.className).toContain("overflow-y-auto")
    expect((outer as HTMLElement).style.maxHeight).toBe("200px")
  })

  it("leaves a horizontal rail as it was", () => {
    render(<OverflowCueScroll testId="rail" horizontal><div /></OverflowCueScroll>)
    const outer = screen.getByTestId("rail")
    expect(outer.className).not.toContain("flex-col")
    expect((outer.firstElementChild as HTMLElement).className).toContain("overflow-x-auto")
  })
})
