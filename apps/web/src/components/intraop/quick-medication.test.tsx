// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import type { ProposalSource } from "@lospor/core/quick-amount"
import type { FlyoutRouteContext } from "./flyout-routes"
import { quickMedicationRows, withQuickEntry } from "./quick-medication"
import { ScenarioPicker } from "./ScenarioPicker"
import type { TtFP } from "./timetable-types"

const IV = (unit: string, max: number): ProposalSource => ({ unit, routes: ["IV"], profiles: { IV: { unit, min: 0, max } } })
const SOURCES: Record<string, ProposalSource> = { Propofol: IV("mg", 300), Fentanyl: IV("mcg", 500), Sufentanil: IV("mcg", 50) }
const items = Object.keys(SOURCES).map(name => ({ name, unit: SOURCES[name].unit }))
const rowsFor = (query: string, hidden: string[] = []) => quickMedicationRows({
  query, items, kind: "drug", locale: "bg", display: name => name, sourceOf: item => hidden.includes(item.name) ? null : SOURCES[item.name],
})
const context = {} as FlyoutRouteContext
const panel = (over: Partial<TtFP> = {}) => ({ name: "Propofol", mode: "bolus", route: "IV", routes: ["IV"], unit: "mg", dose: "120", rate: 0, rateUnit: "mg/kg/hr", rateUnits: ["mg/kg/hr"], ...over }) as unknown as TtFP

describe("an amount typed after the name", () => {
  it("offers the medicine with that amount in its own unit, on the row Enter takes", () => {
    const { rows, enter } = rowsFor("пропофол 160")
    expect(enter).toBe(0)
    expect(rows[0]).toMatchObject({ item: { name: "Propofol" }, proposal: { amount: 160, unit: "mg" } })
  })

  it("takes the better match on Enter: fentanyl, though sufentanil holds the word too", () => {
    const { rows, enter } = rowsFor("fentanyl 100")
    expect(enter).toBe(0)
    expect(rows[0].item.name).toBe("Fentanyl")
  })

  it("chooses nothing on Enter when nothing matches", () => {
    expect(rowsFor("zzzz 5")).toMatchObject({ rows: [], enter: null })
  })

  it("says why an impossible amount is not taken, and never offers it", () => {
    const { rows } = rowsFor("propofol 1000000000")
    expect(rows.every(row => row.proposal === undefined)).toBe(true)
    expect(rows[0].refusal).toBeTruthy()
    expect(rows[0].notEntered).toBeTruthy()
  })

  it("offers no amount for a medicine a rule hides for this patient", () => {
    expect(rowsFor("propofol 160", ["Propofol"]).rows[0].proposal).toBeUndefined()
  })
})

describe("the dose panel it opens", () => {
  it("holds the typed dose instead of the suggested one", () => {
    expect(withQuickEntry(panel(), { amount: 160, unit: "mg", route: "IV" }, context, "bg").dose).toBe("160")
  })

  it("stays empty with the reason when the panel counts in another unit", () => {
    const next = withQuickEntry(panel(), { amount: 160, unit: "mcg", route: "IV" }, context, "bg")
    expect(next.dose).toBe("")
    expect(next.notEntered).toBeTruthy()
  })

  it("does not put the suggested dose in place of a refused one", () => {
    const next = withQuickEntry(panel(), { unit: "", notEntered: "Не е въведено" }, context, "bg")
    expect(next).toMatchObject({ dose: "", notEntered: "Не е въведено" })
  })
})

describe("the menu's search box", () => {
  const open = () => {
    const onPick = vi.fn()
    render(<ScenarioPicker scenarios={[]} favourites={[]} browse={[{ cat: "Routine", color: "border-blue-200", items }]} onPick={onPick}
      quick={{ kind: "drug", locale: "en", sourceOf: item => SOURCES[item.name] }}
      labels={{ search: "Search drug" } as React.ComponentProps<typeof ScenarioPicker>["labels"]} />)
    return { onPick, box: screen.getByPlaceholderText("Search drug") }
  }

  it("opens the panel with 160 mg on Enter", () => {
    const { onPick, box } = open()
    fireEvent.change(box, { target: { value: "propofol 160" } })
    fireEvent.keyDown(box, { key: "Enter" })
    expect(onPick).toHaveBeenCalledTimes(1)
    expect(onPick).toHaveBeenCalledWith("Propofol", "mg", undefined, expect.objectContaining({ amount: 160, unit: "mg" }))
  })

  it("does nothing on Enter in an empty box", () => {
    const { onPick, box } = open()
    fireEvent.keyDown(box, { key: "Enter" })
    expect(onPick).not.toHaveBeenCalled()
  })
})
