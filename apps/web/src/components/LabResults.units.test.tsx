// @vitest-environment jsdom

import { fireEvent, render, screen } from "@testing-library/react"
import { NextIntlClientProvider } from "next-intl"
import { describe, expect, it, vi } from "vitest"
import enMessages from "../../messages/en.json"
import type { LabResult } from "@lospor/core/labs"

vi.mock("@/lib/deployment-capabilities", () => ({
  capabilityMessageKey: () => "deploymentCapabilities.externalAiUnavailable",
  useClinicalAiCapabilities: () => ({
    clinicalAdvice: { enabled: false, reason: "PROVIDER_NOT_CONFIGURED" },
    labImageExtraction: { enabled: false, reason: "PROVIDER_NOT_CONFIGURED" },
    monitorOcr: { enabled: false, reason: "PROVIDER_NOT_CONFIGURED" },
  }),
}))

import { LabResults } from "./LabResults"

function renderLabs(value: LabResult[], onChange = vi.fn()) {
  render(
    <NextIntlClientProvider locale="en" messages={enMessages}>
      <LabResults value={value} onChange={onChange} />
    </NextIntlClientProvider>,
  )
  return onChange
}

describe("the unit of a typed lab value (10.16.0)", () => {
  it("is picked on the wheel from our units only, and the value is stored in ours", () => {
    const onChange = renderLabs([{ test: "Haemoglobin (Hb)", value: "8.9", unit: "g/L", source: "manual" }])
    fireEvent.click(screen.getByTestId("lab-entry-0-unit"))
    const options = screen.getAllByRole("option").map(option => option.textContent)
    expect(new Set(options)).toEqual(new Set(["g/L", "g/dL", "mmol/L"]))
    fireEvent.click(screen.getAllByRole("option", { name: "g/dL" })[0])
    fireEvent.click(screen.getByTestId("lab-entry-0-unit-set"))
    expect(onChange).toHaveBeenLastCalledWith([
      { test: "Haemoglobin (Hb)", value: "89", unit: "g/L", source: "manual", reportedValue: "8.9", reportedUnit: "g/dL" },
    ])
  })

  it("shows the typed value in its unit, with what it is in ours", () => {
    renderLabs([{ test: "Haemoglobin (Hb)", value: "89", unit: "g/L", reportedValue: "8.9", reportedUnit: "g/dL" }])
    expect(screen.getByDisplayValue("8.9")).toBeTruthy()
    expect(screen.getByTestId("lab-entry-0-unit").textContent).toContain("g/dL")
    expect(screen.getByText("= 89 g/L")).toBeTruthy()
  })

  it("has no wheel and no text box where the test has one unit", () => {
    renderLabs([{ test: "aPTT", value: "30", unit: "s" }])
    expect(screen.queryByTestId("lab-entry-0-unit")).toBeNull()
    expect(screen.getByText("s")).toBeTruthy()
  })
})

import { LabScanPreview } from "./LabScanPreview"

describe("a scanned row's unit (10.16.0)", () => {
  it("shows a printed unit nobody recognised in amber, for choosing on the wheel", () => {
    const onUnit = vi.fn()
    render(
      <NextIntlClientProvider locale="en" messages={enMessages}>
        <LabScanPreview
          preview={[{ test: "Haemoglobin (Hb)", value: "8.9", unit: "g%", sourceValue: "8.9", sourceUnit: "g%", confident: false }]}
          selected={new Set()} existing={[]} onToggle={vi.fn()} onUnit={onUnit} onConfirm={vi.fn()} onClose={vi.fn()}
        />
      </NextIntlClientProvider>,
    )
    expect(screen.getByTestId("lab-scan-0-unit").textContent).toContain("g%")
    expect(screen.getByText(enMessages.intraop.lab.unitUnrecognised)).toBeTruthy()
    fireEvent.click(screen.getByTestId("lab-scan-0-unit"))
    fireEvent.click(screen.getAllByRole("option", { name: "g/dL" })[0])
    fireEvent.click(screen.getByTestId("lab-scan-0-unit-set"))
    expect(onUnit).toHaveBeenCalledWith(0, "g/dL")
  })
})
