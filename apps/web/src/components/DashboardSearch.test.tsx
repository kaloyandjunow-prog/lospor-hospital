// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { DashboardSearch } from "./DashboardSearch"

const mocks = vi.hoisted(() => ({ push: vi.fn() }))

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mocks.push }),
}))

vi.mock("next-intl", () => ({
  useLocale: () => "en",
  useTranslations: () => (key: string) => key,
}))

vi.mock("@/components/DeleteDraftButton", () => ({
  DeleteDraftButton: () => <button data-testid="delete-draft">delete</button>,
}))

vi.mock("@/components/HandoverButton", () => ({
  HandoverButton: () => <div data-testid="handover" />,
}))

const baseCase = {
  id: "case-1",
  caseCode: "C-001",
  status: "IN_PROGRESS",
  createdAt: new Date("2026-09-01T10:00:00.000Z"),
  userId: "owner-1",
  preop: { diagnosis: "Appendicitis", plannedProcedure: "Appendectomy", asaScore: "II", sex: "MALE" },
  intraop: null,
  postop: null,
  transfers: [],
}

beforeEach(() => {
  mocks.push.mockReset()
})

describe("DashboardSearch patient display (1.8.0)", () => {
  it("shows the full ИЗ № and the first six ЕГН digits on the row, and finds the case by the number", () => {
    render(<DashboardSearch cases={[{ ...baseCase, capabilities: { canWrite: true }, patientDisplay: { admissionNumber: "1234/2026", egnPrefix: "800101" } }]} userId="owner-1" role="CLINICIAN" />)
    const line = screen.getByTestId("patient-display")
    expect(line.textContent).toContain("1234/2026")
    expect(line.textContent).toContain("800101")
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "1234/2026" } })
    expect(screen.getByTestId("case-row")).toBeTruthy()
  })

  it("shows nothing when the site has switched it off", () => {
    render(<DashboardSearch cases={[{ ...baseCase, capabilities: { canWrite: true }, patientDisplay: null }]} userId="owner-1" role="CLINICIAN" />)
    expect(screen.queryByTestId("patient-display")).toBeNull()
  })
})

describe("DashboardSearch permissions", () => {
  it("links a writable, non-complete case into the edit wizard", () => {
    const { container } = render(
      <DashboardSearch
        cases={[{ ...baseCase, capabilities: { canWrite: true } }]}
        userId="owner-1"
        role="CLINICIAN"
      />,
    )
    expect(container.querySelector("a")?.getAttribute("href")).toBe("/cases/new?continue=case-1")
  })

  it("opens the read-only summary for a non-complete case the reader cannot write to", () => {
    // A case handed to a colleague: still visible, no longer writable. It
    // must not route into an editor the server will refuse to save from.
    const { container } = render(
      <DashboardSearch
        cases={[{ ...baseCase, capabilities: { canWrite: false } }]}
        userId="owner-1"
        role="CLINICIAN"
      />,
    )
    expect(container.querySelector("a")?.getAttribute("href")).toBe("/cases/case-1")
  })

  it("fails closed to read-only when a case carries no capabilities at all", () => {
    const { container } = render(
      <DashboardSearch
        cases={[{ ...baseCase, capabilities: undefined }]}
        userId="owner-1"
        role="CLINICIAN"
      />,
    )
    expect(container.querySelector("a")?.getAttribute("href")).toBe("/cases/case-1")
    expect(screen.queryByTestId("delete-draft")).toBeFalsy()
  })

  it("still opens a complete case's summary even when it is writable", () => {
    const { container } = render(
      <DashboardSearch
        cases={[{ ...baseCase, status: "COMPLETE", capabilities: { canWrite: true } }]}
        userId="owner-1"
        role="CLINICIAN"
      />,
    )
    expect(container.querySelector("a")?.getAttribute("href")).toBe("/cases/case-1")
  })

  it("opens the print view through Next navigation without following the summary link", () => {
    render(
      <DashboardSearch
        cases={[{ ...baseCase, status: "COMPLETE", capabilities: { canWrite: true } }]}
        userId="owner-1"
        role="CLINICIAN"
      />,
    )
    fireEvent.click(screen.getByRole("link", { name: "dashboard.printCase" }))
    expect(mocks.push).toHaveBeenCalledWith("/cases/case-1/print")
  })
})

describe("DashboardSearch interactive row controls", () => {
  it("keeps theatre controls outside the case link", () => {
    render(
      <DashboardSearch
        cases={[{
          ...baseCase,
          capabilities: { canWrite: true },
          theatre: { id: null, name: null, changeable: true },
        } as never]}
        userId="owner-1"
        role="CLINICIAN"
        theatres={[{ id: "theatre-1", name: "Theatre 1" }]}
      />,
    )
    const row = screen.getByTestId("case-row")
    expect(screen.getByTestId("theatre-button")).toBeTruthy()
    expect(row.querySelector("a")?.querySelector('[data-testid="theatre-button"]')).toBeNull()
  })
})

describe("DashboardSearch age display", () => {
  it("shows a neonate's age instead of hiding it as falsy", () => {
    render(
      <DashboardSearch
        cases={[{ ...baseCase, preop: { ...baseCase.preop, ageYears: 0 }, capabilities: { canWrite: true } }]}
        userId="owner-1"
        role="CLINICIAN"
      />,
    )
    expect(screen.getByText(/0y/)).toBeTruthy()
  })

  it("renders a precise days/months age when the record carries one", () => {
    render(
      <DashboardSearch
        cases={[{
          ...baseCase,
          preop: { ...baseCase.preop, ageYears: 0, ageValue: 12, ageUnit: "DAYS" },
          capabilities: { canWrite: true },
        }]}
        userId="owner-1"
        role="CLINICIAN"
      />,
    )
    expect(screen.getByText(/12 days/)).toBeTruthy()
  })
})

describe("DashboardSearch status badge", () => {
  const render1 = (over: Record<string, unknown>) => {
    render(
      <DashboardSearch
        cases={[{ ...baseCase, ...over, capabilities: { canWrite: true } } as never]}
        userId="owner-1"
        role="CLINICIAN"
      />,
    )
  }

  /**
   * The status that is actually time-critical, and the one this used to get
   * exactly backwards. A case in its closure window has a finished intraop and
   * a complete postop, and the intraop check came first -- so the countdown
   * that finalises the record showed as "awaiting postop", the state it had
   * just left.
   */
  it("labels a case in its review window as awaiting review, not awaiting postop", () => {
    render1({
      status: "AWAITING_REVIEW",
      intraop: { endTime: "2026-09-07T09:30:00.000Z" },
      postop: { disposition: "WARD" },
    })
    expect(screen.getByText("Awaiting review")).toBeTruthy()
  })

  // A case created directly in review has no intraop record at all, so it fell
  // past every check to "awaiting allocation" -- a case that is finishing,
  // labelled as one that has not started.
  it("labels an awaiting-review case with no intraop record the same way", () => {
    render1({ status: "AWAITING_REVIEW", intraop: null })
    expect(screen.getByText("Awaiting review")).toBeTruthy()
  })

  /**
   * Allocation readiness is now core's single rule, shared with mobile. The two
   * clients used to disagree in both directions: this one demanded a diagnosis
   * and ignored age and sex, mobile did the reverse, so the same case read as
   * ready to schedule on one and not the other.
   */
  it("requires age and sex for allocation, which this client used to ignore", () => {
    render1({ status: "DRAFT", preop: { ...baseCase.preop, ageYears: 34 } })
    expect(screen.getByText("Awaiting allocation")).toBeTruthy()
  })

  it("is not ready to allocate when age is missing", () => {
    render1({ status: "DRAFT" })
    expect(screen.queryByText("Awaiting allocation")).toBeNull()
  })

  // UNKNOWN is a truthy string meaning "nobody has recorded this yet", so it
  // has to fail here exactly as a blank does.
  it("does not treat an UNKNOWN sex as recorded", () => {
    render1({ status: "DRAFT", preop: { ...baseCase.preop, ageYears: 34, sex: "UNKNOWN" } })
    expect(screen.queryByText("Awaiting allocation")).toBeNull()
  })
})

describe("DashboardSearch — a cancelled procedure (10.0.0)", () => {
  const renderRow = (over: Record<string, unknown>, canWrite = true) => render(
    <DashboardSearch cases={[{ ...baseCase, ...over, capabilities: { canWrite } } as never]} userId="owner-1" role="CLINICIAN" />,
  )

  // 10.8.0: Delete and Cancel live in the row's menu, away from a stray finger.
  const openMenu = () => fireEvent.click(screen.getByTestId("case-row-menu"))

  it("offers the cancellation beside Delete until anaesthesia starts", () => {
    renderRow({ status: "DRAFT" })
    openMenu()
    const button = screen.getByTestId("cancel-procedure")
    expect(button.getAttribute("aria-disabled")).toBeNull()
    expect(screen.getByTestId("delete-draft")).toBeTruthy()
  })

  it("keeps it in place, inactive, once anaesthesia has started", () => {
    renderRow({ status: "IN_PROGRESS", intraop: { startedAt: "2026-09-01T10:00:00.000Z" } })
    openMenu()
    expect(screen.getByTestId("cancel-procedure").getAttribute("aria-disabled")).toBe("true")
  })

  it("offers nothing to someone who cannot edit the case, and nothing on a finished one", () => {
    renderRow({ status: "DRAFT" }, false)
    expect(screen.queryByTestId("cancel-procedure")).toBeNull()
    cleanup()
    renderRow({ status: "COMPLETE" })
    expect(screen.queryByTestId("cancel-procedure")).toBeNull()
  })

  it("labels a cancelled one, opens it read-only, and offers the undo instead of Delete", () => {
    const { container } = renderRow({ status: "CANCELLED", cancellationReason: "PATIENT_REFUSED_OR_ABSENT" })
    const badge = screen.getByTestId("cancelled-badge")
    expect(badge.getAttribute("title")).toBe("The patient refused or did not come")
    expect(container.querySelector("a")?.getAttribute("href")).toBe("/cases/case-1")
    openMenu()
    expect(screen.getByTestId("undo-cancellation")).toBeTruthy()
    expect(screen.queryByTestId("delete-draft")).toBeNull()
    expect(screen.queryByTestId("cancel-procedure")).toBeNull()
  })

  it("names a planned procedure not yet known", () => {
    renderRow({ preop: { ...baseCase.preop, plannedProcedure: "", procedureUndetermined: true } })
    expect(screen.getByText("Procedure not yet known — decided during surgery")).toBeTruthy()
  })
})

describe("DashboardSearch — anaesthesia light, time and grouping (1.9.2)", () => {
  const row = (over: Record<string, unknown>) => ({ ...baseCase, capabilities: { canWrite: true }, ...over })

  it("shows a green light and the start time while anaesthesia runs", () => {
    render(<DashboardSearch cases={[row({ intraop: { startedAt: "2026-09-01T05:42:00.000Z" } })]} userId="owner-1" role="CLINICIAN" />)
    expect(screen.getByTestId("anaesthesia-light").getAttribute("data-running")).toBe("true")
    // 08:42 in Sofia (UTC+3 in September).
    expect(screen.getByTestId("anaesthesia-time").textContent).toBe("Anaesthesia from 08:42")
  })

  it("shows a red light on an open case not under anaesthesia, and the span once it has ended", () => {
    render(<DashboardSearch cases={[
      row({ id: "a", status: "DRAFT" }),
      row({ id: "b", intraop: { startedAt: "2026-09-01T05:42:00.000Z", endedAt: "2026-09-01T07:15:00.000Z" } }),
    ]} userId="owner-1" role="CLINICIAN" />)
    const lights = screen.getAllByTestId("anaesthesia-light")
    expect(lights.map(light => light.getAttribute("data-light"))).toEqual(["idle", "idle"])
    expect(lights[0].className).toContain("bg-red-500")
    expect(screen.getByTestId("anaesthesia-time").textContent).toBe("Anaesthesia 08:42–10:15")
  })

  it("gives a locked case a grey light and its time, and a cancelled one no light", () => {
    render(<DashboardSearch cases={[row({ status: "COMPLETE", intraop: { startedAt: "2026-09-01T05:42:00.000Z", endedAt: "2026-09-01T07:15:00.000Z" } })]} userId="owner-1" role="CLINICIAN" />)
    const light = screen.getByTestId("anaesthesia-light")
    expect(light.getAttribute("data-light")).toBe("locked")
    expect(light.getAttribute("aria-label")).toBe("Case locked")
    expect(light.className).toContain("bg-slate-400")
    expect(screen.getByTestId("anaesthesia-time")).toBeTruthy()
    cleanup()
    render(<DashboardSearch cases={[row({ status: "CANCELLED" })]} userId="owner-1" role="CLINICIAN" />)
    expect(screen.queryByTestId("anaesthesia-light")).toBeNull()
  })

  it("heads days and theatres when asked, and puts running cases first", () => {
    const theatres = [{ id: "t1", name: "Theatre 1" }]
    render(<DashboardSearch
      cases={[
        row({ id: "waiting", status: "DRAFT", caseCode: "W", createdAt: new Date(), theatre: { id: "t1", name: "Theatre 1", changeable: true } }),
        row({ id: "running", caseCode: "R", theatre: { id: "t1", name: "Theatre 1", changeable: false }, intraop: { startedAt: "2026-09-01T05:42:00.000Z" } }),
      ]}
      userId="owner-1"
      role="CLINICIAN"
      layout={{ byDay: true, theatres }}
    />)
    expect(screen.getAllByTestId("dashboard-day").length).toBe(1)
    expect(screen.getByText("Theatre 1", { selector: "h4" })).toBeTruthy()
    expect(screen.getAllByTestId("case-row").map(r => r.getAttribute("data-case-code"))).toEqual(["R", "W"])
  })
})

describe("DashboardSearch — own cases first (1.9.2)", () => {
  const row = (over: Record<string, unknown>) => ({ ...baseCase, capabilities: { canWrite: true }, createdAt: new Date(), ...over })

  it("puts the reader's cases above a colleague's running case, under their own headings", () => {
    render(<DashboardSearch
      cases={[
        row({ id: "theirs", caseCode: "THEIRS", userId: "colleague", intraop: { startedAt: new Date().toISOString() } }),
        row({ id: "mine", caseCode: "MINE", status: "DRAFT", userId: "owner-1" }),
      ]}
      userId="owner-1"
      role="CLINICIAN"
      layout={{ byDay: true, theatres: null, ownerId: "owner-1" }}
    />)
    expect(screen.getAllByTestId("case-row").map(r => r.getAttribute("data-case-code"))).toEqual(["MINE", "THEIRS"])
    expect(screen.getByText("My cases")).toBeTruthy()
    expect(screen.getByText("Colleagues' cases")).toBeTruthy()
  })

  it("names no section when every case is the reader's", () => {
    render(<DashboardSearch cases={[row({ userId: "owner-1" })]} userId="owner-1" role="CLINICIAN" layout={{ byDay: true, theatres: null, ownerId: "owner-1" }} />)
    expect(screen.queryByText("My cases")).toBeNull()
  })
})

describe("who is on the case, under the diagnosis (10.9.0)", () => {
  const renderRow = (over: Record<string, unknown>) => render(
    <DashboardSearch cases={[{ ...baseCase, ...over, capabilities: { canWrite: true } } as never]} userId="owner-1" role="CLINICIAN" />,
  )
  it("names the doctor and then the anaesthesia nurses", () => {
    renderRow({ user: { name: "Иван Иванов" }, nurses: [{ userId: "n1", user: { name: "Мария Петрова" } }, { userId: "n2", user: { name: "Анна Дичева" } }] })
    expect(screen.getByTestId("case-row-team").textContent).toBe("Иван Иванов · nurses Мария Петрова, Анна Дичева")
  })

  it("names the doctor alone when no nurse is on the case, and shows nothing when nobody is named", () => {
    renderRow({ user: { name: "Иван Иванов" }, nurses: [] })
    expect(screen.getByTestId("case-row-team").textContent).toBe("Иван Иванов")
    cleanup()
    renderRow({ user: null, nurses: [] })
    expect(screen.queryByTestId("case-row-team")).toBeNull()
  })

  it("still accepts an older list that carries nurses without their names", () => {
    renderRow({ user: { name: "Иван Иванов" }, nurses: [{ userId: "n1" }] })
    expect(screen.getByTestId("case-row-team").textContent).toBe("Иван Иванов")
  })
})
