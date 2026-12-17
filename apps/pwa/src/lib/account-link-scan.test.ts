import { describe, expect, it } from "vitest"
import { readAccountLinkQr } from "@/lib/account-link-scan"

const origin = "https://192.168.0.28"
const token = "A".repeat(20) + "b-c_" + "9".repeat(19)

describe("readAccountLinkQr", () => {
  it("opens the password page of this appliance, and comes back to the app after", () => {
    expect(readAccountLinkQr(`${origin}/reset-password#hospitalToken=${token}`, origin))
      .toEqual({ ok: true, url: `${origin}/reset-password#hospitalToken=${token}&from=app` })
    expect(readAccountLinkQr(`  ${origin}/reset-password#hospitalToken=${token}\n`, origin).ok).toBe(true)
  })

  it("refuses another address, however close", () => {
    for (const other of [
      `https://192.168.0.29/reset-password#hospitalToken=${token}`,
      `http://192.168.0.28/reset-password#hospitalToken=${token}`,
      `https://192.168.0.28:8443/reset-password#hospitalToken=${token}`,
      `https://user@192.168.0.28/reset-password#hospitalToken=${token}`,
    ]) {
      expect(readAccountLinkQr(other, origin)).toEqual({ ok: false, reason: "other-address" })
    }
  })

  it("refuses anything on this address that is not an account link", () => {
    for (const other of [
      `${origin}/`,
      `${origin}/app/`,
      `${origin}/reset-password`,
      `${origin}/reset-password?token=${token}`,
      `${origin}/reset-password#hospitalToken=short`,
      `${origin}/reset-password#hospitalToken=${token}&next=https://elsewhere.example`,
      `${origin}/login#hospitalToken=${token}`,
    ]) {
      expect(readAccountLinkQr(other, origin), other).toEqual({ ok: false, reason: "not-an-account-link" })
    }
  })

  it("says when the code is not a link at all", () => {
    expect(readAccountLinkQr("LOSPORQ1D:abc", origin)).toEqual({ ok: false, reason: "not-a-link" })
  })
})
