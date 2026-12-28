// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react"
import { useState } from "react"
import { describe, expect, it, vi } from "vitest"
import type { TimetableFluid } from "@/types/timetable"
import { FluidDoseFields } from "./FluidDoseFields"
import { FluidBolusLane } from "./TimetableFluidBolusLane"
import type { TtFP } from "./timetable-types"

vi.mock("next-intl", () => ({ useLocale: () => "bg", useTranslations: () => (key: string) => key }))

const sheet = {
  col: 0, name: "Ringer lactate", unit: "mL", mode: "fluid", dose: "500", quickDoses: [500, 1000], color: "#06b6d4",
  routes: ["IV"], route: "IV", fluidEntryMode: "VOLUME", fluidEntryModes: ["VOLUME", "RATE"], fluidRate: "80", anchor: {},
} as unknown as TtFP

function Panel({ child = null, seen, over = {} }: { child?: number | null; seen: (fp: TtFP) => void; over?: Partial<TtFP> }) {
  const [fp, setFp] = useState<TtFP | null>({ ...sheet, ...over })
  return <FluidDoseFields fp={fp!} setFp={setFp} doseSurfaces={{ guidanceEnabled: true } as never} clinicalMode={child == null ? "ADULT" : "PEDIATRIC"}
    ibw={null} tbw={child ?? 80} getFluidCategory={() => "Crystalloids"} onCommit={() => seen(fp!)} />
}

describe("the fluid panel's three ways", () => {
  it("records a bolus with its own number, and leaves the bag's 500 mL alone", () => {
    const seen = vi.fn()
    render(<Panel seen={seen} />)
    fireEvent.click(screen.getByTestId("fluid-mode-BOLUS"))
    fireEvent.click(screen.getByRole("button", { name: "100" }))
    fireEvent.click(screen.getByRole("button", { name: "Болус 100 mL" }))
    expect(seen).toHaveBeenCalledWith(expect.objectContaining({ fluidEntryMode: "BOLUS", fluidBolus: "100", dose: "500", fluidRate: "80" }))
  })

  it("asks about an unusual bolus, and never about the size of a bag", () => {
    render(<Panel seen={vi.fn()} over={{ dose: "5000", fluidBolus: "5000" }} />)
    expect(screen.queryByText(/Сигурни ли сте/)).toBeNull()
    fireEvent.click(screen.getByTestId("fluid-mode-BOLUS"))
    expect(screen.getByText("Сигурни ли сте? Над 3000 mL е необичайно.")).toBeTruthy()
  })

  it("offers a child 5, 10 and 20 mL/kg with the volume worked out", () => {
    render(<Panel child={12} seen={vi.fn()} />)
    fireEvent.click(screen.getByTestId("fluid-mode-BOLUS"))
    for (const label of ["60 5 mL/kg", "120 10 mL/kg", "240 20 mL/kg"]) expect(screen.getByRole("button", { name: new RegExp(label.replace(" ", "\\s*")) })).toBeTruthy()
  })

  it("offers the bolus for a fluid with only a bag, and no usual volumes for mannitol", () => {
    render(<Panel seen={vi.fn()} over={{ name: "Mannitol 20%", fluidEntryModes: ["VOLUME"] }} />)
    fireEvent.click(screen.getByTestId("fluid-mode-BOLUS"))
    expect(screen.queryByRole("button", { name: "100" })).toBeNull()
    expect(screen.queryByTestId("fluid-mode-RATE")).toBeNull()
  })
})

describe("the row of fluid boluses", () => {
  const bolus = (over: Partial<TimetableFluid>) => ({ id: "b1", name: "Ringer lactate", color: "#06b6d4", startCol: 1, endCol: 1, bolus: true, bagVolumeMl: 250, volume: "250", ...over }) as TimetableFluid
  const lane = (boluses: TimetableFluid[]) => render(<FluidBolusLane boluses={boluses} labelWidth={90} rowLabelClass="" rowCols={[0, 1]} colW={80} displayFluidName={name => name} />)

  it("shows the volume, also of one from the bag that hangs", () => {
    lane([bolus({ fromRunningBag: true, volume: "0" })])
    expect(screen.getByTitle("Ringer lactate 250 mL (от същия сак)").textContent).toContain("250 mL")
  })

  it("is not there without boluses", () => {
    lane([])
    expect(screen.queryByTestId("fluid-bolus-lane")).toBeNull()
  })
})
