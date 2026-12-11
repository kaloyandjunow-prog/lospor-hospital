// @vitest-environment jsdom
import { render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

vi.mock("next-intl", () => ({
  useLocale: () => "bg",
  useTranslations: () => (key: string, values?: Record<string, unknown>) => (values ? `${key}:${Object.values(values).join("|")}` : key),
}))

import { IntraopFasting } from "./IntraopFasting"

const ZONE = "Europe/Sofia"

describe("nil by mouth on the intraop record (10.14.0)", () => {
  it("warns of a full stomach and marks an intake not fasted from at the start of surgery", () => {
    render(<IntraopFasting isPediatric={false} timezone={ZONE} surgeryStart="2026-12-11T07:00:00.000Z" preop={{
      emergencySurgery: true,
      fastingIntake: [{ category: "CLEAR_FLUIDS", lastAt: "2026-12-11T04:00:00.000Z" }, { category: "FATTY_MEAL", lastAt: "2026-12-11T04:00:00.000Z" }],
      currentMedications: [{ label: "Семаглутид", atcCode: "A10BJ06" }],
    }} />)
    expect(screen.getByTestId("intraop-full-stomach").textContent).toContain("fullStomach")
    expect(screen.getByTestId("intraop-fasted-FATTY_MEAL").textContent).toContain("notFastedAtStart")
    expect(screen.getByTestId("intraop-fasted-CLEAR_FLUIDS").textContent).not.toContain("notFastedAtStart")
  })

  it("shows an adult's order as clock times before the start of surgery", () => {
    render(<IntraopFasting isPediatric={false} timezone={ZONE} surgeryStart="2026-12-11T08:00:00.000Z" preop={{ adultFasting: [{ category: "CLEAR_FLUIDS", hoursBefore: 2 }] }} />)
    expect(screen.getByTestId("intraop-npo-clock").textContent).toContain("08:00")
    expect(screen.queryByTestId("intraop-full-stomach")).toBeNull()
  })

  it("shows nothing for a planned case with no fasting on record", () => {
    const { container } = render(<IntraopFasting isPediatric={false} timezone={ZONE} preop={{}} />)
    expect(container.textContent).toBe("")
  })
})
