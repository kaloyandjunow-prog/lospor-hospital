import { mkdirSync, mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, describe, expect, it, vi } from "vitest"
import { AuthService } from "./auth.js"
import { createStatusApp } from "./app.js"
import type { StatusConfig } from "./config.js"
import { ControlPlaneClientError, type ControlPlanePort, type ControlPlaneView } from "./control-plane.js"
import { StatusDatabase } from "./db.js"
import { totpCode } from "./mfa.js"
import { preopSectionsFixture } from "./preop-sections.fixture.js"
import { drugColorsFixture } from "./drug-colors.fixture.js"
import { indicatorsFixture } from "./indicators.fixture.js"
import { intraopFixture } from "./intraop.fixture.js"
import { readingsFixture } from "./readings.fixture.js"
import { acceptanceFixture } from "./acceptance.fixture.js"
import { historyFixture } from "./history.fixture.js"
import { cardPreviewFixture } from "./card-preview.fixture.js"
import { NAV_GROUPS } from "./ui-shell.js"

const NOW = Date.parse("2026-08-22T12:00:00.000Z")
const HASH = "a".repeat(64)
const ADULT_BASELINE_HASH = "f".repeat(64)
const PEDIATRIC_BASELINE_HASH = "9".repeat(64)
const VIEW: ControlPlaneView = {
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
        labelBg: "Алергия към лекарство или друго вещество",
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
      activeProfile: {
        id: "profile-1",
        version: 4,
        catalogVersion: "1.4.7",
        status: "PUBLISHED",
        publishedAt: "2026-08-21T08:00:00.000Z",
        questions: [{ stableKey: "BASE_ALLERGIES", enabled: true, required: false, sortOrder: 0 }],
      },
    },
  },
  research: {
    policy: { defaultExpiryDays: 90, maximumExpiryDays: 365 },
    accounts: [{
      id: "clinician-1",
      email: "doctor@example.test",
      name: "д-р Ива Петрова",
      institutionId: "inst-1",
      accountKind: "CLINICAL",
      role: "HEAD_OF_DEPT",
    }],
    institutions: [{ id: "inst-1", name: "УМБАЛ Тест" }],
    grants: [],
    omopRequests: [{
      id: "export-1",
      requesterId: "clinician-1",
      requesterName: "д-р Ива Петрова",
      requesterEmail: "doctor@example.test",
      name: "Protocol cohort",
      purpose: "Approved protocol 42",
      format: "omop-csv",
      grantId: "grant-1",
      definitionHash: HASH,
      snapshotHash: "b".repeat(64),
      snapshotCaseCount: 17,
      scopeInstitutionIds: ["inst-1"],
      createdAt: "2026-08-22T11:00:00.000Z",
    }],
  },
  central: {
    disabledByDefault: true,
    pushOnly: true,
    credentialsPresent: true,
    endpoint: "https://central.example.test",
    siteId: "site-id-1",
    siteCode: "SITE_1",
    institutionId: "inst-1",
    transportLocked: true,
    transportConfigurationHash: "c".repeat(64),
    transportConfiguredAt: "2026-08-21T08:00:00.000Z",
    clientCertificate: {
      fingerprintSha256: "d".repeat(64),
      validFrom: "2026-08-01T00:00:00.000Z",
      validTo: "2027-08-01T00:00:00.000Z",
    },
    caCertificate: {
      fingerprintSha256: "e".repeat(64),
      validFrom: "2025-01-01T00:00:00.000Z",
      validTo: "2030-01-01T00:00:00.000Z",
    },
    signingKeyId: "hospital-signing-key-1",
    centralEncryptionKeyId: "central-encryption-key-1",
    receiptSigningKeyId: "central-receipt-key-1",
    compatibility: {
      localManifestVersion: "1",
      supportedManifestVersions: ["1", "2"],
      compatible: true,
      maximumUploadBytes: 67_108_864,
      multipartChunkBytes: 4_194_304,
    },
    enrolled: true,
    enrolledAt: "2026-08-21T08:00:00.000Z",
    lastCapabilitiesAt: "2026-08-22T10:00:00.000Z",
    lastDeliveryAt: "2026-08-22T11:00:00.000Z",
    nextSequence: 1,
    lastAcceptedBatchId: null,
    policy: null,
    casesAwaitingExport: 0,
    queuesByStatus: { RETRY: 1 },
    batches: [{
      id: "batch-1",
      sequence: 7,
      status: "RETRY",
      cutoffFrom: null,
      cutoffTo: "2026-08-22T11:00:00.000Z",
      manifestHash: null,
      ciphertextSha256: null,
      receiptHash: null,
      attemptCount: 1,
      nextAttemptAt: "2026-08-22T12:30:00.000Z",
      errorCode: null,
      createdAt: "2026-08-22T11:00:00.000Z",
      generatedAt: null,
      acceptedAt: null,
      caseCount: 17,
    }],
  },
  guidance: {
    adultEnabled: true,
    pediatricEnabled: false,
    updatedAt: null,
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
  caseVisibility: {
    enabled: true,
    changeReasonRecorded: true,
    changedAt: "2026-08-19T08:00:00.000Z",
    updatedAt: "2026-08-19T08:00:00.000Z",
  },
  externalAi: {
    externalAiEnabled: true,
    provider: "MISTRAL",
    credentialStored: true,
    providerConfigured: true,
    capability: "ENABLED",
    credentialConfiguredAt: "2026-08-20T08:00:00.000Z",
    credentialChangedAt: "2026-08-21T08:00:00.000Z",
    policyChangedAt: "2026-08-22T08:00:00.000Z",
    advisorModel: "mistral-small-2603",
    visionModel: "mistral-large-2512",
    advisorModelOptions: ["mistral-small-2603", "mistral-large-2512"],
    visionModelOptions: ["mistral-large-2512", "ministral-14b-2512"],
    modelsChangedAt: null,
    labScan: {
      aliases: [{ printed: "ctHb", test: "Haemoglobin (Hb)" }],
      instructions: "",
      changedAt: null,
      limits: { aliases: 300, printed: 80, instructions: 1500 },
      libraryNames: ["Haemoglobin (Hb)", "Leucocytes (WBC)", "Glucose"],
    },
    updatedAt: "2026-08-22T08:00:00.000Z",
  },
  patientIdentifier: {
    egnPermitted: true,
    changeReasonRecorded: true,
    changedAt: "2026-08-19T08:00:00.000Z",
    updatedAt: "2026-08-19T08:00:00.000Z",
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
    transportChangedAt: "2026-08-18T08:00:00.000Z",
    updatedAt: "2026-08-18T08:00:00.000Z",
  },
  ehrLabCodes: {
    // One code waiting for an answer and one already answered, which is what
    // a site looks like partway through mapping.
    unmapped: [{
      system: "http://hospital.bg/labs",
      code: "ХГБ",
      reportedLabel: "Хемоглобин",
      seenCount: 12,
      lastSeenAt: "2026-09-03T07:30:00.000Z",
    }],
    mapped: [{
      system: "http://hospital.bg/labs",
      code: "HGB",
      test: "Haemoglobin (Hb)",
      reportedLabel: "Hemoglobin",
      assumedUnit: null,
      seenCount: 40,
      lastSeenAt: "2026-09-03T07:30:00.000Z",
      mappedAt: "2026-09-01T09:00:00.000Z",
    }],
    tests: [{ name: "Haemoglobin (Hb)", unit: "g/L", category: "Haematology" }],
  },
  ehrVitalCodes: {
    unmapped: [],
    mapped: [],
    fields: ["bpSystolic", "bpDiastolic", "heartRate", "spO2", "temperature", "respiratoryRate"],
  },
  ehrCodeSystems: {
    waiting: [{
      system: "http://vendor.bg/lists/proc",
      list: null,
      seenIn: ["procedures"],
      sampleCode: "30445-00",
      sampleLabel: "Лапароскопска холецистектомия",
      seenCount: 3,
      lastSeenAt: "2026-09-03T07:30:00.000Z",
      answeredAt: null,
    }],
    answered: [{
      system: "http://vendor.bg/lists/route",
      list: "NHIS_CL013",
      seenIn: ["routes"],
      sampleCode: "2",
      sampleLabel: "букално",
      seenCount: 5,
      lastSeenAt: "2026-09-03T07:30:00.000Z",
      answeredAt: "2026-09-02T09:00:00.000Z",
    }],
  },
  caseActivity: { enabled: false },
  quickLogin: {
    policy: { enabled: false, pinLength: 4, maxAttempts: 5, passwordEveryDays: 30, recentDays: 14, idleLogoutMinutes: null },
    limits: { maxAttempts: { min: 3, max: 10 }, passwordEveryDays: { min: 1, max: 90 }, recentDays: { min: 1, max: 60 } },
    pinLengths: [4, 6], idleMinutes: [15, 30, 60],
    tablets: [],
  },
}

const AMLODIPINE = {
  id: "drug-cl009:2208", catalogId: "cl009:2208", name: "Amlodipin Aurobindo",
  inn: "Amlodipine", atcCode: "C08CA01", form: "Tablet", strength: "5 mg", nhisCode: "2208",
}

const databases: StatusDatabase[] = []
afterEach(() => {
  while (databases.length) databases.pop()?.close()
})

function setup() {
  const db = new StatusDatabase(":memory:")
  databases.push(db)
  const auth = new AuthService(db, Buffer.alloc(32, 9), 4, () => NOW)
  const controlPlane: ControlPlanePort = {
    get: vi.fn(async () => VIEW),
    intraopReadings: vi.fn(async () => null),
    intraopAcceptance: vi.fn(async () => null),
    auditHistory: vi.fn(async () => null),
    cardPreview: vi.fn(async () => null),
    hospitalLogo: vi.fn(async () => null),
    setHospitalLogo: vi.fn(async () => undefined),
    issueGrant: vi.fn(async () => {}),
    revokeGrant: vi.fn(async () => {}),
    approveOmop: vi.fn(async () => {}),
    updatePreopSections: vi.fn(async () => {}),
    updateDrugColor: vi.fn(async () => {}),
    changeOperatingTheatres: vi.fn(async () => {}),
    updateIndicators: vi.fn(async () => {}),
    updateIntraopAutomation: vi.fn(async () => {}),
    setCaseActivity: vi.fn(async () => {}),
    setQuickLoginPolicy: vi.fn(async () => {}),
    changeQuickLoginTablet: vi.fn(async () => null),
    configureCentral: vi.fn(async () => {}),
    setCentralPolicy: vi.fn(async () => {}),
    retryCentralBatch: vi.fn(async () => {}),
    setGuidance: vi.fn(async () => {}),
    setCaseVisibilityPolicy: vi.fn(async () => {}),
    setHospitalName: vi.fn(async () => {}),
    setExternalAiPolicy: vi.fn(async () => {}),
    replaceExternalAiCredential: vi.fn(async () => {}),
    removeExternalAiCredential: vi.fn(async () => {}),
    setExternalAiModels: vi.fn(async () => {}),
    setLabScanSettings: vi.fn(async () => {}),
    testLabScan: vi.fn(async () => ({
      model: "mistral-large-2512", unreadable: false,
      results: [{ test: "Leucocytes (WBC)", value: "34.57", unit: "×10⁹/L", sourceValue: "34.57", sourceUnit: "", conversionStatus: "no-unit", confident: false }],
    })),
    setPatientIdentifierPolicy: vi.fn(async () => {}),
    setEhrTransportPolicy: vi.fn(async () => {}),
    setEhrStagingRetention: vi.fn(async () => {}),
    replaceEhrTransportCredential: vi.fn(async () => {}),
    removeEhrTransportCredential: vi.fn(async () => {}),
    mapEhrLabCode: vi.fn(async () => {}),
    unmapEhrLabCode: vi.fn(async () => {}),
    mapEhrVitalCode: vi.fn(async () => {}),
    unmapEhrVitalCode: vi.fn(async () => {}),
    mapEhrMedicationCode: vi.fn(async () => {}),
    unmapEhrMedicationCode: vi.fn(async () => {}),
    searchMedications: vi.fn(async (query: string) => query === "amlo" ? [AMLODIPINE] : []),
    answerEhrCodeSystem: vi.fn(async () => {}),
    updatePreopProfile: vi.fn(async () => {}),
    updatePreopDocuments: vi.fn(async () => {}),
    saveConsentTemplate: vi.fn(async () => {}),
    setEhrTransportEndpoint: vi.fn(async () => {}),
    setEhrIdentifierSystems: vi.fn(async () => {}),
    discoverEhrTransport: vi.fn(async () => ({
      capabilities: null, identifierSystems: [], patientFound: null, probeErrorCode: null,
    })),
    setEhrFolderRequests: vi.fn(async () => {}),
    checkEhrFile: vi.fn(async () => ({
      file: "checked.json", outcome: "would-import" as const, reason: null, identifierType: null, sourceMessageId: null,
      accepted: [], ignored: [], unknownKeys: [], labs: null,
    })),
  }
  const config = {
    defaultLocale: "bg",
    basePath: "/status",
    eventTokens: new Map(),
    rateLimitKey: Buffer.alloc(32, 3),
    snapshotToken: "s".repeat(32),
    probeTimeoutMs: 1_000,
  } as unknown as StatusConfig
  return {
    auth,
    controlPlane,
    app: createStatusApp({ db, auth, config, controlPlane, now: () => NOW }),
  }
}

function origin(extra: Record<string, string> = {}) {
  return {
    origin: "https://hospital.test",
    host: "hospital.test",
    "x-forwarded-proto": "https",
    ...extra,
  }
}

async function passwordCookie(_app: ReturnType<typeof setup>["app"], auth: AuthService) {
  await auth.initialize("admin@hospital.test", "Initial password phrase1!")
  const challenge = await auth.beginPasswordLogin({
    email: "admin@hospital.test",
    password: "Initial password phrase1!",
    clientAddress: "127.0.0.1",
  })
  const result = auth.completeMfaLogin({
    challengeToken: challenge.challengeToken,
    code: totpCode(challenge.manualKey!, NOW),
    clientAddress: "127.0.0.1",
  })
  return `lospor_status_session=${result.sessionToken}`
}

async function recoveryCookie(app: ReturnType<typeof setup>["app"], auth: AuthService) {
  await auth.initialize("admin@hospital.test", "Initial password phrase1!")
  const recovery = auth.createRecoveryToken()
  const response = await app.request("/status/login", {
    method: "POST",
    headers: origin({ "content-type": "application/x-www-form-urlencoded" }),
    body: new URLSearchParams({ recoveryToken: recovery.token }),
  })
  return response.headers.get("set-cookie")?.split(";")[0] ?? ""
}

describe("Status Hospital control plane", () => {
  it("shows Bulgarian metadata, exact hashes, and no secret or clinical payload fields", async () => {
    // Hospital controls is four tabs now (1.4.3), not one page, so the
    // surface this test covers is fetched from each address it actually
    // lives at. The secret-leak checks run against all four concatenated,
    // which is a stronger net than the single page they used to share.
    const { app, auth, controlPlane } = setup()
    const cookie = await passwordCookie(app, auth)
    // 1.5.4: seven pages under the skins (eight since 1.6.1, the preop form). The legacy skin's four are fetched too:
    // both layouts must carry the whole surface.
    const fetchAll = (sections: string[], skin: string) => Promise.all(
      sections.map(async section => {
        const response = await app.request(`/status/control/${section}`, { headers: { cookie: `${cookie}; lospor_status_skin=${skin}` } })
        expect(response.status).toBe(200)
        return response.text()
      }),
    )
    const [preop, clinical, ehr, codes, identity, research, central, ai, questions] = await fetchAll(["preop", "clinical", "ehr", "codes", "identity", "research", "central", "ai", "preop/questions"], "maphub")
    const legacy = (await fetchAll(["clinical", "ehr", "research", "ai"], "legacy")).join("")
    expect(legacy).toContain("ЕГН и номер на ИЗ")
    expect(legacy).toContain("Кодове на изследванията")
    expect(legacy).toContain("Разрешения за изследвания")
    // Both skins expose every preop page through the same tabs.
    expect(legacy).toContain('href="/status/control/preop/questions"')
    expect(legacy).toContain('href="/status/control/preop/orders"')
    expect(legacy).toContain('href="/status/control/preop/documents"')
    expect(legacy).toContain('href="/status/control/postop"')
    expect(legacy).toContain('href="/status/control/theatres"')
    expect(legacy).toContain('href="/status/control/indicators"')
    expect(legacy).toContain('href="/status/control/intraop"')
    expect(legacy).toContain('href="/status/control/drug-colors"')
    expect((legacy.match(/class="statusnav subnav control-subnav"/g) ?? []).length).toBe(4)
    expect(preop).toContain('href="/status/control/preop/questions"')
    expect(preop).toContain('href="/status/control/postop"')
    // Theatres and indicators belong to the Hospital group (1.11.0): its first page is linked from every page.
    expect(preop).toContain('href="/status/control/hospital"')
    expect(preop).toContain('href="/status/control/clinical"')
    expect(preop).toContain('href="/status/control/intraop"')
    expect(preop).toContain('href="/status/control/drug-colors"')
    expect(preop).not.toContain('class="statusnav subnav control-subnav"')
    expect(preop).not.toContain(':root:not([data-skin="legacy"]) .subnav{display:none}')
    expect(identity).toContain("ЕГН и номер на ИЗ")
    expect(codes).toContain("Кодове на изследванията")
    expect(central).toContain("Връзка с Central")
    const all = preop + clinical + ehr + codes + identity + research + central + ai + legacy
    expect(all).toContain('<html lang="bg"')

    expect(research).toContain("Одобряване на набори от данни (OMOP)")
    expect(research).toContain(HASH)
    expect(research).toContain("Профил")
    expect(research).toContain("началник на отделение")
    expect(research).not.toContain("HEAD_OF_DEPT")
    expect(central).toContain("Връзката е само изходяща")
    expect(central).toContain("https://central.example.test")
    expect(central).toContain("hospital-signing-key-1")
    expect(central).toContain("Клиентският сертификат е валиден от")
    expect(central).toContain("CA на Central е валиден до")
    expect(central).toContain("central-encryption-key-1")
    expect(central).toContain("Версии на формата в Central")
    expect(central).toContain("67_108_864".replaceAll("_", ""))
    expect(central).toContain("4194304")
    expect(central).toContain("По състояние: За повторен опит: 1")
    expect(central).toContain("#7 · За повторен опит")
    expect(central).not.toContain('{&quot;RETRY&quot;')

    expect(ai).toContain("Помощ от ИИ (Mistral, ЕС)")
    expect(ai).toContain("Въведени на")
    expect(ai).toContain('name="credential" type="password"')

    expect(identity).toContain("ЕГН и номер на ИЗ")
    expect(identity).toContain("Свързване по ЕГН")
    expect(ehr).toContain("Връзка с БИС")
    expect(ehr).toContain("При връзка чрез папка не са нужни данни за достъп")

    expect(clinical).toContain("Документиране на педиатрични случаи")
    expect(clinical).toContain("Педиатричното документиране е винаги включено")
    expect(clinical).toContain("pediatric-v2")
    expect(clinical).toContain("Правилата са готови")
    expect(clinical).toContain("Не е готово")
    expect(clinical).toContain("Не е избрана базова конфигурация за системата")
    expect(clinical).toContain("Работят в момента")
    expect(clinical).toContain("Публикуван")
    expect(clinical).not.toContain("PUBLISHED")
    expect(clinical).toContain(ADULT_BASELINE_HASH)
    expect(clinical).toContain(PEDIATRIC_BASELINE_HASH)
    // The preop editor has its own page; the guidance page no longer holds it.
    expect(clinical).not.toContain("data-preop-order-list")
    expect(preop).not.toContain("Правилата са готови")
    // The page opens on the sections tab (1.11.0); the questions are a tab of their own.
    expect(preop).toContain('href="/status/control/preop" aria-current="page">Раздели</a>')
    expect(questions).toContain("data-preop-order-row")
    expect(questions).toContain('draggable="true"')
    expect(questions).toContain('data-move="up"')
    expect(questions).toContain('data-move="down"')
    // Status sends script-src 'self': an inline <script> is blocked by the
    // browser, which left drag and the arrow buttons doing nothing.
    expect(questions).toContain('<script src="/status/preop-order.js" defer></script>')
    expect(clinical).not.toMatch(/<script>\(\(\) =>/)
    const script = await app.request("/status/preop-order.js")
    expect(script.status).toBe(200)
    expect(script.headers.get("content-type")).toContain("text/javascript")
    expect(script.headers.get("content-security-policy")).toContain("script-src 'self'")
    expect(await script.text()).toContain("data-preop-order-list")

    expect(all).not.toContain("clientCertificatePem")
    expect(all).not.toContain("enrollmentToken")
    expect(all).not.toContain("patientName")
    expect(all).not.toContain("credentialCiphertext")
    expect(all).not.toContain("credentialAuthTag")
    expect(controlPlane.get).toHaveBeenCalledTimes(13) // one read per page: nine skin pages, four legacy
  })

  it("saves the complete preoperative profile only after password confirmation", async () => {
    const { app, auth, controlPlane } = setup()
    const cookie = await passwordCookie(app, auth)
    const base = {
      population: "ADULT",
      enabled_BASE_ALLERGIES: "true",
      order_BASE_ALLERGIES: "0",
      reason: "Enable the allergy question for the clinical intake",
    }
    const refused = await app.request("/status/control/preop-profile", {
      method: "POST",
      headers: origin({ cookie, "content-type": "application/x-www-form-urlencoded" }),
      body: new URLSearchParams({ ...base, password: "Wrong password" }),
    })
    expect(refused.status).toBe(401)
    expect(controlPlane.updatePreopProfile).not.toHaveBeenCalled()

    const accepted = await app.request("/status/control/preop-profile", {
      method: "POST",
      headers: origin({ cookie, "content-type": "application/x-www-form-urlencoded" }),
      body: new URLSearchParams({ ...base, password: "Initial password phrase1!" }),
    })
    expect(accepted.status).toBe(200)
    expect(controlPlane.updatePreopProfile).toHaveBeenCalledWith({
      population: "ADULT",
      reason: base.reason,
      questions: [{ stableKey: "BASE_ALLERGIES", enabled: true, required: false, sortOrder: 0 }],
    })
    expect(await accepted.text()).not.toContain("Initial password phrase1!")
  })

  it("drops Required when the operator unticks Enabled, instead of refusing the save", async () => {
    const { app, auth, controlPlane } = setup()
    const cookie = await passwordCookie(app, auth)
    const response = await app.request("/status/control/preop-profile", {
      method: "POST",
      headers: origin({ cookie, "content-type": "application/x-www-form-urlencoded" }),
      body: new URLSearchParams({
        population: "PEDIATRIC",
        required_BASE_ALLERGIES: "true",
        order_BASE_ALLERGIES: "0",
        reason: "Stop asking the allergy question for now",
        password: "Initial password phrase1!",
      }),
    })
    expect(response.status).toBe(200)
    expect(controlPlane.updatePreopProfile).toHaveBeenCalledWith({
      population: "PEDIATRIC",
      reason: "Stop asking the allergy question for now",
      questions: [{ stableKey: "BASE_ALLERGIES", enabled: false, required: false, sortOrder: 0 }],
    })
  })

  it("edits the adult and the children's profile apart, with baseline questions fixed in place", async () => {
    const { app, auth, controlPlane } = setup()
    const view = structuredClone(VIEW)
    const base = { ...view.preoperative.administration!.catalog[0]!, applicability: [], fixedInForm: true }
    const adultFirst = { ...base, stableKey: "A1_RECENT_INFECTION", labelEn: "Recent infection", labelBg: "Recent infection", applicability: ["ADULT"], fixedInForm: false }
    const adultSecond = { ...base, stableKey: "A2_EXERCISE_TOLERANCE", labelEn: "Exercise tolerance", labelBg: "Exercise tolerance", applicability: ["ADULT"], fixedInForm: false }
    const child = { ...base, stableKey: "P1_PREMATURITY_NICU", labelEn: "Prematurity or NICU admission", labelBg: "Prematurity or NICU admission", applicability: ["PEDIATRIC"], fixedInForm: false }
    const profile = (id: string, questions: Array<{ stableKey: string; enabled: boolean; required: boolean; sortOrder: number }>) => ({
      id, version: 5, catalogVersion: "1.5.5", status: "PUBLISHED", publishedAt: "2026-10-11T08:00:00.000Z", questions,
    })
    const adult = profile("profile-1", [
      { stableKey: base.stableKey, enabled: true, required: false, sortOrder: 0 },
      { stableKey: adultSecond.stableKey, enabled: true, required: false, sortOrder: 1 },
      { stableKey: adultFirst.stableKey, enabled: false, required: false, sortOrder: 2 },
    ])
    const children = profile("profile-2", [
      { stableKey: base.stableKey, enabled: true, required: true, sortOrder: 0 },
      { stableKey: child.stableKey, enabled: true, required: true, sortOrder: 1 },
    ])
    view.preoperative.administration = {
      catalog: [base, adultFirst, adultSecond, child],
      activeProfile: adult,
      activeProfiles: { ADULT: adult, PEDIATRIC: children },
    }
    vi.spyOn(controlPlane, "get").mockResolvedValue(view)
    const cookie = await passwordCookie(app, auth)
    const response = await app.request("/status/control/preop/questions", { headers: { cookie } })
    expect(response.status).toBe(200)
    const html = await response.text()
    const section = (id: string) => html.slice(html.indexOf("id=\"" + id + "\""), html.indexOf("</section>", html.indexOf("id=\"" + id + "\"")))
    const adults = section("preop-adults")
    const kids = section("preop-children")
    // Each list holds only that population's added questions, in its own order.
    expect(adults).toContain("name=\"population\" value=\"ADULT\"")
    expect((adults.match(/<li class="preop-order-row"/g) ?? []).length).toBe(2)
    expect(adults.indexOf("data-stable-key=\"" + adultSecond.stableKey + "\"")).toBeLessThan(adults.indexOf("data-stable-key=\"" + adultFirst.stableKey + "\""))
    expect(adults).not.toContain(child.stableKey)
    expect(kids).toContain("name=\"population\" value=\"PEDIATRIC\"")
    expect((kids.match(/<li class="preop-order-row"/g) ?? []).length).toBe(1)
    expect(kids).not.toContain(adultFirst.stableKey)
    // The baseline question is in both, not draggable, its order kept as it is.
    for (const part of [adults, kids]) {
      expect(part).not.toContain("data-stable-key=\"" + base.stableKey + "\"")
      expect(part).toContain("type=\"hidden\" name=\"order_" + base.stableKey + "\" value=\"0\"")
      expect(part).toContain("Фиксирано място във формата")
    }
    // Required for children, not for adults.
    expect(kids).toContain("name=\"required_" + base.stableKey + "\" value=\"true\" checked")
    expect(adults).not.toContain("name=\"required_" + base.stableKey + "\" value=\"true\" checked")
    expect(adults).toContain("type=\"checkbox\" name=\"required_" + adultFirst.stableKey + "\" value=\"true\"  disabled")
    expect(adults).toContain("data-order-base=\"1000\"")
    expect(html).toContain("action=\"/status/control/preop-profile#preop-children\"")
    expect(html).toContain("data-move=\"up\"")
  })

  // Gupta needs two questions of its own. Each can be switched on alone, but
  // the Gupta switch turns both on (and off) together.
  it("offers a Gupta switch for adults that turns on every question it needs", async () => {
    const { app, auth, controlPlane } = setup()
    const view = structuredClone(VIEW)
    const base = { ...view.preoperative.administration!.catalog[0]!, applicability: ["ADULT"], fixedInForm: false }
    const functional = { ...base, stableKey: "A15_FUNCTIONAL_STATUS", labelEn: "Functional status", labelBg: "Функционален статус" }
    const procedure = { ...base, stableKey: "A16_GUPTA_PROCEDURE_TYPE", labelEn: "Gupta procedure type", labelBg: "Вид операция" }
    const adult = { id: "profile-1", version: 5, catalogVersion: "1.5.7", status: "PUBLISHED", publishedAt: "2026-10-15T08:00:00.000Z", questions: [
      { stableKey: functional.stableKey, enabled: true, required: false, sortOrder: 1000 },
      { stableKey: procedure.stableKey, enabled: false, required: false, sortOrder: 1001 },
    ] }
    view.preoperative.administration = { catalog: [functional, procedure], activeProfile: adult, activeProfiles: { ADULT: adult, PEDIATRIC: { ...adult, id: "profile-2", questions: [] } } }
    vi.spyOn(controlPlane, "get").mockResolvedValue(view)
    const cookie = await passwordCookie(app, auth)
    const html = await (await app.request("/status/control/preop/questions", { headers: { cookie } })).text()
    const adults = html.slice(html.indexOf("id=\"preop-adults\""), html.indexOf("</section>", html.indexOf("id=\"preop-adults\"")))
    const kids = html.slice(html.indexOf("id=\"preop-children\""), html.indexOf("</section>", html.indexOf("id=\"preop-children\"")))
    // Off while only one of its questions is on; the questions keep their own boxes.
    expect(adults).toContain("name=\"score_GUPTA\" value=\"true\" data-score-switch=\"A15_FUNCTIONAL_STATUS A16_GUPTA_PROCEDURE_TYPE\" >")
    expect(adults).toContain("Включването на Gupta включва и тези въпроси: Функционален статус · Вид операция")
    expect(adults).toContain("name=\"enabled_A15_FUNCTIONAL_STATUS\" value=\"true\" checked")
    expect(kids).not.toContain("score_GUPTA")
    // Only one of the two on: Status says Gupta is not drawn anywhere.
    expect(adults).toContain("data-testid=\"score-partial-GUPTA\">Включени са само част от въпросите на Gupta, затова скорът не се изчислява.")
    expect(await (await app.request("/status/preop-order.js")).text()).toContain("data-score-switch")
    expect(await (await app.request("/status/preop-order.js")).text()).toContain("data-score-partial")

    const save = (fields: Record<string, string>) => app.request("/status/control/preop-profile", {
      method: "POST",
      headers: origin({ cookie, "content-type": "application/x-www-form-urlencoded" }),
      body: new URLSearchParams({
        population: "ADULT", order_A15_FUNCTIONAL_STATUS: "1000", order_A16_GUPTA_PROCEDURE_TYPE: "1001",
        reason: "Switch the Gupta cardiac risk on or off", password: "Initial password phrase1!", ...fields,
      }),
    })
    expect((await save({ score_GUPTA: "true", score_GUPTA_was: "false" })).status).toBe(200)
    expect(controlPlane.updatePreopProfile).toHaveBeenLastCalledWith(expect.objectContaining({ questions: [
      { stableKey: "A15_FUNCTIONAL_STATUS", enabled: true, required: false, sortOrder: 1000 },
      { stableKey: "A16_GUPTA_PROCEDURE_TYPE", enabled: true, required: false, sortOrder: 1001 },
    ] }))
    // Unticking Gupta turns its questions off again, even with a box left ticked.
    expect((await save({ score_GUPTA_was: "true", enabled_A15_FUNCTIONAL_STATUS: "true", required_A15_FUNCTIONAL_STATUS: "true" })).status).toBe(200)
    expect(controlPlane.updatePreopProfile).toHaveBeenLastCalledWith(expect.objectContaining({ questions: [
      { stableKey: "A15_FUNCTIONAL_STATUS", enabled: false, required: false, sortOrder: 1000 },
      { stableKey: "A16_GUPTA_PROCEDURE_TYPE", enabled: false, required: false, sortOrder: 1001 },
    ] }))
    // Without the switch a question is switched on by itself.
    expect((await save({ enabled_A16_GUPTA_PROCEDURE_TYPE: "true" })).status).toBe(200)
    expect(controlPlane.updatePreopProfile).toHaveBeenLastCalledWith(expect.objectContaining({ questions: [
      { stableKey: "A15_FUNCTIONAL_STATUS", enabled: false, required: false, sortOrder: 1000 },
      { stableKey: "A16_GUPTA_PROCEDURE_TYPE", enabled: true, required: false, sortOrder: 1001 },
    ] }))
  })

  it("refuses a profile save that does not say which population it is for", async () => {
    const { app, auth, controlPlane } = setup()
    const cookie = await passwordCookie(app, auth)
    const response = await app.request("/status/control/preop-profile", {
      method: "POST",
      headers: origin({ cookie, "content-type": "application/x-www-form-urlencoded" }),
      body: new URLSearchParams({ enabled_BASE_ALLERGIES: "true", order_BASE_ALLERGIES: "0", reason: "No population given here", password: "Initial password phrase1!" }),
    })
    expect(response.status).toBe(400)
    expect(controlPlane.updatePreopProfile).not.toHaveBeenCalled()
  })

  it("keeps recovery sessions away from every Hospital control", async () => {
    const { app, auth, controlPlane } = setup()
    const cookie = await recoveryCookie(app, auth)
    const page = await app.request("/status/control", { headers: { cookie } })
    expect(page.status).toBe(403)
    const mutation = await app.request("/status/control/guidance", {
      method: "POST",
      headers: origin({ cookie, "content-type": "application/x-www-form-urlencoded" }),
      body: new URLSearchParams({ password: "Initial password phrase1!", reason: "Policy change reason" }),
    })
    expect(mutation.status).toBe(403)
    expect(controlPlane.setGuidance).not.toHaveBeenCalled()
  })

  it("protects the hospital-wide read-only case viewer policy with the Status password and reason", async () => {
    const { app, auth, controlPlane } = setup()
    const cookie = await passwordCookie(app, auth)
    const page = await app.request("/status/control/case-access", { headers: { cookie } })
    expect(await page.text()).toContain('action="/status/control/case-visibility"')

    const response = await app.request("/status/control/case-visibility", {
      method: "POST",
      headers: origin({ cookie, "content-type": "application/x-www-form-urlencoded" }),
      body: new URLSearchParams({ enabled: "", reason: "Restrict colleague case reading for a review", password: "Initial password phrase1!" }),
    })
    expect(response.status).toBe(200)
    expect(controlPlane.setCaseVisibilityPolicy).toHaveBeenCalledWith({
      enabled: false,
      reason: "Restrict colleague case reading for a review",
    })
  })

  describe("quick login and the editing cues (10.15.0)", () => {
    const QUICK_LOGIN = {
      policy: { enabled: false, pinLength: 4, maxAttempts: 5, passwordEveryDays: 30, recentDays: 14, idleLogoutMinutes: null },
      limits: { maxAttempts: { min: 3, max: 10 }, passwordEveryDays: { min: 1, max: 90 }, recentDays: { min: 1, max: 60 } },
      pinLengths: [4, 6], idleMinutes: [15, 30, 60],
      tablets: [{ id: "t1", name: "Theatre 2", state: "WAITING" as const, pairedAt: null, pairingExpiresAt: "2026-09-03T08:00:00.000Z", lastUsedAt: null, people: 0 }],
    }
    const post = (app: ReturnType<typeof setup>["app"], cookie: string, path: string, fields: Record<string, string>) => app.request(path, {
      method: "POST",
      headers: origin({ cookie, "content-type": "application/x-www-form-urlencoded" }),
      body: new URLSearchParams({ reason: "The ward asked for it", password: "Initial password phrase1!", ...fields }),
    })

    it("saves the quick-login policy only with the password and a reason", async () => {
      const { app, auth, controlPlane } = setup()
      vi.spyOn(controlPlane, "get").mockResolvedValue({ ...VIEW, quickLogin: QUICK_LOGIN })
      const cookie = await passwordCookie(app, auth)
      const refused = await post(app, cookie, "/status/control/quick-login", { enabled: "true", pinLength: "6", maxAttempts: "5", passwordEveryDays: "30", recentDays: "14", idleLogoutMinutes: "30", password: "wrong password phrase" })
      expect(refused.status).toBe(401)
      expect(controlPlane.setQuickLoginPolicy).not.toHaveBeenCalled()
      const saved = await post(app, cookie, "/status/control/quick-login", { enabled: "true", pinLength: "6", maxAttempts: "5", passwordEveryDays: "30", recentDays: "14", idleLogoutMinutes: "30" })
      expect(saved.status).toBe(200)
      expect(controlPlane.setQuickLoginPolicy).toHaveBeenCalledWith({
        enabled: true, pinLength: 6, maxAttempts: 5, passwordEveryDays: 30, recentDays: 14, idleLogoutMinutes: 30, reason: "The ward asked for it",
      })
    })

    it("refuses a value outside the limits the API sent", async () => {
      const { app, auth, controlPlane } = setup()
      vi.spyOn(controlPlane, "get").mockResolvedValue({ ...VIEW, quickLogin: QUICK_LOGIN })
      const cookie = await passwordCookie(app, auth)
      const response = await post(app, cookie, "/status/control/quick-login", { enabled: "true", pinLength: "5", maxAttempts: "5", passwordEveryDays: "30", recentDays: "14", idleLogoutMinutes: "never" })
      expect(response.status).toBeGreaterThanOrEqual(400)
      expect(controlPlane.setQuickLoginPolicy).not.toHaveBeenCalled()
    })

    it("shows a new tablet's one-time code once, in the answer, and never on the page afterwards", async () => {
      const { app, auth, controlPlane } = setup()
      vi.spyOn(controlPlane, "get").mockResolvedValue({ ...VIEW, quickLogin: QUICK_LOGIN })
      vi.spyOn(controlPlane, "changeQuickLoginTablet").mockResolvedValue({ pairingCode: "K7MQ3XPA", pairingExpiresAt: "2026-09-03T08:00:00.000Z", name: "Theatre 3" })
      const cookie = await passwordCookie(app, auth)
      const answer = await post(app, cookie, "/status/control/quick-login/tablets", { action: "add", name: "Theatre 3" })
      expect(await answer.text()).toContain("K7MQ-3XPA")
      expect(controlPlane.changeQuickLoginTablet).toHaveBeenCalledWith({ action: "add", name: "Theatre 3" })
      const page = await app.request("/status/control/quick-login", { headers: { cookie } })
      expect(await page.text()).not.toContain("K7MQ")
    })

    it("has a Settings page and a Tablets page, each reached from the other, and a save of a tablet comes back to Tablets", async () => {
      const { app, auth, controlPlane } = setup()
      vi.spyOn(controlPlane, "get").mockResolvedValue({ ...VIEW, quickLogin: QUICK_LOGIN })
      vi.spyOn(controlPlane, "changeQuickLoginTablet").mockResolvedValue({ pairingCode: "K7MQ3XPA", pairingExpiresAt: "2026-09-03T08:00:00.000Z", name: "Theatre 3" })
      const cookie = await passwordCookie(app, auth)
      const settings = await (await app.request("/status/control/quick-login", { headers: { cookie } })).text()
      expect(settings).toContain('data-testid="quick-login-policy"')
      expect(settings).not.toContain('data-testid="quick-login-tablets"')
      expect(settings).toContain('href="/status/control/quick-login/tablets"')
      const tablets = await (await app.request("/status/control/quick-login/tablets", { headers: { cookie } })).text()
      expect(tablets).toContain('data-testid="quick-login-tablets"')
      expect(tablets).toContain('data-testid="quick-login-add"')
      expect(tablets).not.toContain('data-testid="quick-login-policy"')
      expect(tablets).toContain('href="/status/control/quick-login"')
      const answer = await (await post(app, cookie, "/status/control/quick-login/tablets", { action: "add", name: "Theatre 3" })).text()
      expect(answer).toContain('data-testid="quick-login-add"') // the page it was made on, with the one-time code in its notice
      expect(answer).toContain("K7MQ-3XPA")
    })

    it("tells the administrator how a locked-out person who forgot their password gets back in", async () => {
      const { app, auth, controlPlane } = setup()
      vi.spyOn(controlPlane, "get").mockResolvedValue({ ...VIEW, quickLogin: QUICK_LOGIN })
      const cookie = await passwordCookie(app, auth)
      const settings = await (await app.request("/status/control/quick-login", { headers: { cookie } })).text()
      expect(settings).toContain("връзка за възстановяване")
      expect(settings).toContain('href="/status/accounts"')
    })

    it("lists quick login, the editing cues and colleagues' cases under System communication", () => {
      const ids = (group: string) => NAV_GROUPS.find(entry => entry.id === group)?.items.map(item => item.id)
      expect(ids("connections")).toEqual(["hospital", "codes", "terminology", "ai", "quick-login", "editing-cues", "case-access"])
      expect(ids("together")).toBeUndefined()
      expect(ids("people")).toEqual(["accounts", "history"])
      expect(NAV_GROUPS.find(entry => entry.id === "connections")?.items.find(item => item.id === "quick-login")?.also).toEqual(["/status/control/quick-login/tablets"])
    })

    it("removes a tablet through its own form", async () => {
      const { app, auth, controlPlane } = setup()
      vi.spyOn(controlPlane, "get").mockResolvedValue({ ...VIEW, quickLogin: QUICK_LOGIN })
      const cookie = await passwordCookie(app, auth)
      const response = await post(app, cookie, "/status/control/quick-login/tablets", { action: "remove", id: "t1" })
      expect(response.status).toBe(200)
      expect(controlPlane.changeQuickLoginTablet).toHaveBeenCalledWith({ action: "remove", id: "t1" })
    })

    it("switches the editing cues with the password and a reason", async () => {
      const { app, auth, controlPlane } = setup()
      vi.spyOn(controlPlane, "get").mockResolvedValue({ ...VIEW, caseActivity: { enabled: false } })
      const cookie = await passwordCookie(app, auth)
      const refused = await post(app, cookie, "/status/control/editing-cues", { enabled: "true", password: "wrong password phrase" })
      expect(refused.status).toBe(401)
      expect(controlPlane.setCaseActivity).not.toHaveBeenCalled()
      const saved = await post(app, cookie, "/status/control/editing-cues", { enabled: "true" })
      expect(saved.status).toBe(200)
      expect(controlPlane.setCaseActivity).toHaveBeenCalledWith({ enabled: true, reason: "The ward asked for it" })
    })
  })

  it("changes the hospital name on the record only with the Status password and a reason", async () => {
    const { app, auth, controlPlane } = setup()
    const cookie = await passwordCookie(app, auth)
    const page = await app.request("/status/control/hospital", { headers: { cookie } })
    const html = await page.text()
    expect(html).toContain('action="/status/control/hospital-name"')
    expect(html).toContain('data-testid="hospital-name-control"')

    const refused = await app.request("/status/control/hospital-name", {
      method: "POST",
      headers: origin({ cookie, "content-type": "application/x-www-form-urlencoded" }),
      body: new URLSearchParams({ institutionId: "inst-1", name: "Sofia University Hospital", reason: "The legal name changed", password: "wrong password phrase" }),
    })
    expect(refused.status).toBe(401)
    expect(controlPlane.setHospitalName).not.toHaveBeenCalled()

    const response = await app.request("/status/control/hospital-name", {
      method: "POST",
      headers: origin({ cookie, "content-type": "application/x-www-form-urlencoded" }),
      body: new URLSearchParams({ institutionId: "inst-1", name: "Sofia University Hospital", reason: "The legal name changed", password: "Initial password phrase1!" }),
    })
    expect(response.status).toBe(200)
    expect(controlPlane.setHospitalName).toHaveBeenCalledWith({
      institutionId: "inst-1",
      name: "Sofia University Hospital",
      reason: "The legal name changed",
    })
  })

  describe("the hospital logo on the paper documents (1.8.0)", () => {
    const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(32, 3)])
    const upload = (fields: Record<string, string>, file?: File) => {
      const form = new FormData()
      for (const [name, value] of Object.entries(fields)) form.set(name, value)
      if (file) form.set("logo", file)
      return form
    }

    it("sits beside the hospital name on the hospital details page, in every skin", async () => {
      const { app, auth } = setup()
      const cookie = await passwordCookie(app, auth)
      for (const skin of ["maphub", "sidebar", "inbox", "index", "console", "legacy"]) {
        const html = await (await app.request("/status/control/hospital", { headers: { cookie: `${cookie}; lospor_status_skin=${skin}; lospor_status_locale=en` } })).text()
        expect(html, skin).toContain('data-testid="hospital-logo-control"')
        expect(html, skin).toContain('enctype="multipart/form-data"')
      }
    })

    it("saves a PNG only with the password and a reason, as a data URL, and removes it on request", async () => {
      const { app, auth, controlPlane } = setup()
      const cookie = await passwordCookie(app, auth)
      const send = (form: FormData) => app.request("/status/control/hospital-logo", { method: "POST", headers: origin({ cookie }), body: form })
      const fields = { institutionId: "inst-1", reason: "The hospital's new logo" }

      expect((await send(upload({ ...fields, password: "wrong password phrase" }, new File([PNG], "logo.png", { type: "image/png" })))).status).toBe(401)
      expect(controlPlane.setHospitalLogo).not.toHaveBeenCalled()

      const saved = await send(upload({ ...fields, password: "Initial password phrase1!" }, new File([PNG], "logo.png", { type: "image/png" })))
      expect(saved.status).toBe(200)
      expect(controlPlane.setHospitalLogo).toHaveBeenCalledWith({ institutionId: "inst-1", logoDataUrl: `data:image/png;base64,${PNG.toString("base64")}`, reason: fields.reason })

      vi.mocked(controlPlane.setHospitalLogo).mockClear()
      await send(upload({ ...fields, removeLogo: "true", password: "Initial password phrase1!" }))
      expect(controlPlane.setHospitalLogo).toHaveBeenCalledWith({ institutionId: "inst-1", logoDataUrl: null, reason: fields.reason })
    })

    it("refuses a file that is not a PNG or JPEG, or too large, or none at all", async () => {
      const { app, auth, controlPlane } = setup()
      const cookie = await passwordCookie(app, auth)
      const send = (form: FormData) => app.request("/status/control/hospital-logo", { method: "POST", headers: origin({ cookie }), body: form })
      const fields = { institutionId: "inst-1", reason: "The hospital's new logo", password: "Initial password phrase1!" }
      await send(upload(fields, new File(["<svg/>"], "logo.svg", { type: "image/svg+xml" })))
      await send(upload(fields, new File([Buffer.alloc(1100 * 1024)], "big.png", { type: "image/png" })))
      await send(upload(fields))
      expect(controlPlane.setHospitalLogo).not.toHaveBeenCalled()
    })

    it("previews the logo from the administrator's session only", async () => {
      const { app, auth, controlPlane } = setup()
      expect((await app.request("/status/hospital-logo?institutionId=inst-1")).status).toBe(403)
      const cookie = await passwordCookie(app, auth)
      vi.spyOn(controlPlane, "hospitalLogo").mockResolvedValue(`data:image/png;base64,${PNG.toString("base64")}`)
      const response = await app.request("/status/hospital-logo?institutionId=inst-1", { headers: { cookie } })
      expect(response.status).toBe(200)
      expect(response.headers.get("content-type")).toBe("image/png")
      expect(Buffer.from(await response.arrayBuffer()).equals(PNG)).toBe(true)
      expect((await app.request("/status/hospital-logo?institutionId=../x", { headers: { cookie } })).status).toBe(404)
    })
  })

  it("requires the current password before issuing a granular grant", async () => {
    const { app, auth, controlPlane } = setup()
    const cookie = await passwordCookie(app, auth)
    const base = {
      userId: "clinician-1",
      institutionId: "inst-1",
      purpose: "Approved protocol 42",
      expiryDays: "90",
      canQuery: "true",
      canExportCsv: "true",
    }
    const refused = await app.request("/status/control/research/grants", {
      method: "POST",
      headers: origin({ cookie, "content-type": "application/x-www-form-urlencoded" }),
      body: new URLSearchParams({ ...base, password: "Wrong password" }),
    })
    expect(refused.status).toBe(401)
    expect(controlPlane.issueGrant).not.toHaveBeenCalled()

    const accepted = await app.request("/status/control/research/grants", {
      method: "POST",
      headers: origin({ cookie, "content-type": "application/x-www-form-urlencoded" }),
      body: new URLSearchParams({ ...base, password: "Initial password phrase1!" }),
    })
    expect(accepted.status).toBe(200)
    expect(controlPlane.issueGrant).toHaveBeenCalledWith(expect.objectContaining({
      userId: "clinician-1",
      institutionId: "inst-1",
      allInstitutions: false,
      expiryDays: 90,
      canQuery: true,
      canExportCsv: true,
      canExportJson: false,
      canExportOmop: false,
    }))
    expect(await accepted.text()).not.toContain("Initial password phrase1!")
  })

  it("reauthenticates the transport and clinical-export locks as separate actions", async () => {
    const { app, auth, controlPlane } = setup()
    const cookie = await passwordCookie(app, auth)
    const headers = origin({ cookie, "content-type": "application/x-www-form-urlencoded" })
    const transport = await app.request("/status/control/central/transport", {
      method: "POST",
      headers,
      body: new URLSearchParams({
        token: "T".repeat(32),
        centralBaseUrl: "https://central.example.test/enroll",
        siteCode: "SITE_1",
        siteName: "Hospital site",
        institutionId: "inst-1",
        reason: "Initial private transport lock",
        password: "Initial password phrase1!",
      }),
    })
    expect(transport.status).toBe(200)
    expect(controlPlane.configureCentral).toHaveBeenCalledOnce()
    expect(controlPlane.setCentralPolicy).not.toHaveBeenCalled()

    const policy = await app.request("/status/control/central/policy", {
      method: "POST",
      headers,
      body: new URLSearchParams({
        enabled: "true",
        includeRedactedText: "true",
        redactionProfile: "bg-en-v1",
        reason: "Approved clinical export policy",
        password: "Initial password phrase1!",
      }),
    })
    expect(policy.status).toBe(200)
    expect(controlPlane.setCentralPolicy).toHaveBeenCalledWith(expect.objectContaining({ enabled: true }))
  })

  it("renders the complete control surface in English when EN is selected", async () => {
    const { app, auth } = setup()
    const session = await passwordCookie(app, auth)
    const cookie = { cookie: `${session}; lospor_status_locale=en` }
    const research = await (await app.request("/status/control/research", { headers: cookie })).text()
      + await (await app.request("/status/control/central", { headers: cookie })).text()
    const clinical = await (await app.request("/status/control/clinical", { headers: cookie })).text()
    const ai = await (await app.request("/status/control/ai", { headers: cookie })).text()
    expect(research + clinical + ai).toContain('<html lang="en"')
    expect(research).toContain("Exact OMOP approvals")
    expect(research).toContain("Central automatic clinical delivery")
    expect(research).toContain("every eligible finalized case is queued automatically")
    expect(research).toContain("clinicians do not approve cases one by one")
    expect(clinical).toContain("Prospective calculation guidance")
    expect(clinical).toContain("Pediatric charting")
    expect(clinical).toContain("fixed Hospital capability")
    expect(clinical).toContain("Baseline readiness")
    expect(clinical).toContain("Not ready")
    expect(clinical).toContain("No platform baseline is selected")
    expect(clinical).toContain("Policy enabled")
    expect(ai).toContain("External AI (Mistral)")
  })

  it("explains that clinical export approval is required before a retry", async () => {
    const { app, auth, controlPlane } = setup()
    controlPlane.retryCentralBatch = vi.fn(async () => {
      throw new ControlPlaneClientError("CENTRAL_CLINICAL_EXPORT_NOT_ENABLED")
    })
    const session = await passwordCookie(app, auth)
    const response = await app.request("/status/control/central/batches/batch-1/retry", {
      method: "POST",
      headers: origin({
        cookie: `${session}; lospor_status_locale=en`,
        "content-type": "application/x-www-form-urlencoded",
      }),
      body: new URLSearchParams({
        reason: "Retry after transport review",
        password: "Initial password phrase1!",
      }),
    })
    expect(response.status).toBe(409)
    expect(await response.text()).toContain("Enable and approve Central clinical export before retrying a batch.")
  })

  it("reauthenticates external-AI policy and passes only its explicit policy input", async () => {
    const { app, auth, controlPlane } = setup()
    const session = await passwordCookie(app, auth)
    const headers = origin({
      cookie: `${session}; lospor_status_locale=en`,
      "content-type": "application/x-www-form-urlencoded",
    })
    const refused = await app.request("/status/control/external-ai/policy", {
      method: "POST",
      headers,
      body: new URLSearchParams({
        externalAiEnabled: "true",
        reason: "Approved hospital external AI policy",
        password: "wrong password",
      }),
    })
    expect(refused.status).toBe(401)
    expect(controlPlane.setExternalAiPolicy).not.toHaveBeenCalled()

    const accepted = await app.request("/status/control/external-ai/policy", {
      method: "POST",
      headers,
      body: new URLSearchParams({
        externalAiEnabled: "true",
        reason: "Approved hospital external AI policy",
        password: "Initial password phrase1!",
      }),
    })
    expect(accepted.status).toBe(200)
    expect(controlPlane.setExternalAiPolicy).toHaveBeenCalledWith({
      externalAiEnabled: true,
      reason: "Approved hospital external AI policy",
    })
  })

  it("reauthenticates the national-identifier policy and passes only its explicit policy input", async () => {
    const { app, auth, controlPlane } = setup()
    const session = await passwordCookie(app, auth)
    const headers = origin({
      cookie: `${session}; lospor_status_locale=en`,
      "content-type": "application/x-www-form-urlencoded",
    })
    const refused = await app.request("/status/control/patient-identifier", {
      method: "POST",
      headers,
      body: new URLSearchParams({
        reason: "Site will not hold national identifiers",
        password: "wrong password",
      }),
    })
    expect(refused.status).toBe(401)
    expect(controlPlane.setPatientIdentifierPolicy).not.toHaveBeenCalled()

    const accepted = await app.request("/status/control/patient-identifier", {
      method: "POST",
      headers,
      body: new URLSearchParams({
        reason: "Site will not hold national identifiers",
        password: "Initial password phrase1!",
      }),
    })
    expect(accepted.status).toBe(200)
    expect(controlPlane.setPatientIdentifierPolicy).toHaveBeenCalledWith({
      egnPermitted: false,
      admissionNumberVisible: false,
      reason: "Site will not hold national identifiers",
    })
  })

  it("puts the ИЗ № switch on the Patient identification page of every skin, on by default, and saves it", async () => {
    const { app, auth, controlPlane } = setup()
    const cookie = await passwordCookie(app, auth)
    for (const skin of ["maphub", "sidebar", "inbox", "index", "console", "legacy"]) {
      const html = await (await app.request("/status/control/identity", { headers: { cookie: `${cookie}; lospor_status_skin=${skin}; lospor_status_locale=en` } })).text()
      expect(html, skin).toMatch(/data-testid="admission-number-visible"[^>]*checked/)
    }
    const saved = await app.request("/status/control/patient-identifier", {
      method: "POST",
      headers: origin({ cookie: `${cookie}; lospor_status_locale=en`, "content-type": "application/x-www-form-urlencoded" }),
      body: new URLSearchParams({ egnPermitted: "true", admissionNumberVisible: "true", reason: "Doctors want the number", password: "Initial password phrase1!" }),
    })
    expect(saved.status).toBe(200)
    expect(controlPlane.setPatientIdentifierPolicy).toHaveBeenCalledWith({ egnPermitted: true, admissionNumberVisible: true, reason: "Doctors want the number" })
  })

  it("chooses an EHR import transport, treating an empty selection as disabled rather than a fourth enum value", async () => {
    const { app, auth, controlPlane } = setup()
    const session = await passwordCookie(app, auth)
    const headers = origin({
      cookie: `${session}; lospor_status_locale=en`,
      "content-type": "application/x-www-form-urlencoded",
    })
    const disabled = await app.request("/status/control/ehr-transport/policy", {
      method: "POST",
      headers,
      body: new URLSearchParams({
        transport: "",
        reason: "No hospital system is ready to send EHR values yet",
        password: "Initial password phrase1!",
      }),
    })
    expect(disabled.status).toBe(200)
    expect(controlPlane.setEhrTransportPolicy).toHaveBeenCalledWith({
      transport: null,
      reason: "No hospital system is ready to send EHR values yet",
    })

    const folder = await app.request("/status/control/ehr-transport/policy", {
      method: "POST",
      headers,
      body: new URLSearchParams({
        transport: "FOLDER",
        reason: "Air-gapped site uses a watched directory",
        password: "Initial password phrase1!",
      }),
    })
    expect(folder.status).toBe(200)
    expect(controlPlane.setEhrTransportPolicy).toHaveBeenCalledWith({
      transport: "FOLDER",
      reason: "Air-gapped site uses a watched directory",
    })

    const invalid = await app.request("/status/control/ehr-transport/policy", {
      method: "POST",
      headers,
      body: new URLSearchParams({
        transport: "SOMETHING-ELSE",
        reason: "Not a real transport",
        password: "Initial password phrase1!",
      }),
    })
    expect(invalid.status).toBe(400)
  })

  it("shortens how long staged EHR data is kept, and never past 14 days", async () => {
    const { app, auth, controlPlane } = setup()
    const session = await passwordCookie(app, auth)
    const headers = origin({ cookie: session, "content-type": "application/x-www-form-urlencoded" })
    const page = await (await app.request("/status/control/ehr", { headers: origin({ cookie: session }) })).text()
    expect(page).toContain('action="/status/control/ehr-transport/retention"')
    const saved = await app.request("/status/control/ehr-transport/retention", {
      method: "POST",
      headers,
      body: new URLSearchParams({ days: "7", reason: "Clinicians review imports within a week", password: "Initial password phrase1!" }),
    })
    expect(saved.status).toBe(200)
    expect(controlPlane.setEhrStagingRetention).toHaveBeenCalledWith({ days: 7, reason: "Clinicians review imports within a week" })
    for (const days of ["30", "0", "seven"]) {
      const refused = await app.request("/status/control/ehr-transport/retention", {
        method: "POST",
        headers,
        body: new URLSearchParams({ days, reason: "Trying an out of range value", password: "Initial password phrase1!" }),
      })
      expect(refused.status).toBe(400)
    }
    expect(controlPlane.setEhrStagingRetention).toHaveBeenCalledTimes(1)
  })

  it("sends a replacement EHR transport credential once and never redisplays it, then removes it only with exact confirmation", async () => {
    const { app, auth, controlPlane } = setup()
    // A FOLDER transport has no credential form at all, so this has to run
    // against FHIR to exercise the EHR tab's own form -- the FOLDER-default
    // fixture only ever passed this check by coincidence, via the identical
    // name="credential" input on the unrelated External AI tab.
    vi.mocked(controlPlane.get).mockResolvedValue({
      ...VIEW,
      ehrTransport: { ...VIEW.ehrTransport, transport: "FHIR" as const },
    })
    const session = await passwordCookie(app, auth)
    const headers = origin({
      cookie: session,
      "content-type": "application/x-www-form-urlencoded",
    })
    const credential = "fhir-endpoint-secret-that-must-never-be-rendered"
    const replaced = await app.request("/status/control/ehr-transport/credential", {
      method: "POST",
      headers,
      body: new URLSearchParams({
        credential,
        reason: "Configure the approved FHIR endpoint credential",
        password: "Initial password phrase1!",
      }),
    })
    expect(replaced.status).toBe(200)
    expect(controlPlane.replaceEhrTransportCredential).toHaveBeenCalledWith({
      credential,
      reason: "Configure the approved FHIR endpoint credential",
    })
    const body = await replaced.text()
    expect(body).toContain('action="/status/control/ehr-transport/credential"')
    expect(body).toContain('name="credential" type="password"')
    expect(body).not.toContain(credential)

    const refusedRemoval = await app.request("/status/control/ehr-transport/credential/remove", {
      method: "POST",
      headers,
      body: new URLSearchParams({
        confirmation: "REMOVE-SOMETHING-ELSE",
        reason: "Remove the retired endpoint credential",
        password: "Initial password phrase1!",
      }),
    })
    expect(refusedRemoval.status).toBe(400)
    expect(controlPlane.removeEhrTransportCredential).not.toHaveBeenCalled()

    const removed = await app.request("/status/control/ehr-transport/credential/remove", {
      method: "POST",
      headers,
      body: new URLSearchParams({
        confirmation: "REMOVE-EHR-TRANSPORT-CREDENTIAL",
        reason: "Remove the retired endpoint credential",
        password: "Initial password phrase1!",
      }),
    })
    expect(removed.status).toBe(200)
    expect(controlPlane.removeEhrTransportCredential)
      .toHaveBeenCalledWith("Remove the retired endpoint credential")
  })

  it("maps a credential attempt on a non-credentialed transport to a bilingual conflict", async () => {
    const { app, auth, controlPlane } = setup()
    controlPlane.replaceEhrTransportCredential = vi.fn(async () => {
      throw new ControlPlaneClientError("EHR_TRANSPORT_NOT_CREDENTIALED")
    })
    const session = await passwordCookie(app, auth)
    const response = await app.request("/status/control/ehr-transport/credential", {
      method: "POST",
      headers: origin({
        cookie: `${session}; lospor_status_locale=bg`,
        "content-type": "application/x-www-form-urlencoded",
      }),
      body: new URLSearchParams({
        credential: "must-not-be-consumed",
        reason: "Attempted credential on a FOLDER site",
        password: "Initial password phrase1!",
      }),
    })
    expect(response.status).toBe(409)
    expect(await response.text()).toContain("Изберете FHIR като канал")
  })

  it("chooses the external-AI models from the offered list", async () => {
    const { app, auth, controlPlane } = setup()
    const session = await passwordCookie(app, auth)
    const headers = origin({ cookie: session, "content-type": "application/x-www-form-urlencoded" })
    const page = await (await app.request("/status/control/ai", { headers: origin({ cookie: session }) })).text()
    expect(page).toContain('action="/status/control/external-ai/models"')
    expect(page).toContain('<option value="mistral-small-2603" selected>')
    expect(page).toContain('<option value="ministral-14b-2512" >')
    const saved = await app.request("/status/control/external-ai/models", {
      method: "POST",
      headers,
      body: new URLSearchParams({
        advisorModel: "mistral-large-2512",
        visionModel: "ministral-14b-2512",
        reason: "Mistral retired the previous model",
        password: "Initial password phrase1!",
      }),
    })
    expect(saved.status).toBe(200)
    expect(controlPlane.setExternalAiModels).toHaveBeenCalledWith({
      advisorModel: "mistral-large-2512",
      visionModel: "ministral-14b-2512",
      reason: "Mistral retired the previous model",
    })
    const refused = await app.request("/status/control/external-ai/models", {
      method: "POST",
      headers,
      body: new URLSearchParams({
        advisorModel: "<script>",
        visionModel: "mistral-large-2512",
        reason: "Not a model name at all",
        password: "Initial password phrase1!",
      }),
    })
    expect(refused.status).toBe(400)
    expect(controlPlane.setExternalAiModels).toHaveBeenCalledTimes(1)
  })

  // 1.9.1: the lab scan's local names and note, saved or tried on a photo from one form.
  it("saves the lab-scan names and notes from the AI page", async () => {
    const { app, auth, controlPlane } = setup()
    const session = await passwordCookie(app, auth)
    const page = await (await app.request("/status/control/ai", { headers: origin({ cookie: session }) })).text()
    expect(page).toContain('data-testid="lab-scan-settings"')
    expect(page).toContain("ctHb = Haemoglobin (Hb)")
    expect(page).toContain('formaction="/status/control/external-ai/lab-scan/test"')

    const form = new FormData()
    form.set("aliases", "ctHb = Haemoglobin (Hb)\n\nЛев. = leucocytes (wbc)")
    form.set("instructions", "  Our blood count prints no units.  ")
    form.set("reason", "Our laboratory prints its own names")
    form.set("password", "Initial password phrase1!")
    const saved = await app.request("/status/control/external-ai/lab-scan", { method: "POST", headers: origin({ cookie: session }), body: form })
    expect(saved.status).toBe(200)
    expect(controlPlane.setLabScanSettings).toHaveBeenCalledWith({
      aliases: [{ printed: "ctHb", test: "Haemoglobin (Hb)" }, { printed: "Лев.", test: "Leucocytes (WBC)" }],
      instructions: "Our blood count prints no units.",
      reason: "Our laboratory prints its own names",
    })
  })

  it("names the lines it cannot use, keeps what was typed, and saves nothing", async () => {
    const { app, auth, controlPlane } = setup()
    const session = await passwordCookie(app, auth)
    const form = new FormData()
    form.set("aliases", "ctHb = Haemoglobin (Hb)\nno equals sign here\nX = Not a test\nCTHB: = Glucose")
    form.set("instructions", "kept <b>as typed</b>")
    form.set("reason", "Our laboratory prints its own names")
    form.set("password", "Initial password phrase1!")
    const refused = await app.request("/status/control/external-ai/lab-scan", { method: "POST", headers: origin({ cookie: session }), body: form })
    expect(refused.status).toBe(400)
    const html = await refused.text()
    expect(html).toContain('data-testid="lab-scan-problems"')
    expect(html).toMatch(/Ред 2:.*no equals sign here/)
    expect(html).toMatch(/Ред 3:.*X = Not a test/)
    expect(html).toMatch(/Ред 4:.*CTHB: = Glucose/)
    expect(html).toContain("kept &lt;b&gt;as typed&lt;/b&gt;")
    expect(controlPlane.setLabScanSettings).not.toHaveBeenCalled()
  })

  it("tests the form's settings on a photo without saving them, and needs the password", async () => {
    const { app, auth, controlPlane } = setup()
    const session = await passwordCookie(app, auth)
    const form = () => {
      const body = new FormData()
      body.set("aliases", "Лев. = Leucocytes (WBC)")
      body.set("instructions", "")
      body.set("reason", "")
      body.set("image", new File([new Uint8Array([0xff, 0xd8, 0xff, 0xd9])], "report.jpg", { type: "image/jpeg" }))
      return body
    }
    const noPassword = form()
    noPassword.set("password", "wrong password")
    const denied = await app.request("/status/control/external-ai/lab-scan/test", { method: "POST", headers: origin({ cookie: session }), body: noPassword })
    expect(denied.status).toBe(401)
    expect(controlPlane.testLabScan).not.toHaveBeenCalled()

    const body = form()
    body.set("password", "Initial password phrase1!")
    const tested = await app.request("/status/control/external-ai/lab-scan/test", { method: "POST", headers: origin({ cookie: session }), body })
    expect(tested.status).toBe(200)
    const html = await tested.text()
    expect(html).toContain('data-testid="lab-scan-test-result"')
    expect(html).toContain("34.57")
    expect(html).toContain("Лев. = Leucocytes (WBC)")
    expect(controlPlane.testLabScan).toHaveBeenCalledWith({
      aliases: [{ printed: "Лев.", test: "Leucocytes (WBC)" }], instructions: "",
      imageBase64: Buffer.from([0xff, 0xd8, 0xff, 0xd9]).toString("base64"), mimeType: "image/jpeg",
    })
    expect(controlPlane.setLabScanSettings).not.toHaveBeenCalled()
  })

  it("sends a replacement Mistral credential once and never redisplays it", async () => {
    const { app, auth, controlPlane } = setup()
    const session = await passwordCookie(app, auth)
    const credential = "mistral-secret-that-must-never-be-rendered"
    const response = await app.request("/status/control/external-ai/credential", {
      method: "POST",
      headers: origin({
        cookie: session,
        "content-type": "application/x-www-form-urlencoded",
      }),
      body: new URLSearchParams({
        credential,
        reason: "Rotate the approved provider credential",
        password: "Initial password phrase1!",
      }),
    })
    expect(response.status).toBe(200)
    expect(controlPlane.replaceExternalAiCredential).toHaveBeenCalledWith({
      credential,
      reason: "Rotate the approved provider credential",
    })
    const body = await response.text()
    expect(body).toContain('name="credential" type="password"')
    expect(body).not.toContain(credential)
  })

  it("requires exact confirmation and a reason before removing the credential", async () => {
    const { app, auth, controlPlane } = setup()
    const session = await passwordCookie(app, auth)
    const headers = origin({
      cookie: session,
      "content-type": "application/x-www-form-urlencoded",
    })
    const refused = await app.request("/status/control/external-ai/credential/remove", {
      method: "POST",
      headers,
      body: new URLSearchParams({
        confirmation: "REMOVE-SOMETHING-ELSE",
        reason: "Remove provider access from this hospital",
        password: "Initial password phrase1!",
      }),
    })
    expect(refused.status).toBe(400)
    expect(controlPlane.removeExternalAiCredential).not.toHaveBeenCalled()

    const accepted = await app.request("/status/control/external-ai/credential/remove", {
      method: "POST",
      headers,
      body: new URLSearchParams({
        confirmation: "REMOVE-MISTRAL-CREDENTIAL",
        reason: "Remove provider access from this hospital",
        password: "Initial password phrase1!",
      }),
    })
    expect(accepted.status).toBe(200)
    expect(controlPlane.removeExternalAiCredential)
      .toHaveBeenCalledWith("Remove provider access from this hospital")
  })

  it.each([
    ["EXTERNAL_AI_SEAL_KEY_UNAVAILABLE", "en", "The appliance key needed to protect the Mistral credential is unavailable."],
    ["EXTERNAL_AI_PROVIDER_NOT_CONFIGURED", "bg", "Запазете валидни данни за достъп до Mistral"],
  ])("maps %s to a bilingual 409 without changing state", async (code, locale, message) => {
    const { app, auth, controlPlane } = setup()
    controlPlane.setExternalAiPolicy = vi.fn(async () => {
      throw new ControlPlaneClientError(code)
    })
    const session = await passwordCookie(app, auth)
    const response = await app.request("/status/control/external-ai/policy", {
      method: "POST",
      headers: origin({
        cookie: `${session}; lospor_status_locale=${locale}`,
        "content-type": "application/x-www-form-urlencoded",
      }),
      body: new URLSearchParams({
        externalAiEnabled: "true",
        reason: "Approved hospital external AI policy",
        password: "Initial password phrase1!",
      }),
    })
    expect(response.status).toBe(409)
    expect(await response.text()).toContain(message)
  })
})

describe("code-list addresses", () => {
  it("answers an address without a password, and shows what is waiting", async () => {
    const { app, auth, controlPlane } = setup()
    const session = await passwordCookie(app, auth)
    const page = await app.request("/status/control/codes", { headers: { cookie: `${session}; lospor_status_locale=en` } })
    const html = await page.text()
    expect(html).toContain("http://vendor.bg/lists/proc")
    expect(html).toContain("Лапароскопска холецистектомия")
    expect(html).toContain("Routes: NHIS CL013 (EDQM)")

    const response = await app.request("/status/control/ehr-code-systems/answer", {
      method: "POST",
      headers: origin({ cookie: session, "content-type": "application/x-www-form-urlencoded" }),
      body: new URLSearchParams({ system: "http://vendor.bg/lists/proc", list: "KSMP" }),
    })
    expect(response.status).toBe(200)
    expect(controlPlane.answerEhrCodeSystem).toHaveBeenCalledWith({ system: "http://vendor.bg/lists/proc", list: "KSMP" })
  })

  it("takes an answer back with a blank list", async () => {
    const { app, auth, controlPlane } = setup()
    const session = await passwordCookie(app, auth)
    await app.request("/status/control/ehr-code-systems/answer", {
      method: "POST",
      headers: origin({ cookie: session, "content-type": "application/x-www-form-urlencoded" }),
      body: new URLSearchParams({ system: "http://vendor.bg/lists/route", list: "" }),
    })
    expect(controlPlane.answerEhrCodeSystem).toHaveBeenCalledWith({ system: "http://vendor.bg/lists/route", list: null })
  })

  it("refuses a list that does not exist", async () => {
    const { app, auth, controlPlane } = setup()
    const session = await passwordCookie(app, auth)
    const response = await app.request("/status/control/ehr-code-systems/answer", {
      method: "POST",
      headers: origin({ cookie: session, "content-type": "application/x-www-form-urlencoded" }),
      body: new URLSearchParams({ system: "http://vendor.bg/lists/proc", list: "SNOMED" }),
    })
    expect(response.status).toBe(400)
    expect(controlPlane.answerEhrCodeSystem).not.toHaveBeenCalled()
  })

  it("still refuses a cross-origin post", async () => {
    const { app, auth, controlPlane } = setup()
    const session = await passwordCookie(app, auth)
    const response = await app.request("/status/control/ehr-code-systems/answer", {
      method: "POST",
      headers: { cookie: session, origin: "https://elsewhere.example", "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ system: "http://vendor.bg/lists/proc", list: "KSMP" }),
    })
    expect(response.status).toBe(403)
    expect(controlPlane.answerEhrCodeSystem).not.toHaveBeenCalled()
  })
})

describe("the laboratory code map", () => {
  it("maps a code without asking for a password, and audits it", async () => {
    // Deliberately unlike the policies beside it. An operator answers dozens of
    // these in a sitting; a password per row leaves a site half-mapped, which
    // is worse than the risk, because a wrong mapping shows on the review
    // screen and is undone in a click.
    const { app, auth, controlPlane } = setup()
    const session = await passwordCookie(app, auth)
    const response = await app.request("/status/control/ehr-lab-codes/map", {
      method: "POST",
      headers: origin({
        cookie: `${session}; lospor_status_locale=en`,
        "content-type": "application/x-www-form-urlencoded",
      }),
      body: new URLSearchParams({
        system: "http://hospital.bg/labs",
        code: "ХГБ",
        test: "Haemoglobin (Hb)",
        assumedUnit: "",
      }),
    })

    expect(response.status).toBe(200)
    expect(controlPlane.mapEhrLabCode).toHaveBeenCalledWith({
      system: "http://hospital.bg/labs",
      code: "ХГБ",
      test: "Haemoglobin (Hb)",
      // Blank means "read the unit from each result", which is the ordinary
      // case; only a feed that sends no units at all fills this in.
      assumedUnit: null,
    })
  })

  it("carries an assumed unit through when a site states one", async () => {
    const { app, auth, controlPlane } = setup()
    const session = await passwordCookie(app, auth)
    await app.request("/status/control/ehr-lab-codes/map", {
      method: "POST",
      headers: origin({ cookie: session, "content-type": "application/x-www-form-urlencoded" }),
      body: new URLSearchParams({ system: "", code: "HGB", test: "Haemoglobin (Hb)", assumedUnit: "g/dL" }),
    })

    expect(controlPlane.mapEhrLabCode).toHaveBeenCalledWith({
      system: "", code: "HGB", test: "Haemoglobin (Hb)", assumedUnit: "g/dL",
    })
  })

  it("unmaps a code", async () => {
    const { app, auth, controlPlane } = setup()
    const session = await passwordCookie(app, auth)
    const response = await app.request("/status/control/ehr-lab-codes/unmap", {
      method: "POST",
      headers: origin({ cookie: session, "content-type": "application/x-www-form-urlencoded" }),
      body: new URLSearchParams({ system: "http://hospital.bg/labs", code: "ХГБ" }),
    })

    expect(response.status).toBe(200)
    expect(controlPlane.unmapEhrLabCode).toHaveBeenCalledWith({
      system: "http://hospital.bg/labs", code: "ХГБ",
    })
  })

  it("still refuses a cross-origin post", async () => {
    // Dropping the password prompt drops nothing else. Same origin, a real
    // password session and a bounded body all still apply.
    const { app, auth, controlPlane } = setup()
    const session = await passwordCookie(app, auth)
    const response = await app.request("/status/control/ehr-lab-codes/map", {
      method: "POST",
      headers: {
        cookie: session,
        origin: "https://elsewhere.example",
        "content-type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({ system: "", code: "HGB", test: "Haemoglobin (Hb)" }),
    })

    expect(response.status).toBe(403)
    expect(controlPlane.mapEhrLabCode).not.toHaveBeenCalled()
  })

  it("still refuses without a password session", async () => {
    const { app, controlPlane } = setup()
    const response = await app.request("/status/control/ehr-lab-codes/map", {
      method: "POST",
      headers: origin({ "content-type": "application/x-www-form-urlencoded" }),
      body: new URLSearchParams({ system: "", code: "HGB", test: "Haemoglobin (Hb)" }),
    })

    expect(response.status).toBe(200)
    expect(await response.text()).toContain("password")
    expect(controlPlane.mapEhrLabCode).not.toHaveBeenCalled()
  })
})

/**
 * The medication code map (1.4.16). The dropdown used to hold the first 500
 * Drug rows alphabetically, and nothing on a site that never ran the
 * terminology import, so a code could not be mapped to most drugs. Each code
 * now searches the whole medication list and maps to a list product.
 */
describe("the medication code map", () => {
  const withMedicationCode = (controlPlane: ControlPlanePort) => {
    vi.mocked(controlPlane.get).mockResolvedValue({
      ...VIEW,
      ehrMedicationCodes: {
        unmapped: [{
          system: "urn:bg:his:products", code: "994", reportedLabel: "Амлодипин 5",
          seenCount: 2, lastSeenAt: "2026-09-27T08:00:00.000Z", mappedAt: null,
          candidates: [{ ...AMLODIPINE, id: "drug-cl009:111", catalogId: "cl009:111", name: "Norvasc" }],
        }],
        mapped: [],
        drugs: [],
      },
    })
  }

  it("searches the list for one code and offers what it found, before the suggestions", async () => {
    const { app, auth, controlPlane } = setup()
    withMedicationCode(controlPlane)
    const session = await passwordCookie(app, auth)
    const response = await app.request("/status/control/codes?medicationSystem=urn%3Abg%3Ahis%3Aproducts&medicationCode=994&medicationSearch=amlo", {
      headers: { cookie: `${session}; lospor_status_locale=en` },
    })

    const html = await response.text()
    expect(controlPlane.searchMedications).toHaveBeenCalledWith("amlo")
    expect(html).toContain("1 found for “amlo”")
    expect(html).toContain("name='medicationSearch' minlength='2' maxlength='100' required value='amlo'")
    const select = html.slice(html.indexOf("name='catalogId'"))
    expect(select.indexOf("value='cl009:2208'")).toBeGreaterThan(0)
    expect(select.indexOf("value='cl009:2208'")).toBeLessThan(select.indexOf("value='cl009:111'"))
  })

  it("does not search for another code's form, or for one letter", async () => {
    const { app, auth, controlPlane } = setup()
    withMedicationCode(controlPlane)
    const session = await passwordCookie(app, auth)
    await app.request("/status/control/codes?medicationCode=994&medicationSearch=a", { headers: { cookie: session } })
    expect(controlPlane.searchMedications).not.toHaveBeenCalled()
    const html = await (await app.request("/status/control/codes?medicationCode=995&medicationSearch=amlo", { headers: { cookie: session } })).text()
    expect(html).not.toContain("value='cl009:2208'")
  })

  it("says so when the search fails, instead of showing no results", async () => {
    const { app, auth, controlPlane } = setup()
    withMedicationCode(controlPlane)
    vi.mocked(controlPlane.searchMedications).mockRejectedValue(new Error("down"))
    const session = await passwordCookie(app, auth)
    const query = "medicationSystem=urn%3Abg%3Ahis%3Aproducts&medicationCode=994&medicationSearch=amlo"
    const html = await (await app.request(`/status/control/codes?${query}`, {
      headers: { cookie: `${session}; lospor_status_locale=en` },
    })).text()
    expect(html).toContain("The search could not reach the hospital system.")
    // The legacy skin keeps the medication map, and its search, on the EHR page.
    const legacy = await (await app.request(`/status/control/ehr?${query}`, {
      headers: { cookie: `${session}; lospor_status_locale=en; lospor_status_skin=legacy` },
    })).text()
    expect(legacy).toContain("The search could not reach the hospital system.")
    expect(legacy).toContain("action='/status/control/ehr#medication-code-")
  })

  it("maps a code to a list product without a password", async () => {
    const { app, auth, controlPlane } = setup()
    const session = await passwordCookie(app, auth)
    const response = await app.request("/status/control/ehr-medication-codes/map", {
      method: "POST",
      headers: origin({ cookie: session, "content-type": "application/x-www-form-urlencoded" }),
      body: new URLSearchParams({ system: "urn:bg:his:products", code: "994", catalogId: "cl009:2208" }),
    })

    expect(response.status).toBe(200)
    expect(controlPlane.mapEhrMedicationCode).toHaveBeenCalledWith({
      system: "urn:bg:his:products", code: "994", catalogId: "cl009:2208",
    })
  })

  it("refuses anything that is not a list product", async () => {
    const { app, auth, controlPlane } = setup()
    const session = await passwordCookie(app, auth)
    for (const catalogId of ["drug-amlodipine", "cl009:22 08", "atc:C08CA01"]) {
      await app.request("/status/control/ehr-medication-codes/map", {
        method: "POST",
        headers: origin({ cookie: session, "content-type": "application/x-www-form-urlencoded" }),
        body: new URLSearchParams({ system: "", code: "994", catalogId }),
      })
    }
    expect(controlPlane.mapEhrMedicationCode).not.toHaveBeenCalled()
  })
})

/**
 * The integration screen, which until now did not exist.
 *
 * The endpoint route has been in the API since the transport was built and
 * nothing in Status ever called it, so a site could choose FHIR and store a
 * credential and then had nowhere to say where to send. That is also why the
 * policy could report itself ready with no endpoint: it was the only
 * reachable state.
 */
describe("configuring the EHR integration", () => {
  const fhirView = () => ({
    ...VIEW,
    ehrTransport: {
      ...VIEW.ehrTransport,
      transport: "FHIR" as const,
      endpoint: "https://fhir.hospital.example/r4",
      recordNumberSystem: null,
      nationalIdentifierSystem: null,
    },
  })

  it("offers the endpoint and both numberings once FHIR is chosen", async () => {
    const { app, auth, controlPlane } = setup()
    vi.mocked(controlPlane.get).mockResolvedValue(fhirView())
    const cookie = await passwordCookie(app, auth)
    const body = await (await app.request("/status/control/ehr", { headers: { cookie } })).text()

    expect(body).toContain("/status/control/ehr-transport/endpoint")
    expect(body).toContain("/status/control/ehr-transport/identifier-systems")
    expect(body).toContain("/status/control/ehr-transport/discover")
    // The address already configured is shown, not hidden: the first question
    // anyone reviewing an integration asks is where it sends.
    expect(body).toContain("https://fhir.hospital.example/r4")
  })

  // 1.5.0: what "Ask the server" returned is offered as a choice in both
  // fields, instead of a sentence the operator had to copy from by hand.
  it("offers the numberings the server returned in both fields", async () => {
    const { app, auth, controlPlane } = setup()
    vi.mocked(controlPlane.get).mockResolvedValue(fhirView())
    vi.mocked(controlPlane.discoverEhrTransport).mockResolvedValue({
      capabilities: null, patientFound: true, probeErrorCode: null,
      identifierSystems: ["urn:oid:1.2.3.4", "https://demo-bis.bg/fhir/sid/egn"],
    })
    const cookie = await passwordCookie(app, auth)

    const body = await (await app.request("/status/control/ehr-transport/discover", {
      method: "POST",
      headers: origin({ cookie, "content-type": "application/x-www-form-urlencoded" }),
      body: new URLSearchParams({ identifier: "71005", password: "Initial password phrase1!" }).toString(),
    })).text()

    expect(body).toContain("<datalist id=\"ehr-numberings\"><option value=\"urn:oid:1.2.3.4\"><option value=\"https://demo-bis.bg/fhir/sid/egn\"></datalist>")
    expect(body).toMatch(/name="recordNumberSystem" list="ehr-numberings"/)
    expect(body).toMatch(/name="nationalIdentifierSystem" list="ehr-numberings"/)
  })

  it("offers no list before the server has been asked", async () => {
    const { app, auth, controlPlane } = setup()
    vi.mocked(controlPlane.get).mockResolvedValue(fhirView())
    const cookie = await passwordCookie(app, auth)
    const body = await (await app.request("/status/control/ehr", { headers: { cookie } })).text()

    expect(body).not.toContain("ehr-numberings")
  })

  // A folder-drop site has no endpoint, no credential and no namespaces to
  // configure; showing the forms would be offering settings that do nothing.
  it("shows none of it for a watched folder", async () => {
    const { app, auth } = setup()
    const cookie = await passwordCookie(app, auth)
    const body = await (await app.request("/status/control/ehr", { headers: { cookie } })).text()

    expect(body).not.toContain("/status/control/ehr-transport/identifier-systems")
  })

  it("saves an endpoint through the private API", async () => {
    const { app, auth, controlPlane } = setup()
    vi.mocked(controlPlane.get).mockResolvedValue(fhirView())
    const cookie = await passwordCookie(app, auth)

    await app.request("/status/control/ehr-transport/endpoint", {
      method: "POST",
      headers: origin({ cookie, "content-type": "application/x-www-form-urlencoded" }),
      body: new URLSearchParams({
        endpoint: "https://fhir.hospital.example/r4",
        authMode: "OAUTH2_CLIENT_CREDENTIALS",
        tokenUrl: "https://auth.hospital.example/token",
        clientId: "lospor",
        scope: "system/Patient.read",
        reason: "Configuring the hospital integration endpoint",
        password: "Initial password phrase1!",
      }).toString(),
    })

    expect(vi.mocked(controlPlane.setEhrTransportEndpoint)).toHaveBeenCalledWith(
      expect.objectContaining({ endpoint: "https://fhir.hospital.example/r4", authMode: "OAUTH2_CLIENT_CREDENTIALS" }),
    )
  })

  /**
   * Clearing a numbering returns matches to unverified, so it is its own
   * deliberate act rather than something that happens by leaving a field
   * blank -- which is what an operator setting only the other one does.
   */
  it("distinguishes leaving a numbering alone from clearing it", async () => {
    const { app, auth, controlPlane } = setup()
    vi.mocked(controlPlane.get).mockResolvedValue(fhirView())
    const cookie = await passwordCookie(app, auth)

    await app.request("/status/control/ehr-transport/identifier-systems", {
      method: "POST",
      headers: origin({ cookie, "content-type": "application/x-www-form-urlencoded" }),
      body: new URLSearchParams({
        recordNumberSystem: "http://hospital.bg/iz",
        nationalIdentifierSystem: "",
        reason: "Recording the admission numbering after checking a real record",
        password: "Initial password phrase1!",
      }).toString(),
    })

    const call = vi.mocked(controlPlane.setEhrIdentifierSystems).mock.calls[0]?.[0]
    expect(call).toMatchObject({ recordNumberSystem: "http://hospital.bg/iz" })
    expect(call).not.toHaveProperty("nationalIdentifierSystem")
  })
})

describe("the watched folder (1.5.0)", () => {
  const health = {
    waiting: 2,
    oldestWaitingSeconds: 900,
    lastReadAt: "2026-10-04T09:00:00.000Z",
    last24h: { imported: 14, rejected: 1 },
    recentRejections: [{ file: "adm-77.json", reason: "unknown-identifier-type" as const, at: "2026-10-04T08:59:00.000Z" }],
  }
  const check = {
    file: "sample.json", outcome: "would-import" as const, reason: null, identifierType: "IZ" as const, sourceMessageId: "HIS-1",
    accepted: ["weightKg", "labResults"], ignored: [{ field: "clinicalMode", reason: "not-importable" }], unknownKeys: ["patientNmae"],
    labs: { received: 3, undated: 1, unmappedCodes: [{ system: "", code: "ХГБ-местен", display: "ХГБ-местен" }] },
  }
  const upload = (cookie: string, content = '{"identifier":"42"}', headers: Record<string, string> = {}) => {
    const form = new FormData()
    form.set("file", new File([content], "sample.json", { type: "application/json" }))
    return app.request("/status/control/ehr-transport/check-file", { method: "POST", headers: origin({ cookie, ...headers }), body: form })
  }
  let app: ReturnType<typeof setup>["app"]

  it("shows how the folder is doing, with each refusal in the operator's words", async () => {
    const setupResult = setup()
    app = setupResult.app
    vi.mocked(setupResult.controlPlane.get).mockResolvedValue({ ...VIEW, ehrFolder: health } as never)
    const cookie = await passwordCookie(app, setupResult.auth)
    const body = await (await app.request("/status/control/ehr", { headers: { cookie } })).text()

    expect(body).toContain("<b>Чакащи файлове</b>2")
    expect(body).toContain("14 приети за преглед, 1 отказани")
    expect(body).toContain("<code>adm-77.json</code> — identifierType не е нито IZ, нито EGN")
    expect(body).toContain("Файл чака над 10 минути")
    expect(body).toContain('action="/status/control/ehr-transport/check-file" enctype="multipart/form-data"')
  })

  it("offers no folder card on a FHIR site", async () => {
    const setupResult = setup()
    vi.mocked(setupResult.controlPlane.get).mockResolvedValue({ ...VIEW, ehrTransport: { ...VIEW.ehrTransport, transport: "FHIR" }, ehrFolder: null } as never)
    const cookie = await passwordCookie(setupResult.app, setupResult.auth)
    const body = await (await setupResult.app.request("/status/control/ehr", { headers: { cookie } })).text()
    expect(body).not.toContain("/status/control/ehr-transport/check-file")
  })

  it("checks an uploaded file through the API and shows what the inbox would do", async () => {
    const setupResult = setup()
    app = setupResult.app
    vi.mocked(setupResult.controlPlane.checkEhrFile).mockResolvedValue(check)
    const cookie = await passwordCookie(app, setupResult.auth)
    const response = await upload(cookie)
    const body = await response.text()

    expect(response.status).toBe(200)
    expect(setupResult.controlPlane.checkEhrFile).toHaveBeenCalledWith({ content: '{"identifier":"42"}', file: "sample.json" })
    expect(body).toContain("Този файл ще бъде приет за преглед от лекар.")
    expect(body).toContain("<code>weightKg</code>, <code>labResults</code>")
    expect(body).toContain("<code>clinicalMode</code> — поле, което форматът не приема")
    expect(body).toContain("<code>patientNmae</code>")
    expect(body).toContain("ХГБ-местен")
  })

  it("says why a file would be refused", async () => {
    const setupResult = setup()
    app = setupResult.app
    vi.mocked(setupResult.controlPlane.checkEhrFile).mockResolvedValue({ ...check, outcome: "rejected", reason: "no-identifier", accepted: [] })
    const cookie = await passwordCookie(app, setupResult.auth)
    expect(await (await upload(cookie)).text()).toContain("Този файл ще бъде отказан: няма идентификатор на пациента.")
  })

  it("checks nothing for another origin, a recovery session, an empty file or one over a megabyte", async () => {
    const setupResult = setup()
    app = setupResult.app
    const cookie = await passwordCookie(app, setupResult.auth)
    const form = new FormData()
    form.set("file", new File(["{}"], "a.json"))
    expect((await app.request("/status/control/ehr-transport/check-file", { method: "POST", headers: { cookie, origin: "https://evil.example" }, body: form })).status).toBe(403)
    expect((await upload(await recoveryCookie(app, setupResult.auth))).status).toBe(403)
    expect((await upload(cookie, "   ")).status).toBe(400)
    expect((await upload(cookie, "x".repeat(1024 * 1024 + 1))).status).toBe(413)
    expect(setupResult.controlPlane.checkEhrFile).not.toHaveBeenCalled()
  })
})

describe("asking the hospital system over the folder (1.5.0)", () => {
  it("shows the switch off by default, and switches it on with a reason and the password", async () => {
    const { app, auth, controlPlane } = setup()
    const cookie = await passwordCookie(app, auth)
    const page = await (await app.request("/status/control/ehr", { headers: { cookie } })).text()
    expect(page).toContain("<b>Заявки</b>изключени")
    expect(page).toContain('<input type="hidden" name="enabled" value="true">')

    const response = await app.request("/status/control/ehr-transport/folder-requests", {
      method: "POST",
      headers: origin({ cookie, "content-type": "application/x-www-form-urlencoded" }),
      body: new URLSearchParams({ enabled: "true", reason: "Vendor answers request files", password: "Initial password phrase1!" }).toString(),
    })
    expect(response.status).toBe(200)
    expect(controlPlane.setEhrFolderRequests).toHaveBeenCalledWith({ enabled: true, reason: "Vendor answers request files" })
  })

  it("offers to stop once it is on", async () => {
    const { app, auth, controlPlane } = setup()
    vi.mocked(controlPlane.get).mockResolvedValue({ ...VIEW, ehrTransport: { ...VIEW.ehrTransport, folderRequestsEnabled: true } } as never)
    const cookie = await passwordCookie(app, auth)
    const page = await (await app.request("/status/control/ehr", { headers: { cookie } })).text()
    expect(page).toContain("<b>Заявки</b>включени")
    expect(page).toContain('<input type="hidden" name="enabled" value="false">')
  })

  it("changes nothing without the password", async () => {
    const { app, auth, controlPlane } = setup()
    const cookie = await passwordCookie(app, auth)
    await app.request("/status/control/ehr-transport/folder-requests", {
      method: "POST",
      headers: origin({ cookie, "content-type": "application/x-www-form-urlencoded" }),
      body: new URLSearchParams({ enabled: "true", reason: "Vendor answers request files", password: "wrong" }).toString(),
    })
    expect(controlPlane.setEhrFolderRequests).not.toHaveBeenCalled()
  })
})

describe("the preop summary and consent (1.6.0)", () => {
  const sha = (character: string) => character.repeat(64)
  const documents = {
    summaryEnabled: true,
    consentEnabled: false,
    layout: "C",
    updatedAt: "2026-10-16T08:00:00.000Z",
    templates: {
      ADULT: { version: 2, title: "Съгласие за възрастни", body: "## Обща анестезия\n\nТекст на болницата.", sha256: sha("a") },
      PEDIATRIC: { version: 0, title: "Съгласие за деца", body: "Вграден текст.", sha256: sha("b") },
    },
    bundled: {
      ADULT: { title: "Вградено за възрастни", body: "Вграден текст." },
      PEDIATRIC: { title: "Вградено за деца", body: "Вграден текст." },
    },
    history: {
      ADULT: [
        { version: 2, title: "Съгласие за възрастни", sha256: sha("a"), createdAt: "2026-10-16T08:00:00.000Z", changeReason: "Нов текст от юристите" },
        { version: 1, title: "Съгласие за възрастни", sha256: sha("c"), createdAt: "2026-10-15T08:00:00.000Z", changeReason: null },
        { version: 0, title: "Вградено", sha256: sha("d"), createdAt: null, changeReason: null },
      ],
      PEDIATRIC: [{ version: 0, title: "Вградено", sha256: sha("b"), createdAt: null, changeReason: null }],
    },
  }
  const withDocuments = () => ({ ...VIEW, preoperative: { ...VIEW.preoperative, documents } })

  it("shows the switches, each population's text and its versions", async () => {
    const { app, auth, controlPlane } = setup()
    vi.mocked(controlPlane.get).mockResolvedValue(withDocuments() as never)
    const cookie = await passwordCookie(app, auth)
    const html = await (await app.request("/status/control/preop/documents", { headers: { cookie } })).text()
    expect(html).toContain('action="/status/control/preop-documents#preop-documents"')
    expect(html).toMatch(/name="summaryEnabled" value="true" checked/)
    expect(html).not.toMatch(/name="consentEnabled" value="true" checked/)
    expect(html).toContain("## Обща анестезия")
    expect(html).toContain("Нов текст от юристите")
    expect(html).toContain('data-testid="consent-history-PEDIATRIC"')
    // The layout chosen, among all five, each explained; and the technique tags in the help.
    expect(html).toMatch(/name="layout" value="C" checked/)
    expect(html.match(/name="layout" value="[A-E]"/g)).toHaveLength(5)
    expect(html).toContain("[general]")
  })

  it("saves the layout chosen, and B for anything else", async () => {
    const { app, auth, controlPlane } = setup()
    const cookie = await passwordCookie(app, auth)
    for (const layout of ["E", "Z"]) {
      await app.request("/status/control/preop-documents", {
        method: "POST",
        headers: origin({ cookie, "content-type": "application/x-www-form-urlencoded" }),
        body: new URLSearchParams({ summaryEnabled: "true", consentEnabled: "true", layout, reason: "Hospital copy for parents", password: "Initial password phrase1!" }).toString(),
      })
    }
    expect(vi.mocked(controlPlane.updatePreopDocuments).mock.calls.map(([input]) => input.layout)).toEqual(["E", "B"])
  })

  it("shows nothing for an API that predates it", async () => {
    const { app, auth } = setup()
    const cookie = await passwordCookie(app, auth)
    const html = await (await app.request("/status/control/preop/documents", { headers: { cookie } })).text()
    expect(html).not.toContain("/status/control/preop-documents")
  })

  it("keeps the consent off while the summary is off", async () => {
    const { app, auth, controlPlane } = setup()
    const cookie = await passwordCookie(app, auth)
    const response = await app.request("/status/control/preop-documents", {
      method: "POST",
      headers: origin({ cookie, "content-type": "application/x-www-form-urlencoded" }),
      body: new URLSearchParams({ consentEnabled: "true", reason: "Consent without the summary", password: "Initial password phrase1!" }).toString(),
    })
    expect(response.status).toBe(200)
    expect(controlPlane.updatePreopDocuments).toHaveBeenCalledWith({ summaryEnabled: false, consentEnabled: false, layout: "B", reason: "Consent without the summary" })
  })

  it("saves a long Bulgarian text, which is far over the usual form size", async () => {
    const { app, auth, controlPlane } = setup()
    const cookie = await passwordCookie(app, auth)
    const body = "## Обща анестезия\n\n" + "Възможни усложнения са болка и гадене. ".repeat(300)
    const form = new URLSearchParams({ population: "PEDIATRIC", title: "Съгласие за деца", body, reason: "Текстът на болницата", password: "Initial password phrase1!" }).toString()
    expect(form.length).toBeGreaterThan(16_384)
    const response = await app.request("/status/control/consent-template", {
      method: "POST",
      headers: origin({ cookie, "content-type": "application/x-www-form-urlencoded", "content-length": String(Buffer.byteLength(form)) }),
      body: form,
    })
    expect(response.status).toBe(200)
    expect(controlPlane.saveConsentTemplate).toHaveBeenCalledWith({ population: "PEDIATRIC", title: "Съгласие за деца", body: body.trim(), reason: "Текстът на болницата" })
  })

  it("saves nothing without the password, or for an unknown population", async () => {
    const { app, auth, controlPlane } = setup()
    const cookie = await passwordCookie(app, auth)
    for (const fields of [
      { population: "ADULT", title: "T", body: "Текст", reason: "A reason long enough", password: "wrong" },
      { population: "NEONATE", title: "T", body: "Текст", reason: "A reason long enough", password: "Initial password phrase1!" },
    ]) {
      await app.request("/status/control/consent-template", {
        method: "POST",
        headers: origin({ cookie, "content-type": "application/x-www-form-urlencoded" }),
        body: new URLSearchParams(fields).toString(),
      })
    }
    expect(controlPlane.saveConsentTemplate).not.toHaveBeenCalled()
  })
})

describe("the preoperative and postoperative form sections (1.7.0)", () => {
  const withSections = (): ControlPlaneView => ({
    ...VIEW,
    preoperative: { ...VIEW.preoperative, administration: { ...VIEW.preoperative.administration!, sections: preopSectionsFixture() } },
  })

  it("gives the postop form a page of its own and the preop form its tabs", async () => {
    const { app, auth, controlPlane } = setup()
    vi.spyOn(controlPlane, "get").mockResolvedValue(withSections())
    const cookie = await passwordCookie(app, auth)
    const postop = await (await app.request("/status/control/postop", { headers: { cookie } })).text()
    expect(postop).toContain('name="section_POSTOP_PAIN"')
    expect(postop).toContain('data-testid="finalise-requirements"')
    const sections = await (await app.request("/status/control/preop/sections", { headers: { cookie } })).text()
    expect(sections).toContain('name="section_MEDICAL_HISTORY"')
    expect(sections).toContain('href="/status/control/preop/orders"')
    const orders = await (await app.request("/status/control/preop/orders", { headers: { cookie } })).text()
    expect(orders).toContain('name="newLabelEn"')
    expect(orders).toContain('name="spec_1001"')
  })

  it("sends the whole configuration with the postop switches changed, after the password", async () => {
    const { app, auth, controlPlane } = setup()
    vi.spyOn(controlPlane, "get").mockResolvedValue(withSections())
    const cookie = await passwordCookie(app, auth)
    const response = await app.request("/status/control/preop-sections", {
      method: "POST",
      headers: origin({ cookie, "content-type": "application/x-www-form-urlencoded" }),
      body: new URLSearchParams({
        part: "postop",
        population: "PEDIATRIC",
        section_POSTOP_RECOVERY_VITALS: "true",
        section_POSTOP_PAIN: "true",
        reason: "PONV is recorded on the ward chart",
        password: "Initial password phrase1!",
      }),
    })
    expect(response.status).toBe(200)
    expect(controlPlane.updatePreopSections).toHaveBeenCalledWith(expect.objectContaining({
      population: "PEDIATRIC",
      reason: "PONV is recorded on the ward chart",
      sections: expect.objectContaining({ POSTOP_PONV: false, POSTOP_DELIRIUM: false, POSTOP_PAIN: true, MEDICAL_HISTORY: true }),
      consultSpecialtyKeys: ["1001"],
    }))
    // It stays on the postop page.
    expect(await response.text()).toContain('name="section_POSTOP_PAIN"')
  })

  it("names the API's refusal", async () => {
    const { app, auth, controlPlane } = setup()
    vi.spyOn(controlPlane, "get").mockResolvedValue(withSections())
    vi.spyOn(controlPlane, "updatePreopSections").mockRejectedValue(new ControlPlaneClientError("MEDICATION_INSTRUCTIONS_NEED_CURRENT_MEDICATIONS"))
    const cookie = await passwordCookie(app, auth)
    const response = await app.request("/status/control/preop-sections", {
      method: "POST",
      headers: origin({ cookie, "content-type": "application/x-www-form-urlencoded" }),
      body: new URLSearchParams({ part: "sections", population: "ADULT", section_MEDICATION_INSTRUCTIONS: "true", reason: "Medication rows without the list", password: "Initial password phrase1!" }),
    })
    expect(await response.text()).toContain("Указанията за медикаментите посочват лекарства от приеманите медикаменти")
  })
})

describe("the drug colours (10.0.0)", () => {
  const withColors = (): ControlPlaneView => ({ ...VIEW, drugColors: drugColorsFixture() })

  it("has a page of its own, with a search and an editor reached by plain links", async () => {
    const { app, auth, controlPlane } = setup()
    vi.spyOn(controlPlane, "get").mockResolvedValue(withColors())
    const cookie = await passwordCookie(app, auth)
    const page = await (await app.request("/status/control/drug-colors?locale=en", { headers: { cookie } })).text()
    expect(page).toContain("Opioid analgesics")
    expect(page).toContain("/status/control/drug-colors?edit=DRUG%3AFentanyl")
    const editing = await (await app.request("/status/control/drug-colors?q=fent&edit=DRUG%3AFentanyl", { headers: { cookie } })).text()
    expect(editing).toContain('data-testid="drug-color-editor"')
    expect(editing).toContain('data-testid="drug-color-results"')
  })

  it("saves one colour without asking for the password each time, and names a refusal", async () => {
    const { app, auth, controlPlane } = setup()
    vi.spyOn(controlPlane, "get").mockResolvedValue(withColors())
    const cookie = await passwordCookie(app, auth)
    const save = (fields: Record<string, string>) => app.request("/status/control/drug-colors", {
      method: "POST",
      headers: origin({ cookie, "content-type": "application/x-www-form-urlencoded" }),
      body: new URLSearchParams(fields).toString(),
    })
    const response = await save({ scope: "DRUG", name: "Fentanyl", choice: "#ec4899" })
    expect(response.status).toBe(200)
    expect(controlPlane.updateDrugColor).toHaveBeenCalledWith({ scope: "DRUG", name: "Fentanyl", color: "#ec4899" })
    const refused = await save({ scope: "DRUG", name: "Fentanyl", choice: "custom", custom: "not a colour" })
    expect(refused.status).toBe(400)
    expect(controlPlane.updateDrugColor).toHaveBeenCalledTimes(1)
  })
})

describe("the operating theatres (10.0.0)", () => {
  const withTheatres = (): ControlPlaneView => ({ ...VIEW, operatingTheatres: { enabled: false, theatres: [{ id: "t1", name: "Зала 1", active: true, sortOrder: 0, caseCount: 0 }] } })
  const post = (app: ReturnType<typeof setup>["app"], cookie: string, path: string, fields: Record<string, string>) => app.request(path, {
    method: "POST",
    headers: origin({ cookie, "content-type": "application/x-www-form-urlencoded" }),
    body: new URLSearchParams(fields).toString(),
  })

  it("has a page of its own under the clinical setup", async () => {
    const { app, auth, controlPlane } = setup()
    vi.spyOn(controlPlane, "get").mockResolvedValue(withTheatres())
    const cookie = await passwordCookie(app, auth)
    const page = await (await app.request("/status/control/theatres", { headers: { cookie } })).text()
    expect(page).toContain('data-testid="theatres-policy"')
    expect(page).toContain('value="Зала 1"')
  })

  it("switches them on only with the password and a reason", async () => {
    const { app, auth, controlPlane } = setup()
    vi.spyOn(controlPlane, "get").mockResolvedValue(withTheatres())
    const cookie = await passwordCookie(app, auth)
    await post(app, cookie, "/status/control/operating-theatres/policy", { enabled: "true", reason: "Theatre lists from Monday" })
    expect(controlPlane.changeOperatingTheatres).not.toHaveBeenCalled()
    await post(app, cookie, "/status/control/operating-theatres/policy", { enabled: "true", reason: "Theatre lists from Monday", password: "Initial password phrase1!" })
    expect(controlPlane.changeOperatingTheatres).toHaveBeenCalledWith({ action: "policy", enabled: true, reason: "Theatre lists from Monday" })
  })

  it("adds and renames theatres without the password each time, and names a refusal", async () => {
    const { app, auth, controlPlane } = setup()
    vi.spyOn(controlPlane, "get").mockResolvedValue(withTheatres())
    const cookie = await passwordCookie(app, auth)
    expect((await post(app, cookie, "/status/control/operating-theatres", { action: "add", name: "Зала 2" })).status).toBe(200)
    expect(controlPlane.changeOperatingTheatres).toHaveBeenCalledWith({ action: "add", name: "Зала 2" })
    vi.spyOn(controlPlane, "changeOperatingTheatres").mockRejectedValue(new ControlPlaneClientError("THEATRE_NAME_TAKEN"))
    const refused = await post(app, cookie, "/status/control/operating-theatres", { action: "rename", id: "t1", name: "Зала 2" })
    expect(await refused.text()).toContain("Действаща зала вече има това име")
  })

  // A save answers on the form's own address, which no menu knows: the group's
  // submenu disappeared right after "saved", and the page lost its place in
  // the menus (1.11.0).
  it("keeps the menus on this page after a save", async () => {
    const { app, auth, controlPlane } = setup()
    vi.spyOn(controlPlane, "get").mockResolvedValue(withTheatres())
    const cookie = await passwordCookie(app, auth)
    const saved = await (await post(app, cookie, "/status/control/operating-theatres", { action: "add", name: "Зала 2" })).text()
    expect(saved).toMatch(/<nav class="chips"[^>]*>.*<a href="\/status\/control\/theatres" aria-current="page">/)
    expect(saved).toMatch(/<a href="\/status\/control\/preop"[^>]*>/)
  })
})

describe("the preoperative form's menus after a save (1.11.0)", () => {
  it("keeps the clinical submenu and the form's own tabs", async () => {
    const { app, auth, controlPlane } = setup()
    const cookie = await passwordCookie(app, auth)
    const saved = await (await app.request("/status/control/preop-sections", {
      method: "POST",
      headers: origin({ cookie, "content-type": "application/x-www-form-urlencoded" }),
      body: new URLSearchParams({ part: "sections", population: "ADULT", reason: "Ward agreed the change", password: "Initial password phrase1!" }).toString(),
    })).text()
    expect(controlPlane).toBeDefined()
    expect(saved).toMatch(/<nav class="chips"[^>]*>.*<a href="\/status\/control\/preop" aria-current="page">/)
  })
})

describe("the Legacy skin keeps up with the modern ones", () => {
  it("links to every hospital-control page the modern navigation offers", async () => {
    const { app, auth } = setup()
    const cookie = await passwordCookie(app, auth)
    const legacy = await app.request("/status/control", { headers: { cookie: `${cookie}; lospor_status_skin=legacy` } })
    const html = await legacy.text()
    // A page added to the modern navigation must be reachable here too, or it is a page one skin cannot open.
    const modern = NAV_GROUPS.flatMap(group => group.items.flatMap(item => [item.path, ...(item.also ?? [])]))
      .filter(path => path.startsWith("/status/control/"))
    expect(modern.length).toBeGreaterThan(10)
    const missing = modern.filter(path => !html.includes(`href="${path}"`))
    // Pages that are tabs of another page (the preop tabs) are reached through that page's own tabs.
    // The SPS page's Unusual readings tab is the same: its link is on the SPS page, checked below.
    const tabs = ["/status/control/quick-login/tablets", "/status/control/preop/sections", "/status/control/preop/orders", "/status/control/preop/documents", "/status/control/intraop/readings", "/status/control/intraop/acceptance", "/status/control/intraop/cards"]
    // Codes, patient identification and Central are sections of Legacy's Hospital system and Research pages (checked above).
    const folded = ["/status/control/codes", "/status/control/identity", "/status/control/central"]
    expect(missing.filter(path => !tabs.includes(path) && !folded.includes(path))).toEqual([])
  })
})

describe("the SPS settings (10.2.0)", () => {
  it("has a page and saves only with the password and a reason", async () => {
    const { app, auth, controlPlane } = setup()
    vi.spyOn(controlPlane, "get").mockResolvedValue({ ...VIEW, intraopAutomation: intraopFixture() })
    const cookie = await passwordCookie(app, auth)
    expect(await (await app.request("/status/control/intraop", { headers: { cookie } })).text()).toContain('data-testid="intraop-form"')
    const fields = {
      enabled: "true", group_timers: "true", vitalsEnabled: "true", minCases: "100", vial_20: "true", vial_250: "true",
      tail_INFANT_hr_low: "0.5", tail_INFANT_hr_high: "0.5", tail_INFANT_sbp_low: "0.5", tail_INFANT_sbp_high: "0.5",
      tail_ADULT_hr_low: "0.5", tail_ADULT_hr_high: "0.5", tail_ADULT_sbp_low: "0.5", tail_ADULT_sbp_high: "0.5",
      reason: "Agreed at the department meeting",
    }
    const post = (extra: Record<string, string>) => app.request("/status/control/intraop", {
      method: "POST",
      headers: origin({ cookie, "content-type": "application/x-www-form-urlencoded" }),
      body: new URLSearchParams({ ...fields, ...extra }).toString(),
    })
    await post({})
    expect(controlPlane.updateIntraopAutomation).not.toHaveBeenCalled()
    await post({ password: "Initial password phrase1!" })
    expect(controlPlane.updateIntraopAutomation).toHaveBeenCalledWith(expect.objectContaining({
      enabled: true, dantroleneVialsMg: [20, 250], reason: "Agreed at the department meeting",
    }))
  })
})

describe("the Unusual readings tab of the SPS page (10.2.0)", () => {
  const SKINS = ["maphub", "sidebar", "inbox", "index", "console", "legacy"]

  it("is a tab in every skin, not a menu entry, and is read only when it is open", async () => {
    const { app, auth, controlPlane } = setup()
    vi.spyOn(controlPlane, "get").mockResolvedValue({ ...VIEW, intraopAutomation: intraopFixture() })
    const readings = vi.spyOn(controlPlane, "intraopReadings").mockResolvedValue(readingsFixture())
    const cookie = await passwordCookie(app, auth)
    const page = async (path: string, skin: string) => (await app.request(path, { headers: { cookie: `${cookie}; lospor_status_skin=${skin}` } })).text()
    for (const skin of SKINS) {
      // The Switches tab points at it; the tab itself has the form and the script.
      expect(await page("/status/control/intraop", skin), skin).toContain('href="/status/control/intraop/readings"')
      expect(readings, skin).not.toHaveBeenCalled()
      const tab = await page("/status/control/intraop/readings", skin)
      expect(tab, skin).toContain('data-testid="readings-form"')
      expect(tab, skin).toContain('src="/status/unusual-readings.js"')
      expect(tab, skin).toContain('name="tail_ADULT_hr_low"')
      // No menu lists it: the overview carries the navigation of every skin.
      expect(await page("/status/", skin), skin).not.toContain("/status/control/intraop/readings")
      readings.mockClear()
    }
  })

  it("serves its script as a script of its own, since inline ones are blocked", async () => {
    const { app } = setup()
    const response = await app.request("/status/unusual-readings.js")
    expect(response.status).toBe(200)
    expect(response.headers.get("content-type")).toContain("text/javascript")
    const body = await response.text()
    expect(body).toContain("function impactOf")
    expect(body).toContain("ur-data")
  })

  it("saves the limits and the minimum only with the password and a reason, and leaves every switch as it was", async () => {
    const { app, auth, controlPlane } = setup()
    vi.spyOn(controlPlane, "get").mockResolvedValue({ ...VIEW, intraopAutomation: intraopFixture() })
    vi.spyOn(controlPlane, "intraopReadings").mockResolvedValue(readingsFixture())
    const cookie = await passwordCookie(app, auth)
    const fields = {
      minCases: "150",
      tail_INFANT_hr_low: "1", tail_INFANT_hr_high: "0.5", tail_INFANT_sbp_low: "0.5", tail_INFANT_sbp_high: "0.5",
      tail_ADULT_hr_low: "0.25", tail_ADULT_hr_high: "5", tail_ADULT_sbp_low: "0.5", tail_ADULT_sbp_high: "0.5",
      reason: "Agreed at the department meeting",
    }
    const submit = (extra: Record<string, string>) => app.request("/status/control/intraop/readings", {
      method: "POST",
      headers: origin({ cookie, "content-type": "application/x-www-form-urlencoded" }),
      body: new URLSearchParams({ ...fields, ...extra }).toString(),
    })
    await submit({})
    expect(controlPlane.updateIntraopAutomation).not.toHaveBeenCalled()
    const saved = await submit({ password: "Initial password phrase1!" })
    expect(controlPlane.updateIntraopAutomation).toHaveBeenCalledWith(expect.objectContaining({
      // The groups, the lines switched off and the vials are the ones in force; the form never sent them.
      enabled: true, groups: intraopFixture().config.groups, disabled: ["card:Hypertension"], dantroleneVialsMg: [20, 250],
      vitalQuestions: expect.objectContaining({ minCases: 150 }),
      reason: "Agreed at the department meeting",
    }))
    // It comes back to the same tab, with the notice.
    expect(await saved.text()).toContain('data-testid="readings-form"')
  })
})

describe("the unit indicators settings (10.0.0)", () => {
  it("has a page and saves only with the password and a reason", async () => {
    const { app, auth, controlPlane } = setup()
    vi.spyOn(controlPlane, "get").mockResolvedValue({ ...VIEW, indicators: indicatorsFixture() })
    const cookie = await passwordCookie(app, auth)
    expect(await (await app.request("/status/control/indicators", { headers: { cookie } })).text()).toContain('data-testid="indicators-form"')
    const fields = { map_INFANT: "", sbp_INFANT: "70", map_ADULT: "65", sbp_ADULT: "", spo2Below: "90", tempBelow: "36", painAbove: "3", paedAtLeast: "10", namedClinicians: "true", reason: "Agreed at the department meeting" }
    const post = (extra: Record<string, string>) => app.request("/status/control/indicators", {
      method: "POST",
      headers: origin({ cookie, "content-type": "application/x-www-form-urlencoded" }),
      body: new URLSearchParams({ ...fields, ...extra }).toString(),
    })
    await post({})
    expect(controlPlane.updateIndicators).not.toHaveBeenCalled()
    await post({ password: "Initial password phrase1!" })
    expect(controlPlane.updateIndicators).toHaveBeenCalledWith(expect.objectContaining({ namedClinicians: true, reason: "Agreed at the department meeting" }))
  })
})

describe("the Acceptance trend tab of the SPS page (10.3.0)", () => {
  it("is a tab in every skin, not a menu entry, and is read only when it is open", async () => {
    const { app, auth, controlPlane } = setup()
    vi.spyOn(controlPlane, "get").mockResolvedValue({ ...VIEW, intraopAutomation: intraopFixture() })
    const trend = vi.spyOn(controlPlane, "intraopAcceptance").mockResolvedValue(acceptanceFixture())
    const cookie = await passwordCookie(app, auth)
    const page = async (path: string, skin: string) => (await app.request(path, { headers: { cookie: `${cookie}; lospor_status_skin=${skin}; lospor_status_locale=en` } })).text()
    for (const skin of ["maphub", "sidebar", "inbox", "index", "console", "legacy"]) {
      expect(await page("/status/control/intraop", skin), skin).toContain('href="/status/control/intraop/acceptance"')
      expect(trend, skin).not.toHaveBeenCalled()
      expect(await page("/status/control/intraop/acceptance", skin), skin).toContain('data-testid="trend-table"')
      expect(await page("/status/", skin), skin).not.toContain("/status/control/intraop/acceptance")
      trend.mockClear()
    }
  })
})

describe("the Change history page (10.3.0)", () => {
  it("is one row in every skin's menu, reads the audit rows, and keeps the filter", async () => {
    const { app, auth, controlPlane } = setup()
    const history = vi.spyOn(controlPlane, "auditHistory").mockResolvedValue(historyFixture())
    const cookie = await passwordCookie(app, auth)
    const page = async (path: string, skin: string) => (await app.request(path, { headers: { cookie: `${cookie}; lospor_status_skin=${skin}; lospor_status_locale=en` } })).text()
    for (const skin of ["maphub", "sidebar", "inbox", "index", "console", "legacy"]) {
      const html = await page("/status/control/history?category=SECURITY&page=1", skin)
      expect(html, skin).toContain('data-testid="history-table"')
      expect(history).toHaveBeenLastCalledWith({ page: 1, category: "SECURITY", action: "" })
      expect(await page("/status/control/clinical", skin), skin).not.toContain('data-testid="history-table"')
    }
    // Every skin but Legacy (which has no menu) lists it once among the pages.
    for (const skin of ["maphub", "sidebar", "index", "console"]) {
      expect(await page("/status/control/history", skin), skin).toContain('href="/status/control/history"')
    }
  })

  it("is not read for any other page", async () => {
    const { app, auth, controlPlane } = setup()
    const history = vi.spyOn(controlPlane, "auditHistory").mockResolvedValue(historyFixture())
    const cookie = await passwordCookie(app, auth)
    await app.request("/status/control/identity", { headers: { cookie } })
    expect(history).not.toHaveBeenCalled()
  })
})

describe("the Card preview tab of the SPS page (10.3.0)", () => {
  it("is a tab in every skin, not a menu entry, and is read only when it is open", async () => {
    const { app, auth, controlPlane } = setup()
    vi.spyOn(controlPlane, "get").mockResolvedValue({ ...VIEW, intraopAutomation: intraopFixture() })
    const preview = vi.spyOn(controlPlane, "cardPreview").mockResolvedValue(cardPreviewFixture())
    const cookie = await passwordCookie(app, auth)
    const page = async (path: string, skin: string) => (await app.request(path, { headers: { cookie: `${cookie}; lospor_status_skin=${skin}; lospor_status_locale=en` } })).text()
    for (const skin of ["maphub", "sidebar", "inbox", "index", "console", "legacy"]) {
      expect(await page("/status/control/intraop", skin), skin).toContain('href="/status/control/intraop/cards"')
      expect(preview, skin).not.toHaveBeenCalled()
      expect(await page("/status/control/intraop/cards?complication=Hypotension&patient=child", skin), skin).toContain('data-testid="card-preview-form"')
      expect(preview).toHaveBeenLastCalledWith({ complication: "Hypotension", patient: "child" })
      expect(await page("/status/", skin), skin).not.toContain("/status/control/intraop/cards")
      preview.mockClear()
    }
  })
})

// 1.11.0 moved the hospital's name and logo, and colleagues' case access, to
// pages of their own, and opened the preop form on its sections. Every skin,
// Legacy included, must still reach every control, and a save must come back
// to the page it was made on.
describe("the 1.11.0 pages in every skin", () => {
  const skins = ["maphub", "sidebar", "inbox", "index", "console", "legacy"] as const
  const pages: Record<string, string[]> = {
    "/status/control/hospital": ['action="/status/control/hospital-name"', 'data-testid="hospital-logo-control"'],
    "/status/control/case-access": ['action="/status/control/case-visibility"'],
    "/status/control/quick-login": ['data-testid="quick-login-policy"'],
    "/status/control/quick-login/tablets": ['data-testid="quick-login-add"'],
    "/status/control/editing-cues": ['data-testid="editing-cues-policy"'],
    "/status/control/preop/questions": ["data-preop-order-row", 'action="/status/control/preop-profile'],
    "/status/control/preop": ['href="/status/control/preop/questions"'],
    "/status/control/clinical": ['action="/status/control/guidance"'],
  }

  it("shows every moved control, in every skin", async () => {
    const { app, auth } = setup()
    const cookie = await passwordCookie(app, auth)
    for (const skin of skins) {
      for (const [path, markers] of Object.entries(pages)) {
        const html = await (await app.request(path, { headers: { cookie: `${cookie}; lospor_status_skin=${skin}` } })).text()
        for (const marker of markers) expect(html, `${skin} ${path}`).toContain(marker)
      }
    }
  })

  it("lists the new pages in the Legacy control menu", async () => {
    const { app, auth } = setup()
    const cookie = await passwordCookie(app, auth)
    const html = await (await app.request("/status/control/clinical", { headers: { cookie: `${cookie}; lospor_status_skin=legacy` } })).text()
    expect(html).toContain('href="/status/control/hospital"')
    expect(html).toContain('href="/status/control/case-access"')
  })

  it("comes back to the hospital page after saving its name", async () => {
    const { app, auth } = setup()
    const cookie = await passwordCookie(app, auth)
    for (const skin of skins) {
      const saved = await (await app.request("/status/control/hospital-name", {
        method: "POST",
        headers: origin({ cookie: `${cookie}; lospor_status_skin=${skin}`, "content-type": "application/x-www-form-urlencoded" }),
        body: new URLSearchParams({ institutionId: "inst-1", name: "УМБАЛ Тест", reason: "New name from today", password: "Initial password phrase1!" }).toString(),
      })).text()
      expect(saved, skin).toContain('action="/status/control/hospital-name"')
    }
  })
})

// Every page Status serves must be reachable by clicking, from the first page,
// in every skin -- Legacy included (1.11.0, after the menus were regrouped).
// The crawl follows only links on the pages; nothing is typed in.
describe("every Status page can be reached by clicking, in every skin", () => {
  const PAGES = [
    "/status/", "/status/services", "/status/accounts", "/status/go-live", "/status/release", "/status/terminology",
    "/status/preferences",
    "/status/control/preop", "/status/control/preop/questions", "/status/control/preop/orders", "/status/control/preop/documents",
    "/status/control/intraop", "/status/control/intraop/readings", "/status/control/intraop/acceptance", "/status/control/intraop/cards",
    "/status/control/clinical", "/status/control/drug-colors", "/status/control/postop",
    "/status/control/hospital", "/status/control/theatres", "/status/control/identity", "/status/control/indicators",
    "/status/control/ehr", "/status/control/codes", "/status/control/ai",
    "/status/control/research", "/status/control/central",
    "/status/control/case-access", "/status/control/quick-login", "/status/control/editing-cues", "/status/control/history",
    "/status/maintenance/backups", "/status/maintenance/host-os", "/status/maintenance/escrow", "/status/maintenance/support",
  ]
  // Shown inside another page instead of having a link of its own: the modern
  // skins put related maintenance sections on one page (1.5.4); Legacy keeps
  // its four original control pages and its single overview.
  const within = (skin: string): Record<string, { page: string; marker: string }> => ({
    "/status/maintenance/offhost": { page: "/status/maintenance/backups", marker: 'id="maintenance-offhost"' },
    "/status/maintenance/rotation": { page: "/status/maintenance/escrow", marker: 'id="maintenance-rotation"' },
    "/status/maintenance/settings": { page: "/status/maintenance/support", marker: 'id="maintenance-settings"' },
    "/status/maintenance/advanced": { page: "/status/maintenance/support", marker: 'id="maintenance-advanced"' },
    ...(skin === "legacy" ? {
      "/status/services": { page: "/status/", marker: "Hospital appliance status" },
      "/status/control/codes": { page: "/status/control/ehr", marker: "Laboratory code map" },
      "/status/control/identity": { page: "/status/control/ehr", marker: "National identifier" },
      "/status/control/central": { page: "/status/control/research", marker: "action=\"/status/control/central/policy\"" },
    } : {}),
  })

  async function crawl(app: ReturnType<typeof setup>["app"], cookie: string, skin: string) {
    const seen = new Map<string, string>()
    const queue = ["/status/"]
    while (queue.length) {
      const path = queue.shift()!
      if (seen.has(path)) continue
      const response = await app.request(path, { headers: { cookie: `${cookie}; lospor_status_skin=${skin}; lospor_status_locale=en` } })
      if (response.status >= 300 && response.status < 400) { seen.set(path, ""); continue }
      if (!(response.headers.get("content-type") ?? "").includes("text/html")) { seen.set(path, ""); continue }
      const html = await response.text()
      seen.set(path, html)
      for (const match of html.matchAll(/href="(\/status\/[^"#?]*)/g)) {
        const next = match[1]!
        if (!seen.has(next) && !/\.(js|png|css)$/.test(next) && !next.includes("/download") && !next.includes("support-bundle")) queue.push(next)
      }
    }
    return seen
  }

  // The full example view, and the server state folders the overview and the
  // maintenance pages read.
  function fullSetup() {
    const base = setup()
    const workspace = mkdtempSync(join(tmpdir(), "lospor-status-reach-"))
    const dirs = ["state", "signals", "requests"].map(name => join(workspace, name))
    for (const directory of dirs) mkdirSync(directory, { recursive: true })
    const db = new StatusDatabase(":memory:")
    databases.push(db)
    const auth = new AuthService(db, Buffer.alloc(32, 9), 4, () => NOW)
    const config = {
      defaultLocale: "bg", basePath: "/status", eventTokens: new Map(), rateLimitKey: Buffer.alloc(32, 3),
      snapshotToken: "s".repeat(32), probeTimeoutMs: 1_000,
      updateStateDir: dirs[0], signalsDir: dirs[1], updateRequestsDir: dirs[2],
    } as unknown as StatusConfig
    return { app: createStatusApp({ db, auth, config, controlPlane: base.controlPlane, now: () => NOW }), auth, workspace }
  }

  it.each(["maphub", "sidebar", "inbox", "index", "console", "legacy"])("%s", async skin => {
    const { app, auth, workspace } = fullSetup()
    const cookie = await passwordCookie(app as never, auth)
    const seen = await crawl(app as never, cookie, skin)
    rmSync(workspace, { recursive: true, force: true })
    const shownWithin = within(skin)
    const missing = PAGES.filter(page => !seen.get(page) && !shownWithin[page])
    for (const [page, { page: host, marker }] of Object.entries(shownWithin)) {
      if (!seen.get(page) && !(seen.get(host) ?? "").includes(marker)) missing.push(page)
    }
    expect(missing, `${skin}: pages no button leads to`).toEqual([])
  }, 60_000)
})
