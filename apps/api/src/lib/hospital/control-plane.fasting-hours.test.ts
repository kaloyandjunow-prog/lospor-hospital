import { describe, expect, it, vi } from "vitest"

vi.mock("server-only", () => ({}))
vi.mock("@/lib/prisma", () => ({ prisma: {} }))

// The hospital's own minimum fasting hours (1.21.0): Status has no Core, so the intakes and the guideline travel with the view.
describe("the fasting hours in the preop sections view", () => {
  it("names each population's intakes with the guideline's hours", async () => {
    const { fastingControlView } = await import("./control-plane")
    const view = fastingControlView()
    expect(view.ADULT.guideline).toBe("ASA 2017 · ESAIC 2011")
    expect(view.ADULT.categories.map(item => [item.key, item.guidelineHours])).toEqual([
      ["CLEAR_FLUIDS", 2], ["NON_HUMAN_MILK", 6], ["LIGHT_MEAL", 6], ["FATTY_MEAL", 8],
    ])
    expect(view.ADULT.categories[3]).toMatchObject({ labelBg: "Мазна или пържена храна" })
    expect(view.PEDIATRIC.guideline).toBe("APAGBI 2023")
    expect(view.PEDIATRIC.categories.find(item => item.key === "CLEAR_FLUIDS")?.guidelineHours).toBe(1)
  })

  it("takes the hospital's hours in a sections update, a null going back to the guideline", async () => {
    const { preopSectionsUpdateSchema } = await import("./control-plane")
    const base = { population: "ADULT", sections: {}, orderOptions: [], consultSpecialtyKeys: [], reason: "Ward agreed the change" }
    expect(preopSectionsUpdateSchema.parse({ ...base, fastingMinimumHours: { FATTY_MEAL: 6.5, CLEAR_FLUIDS: null } }).fastingMinimumHours)
      .toEqual({ FATTY_MEAL: 6.5, CLEAR_FLUIDS: null })
    expect(() => preopSectionsUpdateSchema.parse({ ...base, fastingMinimumHours: { FATTY_MEAL: 30 } })).toThrow()
  })
})
