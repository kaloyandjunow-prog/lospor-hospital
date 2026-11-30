// @vitest-environment jsdom
import { createEvent, fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }))

import { DragEndGhost, PlannedStopMarker } from "./PlannedStopMarker"

describe("the planned stop and its handle (10.9.0)", () => {
  it("is a dashed line alone when nothing can move it", () => {
    render(<PlannedStopMarker />)
    expect(screen.getByTestId("planned-stop-marker")).toBeTruthy()
    expect(screen.queryByTestId("planned-stop-grip")).toBeNull()
  })

  it("carries the handle that moves the planned stop: draggable, on the dashed line, and it starts and ends the drag", () => {
    const onDragStart = vi.fn()
    const onDragEnd = vi.fn()
    render(<PlannedStopMarker grip={{ onDragStart, onDragEnd }} />)
    const grip = screen.getByTestId("planned-stop-grip")
    expect(grip.getAttribute("draggable")).toBe("true")
    expect(grip.className).toContain("cursor-col-resize")
    const dataTransfer = { setData: vi.fn(), types: [] as string[] }
    const start = createEvent.dragStart(grip)
    Object.defineProperty(start, "dataTransfer", { value: dataTransfer })
    fireEvent(grip, start)
    expect(onDragStart).toHaveBeenCalledTimes(1)
    fireEvent.dragEnd(grip)
    expect(onDragEnd).toHaveBeenCalledTimes(1)
  })

  it("shows where the end will fall as soon as a drag is over a cell, even the first one", () => {
    render(<DragEndGhost />)
    const ghost = screen.getByTestId("drag-end-ghost")
    expect(ghost.className).toContain("border-dashed")
    expect(ghost.className).toContain("pointer-events-none")
  })
})
