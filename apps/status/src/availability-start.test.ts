import { describe, expect, it } from "vitest"
import { availabilityStrips, rangeStart } from "./ui-shell.js"

// 2026-12-16 09:30 in Sofia (UTC+2).
const NOW = Date.UTC(2026, 11, 16, 7, 30)

describe("where an availability strip starts", () => {
  it("is the clock time 24 hours ago, in the hospital's zone", () => {
    expect(rangeStart("24h", NOW, "Europe/Sofia", "bg")).toBe("09:30")
    expect(rangeStart("24h", NOW, "UTC", "en")).toBe("07:30")
  })

  it("is the date 7 and 90 days ago", () => {
    expect(rangeStart("7d", NOW, "Europe/Sofia", "en")).toBe("9 Dec")
    expect(rangeStart("90d", NOW, "Europe/Sofia", "en")).toBe("17 Sept")
    expect(rangeStart("7d", NOW, "Europe/Sofia", "bg")).toBe("9.12")
  })

  it("falls back to UTC for a zone the runtime does not know", () => {
    expect(rangeStart("24h", NOW, "Not/AZone", "en")).toBe("07:30")
  })

  it("no longer says how long ago", () => {
    const html = availabilityStrips([{ name: "API", statuses: ["operational"] }], "24h", "bg", { now: NOW, zone: "Europe/Sofia" })
    expect(html).toContain("<span>09:30</span>")
    expect(html).not.toContain("Преди 24 часа")
  })
})
