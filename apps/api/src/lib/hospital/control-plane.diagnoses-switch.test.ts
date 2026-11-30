import { describe, expect, it, vi } from "vitest"

vi.mock("server-only", () => ({}))
vi.mock("@/lib/prisma", () => ({ prisma: {} }))

// The typed-diagnosis switch (1.15) is offered to Status only once the vendored API stores it.
describe("the typed-diagnosis switch in the preop sections view", () => {
  it("is offered when a profile carries the stored flag, with Core's label", async () => {
    const preopOrders = await import("@lospor/core/preop-orders") as Record<string, unknown>
    const { diagnosesSwitchView } = await import("./control-plane")
    const view = diagnosesSwitchView([{ diagnosesFreeText: false }, null])
    if (preopOrders.PREOP_DIAGNOSES_FREE_TEXT_LABEL) {
      expect(view.diagnosesFreeText).toEqual(preopOrders.PREOP_DIAGNOSES_FREE_TEXT_LABEL)
    } else {
      // Core before 10.9.0 names no such switch: nothing is offered.
      expect(view).toEqual({})
    }
  })

  it("is not offered while no profile carries it (an API before 10.9.0)", async () => {
    const { diagnosesSwitchView } = await import("./control-plane")
    expect(diagnosesSwitchView([{ medicationsFreeText: true }, null])).toEqual({})
  })
})
