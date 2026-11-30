import { describe, expect, it, vi } from "vitest"

vi.mock("@lospor/core/ehr-import-transport", async importOriginal => ({ ...await importOriginal<object>() }))

describe("what linking the hospital system's ЕГН answered (Hospital 1.15)", () => {
  it("is linked with its masked number, not linked with its reason, or nothing from an older Core", async () => {
    const { linkOutcomeOf } = await import("./ehr-import")
    expect(linkOutcomeOf({ saved: true, personLink: { linked: true, masked: "75******69" } })).toEqual({ linked: true, masked: "75******69" })
    expect(linkOutcomeOf({ saved: true, personLink: { linked: false, reason: "other-patient" } })).toEqual({ linked: false, reason: "other-patient" })
    expect(linkOutcomeOf(undefined)).toBeNull()
    expect(linkOutcomeOf({ saved: true, personLink: null })).toBeNull()
  })
})
