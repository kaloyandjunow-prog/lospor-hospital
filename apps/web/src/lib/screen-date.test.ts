import { describe, expect, it } from "vitest"
import { longDate, longDateTime } from "./screen-date"

describe("dates on the screen", () => {
  it("are in the app's language, whatever the browser's", () => {
    const at = new Date(2026, 11, 5, 9, 7)
    expect(longDate(at, "bg")).toContain("декември")
    expect(longDate(at, "en")).toBe("5 December 2026")
    expect(longDateTime(at, "bg")).toMatch(/декември.*0?9:07/)
  })
})
