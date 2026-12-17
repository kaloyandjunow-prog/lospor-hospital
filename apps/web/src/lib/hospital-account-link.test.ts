import { describe, expect, it } from "vitest"
import { passwordLinkToken, signInAfterPasswordLink } from "./hospital-account-link"

describe("Hospital one-time password links", () => {
  it("reads an operator-issued token from the non-transmitted URL fragment", () => {
    expect(passwordLinkToken("", "#hospitalToken=fragment-secret"))
      .toBe("fragment-secret")
  })

  it("retains email reset query-link compatibility", () => {
    expect(passwordLinkToken("?token=email-secret", "")).toBe("email-secret")
  })

  it("prefers the Hospital fragment if both forms are present", () => {
    expect(passwordLinkToken("?token=email-secret", "#hospitalToken=hospital-secret"))
      .toBe("hospital-secret")
  })
})

describe("signInAfterPasswordLink", () => {
  it("returns to the phone app only for a link scanned there", () => {
    expect(signInAfterPasswordLink("#hospitalToken=secret&from=app")).toBe("/app/")
    expect(signInAfterPasswordLink("#hospitalToken=secret")).toBe("/login")
    expect(signInAfterPasswordLink("#hospitalToken=secret&from=https://elsewhere.example")).toBe("/login")
    expect(signInAfterPasswordLink("")).toBe("/login")
  })
})
