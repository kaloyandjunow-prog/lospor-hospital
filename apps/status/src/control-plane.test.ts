import { describe, expect, it, vi } from "vitest"
import { CONSENT_FORM_MAX_BYTES, CONSENT_TEXT_MAX_LENGTH, ControlPlaneClient } from "./control-plane.js"

const HASH = "a".repeat(64)
const ADULT_BASELINE_HASH = "f".repeat(64)
const PEDIATRIC_BASELINE_HASH = "9".repeat(64)
const VIEW = {
  schemaVersion: 4,
  pediatricMode: {
    enabled: true,
    productionReady: false,
    releaseReviewed: true,
    rulesetVersion: "pediatric-v2",
    bundledRulesetVersion: "pediatric-v2",
    minimumClientVersion: "8.0.0",
    reviewedDoseProfilesRequired: true,
  },
  preoperative: {
    scope: "APPLIANCE_WIDE",
    catalogVersion: "1.4.7",
    source: "BUNDLED_IMMUTABLE_CATALOG",
    profileAdministrationPath: "/v1/preop/profile",
    administration: {
      catalog: [{
        stableKey: "BASE_ALLERGIES",
        catalogVersion: "1.4.7",
        section: "SAFETY",
        applicability: [],
        answerType: "CHOICE",
        labelEn: "Drug or other allergy",
        labelBg: "Алергия",
        requiredDefault: false,
        allowUnknown: false,
        allowNotApplicable: false,
        conditionalRuleKey: null,
        omopDomain: "observation",
        omopConceptId: null,
        omopVocabulary: null,
        omopSourceCode: "LOSPOR:PREOP_BASE_ALLERGIES",
        options: [{ key: "YES", labelEn: "Yes", labelBg: "Да", omopConceptId: 4188539, omopVocabulary: "SNOMED", omopSourceCode: null }],
      }],
      activeProfile: null,
    },
  },
  research: {
    policy: { defaultExpiryDays: 90, maximumExpiryDays: 365 },
    accounts: [{
      id: "user-1",
      email: "doctor@example.test",
      name: "Doctor Test",
      institutionId: "inst-1",
      accountKind: "CLINICAL",
      role: "MEMBER",
    }],
    institutions: [{ id: "inst-1", name: "Hospital Test" }],
    grants: [],
    omopRequests: [],
  },
  central: {
    disabledByDefault: true,
    pushOnly: true,
    credentialsPresent: true,
    endpoint: "https://central.example.test",
    siteId: "site-1",
    siteCode: "SITE_1",
    institutionId: "inst-1",
    transportLocked: true,
    transportConfigurationHash: HASH,
    transportConfiguredAt: "2026-08-22T10:00:00.000Z",
    clientCertificate: {
      fingerprintSha256: "b".repeat(64),
      validFrom: "2026-08-01T00:00:00.000Z",
      validTo: "2027-08-01T00:00:00.000Z",
    },
    caCertificate: {
      fingerprintSha256: "c".repeat(64),
      validFrom: "2026-01-01T00:00:00.000Z",
      validTo: "2036-01-01T00:00:00.000Z",
    },
    signingKeyId: "hospital-key-1",
    centralEncryptionKeyId: "central-encryption-key-1",
    receiptSigningKeyId: "central-key-1",
    compatibility: {
      localManifestVersion: "1",
      supportedManifestVersions: ["1"],
      compatible: true,
      maximumUploadBytes: 1024,
      multipartChunkBytes: 256,
    },
    enrolled: true,
    enrolledAt: "2026-08-22T10:00:00.000Z",
    lastCapabilitiesAt: "2026-08-22T10:01:00.000Z",
    lastDeliveryAt: null,
    nextSequence: 2,
    lastAcceptedBatchId: null,
    policy: null,
    casesAwaitingExport: 0,
    queuesByStatus: { RETRY: 1 },
    batches: [{
      id: "batch-1",
      sequence: 1,
      status: "RETRY",
      cutoffFrom: null,
      cutoffTo: "2026-08-22T11:00:00.000Z",
      manifestHash: "d".repeat(64),
      ciphertextSha256: "e".repeat(64),
      receiptHash: null,
      attemptCount: 1,
      nextAttemptAt: "2026-08-22T12:00:00.000Z",
      errorCode: "CENTRAL_UNAVAILABLE",
      createdAt: "2026-08-22T11:01:00.000Z",
      generatedAt: "2026-08-22T11:02:00.000Z",
      acceptedAt: null,
      caseCount: 3,
    }],
  },
  guidance: {
    adultEnabled: true,
    pediatricEnabled: false,
    updatedAt: "2026-08-22T09:00:00.000Z",
    baselines: {
      adult: {
        mode: "ADULT",
        baselineReady: true,
        reasonCode: "READY",
        expected: {
          presetId: "lospor-adults-v2",
          key: "LOSPOR_ADULTS",
          version: 2,
          digestSha256: ADULT_BASELINE_HASH,
          ruleCount: 3,
          profileCounts: { drug: 1, infusion: 1, fluid: 1, total: 3 },
        },
        selected: {
          presetId: "lospor-adults-v2",
          key: "LOSPOR_ADULTS",
          version: 2,
          status: "PUBLISHED",
          digestSha256: ADULT_BASELINE_HASH,
          ruleCount: 3,
          profileCounts: { drug: 1, infusion: 1, fluid: 1, total: 3 },
        },
      },
      pediatric: {
        mode: "PEDIATRIC",
        baselineReady: false,
        reasonCode: "SELECTION_MISSING",
        expected: {
          presetId: "lospor-pediatrics-v2",
          key: "LOSPOR_PEDIATRICS",
          version: 2,
          digestSha256: PEDIATRIC_BASELINE_HASH,
          ruleCount: 4,
          profileCounts: { drug: 2, infusion: 1, fluid: 1, total: 4 },
        },
        selected: null,
      },
    },
  },
  externalAi: {
    externalAiEnabled: true,
    provider: "MISTRAL",
    credentialStored: true,
    providerConfigured: true,
    capability: "ENABLED",
    credentialConfiguredAt: "2026-08-22T08:00:00.000Z",
    credentialChangedAt: "2026-08-22T08:00:00.000Z",
    policyChangedAt: null,
    updatedAt: "2026-08-22T08:00:00.000Z",
  },
  patientIdentifier: {
    egnPermitted: true,
    changeReasonRecorded: false,
    changedAt: null,
    updatedAt: null,
  },
  ehrTransport: {
    transport: "FOLDER",
    policyEnabled: true,
    credentialStored: false,
    providerConfigured: true,
    capability: "ENABLED",
    endpoint: null,
    authMode: "STATIC_BEARER",
    tokenUrl: null,
    clientId: null,
    scope: null,
    recordNumberSystem: null,
    recordNumberSystemChangedAt: null,
    nationalIdentifierSystem: null,
    nationalIdentifierSystemChangedAt: null,
    endpointChangedAt: null,
    credentialConfiguredAt: null,
    credentialChangedAt: null,
    transportChangedAt: null,
    updatedAt: null,
  },
  // Every site's first day: nothing has arrived, so there is nothing to map and
  // nothing mapped. The view has to be valid in that state, not only once a
  // hospital has been sending for a week.
  ehrLabCodes: { unmapped: [], mapped: [], tests: [] },
  ehrVitalCodes: {
    unmapped: [],
    mapped: [],
    fields: ["bpSystolic", "bpDiastolic", "heartRate", "spO2", "temperature", "respiratoryRate"],
  },
  ehrCodeSystems: { waiting: [], answered: [] },
} as const

function json(value: unknown, status = 200) {
  return new Response(JSON.stringify(value), {
    status,
    headers: { "content-type": "application/json" },
  })
}

describe("Status control-plane client", () => {
  it("accepts the complete privacy-safe bilingual Status view", async () => {
    const fetcher = vi.fn(async () => json(VIEW)) as unknown as typeof fetch
    const client = new ControlPlaneClient(
      "http://api:3002/v1/internal/hospital/control-plane/",
      "s".repeat(32),
      1_000,
      fetcher,
    )

    await expect(client.get()).resolves.toMatchObject({
      pediatricMode: { enabled: true, productionReady: false, releaseReviewed: true },
      central: {
        endpoint: "https://central.example.test",
        clientCertificate: { fingerprintSha256: "b".repeat(64) },
        caCertificate: { fingerprintSha256: "c".repeat(64) },
      },
      guidance: { adultEnabled: true, pediatricEnabled: false },
      externalAi: { provider: "MISTRAL", providerConfigured: true, capability: "ENABLED" },
      patientIdentifier: { egnPermitted: true, changeReasonRecorded: false },
      ehrTransport: { transport: "FOLDER", providerConfigured: true, capability: "ENABLED" },
    })
    expect(fetcher).toHaveBeenCalledWith(
      "http://api:3002/v1/internal/hospital/control-plane",
      expect.objectContaining({
        headers: { authorization: `Bearer ${"s".repeat(32)}` },
      }),
    )
  })

  it("accepts a research grant as the API sends it: whether a purpose was recorded, not its text", async () => {
    // Until 1.5.5 Status required the text, which the API stopped sending in
    // 1.2.0, so a single grant left every Hospital control blank.
    const withGrant = {
      ...VIEW,
      research: {
        ...VIEW.research,
        grants: [{
          id: "grant-1", userId: "user-1", userName: "Doctor Test", userEmail: null,
          institutionId: null, institutionName: null, allInstitutions: true,
          canQuery: true, canInspectCases: false, canExportCsv: false, canExportJson: false, canExportOmop: false, canShare: false,
          purposeRecorded: true,
          expiresAt: null, revokedAt: null, supersededAt: null, supersededById: null, active: true,
          createdAt: "2026-09-01T00:00:00.000Z",
        }],
      },
    }
    const client = new ControlPlaneClient(
      "http://api:3002/v1/internal/hospital/control-plane",
      "s".repeat(32),
      1_000,
      vi.fn(async () => json(withGrant)) as unknown as typeof fetch,
    )
    await expect(client.get()).resolves.toMatchObject({ research: { grants: [{ id: "grant-1", purposeRecorded: true }] } })
  })

  it("accepts username-only Hospital principals without inventing email addresses", async () => {
    const usernameOnly = {
      ...VIEW,
      preoperative: {
    scope: "APPLIANCE_WIDE",
    catalogVersion: "1.4.7",
    source: "BUNDLED_IMMUTABLE_CATALOG",
    profileAdministrationPath: "/v1/preop/profile",
    administration: {
      catalog: [{
        stableKey: "BASE_ALLERGIES",
        catalogVersion: "1.4.7",
        section: "SAFETY",
        applicability: [],
        answerType: "CHOICE",
        labelEn: "Drug or other allergy",
        labelBg: "Алергия",
        requiredDefault: false,
        allowUnknown: false,
        allowNotApplicable: false,
        conditionalRuleKey: null,
        omopDomain: "observation",
        omopConceptId: null,
        omopVocabulary: null,
        omopSourceCode: "LOSPOR:PREOP_BASE_ALLERGIES",
        options: [{ key: "YES", labelEn: "Yes", labelBg: "Да", omopConceptId: 4188539, omopVocabulary: "SNOMED", omopSourceCode: null }],
      }],
      activeProfile: null,
    },
  },
  research: {
        ...VIEW.research,
        accounts: [{ ...VIEW.research.accounts[0], email: null }],
        grants: [{
          id: "grant-1",
          userId: "user-1",
          userName: "Doctor Test",
          userEmail: null,
          institutionId: "inst-1",
          institutionName: "Hospital Test",
          allInstitutions: false,
          canQuery: true,
          canInspectCases: false,
          canExportCsv: false,
          canExportJson: false,
          canExportOmop: false,
          canShare: false,
          purpose: "Approved research purpose",
          expiresAt: "2026-10-01T00:00:00.000Z",
          revokedAt: null,
          supersededAt: null,
          supersededById: null,
          active: true,
          createdAt: "2026-09-01T00:00:00.000Z",
        }],
        omopRequests: [{
          id: "export-1",
          requesterId: "user-1",
          requesterName: "Doctor Test",
          requesterEmail: null,
          name: "OMOP export",
          purpose: "Approved research purpose",
          format: "omop-json",
          grantId: "grant-1",
          definitionHash: HASH,
          snapshotHash: HASH,
          snapshotCaseCount: 1,
          scopeInstitutionIds: ["inst-1"],
          createdAt: "2026-09-02T00:00:00.000Z",
        }],
      },
    }
    const client = new ControlPlaneClient(
      "http://api:3002/v1/internal/hospital/control-plane",
      "s".repeat(32),
      1_000,
      vi.fn(async () => json(usernameOnly)) as unknown as typeof fetch,
    )

    await expect(client.get()).resolves.toMatchObject({
      preoperative: {
    scope: "APPLIANCE_WIDE",
    catalogVersion: "1.4.7",
    source: "BUNDLED_IMMUTABLE_CATALOG",
    profileAdministrationPath: "/v1/preop/profile",
    administration: {
      catalog: [{
        stableKey: "BASE_ALLERGIES",
        catalogVersion: "1.4.7",
        section: "SAFETY",
        applicability: [],
        answerType: "CHOICE",
        labelEn: "Drug or other allergy",
        labelBg: "Алергия",
        requiredDefault: false,
        allowUnknown: false,
        allowNotApplicable: false,
        conditionalRuleKey: null,
        omopDomain: "observation",
        omopConceptId: null,
        omopVocabulary: null,
        omopSourceCode: "LOSPOR:PREOP_BASE_ALLERGIES",
        options: [{ key: "YES", labelEn: "Yes", labelBg: "Да", omopConceptId: 4188539, omopVocabulary: "SNOMED", omopSourceCode: null }],
      }],
      activeProfile: null,
    },
  },
  research: {
        accounts: [{ email: null }],
        grants: [{ userEmail: null }],
        omopRequests: [{ requesterEmail: null }],
      },
    })
  })

  it("fails closed on malformed fingerprints, dates, counts, or compatibility facts", async () => {
    const invalid = {
      ...VIEW,
      central: {
        ...VIEW.central,
        clientCertificate: { ...VIEW.central.clientCertificate, fingerprintSha256: "not-a-hash" },
      },
    }
    const client = new ControlPlaneClient(
      "http://api:3002/v1/internal/hospital/control-plane",
      "s".repeat(32),
      1_000,
      vi.fn(async () => json(invalid)) as unknown as typeof fetch,
    )
    await expect(client.get()).rejects.toMatchObject({
      code: "CONTROL_INVALID_RESPONSE",
    })
  })

  it("fails closed when the pediatric charting capability is missing or malformed", async () => {
    const invalid = {
      ...VIEW,
      pediatricMode: { ...VIEW.pediatricMode, enabled: "true" },
    }
    const client = new ControlPlaneClient(
      "http://api:3002/v1/internal/hospital/control-plane",
      "s".repeat(32),
      1_000,
      vi.fn(async () => json(invalid)) as unknown as typeof fetch,
    )
    await expect(client.get()).rejects.toMatchObject({ code: "CONTROL_INVALID_RESPONSE" })
  })

  it("accepts the note of a newer rule set, and refuses a malformed one", async () => {
    const read = (newer: unknown) => new ControlPlaneClient("http://api:3002/v1/internal/hospital/control-plane/", "s".repeat(32), 1_000, vi.fn(async () => json({
      ...VIEW, guidance: { ...VIEW.guidance, baselines: { ...VIEW.guidance.baselines, adult: { ...VIEW.guidance.baselines.adult, newer } } },
    })) as unknown as typeof fetch).get()
    await expect(read({ presetId: "lospor-adults-v6", version: 6, installed: true })).resolves.toMatchObject({ guidance: { baselines: { adult: { newer: { version: 6 } } } } })
    await expect(read({ presetId: "lospor-adults-v6", version: 6 })).rejects.toMatchObject({ code: "CONTROL_INVALID_RESPONSE" })
  })

  it("fails closed when a baseline is missing or contradicts the legacy readiness flag", async () => {
    const missing = {
      ...VIEW,
      guidance: { ...VIEW.guidance, baselines: { adult: VIEW.guidance.baselines.adult } },
    }
    const missingClient = new ControlPlaneClient(
      "http://api:3002/v1/internal/hospital/control-plane/",
      "s".repeat(32),
      1_000,
      vi.fn(async () => json(missing)) as unknown as typeof fetch,
    )
    await expect(missingClient.get()).rejects.toMatchObject({ code: "CONTROL_INVALID_RESPONSE" })

    const contradiction = {
      ...VIEW,
      pediatricMode: { ...VIEW.pediatricMode, productionReady: true },
    }
    const contradictionClient = new ControlPlaneClient(
      "http://api:3002/v1/internal/hospital/control-plane/",
      "s".repeat(32),
      1_000,
      vi.fn(async () => json(contradiction)) as unknown as typeof fetch,
    )
    await expect(contradictionClient.get()).rejects.toMatchObject({
      code: "CONTROL_INVALID_RESPONSE",
    })
  })

  it("accepts equivalent ready profile counts regardless of JSON property order", async () => {
    const reorderedCounts = {
      total: 3,
      fluid: 1,
      infusion: 1,
      drug: 1,
    }
    const equivalent = {
      ...VIEW,
      guidance: {
        ...VIEW.guidance,
        baselines: {
          ...VIEW.guidance.baselines,
          adult: {
            ...VIEW.guidance.baselines.adult,
            selected: {
              ...VIEW.guidance.baselines.adult.selected,
              profileCounts: reorderedCounts,
            },
          },
        },
      },
    }
    const client = new ControlPlaneClient(
      "http://api:3002/v1/internal/hospital/control-plane/",
      "s".repeat(32),
      1_000,
      vi.fn(async () => json(equivalent)) as unknown as typeof fetch,
    )

    await expect(client.get()).resolves.toMatchObject({
      guidance: {
        baselines: {
          adult: { baselineReady: true, selected: { profileCounts: reorderedCounts } },
        },
      },
    })
  })

  it("keeps an enrollment token in the bounded POST body, never the URL", async () => {
    const fetcher = vi.fn(async () => json({})) as unknown as typeof fetch
    const client = new ControlPlaneClient(
      "http://api:3002/v1/internal/hospital/control-plane",
      "s".repeat(32),
      1_000,
      fetcher,
    )
    const token = "T".repeat(32)
    await client.configureCentral({
      token,
      centralBaseUrl: "https://central.example.test",
      siteCode: "SITE_1",
      siteName: "Hospital Test",
      institutionId: "inst-1",
      reason: "Initial transport configuration",
    })

    const [url, init] = (fetcher as unknown as ReturnType<typeof vi.fn>).mock.calls[0]
    expect(url).toBe("http://api:3002/v1/internal/hospital/control-plane/central/transport")
    expect(String(url)).not.toContain(token)
    expect(JSON.parse(String((init as RequestInit).body))).toMatchObject({ token })
  })

  it("keeps provider credentials in a bounded body and uses DELETE to remove them", async () => {
    const fetcher = vi.fn(async () => json({})) as unknown as typeof fetch
    const client = new ControlPlaneClient(
      "http://api:3002/v1/internal/hospital/control-plane",
      "s".repeat(32),
      1_000,
      fetcher,
    )
    const credential = "mistral-secret-value"
    await client.replaceExternalAiCredential({
      credential,
      reason: "Configure the approved provider",
    })
    await client.removeExternalAiCredential("Remove the provider credential")

    const [replaceUrl, replaceInit] = (fetcher as unknown as ReturnType<typeof vi.fn>).mock.calls[0]
    expect(replaceUrl).toBe("http://api:3002/v1/internal/hospital/control-plane/external-ai/credential")
    expect(String(replaceUrl)).not.toContain(credential)
    expect(JSON.parse(String((replaceInit as RequestInit).body))).toMatchObject({ credential })
    const [, removeInit] = (fetcher as unknown as ReturnType<typeof vi.fn>).mock.calls[1]
    expect((removeInit as RequestInit).method).toBe("DELETE")
    expect(String((removeInit as RequestInit).body)).not.toContain(credential)
  })

  it("fails closed when the national-identifier policy section is missing or malformed", async () => {
    const withoutSection: Record<string, unknown> = { ...VIEW }
    delete withoutSection.patientIdentifier
    const missingClient = new ControlPlaneClient(
      "http://api:3002/v1/internal/hospital/control-plane",
      "s".repeat(32),
      1_000,
      vi.fn(async () => json(withoutSection)) as unknown as typeof fetch,
    )
    await expect(missingClient.get()).rejects.toMatchObject({ code: "CONTROL_INVALID_RESPONSE" })

    const malformed = {
      ...VIEW,
      patientIdentifier: { ...VIEW.patientIdentifier, egnPermitted: "true" },
    }
    const malformedClient = new ControlPlaneClient(
      "http://api:3002/v1/internal/hospital/control-plane",
      "s".repeat(32),
      1_000,
      vi.fn(async () => json(malformed)) as unknown as typeof fetch,
    )
    await expect(malformedClient.get()).rejects.toMatchObject({ code: "CONTROL_INVALID_RESPONSE" })
  })

  it("sends the national-identifier policy input as its own bounded mutation", async () => {
    const fetcher = vi.fn(async () => json({})) as unknown as typeof fetch
    const client = new ControlPlaneClient(
      "http://api:3002/v1/internal/hospital/control-plane",
      "s".repeat(32),
      1_000,
      fetcher,
    )
    await client.setPatientIdentifierPolicy({
      egnPermitted: false,
      reason: "Site will not hold national identifiers",
    })

    const [url, init] = (fetcher as unknown as ReturnType<typeof vi.fn>).mock.calls[0]
    expect(url).toBe("http://api:3002/v1/internal/hospital/control-plane/patient-identifier")
    expect(JSON.parse(String((init as RequestInit).body))).toEqual({
      egnPermitted: false,
      reason: "Site will not hold national identifiers",
    })
  })

  it("fails closed when the EHR transport section is missing or malformed", async () => {
    const withoutSection: Record<string, unknown> = { ...VIEW }
    delete withoutSection.ehrTransport
    const missingClient = new ControlPlaneClient(
      "http://api:3002/v1/internal/hospital/control-plane",
      "s".repeat(32),
      1_000,
      vi.fn(async () => json(withoutSection)) as unknown as typeof fetch,
    )
    await expect(missingClient.get()).rejects.toMatchObject({ code: "CONTROL_INVALID_RESPONSE" })

    const malformed = {
      ...VIEW,
      ehrTransport: { ...VIEW.ehrTransport, transport: "SOMETHING-ELSE" },
    }
    const malformedClient = new ControlPlaneClient(
      "http://api:3002/v1/internal/hospital/control-plane",
      "s".repeat(32),
      1_000,
      vi.fn(async () => json(malformed)) as unknown as typeof fetch,
    )
    await expect(malformedClient.get()).rejects.toMatchObject({ code: "CONTROL_INVALID_RESPONSE" })
  })

  // A credential can be stored before an endpoint is, because the browser
  // saves them as two separate forms -- and the API has reported this exact
  // combination as ENDPOINT_NOT_CONFIGURED since 1.4.0. It is not malformed;
  // it must parse, or the one state that path always passes through takes
  // down every other section on the page along with it.
  it("accepts ENDPOINT_NOT_CONFIGURED as a real, expected EHR transport state", async () => {
    const view = {
      ...VIEW,
      ehrTransport: { ...VIEW.ehrTransport, credentialStored: true, capability: "ENDPOINT_NOT_CONFIGURED", endpoint: null },
    }
    const client = new ControlPlaneClient(
      "http://api:3002/v1/internal/hospital/control-plane",
      "s".repeat(32),
      1_000,
      vi.fn(async () => json(view)) as unknown as typeof fetch,
    )
    await expect(client.get()).resolves.toMatchObject({
      ehrTransport: { capability: "ENDPOINT_NOT_CONFIGURED", credentialStored: true, endpoint: null },
    })
  })

  it("sends EHR transport policy and credential inputs as their own bounded mutations", async () => {
    const fetcher = vi.fn(async () => json({})) as unknown as typeof fetch
    const client = new ControlPlaneClient(
      "http://api:3002/v1/internal/hospital/control-plane",
      "s".repeat(32),
      1_000,
      fetcher,
    )
    await client.setEhrTransportPolicy({ transport: null, reason: "No hospital system is ready yet" })
    const [policyUrl, policyInit] = (fetcher as unknown as ReturnType<typeof vi.fn>).mock.calls[0]
    expect(policyUrl).toBe("http://api:3002/v1/internal/hospital/control-plane/ehr-transport/policy")
    expect(JSON.parse(String((policyInit as RequestInit).body))).toEqual({
      transport: null,
      reason: "No hospital system is ready yet",
    })

    const credential = "fhir-endpoint-secret"
    await client.replaceEhrTransportCredential({
      credential,
      reason: "Configure the approved FHIR endpoint",
    })
    await client.removeEhrTransportCredential("Remove the retired endpoint credential")
    const [replaceUrl, replaceInit] = (fetcher as unknown as ReturnType<typeof vi.fn>).mock.calls[1]
    expect(replaceUrl).toBe("http://api:3002/v1/internal/hospital/control-plane/ehr-transport/credential")
    expect(String(replaceUrl)).not.toContain(credential)
    expect(JSON.parse(String((replaceInit as RequestInit).body))).toMatchObject({ credential })
    const [, removeInit] = (fetcher as unknown as ReturnType<typeof vi.fn>).mock.calls[2]
    expect((removeInit as RequestInit).method).toBe("DELETE")
    expect(String((removeInit as RequestInit).body)).not.toContain(credential)
  })

  it("sends preoperative profile changes to the dedicated control endpoint", async () => {
    const fetcher = vi.fn(async () => json({})) as unknown as typeof fetch
    const client = new ControlPlaneClient(
      "http://api:3002/v1/internal/hospital/control-plane",
      "s".repeat(32),
      1_000,
      fetcher,
    )
    await client.updatePreopProfile({
      population: "ADULT",
      reason: "Enable the approved additional question set",
      questions: [{ stableKey: "BASE_ALLERGIES", enabled: true, required: false, sortOrder: 0 }],
    })
    const [url, init] = (fetcher as unknown as ReturnType<typeof vi.fn>).mock.calls[0]
    expect(url).toBe("http://api:3002/v1/internal/hospital/control-plane/preop-profile")
    expect(JSON.parse(String((init as RequestInit).body))).toEqual({
      population: "ADULT",
      reason: "Enable the approved additional question set",
      questions: [{ stableKey: "BASE_ALLERGIES", enabled: true, required: false, sortOrder: 0 }],
    })
  })

  it("refuses all calls when the private URL or bearer is absent", async () => {
    const client = new ControlPlaneClient(null, null, 1_000, vi.fn() as unknown as typeof fetch)
    await expect(client.get()).rejects.toMatchObject({
      code: "CONTROL_NOT_CONFIGURED",
    })
  })
})

describe("the watched folder through the control plane (1.5.0)", () => {
  const client = (response: unknown) => {
    const fetcher = vi.fn(async () => json(response)) as unknown as typeof fetch
    return { fetcher, client: new ControlPlaneClient("http://api:3002/v1/internal/hospital/control-plane/", "s".repeat(32), 1_000, fetcher) }
  }
  const health = {
    waiting: 0, oldestWaitingSeconds: null, lastReadAt: "2026-10-04T09:00:00.000Z",
    last24h: { imported: 3, rejected: 1 },
    recentRejections: [{ file: "a.json", reason: "unreadable", at: "2026-10-04T09:00:00.000Z" }],
  }

  it("accepts the folder's health, and an older API that sends none", async () => {
    await expect(client({ ...VIEW, ehrFolder: health }).client.get()).resolves.toMatchObject({ ehrFolder: health })
    await expect(client({ ...VIEW, ehrFolder: null }).client.get()).resolves.toMatchObject({ ehrFolder: null })
    await expect(client(VIEW).client.get()).resolves.not.toHaveProperty("ehrFolder")
  })

  it("refuses health it cannot vouch for", async () => {
    for (const ehrFolder of [
      { ...health, waiting: -1 },
      { ...health, recentRejections: [{ file: "a.json", reason: "made-up", at: "2026-10-04T09:00:00.000Z" }] },
      { ...health, last24h: { imported: "3", rejected: 0 } },
    ]) {
      await expect(client({ ...VIEW, ehrFolder }).client.get()).rejects.toThrow()
    }
  })

  it("posts the sample and rebuilds the answer from known parts only", async () => {
    const { client: control, fetcher } = client({
      report: {
        file: "s.json", outcome: "would-import", identifierType: "IZ", sourceMessageId: "HIS-1",
        identifier: "8701011234",
        fields: { accepted: ["weightKg", 7], ignored: [{ field: "x", reason: "not-importable", extra: "<script>" }] },
        unknownKeys: ["typo"],
        labs: { received: 2, undated: 0, unmappedCodes: [{ system: "", code: "ХГБ", display: "ХГБ" }] },
      },
    })
    const check = await control.checkEhrFile({ file: "s.json", content: "{}" })
    expect(check).toEqual({
      file: "s.json", outcome: "would-import", reason: null, identifierType: "IZ", sourceMessageId: "HIS-1",
      accepted: ["weightKg"], ignored: [{ field: "x", reason: "not-importable" }], unknownKeys: ["typo"],
      labs: { received: 2, undated: 0, unmappedCodes: [{ system: "", code: "ХГБ", display: "ХГБ" }] },
    })
    expect(JSON.stringify(check)).not.toContain("8701011234")
    expect(fetcher).toHaveBeenCalledWith(
      "http://api:3002/v1/internal/hospital/control-plane/ehr-transport/check-file",
      expect.objectContaining({ method: "POST", body: JSON.stringify({ file: "s.json", content: "{}" }) }),
    )
  })

  it("refuses an answer that is not a check", async () => {
    await expect(client({ report: { outcome: "imported" } }).client.checkEhrFile({ content: "{}" })).rejects.toThrow()
    await expect(client({}).client.checkEhrFile({ content: "{}" })).rejects.toThrow()
  })
})

describe("the preop summary and consent through the control plane (1.6.0)", () => {
  const sha = "a".repeat(64)
  const text = { version: 0, title: "Съгласие", body: "Текст.", sha256: sha }
  const documents = {
    summaryEnabled: true, consentEnabled: true, updatedAt: null,
    templates: { ADULT: text, PEDIATRIC: text },
    bundled: { ADULT: { title: "Съгласие", body: "Текст." }, PEDIATRIC: { title: "Съгласие", body: "Текст." } },
    history: { ADULT: [{ version: 0, title: "Съгласие", sha256: sha, createdAt: null, changeReason: null }], PEDIATRIC: [] },
  }
  const clientFor = (response: unknown) => {
    const fetcher = vi.fn(async () => json(response)) as unknown as typeof fetch
    return { fetcher, client: new ControlPlaneClient("http://api:3002/v1/internal/hospital/control-plane", "s".repeat(32), 1_000, fetcher) }
  }
  const viewWith = (value: unknown) => ({ ...VIEW, preoperative: { ...(VIEW as { preoperative?: object }).preoperative, scope: "APPLIANCE_WIDE", catalogVersion: "1.5.7", source: "BUNDLED_IMMUTABLE_CATALOG", profileAdministrationPath: "/v1/preop/profile", documents: value } })

  it("reads the settings and texts, and refuses a malformed block", async () => {
    expect((await clientFor(viewWith(documents)).client.get()).preoperative.documents?.templates.ADULT.title).toBe("Съгласие")
    await expect(clientFor(viewWith({ ...documents, consentEnabled: "yes" })).client.get()).rejects.toMatchObject({ code: "CONTROL_INVALID_RESPONSE" })
    expect((await clientFor(viewWith({ ...documents, layout: "D" })).client.get()).preoperative.documents?.layout).toBe("D")
    await expect(clientFor(viewWith({ ...documents, layout: "Z" })).client.get()).rejects.toMatchObject({ code: "CONTROL_INVALID_RESPONSE" })
    await expect(clientFor(viewWith({ ...documents, templates: { ADULT: { ...text, sha256: "x" }, PEDIATRIC: text } })).client.get()).rejects.toMatchObject({ code: "CONTROL_INVALID_RESPONSE" })
  })

  it("sends the switches and a text to their own endpoints", async () => {
    const { fetcher, client } = clientFor({})
    await client.updatePreopDocuments({ summaryEnabled: true, consentEnabled: false, layout: "A", reason: "Summary only for now" })
    await client.saveConsentTemplate({ population: "PEDIATRIC", title: "Съгласие", body: "Текст.", reason: "Текстът на болницата" })
    const calls = (fetcher as unknown as ReturnType<typeof vi.fn>).mock.calls
    expect(calls.map(([url]) => String(url))).toEqual([
      "http://api:3002/v1/internal/hospital/control-plane/preop-documents",
      "http://api:3002/v1/internal/hospital/control-plane/consent-templates",
    ])
    expect(JSON.parse(String((calls[1]![1] as RequestInit).body))).toEqual({ population: "PEDIATRIC", title: "Съгласие", body: "Текст.", reason: "Текстът на болницата" })
  })
})

describe("the consent text form (10.2.0)", () => {
  it("takes the longest text: 100,000 Bulgarian letters, as a form encodes them", () => {
    expect(CONSENT_TEXT_MAX_LENGTH).toBe(100_000)
    // A form body encodes each Cyrillic letter as six bytes; a new line as six too.
    const encoded = new URLSearchParams({ body: "я".repeat(CONSENT_TEXT_MAX_LENGTH) }).toString().length
    expect(encoded).toBeLessThan(CONSENT_FORM_MAX_BYTES)
  })
})
