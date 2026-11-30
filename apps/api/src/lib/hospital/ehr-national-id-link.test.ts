import { randomBytes } from "node:crypto"
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("server-only", () => ({}))
vi.mock("@/lib/prisma", () => ({ prisma: {} }))
const resolvePatientLinkMock = vi.hoisted(() => vi.fn())
const auditMock = vi.hoisted(() => vi.fn())
vi.mock("@/lib/hospital/patient-link", () => ({ resolvePatientLink: resolvePatientLinkMock }))
vi.mock("@/lib/audit", () => ({ logAuditInTransaction: auditMock }))

import { sealImportNationalId } from "./ehr-national-id"
import { linkImportedNationalId } from "./ehr-national-id-link"

beforeAll(() => {
  process.env.HOSPITAL_PATIENT_HMAC_KEY = randomBytes(32).toString("base64")
  process.env.HOSPITAL_PATIENT_ENCRYPTION_KEY = randomBytes(32).toString("base64")
})

const EGN = "7503169269"
const input = { importId: "imp-1", institutionId: "inst-1", caseId: "case-1", userId: "u1" }

const IMPORT = { identifierHash: "hash-42", identifierType: "IZ", hashVersion: 2, identityUnverified: false }
const ADMISSION = { institutionId: "inst-1", identifierHash: "hash-42", identifierType: "IZ", hashVersion: 2 }

function tx(over: {
  staged?: unknown
  patientLink?: { id: string; personLinkId: string | null; institutionId?: string; identifierHash?: string; identifierType?: string; hashVersion?: number } | null
  updated?: number
  status?: string
  imported?: Partial<typeof IMPORT>
} = {}) {
  const staged = "staged" in over ? over.staged : { proposedValue: sealImportNationalId("inst-1", EGN), import: { ...IMPORT, ...over.imported } }
  const patientLink = "patientLink" in over ? (over.patientLink ? { ...ADMISSION, ...over.patientLink } : null) : { id: "adm-1", personLinkId: null, ...ADMISSION }
  const updateMany = vi.fn(async () => ({ count: over.updated ?? 1 }))
  return {
    updateMany,
    client: {
      ehrImportField: { findFirst: vi.fn(async () => staged) },
      case: { findFirst: vi.fn(async () => ({ status: over.status ?? "IN_PROGRESS", patientLink })) },
      patientLink: { updateMany },
    } as never,
  }
}

beforeEach(() => {
  resolvePatientLinkMock.mockReset()
  auditMock.mockReset()
  resolvePatientLinkMock.mockResolvedValue({ id: "person-1", maskedIdentifier: "75******69" })
})

describe("linking the ЕГН the hospital system holds (Hospital 1.15)", () => {
  it("fills the admission's person once, opens the number only for the link, and answers with the masked form", async () => {
    const { client, updateMany } = tx()
    const result = await linkImportedNationalId(client, input)
    expect(result).toEqual({ linked: true, masked: "75******69" })
    expect(resolvePatientLinkMock.mock.calls[0]![2]).toBe(EGN)
    expect(resolvePatientLinkMock.mock.calls[0]![4]).toBe("EGN")
    expect(updateMany).toHaveBeenCalledWith({ where: { id: "adm-1", personLinkId: null }, data: { personLinkId: "person-1" } })
    expect(JSON.stringify(result)).not.toContain(EGN)
    expect(JSON.stringify(auditMock.mock.calls)).not.toContain(EGN)
    expect(JSON.stringify(auditMock.mock.calls)).not.toContain("75******69")
  })

  it("never repoints an admission that already has another person, and says so", async () => {
    const { client, updateMany } = tx({ patientLink: { id: "adm-1", personLinkId: "someone-else" } })
    expect(await linkImportedNationalId(client, input)).toEqual({ linked: false, reason: "already-linked" })
    expect(updateMany).not.toHaveBeenCalled()
  })

  it("is quiet when the admission already has this very person", async () => {
    const { client, updateMany } = tx({ patientLink: { id: "adm-1", personLinkId: "person-1" } })
    expect(await linkImportedNationalId(client, input)).toEqual({ linked: true, masked: "75******69" })
    expect(updateMany).not.toHaveBeenCalled()
  })

  it("links nothing when nothing is staged, when it cannot be opened, or when the case has no admission", async () => {
    expect(await linkImportedNationalId(tx({ staged: null }).client, input)).toEqual({ linked: false, reason: "not-staged" })
    expect(await linkImportedNationalId(tx({ staged: { proposedValue: { masked: "75******69" } } }).client, input)).toEqual({ linked: false, reason: "not-staged" })
    expect(await linkImportedNationalId(tx({ patientLink: null }).client, input)).toEqual({ linked: false, reason: "no-admission" })
    expect(resolvePatientLinkMock).not.toHaveBeenCalled()
  })

  it("links nothing where the site's policy refuses national identifiers", async () => {
    resolvePatientLinkMock.mockRejectedValue(new Error("EGN_DISABLED_BY_POLICY"))
    expect(await linkImportedNationalId(tx().client, input)).toEqual({ linked: false, reason: "refused" })
  })

  it("loses to a concurrent link instead of overwriting it", async () => {
    expect(await linkImportedNationalId(tx({ updated: 0 }).client, input)).toEqual({ linked: false, reason: "already-linked" })
  })

  it("links only this case's own patient: the same record number, matched by more than the number alone (review 10.9.0)", async () => {
    expect(await linkImportedNationalId(tx({ imported: { identifierHash: "hash-43" } }).client, input)).toEqual({ linked: false, reason: "other-patient" })
    expect(await linkImportedNationalId(tx({ imported: { identifierType: "LNCH" } }).client, input)).toEqual({ linked: false, reason: "other-patient" })
    expect(await linkImportedNationalId(tx({ imported: { hashVersion: 1 } }).client, input)).toEqual({ linked: false, reason: "other-patient" })
    expect(await linkImportedNationalId(tx({ imported: { identityUnverified: true } }).client, input)).toEqual({ linked: false, reason: "unverified" })
    expect(resolvePatientLinkMock).not.toHaveBeenCalled()
  })

  it("never changes a finalised case, as Add ЕГН refuses it", async () => {
    const { client, updateMany } = tx({ status: "COMPLETE" })
    expect(await linkImportedNationalId(client, input)).toEqual({ linked: false, reason: "finalized" })
    expect(updateMany).not.toHaveBeenCalled()
  })
})
