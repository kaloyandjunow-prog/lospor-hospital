import { afterEach, describe, expect, it } from "vitest"
import { setDeploymentClockZone } from "@lospor/core/clinical-zone"
import { caseClockOf } from "./case-clock"

describe("an entry's time in the case zone (10.9.0)", () => {
  it("is the hospital's wall clock, not the browser's", () => {
    // 21:50 UTC on 15 Oct is 00:50 on the 16th in Sofia (UTC+3) and 17:50 in New York.
    expect(caseClockOf("2026-10-15T21:50:00.000Z", "Europe/Sofia")).toBe("00:50")
    expect(caseClockOf("2026-10-15T21:50:00.000Z", "America/New_York")).toBe("17:50")
  })

  afterEach(() => setDeploymentClockZone(null))

  // 10.13.2: a case without a zone of its own is read in the hospital's, whatever the browser's.
  it("reads a case without a zone in the hospital's zone", () => {
    setDeploymentClockZone("Europe/Sofia")
    expect(caseClockOf("2026-10-15T21:50:00.000Z", null)).toBe("00:50")
    expect(caseClockOf("2026-10-15T21:50:00.000Z", "Not/AZone")).toBe("00:50")
  })

  it("falls back to the browser's clock without a valid zone", () => {
    expect(caseClockOf("2026-10-15T21:50:00.000Z", "Not/AZone")).toMatch(/^\d{2}:\d{2}$/)
  })
})
