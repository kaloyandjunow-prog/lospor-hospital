// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react"
import { NextIntlClientProvider } from "next-intl"
import type { ReactNode } from "react"
import { useForm } from "react-hook-form"
import { afterEach, describe, expect, it } from "vitest"
import type { PreopData } from "@/components/forms/preopSchema"
import { LabCheck, PressureCheck, PreopValueChecks, TubeSizeCheck, ValueCheck, ValueCheckProvider, valueCheckPatientOf } from "./ValueCheck"

const show = (children: ReactNode, preop?: Parameters<typeof valueCheckPatientOf>[0]) => render(
  <NextIntlClientProvider locale="bg" messages={{}}><ValueCheckProvider preop={preop}>{children}</ValueCheckProvider></NextIntlClientProvider>,
)
const line = () => screen.queryByTestId("value-check")?.textContent ?? null

afterEach(cleanup)

describe("the line under an unusual value", () => {
  it("goes by the patient's age", () => {
    const newborn = { clinicalMode: "PEDIATRIC" as const, ageValue: 5, ageUnit: "DAYS" as const }
    const { unmount } = show(<ValueCheck field="heartRate" value={150} />, newborn)
    expect(line()).toBeNull()
    unmount()
    const low = show(<ValueCheck field="heartRate" value={70} />, newborn)
    expect(line()).toContain("Сигурни ли сте?")
    low.unmount()
    show(<ValueCheck field="heartRate" value={70} />, { clinicalMode: "ADULT", ageYears: 50 })
    expect(line()).toBeNull()
  })

  it("does not take an adult for a child by a value left from the pediatric age", () => {
    expect(valueCheckPatientOf({ clinicalMode: "ADULT", ageYears: 50, ageValue: 5, ageUnit: "DAYS" }).ageDays).toBeGreaterThan(18 * 365)
  })

  it("says a swapped pressure before an unusual one, in one line", () => {
    show(<PressureCheck systolic={50} diastolic={120} />, { clinicalMode: "ADULT", ageYears: 50 })
    expect(screen.getAllByTestId("value-check")).toHaveLength(1)
    expect(line()).toContain("Диастолното")
  })

  it("asks about a lab result and a tube size, kept as text or as a number", () => {
    const lab = show(<LabCheck test="Haemoglobin (Hb)" value={13} unit="g/L" />)
    expect(line()).toContain("40 g/L")
    lab.unmount()
    const adult = { clinicalMode: "ADULT" as const, ageYears: 50, weightKg: 80, heightCm: 180, sex: "MALE" as const }
    const tube = show(<TubeSizeCheck device="ORAL_ETT" size="4" />, adult)
    expect(line()).toContain("Предложеният размер")
    tube.unmount()
    show(<TubeSizeCheck device="ORAL_ETT" size="" />, adult)
    expect(line()).toBeNull()
  })

  it("follows the age being typed on the preop page", () => {
    function Page() {
      const { control } = useForm<PreopData>({ defaultValues: { clinicalMode: "ADULT", ageYears: 40 } as PreopData })
      return <PreopValueChecks control={control}><ValueCheck field="weightKg" value={750} /></PreopValueChecks>
    }
    show(<Page />)
    expect(line()).toContain("200 kg")
  })
})
