import { describe, expect, it } from "vitest"
import type { TimetableData } from "@/components/IntraopTimetable"
import { chartAfterEndCase } from "./intraop-end-case"
import type { EndCaseResult } from "./intraop-end-case"

describe("the chart after End case", () => {
  it("never stops an item before its own start, even for an end chosen before it began", () => {
    const data = {
      agents: [{ startCol: 6 }], infusions: [{ id: "i1", startCol: 8 }], gasSettings: [{ id: "g1", startCol: 7 }], fluids: [{ id: "f1", startCol: 9 }],
    } as unknown as TimetableData
    const result = {
      discontinuedAgentCols: [6], discontinuedInfusionIds: ["i1"], discontinuedGasIds: ["g1"],
      finalizedFluidWithAmounts: [{ id: "f1", amount: 0, endTs: "2026-10-16T06:30:00.000Z" }], continuedItems: [], infusionTotals: [],
    } as unknown as EndCaseResult
    const after = chartAfterEndCase(data, result, 5, (fluid, _amount, _endTs, endCol) => ({ ...fluid, endCol }))
    expect(after.agents[0]!.endCol).toBe(6)
    expect(after.infusions![0]!.endCol).toBe(8)
    expect(after.gasSettings![0]!.endCol).toBe(7)
    expect(after.fluids![0]!.endCol).toBe(9)
  })
})
