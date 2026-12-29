import { beforeEach, describe, expect, it, vi } from "vitest"

const hoisted = vi.hoisted(() => ({
  drafts: [] as Record<string, unknown>[],
  hydrateSection: vi.fn(),
  saveSection: vi.fn(async (): Promise<Record<string, unknown>> => ({ result: "saved" })),
  deleteLocalCaseDraft: vi.fn(async () => {}),
}))
vi.mock("./autosave-manager", () => ({
  autosaveManager: { saveSection: hoisted.saveSection, hydrateSection: hoisted.hydrateSection, flushAll: vi.fn() },
  resetAutosaveNetworkBreaker: vi.fn(),
}))
vi.mock("./local-case-store", () => ({
  getAllLocalCaseDrafts: vi.fn(async () => hoisted.drafts),
  deleteLocalCaseDraft: hoisted.deleteLocalCaseDraft,
  loadLocalPatientReference: vi.fn(),
  saveLocalCaseDraft: vi.fn(async () => true),
  sameLocalDraftOwner: () => true,
}))
vi.mock("./preop-payload", () => ({ buildPreopPayload: (values: Record<string, unknown>) => ({ ...values }) }))

import { flushLocalCaseDrafts } from "./use-queued-save-flusher"

const owner = { userId: "clinician-a", institutionId: "hospital-1" }

/** The server-linked draft of the appliance's own, account-bound store (1.30.1). */
describe("replaying a draft of a case the server has", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    hoisted.drafts = [{ localId: "local-1", owner, serverCaseId: "case-1", formValues: { heightCm: 170 } }]
  })

  it("sends only what was changed here, measured from the copy the form had", async () => {
    hoisted.drafts = [{ ...hoisted.drafts[0], confirmed: { payload: { heightCm: 165 }, revision: 4 } }]
    await flushLocalCaseDrafts(owner)
    expect(hoisted.hydrateSection).toHaveBeenCalledWith("case-1", "preop", { heightCm: 165 }, 4)
    expect(hoisted.saveSection).toHaveBeenCalledWith("case-1", "preop", { heightCm: 170 }, expect.objectContaining({ force: false }))
    expect(hoisted.deleteLocalCaseDraft).toHaveBeenCalledWith("local-1", owner)
  })

  it("sends a draft from before that copy was kept whole, as it did", async () => {
    await flushLocalCaseDrafts(owner)
    expect(hoisted.hydrateSection).not.toHaveBeenCalled()
    expect(hoisted.saveSection).toHaveBeenCalledWith("case-1", "preop", { heightCm: 170 }, expect.objectContaining({ force: true }))
  })

  it("lets go of the draft on a conflict, which stays queued with its question, and keeps it when the save failed", async () => {
    hoisted.saveSection.mockResolvedValueOnce({ result: "conflict" })
    await flushLocalCaseDrafts(owner)
    expect(hoisted.deleteLocalCaseDraft).toHaveBeenCalledTimes(1)
    hoisted.saveSection.mockResolvedValueOnce({ result: "failed" })
    await flushLocalCaseDrafts(owner)
    expect(hoisted.deleteLocalCaseDraft).toHaveBeenCalledTimes(1)
  })
})
