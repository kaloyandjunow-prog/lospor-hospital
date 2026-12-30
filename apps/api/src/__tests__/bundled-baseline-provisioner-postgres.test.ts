import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"
import { config as loadDotenv } from "dotenv"

vi.mock("server-only", () => ({}))

const runPostgres = process.env.LOSPOR_POSTGRES_INTEGRATION === "true"
  && process.env.LOSPOR_BUNDLED_BASELINE_POSTGRES === "true"
if (runPostgres && !process.env.DATABASE_URL) loadDotenv({ quiet: true })

const principalId = "lospor-release:1.2.0"
const presetIds = ["lospor-adults-v2", "lospor-pediatrics-v2"]
const v3PrincipalId = "lospor-release:9.15.0"
const v3PresetIds = ["lospor-adults-v3", "lospor-pediatrics-v3"]
const v4PrincipalId = "lospor-release:10.2.0"
const v4PresetIds = ["lospor-adults-v4", "lospor-pediatrics-v4"]
const v5PrincipalId = "lospor-release:10.7.0"
const v5PresetIds = ["lospor-adults-v5", "lospor-pediatrics-v5"]
const v6PrincipalId = "lospor-release:10.18.0"
const v6PresetIds = ["lospor-pediatrics-v6"]
const adultV6PrincipalId = "lospor-release:10.22.0"
const adultV6PresetIds = ["lospor-adults-v6"]
const allPrincipalIds = [principalId, v3PrincipalId, v4PrincipalId, v5PrincipalId, v6PrincipalId, adultV6PrincipalId]

describe.skipIf(!runPostgres)("bundled baseline PostgreSQL transaction", () => {
  let prisma: typeof import("@/lib/prisma").prisma
  let provisionInTransaction:
    typeof import("@/lib/clinical-rules/bundled-baseline-provisioner")
      .provisionBundledClinicalBaselinesInSerializableTransaction
  let Prisma: typeof import("@/generated/prisma/client").Prisma

  async function expectPristine(): Promise<void> {
    const [principals, presets, audits] = await Promise.all([
      prisma.technicalPrincipal.count({ where: { id: { in: allPrincipalIds } } }),
      prisma.clinicalPreset.count({ where: { id: { in: [...presetIds, ...v3PresetIds, ...v4PresetIds, ...v5PresetIds, ...v6PresetIds, ...adultV6PresetIds] } } }),
      prisma.auditLog.count({ where: { userId: { in: allPrincipalIds } } }),
    ])
    expect({ principals, presets, audits }).toEqual({ principals: 0, presets: 0, audits: 0 })
  }

  beforeAll(async () => {
    ;({ prisma } = await import("@/lib/prisma"))
    ;({ Prisma } = await import("@/generated/prisma/client"))
    ;({
      provisionBundledClinicalBaselinesInSerializableTransaction: provisionInTransaction,
    } = await import("@/lib/clinical-rules/bundled-baseline-provisioner"))
    await expectPristine()
  })

  afterAll(async () => {
    if (!prisma) return
    await expectPristine()
    await prisma.$disconnect()
  })

  it("passes the real DRAFT/evidence/PUBLISHED triggers, exact retry, and outer rollback", async () => {
    await expect(prisma.$transaction(async tx => {
      const installed = await provisionInTransaction(tx, {
        installedAt: new Date("2026-08-23T12:00:00.000Z"),
      })
      const retry = await provisionInTransaction(tx, {
        installedAt: new Date("2030-01-01T00:00:00.000Z"),
      })
      expect(installed.outcome).toBe("installed")
      expect(retry.outcome).toBe("verified")
      expect([installed.v3.outcome, retry.v3.outcome]).toEqual(["installed", "verified"])
      expect([installed.v4.outcome, retry.v4.outcome]).toEqual(["installed", "verified"])
      expect([installed.v5.outcome, retry.v5.outcome]).toEqual(["installed", "verified"])
      expect([installed.v6.outcome, retry.v6.outcome]).toEqual(["installed", "verified"])
      expect([installed.adultV6.outcome, retry.adultV6.outcome]).toEqual(["installed", "verified"])
      // v3 beside v2, published through the same triggers, and selected.
      await expect(tx.clinicalPreset.count({
        where: { id: { in: v3PresetIds }, status: "PUBLISHED", publishedByTechnicalPrincipalId: v3PrincipalId },
      })).resolves.toBe(2)
      await expect(tx.clinicalPresetRule.count({
        where: { presetId: { in: v3PresetIds } },
      })).resolves.toBe(634)
      await expect(tx.platformClinicalPresetSelection.findMany({
        orderBy: { clinicalMode: "asc" },
        select: { presetId: true, selectedByTechnicalPrincipalId: true },
      })).resolves.toEqual([
        // 10.7.0 moved both on to v5, 10.18.0 the paediatric one to v6 and 10.22.0 the adult one.
        { presetId: "lospor-adults-v6", selectedByTechnicalPrincipalId: adultV6PrincipalId },
        { presetId: "lospor-pediatrics-v6", selectedByTechnicalPrincipalId: v6PrincipalId },
      ])
      await expect(tx.clinicalPreset.count({
        where: { id: { in: v6PresetIds }, status: "PUBLISHED", publishedByTechnicalPrincipalId: v6PrincipalId },
      })).resolves.toBe(1)
      await expect(tx.clinicalPresetRule.count({
        where: { presetId: { in: v6PresetIds } },
      })).resolves.toBe(370)
      await expect(tx.clinicalPresetRule.count({
        where: { presetId: { in: adultV6PresetIds } },
      })).resolves.toBe(271)
      // v4 beside v3, through the same triggers.
      await expect(tx.clinicalPreset.count({
        where: { id: { in: v4PresetIds }, status: "PUBLISHED", publishedByTechnicalPrincipalId: v4PrincipalId },
      })).resolves.toBe(2)
      await expect(tx.clinicalPresetRule.count({
        where: { presetId: { in: v4PresetIds } },
      })).resolves.toBe(634)
      await expect(tx.clinicalPreset.count({
        where: { id: { in: presetIds }, status: "PUBLISHED" },
      })).resolves.toBe(2)
      await expect(tx.clinicalRulesetPublicationEvidence.count({
        where: { presetId: { in: presetIds } },
      })).resolves.toBe(2)
      await expect(tx.clinicalPresetRule.count({
        where: { presetId: { in: presetIds } },
      })).resolves.toBe(586)
      throw new Error("ROLL_BACK_BUNDLED_BASELINE_TEST")
    }, {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      timeout: 120_000,
    })).rejects.toThrow("ROLL_BACK_BUNDLED_BASELINE_TEST")

    await expectPristine()
  })

  it("chooses the appliance's set from Status, and the next update switches to the newest one again", async () => {
    const { setClinicalSetsInTransaction } = await import("@/lib/hospital/control-plane")
    await expect(prisma.$transaction(async tx => {
      await provisionInTransaction(tx, { installedAt: new Date("2026-12-28T12:00:00.000Z") })
      await tx.institution.create({ data: { id: "set-test-inst", name: "Set test", city: "Test" } })
      await tx.user.create({ data: {
        id: "set-test-admin", email: "set-test@example.test", username: "set-test-admin", usernameCanonical: "set-test-admin",
        name: "Operator", passwordHash: "hash", role: "ADMIN", accountKind: "CLINICAL", institutionId: "set-test-inst", activatedAt: new Date(),
      } })
      await tx.hospitalInstallation.upsert({
        where: { id: "local" },
        create: { id: "local", applianceOperatorUserId: "set-test-admin" },
        update: { applianceOperatorUserId: "set-test-admin" },
      })
      const reason = "Back to the previous set"
      await expect(setClinicalSetsInTransaction(tx, { adultPresetId: "lospor-adults-v5", pediatricPresetId: "lospor-pediatrics-v5", reason }))
        .resolves.toEqual({ changed: [{ clinicalMode: "PEDIATRIC", presetId: "lospor-pediatrics-v5" }] })
      await expect(tx.platformClinicalPresetSelection.findUnique({ where: { clinicalMode: "PEDIATRIC" } }))
        .resolves.toMatchObject({ presetId: "lospor-pediatrics-v5", selectedById: "set-test-admin", selectedByTechnicalPrincipalId: null })
      await expect(tx.administrativeReason.count({ where: { actorId: "set-test-admin", entityId: "lospor-pediatrics-v5", reason } })).resolves.toBe(1)
      await expect(tx.auditLog.count({ where: { userId: "set-test-admin", action: "CLINICAL_RULESET_SELECT" } })).resolves.toBe(1)
      await expect(setClinicalSetsInTransaction(tx, { pediatricPresetId: "lospor-pediatrics-v5", reason })).rejects.toThrow("CLINICAL_SET_ALREADY_SELECTED")
      await expect(setClinicalSetsInTransaction(tx, { adultPresetId: "lospor-pediatrics-v6", reason })).rejects.toThrow("CLINICAL_SET_NOT_FOUND")
      const update = await provisionInTransaction(tx, { installedAt: new Date("2027-01-10T12:00:00.000Z") })
      expect(update.switched).toEqual([{ clinicalMode: "PEDIATRIC", presetId: "lospor-pediatrics-v6", previousPresetId: "lospor-pediatrics-v5" }])
      throw new Error("ROLL_BACK_SET_CHOICE_TEST")
    }, {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      timeout: 120_000,
    })).rejects.toThrow("ROLL_BACK_SET_CHOICE_TEST")

    await expectPristine()
  })

  it("rejects mutation of published technical authorship and rolls the install back", async () => {
    await expect(prisma.$transaction(async tx => {
      await provisionInTransaction(tx)
      await tx.clinicalPreset.update({
        where: { id: "lospor-adults-v2" },
        data: { publishedByTechnicalPrincipalId: null },
      })
    }, {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      timeout: 120_000,
    })).rejects.toThrow(/published clinical ruleset metadata is immutable/i)

    await expectPristine()
  })

  it("rejects mutation of the release identity and rolls the install back", async () => {
    await expect(prisma.$transaction(async tx => {
      await provisionInTransaction(tx)
      await tx.technicalPrincipal.update({
        where: { id: principalId },
        data: { displayName: "Changed" },
      })
    }, {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      timeout: 120_000,
    })).rejects.toThrow(/technical principals are immutable/i)

    await expectPristine()
  })
})
