import { NextRequest } from "next/server"
import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("server-only", () => ({}))
const mocks = vi.hoisted(() => ({
  patientLink: { id: "adm-1", personLinkId: null as string | null },
  egnPermitted: true,
  link: vi.fn(async () => ({ linked: false as const, reason: "other-patient" as const })),
  record: vi.fn(async (_tx: unknown, input: { acceptedKeys: string[]; declinedKeys: string[] }) => ({ accepted: input.acceptedKeys.length, declined: input.declinedKeys.length, closed: true })),
}))
vi.mock("@/lib/mobile-auth", () => ({ getAuthUser: async () => ({ id: "user-1", institutionId: "inst-1" }) }))
vi.mock("@/lib/prisma", () => ({
  prisma: {
    case: { findFirst: async () => ({ id: "case-1", institutionId: "inst-1", clinicalMode: "ADULT", preop: {}, patientLink: mocks.patientLink }) },
    $transaction: async (run: (tx: unknown) => Promise<unknown>) => run({}),
  },
}))
vi.mock("@/lib/audit", () => ({ logAudit: vi.fn() }))
vi.mock("@/lib/hospital/ehr-import", async importOriginal => ({
  ...await importOriginal<typeof import("@/lib/hospital/ehr-import")>(),
  recordEhrDecisions: mocks.record,
}))
vi.mock("@/lib/hospital/ehr-national-id-link", () => ({ linkImportedNationalId: mocks.link }))
vi.mock("@/lib/hospital/patient-identifier-policy", () => ({
  assertEgnLinkingPermitted: vi.fn(),
  patientIdentifierCapabilityState: async () => ({ egnPermitted: mocks.egnPermitted, admissionNumberVisible: true }),
}))

import { POST } from "./route"

const decide = (body: Record<string, unknown>) => POST(
  new NextRequest("http://api/v1/cases/case-1/ehr-import", { method: "POST", body: JSON.stringify({ importId: "imp-1", acceptedKeys: [], declinedKeys: [], ...body }) }),
  { params: Promise.resolve({ id: "case-1" }) },
)

// Review of 10.9.0 / Hospital 1.15: a staged ЕГН that is not linked must not keep the import open for ever.
describe("the hospital system's ЕГН when the import is decided", () => {
  beforeEach(() => {
    mocks.link.mockClear(); mocks.record.mockClear()
    mocks.patientLink = { id: "adm-1", personLinkId: null }
    mocks.egnPermitted = true
  })

  it("is closed as declined when the link is refused, and the answer says why", async () => {
    const response = await decide({ acceptedKeys: ["identity:nationalId", "allergy:1"] })
    const body = await response!.json()
    expect(body.personLink).toEqual({ linked: false, reason: "other-patient" })
    expect(mocks.record.mock.calls[0]![1]).toMatchObject({ acceptedKeys: ["allergy:1"], declinedKeys: ["identity:nationalId"] })
  })

  it("is closed as declined when it was never offered: a person already linked, or national numbers not allowed", async () => {
    mocks.patientLink = { id: "adm-1", personLinkId: "person-9" }
    await decide({ acceptedKeys: ["allergy:1"] })
    expect(mocks.record.mock.calls[0]![1]).toMatchObject({ declinedKeys: ["identity:nationalId"] })
    mocks.patientLink = { id: "adm-1", personLinkId: null }
    mocks.egnPermitted = false
    await decide({ acceptedKeys: ["allergy:1"] })
    expect(mocks.record.mock.calls[1]![1]).toMatchObject({ declinedKeys: ["identity:nationalId"] })
    expect(mocks.link).not.toHaveBeenCalled()
  })

  it("is left to the clinician while it is still offered and not yet answered", async () => {
    await decide({ acceptedKeys: ["allergy:1"] })
    expect(mocks.record.mock.calls[0]![1]).toMatchObject({ declinedKeys: [] })
  })
})
