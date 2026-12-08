import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("server-only", () => ({}))

const mocks = vi.hoisted(() => ({
  claimNextEhrDelivery: vi.fn(),
  completeEhrDelivery: vi.fn(),
  ensureEhrDeliveryStillCurrent: vi.fn(),
  buildEhrDeliveryPayload: vi.fn(),
  ehrTransportCapabilityState: vi.fn(),
}))

vi.mock("@/lib/prisma", () => ({ prisma: {} }))
vi.mock("./ehr-delivery", () => ({
  claimNextEhrDelivery: mocks.claimNextEhrDelivery,
  completeEhrDelivery: mocks.completeEhrDelivery,
  ensureEhrDeliveryStillCurrent: mocks.ensureEhrDeliveryStillCurrent,
}))
vi.mock("./ehr-delivery-payload", () => ({ buildEhrDeliveryPayload: mocks.buildEhrDeliveryPayload }))
vi.mock("./ehr-printable-record", () => ({ renderPrintableRecord: vi.fn() }))
vi.mock("./ehr-fhir-auth", () => ({
  ehrAuthConfigFor: vi.fn(),
  forgetEhrAccessToken: vi.fn(),
  resolveEhrAccessToken: vi.fn(),
}))
vi.mock("./ehr-transport-fhir", () => ({
  documentReferenceFor: vi.fn(),
  ehrDeliveryIdentifier: vi.fn(),
  postFhirResource: vi.fn(),
}))
vi.mock("./ehr-transport-folder", () => ({ dropOutboundMessage: vi.fn() }))
vi.mock("./ehr-transport-policy", () => ({
  ehrTransportAccess: vi.fn(),
  ehrTransportCapabilityState: mocks.ehrTransportCapabilityState,
}))

import { processDueEhrDeliveries } from "./ehr-delivery-worker"

beforeEach(() => {
  vi.clearAllMocks()
  vi.spyOn(console, "error").mockImplementation(() => undefined)
  mocks.ehrTransportCapabilityState.mockResolvedValue({ enabled: true })
  mocks.completeEhrDelivery.mockResolvedValue({})
})

describe("a pass over the due EHR deliveries", () => {
  it("releases a claim whose payload could not be built and carries on with the next one", async () => {
    mocks.claimNextEhrDelivery
      .mockResolvedValueOnce({ id: "d1", caseId: "c1", finalizationId: "f1" })
      .mockResolvedValueOnce({ id: "d2", caseId: "c2", finalizationId: "f2" })
      .mockResolvedValueOnce(null)
    mocks.buildEhrDeliveryPayload
      .mockRejectedValueOnce(new Error("database went away"))
      .mockResolvedValueOnce({ patient: null })

    const result = await processDueEhrDeliveries(5)

    expect(mocks.completeEhrDelivery).toHaveBeenCalledWith({}, {
      worker: "ehr-delivery-worker", id: "d1", outcome: "failed", errorCode: "PROCESSING_FAILED",
    })
    expect(mocks.completeEhrDelivery).toHaveBeenCalledWith({}, expect.objectContaining({
      id: "d2", errorCode: "PATIENT_REFERENCE_UNAVAILABLE", permanent: true,
    }))
    expect(result).toEqual({ sent: 0, failed: 2, skipped: 0 })
  })

  it("does not let a failure while releasing the claim end the pass", async () => {
    mocks.claimNextEhrDelivery
      .mockResolvedValueOnce({ id: "d1", caseId: "c1", finalizationId: "f1" })
      .mockResolvedValueOnce(null)
    mocks.buildEhrDeliveryPayload.mockRejectedValue(new Error("boom"))
    mocks.completeEhrDelivery.mockRejectedValue(new Error("still down"))

    await expect(processDueEhrDeliveries(5)).resolves.toEqual({ sent: 0, failed: 1, skipped: 0 })
  })
})
