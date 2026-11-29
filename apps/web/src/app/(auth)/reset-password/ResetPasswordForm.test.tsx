// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }))
vi.mock("next/link", () => ({ default: ({ children }: { children: unknown }) => <a>{children as never}</a> }))
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }))
vi.mock("@/components/auth/AuthFrame", () => ({ AuthFrame: ({ children }: { children: unknown }) => <div>{children as never}</div> }))

import { ResetPasswordForm } from "./ResetPasswordForm"

afterEach(cleanup)

// Hospital 1.15: the page behind an administrator's link or QR code says, rule by rule, whether the new password will do.
describe("choosing a password from an administrator's link", () => {
  it("shows no checklist before anything is typed, then ticks each rule as it is met", () => {
    render(<ResetPasswordForm token="abc" />)
    expect(screen.queryByText("auth.pwLength")).toBeNull()
    fireEvent.change(document.getElementById("reset-password")!, { target: { value: "abc" } })
    for (const rule of ["auth.pwLength", "auth.pwUppercase", "auth.pwNumber", "auth.pwSpecial"]) expect(screen.getByText(rule)).toBeTruthy()
    const green = () => document.querySelectorAll(".text-green-600").length
    expect(green()).toBe(0)
    fireEvent.change(document.getElementById("reset-password")!, { target: { value: "Abcdefgh1234!" } })
    expect(green()).toBe(4)
  })
})
