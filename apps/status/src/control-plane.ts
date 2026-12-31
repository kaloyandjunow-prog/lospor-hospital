import { isQuestionnaireWardUrl } from "./questionnaire-qr.js"
import { isRecord, safeJsonParse } from "./util.js"

export type PreopCatalogAdminOption = {
  key: string
  labelEn: string
  labelBg: string
  omopConceptId: number | null
  omopVocabulary: string | null
  omopSourceCode: string | null
}

export type PreopCatalogAdminQuestion = {
  stableKey: string
  catalogVersion: string
  section: string
  applicability: string[]
  answerType: string
  labelEn: string
  labelBg: string
  requiredDefault: boolean
  /** A baseline question drawn by its own control at a fixed place in the form (1.5.5). */
  fixedInForm?: boolean
  allowUnknown: boolean
  allowNotApplicable: boolean
  conditionalRuleKey: string | null
  omopDomain: string | null
  omopConceptId: number | null
  omopVocabulary: string | null
  omopSourceCode: string | null
  options: PreopCatalogAdminOption[]
}

export type PreopActiveProfileAdmin = {
  id: string
  version: number
  catalogVersion: string
  status: string
  publishedAt: string | null
  questions: Array<{
    stableKey: string
    enabled: boolean
    required: boolean
    sortOrder: number
  }>
}

export type PreopPopulation = "ADULT" | "PEDIATRIC"

export type PreopAdministrationView = {
  catalog: PreopCatalogAdminQuestion[]
  /** The adult profile; kept for a view from before 1.5.5. */
  activeProfile: PreopActiveProfileAdmin | null
  /** One profile for adults and one for children (1.5.5). */
  activeProfiles?: Record<PreopPopulation, PreopActiveProfileAdmin>
  /** The switchable sections, both order lists and the specialties (1.7.0). */
  sections?: PreopSectionsView
}

export const PREOP_ORDER_LISTS = ["WARD_ORDER", "MEDICATION_INSTRUCTION"] as const
export type PreopOrderList = typeof PREOP_ORDER_LISTS[number]
export const PREOP_HOURS_MODES = ["REQUIRED", "OPTIONAL", "NONE"] as const
export type PreopHoursMode = typeof PREOP_HOURS_MODES[number]

/** A section a hospital may switch off; `form` POSTOP for the postoperative form's (1.7.0). */
export type PreopSectionDefinitionView = {
  key: string
  labelEn: string
  labelBg: string
  populations: PreopPopulation[]
  requires: string | null
  form?: "PREOP" | "POSTOP"
}

export type PreopFixedSectionView = { key: string; labelEn: string; labelBg: string; reasonEn: string; reasonBg: string }

export type PreopOrderOptionView = {
  key: string
  list: PreopOrderList
  kind: string
  labelEn: string
  labelBg: string
  conceptId: number
  bundled: boolean
  enabled: boolean
  sortOrder: number
  hoursMode: PreopHoursMode
  labTest: string | null
}

/** Which preoperative vitals a population requires (1.11.0): the section, then each reading. */
export type PreopVitalsSettingsView = { required: boolean; bloodPressure: boolean; heartRate: boolean; respiratoryRate: boolean }

export type PreopSectionConfigView = {
  sections: Record<string, boolean>
  orderOptions: PreopOrderOptionView[]
  consultSpecialtyKeys: string[]
  /** Absent from an API before 1.11.0: all required. */
  vitals?: PreopVitalsSettingsView
  /** Whether a current medication may be typed as written (1.11.0); absent is off. */
  medicationsFreeText?: boolean
  /** Whether a diagnosis or comorbidity may be typed as written (1.15); absent is off. */
  diagnosesFreeText?: boolean
  /** Whether the patient questionnaire is in use (1.24.0); absent is off. */
  patientQuestionnaire?: boolean
  /** The hospital's own minimum fasting hours per intake (1.21.0); an intake absent follows the guideline. */
  fastingMinimumHours?: Record<string, number>
}

/** A population's fasting intakes and the guideline's hours (1.21.0), for the hospital's own times. */
export type PreopFastingView = {
  guideline: string
  categories: Array<{ key: string; labelEn: string; labelBg: string; guidelineHours: number }>
}

/**
 * Status has no Core of its own, so the definitions travel with the choices:
 * which sections exist, which are always on and why, the specialties a
 * consultation can name, and each population's configuration.
 */
export type PreopSectionsView = {
  definitions: PreopSectionDefinitionView[]
  fixed: PreopFixedSectionView[]
  postopFixed?: PreopFixedSectionView[]
  specialties: Array<{ key: string; labelEn: string; labelBg: string; clinical: boolean; doctor: boolean }>
  holdHours: number[]
  configs: Record<PreopPopulation, PreopSectionConfigView | null>
  /** The vitals switches' labels, in order (1.11.0). */
  vitalsSwitches?: Array<{ key: keyof PreopVitalsSettingsView; labelEn: string; labelBg: string }>
  /** The typed-medication switch's label (1.11.0). */
  medicationsFreeText?: { labelEn: string; labelBg: string }
  /** The typed-diagnosis switch's label (1.15), once the API stores it. */
  diagnosesFreeText?: { labelEn: string; labelBg: string }
  /**
   * The patient questionnaire's switch (1.24.0), once the API stores it, and the address the ward's QR code holds while
   * a population has it on (null while none has).
   */
  patientQuestionnaire?: { labelEn: string; labelBg: string; url: string | null }
  /** Each population's fasting intakes (1.21.0), once the API offers the hospital's own hours. */
  fasting?: Record<PreopPopulation, PreopFastingView>
}

/** One population's whole configuration, as the API's preop-sections control takes it. */
export type PreopSectionsUpdate = {
  population: PreopPopulation
  sections: Record<string, boolean>
  orderOptions: Array<{ key: string; list: PreopOrderList; enabled: boolean; labelEn?: string; labelBg?: string; hoursMode?: PreopHoursMode }>
  consultSpecialtyKeys: string[]
  vitals?: PreopVitalsSettingsView
  medicationsFreeText?: boolean
  diagnosesFreeText?: boolean
  patientQuestionnaire?: boolean
  /** The hospital's own minimum fasting hours (1.21.0); a null goes back to the guideline. */
  fastingMinimumHours?: Record<string, number | null>
  reason: string
}

/** One drug in Status's colour list (10.0.0): its own colour, if chosen, and the bundled one. */
export type DrugColorDrugView = {
  name: string
  labelBg: string | null
  bundledColor: string
  color: string | null
  bolus: boolean
  infusion: boolean
}

export type DrugColorGroupView = {
  name: string
  labelEn: string
  labelBg: string
  bundledColor: string
  color: string | null
  drugs: DrugColorDrugView[]
}

/** The drug colours, by group, with the palette Status offers (Status has no Core of its own). */
export type DrugColorsView = {
  palette: Array<{ hex: string; labelEn: string; labelBg: string }>
  groups: DrugColorGroupView[]
}

export type DrugColorUpdate = { scope: "GROUP" | "DRUG"; name: string; color: string | null }

/** The operating theatres (10.0.0): the switch, and every theatre, retired ones included. */
export type OperatingTheatresView = {
  enabled: boolean
  theatres: Array<{ id: string; name: string; active: boolean; sortOrder: number; caseCount: number }>
}

/** One age band's hypotension thresholds (10.0.0). */
export type IndicatorBandView = { key: string; labelEn: string; labelBg: string; fromDays: number; toDays: number | null; mapBelow: number | null; sbpBelow: number | null }

export type IndicatorConfigView = {
  hypotensionBands: IndicatorBandView[]
  spo2Below: number
  tempBelow: number
  painAbove: number
  paedAtLeast: number
  namedClinicians: boolean
}

/** The unit indicators' thresholds in use, and the bundled ones. */
export type IndicatorsView = { config: IndicatorConfigView; defaults: IndicatorConfigView }

export type IndicatorsUpdate = {
  hypotensionBands: Array<{ key: string; mapBelow: number | null; sbpBelow: number | null }>
  spo2Below: number
  tempBelow: number
  painAbove: number
  paedAtLeast: number
  namedClinicians: boolean
  reason: string
}

/** The SPS switches in use (10.2.0), as the API sends them (Status has no Core). */
export type IntraopAutomationConfigView = {
  enabled: boolean
  groups: Record<string, boolean>
  /** The automations switched off one by one, by id; the rest of an enabled group runs. */
  disabled: string[]
  dantroleneVialsMg: number[]
  /** Minutes after the last reading that a monitor's next one is due; absent from an older API. */
  monitoringDueMinutes?: Record<string, number>
  vitalQuestions: {
    enabled: boolean
    minCases: number
    tails: Record<string, Record<string, { low: number; high: number }>>
    /** Percent above the patient's baseline SBP or MAP that asks about hypertension (10-50); absent from an older API. */
    hypertensionBaselinePercent?: number
  }
}

/** The monitors with a reading interval, and the built-in minutes (Core's DEFAULT_MONITORING_DUE_MINUTES). */
export const MONITORING_DUE_DEFAULTS: ReadonlyArray<{ field: string; labelEn: string; labelBg: string; minutes: number }> = [
  { field: "bis", labelEn: "BIS", labelBg: "BIS", minutes: 15 },
  { field: "tofMonitor", labelEn: "TOF", labelBg: "TOF", minutes: 10 },
  { field: "cvpMonitor", labelEn: "CVP", labelBg: "ЦВН", minutes: 15 },
  { field: "etco2Monitor", labelEn: "EtCO₂", labelBg: "EtCO₂", minutes: 15 },
  { field: "tempMonitor", labelEn: "Temperature", labelBg: "Температура", minutes: 30 },
]
export const MONITORING_DUE_RANGE = { min: 1, max: 120 } as const

/** The hypertension baseline percentages Status offers (Core accepts 10-50). */
export const HYPERTENSION_BASELINE_STEPS = [10, 15, 20, 25, 30, 35, 40, 45, 50] as const
export const DEFAULT_HYPERTENSION_BASELINE_PERCENT = 20

/** A treatment card for a sample patient (10.3.0): what the clinician sees, no case. */
export type CardPreviewRow = {
  id: string
  kind: string
  titleEn: string
  titleBg: string
  noteEn: string | null
  noteBg: string | null
  dose: { en: string; bg: string } | null
  branches: string[] | null
  step: { index: number; of: number } | null
  total: { amount: number; max: number; unit: string } | null
}

export type CardPreviewView = {
  patients: Array<{ key: string; labelEn: string; labelBg: string }>
  preview: {
    complication: string
    complicationBg: string
    kind: string
    redStrip: boolean
    question: { en: string; bg: string } | null
    branches: { prompt: { en: string; bg: string } | null; options: Array<{ id: string; title: { en: string; bg: string } }> } | null
    patient: { key: string; labelEn: string; labelBg: string }
    rows: CardPreviewRow[]
  } | null
}

const words = (value: unknown): boolean => isRecord(value) && typeof value.en === "string" && typeof value.bg === "string"

export function cardPreviewShape(value: unknown): value is CardPreviewView {
  if (!isRecord(value) || !Array.isArray(value.patients) || value.patients.length > 10) return false
  if (!value.patients.every(item => isRecord(item) && typeof item.key === "string" && typeof item.labelEn === "string" && typeof item.labelBg === "string")) return false
  if (value.preview === null) return true
  const card = value.preview
  if (!isRecord(card) || typeof card.complication !== "string" || typeof card.complicationBg !== "string" || typeof card.kind !== "string" || typeof card.redStrip !== "boolean") return false
  if (!(card.question === null || words(card.question)) || !isRecord(card.patient) || typeof card.patient.labelEn !== "string" || typeof card.patient.labelBg !== "string") return false
  if (!(card.branches === null || (isRecord(card.branches) && Array.isArray(card.branches.options) && card.branches.options.every(option => isRecord(option) && words(option.title))))) return false
  return Array.isArray(card.rows) && card.rows.length <= 60 && card.rows.every(row => isRecord(row) && typeof row.id === "string" && typeof row.kind === "string"
    && typeof row.titleEn === "string" && typeof row.titleBg === "string" && (row.dose === null || words(row.dose)))
}

/** The change history (10.3.0): who changed what, and when. No target id and no detail. */
export type AuditHistoryView = {
  rows: Array<{ id: string; at: string; action: string; category: string | null; labelEn: string; labelBg: string; who: string | null }>
  total: number
  page: number
  pageSize: number
  categories: string[]
  actions: Array<{ code: string; category: string; labelEn: string; labelBg: string }>
}

export function auditHistoryShape(value: unknown): value is AuditHistoryView {
  if (!isRecord(value) || !Array.isArray(value.rows) || !Array.isArray(value.categories) || !Array.isArray(value.actions)) return false
  if (!Number.isInteger(value.total) || !Number.isInteger(value.page) || !Number.isInteger(value.pageSize) || (value.pageSize as number) < 1 || (value.pageSize as number) > 200) return false
  if (value.rows.length > 200 || !value.categories.every(item => typeof item === "string")) return false
  return value.rows.every(row => isRecord(row) && typeof row.id === "string" && typeof row.at === "string" && typeof row.action === "string"
    && (row.category === null || typeof row.category === "string") && typeof row.labelEn === "string" && typeof row.labelBg === "string"
    && (row.who === null || typeof row.who === "string"))
    && value.actions.every(item => isRecord(item) && typeof item.code === "string" && typeof item.category === "string" && typeof item.labelEn === "string" && typeof item.labelBg === "string")
}

/** The acceptance of every SPS line by month (10.3.0): counts only. */
export type AcceptanceTrendView = {
  months: string[]
  cases: number[]
  byId: Record<string, Array<{ accepted: number; dismissed: number }>>
}

export function acceptanceTrendShape(value: unknown): value is AcceptanceTrendView {
  if (!isRecord(value) || !Array.isArray(value.months) || !Array.isArray(value.cases) || !isRecord(value.byId)) return false
  const length = value.months.length
  if (length === 0 || length > 36 || value.cases.length !== length) return false
  if (!value.months.every(month => typeof month === "string" && /^\d{4}-\d{2}$/.test(month))) return false
  if (!value.cases.every(count => Number.isInteger(count) && count >= 0)) return false
  return Object.values(value.byId).every(series => Array.isArray(series) && series.length === length
    && series.every(item => isRecord(item) && Number.isInteger(item.accepted) && Number.isInteger(item.dismissed) && (item.accepted as number) >= 0 && (item.dismissed as number) >= 0))
}

export type IntraopAutomationView = {
  config: IntraopAutomationConfigView
  /** The groups, in the order shown, with their names. */
  groups: Array<{ key: string; labelEn: string; labelBg: string; detailEn: string; detailBg: string }>
  /** Every automation, under its group, with its name and what it does. */
  automations: Array<{ id: string; group: string; labelEn: string; labelBg: string; detailEn: string; detailBg: string }>
  bands: Array<{ key: string; labelEn: string; labelBg: string }>
  signs: Array<{ key: string; labelEn: string; labelBg: string }>
  /** The shares of readings the slider offers, in percent. */
  tailSteps: number[]
  defaultTail: number
  defaultMinCases: number
  minCasesRange: { min: number; max: number }
  /** The vial sizes the hospital may stock, in mg. */
  vialSizesMg: number[]
  /**
   * How each automation was received over the last `days` days, from the saved
   * charts (no case or clinician named). Absent from an older API.
   */
  acceptance?: { days: number; cases: number; byId: Record<string, { accepted: number; dismissed: number }> } | null
  /**
   * What "Likely now" works from (Core's successionOverview): each link, starting value or learned from this
   * site's finished cases. Counts only. Absent from an older API.
   */
  succession?: StatusSuccessionRow[] | null
}

export type StatusSuccessionRow = {
  id: string
  context: string
  family: string
  child: boolean
  from: string
  to: string
  fromBg: string
  toBg: string
  count: number
  total: number
  share: number
  gapMinutes: number
  source: "starting" | "learned"
  learnedCases: number
  minCases: number
}

/** The editing cues switch (10.15.0). */
export type CaseActivityView = { enabled: boolean }

/** Quick login (10.15.0): the policy in force, the limits Core allows and the registered tablets. */
export type QuickLoginView = {
  policy: { enabled: boolean; pinLength: number; maxAttempts: number; passwordEveryDays: number; recentDays: number; idleLogoutMinutes: number | null }
  limits: { maxAttempts: { min: number; max: number }; passwordEveryDays: { min: number; max: number }; recentDays: { min: number; max: number } }
  pinLengths: number[]
  idleMinutes: number[]
  tablets: { id: string; name: string; state: "PAIRED" | "WAITING" | "CODE_EXPIRED"; pairedAt: string | null; pairingExpiresAt: string | null; lastUsedAt: string | null; people: number }[]
}
export type QuickLoginPolicyUpdate = QuickLoginView["policy"] & { reason: string }
export type QuickLoginTabletChange =
  | { action: "add"; name: string }
  | { action: "renew"; id: string }
  | { action: "rename"; id: string; name: string }
  | { action: "remove"; id: string }
/** The one-time code a new or renewed tablet is shown, once. */
export type QuickLoginPairing = { pairingCode: string; pairingExpiresAt: string; name: string }

export type IntraopAutomationUpdate = IntraopAutomationConfigView & { reason: string }

/**
 * What the Unusual readings page works from (10.2.0): this hospital's vital-sign readings as counts per whole value,
 * per age band and sign; each finished case's lowest and highest figures (five numbers, in `caseColumns` order);
 * the limit at every tail step month by month; and the fixed rules. Counts and figures only.
 */
export type IntraopReadingsView = {
  generatedAt: string
  config: {
    enabled: boolean
    minCases: number
    tails: Record<string, Record<string, { low: number; high: number }>>
    hypertensionBaselinePercent?: number
  }
  /** False since 10.2.0: a high blood-pressure limit asks nothing; hypertension is judged on the patient's baseline. */
  hypertensionUsesStatistics: boolean
  bands: Array<{
    key: string
    labelEn: string
    labelBg: string
    fixed: { tachycardiaAbove: number; bradycardiaBelow: number; hypotension: { sign: string; from: number; to: number } | null }
  }>
  signs: Array<{ key: string; labelEn: string; labelBg: string; shortEn: string; shortBg: string; unit: string }>
  tailSteps: number[]
  defaultTail: number
  defaultMinCases: number
  minCasesRange: { min: number; max: number }
  stats: Record<string, Record<string, { min: number; counts: number[]; cases: number }>>
  caseColumns: string[]
  cases: Record<string, Array<Array<number | null>>>
  history: Array<{ month: string; limits: Record<string, Record<string, { cases: number; low: Array<number | null>; high: Array<number | null> }>> }>
}

export type OperatingTheatresChange =
  | { action: "policy"; enabled: boolean; reason: string }
  | { action: "add"; name: string }
  | { action: "rename"; id: string; name: string }
  | { action: "retire"; id: string }
  | { action: "restore"; id: string }
  | { action: "move"; id: string; direction: "up" | "down" }

/** Who a consent text is for: children under 14, or adults and 14 to 18. */
export type ConsentPopulation = "ADULT" | "PEDIATRIC"

export type ConsentTextView = { version: number; title: string; body: string; sha256: string }

export type ConsentHistoryEntry = { version: number; title: string; sha256: string; createdAt: string | null; changeReason: string | null }

/** How the summary and the consent print (Core PREOP_DOCUMENT_LAYOUTS); B by default. */
export const PREOP_DOCUMENT_LAYOUTS = ["A", "B", "C", "D", "E"] as const
export type PreopDocumentLayout = typeof PREOP_DOCUMENT_LAYOUTS[number]

export function isPreopDocumentLayout(value: unknown): value is PreopDocumentLayout {
  return typeof value === "string" && (PREOP_DOCUMENT_LAYOUTS as readonly string[]).includes(value)
}

/**
 * The preop summary page and the written consent (1.6.0): both off unless
 * switched on here. Every save of a text is a new version; old versions stay
 * for the sheets that carried them. Absent from an older API.
 */
export type PreopDocumentsView = {
  summaryEnabled: boolean
  consentEnabled: boolean
  /** The print layout; absent from an API that predates the choice, which prints B. */
  layout?: PreopDocumentLayout
  updatedAt: string | null
  /** What prints today: the latest saved text, or the bundled one (version 0). */
  templates: Record<ConsentPopulation, ConsentTextView>
  /** The bundled texts, to start again from. */
  bundled: Record<ConsentPopulation, { title: string; body: string }>
  history: Record<ConsentPopulation, ConsentHistoryEntry[]>
}

/** The longest consent text the API takes (Core CONSENT_TEXT_MAX_LENGTH, 100,000 since Core 10.2.1). */
export const CONSENT_TEXT_MAX_LENGTH = 100_000
/** The form a consent text is saved with: Cyrillic is six bytes a letter once a form encodes it, so 100,000 letters need about 600 KB. */
export const CONSENT_FORM_MAX_BYTES = 1_000_000

export type ResearchGrantInput = {
  userId: string
  institutionId: string | null
  allInstitutions: boolean
  purpose: string
  expiryDays: number
  supersedesGrantId: string | null
  canQuery: boolean
  canInspectCases: boolean
  canExportCsv: boolean
  canExportJson: boolean
  canExportOmop: boolean
  canShare: boolean
}

export type ControlPlaneView = {
  schemaVersion: 4
  pediatricMode: {
    enabled: boolean
    productionReady: boolean
    releaseReviewed: boolean
    rulesetVersion: string
    bundledRulesetVersion: string
    minimumClientVersion: string
    reviewedDoseProfilesRequired: boolean
  }
  research: {
    policy: { defaultExpiryDays: number; maximumExpiryDays: number }
    accounts: Array<{
      id: string
      email: string | null
      name: string
      institutionId: string | null
      accountKind: "CLINICAL" | "RESEARCH_ONLY"
      role: "MEMBER" | "HEAD_OF_DEPT" | "ADMIN" | "RESEARCHER"
    }>
    institutions: Array<{ id: string; name: string }>
    grants: Array<Omit<ResearchGrantInput, "expiryDays" | "supersedesGrantId" | "purpose"> & {
      /**
       * The API has sent whether a purpose was recorded, not its text, since
       * Hospital 1.2.0; Status shows no research purpose. A view carrying the
       * text (older API) is accepted too.
       */
      purposeRecorded?: boolean
      purpose?: string
      id: string
      userName: string
      userEmail: string | null
      institutionName: string | null
      expiresAt: string | null
      revokedAt: string | null
      supersededAt: string | null
      supersededById: string | null
      active: boolean
      createdAt: string
    }>
    omopRequests: Array<{
      id: string
      requesterId: string
      requesterName: string
      requesterEmail: string | null
      name: string
      purpose: string | null
      format: "omop-csv" | "omop-json"
      grantId: string
      definitionHash: string
      snapshotHash: string
      snapshotCaseCount: number
      scopeInstitutionIds: string[]
      createdAt: string
    }>
  }
  central: {
    disabledByDefault: true
    pushOnly: true
    credentialsPresent: boolean
    endpoint: string | null
    siteId: string | null
    siteCode: string | null
    institutionId: string | null
    transportLocked: boolean
    transportConfigurationHash: string | null
    transportConfiguredAt: string | null
    clientCertificate: CertificateView | null
    caCertificate: CertificateView | null
    signingKeyId: string | null
    centralEncryptionKeyId: string | null
    receiptSigningKeyId: string | null
    compatibility: {
      localManifestVersion: string
      supportedManifestVersions: string[]
      compatible: boolean
      maximumUploadBytes: number | null
      multipartChunkBytes: number | null
    }
    enrolled: boolean
    enrolledAt: string | null
    lastCapabilitiesAt: string | null
    lastDeliveryAt: string | null
    nextSequence: number
    lastAcceptedBatchId: string | null
    policy: null | {
      enabled: boolean
      includeRedactedText: boolean
      redactionProfile: string
      approvedAt: string | null
    }
    casesAwaitingExport: number
    queuesByStatus: Record<string, number>
    batches: Array<{
      id: string
      sequence: number
      status: string
      cutoffFrom: string | null
      cutoffTo: string
      manifestHash: string | null
      ciphertextSha256: string | null
      receiptHash: string | null
      attemptCount: number
      nextAttemptAt: string | null
      errorCode: string | null
      createdAt: string
      generatedAt: string | null
      acceptedAt: string | null
      caseCount: number
    }>
  }
  guidance: {
    adultEnabled: boolean
    pediatricEnabled: boolean
    updatedAt: string | null
    baselines: {
      adult: ClinicalBaselineReadiness
      pediatric: ClinicalBaselineReadiness
    }
  }
  /** Added additively in Hospital 1.7.0; absent on an older API. */
  caseVisibility?: {
    enabled: boolean
    changeReasonRecorded: boolean
    changedAt: string | null
    updatedAt: string | null
  }
  preoperative: {
    scope: "APPLIANCE_WIDE"
    catalogVersion: string
    source: "BUNDLED_IMMUTABLE_CATALOG"
    profileAdministrationPath: string
    administration?: PreopAdministrationView
    documents?: PreopDocumentsView
  }
  externalAi: {
    externalAiEnabled: boolean
    provider: "MISTRAL"
    credentialStored: boolean
    providerConfigured: boolean
    capability: "ENABLED" | "DISABLED_BY_DEPLOYMENT" | "PROVIDER_NOT_CONFIGURED"
    credentialConfiguredAt: string | null
    credentialChangedAt: string | null
    policyChangedAt: string | null
    // Absent from an API older than 1.4.0, which had no model choice.
    advisorModel?: string
    visionModel?: string
    advisorModelOptions?: string[]
    visionModelOptions?: string[]
    modelsChangedAt?: string | null
    /** Absent from an API older than 1.9.1. */
    labScan?: LabScanSettingsView
    updatedAt: string | null
  }
  patientIdentifier: {
    egnPermitted: boolean
    /** Show the full ИЗ № while a case is open (on unless switched off). */
    admissionNumberVisible?: boolean
    changeReasonRecorded: boolean
    changedAt: string | null
    updatedAt: string | null
  }
  ehrTransport: {
    transport: "FOLDER" | "FHIR" | "HL7V2" | null
    policyEnabled: boolean
    credentialStored: boolean
    providerConfigured: boolean
    capability: "ENABLED" | "DISABLED_BY_DEPLOYMENT" | "CREDENTIAL_NOT_CONFIGURED"
    /** Shown, never sealed — an operator has to see where clinical data goes. */
    endpoint: string | null
    authMode: "STATIC_BEARER" | "OAUTH2_CLIENT_CREDENTIALS"
    tokenUrl: string | null
    clientId: string | null
    scope: string | null
    /**
     * Which of the hospital's numberings each kind of patient number lives in.
     *
     * Null is an open question, not a default: until it is answered a patient
     * found by number is accepted without being checked, and the review screen
     * says so. The screen should say so too.
     */
    recordNumberSystem: string | null
    recordNumberSystemChangedAt: string | null
    nationalIdentifierSystem: string | null
    nationalIdentifierSystemChangedAt: string | null
    endpointChangedAt: string | null
    credentialConfiguredAt: string | null
    credentialChangedAt: string | null
    transportChangedAt: string | null
    /** Days staged EHR imports are kept before deletion (1 to 14). */
    stagingRetentionDays?: number
    stagingRetentionChangedAt?: string | null
    /** Whether a lookup asks the hospital system over the watched folder (1.5.0). */
    folderRequestsEnabled?: boolean
    folderRequestsChangedAt?: string | null
    updatedAt: string | null
  }
  /**
   * What this hospital's laboratory codes mean, and what is still unanswered.
   *
   * `unmapped` is the work — codes that actually arrived and could not be
   * placed, busiest first. An empty list means finished rather than not
   * started, because a code we already understand never appears here.
   */
  ehrLabCodes: {
    unmapped: {
      system: string
      code: string
      reportedLabel: string | null
      seenCount: number
      lastSeenAt: string | null
    }[]
    mapped: {
      system: string
      code: string
      test: string
      reportedLabel: string | null
      assumedUnit: string | null
      seenCount: number
      lastSeenAt: string | null
      mappedAt: string
    }[]
    tests: { name: string; unit: string; category: string }[]
  }
  ehrVitalCodes: {
    unmapped: {
      system: string
      code: string
      field: string
      reportedLabel: string | null
      seenCount: number
      lastSeenAt: string | null
      mappedAt: string | null
    }[]
    mapped: {
      system: string
      code: string
      field: string
      reportedLabel: string | null
      seenCount: number
      lastSeenAt: string | null
      mappedAt: string | null
    }[]
    fields: string[]
  }
  /**
   * What this hospital's coding-system addresses mean. NHIS publishes no
   * address for its lists, so an address that does not name its list is asked
   * about here once it has arrived, or typed in from a vendor's documentation.
   */
  /**
   * HIS medication codes seen at this hospital and the local Drug interpretation
   * an operator has chosen. This field is optional for one release so an older
   * API can still be read during a rolling upgrade.
   */
  ehrMedicationCodes?: {
    unmapped: {
      system: string
      code: string
      reportedLabel: string | null
      seenCount: number
      lastSeenAt: string | null
      mappedAt: string | null
      candidates?: MedicationCandidate[]

    }[]
    mapped: {
      system: string
      code: string
      reportedLabel: string | null
      drugId: string
      drugName: string
      inn: string | null
      atcCode: string | null
      seenCount: number
      lastSeenAt: string | null
      mappedAt: string | null
    }[]
    drugs: {
      id: string
      name: string
      inn: string | null
      atcCode: string | null
      form: string | null
      strength: string | null
    }[]
  }
  ehrCodeSystems: {
    waiting: EhrCodeSystemRow[]
    answered: EhrCodeSystemRow[]
  }
  /**
   * How the watched folder is doing, for a site that uses it (1.5.0). Null on
   * any other transport, and absent from an older API.
   */
  ehrFolder?: EhrFolderHealth | null
  /** The drug colours (10.0.0); absent from an older API, null when unreadable. */
  drugColors?: DrugColorsView | null
  /** The operating theatres (10.0.0); absent from an older API, null when unreadable. */
  operatingTheatres?: OperatingTheatresView | null
  /** The unit indicators' thresholds (10.0.0); absent from an older API, null when unreadable. */
  indicators?: IndicatorsView | null
  /** The SPS settings (10.2.0); absent from an older API, null when unreadable. */
  intraopAutomation?: IntraopAutomationView | null
  /** The editing cues (10.15.0); absent from an older API, null when unreadable. */
  caseActivity?: CaseActivityView | null
  /** Quick login (10.15.0); absent from an older API, null when unreadable. */
  quickLogin?: QuickLoginView | null
}

export const EHR_FOLDER_REJECT_REASONS = [
  "unreadable",
  "too-large",
  "unsupported-format-version",
  "no-identifier",
  "unknown-identifier-type",
  "nothing-importable",
] as const
export type EhrFolderRejectReason = (typeof EHR_FOLDER_REJECT_REASONS)[number]

export type EhrFolderHealth = {
  waiting: number
  oldestWaitingSeconds: number | null
  lastReadAt: string | null
  last24h: { imported: number; rejected: number }
  recentRejections: { file: string; reason: EhrFolderRejectReason; at: string }[]
}

/** What the inbox would do with a sample file; carries no patient number. */
export type EhrFileCheck = {
  file: string
  outcome: "would-import" | "rejected"
  reason: EhrFolderRejectReason | null
  identifierType: "IZ" | "EGN" | null
  sourceMessageId: string | null
  accepted: string[]
  ignored: { field: string; reason: string }[]
  unknownKeys: string[]
  labs: { received: number; undated: number; unmappedCodes: { system: string; code: string; display: string }[] } | null
}

export const EHR_CODE_LIST_ANSWERS = ["ICD10", "ICD10PCS", "KSMP", "NHIS_CL013", "NHIS_CL046", "NHIS_CL024", "OTHER"] as const
export type EhrCodeListAnswer = (typeof EHR_CODE_LIST_ANSWERS)[number]

export type EhrCodeSystemRow = {
  system: string
  list: EhrCodeListAnswer | null
  seenIn: string[]
  sampleCode: string | null
  sampleLabel: string | null
  seenCount: number
  lastSeenAt: string | null
  answeredAt: string | null
}

type ClinicalBaselineProfileCounts = {
  drug: number
  infusion: number
  fluid: number
  total: number
}

type ClinicalBaselineIdentity = {
  presetId: string
  key: string
  version: number
  digestSha256: string
  ruleCount: number
  profileCounts: ClinicalBaselineProfileCounts
}

export type ClinicalBaselineReadiness = {
  mode: "ADULT" | "PEDIATRIC"
  baselineReady: boolean
  reasonCode:
    | "READY"
    | "SELECTION_MISSING"
    | "IDENTITY_MISMATCH"
    | "VERSION_MISMATCH"
    | "NOT_PUBLISHED"
    | "RULE_COUNT_MISMATCH"
    | "RULES_INVALID"
    | "PROFILE_COUNT_MISMATCH"
    | "DIGEST_MISMATCH"
  expected: ClinicalBaselineIdentity
  selected: null | (Omit<ClinicalBaselineIdentity, "digestSha256" | "profileCounts"> & {
    status: "DRAFT" | "PUBLISHED" | "RETIRED"
    digestSha256: string | null
    profileCounts: ClinicalBaselineProfileCounts | null
  })
  /** The release's newest set, when a sound older one is in use; absent otherwise. */
  newer?: { presetId: string; version: number; installed: boolean }
  /** The release's own sets installed on the appliance, newest first; an older API sends none. */
  available?: { presetId: string; version: number }[]
}

type CertificateView = {
  fingerprintSha256: string
  validFrom: string
  validTo: string
}

/**
 * A product from the medication list. `catalogId` (cl009:<code> or
 * bda:<hash>) is what a mapping sends; an API older than 1.4.16 sends none.
 */
export type MedicationCandidate = {
  id: string
  catalogId?: string
  name: string
  inn: string | null
  atcCode: string | null
  form: string | null
  strength: string | null
  nhisCode?: string | null
}

export const MEDICATION_CATALOG_ID = /^(cl009|bda):[A-Za-z0-9_-]{1,64}$/

export interface ControlPlanePort {
  get(): Promise<ControlPlaneView>
  issueGrant(input: ResearchGrantInput): Promise<void>
  revokeGrant(id: string, reason: string): Promise<void>
  approveOmop(id: string, reason: string): Promise<void>
  configureCentral(input: {
    token: string
    centralBaseUrl: string
    siteCode: string
    siteName: string
    institutionId: string
    reason: string
  }): Promise<void>
  setCentralPolicy(input: {
    enabled: boolean
    includeRedactedText: boolean
    redactionProfile: "bg-en-v1"
    reason: string
  }): Promise<void>
  retryCentralBatch(id: string, reason: string): Promise<void>
  setGuidance(input: {
    adultEnabled: boolean
    pediatricEnabled: boolean
    reason: string
  }): Promise<void>
  /** The clinical set the whole appliance works with; an age group left out stays as it is. */
  setClinicalSets(input: { adultPresetId?: string; pediatricPresetId?: string; reason: string }): Promise<void>
  setCaseVisibilityPolicy(input: { enabled: boolean; reason: string }): Promise<void>
  /** The hospital's name as the anaesthesia record titles itself: the institution's own name. */
  setHospitalName(input: { institutionId: string; name: string; reason: string }): Promise<void>
  /** The picture printed at the top of the paper documents, as a data URL; null when there is none. */
  hospitalLogo(institutionId: string): Promise<string | null>
  setHospitalLogo(input: { institutionId: string; logoDataUrl: string | null; reason: string }): Promise<void>
  setExternalAiPolicy(input: {
    externalAiEnabled: boolean
    reason: string
  }): Promise<void>
  replaceExternalAiCredential(input: {
    credential: string
    reason: string
  }): Promise<void>
  removeExternalAiCredential(reason: string): Promise<void>
  setExternalAiModels(input: { advisorModel: string; visionModel: string; reason: string }): Promise<void>
  /** The lab scan's local names and note (1.9.1). */
  setLabScanSettings(input: { aliases: LabScanAlias[]; instructions: string; reason: string }): Promise<void>
  /** Scan a test image with the settings as they stand in the form, saved or not. */
  testLabScan(input: { aliases: LabScanAlias[]; instructions: string; imageBase64: string; mimeType: string }): Promise<LabScanTestResult>
  setPatientIdentifierPolicy(input: {
    egnPermitted: boolean
    admissionNumberVisible?: boolean
    reason: string
  }): Promise<void>
  setEhrTransportPolicy(input: {
    transport: "FOLDER" | "FHIR" | "HL7V2" | null
    reason: string
  }): Promise<void>
  /** How many days staged EHR imports are kept before they are deleted. */
  setEhrStagingRetention(input: { days: number; reason: string }): Promise<void>
  /**
   * Where a network transport sends, and how it presents itself.
   *
   * The route has existed since the transport did and nothing in Status ever
   * called it, so a site could choose FHIR and store a credential and then had
   * nowhere to say where to send. Changing any of these clears the stored
   * secret -- a bearer token is not a client secret, and a secret issued for
   * one authorisation server does not belong at another.
   */
  setEhrTransportEndpoint(input: {
    endpoint: string | null
    authMode: "STATIC_BEARER" | "OAUTH2_CLIENT_CREDENTIALS"
    tokenUrl: string | null
    clientId: string | null
    scope: string | null
    reason: string
  }): Promise<void>
  /**
   * Which of the hospital's numberings its record numbers and ЕГН live in.
   *
   * Either field, or both. Omitting one leaves it as it was rather than
   * clearing it, so setting the record number does not silently unconfigure
   * ЕГН.
   */
  setEhrIdentifierSystems(input: {
    recordNumberSystem?: string | null
    nationalIdentifierSystem?: string | null
    reason: string
  }): Promise<void>
  /**
   * Ask the configured server what it is, and which numberings a real
   * response carries.
   *
   * Read-only and stores nothing. Nobody can recall an OID; an operator shown
   * the three systems that actually came back recognises their own admission
   * number at once. The identifier looked up is not stored or echoed back --
   * only the systems it was found under.
   */
  /** Switch asking the hospital system over the watched folder (1.5.0). */
  setEhrFolderRequests(input: { enabled: boolean; reason: string }): Promise<void>
  /** Run the inbox's reader on a sample file; nothing is staged (1.5.0). */
  checkEhrFile(input: { file?: string; content: string }): Promise<EhrFileCheck>
  discoverEhrTransport(input: { identifier?: string }): Promise<{
    capabilities: unknown
    identifierSystems: string[]
    patientFound: boolean | null
    probeErrorCode: string | null
  }>
  replaceEhrTransportCredential(input: {
    credential: string
    reason: string
  }): Promise<void>
  removeEhrTransportCredential(reason: string): Promise<void>
  /**
   * Point one of the hospital's laboratory codes at one of ours, or unmap it.
   *
   * No reason and no password, unlike everything above it: an operator works
   * through dozens of these in a sitting, and a wrong mapping is visible on the
   * review screen and reversible in a click. It is audited either way.
   */
  mapEhrLabCode(input: {
    system: string
    code: string
    test: string
    assumedUnit: string | null
  }): Promise<void>
  unmapEhrLabCode(input: { system: string; code: string }): Promise<void>
  mapEhrVitalCode(input: { system: string; code: string; field: string }): Promise<void>
  unmapEhrVitalCode(input: { system: string; code: string }): Promise<void>
  mapEhrMedicationCode(input: { system: string; code: string; catalogId: string }): Promise<void>
  /** Search the medication list by name, INN or ATC code. */
  searchMedications(query: string): Promise<MedicationCandidate[]>
  unmapEhrMedicationCode(input: { system: string; code: string }): Promise<void>
  /**
   * Say which code list an address stands for, or take the answer back with
   * null. No password, for the lab map's reason; audited.
   */
  answerEhrCodeSystem(input: { system: string; list: EhrCodeListAnswer | null }): Promise<void>
  updatePreopProfile(input: { population: PreopPopulation; reason: string; questions: Array<{ stableKey: string; enabled: boolean; required: boolean; sortOrder: number }> }): Promise<void>
  /** Switch the preop summary and the consent on or off; the consent needs the summary. */
  updatePreopDocuments(input: { summaryEnabled: boolean; consentEnabled: boolean; layout: PreopDocumentLayout; reason: string }): Promise<void>
  /** One population's sections, order rows and consultation specialties (1.7.0). */
  updatePreopSections(input: PreopSectionsUpdate): Promise<void>
  /** One group's or one drug's colour, or null for the group's or bundled one (10.0.0). */
  updateDrugColor(input: DrugColorUpdate): Promise<void>
  /** One change to the operating theatres or their switch (10.0.0). */
  changeOperatingTheatres(input: OperatingTheatresChange): Promise<void>
  /** The unit indicators' thresholds and names switch (10.0.0). */
  updateIndicators(input: IndicatorsUpdate): Promise<void>
  /** The SPS switches, vitals limits and stocked dantrolene vials (10.2.0). */
  updateIntraopAutomation(input: IntraopAutomationUpdate): Promise<void>
  /** Switch the editing cues on or off (10.15.0). */
  setCaseActivity(input: { enabled: boolean; reason: string }): Promise<void>
  /** The quick-login policy (10.15.0). */
  setQuickLoginPolicy(input: QuickLoginPolicyUpdate): Promise<void>
  /** A tablet is added, renamed, given a new code or removed; add and renew answer with the one-time code (10.15.0). */
  changeQuickLoginTablet(input: QuickLoginTabletChange): Promise<QuickLoginPairing | null>
  /** The readings, limits and their history behind the Unusual readings page (10.2.0); null from an API that lacks it. */
  intraopReadings(): Promise<IntraopReadingsView | null>
  /** How each SPS line was received, month by month; read only when that tab is open (10.3.0). */
  intraopAcceptance(): Promise<AcceptanceTrendView | null>
  /** Who changed which setting or account, and when (10.3.0): read only. */
  auditHistory(query: { page: number; category: string; action: string }): Promise<AuditHistoryView | null>
  /** A treatment card as a clinician sees it, for a sample patient (10.3.0): read only. */
  cardPreview(query: { complication: string; patient: string }): Promise<CardPreviewView | null>
  /** Save a consent text as its population's next version. */
  saveConsentTemplate(input: { population: ConsentPopulation; title: string; body: string; reason: string }): Promise<void>
}

export class ControlPlaneClientError extends Error {
  constructor(readonly code: string) {
    super(code)
    this.name = "ControlPlaneClientError"
  }
}

const text = (value: unknown, maximum = 4096): value is string =>
  typeof value === "string" && value.length <= maximum
const nullableText = (value: unknown, maximum = 4096): value is string | null =>
  value === null || text(value, maximum)
const iso = (value: unknown): value is string => text(value, 64) && Number.isFinite(Date.parse(value))
const nullableIso = (value: unknown): value is string | null => value === null || iso(value)
const finiteInteger = (value: unknown, maximum = 1_000_000_000): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= maximum
const hash = (value: unknown): value is string => text(value, 64) && /^[a-f0-9]{64}$/.test(value)
const nullableHash = (value: unknown): value is string | null => value === null || hash(value)
const modelName = (value: unknown): value is string => typeof value === "string" && /^[a-z0-9][a-z0-9.-]{0,63}$/.test(value)
const optionalModel = (value: unknown) => value === undefined || modelName(value)
const optionalModelList = (value: unknown) =>
  value === undefined || (Array.isArray(value) && value.length <= 20 && value.every(modelName))

// ── The lab scan's local settings (1.9.1) ─────────────────────────────────

export type LabScanAlias = { printed: string; test: string }
export type LabScanSettingsView = {
  aliases: LabScanAlias[]
  instructions: string
  changedAt: string | null
  limits: { aliases: number; printed: number; instructions: number }
  /** The lab library entries a printed name may point to. */
  libraryNames: string[]
}
export type LabScanTestRow = {
  test: string
  value: string
  unit: string
  sourceValue: string
  sourceUnit: string
  conversionStatus: string
  confident: boolean
}
export type LabScanTestResult = { results: LabScanTestRow[]; unreadable: boolean; model: string }

const labScanAlias = (value: unknown): value is LabScanAlias =>
  isRecord(value) && text(value.printed, 200) && text(value.test, 200)

export function labScanSettingsView(value: unknown): value is LabScanSettingsView {
  return isRecord(value)
    && Array.isArray(value.aliases) && value.aliases.length <= 1000 && value.aliases.every(labScanAlias)
    && text(value.instructions, 10_000)
    && nullableIso(value.changedAt)
    && isRecord(value.limits) && finiteInteger(value.limits.aliases) && finiteInteger(value.limits.printed) && finiteInteger(value.limits.instructions)
    && Array.isArray(value.libraryNames) && value.libraryNames.length <= 2000 && value.libraryNames.every(name => text(name, 200))
}

/** A test scan's rows, checked before they go on screen. */
export function labScanTestResult(value: unknown): LabScanTestResult | null {
  if (!isRecord(value) || !Array.isArray(value.results) || value.results.length > 500
    || typeof value.unreadable !== "boolean" || !modelName(value.model)) return null
  const rows = value.results.filter((row): row is LabScanTestRow => isRecord(row)
    && text(row.test, 200) && text(row.value, 64) && text(row.unit, 64) && text(row.sourceValue, 64)
    && text(row.sourceUnit, 64) && text(row.conversionStatus, 64) && typeof row.confident === "boolean")
  if (rows.length !== value.results.length) return null
  return { results: rows, unreadable: value.unreadable, model: value.model }
}

function certificate(value: unknown): CertificateView | null | false {
  if (value === null) return null
  if (!isRecord(value) || !hash(value.fingerprintSha256)
    || !iso(value.validFrom) || !iso(value.validTo)) return false
  return value as CertificateView
}

function clinicalProfileCounts(value: unknown): ClinicalBaselineProfileCounts | null {
  if (!isRecord(value)
    || !finiteInteger(value.drug, 100_000)
    || !finiteInteger(value.infusion, 100_000)
    || !finiteInteger(value.fluid, 100_000)
    || !finiteInteger(value.total, 100_000)
    || value.total !== value.drug + value.infusion + value.fluid) return null
  return value as ClinicalBaselineProfileCounts
}

function sameClinicalProfileCounts(
  left: ClinicalBaselineProfileCounts,
  right: ClinicalBaselineProfileCounts,
): boolean {
  return left.drug === right.drug
    && left.infusion === right.infusion
    && left.fluid === right.fluid
    && left.total === right.total
}

const BASELINE_REASONS = [
  "READY",
  "SELECTION_MISSING",
  "IDENTITY_MISMATCH",
  "VERSION_MISMATCH",
  "NOT_PUBLISHED",
  "RULE_COUNT_MISMATCH",
  "RULES_INVALID",
  "PROFILE_COUNT_MISMATCH",
  "DIGEST_MISMATCH",
] as const

function clinicalBaseline(
  value: unknown,
  mode: "ADULT" | "PEDIATRIC",
): ClinicalBaselineReadiness | null {
  if (!isRecord(value) || value.mode !== mode || typeof value.baselineReady !== "boolean"
    || !BASELINE_REASONS.includes(value.reasonCode as typeof BASELINE_REASONS[number])
    || !isRecord(value.expected)) return null
  const expected = value.expected
  const expectedCounts = clinicalProfileCounts(expected.profileCounts)
  if (!text(expected.presetId, 128) || !text(expected.key, 128)
    || !finiteInteger(expected.version, 10_000) || !hash(expected.digestSha256)
    || !finiteInteger(expected.ruleCount, 100_000) || !expectedCounts
    || expected.ruleCount !== expectedCounts.total) return null
  if (value.baselineReady !== (value.reasonCode === "READY")) return null
  if (value.newer !== undefined && (!isRecord(value.newer) || !text(value.newer.presetId, 128)
    || !finiteInteger(value.newer.version, 10_000) || typeof value.newer.installed !== "boolean")) return null
  if (value.available !== undefined && (!Array.isArray(value.available) || value.available.length > 50
    || !value.available.every(set => isRecord(set) && text(set.presetId, 128) && finiteInteger(set.version, 10_000)))) return null
  if (value.selected === null) {
    return value.reasonCode === "SELECTION_MISSING"
      ? value as unknown as ClinicalBaselineReadiness
      : null
  }
  if (value.reasonCode === "SELECTION_MISSING" || !isRecord(value.selected)) return null
  const selected = value.selected
  const selectedCounts = selected.profileCounts === null
    ? null
    : clinicalProfileCounts(selected.profileCounts)
  if (!text(selected.presetId, 128) || !text(selected.key, 128)
    || !finiteInteger(selected.version, 10_000) || !finiteInteger(selected.ruleCount, 100_000)
    || !["DRAFT", "PUBLISHED", "RETIRED"].includes(String(selected.status))
    || !nullableHash(selected.digestSha256)
    || (selected.profileCounts !== null && !selectedCounts)) return null
  if (value.reasonCode === "READY" && (
    selected.status !== "PUBLISHED"
    || selected.presetId !== expected.presetId
    || selected.key !== expected.key
    || selected.version !== expected.version
    || selected.ruleCount !== expected.ruleCount
    || selected.digestSha256 !== expected.digestSha256
    || !selectedCounts
    || !sameClinicalProfileCounts(selectedCounts, expectedCounts)
  )) return null
  return value as unknown as ClinicalBaselineReadiness
}

/** Exported for the API's contract test: the view it sends must pass this. */
export function preopDocumentsShape(value: unknown): value is PreopDocumentsView {
  if (!isRecord(value) || typeof value.summaryEnabled !== "boolean" || typeof value.consentEnabled !== "boolean") return false
  if (value.layout !== undefined && !isPreopDocumentLayout(value.layout)) return false
  if (!nullableText(value.updatedAt, 64)) return false
  const populations = ["ADULT", "PEDIATRIC"] as const
  const sha = (entry: unknown) => typeof entry === "string" && /^[0-9a-f]{64}$/.test(entry)
  const textView = (entry: unknown) => isRecord(entry) && finiteInteger(entry.version, 1_000_000) && text(entry.title, 200) && text(entry.body, CONSENT_TEXT_MAX_LENGTH) && sha(entry.sha256)
  const bundledView = (entry: unknown) => isRecord(entry) && text(entry.title, 200) && text(entry.body, CONSENT_TEXT_MAX_LENGTH)
  const historyEntry = (entry: unknown) => isRecord(entry) && finiteInteger(entry.version, 1_000_000) && text(entry.title, 200) && sha(entry.sha256) && nullableText(entry.createdAt, 64) && nullableText(entry.changeReason, 1000)
  return isRecord(value.templates) && isRecord(value.bundled) && isRecord(value.history)
    && populations.every(population => textView((value.templates as Record<string, unknown>)[population])
      && bundledView((value.bundled as Record<string, unknown>)[population])
      && Array.isArray((value.history as Record<string, unknown>)[population])
      && ((value.history as Record<string, unknown[]>)[population]!).length <= 1000
      && ((value.history as Record<string, unknown[]>)[population]!).every(historyEntry))
}

const HEX_COLOR = /^#[0-9a-f]{6}$/

/** Exported for the API's contract test: the view it sends must pass this. */
export function caseActivityShape(value: unknown): value is CaseActivityView {
  return isRecord(value) && typeof value.enabled === "boolean"
}

export function quickLoginShape(value: unknown): value is QuickLoginView {
  if (!isRecord(value) || !isRecord(value.policy) || !isRecord(value.limits) || !Array.isArray(value.tablets)) return false
  const range = (item: unknown) => isRecord(item) && typeof item.min === "number" && typeof item.max === "number"
  const policy = value.policy
  return typeof policy.enabled === "boolean" && typeof policy.pinLength === "number" && typeof policy.maxAttempts === "number"
    && typeof policy.passwordEveryDays === "number" && typeof policy.recentDays === "number"
    && (policy.idleLogoutMinutes === null || typeof policy.idleLogoutMinutes === "number")
    && range(value.limits.maxAttempts) && range(value.limits.passwordEveryDays) && range(value.limits.recentDays)
    && Array.isArray(value.pinLengths) && value.pinLengths.every(item => typeof item === "number")
    && Array.isArray(value.idleMinutes) && value.idleMinutes.every(item => typeof item === "number")
    && value.tablets.every(tablet => isRecord(tablet) && typeof tablet.id === "string" && typeof tablet.name === "string"
      && (tablet.state === "PAIRED" || tablet.state === "WAITING" || tablet.state === "CODE_EXPIRED")
      && typeof tablet.people === "number" && nullableIso(tablet.pairedAt) && nullableIso(tablet.pairingExpiresAt) && nullableIso(tablet.lastUsedAt))
}

export function intraopAutomationShape(value: unknown): value is IntraopAutomationView {
  const named = (entry: unknown) => isRecord(entry) && text(entry.key, 32) && text(entry.labelEn, 200) && text(entry.labelBg, 200)
  const numbers = (entry: unknown, maximum: number) => Array.isArray(entry) && entry.length <= maximum
    && entry.every(item => typeof item === "number" && Number.isFinite(item))
  if (!isRecord(value) || !isRecord(value.config) || !isRecord(value.minCasesRange)) return false
  const { config } = value
  const vitals = config.vitalQuestions
  return typeof config.enabled === "boolean"
    && isRecord(config.groups) && Object.values(config.groups).every(item => typeof item === "boolean")
    && Array.isArray(config.disabled) && config.disabled.length <= 500 && config.disabled.every(id => text(id, 100))
    && Array.isArray(value.automations) && value.automations.length <= 500
    && value.automations.every(item => isRecord(item) && text(item.id, 100) && text(item.group, 40)
      && text(item.labelEn, 200) && text(item.labelBg, 200) && text(item.detailEn, 600) && text(item.detailBg, 600))
    && numbers(config.dantroleneVialsMg, 10)
    && isRecord(vitals) && typeof vitals.enabled === "boolean" && finiteInteger(vitals.minCases, 1_000_000) && isRecord(vitals.tails)
    && Array.isArray(value.groups) && value.groups.length <= 20
    && value.groups.every(group => named(group) && isRecord(group) && text(group.detailEn, 600) && text(group.detailBg, 600))
    && Array.isArray(value.bands) && value.bands.length <= 20 && value.bands.every(named)
    && Array.isArray(value.signs) && value.signs.length <= 20 && value.signs.every(named)
    && numbers(value.tailSteps, 20) && typeof value.defaultTail === "number" && finiteInteger(value.defaultMinCases, 1_000_000)
    && finiteInteger(value.minCasesRange.min, 1_000_000) && finiteInteger(value.minCasesRange.max, 1_000_000)
    && numbers(value.vialSizesMg, 10)
    && (value.acceptance == null || acceptanceShape(value.acceptance))
    && (value.succession == null || successionShape(value.succession))
}

function successionShape(value: unknown): boolean {
  const count = (entry: unknown) => typeof entry === "number" && Number.isFinite(entry) && entry >= 0 && entry <= 1_000_000
  return Array.isArray(value) && value.length <= 500 && value.every(row => isRecord(row)
    && text(row.id, 100) && String(row.id).startsWith("succession:") && text(row.context, 40) && text(row.family, 40)
    && typeof row.child === "boolean" && text(row.from, 100) && text(row.to, 100) && text(row.fromBg, 200) && text(row.toBg, 200)
    && count(row.count) && count(row.total) && count(row.gapMinutes) && count(row.learnedCases) && count(row.minCases)
    && typeof row.share === "number" && row.share >= 0 && row.share <= 1
    && (row.source === "starting" || row.source === "learned"))
}

function acceptanceShape(value: unknown): boolean {
  return isRecord(value) && finiteInteger(value.days, 3650) && finiteInteger(value.cases, 10_000_000) && isRecord(value.byId)
    && Object.entries(value.byId).length <= 500
    && Object.values(value.byId).every(entry => isRecord(entry) && finiteInteger(entry.accepted, 100_000_000) && finiteInteger(entry.dismissed, 100_000_000))
}

/** Exported for the API's contract test: the view it sends must pass this. */
export function intraopReadingsShape(value: unknown): value is IntraopReadingsView {
  const count = (entry: unknown, maximum = 100_000_000) => typeof entry === "number" && Number.isInteger(entry) && entry >= 0 && entry <= maximum
  const reading = (entry: unknown) => typeof entry === "number" && Number.isFinite(entry) && entry >= -1000 && entry <= 10_000
  const nullableReading = (entry: unknown) => entry === null || reading(entry)
  const named = (entry: unknown) => isRecord(entry) && text(entry.key, 32) && text(entry.labelEn, 200) && text(entry.labelBg, 200)
  if (!isRecord(value) || !text(value.generatedAt, 64) || !isRecord(value.config) || !isRecord(value.minCasesRange)) return false
  const { config } = value
  return typeof config.enabled === "boolean" && finiteInteger(config.minCases, 1_000_000) && isRecord(config.tails)
    && typeof value.hypertensionUsesStatistics === "boolean"
    && Array.isArray(value.bands) && value.bands.length <= 20 && value.bands.every(band => named(band) && isRecord(band) && isRecord(band.fixed)
      && finiteInteger(band.fixed.tachycardiaAbove, 1000) && finiteInteger(band.fixed.bradycardiaBelow, 1000)
      && (band.fixed.hypotension === null || (isRecord(band.fixed.hypotension) && text(band.fixed.hypotension.sign, 8)
        && finiteInteger(band.fixed.hypotension.from, 1000) && finiteInteger(band.fixed.hypotension.to, 1000))))
    && Array.isArray(value.signs) && value.signs.length <= 20 && value.signs.every(sign => named(sign) && isRecord(sign)
      && text(sign.shortEn, 16) && text(sign.shortBg, 16) && text(sign.unit, 16))
    && Array.isArray(value.tailSteps) && value.tailSteps.length <= 20 && value.tailSteps.every(step => typeof step === "number" && Number.isFinite(step) && step > 0 && step <= 50)
    && typeof value.defaultTail === "number" && finiteInteger(value.defaultMinCases, 1_000_000)
    && finiteInteger(value.minCasesRange.min, 1_000_000) && finiteInteger(value.minCasesRange.max, 1_000_000)
    && isRecord(value.stats) && Object.values(value.stats).every(signs => isRecord(signs) && Object.values(signs).every(entry => isRecord(entry)
      && reading(entry.min) && count(entry.cases) && Array.isArray(entry.counts) && entry.counts.length <= 2_000 && entry.counts.every(item => count(item))))
    && Array.isArray(value.caseColumns) && value.caseColumns.length <= 12 && value.caseColumns.every(column => text(column, 32))
    && isRecord(value.cases) && Object.values(value.cases).every(list => Array.isArray(list) && list.length <= 5_000
      && list.every(row => Array.isArray(row) && row.length === (value.caseColumns as unknown[]).length && row.every(nullableReading)))
    && Array.isArray(value.history) && value.history.length <= 120 && value.history.every(month => isRecord(month) && text(month.month, 16) && isRecord(month.limits)
      && Object.values(month.limits).every(signs => isRecord(signs) && Object.values(signs).every(entry => isRecord(entry) && count(entry.cases)
        && Array.isArray(entry.low) && entry.low.length <= 20 && entry.low.every(nullableReading)
        && Array.isArray(entry.high) && entry.high.length <= 20 && entry.high.every(nullableReading))))
}

/** Exported for the API's contract test: the view it sends must pass this. */
export function indicatorsShape(value: unknown): value is IndicatorsView {
  const nullableNumber = (entry: unknown) => entry === null || (typeof entry === "number" && Number.isFinite(entry))
  const config = (entry: unknown) => isRecord(entry) && Array.isArray(entry.hypotensionBands) && entry.hypotensionBands.length <= 20
    && entry.hypotensionBands.every(band => isRecord(band) && text(band.key, 32) && text(band.labelEn, 200) && text(band.labelBg, 200)
      && finiteInteger(band.fromDays, 100_000) && (band.toDays === null || finiteInteger(band.toDays, 100_000))
      && nullableNumber(band.mapBelow) && nullableNumber(band.sbpBelow))
    && [entry.spo2Below, entry.tempBelow, entry.painAbove, entry.paedAtLeast].every(item => typeof item === "number" && Number.isFinite(item))
    && typeof entry.namedClinicians === "boolean"
  return isRecord(value) && config(value.config) && config(value.defaults)
}

/** Exported for the API's contract test: the view it sends must pass this. */
export function operatingTheatresShape(value: unknown): value is OperatingTheatresView {
  return isRecord(value) && typeof value.enabled === "boolean" && Array.isArray(value.theatres) && value.theatres.length <= 5000
    && value.theatres.every(entry => isRecord(entry) && text(entry.id, 64) && text(entry.name, 200) && typeof entry.active === "boolean"
      && finiteInteger(entry.sortOrder, 1_000_000) && finiteInteger(entry.caseCount, 100_000_000))
}

/** Exported for the API's contract test: the view it sends must pass this. */
export function drugColorsShape(value: unknown): value is DrugColorsView {
  if (!isRecord(value)) return false
  const hex = (entry: unknown) => typeof entry === "string" && HEX_COLOR.test(entry)
  const drug = (entry: unknown) => isRecord(entry) && text(entry.name, 200) && (entry.labelBg === null || text(entry.labelBg, 200))
    && hex(entry.bundledColor) && (entry.color === null || hex(entry.color))
    && typeof entry.bolus === "boolean" && typeof entry.infusion === "boolean"
  const group = (entry: unknown) => isRecord(entry) && text(entry.name, 200) && text(entry.labelEn, 300) && text(entry.labelBg, 300)
    && hex(entry.bundledColor) && (entry.color === null || hex(entry.color))
    && Array.isArray(entry.drugs) && entry.drugs.length <= 2000 && entry.drugs.every(drug)
  return Array.isArray(value.palette) && value.palette.length <= 64
    && value.palette.every(entry => isRecord(entry) && hex(entry.hex) && text(entry.labelEn, 100) && text(entry.labelBg, 100))
    && Array.isArray(value.groups) && value.groups.length <= 500 && value.groups.every(group)
}

/** Exported for the API's contract test: the view it sends must pass this. */
const VITALS_KEYS = ["required", "bloodPressure", "heartRate", "respiratoryRate"] as const

export function preopSectionsShape(value: unknown): value is PreopSectionsView {
  if (!isRecord(value)) return false
  const populations = ["ADULT", "PEDIATRIC"]
  const fixedSection = (entry: unknown) => isRecord(entry) && text(entry.key, 64) && text(entry.labelEn, 200) && text(entry.labelBg, 200)
    && text(entry.reasonEn, 400) && text(entry.reasonBg, 400)
  const definition = (entry: unknown) => isRecord(entry) && text(entry.key, 64) && text(entry.labelEn, 200) && text(entry.labelBg, 200)
    && Array.isArray(entry.populations) && entry.populations.every(item => populations.includes(item as string))
    && (entry.requires === null || text(entry.requires, 64))
    && (entry.form === undefined || entry.form === "PREOP" || entry.form === "POSTOP")
  const option = (entry: unknown) => isRecord(entry) && text(entry.key, 80)
    && (PREOP_ORDER_LISTS as readonly unknown[]).includes(entry.list) && text(entry.kind, 32)
    && text(entry.labelEn, 200) && text(entry.labelBg, 200)
    && finiteInteger(entry.conceptId, 10_000_000_000) && typeof entry.bundled === "boolean" && typeof entry.enabled === "boolean"
    && finiteInteger(entry.sortOrder, 10_000) && (PREOP_HOURS_MODES as readonly unknown[]).includes(entry.hoursMode)
    && (entry.labTest === null || text(entry.labTest, 200))
  const config = (entry: unknown) => entry === null || (isRecord(entry) && isRecord(entry.sections)
    && Object.values(entry.sections).every(item => typeof item === "boolean")
    && Array.isArray(entry.orderOptions) && entry.orderOptions.length <= 200 && entry.orderOptions.every(option)
    && Array.isArray(entry.consultSpecialtyKeys) && entry.consultSpecialtyKeys.every(item => text(item, 20))
    && (entry.vitals === undefined || (isRecord(entry.vitals) && VITALS_KEYS.every(key => typeof (entry.vitals as Record<string, unknown>)[key] === "boolean")))
    && (entry.medicationsFreeText === undefined || typeof entry.medicationsFreeText === "boolean")
    && (entry.diagnosesFreeText === undefined || typeof entry.diagnosesFreeText === "boolean")
    && (entry.patientQuestionnaire === undefined || typeof entry.patientQuestionnaire === "boolean")
    && (entry.fastingMinimumHours === undefined || (isRecord(entry.fastingMinimumHours)
      && Object.values(entry.fastingMinimumHours).every(hours => typeof hours === "number" && Number.isFinite(hours) && hours >= 0 && hours <= 24))))
  const fastingView = (entry: unknown) => isRecord(entry) && text(entry.guideline, 100) && Array.isArray(entry.categories)
    && entry.categories.length <= 10 && entry.categories.every(item => isRecord(item) && text(item.key, 40)
      && text(item.labelEn, 200) && text(item.labelBg, 200) && typeof item.guidelineHours === "number" && Number.isFinite(item.guidelineHours))
  const labelled = (entry: unknown) => isRecord(entry) && text(entry.labelEn, 300) && text(entry.labelBg, 300)
  return Array.isArray(value.definitions) && value.definitions.every(definition)
    && (value.vitalsSwitches === undefined || (Array.isArray(value.vitalsSwitches) && value.vitalsSwitches.length === VITALS_KEYS.length
      && value.vitalsSwitches.every(entry => labelled(entry) && VITALS_KEYS.includes((entry as { key: unknown }).key as typeof VITALS_KEYS[number]))))
    && (value.medicationsFreeText === undefined || labelled(value.medicationsFreeText))
    && (value.diagnosesFreeText === undefined || labelled(value.diagnosesFreeText))
    && (value.patientQuestionnaire === undefined || (labelled(value.patientQuestionnaire)
      && ((value.patientQuestionnaire as { url?: unknown }).url === null || isQuestionnaireWardUrl((value.patientQuestionnaire as { url?: unknown }).url))))
    && (value.fasting === undefined || (isRecord(value.fasting) && populations.every(population => fastingView((value.fasting as Record<string, unknown>)[population]))))
    && Array.isArray(value.fixed) && value.fixed.every(fixedSection)
    && (value.postopFixed === undefined || (Array.isArray(value.postopFixed) && value.postopFixed.every(fixedSection)))
    && Array.isArray(value.specialties) && value.specialties.length <= 500 && value.specialties.every(item => isRecord(item)
      && text(item.key, 20) && text(item.labelEn, 300) && text(item.labelBg, 300) && typeof item.clinical === "boolean" && typeof item.doctor === "boolean")
    && Array.isArray(value.holdHours) && value.holdHours.every(item => finiteInteger(item, 10_000))
    && isRecord(value.configs) && populations.every(population => config((value.configs as Record<string, unknown>)[population]))
}

function preopAdministrationShape(value: unknown): value is PreopAdministrationView {
  if (!isRecord(value) || !Array.isArray(value.catalog)) return false
  if (value.sections !== undefined && !preopSectionsShape(value.sections)) return false
  const option = (entry: unknown): boolean => isRecord(entry)
    && text(entry.key, 128)
    && text(entry.labelEn, 512)
    && text(entry.labelBg, 512)
    && (entry.omopConceptId === null || finiteInteger(entry.omopConceptId, 10_000_000_000))
    && nullableText(entry.omopVocabulary, 128)
    && nullableText(entry.omopSourceCode, 512)
  const question = (entry: unknown): boolean => isRecord(entry)
    && text(entry.stableKey, 128)
    && text(entry.catalogVersion, 64)
    && text(entry.section, 128)
    && Array.isArray(entry.applicability)
    && entry.applicability.every(item => text(item, 32))
    && text(entry.answerType, 32)
    && text(entry.labelEn, 512)
    && text(entry.labelBg, 512)
    && typeof entry.requiredDefault === "boolean"
    && (entry.fixedInForm === undefined || typeof entry.fixedInForm === "boolean")
    && typeof entry.allowUnknown === "boolean"
    && typeof entry.allowNotApplicable === "boolean"
    && nullableText(entry.conditionalRuleKey, 128)
    && nullableText(entry.omopDomain, 64)
    && (entry.omopConceptId === null || finiteInteger(entry.omopConceptId, 10_000_000_000))
    && nullableText(entry.omopVocabulary, 128)
    && nullableText(entry.omopSourceCode, 512)
    && Array.isArray(entry.options)
    && entry.options.every(option)
  if (!value.catalog.every(question)) return false
  const profile = (entry: unknown): boolean => isRecord(entry) && text(entry.id, 128)
    && finiteInteger(entry.version, 10_000)
    && text(entry.catalogVersion, 64)
    && text(entry.status, 32)
    && nullableIso(entry.publishedAt)
    && Array.isArray(entry.questions)
    && entry.questions.every(item => isRecord(item)
      && text(item.stableKey, 128)
      && typeof item.enabled === "boolean"
      && typeof item.required === "boolean"
      && finiteInteger(item.sortOrder, 10_000))
  if (value.activeProfile !== null && !profile(value.activeProfile)) return false
  if (value.activeProfiles === undefined) return true
  return isRecord(value.activeProfiles) && profile(value.activeProfiles.ADULT) && profile(value.activeProfiles.PEDIATRIC)
}

function parseView(value: unknown): ControlPlaneView | null {
  if (!isRecord(value) || value.schemaVersion !== 4
    || !isRecord(value.pediatricMode)
    || !isRecord(value.research) || !isRecord(value.central)
    || !isRecord(value.guidance) || !isRecord(value.externalAi)
    || !isRecord(value.patientIdentifier) || !isRecord(value.ehrTransport)
    || !isRecord(value.ehrVitalCodes)) return null
  if (value.caseVisibility !== undefined && (!isRecord(value.caseVisibility)
    || typeof value.caseVisibility.enabled !== "boolean"
    || typeof value.caseVisibility.changeReasonRecorded !== "boolean"
    || !nullableIso(value.caseVisibility.changedAt)
    || !nullableIso(value.caseVisibility.updatedAt))) return null
  if (typeof value.pediatricMode.enabled !== "boolean"
    || typeof value.pediatricMode.productionReady !== "boolean"
    || typeof value.pediatricMode.releaseReviewed !== "boolean"
    || !text(value.pediatricMode.rulesetVersion, 128)
    || !text(value.pediatricMode.bundledRulesetVersion, 128)
    || value.pediatricMode.bundledRulesetVersion !== value.pediatricMode.rulesetVersion
    || !text(value.pediatricMode.minimumClientVersion, 64)
    || typeof value.pediatricMode.reviewedDoseProfilesRequired !== "boolean") return null
  const research = value.research
  if (!isRecord(research.policy)
    || !finiteInteger(research.policy.defaultExpiryDays, 365)
    || !finiteInteger(research.policy.maximumExpiryDays, 365)
    || !Array.isArray(research.accounts) || !Array.isArray(research.institutions)
    || !Array.isArray(research.grants) || !Array.isArray(research.omopRequests)) return null
  for (const account of research.accounts) {
    if (!isRecord(account) || !text(account.id, 128) || !nullableText(account.email, 254)
      || !text(account.name, 512) || !nullableText(account.institutionId, 128)
      || (account.accountKind !== "CLINICAL" && account.accountKind !== "RESEARCH_ONLY")
      || !["MEMBER", "HEAD_OF_DEPT", "ADMIN", "RESEARCHER"].includes(String(account.role))) return null
  }
  for (const institution of research.institutions) {
    if (!isRecord(institution) || !text(institution.id, 128) || !text(institution.name, 512)) return null
  }
  for (const grant of research.grants) {
    if (!isRecord(grant) || !text(grant.id, 128) || !text(grant.userId, 128)
      || !text(grant.userName, 512) || !nullableText(grant.userEmail, 254)
      || !nullableText(grant.institutionId, 128) || !nullableText(grant.institutionName, 512)
      || typeof grant.allInstitutions !== "boolean"
      // Until 1.5.5 this required the purpose text, which the API stopped
      // sending in 1.2.0: one research grant made every Hospital control blank.
      || !(typeof grant.purposeRecorded === "boolean" || text(grant.purpose, 500))
      || !["canQuery", "canInspectCases", "canExportCsv", "canExportJson", "canExportOmop", "canShare", "active"]
        .every(key => typeof grant[key] === "boolean")
      || !nullableIso(grant.expiresAt) || !nullableIso(grant.revokedAt)
      || !nullableIso(grant.supersededAt) || !nullableText(grant.supersededById, 128)
      || !iso(grant.createdAt)) return null
  }
  for (const request of research.omopRequests) {
    if (!isRecord(request) || !text(request.id, 128) || !text(request.requesterId, 128)
      || !text(request.requesterName, 512) || !nullableText(request.requesterEmail, 254)
      || !text(request.name, 120) || !nullableText(request.purpose, 500)
      || (request.format !== "omop-csv" && request.format !== "omop-json")
      || !text(request.grantId, 128) || !hash(request.definitionHash)
      || !hash(request.snapshotHash) || !finiteInteger(request.snapshotCaseCount)
      || !Array.isArray(request.scopeInstitutionIds)
      || !request.scopeInstitutionIds.every(item => text(item, 128))
      || !iso(request.createdAt)) return null
  }

  const central = value.central
  const clientCertificate = certificate(central.clientCertificate)
  const caCertificate = certificate(central.caCertificate)
  if (central.disabledByDefault !== true || central.pushOnly !== true
    || typeof central.credentialsPresent !== "boolean" || !nullableText(central.endpoint, 2048)
    || !nullableText(central.siteId, 128) || !nullableText(central.siteCode, 64)
    || !nullableText(central.institutionId, 128) || typeof central.transportLocked !== "boolean"
    || !nullableHash(central.transportConfigurationHash) || !nullableIso(central.transportConfiguredAt)
    || clientCertificate === false || caCertificate === false
    || !nullableText(central.signingKeyId, 256)
    || !nullableText(central.centralEncryptionKeyId, 256)
    || !nullableText(central.receiptSigningKeyId, 256)
    || !isRecord(central.compatibility) || !text(central.compatibility.localManifestVersion, 64)
    || !Array.isArray(central.compatibility.supportedManifestVersions)
    || !central.compatibility.supportedManifestVersions.every(item => text(item, 64))
    || typeof central.compatibility.compatible !== "boolean"
    || !(central.compatibility.maximumUploadBytes === null || finiteInteger(central.compatibility.maximumUploadBytes))
    || !(central.compatibility.multipartChunkBytes === null || finiteInteger(central.compatibility.multipartChunkBytes))
    || typeof central.enrolled !== "boolean" || !nullableIso(central.enrolledAt)
    || !nullableIso(central.lastCapabilitiesAt) || !nullableIso(central.lastDeliveryAt)
    || !finiteInteger(central.nextSequence) || !nullableText(central.lastAcceptedBatchId, 128)
    || !finiteInteger(central.casesAwaitingExport) || !isRecord(central.queuesByStatus)
    || !Object.values(central.queuesByStatus).every(item => finiteInteger(item))
    || !Array.isArray(central.batches)) return null
  if (central.policy !== null && (!isRecord(central.policy)
    || typeof central.policy.enabled !== "boolean"
    || typeof central.policy.includeRedactedText !== "boolean"
    || !text(central.policy.redactionProfile, 80) || !nullableIso(central.policy.approvedAt))) return null
  for (const batch of central.batches) {
    if (!isRecord(batch) || !text(batch.id, 128) || !finiteInteger(batch.sequence)
      || !text(batch.status, 64) || !nullableIso(batch.cutoffFrom) || !iso(batch.cutoffTo)
      || !nullableHash(batch.manifestHash) || !nullableHash(batch.ciphertextSha256)
      || !nullableHash(batch.receiptHash) || !finiteInteger(batch.attemptCount)
      || !nullableIso(batch.nextAttemptAt) || !nullableText(batch.errorCode, 128)
      || !iso(batch.createdAt) || !nullableIso(batch.generatedAt)
      || !nullableIso(batch.acceptedAt) || !finiteInteger(batch.caseCount)) return null
  }
  const guidance = value.guidance
  if (typeof guidance.adultEnabled !== "boolean"
    || typeof guidance.pediatricEnabled !== "boolean"
    || !nullableIso(guidance.updatedAt)
    || !isRecord(guidance.baselines)) return null
  const adultBaseline = clinicalBaseline(guidance.baselines.adult, "ADULT")
  const pediatricBaseline = clinicalBaseline(guidance.baselines.pediatric, "PEDIATRIC")
  if (!adultBaseline || !pediatricBaseline
    || value.pediatricMode.productionReady !== pediatricBaseline.baselineReady) return null
  if (typeof value.externalAi.externalAiEnabled !== "boolean"
    || value.externalAi.provider !== "MISTRAL"
    || typeof value.externalAi.credentialStored !== "boolean"
    || typeof value.externalAi.providerConfigured !== "boolean"
    || !["ENABLED", "DISABLED_BY_DEPLOYMENT", "PROVIDER_NOT_CONFIGURED"]
      .includes(String(value.externalAi.capability))
    || !nullableIso(value.externalAi.credentialConfiguredAt)
    || !nullableIso(value.externalAi.credentialChangedAt)
    || !nullableIso(value.externalAi.policyChangedAt)
    || !nullableIso(value.externalAi.updatedAt)
    || !optionalModel(value.externalAi.advisorModel)
    || !optionalModel(value.externalAi.visionModel)
    || !optionalModelList(value.externalAi.advisorModelOptions)
    || !optionalModelList(value.externalAi.visionModelOptions)
    || !(value.externalAi.modelsChangedAt === undefined || nullableIso(value.externalAi.modelsChangedAt))
    || !(value.externalAi.labScan === undefined || labScanSettingsView(value.externalAi.labScan))) return null
  if (typeof value.patientIdentifier.egnPermitted !== "boolean"
    || !(value.patientIdentifier.admissionNumberVisible === undefined || typeof value.patientIdentifier.admissionNumberVisible === "boolean")
    || typeof value.patientIdentifier.changeReasonRecorded !== "boolean"
    || !nullableIso(value.patientIdentifier.changedAt)
    || !nullableIso(value.patientIdentifier.updatedAt)) return null
  const ehrTransportValue = value.ehrTransport.transport
  if (!(ehrTransportValue === null || ["FOLDER", "FHIR", "HL7V2"].includes(String(ehrTransportValue)))
    || typeof value.ehrTransport.policyEnabled !== "boolean"
    || typeof value.ehrTransport.credentialStored !== "boolean"
    || typeof value.ehrTransport.providerConfigured !== "boolean"
    // The API has reported ENDPOINT_NOT_CONFIGURED since 1.4.0 -- FHIR chosen,
    // a credential stored, no endpoint yet, which is exactly the state between
    // the two saves the browser asks for in that order. This allowlist never
    // learned about it, so the one appliance state that path always passes
    // through failed this check, and failing this one field discards the
    // whole composed response: every other section on Hospital controls went
    // blank too, not just EHR, and stayed blank on every later reload because
    // the state does not change itself.
    || !["ENABLED", "DISABLED_BY_DEPLOYMENT", "CREDENTIAL_NOT_CONFIGURED", "ENDPOINT_NOT_CONFIGURED"]
      .includes(String(value.ehrTransport.capability))
    || !["STATIC_BEARER", "OAUTH2_CLIENT_CREDENTIALS"]
      .includes(String(value.ehrTransport.authMode))
    || !nullableIso(value.ehrTransport.endpointChangedAt)
    || !nullableIso(value.ehrTransport.credentialConfiguredAt)
    || !nullableIso(value.ehrTransport.credentialChangedAt)
    || !nullableIso(value.ehrTransport.transportChangedAt)
    || !(value.ehrTransport.stagingRetentionDays === undefined
      || (Number.isInteger(value.ehrTransport.stagingRetentionDays)
        && Number(value.ehrTransport.stagingRetentionDays) >= 1 && Number(value.ehrTransport.stagingRetentionDays) <= 14))
    || !(value.ehrTransport.stagingRetentionChangedAt === undefined || nullableIso(value.ehrTransport.stagingRetentionChangedAt))
    || !(value.ehrTransport.folderRequestsEnabled === undefined || typeof value.ehrTransport.folderRequestsEnabled === "boolean")
    || !(value.ehrTransport.folderRequestsChangedAt === undefined || nullableIso(value.ehrTransport.folderRequestsChangedAt))
    || !nullableIso(value.ehrTransport.updatedAt)) return null
  if (!ehrLabCodesShape(value.ehrLabCodes)) return null
  if (!ehrVitalCodesShape(value.ehrVitalCodes)) return null
  if (value.ehrMedicationCodes !== undefined && !ehrMedicationCodesShape(value.ehrMedicationCodes)) return null
  if (!ehrCodeSystemsShape(value.ehrCodeSystems)) return null
  if (value.ehrFolder !== undefined && value.ehrFolder !== null && !ehrFolderShape(value.ehrFolder)) return null
  if (value.preoperative !== undefined && (!isRecord(value.preoperative)
    || value.preoperative.scope !== "APPLIANCE_WIDE"
    || !text(value.preoperative.catalogVersion, 64)
    || value.preoperative.source !== "BUNDLED_IMMUTABLE_CATALOG"
    || !text(value.preoperative.profileAdministrationPath, 256)
    || (value.preoperative.administration !== undefined && !preopAdministrationShape(value.preoperative.administration))
    || (value.preoperative.documents !== undefined && !preopDocumentsShape(value.preoperative.documents)))) return null
  return {
    ...value,
    // A colour list Status cannot read hides that page only, not every control.
    drugColors: drugColorsShape(value.drugColors) ? value.drugColors : null,
    operatingTheatres: operatingTheatresShape(value.operatingTheatres) ? value.operatingTheatres : null,
    indicators: indicatorsShape(value.indicators) ? value.indicators : null,
    intraopAutomation: intraopAutomationShape(value.intraopAutomation) ? value.intraopAutomation : null,
    caseActivity: caseActivityShape(value.caseActivity) ? value.caseActivity : null,
    quickLogin: quickLoginShape(value.quickLogin) ? value.quickLogin : null,
    preoperative: isRecord(value.preoperative) ? value.preoperative as ControlPlaneView["preoperative"] : {
      scope: "APPLIANCE_WIDE",
      catalogVersion: "1.4.8",
      source: "BUNDLED_IMMUTABLE_CATALOG",
      profileAdministrationPath: "/v1/preop/profile",
    },
  } as unknown as ControlPlaneView
}

function ehrFolderShape(value: unknown): boolean {
  return isRecord(value)
    && finiteInteger(value.waiting, 1_000_000_000)
    && (value.oldestWaitingSeconds === null || finiteInteger(value.oldestWaitingSeconds, 1_000_000_000))
    && nullableIso(value.lastReadAt)
    && isRecord(value.last24h)
    && finiteInteger(value.last24h.imported, 1_000_000_000)
    && finiteInteger(value.last24h.rejected, 1_000_000_000)
    && Array.isArray(value.recentRejections)
    && value.recentRejections.length <= 20
    && value.recentRejections.every(entry => isRecord(entry)
      && text(entry.file, 512)
      && EHR_FOLDER_REJECT_REASONS.includes(entry.reason as EhrFolderRejectReason)
      && nullableIso(entry.at) && typeof entry.at === "string")
}

/**
 * A check's answer, rebuilt from known parts only: it is drawn from a file
 * someone else wrote and goes straight onto the operator's screen.
 */
export function ehrFileCheckFrom(value: unknown): EhrFileCheck {
  const report = isRecord(value) && isRecord(value.report) ? value.report : null
  if (!report || (report.outcome !== "would-import" && report.outcome !== "rejected")) {
    throw new ControlPlaneClientError("CONTROL_INVALID_RESPONSE")
  }
  const strings = (list: unknown, max = 128): string[] => Array.isArray(list)
    ? list.filter((entry): entry is string => typeof entry === "string" && entry.length <= max).slice(0, 100)
    : []
  const fields = isRecord(report.fields) ? report.fields : {}
  const labs = isRecord(report.labs) ? report.labs : null
  return {
    file: typeof report.file === "string" ? report.file.slice(0, 200) : "",
    outcome: report.outcome,
    reason: EHR_FOLDER_REJECT_REASONS.includes(report.reason as EhrFolderRejectReason) ? report.reason as EhrFolderRejectReason : null,
    identifierType: report.identifierType === "IZ" || report.identifierType === "EGN" ? report.identifierType : null,
    sourceMessageId: typeof report.sourceMessageId === "string" ? report.sourceMessageId.slice(0, 200) : null,
    accepted: strings(fields.accepted),
    ignored: Array.isArray(fields.ignored)
      ? fields.ignored.filter(isRecord).slice(0, 100).map(entry => ({ field: String(entry.field ?? "").slice(0, 128), reason: String(entry.reason ?? "").slice(0, 64) }))
      : [],
    unknownKeys: strings(report.unknownKeys),
    labs: labs ? {
      received: Number.isInteger(labs.received) ? Number(labs.received) : 0,
      undated: Number.isInteger(labs.undated) ? Number(labs.undated) : 0,
      unmappedCodes: Array.isArray(labs.unmappedCodes)
        ? labs.unmappedCodes.filter(isRecord).slice(0, 100).map(entry => ({
          system: String(entry.system ?? "").slice(0, 512),
          code: String(entry.code ?? "").slice(0, 512),
          display: String(entry.display ?? "").slice(0, 512),
        }))
        : [],
    } : null,
  }
}

/** Validated for the lab map's reason: its rows become answers in a form. */
function ehrCodeSystemsShape(value: unknown): boolean {
  if (!isRecord(value) || !Array.isArray(value.waiting) || !Array.isArray(value.answered)) return false
  const row = (entry: unknown, answered: boolean): boolean => isRecord(entry)
    && typeof entry.system === "string" && entry.system.trim().length > 0 && entry.system.length <= 2048
    && (answered
      ? EHR_CODE_LIST_ANSWERS.includes(entry.list as EhrCodeListAnswer)
      : entry.list === null)
    && Array.isArray(entry.seenIn) && entry.seenIn.every(field => text(field, 32))
    && nullableText(entry.sampleCode, 512) && nullableText(entry.sampleLabel, 512)
    && finiteInteger(entry.seenCount, 1_000_000_000)
    && nullableIso(entry.lastSeenAt) && nullableIso(entry.answeredAt)
  return value.waiting.every(entry => row(entry, false)) && value.answered.every(entry => row(entry, true))
}

/**
 * Validated like everything else here rather than trusted.
 *
 * Status renders whatever this returns into a form whose values become a
 * mapping, so a malformed list is not a display bug — it is an operator being
 * offered a choice that writes something unintended. The lists may be empty;
 * every site's are, on its first day.
 */
function ehrLabCodesShape(value: unknown): boolean {
  if (!isRecord(value)) return false
  if (!Array.isArray(value.unmapped) || !Array.isArray(value.mapped) || !Array.isArray(value.tests)) {
    return false
  }
  const codeShape = (row: unknown, mapped: boolean): boolean => {
    if (!isRecord(row)) return false
    if (typeof row.system !== "string" || !text(row.code, 512)) return false
    if (!(row.reportedLabel === null || text(row.reportedLabel, 512))) return false
    if (!finiteInteger(row.seenCount, 1_000_000_000)) return false
    if (!nullableIso(row.lastSeenAt)) return false
    if (!mapped) return true
    return Boolean(text(row.test, 200))
      && (row.assumedUnit === null || Boolean(text(row.assumedUnit, 64)))
      && typeof row.mappedAt === "string"
  }
  return value.unmapped.every(row => codeShape(row, false))
    && value.mapped.every(row => codeShape(row, true))
    && value.tests.every(row => isRecord(row)
      && Boolean(text(row.name, 200))
      && typeof row.unit === "string"
      && Boolean(text(row.category, 200)))
}

function ehrVitalCodesShape(value: unknown): boolean {
  if (!isRecord(value) || !Array.isArray(value.unmapped) || !Array.isArray(value.mapped)
    || !Array.isArray(value.fields) || !value.fields.every(field => text(field, 64))) return false
  const fields = value.fields as unknown[]
  const rowShape = (row: unknown, mapped: boolean): boolean => {
    if (!isRecord(row)) return false
    if (typeof row.system !== "string" || !text(row.code, 512)) return false
    if (!(row.reportedLabel === null || text(row.reportedLabel, 512))) return false
    if (!text(row.field, 64) || !finiteInteger(row.seenCount, 1_000_000_000)) return false
    if (!nullableIso(row.lastSeenAt) || !nullableIso(row.mappedAt)) return false
    return mapped
      ? fields.includes(row.field as string) && row.mappedAt !== null
      : row.field === ""
  }
  return value.unmapped.every(row => rowShape(row, false))
    && value.mapped.every(row => rowShape(row, true))
}

function ehrMedicationCodesShape(value: unknown): boolean {
  if (!isRecord(value) || !Array.isArray(value.unmapped) || !Array.isArray(value.mapped)
    || !Array.isArray(value.drugs)) return false
  const base = (row: unknown): boolean => isRecord(row)
    && typeof row.system === "string"
    && Boolean(text(row.code, 512))
    && (row.reportedLabel === null || Boolean(text(row.reportedLabel, 512)))
    && finiteInteger(row.seenCount, 1_000_000_000)
    && nullableIso(row.lastSeenAt)
    && nullableIso(row.mappedAt)
  const unmapped = value.unmapped.every(row => base(row))
  const mapped = value.mapped.every(row => base(row)
    && Boolean(text(row.drugId, 128))
    && Boolean(text(row.drugName, 512))
    && nullableText(row.inn, 512)
    && nullableText(row.atcCode, 64))
  const drugs = value.drugs.every(row => isRecord(row)
    && Boolean(text(row.id, 128))
    && Boolean(text(row.name, 512))
    && nullableText(row.inn, 512)
    && nullableText(row.atcCode, 64)
    && nullableText(row.form, 256)
    && nullableText(row.strength, 256))
  const candidates = value.unmapped.every(row => !isRecord(row) || row.candidates === undefined || (Array.isArray(row.candidates) && row.candidates.every(medicationCandidateShape)))
  return unmapped && mapped && drugs && candidates
}

function medicationCandidateShape(candidate: unknown): boolean {
  return isRecord(candidate)
    && Boolean(text(candidate.id, 128))
    && (candidate.catalogId === undefined || (typeof candidate.catalogId === "string" && MEDICATION_CATALOG_ID.test(candidate.catalogId)))
    && Boolean(text(candidate.name, 512))
    && nullableText(candidate.inn, 512)
    && nullableText(candidate.atcCode, 64)
    && nullableText(candidate.form, 256)
    && nullableText(candidate.strength, 256)
}
type Fetch = typeof globalThis.fetch

export class ControlPlaneClient implements ControlPlanePort {
  private readonly baseUrl: string | null

  constructor(
    url: string | null,
    private readonly bearer: string | null,
    private readonly timeoutMs: number,
    private readonly fetchImpl: Fetch = globalThis.fetch,
  ) {
    this.baseUrl = url?.replace(/\/$/, "") ?? null
  }

  private async request(path: string, init: RequestInit = {}, timeoutMs = this.timeoutMs): Promise<unknown> {
    if (!this.baseUrl || !this.bearer) throw new ControlPlaneClientError("CONTROL_NOT_CONFIGURED")
    let response: Response
    try {
      response = await this.fetchImpl(`${this.baseUrl}${path}`, {
        ...init,
        headers: {
          authorization: `Bearer ${this.bearer}`,
          ...(init.body ? { "content-type": "application/json" } : {}),
        },
        signal: AbortSignal.timeout(timeoutMs),
      })
    } catch {
      throw new ControlPlaneClientError("CONTROL_UNAVAILABLE")
    }
    const body = await response.text()
    if (Buffer.byteLength(body, "utf8") > 2_097_152) {
      throw new ControlPlaneClientError("CONTROL_INVALID_RESPONSE")
    }
    const value = safeJsonParse(body)
    if (!response.ok) {
      const code = isRecord(value) && text(value.code, 128) && /^[A-Z0-9_]+$/.test(value.code)
        ? value.code : "CONTROL_FAILED"
      throw new ControlPlaneClientError(code)
    }
    return value
  }

  async get(): Promise<ControlPlaneView> {
    const parsed = parseView(await this.request(""))
    if (!parsed) throw new ControlPlaneClientError("CONTROL_INVALID_RESPONSE")
    return parsed
  }

  private async mutate(path: string, body: unknown, method = "POST"): Promise<void> {
    await this.request(path, { method, body: JSON.stringify(body) })
  }

  issueGrant(input: ResearchGrantInput): Promise<void> {
    return this.mutate("/research/grants", input)
  }
  revokeGrant(id: string, reason: string): Promise<void> {
    return this.mutate(`/research/grants/${encodeURIComponent(id)}/revoke`, { reason })
  }
  approveOmop(id: string, reason: string): Promise<void> {
    return this.mutate(`/research/omop/${encodeURIComponent(id)}/approve`, { reason })
  }
  configureCentral(input: Parameters<ControlPlanePort["configureCentral"]>[0]): Promise<void> {
    return this.mutate("/central/transport", input)
  }
  setCentralPolicy(input: Parameters<ControlPlanePort["setCentralPolicy"]>[0]): Promise<void> {
    return this.mutate("/central/policy", input)
  }
  retryCentralBatch(id: string, reason: string): Promise<void> {
    return this.mutate(`/central/batches/${encodeURIComponent(id)}/retry`, { reason })
  }
  setGuidance(input: Parameters<ControlPlanePort["setGuidance"]>[0]): Promise<void> {
    return this.mutate("/guidance", input)
  }
  setClinicalSets(input: Parameters<ControlPlanePort["setClinicalSets"]>[0]): Promise<void> {
    return this.mutate("/guidance/sets", input)
  }
  setCaseVisibilityPolicy(input: Parameters<ControlPlanePort["setCaseVisibilityPolicy"]>[0]): Promise<void> {
    return this.mutate("/case-visibility", input)
  }
  setHospitalName(input: Parameters<ControlPlanePort["setHospitalName"]>[0]): Promise<void> {
    return this.mutate("/hospital-name", input)
  }
  async hospitalLogo(institutionId: string): Promise<string | null> {
    const value = await this.request(`/hospital-logo?institutionId=${encodeURIComponent(institutionId)}`)
    return isRecord(value) && typeof value.logoDataUrl === "string" ? value.logoDataUrl : null
  }
  setHospitalLogo(input: Parameters<ControlPlanePort["setHospitalLogo"]>[0]): Promise<void> {
    return this.mutate("/hospital-logo", input)
  }
  setExternalAiPolicy(input: Parameters<ControlPlanePort["setExternalAiPolicy"]>[0]): Promise<void> {
    return this.mutate("/external-ai/policy", input)
  }
  replaceExternalAiCredential(
    input: Parameters<ControlPlanePort["replaceExternalAiCredential"]>[0],
  ): Promise<void> {
    return this.mutate("/external-ai/credential", input)
  }
  removeExternalAiCredential(reason: string): Promise<void> {
    return this.mutate("/external-ai/credential", { reason }, "DELETE")
  }
  setLabScanSettings(input: Parameters<ControlPlanePort["setLabScanSettings"]>[0]): Promise<void> {
    return this.mutate("/external-ai/lab-scan", input)
  }
  async testLabScan(input: Parameters<ControlPlanePort["testLabScan"]>[0]): Promise<LabScanTestResult> {
    // A scan waits on the AI provider (up to 45 s there), not on the appliance alone.
    const value = await this.request("/external-ai/lab-scan/test", { method: "POST", body: JSON.stringify(input) }, 65_000)
    const result = labScanTestResult(value)
    if (!result) throw new ControlPlaneClientError("CONTROL_INVALID_RESPONSE")
    return result
  }
  setExternalAiModels(input: Parameters<ControlPlanePort["setExternalAiModels"]>[0]): Promise<void> {
    return this.mutate("/external-ai/models", input)
  }
  setPatientIdentifierPolicy(
    input: Parameters<ControlPlanePort["setPatientIdentifierPolicy"]>[0],
  ): Promise<void> {
    return this.mutate("/patient-identifier", input)
  }
  setEhrTransportPolicy(
    input: Parameters<ControlPlanePort["setEhrTransportPolicy"]>[0],
  ): Promise<void> {
    return this.mutate("/ehr-transport/policy", input)
  }
  setEhrStagingRetention(
    input: Parameters<ControlPlanePort["setEhrStagingRetention"]>[0],
  ): Promise<void> {
    return this.mutate("/ehr-transport/retention", input)
  }
  setEhrTransportEndpoint(
    input: Parameters<ControlPlanePort["setEhrTransportEndpoint"]>[0],
  ): Promise<void> {
    return this.mutate("/ehr-transport/endpoint", input)
  }
  setEhrIdentifierSystems(
    input: Parameters<ControlPlanePort["setEhrIdentifierSystems"]>[0],
  ): Promise<void> {
    return this.mutate("/ehr-transport/identifier-systems", input)
  }
  setEhrFolderRequests(
    input: Parameters<ControlPlanePort["setEhrFolderRequests"]>[0],
  ): Promise<void> {
    return this.mutate("/ehr-transport/folder-requests", input)
  }
  async checkEhrFile(
    input: Parameters<ControlPlanePort["checkEhrFile"]>[0],
  ): ReturnType<ControlPlanePort["checkEhrFile"]> {
    return ehrFileCheckFrom(await this.request("/ehr-transport/check-file", {
      method: "POST",
      body: JSON.stringify(input),
    }))
  }
  async discoverEhrTransport(
    input: Parameters<ControlPlanePort["discoverEhrTransport"]>[0],
  ): ReturnType<ControlPlanePort["discoverEhrTransport"]> {
    const value = await this.request("/ehr-transport/discover", {
      method: "POST",
      body: JSON.stringify(input),
    })
    const record = isRecord(value) ? value : {}
    return {
      capabilities: record.capabilities ?? null,
      // Filtered rather than trusted: this is a list drawn from a hospital
      // server's response and it goes on screen for an operator to choose from.
      identifierSystems: Array.isArray(record.identifierSystems)
        ? record.identifierSystems.filter((entry): entry is string => typeof entry === "string")
        : [],
      patientFound: typeof record.patientFound === "boolean" ? record.patientFound : null,
      probeErrorCode: typeof record.probeErrorCode === "string" ? record.probeErrorCode : null,
    }
  }
  replaceEhrTransportCredential(
    input: Parameters<ControlPlanePort["replaceEhrTransportCredential"]>[0],
  ): Promise<void> {
    return this.mutate("/ehr-transport/credential", input)
  }
  removeEhrTransportCredential(reason: string): Promise<void> {
    return this.mutate("/ehr-transport/credential", { reason }, "DELETE")
  }
  mapEhrLabCode(input: Parameters<ControlPlanePort["mapEhrLabCode"]>[0]): Promise<void> {
    return this.mutate("/ehr-lab-codes", { action: "map", ...input })
  }
  unmapEhrLabCode(input: Parameters<ControlPlanePort["unmapEhrLabCode"]>[0]): Promise<void> {
    return this.mutate("/ehr-lab-codes", { action: "unmap", ...input })
  }
  mapEhrVitalCode(input: Parameters<ControlPlanePort["mapEhrVitalCode"]>[0]): Promise<void> {
    return this.mutate("/ehr-vital-codes", { action: "map", ...input })
  }
  unmapEhrVitalCode(input: Parameters<ControlPlanePort["unmapEhrVitalCode"]>[0]): Promise<void> {
    return this.mutate("/ehr-vital-codes", { action: "unmap", ...input })
  }
  mapEhrMedicationCode(input: Parameters<ControlPlanePort["mapEhrMedicationCode"]>[0]): Promise<void> {
    return this.mutate("/ehr-medication-codes", { action: "map", ...input })
  }
  async searchMedications(query: string): Promise<MedicationCandidate[]> {
    const value = await this.request(`/ehr-medication-codes?q=${encodeURIComponent(query)}`)
    if (!isRecord(value) || !Array.isArray(value.results) || !value.results.every(medicationCandidateShape)) {
      throw new ControlPlaneClientError("CONTROL_INVALID_RESPONSE")
    }
    return value.results as MedicationCandidate[]
  }
  unmapEhrMedicationCode(input: Parameters<ControlPlanePort["unmapEhrMedicationCode"]>[0]): Promise<void> {
    return this.mutate("/ehr-medication-codes", { action: "unmap", ...input })
  }
  answerEhrCodeSystem(input: Parameters<ControlPlanePort["answerEhrCodeSystem"]>[0]): Promise<void> {
    return this.mutate("/ehr-code-systems", input)
  }
  updatePreopProfile(input: Parameters<ControlPlanePort["updatePreopProfile"]>[0]): Promise<void> {
    return this.mutate("/preop-profile", input)
  }
  updatePreopDocuments(input: Parameters<ControlPlanePort["updatePreopDocuments"]>[0]): Promise<void> {
    return this.mutate("/preop-documents", input)
  }
  updateDrugColor(input: DrugColorUpdate): Promise<void> {
    return this.mutate("/drug-colors", input)
  }
  changeOperatingTheatres(input: OperatingTheatresChange): Promise<void> {
    return this.mutate("/operating-theatres", input)
  }
  updateIndicators(input: IndicatorsUpdate): Promise<void> {
    return this.mutate("/indicators", input)
  }
  updateIntraopAutomation(input: IntraopAutomationUpdate): Promise<void> {
    return this.mutate("/intraop-automation", input)
  }
  setCaseActivity(input: { enabled: boolean; reason: string }): Promise<void> {
    return this.mutate("/case-activity", input)
  }
  setQuickLoginPolicy(input: QuickLoginPolicyUpdate): Promise<void> {
    return this.mutate("/quick-login", input)
  }
  async changeQuickLoginTablet(input: QuickLoginTabletChange): Promise<QuickLoginPairing | null> {
    const answer = await this.request("/quick-login-tablets", { method: "POST", body: JSON.stringify(input) })
    if (input.action !== "add" && input.action !== "renew") return null
    if (!isRecord(answer) || typeof answer.pairingCode !== "string" || !/^[A-Z0-9]{8}$/.test(answer.pairingCode)
      || typeof answer.pairingExpiresAt !== "string" || typeof answer.name !== "string") throw new ControlPlaneClientError("CONTROL_INVALID_RESPONSE")
    return { pairingCode: answer.pairingCode, pairingExpiresAt: answer.pairingExpiresAt, name: answer.name }
  }
  async cardPreview(query: { complication: string; patient: string }): Promise<CardPreviewView | null> {
    const params = new URLSearchParams({ patient: query.patient })
    if (query.complication) params.set("complication", query.complication)
    const value = await this.request(`/intraop-card-preview?${params}`)
    return cardPreviewShape(value) ? value : null
  }
  async auditHistory(query: { page: number; category: string; action: string }): Promise<AuditHistoryView | null> {
    const params = new URLSearchParams()
    if (query.page > 0) params.set("page", String(query.page))
    if (query.category) params.set("category", query.category)
    if (query.action) params.set("action", query.action)
    const value = await this.request(`/audit-history${params.size ? `?${params}` : ""}`)
    return auditHistoryShape(value) ? value : null
  }
  async intraopAcceptance(): Promise<AcceptanceTrendView | null> {
    const value = await this.request("/intraop-acceptance")
    return acceptanceTrendShape(value) ? value : null
  }
  async intraopReadings(): Promise<IntraopReadingsView | null> {
    const value = await this.request("/intraop-readings")
    return intraopReadingsShape(value) ? value : null
  }
  updatePreopSections(input: PreopSectionsUpdate): Promise<void> {
    return this.mutate("/preop-sections", input)
  }
  saveConsentTemplate(input: Parameters<ControlPlanePort["saveConsentTemplate"]>[0]): Promise<void> {
    return this.mutate("/consent-templates", input)
  }
}
