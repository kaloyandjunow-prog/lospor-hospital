// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key, useLocale: () => "en" }))
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }))
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }))

import { ResetPasswordForm } from "./ResetPasswordForm"

// jsdom has no matchMedia; the page chrome asks for it.
window.matchMedia ??= ((query: string) => ({ matches: false, media: query, onchange: null, addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false })) as never

describe("the password link from the Status QR code", () => {
  it("reads the token from #hospitalToken, sends it, and shows the checklist", async () => {
    window.history.replaceState(null, "", "/reset-password#hospitalToken=qr-secret")
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ ok: true, purpose: "ACTIVATION" }), { status: 200 }))
    vi.stubGlobal("fetch", fetchMock)
    try {
      render(<ResetPasswordForm token="" />)
      // Not the "link is invalid" state of a page that never saw the fragment.
      expect(await screen.findByText("auth.resetPasswordDesc")).toBeTruthy()
      fireEvent.change(screen.getByLabelText("auth.password"), { target: { value: "Abcdefgh1234!x" } })
      expect(screen.getByText("auth.pwSpecial").className).toContain("text-green-600")
      fireEvent.change(screen.getByLabelText("auth.confirmPassword"), { target: { value: "Abcdefgh1234!x" } })
      fireEvent.click(screen.getByRole("button", { name: "auth.resetPassword" }))
      await waitFor(() => expect(fetchMock).toHaveBeenCalled())
      expect(JSON.parse(String((fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1].body))).toEqual({ token: "qr-secret", password: "Abcdefgh1234!x" })
    } finally {
      vi.unstubAllGlobals()
      window.history.replaceState(null, "", "/")
    }
  })
})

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
