// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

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
      // The form also asks whether quick login is on (10.15.0); the reset is the call that carries a body.
      const reset = () => (fetchMock.mock.calls as unknown as Array<[string, RequestInit | undefined]>).find(([, init]) => init?.body)
      await waitFor(() => expect(reset()).toBeTruthy())
      const sent = reset()
      expect(JSON.parse(String(sent?.[1]?.body))).toEqual({ token: "qr-secret", password: "Abcdefgh1234!x" })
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

describe("choosing a PIN with the new password (quick login on hospital tablets)", () => {
  afterEach(() => vi.unstubAllGlobals())
  const serve = (view: unknown, confirm: { ok?: boolean; status?: number; body: unknown } = { body: { ok: true, pinSaved: true } }) => {
    const calls: Array<{ url: string; body: string | undefined }> = []
    vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
      calls.push({ url, body: init?.body as string | undefined })
      if (url.includes("/quick-login")) return { ok: true, json: async () => view }
      return { ok: confirm.ok ?? true, status: confirm.status ?? 200, json: async () => confirm.body }
    }))
    return calls
  }

  it("offers no PIN where the hospital has not switched quick login on", async () => {
    serve({ enabled: false, pinLength: 4 })
    render(<ResetPasswordForm token="t" />)
    await new Promise(resolve => setTimeout(resolve, 20))
    expect(screen.queryByTestId("reset-pin")).toBeNull()
  })

  it("sends the PIN with the password, and says it was saved", async () => {
    const calls = serve({ enabled: true, pinLength: 4 })
    render(<ResetPasswordForm token="t" />)
    const box = await screen.findByTestId("reset-pin")
    fireEvent.change(screen.getByLabelText("auth.password"), { target: { value: "Abcdefgh1234!x" } })
    fireEvent.change(screen.getByLabelText("auth.confirmPassword"), { target: { value: "Abcdefgh1234!x" } })
    fireEvent.change(box, { target: { value: "25a80" } }) // letters are dropped as typed
    expect((box as HTMLInputElement).value).toBe("2580")
    fireEvent.submit(box.closest("form")!)
    await waitFor(() => expect(screen.getByText("auth.passwordResetCompletePin")).toBeTruthy())
    expect(JSON.parse(calls.find(call => call.url.includes("password-reset"))!.body!)).toMatchObject({ token: "t", pin: "2580" })
  })

  it("stops a weak PIN before anything is sent", async () => {
    const calls = serve({ enabled: true, pinLength: 4 })
    render(<ResetPasswordForm token="t" />)
    const box = await screen.findByTestId("reset-pin")
    fireEvent.change(screen.getByLabelText("auth.password"), { target: { value: "Abcdefgh1234!x" } })
    fireEvent.change(screen.getByLabelText("auth.confirmPassword"), { target: { value: "Abcdefgh1234!x" } })
    fireEvent.change(box, { target: { value: "1111" } })
    fireEvent.submit(box.closest("form")!)
    await new Promise(resolve => setTimeout(resolve, 20))
    expect(calls.some(call => call.url.includes("password-reset"))).toBe(false)
  })
})
