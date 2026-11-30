// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key, useLocale: () => "en" }))
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }))
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }))

import { ResetPasswordForm } from "./ResetPasswordForm"

// jsdom has no matchMedia; the page chrome asks for it.
window.matchMedia ??= ((query: string) => ({ matches: false, media: query, onchange: null, addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false })) as never

describe("choosing a new password", () => {
  it("shows the checklist of ticks as the password is typed, so a wrong one is seen before saving", () => {
    render(<ResetPasswordForm token="t" />)
    expect(screen.queryByText("auth.pwLength")).toBeNull()
    fireEvent.change(screen.getByLabelText("auth.password"), { target: { value: "abc" } })
    for (const label of ["auth.pwLength", "auth.pwUppercase", "auth.pwNumber", "auth.pwSpecial"]) expect(screen.getByText(label)).toBeTruthy()
    // Nothing is met yet by "abc" apart from nothing: the rows are grey.
    expect(screen.getByText("auth.pwLength").className).toContain("text-slate-400")
    fireEvent.change(screen.getByLabelText("auth.password"), { target: { value: "Abcdefgh1234!x" } })
    expect(screen.getByText("auth.pwLength").className).toContain("text-green-600")
    expect(screen.getByText("auth.pwUppercase").className).toContain("text-green-600")
    expect(screen.getByText("auth.pwNumber").className).toContain("text-green-600")
    expect(screen.getByText("auth.pwSpecial").className).toContain("text-green-600")
  })
})
