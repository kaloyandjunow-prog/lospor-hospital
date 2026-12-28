// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

vi.mock("next-intl", () => ({ useLocale: () => "bg" }))

import { ValueCheckProvider } from "./ValueCheck"
import { VolumeStepper } from "./VolumeStepper"

afterEach(cleanup)

describe("VolumeStepper", () => {
  it("offers a child's volumes by weight and sets the whole volume", () => {
    const onChange = vi.fn()
    render(<ValueCheckProvider preop={{ clinicalMode: "PEDIATRIC", ageValue: 2, ageUnit: "YEARS", ageYears: 2, weightKg: 10 }}>
      <VolumeStepper field="urineMl" value={20} onChange={onChange} />
    </ValueCheckProvider>)
    fireEvent.click(screen.getByText("5 mL/kg · 50 mL"))
    expect(onChange).toHaveBeenCalledWith(50)
    expect(screen.getByRole("slider").getAttribute("max")).toBe("750")
  })
  it("stays as it was for an adult", () => {
    render(<ValueCheckProvider preop={{ clinicalMode: "ADULT", ageYears: 40, weightKg: 70 }}>
      <VolumeStepper field="bloodLossMl" value={null} onChange={() => {}} />
    </ValueCheckProvider>)
    expect(screen.queryByText(/mL\/kg/)).toBeNull()
    expect(screen.getByRole("slider").getAttribute("max")).toBe("20000")
  })
})
