// @vitest-environment jsdom
import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { SectionCard } from "./SectionCard"

describe("a section card (10.9.0)", () => {
  it("does not clip what floats out of it: the start/end and fasting cards open over the card's edge", () => {
    render(<SectionCard title="Timeline" anchor="intraop-timeline"><p>inside</p></SectionCard>)
    const card = document.getElementById("intraop-timeline")!
    expect(card.className).toContain("overflow-visible")
    expect(screen.getByText("inside")).toBeTruthy()
  })
})
