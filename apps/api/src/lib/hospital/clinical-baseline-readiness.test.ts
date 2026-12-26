import { describe, expect, it, vi } from "vitest"
import {
  clinicalRuleKey,
  validateClinicalRulePayload,
} from "@lospor/core/clinical-rules"
import {
  createLosporAdultV2Draft,
  createLosporAdultV3Draft,
  createLosporAdultV4Draft,
  createLosporAdultV5Draft,
  createLosporPediatricV2Draft,
  createLosporPediatricV3Draft,
  createLosporPediatricV4Draft,
  createLosporPediatricV5Draft,
  createLosporPediatricV6Draft,
} from "@lospor/core/platform-clinical-drafts"
import type { ClinicalBaselineSelection } from "./clinical-baseline-readiness"

vi.mock("server-only", () => ({}))

function canonicalSelection(
  mode: "ADULT" | "PEDIATRIC",
  version: 2 | 3 | 4 | 5 | 6 = 2,
): ClinicalBaselineSelection {
  const draft = version === 6
    ? createLosporPediatricV6Draft()
    : version === 5
    ? (mode === "ADULT" ? createLosporAdultV5Draft() : createLosporPediatricV5Draft())
    : version === 4
      ? (mode === "ADULT" ? createLosporAdultV4Draft() : createLosporPediatricV4Draft())
      : version === 3
        ? (mode === "ADULT" ? createLosporAdultV3Draft() : createLosporPediatricV3Draft())
        : (mode === "ADULT" ? createLosporAdultV2Draft() : createLosporPediatricV2Draft())
  return {
    preset: {
      id: draft.id,
      key: draft.key,
      clinicalMode: draft.clinicalMode,
      scope: "PLATFORM",
      ownerInstitutionId: null,
      ownerUserId: null,
      version: draft.version,
      status: "PUBLISHED",
      publishedAt: new Date("2026-08-23T08:00:00.000Z"),
      rules: draft.rules.map(rule => ({
        ruleKey: clinicalRuleKey(rule.payload),
        payload: JSON.parse(JSON.stringify(rule.payload)) as never,
        sourceRefs: [...rule.sourceRefs],
      })),
    },
  }
}

function clone(selection: ClinicalBaselineSelection): ClinicalBaselineSelection {
  return structuredClone(selection)
}

describe("Hospital selected clinical baseline readiness", () => {
  it("pins exact source-controlled current identities, digests, and profile counts", async () => {
    const { expectedHospitalClinicalBaseline } = await import("./clinical-baseline-readiness")
    for (const mode of ["ADULT", "PEDIATRIC"] as const) {
      const expected = expectedHospitalClinicalBaseline(mode)
      expect(expected.version).toBe(mode === "ADULT" ? 5 : 6)
      expect(expected.digestSha256).toMatch(/^[a-f0-9]{64}$/)
      expect(expected.ruleCount).toBeGreaterThan(0)
      expect(expected.profileCounts.total).toBe(expected.ruleCount)
      expect(expected.profileCounts.drug).toBeGreaterThan(0)
      expect(expected.profileCounts.infusion).toBeGreaterThan(0)
      expect(expected.profileCounts.fluid).toBeGreaterThan(0)
    }
  })

  it("reports a missing platform selection as not ready", async () => {
    const { assessHospitalClinicalBaselineSelection } = await import("./clinical-baseline-readiness")
    expect(assessHospitalClinicalBaselineSelection("ADULT", null)).toMatchObject({
      mode: "ADULT",
      baselineReady: false,
      reasonCode: "SELECTION_MISSING",
      selected: null,
    })
  })

  // v3 is what the 1.6.0 update installs and selects; v2 stays selected where
  // v3 could not be. Both are release-owned and both are ready, exactly.
  it.each([["ADULT", 3], ["PEDIATRIC", 3], ["ADULT", 2], ["PEDIATRIC", 2]] as const)(
    "accepts only the exact published %s v%i source snapshot",
    async (mode, version) => {
      const { assessHospitalClinicalBaselineSelection } = await import("./clinical-baseline-readiness")
      const result = assessHospitalClinicalBaselineSelection(mode, canonicalSelection(mode, version))
      expect(result).toMatchObject({
        mode,
        baselineReady: true,
        reasonCode: "READY",
        selected: {
          presetId: result.expected.presetId,
          key: result.expected.key,
          version,
          status: "PUBLISHED",
          digestSha256: result.expected.digestSha256,
          ruleCount: result.expected.ruleCount,
          profileCounts: result.expected.profileCounts,
        },
      })
    },
  )

  it("fails closed on wrong identity, version, scope, ownership, or publication state", async () => {
    const { assessHospitalClinicalBaselineSelection } = await import("./clinical-baseline-readiness")
    const changes: Array<{
      mutate: (selection: ClinicalBaselineSelection) => void
      reasonCode: string
    }> = [
      { mutate: value => { value.preset.id = "lookalike-adult-v2" }, reasonCode: "IDENTITY_MISMATCH" },
      { mutate: value => { value.preset.key = "LOOKALIKE" }, reasonCode: "IDENTITY_MISMATCH" },
      { mutate: value => { value.preset.scope = "INSTITUTION" }, reasonCode: "IDENTITY_MISMATCH" },
      { mutate: value => { value.preset.ownerUserId = "owner-1" }, reasonCode: "IDENTITY_MISMATCH" },
      { mutate: value => { value.preset.version = 1 }, reasonCode: "VERSION_MISMATCH" },
      { mutate: value => { value.preset.status = "DRAFT" }, reasonCode: "NOT_PUBLISHED" },
      { mutate: value => { value.preset.publishedAt = null }, reasonCode: "NOT_PUBLISHED" },
    ]
    for (const change of changes) {
      const selection = clone(canonicalSelection("ADULT"))
      change.mutate(selection)
      expect(assessHospitalClinicalBaselineSelection("ADULT", selection)).toMatchObject({
        baselineReady: false,
        reasonCode: change.reasonCode,
      })
    }
  })

  it("distinguishes rule-count, invalid-rule, profile-count, and digest drift", async () => {
    const { assessHospitalClinicalBaselineSelection } = await import("./clinical-baseline-readiness")

    const missingRule = clone(canonicalSelection("ADULT"))
    missingRule.preset.rules.pop()
    expect(assessHospitalClinicalBaselineSelection("ADULT", missingRule).reasonCode)
      .toBe("RULE_COUNT_MISMATCH")

    const wrongKey = clone(canonicalSelection("ADULT"))
    wrongKey.preset.rules[0]!.ruleKey = "ADULT_DRUG_PROFILE:WRONG"
    expect(assessHospitalClinicalBaselineSelection("ADULT", wrongKey).reasonCode)
      .toBe("RULES_INVALID")

    const malformedSources = clone(canonicalSelection("ADULT"))
    malformedSources.preset.rules[0]!.sourceRefs = [42] as never
    expect(assessHospitalClinicalBaselineSelection("ADULT", malformedSources).reasonCode)
      .toBe("RULES_INVALID")

    const changedKind = clone(canonicalSelection("ADULT"))
    const existingInfusion = changedKind.preset.rules.find(rule =>
      (rule.payload as { kind?: string }).kind === "ADULT_INFUSION_PROFILE",
    )!
    const candidate = {
      ...(existingInfusion.payload as Record<string, unknown>),
      itemKey: "READINESS_PROFILE_COUNT_TEST",
      labelEn: "Readiness profile count test",
    }
    const parsed = validateClinicalRulePayload(candidate)
    if (!parsed.valid) throw new Error(JSON.stringify(parsed.issues))
    changedKind.preset.rules[0] = {
      ruleKey: clinicalRuleKey(parsed.value),
      payload: candidate as never,
      sourceRefs: [],
    }
    expect(assessHospitalClinicalBaselineSelection("ADULT", changedKind).reasonCode)
      .toBe("PROFILE_COUNT_MISMATCH")

    const changedSource = clone(canonicalSelection("PEDIATRIC"))
    changedSource.preset.rules[0]!.sourceRefs = [
      ...(changedSource.preset.rules[0]!.sourceRefs as string[]),
      "readiness-digest-test",
    ]
    expect(assessHospitalClinicalBaselineSelection("PEDIATRIC", changedSource).reasonCode)
      .toBe("DIGEST_MISMATCH")
  })

  it("is independent of database row order and exposes no rule, source, name, or actor data", async () => {
    const { assessHospitalClinicalBaselineSelection } = await import("./clinical-baseline-readiness")
    const selection = canonicalSelection("PEDIATRIC")
    selection.preset.rules.reverse()
    const result = assessHospitalClinicalBaselineSelection("PEDIATRIC", selection)
    expect(result.baselineReady).toBe(true)
    const serialized = JSON.stringify(result)
    expect(serialized).not.toContain("payload")
    expect(serialized).not.toContain("sourceRefs")
    expect(serialized).not.toContain("publishedAt")
    expect(serialized).not.toContain("selectedBy")
    expect(serialized).not.toContain("LOSPOR pediatric drugs profile")
  })

  it("queries only the requested platform mode and assesses the returned row", async () => {
    const { assessSelectedHospitalClinicalBaseline } = await import("./clinical-baseline-readiness")
    const findUnique = vi.fn(async () => canonicalSelection("ADULT"))
    const db = { platformClinicalPresetSelection: { findUnique }, clinicalPreset: { findUnique: async () => null } }
    await expect(assessSelectedHospitalClinicalBaseline("ADULT", db as never))
      .resolves.toMatchObject({ baselineReady: true, reasonCode: "READY" })
    expect(findUnique).toHaveBeenCalledWith(expect.objectContaining({
      where: { clinicalMode: "ADULT" },
    }))
  })

  it("names the newest set when a sound older one is in use, and says whether it is installed", async () => {
    const { assessSelectedHospitalClinicalBaseline } = await import("./clinical-baseline-readiness")
    const assess = (version: 5 | 6, stored: { status: string } | null) => assessSelectedHospitalClinicalBaseline("PEDIATRIC", {
      platformClinicalPresetSelection: { findUnique: async () => canonicalSelection("PEDIATRIC", version) },
      clinicalPreset: { findUnique: async () => stored },
    } as never)
    expect(await assess(5, { status: "PUBLISHED" })).toMatchObject({ baselineReady: true, newer: { presetId: "lospor-pediatrics-v6", version: 6, installed: true } })
    expect(await assess(5, null)).toMatchObject({ baselineReady: true, newer: { installed: false } })
    expect(await assess(6, { status: "PUBLISHED" })).not.toHaveProperty("newer")
  })
})

describe("the baselines an update installs are the ones readiness accepts (1.6.0)", () => {
  it("names the presets the bundled provisioners install and select (adult v5, paediatric v6)", async () => {
    const { expectedHospitalClinicalBaseline } = await import("./clinical-baseline-readiness")
    const { BUNDLED_BASELINE_V5_PRESET_IDS } = await import("@/lib/clinical-rules/bundled-baseline-v5")
    const { BUNDLED_BASELINE_V6_PRESET_IDS } = await import("@/lib/clinical-rules/bundled-baseline-v6")
    const accepted = new Set((["ADULT", "PEDIATRIC"] as const).map(mode => expectedHospitalClinicalBaseline(mode).presetId))
    expect(accepted).toEqual(new Set(["lospor-adults-v5", ...BUNDLED_BASELINE_V6_PRESET_IDS]))
    expect(BUNDLED_BASELINE_V5_PRESET_IDS.has("lospor-adults-v5")).toBe(true)
  })

  it("is READY for every release-owned baseline a selection may be: v2 to v5 in both modes, and paediatric v6", async () => {
    // 1.8.0 selected v4 while readiness knew only v3 and v2: every guidance switch went off (IDENTITY_MISMATCH).
    const { assessHospitalClinicalBaselineSelection } = await import("./clinical-baseline-readiness")
    for (const mode of ["ADULT", "PEDIATRIC"] as const) {
      for (const version of mode === "ADULT" ? [2, 3, 4, 5] as const : [2, 3, 4, 5, 6] as const) {
        expect(assessHospitalClinicalBaselineSelection(mode, canonicalSelection(mode, version)), `${mode} v${version}`).toMatchObject({ baselineReady: true, reasonCode: "READY" })
      }
    }
  })
})
