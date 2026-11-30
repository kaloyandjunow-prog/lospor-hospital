// @vitest-environment jsdom
import { render, screen } from "@testing-library/react"
import { useState } from "react"
import { describe, expect, it } from "vitest"
import { Separator } from "@/components/ui/separator"
import { StableColumns } from "./StableColumns"

const ids = (testId: string) => Array.from(screen.getByTestId(testId).children).map(child => child.getAttribute("data-id"))

describe("StableColumns", () => {
  it("deals the items out by count: the first half left, the rest right, separators left out", () => {
    render(
      <StableColumns columns>
        <div data-id="a" />
        <Separator />
        <div data-id="b" />
        {false}
        <div data-id="c" />
        <div data-id="d" />
        {null}
        <div data-id="e" />
      </StableColumns>,
    )
    expect(ids("stable-columns-left")).toEqual(["a", "b", "c"])
    expect(ids("stable-columns-right")).toEqual(["d", "e"])
  })

  it("does not move anything when an item grows (an answer opens a details box)", () => {
    function Section() {
      const [open, setOpen] = useState(false)
      return (
        <>
          <button data-testid="open" onClick={() => setOpen(true)}>open</button>
          <StableColumns columns>
            <div data-id="allergies"><span>{open ? <i>details</i> : null}</span><textarea /></div>
            <div data-id="latex" />
            <div data-id="history" />
            <div data-id="family" />
          </StableColumns>
        </>
      )
    }
    render(<Section />)
    const before = [ids("stable-columns-left"), ids("stable-columns-right")]
    screen.getByTestId("open").click()
    expect([ids("stable-columns-left"), ids("stable-columns-right")]).toEqual(before)
  })

  it("moves the split by at most one item when a question is switched on or off", () => {
    const { rerender } = render(<StableColumns columns>{["a", "b", "c", "d", "e", "f"].map(id => <div key={id} data-id={id} />)}</StableColumns>)
    expect(ids("stable-columns-left")).toEqual(["a", "b", "c"])
    rerender(<StableColumns columns>{["a", "b", "c", "d", "e"].map(id => <div key={id} data-id={id} />)}</StableColumns>)
    expect(ids("stable-columns-left")).toEqual(["a", "b", "c"])
    expect(ids("stable-columns-right")).toEqual(["d", "e"])
  })

  it("keeps a long list balanced by count: fifty questions split 25 and 25", () => {
    render(<StableColumns columns>{Array.from({ length: 50 }, (_, i) => <div key={i} data-id={String(i)} />)}</StableColumns>)
    expect(ids("stable-columns-left")).toHaveLength(25)
    expect(ids("stable-columns-right")).toHaveLength(25)
  })

  it("opens a group written as a fragment: its items are dealt out one by one, and its separators dropped (10.9.0)", () => {
    render(
      <StableColumns columns>
        <div data-id="a" />
        <>
          <div data-id="b" />
          <Separator />
          <div data-id="c" />
        </>
        <>
          <div data-id="d" />
        </>
      </StableColumns>,
    )
    expect(ids("stable-columns-left")).toEqual(["a", "b"])
    expect(ids("stable-columns-right")).toEqual(["c", "d"])
  })

  it("is a single list when it is not asked for columns", () => {
    render(<StableColumns columns={false}><div data-id="a" /><Separator /></StableColumns>)
    expect(screen.queryByTestId("stable-columns")).toBeNull()
  })
})
