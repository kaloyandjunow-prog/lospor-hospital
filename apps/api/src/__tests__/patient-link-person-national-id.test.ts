import { beforeEach, describe, expect, it, vi } from "vitest"

const getAuthUserMock = vi.fn()
const resolvePatientLinkMock = vi.fn()
const updateManyMock = vi.fn()

vi.mock("server-only", () => ({}))
vi.mock("@/lib/mobile-auth", () => ({ getAuthUser: getAuthUserMock }))
vi.mock("@/lib/hospital/deployment", () => ({ isHospitalDeployment: () => true }))
vi.mock("@/lib/hospital/patient-identifier-policy", () => ({ patientIdentifierCapabilityState: vi.fn(async () => ({ egnPermitted: true })) }))
vi.mock("@/lib/hospital/status-events", () => ({ emitStatusEvent: vi.fn() }))
vi.mock("@/lib/audit", () => ({ logAuditInTransaction: vi.fn() }))
vi.mock("@/lib/access-control", () => ({ caseWriteWhereForUser: () => ({}) }))
vi.mock("@/lib/hospital/patient-link", () => ({ resolvePatientLink: resolvePatientLinkMock }))
vi.mock("@/lib/clinical-transaction", async importOriginal => ({
  ...(await importOriginal<typeof import("@/lib/clinical-transaction")>()),
  withLockedCaseTransaction: vi.fn(async (_id: string, run: (tx: unknown) => unknown) => run({
    case: {
      findFirst: vi.fn(async () => ({
        id: "case-1", institutionId: "inst-1", status: "DRAFT",
        patientLink: { id: "admission-1", institutionId: "inst-1", personLinkId: null },
      })),
    },
    patientLink: { updateMany: updateManyMock },
  })),
}))

function post(body: Record<string, unknown>) {
  return new Request("http://localhost/api/cases/case-1/patient-link/person", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  })
}

describe("adding the person's national number to an open case", () => {
  let POST: (req: never, ctx: { params: Promise<{ id: string }> }) => Promise<Response>
  const ctx = { params: Promise.resolve({ id: "case-1" }) }

  beforeEach(async () => {
    vi.clearAllMocks()
    getAuthUserMock.mockResolvedValue({ id: "user-1", role: "MEMBER", institutionId: "inst-1" })
    resolvePatientLinkMock.mockResolvedValue({ id: "person-1", maskedIdentifier: "71******25" })
    updateManyMock.mockResolvedValue({ count: 1 })
    POST = (await import("@/app/v1/cases/[id]/patient-link/person/route")).POST as never
  })

  it("links an ЕГН as before when no kind is given", async () => {
    const res = await POST(post({ nationalId: "7501020018" }) as never, ctx)
    expect(res.status).toBe(200)
    expect(resolvePatientLinkMock.mock.calls[0]![4]).toBe("EGN")
  })

  it("links an ЛНЧ under its own type when the kind says so", async () => {
    const res = await POST(post({ nationalId: "7111042925", nationalIdType: "LNCH" }) as never, ctx)
    expect(res.status).toBe(200)
    expect(resolvePatientLinkMock.mock.calls[0]![4]).toBe("LNCH")
  })

  it("refuses a number that is not valid for the kind it was said to be, and links nothing", async () => {
    const lnchAsEgn = await POST(post({ nationalId: "7111042925" }) as never, ctx)
    expect(lnchAsEgn.status).toBe(400)
    await expect(lnchAsEgn.json()).resolves.toMatchObject({ code: "INVALID_EGN" })
    const egnAsLnch = await POST(post({ nationalId: "7501020018", nationalIdType: "LNCH" }) as never, ctx)
    expect(egnAsLnch.status).toBe(400)
    await expect(egnAsLnch.json()).resolves.toMatchObject({ code: "INVALID_LNCH" })
    expect(resolvePatientLinkMock).not.toHaveBeenCalled()
  })

  it("refuses a kind that is neither", async () => {
    const res = await POST(post({ nationalId: "7111042925", nationalIdType: "PASSPORT" }) as never, ctx)
    expect(res.status).toBe(400)
    expect(resolvePatientLinkMock).not.toHaveBeenCalled()
  })
})
