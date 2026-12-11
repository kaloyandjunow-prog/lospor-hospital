// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react"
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

describe("the case menu on the summary (2026-12-11)", () => {
  it("offers the planned date, the nurses and cancelling the procedure to the case's doctor", () => {
    layout.sidebar = false
    render(<PreopSummaryView caseId="c1" data={data} locale="en" sessionUserId="u1" sessionRole="MEMBER" capabilities={{ canWrite: true, canAssignNurses: true }} />)
    fireEvent.click(screen.getByTestId("case-row-menu"))
    expect(screen.getByTestId("case-row-planned-date")).toBeTruthy()
    expect(screen.getByTestId("case-row-nurses")).toBeTruthy()
    expect(screen.getByTestId("cancel-procedure")).toBeTruthy()
  })

  it("gives a nurse account the nurses only", () => {
    layout.sidebar = false
    render(<PreopSummaryView caseId="c1" data={data} locale="en" sessionUserId="n1" sessionRole="ANAESTHESIA_SENIOR_NURSE" capabilities={{ canWrite: true, canAssignNurses: true }} />)
    fireEvent.click(screen.getByTestId("case-row-menu"))
    expect(screen.getByTestId("case-row-nurses")).toBeTruthy()
    expect(screen.queryByTestId("case-row-planned-date")).toBeNull()
    expect(screen.queryByTestId("cancel-procedure")).toBeNull()
  })

  it("offers to undo a cancelled procedure, and no way on into intraop", () => {
    layout.sidebar = false
    render(<PreopSummaryView caseId="c1" data={{ ...(data as object), status: "CANCELLED" } as never} locale="en" sessionUserId="u1" sessionRole="MEMBER" capabilities={{ canWrite: true }} />)
    fireEvent.click(screen.getByTestId("case-row-menu"))
    expect(screen.getByTestId("undo-cancellation")).toBeTruthy()
    expect(screen.queryByTestId("preop-summary-start-intraop")).toBeNull()
  })
})

describe("one menu for every action (2026-12-11)", () => {
  it("holds editing, printing, handing over and the theatre; Start intraop stays beside it", () => {
    layout.sidebar = false
    render(<PreopSummaryView caseId="c1" data={data} locale="en" sessionUserId="u1" sessionRole="MEMBER" capabilities={{ canWrite: true }}
      theatre={{ id: null, name: null, changeable: true }} theatres={[{ id: "t1", name: "Theatre 1" }] as never} />)
    expect([...document.querySelectorAll("a")].map(link => link.getAttribute("href"))).not.toContain("/cases/new?continue=c1&step=0")
    expect(screen.getByTestId("preop-summary-start-intraop")).toBeTruthy()
    fireEvent.click(screen.getByTestId("case-row-menu"))
    const menu = screen.getByRole("menu")
    const links = [...menu.querySelectorAll("a")].map(link => link.getAttribute("href"))
    expect(links).toEqual(["/cases/new?continue=c1&step=0", "/cases/c1/preop-summary/print"])
    expect(menu.querySelector("[data-testid=theatre-button]")).toBeTruthy()
  })

  it("keeps the menu open while the theatre list is used", () => {
    layout.sidebar = false
    render(<PreopSummaryView caseId="c1" data={data} locale="en" sessionUserId="u1" sessionRole="MEMBER" capabilities={{ canWrite: true }}
      theatre={{ id: null, name: null, changeable: true }} theatres={[{ id: "t1", name: "Theatre 1" }] as never} />)
    fireEvent.click(screen.getByTestId("case-row-menu"))
    fireEvent.click(screen.getByTestId("theatre-button"))
    fireEvent.pointerDown(screen.getByTestId("theatre-menu"))
    expect(screen.getByRole("menu")).toBeTruthy()
  })
})
