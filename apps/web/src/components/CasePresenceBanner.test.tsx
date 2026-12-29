// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import { CasePresenceBanner } from "./CasePresenceBanner"

const words: Record<string, string> = { inCaseNow: "В случая сега", "preop.airway": "Дихателни пътища", "intraop.drugs": "Медикаменти", "parts.intraop": "Интраоперативно" }
vi.mock("next-intl", () => ({
  useLocale: () => "bg",
  useTranslations: () => Object.assign((key: string) => words[key] ?? key, { has: (key: string) => key in words }),
}))
const snapshot = vi.fn()
vi.mock("@/lib/case-activity-store", () => ({ useCaseActivityStore: (...args: unknown[]) => snapshot(...args) }))

const glow = { entries: {}, sections: {}, fields: {} }

describe("the case presence notice", () => {
  it("names everyone who has the case open", () => {
    snapshot.mockReturnValue({ caseId: "case-1", presence: { people: [{ name: "Мария", you: true }, { name: "Иван", you: false }], screens: 2 }, activity: null, glow })
    render(<CasePresenceBanner caseId="case-1" />)
    expect(screen.getByTestId("case-presence").textContent).toBe("И")
    fireEvent.click(screen.getByTestId("case-presence"))
    expect(screen.getByTestId("case-presence-list").textContent).toBe("Случаят е отворен от: Мария (вие), Иван")
  })

  it("is not there while the screen is alone", () => {
    snapshot.mockReturnValue({ caseId: "case-1", presence: { people: [{ name: "Мария", you: true }], screens: 1 }, activity: null, glow })
    render(<CasePresenceBanner caseId="case-1" />)
    expect(screen.queryByTestId("case-presence")).toBeNull()
  })

  it("with editing cues on, names each other person and where they are (10.15.0)", () => {
    snapshot.mockReturnValue({
      caseId: "case-1",
      presence: { activity: true, screens: 3, people: [
        { name: "д-р Иван Петров", you: true, userId: "ivan", section: "intraop" },
        { name: "Мария Иванова", you: false, userId: "maria", section: "intraop:drugs" },
        { name: "д-р Георги Димитров", you: false, userId: "georgi", section: "preop:airway" },
      ] },
      activity: null,
      glow,
    })
    render(<CasePresenceBanner caseId="case-1" />)
    expect(screen.queryByTestId("case-presence-list")).toBeNull()
    fireEvent.click(screen.getByTestId("case-presence"))
    const text = screen.getByTestId("case-presence-list").textContent
    expect(text).toContain("В случая сега")
    expect(text).toContain("Мария Иванова — Медикаменти")
    expect(text).toContain("— Дихателни пътища")
    expect(text).not.toContain("Иван Петров")
    expect(screen.getByTestId("case-presence-person-maria")).toBeTruthy()
  })
})
