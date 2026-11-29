// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { NextIntlClientProvider } from "next-intl"

import { normalizeEhrImport } from "@lospor/core/ehr-import"
import { buildEhrReviewPlan } from "@lospor/core/ehr-import-review"
import messages from "../../messages/en.json"

// Hospital 1.15: what linking the hospital system's national number answered is said on the case, not swallowed.
const recorded = vi.fn()
const looked = vi.fn()
// The vendored Core (10.8) does not read the offered number from the answer; this stands in for Core 10.9
vi.mock("@/lib/ehr-import", async importOriginal => ({
  ...await importOriginal<object>(),
  recordEhrDecisions: (...args: unknown[]) => recorded(...args),
  lookupEhrImport: (...args: unknown[]) => looked(...args),
}))

import { EhrImportOffer } from "./EhrImportOffer"

const plan = buildEhrReviewPlan({
  canonical: normalizeEhrImport({ identifierType: "IZ", identifier: "42", fields: { diagnoses: [{ label: "Hypertension", code: "I10" }] } }).canonical,
  current: {},
})

function offer() {
  looked.mockResolvedValue({ status: "offer", offer: { importId: "i1", maskedIdentifier: "4*", receivedAt: "", unreadSources: [], plan, nationalId: { itemKey: "identity:nationalId", masked: "******1234" } } })
  return render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <EhrImportOffer caseId="c1" identifier="42" available current={{}} labelFor={field => field} onApply={vi.fn()} />
    </NextIntlClientProvider>,
  )
}

afterEach(() => { cleanup(); recorded.mockReset(); looked.mockReset() })

describe("linking the national number the hospital system holds", () => {
  it("says it was linked, masked, and closes the offer", async () => {
    recorded.mockResolvedValue({ linked: true, masked: "******1234" })
    offer()
    fireEvent.click(await screen.findByText(messages.ehr.nationalIdLink))
    expect(await screen.findByTestId("ehr-national-id-linked")).toBeTruthy()
    expect(screen.getByTestId("ehr-national-id-linked").textContent).toContain("******1234")
    expect(screen.queryByText(messages.ehr.nationalIdLink)).toBeNull()
  })

  it("says why when it was not linked, and keeps the offer so it can be added on the case", async () => {
    recorded.mockResolvedValue({ linked: false, reason: "other-patient" })
    offer()
    fireEvent.click(await screen.findByText(messages.ehr.nationalIdLink))
    expect((await screen.findByTestId("ehr-national-id-note")).textContent).toBe(messages.ehr.nationalIdNotLinked)
    expect(screen.getByText(messages.ehr.nationalIdLink)).toBeTruthy()
  })

  it("closes the offer without a note when the answer is not understood (an older Core)", async () => {
    recorded.mockResolvedValue(null)
    offer()
    fireEvent.click(await screen.findByText(messages.ehr.nationalIdLink))
    await vi.waitFor(() => expect(screen.queryByText(messages.ehr.nationalIdLink)).toBeNull())
    expect(screen.queryByTestId("ehr-national-id-note")).toBeNull()
  })
})
