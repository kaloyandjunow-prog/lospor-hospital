import { describe, expect, it } from "vitest"
import { share, spread } from "./IndicatorWidgets"

const t = ((key: string) => key) as unknown as Parameters<typeof share>[1]

describe("a figure that is withheld", () => {
  it("says it rests on too few cases, not that the value is under five", () => {
    expect(spread({ n: 3, median: null, q1: null, q3: null }, "min", t)).toBe("tooFew")
    expect(share({ count: null, of: 16, share: null }, t)).toBe("tooFew")
  })
  it("is a dash when there was nothing to count", () => {
    expect(spread({ n: 0, median: null, q1: null, q3: null }, "min", t)).toBe("—")
    expect(share({ count: null, of: 0, share: null }, t)).toBe("—")
  })
})
