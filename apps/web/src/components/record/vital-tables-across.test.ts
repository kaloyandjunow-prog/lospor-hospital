import { describe, expect, it } from "vitest"
import { vitalTablesAcross } from "./RecordTables"

describe("the record's tables of vital signs side by side (10.19.2)", () => {
  it("are fewer when more columns are in them, so none is printed over the next", () => {
    const keys = (...names: string[]) => names.map(key => ({ key }))
    expect(vitalTablesAcross(3, [])).toBe(3)
    expect(vitalTablesAcross(4, [])).toBe(4)
    expect(vitalTablesAcross(3, keys("bis"))).toBe(3)
    expect(vitalTablesAcross(3, keys("ibp"))).toBe(2)
    expect(vitalTablesAcross(3, keys("ibp", "bis", "tofRatio", "cvp"))).toBe(2)
  })
})
