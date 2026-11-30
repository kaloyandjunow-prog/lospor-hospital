// @vitest-environment jsdom
import { render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

const layout = vi.hoisted(() => ({ sidebar: true }))
vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key, useLocale: () => "en" }))
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }))
vi.mock("next/link", () => ({ default: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a> }))
vi.mock("@/hooks/useCaseLayout", () => ({ useCaseLayout: () => [{ sidebar: layout.sidebar }, vi.fn()] }))
vi.mock("@/components/HandoverButton", () => ({ HandoverButton: () => null }))
vi.mock("./PreopDocumentPages", () => ({ PreopSummaryFirstPage: () => <div data-testid="summary-sheet" /> }))
vi.mock("@/hooks/useUnitPreferences", () => ({ useUnitPreferences: () => ({ heightUnit: "cm", weightUnit: "kg" }) }))

import { PreopSummaryView } from "./PreopSummaryView"

const data = {
  userId: "u1", status: "IN_PROGRESS", preopDocuments: { summaryEnabled: true, consentEnabled: false },
  preop: { ageYears: 40, sex: "FEMALE", heightCm: 170, weightKg: 70, asaScore: "II", allergies: true, allergyDetails: [{ label: "Penicillin" }] },
} as never

function view() {
  return render(<PreopSummaryView caseId="c1" data={data} locale="en" sessionUserId="u1" sessionRole="MEMBER" />)
}

describe("the preoperative summary page (10.9.0)", () => {
  it("has the case panel when the sidebar layout is on: the patient, the allergy warning, ASA and the way on", () => {
    layout.sidebar = true
    view()
    const panel = screen.getByTestId("preop-summary-sidebar")
    expect(panel.textContent).toContain("ASA")
    expect(panel.textContent).toContain("Penicillin")
    expect(screen.getByTestId("preop-summary-sidebar-start").closest("a")!.getAttribute("href")).toBe("/cases/new?continue=c1&step=1")
    expect(screen.getByTestId("summary-sheet")).toBeTruthy()
  })

  it("is the plain page without it when the layout is off", () => {
    layout.sidebar = false
    view()
    expect(screen.queryByTestId("preop-summary-sidebar")).toBeNull()
    expect(screen.getByTestId("preop-summary-page").className).not.toContain("grid")
  })

  it("offers no way on to a reader who cannot write the case", () => {
    layout.sidebar = true
    render(<PreopSummaryView caseId="c1" data={{ ...(data as object), userId: "someone-else" } as never} locale="en" sessionUserId="u1" sessionRole="MEMBER" />)
    expect(screen.queryByTestId("preop-summary-sidebar-start")).toBeNull()
  })
})
