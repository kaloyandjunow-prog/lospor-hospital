// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

const state = vi.hoisted(() => ({ capability: null as { loginIdentifier: string } | null }))
vi.mock("@/lib/authentication-capability", () => ({ useAuthenticationCapability: () => ({ capability: state.capability, loading: false }) }))
vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }))
import { CaseIdentityNote } from "./CaseIdentityNote"

afterEach(cleanup)
const note = () => { render(<CaseIdentityNote />); return screen.getByTestId("case-identity-note").textContent }

describe("CaseIdentityNote", () => {
  it("does not say 'never stored' in a hospital, which keeps the numbers", () => {
    state.capability = { loginIdentifier: "USERNAME" }
    expect(note()).toBe("case.newSubtitleHospital")
  })
  it("keeps the public version's text", () => {
    state.capability = { loginIdentifier: "EMAIL" }
    expect(note()).toBe("case.newSubtitle")
  })
  it("claims nothing until the installation is known", () => {
    state.capability = null
    expect(note()!.trim()).toBe("")
  })
})
