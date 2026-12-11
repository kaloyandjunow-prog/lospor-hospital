// @vitest-environment jsdom
import { useEffect } from "react"
import { fireEvent, render, screen } from "@testing-library/react"
import { useForm } from "react-hook-form"
import { describe, expect, it, vi } from "vitest"
import type { PreopData } from "@/components/forms/preopSchema"

vi.mock("next-intl", () => ({
  useLocale: () => "bg",
  useTranslations: () => (key: string, values?: Record<string, unknown>) => (values ? `${key}:${Object.values(values).join("|")}` : key),
}))

import { NilByMouthSection } from "./NilByMouthSection"

let values: () => Partial<PreopData>
function Harness({ defaults, population = "ADULT", hospitalHours }: { defaults?: Partial<PreopData>; population?: "ADULT" | "PEDIATRIC"; hospitalHours?: Partial<Record<string, number>> }) {
  const { control, setValue, getValues } = useForm<PreopData>({ defaultValues: { fastingIntake: [], adultFasting: [], pediatricFasting: [], ...defaults } as PreopData })
  useEffect(() => { values = () => getValues() })
  return <NilByMouthSection control={control} setValue={setValue} population={population} hospitalHours={hospitalHours} />
}

describe("nil by mouth for a planned adult case (10.14.0)", () => {
  it("assigns the ASA/ESAIC hours and shows what the ward orders will say", () => {
    render(<Harness />)
    expect(screen.queryByTestId("fasting-intake")).toBeNull()
    fireEvent.click(screen.getByText("npoUseAdult"))
    expect(values().adultFasting).toEqual(expect.arrayContaining([
      expect.objectContaining({ category: "CLEAR_FLUIDS", hoursBefore: 2 }),
      expect.objectContaining({ category: "FATTY_MEAL", hoursBefore: 8 }),
    ]))
    expect(values().pediatricFasting).toEqual([])
    expect(screen.getByTestId("fasting-ward-preview").textContent).toContain("Бистри течности 2 h, мляко 6 h, лека храна 6 h, мазна или пържена храна 8 h преди операцията")
    expect(screen.queryByTestId("full-stomach")).toBeNull()
  })

  it("assigns the hospital's own hours when Status set them", () => {
    render(<Harness hospitalHours={{ CLEAR_FLUIDS: 3 }} />)
    fireEvent.click(screen.getByText("npoUseHospital"))
    expect(values().adultFasting).toEqual(expect.arrayContaining([expect.objectContaining({ category: "CLEAR_FLUIDS", hoursBefore: 3 })]))
  })
})

describe("nil by mouth for an emergency (10.14.0)", () => {
  it("records the last intake instead of an order, and warns of a full stomach", () => {
    render(<Harness defaults={{ emergencySurgery: true }} />)
    expect(screen.getByTestId("fasting-intake")).toBeTruthy()
    expect(screen.queryByText("npoUseAdult")).toBeNull()
    expect(screen.getByTestId("full-stomach").textContent).toContain("fullStomach")
    fireEvent.change(screen.getByTestId("intake-CLEAR_FLUIDS").querySelector("input")!, { target: { value: "00:00" } })
    const intake = values().fastingIntake as { category: string; lastAt: string }[]
    expect(intake).toHaveLength(1)
    expect(intake[0]!.category).toBe("CLEAR_FLUIDS")
    expect(Number.isNaN(Date.parse(intake[0]!.lastAt))).toBe(false)
    expect(screen.getByTestId("fasted-from").textContent).toContain("fastedFrom")
  })

  it("can say nobody knows, which clears any times", () => {
    render(<Harness defaults={{ emergencySurgery: true, fastingIntake: [{ category: "CLEAR_FLUIDS", lastAt: "2026-12-11T06:00:00.000Z" }] } as never} />)
    fireEvent.click(screen.getByTestId("intake-unknown"))
    expect(values().fastingIntakeUnknown).toBe(true)
    expect(values().fastingIntake).toEqual([])
    expect(screen.getByTestId("intake-CLEAR_FLUIDS").querySelector("input")!.disabled).toBe(true)
  })

  it("asks a child's emergency for the children's kinds of intake", () => {
    render(<Harness population="PEDIATRIC" defaults={{ emergencySurgery: true }} />)
    expect(screen.getByTestId("intake-BREAST_MILK")).toBeTruthy()
    expect(screen.queryByTestId("intake-FATTY_MEAL")).toBeNull()
  })
})

describe("aspiration risk from the record (10.14.0)", () => {
  it("lists what the diagnoses, home medications and pregnancy answer show, with no boxes to tick", () => {
    const { container } = render(<Harness defaults={{
      currentMedications: [{ label: "Semaglutide", atcCode: "A10BJ06" }],
      comorbidities: [{ label: "ГЕРБ", code: "K21.9" }],
      preopAnswers: [{ stableKey: "A13_PREGNANCY", state: "YES", optionKey: null }],
    } as never} />)
    const list = screen.getByTestId("aspiration-risks")
    expect(list.querySelectorAll("input[type=checkbox]")).toHaveLength(0)
    expect(screen.getByTestId("risk-GLP1_AGONIST")).toBeTruthy()
    expect(screen.getByTestId("risk-GERD_HIATAL_HERNIA")).toBeTruthy()
    expect(screen.getByTestId("risk-PREGNANCY")).toBeTruthy()
    expect(screen.getByTestId("full-stomach")).toBeTruthy()
    expect(container.querySelector("[data-testid=risk-OPIOIDS]")).toBeNull()
  })

  it("says none were found when the record shows none, and gives no warning for a planned case", () => {
    render(<Harness />)
    expect(screen.getByTestId("aspiration-risks").textContent).toContain("risksNone")
    expect(screen.queryByTestId("full-stomach")).toBeNull()
  })
})
