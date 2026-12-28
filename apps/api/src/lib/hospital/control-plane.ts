import "server-only"
import { ADULT_FASTING_POLICY, PEDIATRIC_FASTING_POLICY, fastingCategoriesFor, fastingCategoryLabel, fastingMinimumHours, type FastingPolicy } from "@lospor/core/fasting"
import { ADVISOR_MODELS, VISION_MODELS } from "@/lib/hospital/external-ai-models"

import { createHash, X509Certificate } from "node:crypto"
import { readFile } from "node:fs/promises"
import { z } from "zod"
import { LAB_CATEGORIES, LAB_LIBRARY } from "@lospor/core/labs"
import { Prisma, type PrismaClient } from "@/generated/prisma/client"
import { labScanLocalFrom, labScanSettingsSchema } from "./lab-scan-settings"
import { prisma } from "@/lib/prisma"
import { logAuditInTransaction, recordAdministrativeReason } from "@/lib/audit"
import { serializableTransaction } from "@/lib/account-lifecycle"
import { pediatricCapabilities } from "@/lib/pediatric-mode"
import {
  assessHospitalClinicalBaselines,
  assessSelectedHospitalClinicalBaseline,
  isReleaseOwnedClinicalSet,
} from "@/lib/hospital/clinical-baseline-readiness"
import { countCasesAwaitingCentralExport } from "./central-status"
import { hospitalConfig, isCentralDeliveryConfigured } from "./config"
import { isHospitalDeployment } from "./deployment"
import { enrollHospital } from "./enrollment"
import {
  ehrTransportControlView,
  EhrTransportPolicyError,
  sealEhrTransportCredential,
} from "./ehr-transport-policy"
import {
  configuredExternalAiDefault,
  externalAiControlView,
  sealExternalAiCredential,
} from "./external-ai-policy"
import { patientIdentifierControlView } from "./patient-identifier-policy"
import { hospitalLogoAuditDetail, hospitalLogoSchema, parseHospitalLogoDataUrl } from "./hospital-logo"
import { caseVisibilityControlView } from "./case-visibility"
import { FHIR_VITAL_FIELDS } from "./ehr-fhir-vitals"
import { ehrVitalCodeMapView } from "./ehr-vital-code-map"
import { BUNDLED_PREOP_QUESTIONS, PREOP_CATALOG_VERSION } from "@/lib/preop/catalog"
import { activePreopProfile, ensurePreopProfiles, questionAppliesToPopulation, readPreopProfiles, serializePreopProfile, updatePreopProfile, updatePreopSectionConfig, type ProfileQuestionInput } from "@/lib/preop/service"
import { hasDedicatedPreopControl } from "@lospor/core/preop-assessment"
import { NHIS_SPECIALTIES } from "@lospor/core/nhis-specialties"
import { drugColorsView, setDrugColor } from "@/lib/drug-colors"
import { changeOperatingTheatres, operatingTheatresAdminView } from "@/lib/operating-theatres"
import { saveIntraopAutomation, readIntraopAutomation } from "@/lib/intraop-automation"
import { intraopAutomationControlView } from "./intraop-automation-control"
import { caseActivityControlView, quickLoginControlView } from "./quick-login-control"
import { writeCaseActivityPolicy } from "@/lib/case-activity"
import { addQuickLoginTablet, removeQuickLoginTablet, renameQuickLoginTablet, renewQuickLoginTabletCode, writeQuickLoginPolicy } from "@/lib/quick-login"
import { readIndicatorConfig, saveIndicatorConfig } from "@/lib/indicators"
import { DEFAULT_INDICATOR_CONFIG } from "@lospor/core/indicators"
import * as preopOrders from "@lospor/core/preop-orders"
import { patientQuestionnaireHospitalCode, patientQuestionnaireWardUrl } from "@lospor/core/patient-questionnaire"
import { MEDICATION_HOLD_HOURS, POSTOP_FIXED_SECTIONS, PREOP_FIXED_SECTIONS, PREOP_MEDICATIONS_FREE_TEXT_LABEL, PREOP_SWITCHABLE_SECTIONS, PREOP_VITALS_SETTING_LABELS, sectionForm } from "@lospor/core/preop-orders"
import {
  BUNDLED_CONSENT_TEMPLATES,
  CONSENT_POPULATIONS,
  CONSENT_TEXT_MAX_LENGTH,
  CONSENT_TITLE_MAX_LENGTH,
  effectivePreopDocumentSettings,
  PREOP_DOCUMENT_LAYOUTS,
  type ConsentPopulation,
  type PreopDocumentLayout,
} from "@lospor/core/preop-documents"
import {
  consentTemplateHistory,
  currentConsentTemplates,
  saveConsentTemplate,
  updatePreopDocumentPolicy,
} from "@/lib/preop/documents"
import { ehrMedicationCodeMapView, ensureCatalogDrug } from "./ehr-medication-code-map"
import {
  approveHospitalOmopExport,
  issueHospitalResearchGrant,
  listHospitalResearchControl,
  revokeHospitalResearchGrant,
  statusGrantRevokeSchema,
  statusOmopApprovalSchema,
  statusResearchGrantSchema,
} from "./research-control"

export {
  statusGrantRevokeSchema,
  statusOmopApprovalSchema,
  statusResearchGrantSchema,
}
export {
  approveHospitalOmopExport,
  issueHospitalResearchGrant,
  revokeHospitalResearchGrant,
}

export class HospitalControlPlaneError extends Error {
  constructor(readonly code: string) {
    super(code)
    this.name = "HospitalControlPlaneError"
  }
}

const safeCentralUrl = z.string().url().max(2048).transform(value => {
  const url = new URL(value)
  if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash) {
    throw new HospitalControlPlaneError("CENTRAL_ENDPOINT_INVALID")
  }
  return url.origin
})

export const centralTransportSchema = z.object({
  token: z.string().min(20).max(4096),
  centralBaseUrl: safeCentralUrl,
  siteCode: z.string().trim().regex(/^[A-Za-z0-9][A-Za-z0-9_-]{1,31}$/),
  siteName: z.string().trim().min(2).max(160),
  institutionId: z.string().trim().min(1).max(128),
  reason: z.string().trim().min(10).max(1000),
}).strict()

export const centralClinicalPolicySchema = z.object({
  enabled: z.boolean(),
  includeRedactedText: z.boolean().default(true),
  redactionProfile: z.literal("bg-en-v1").default("bg-en-v1"),
  reason: z.string().trim().min(10).max(1000),
}).strict()

export const guidancePolicySchema = z.object({
  adultEnabled: z.boolean(),
  pediatricEnabled: z.boolean(),
  reason: z.string().trim().min(10).max(1000),
}).strict()

/** The platform's clinical set per age group; an age group left out stays as it is. */
export const clinicalSetSelectionSchema = z.object({
  adultPresetId: z.string().trim().min(1).max(128).optional(),
  pediatricPresetId: z.string().trim().min(1).max(128).optional(),
  reason: z.string().trim().min(10).max(1000),
}).strict()

export const caseVisibilityPolicySchema = z.object({
  enabled: z.boolean(),
  reason: z.string().trim().min(10).max(1000),
}).strict()

/** The hospital's name as the anaesthesia record titles itself (11.0): the institution's own name, changed from Status. */
export const hospitalNameSchema = z.object({
  institutionId: z.string().trim().min(1).max(128),
  name: z.string().trim().min(2).max(160),
  reason: z.string().trim().min(10).max(1000),
}).strict()

export { hospitalLogoSchema } from "./hospital-logo"

export const patientIdentifierPolicySchema = z.object({
  egnPermitted: z.boolean(),
  admissionNumberVisible: z.boolean().optional(),
  reason: z.string().trim().min(10).max(1000),
}).strict()

/**
 * Whether this deployment may be pointed at a plaintext endpoint.
 *
 * Some hospital integration servers really are http-only inside the LAN, and
 * an appliance that simply cannot talk to them is an appliance that does not
 * get installed. So the exception exists -- but as an install-time decision
 * their IT makes with us, not a box somebody ticks in Status at three in the
 * afternoon to make an error go away.
 *
 * Read from the environment for exactly that reason: changing it means editing
 * the deployment and restarting, which is a conversation.
 */
function insecureEhrEndpointsPermitted(): boolean {
  return String(process.env.HOSPITAL_EHR_ALLOW_INSECURE_ENDPOINT ?? "").trim() === "true"
}

/**
 * Where the appliance may be told to send clinical data, and its credential.
 *
 * `z.string().url()` is not a check. It accepts `http://`, `ftp://`,
 * `file:///etc/passwd` and `http://user:password@host` alike -- so the field
 * that carries the hospital's FHIR base and the field that carries the OAuth
 * token URL were validating nothing that matters. The token URL is the sharper
 * one: the client secret is POSTed to it, so a plaintext address puts the
 * hospital's own integration password on the wire in clear text, once per
 * token request, forever.
 *
 * This is the same guard `safeCentralUrl` has applied fifty lines above since
 * Central existed. It was never pointed at these two fields, which is the
 * whole defect -- the protection was already written.
 *
 * Unlike Central's, the path is kept: a FHIR base is `https://host/fhir/r4`,
 * and reducing it to an origin would break every real server. A query is kept
 * on the token URL because some authorisation servers require one; a fragment
 * never is, since nothing server-side can use it.
 */
function safeEhrUrl(field: string) {
  return z.string().trim().url().max(2048).transform(value => {
    let url: URL
    try {
      url = new URL(value)
    } catch {
      throw new HospitalControlPlaneError(`${field}_INVALID`)
    }

    // Credentials in the URL end up in logs, in proxy access lines, and in
    // anything that echoes the configured endpoint back to an operator.
    if (url.username || url.password || url.hash) {
      throw new HospitalControlPlaneError(`${field}_INVALID`)
    }

    // Link-local addresses -- which is also where cloud metadata services
    // live -- are refused on every protocol, including https, and the
    // insecure-endpoint override cannot unlock them. https was otherwise
    // accepted to any host unconditionally: correct for a genuine on-prem EHR
    // reached over its own private CA (isPrivateHost deliberately does not
    // gate https, or every real appliance install would break), but nothing
    // a hospital runs is link-local, so there was never a destination this
    // exception was protecting.
    if (isLinkLocalOrMetadataHost(url.hostname)) {
      throw new HospitalControlPlaneError(`${field}_INSECURE`)
    }

    if (url.protocol === "https:") return url.toString()

    // A deliberate, deployment-level exception -- and only to a hospital's own
    // network. Allowing plaintext to a public address is not the case anybody
    // asked for, and is how a mistyped endpoint sends a patient's record to the
    // internet in the clear.
    if (url.protocol === "http:" && insecureEhrEndpointsPermitted() && isPrivateHost(url.hostname)) {
      return url.toString()
    }

    throw new HospitalControlPlaneError(`${field}_INSECURE`)
  })
}

/**
 * The IPv4 address an IPv4-mapped IPv6 host carries (`::ffff:169.254.169.254`, which a URL turns into `::ffff:a9fe:a9fe`),
 * as dotted text; any other host as it is. Without it the metadata address passed as an IPv6 spelling of itself.
 */
function ipv4InsideIpv6(host: string): string {
  const dotted = /^(?:0{0,4}:){2,5}ffff:(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})$/.exec(host)
  if (dotted) return dotted[1]!
  const hex = /^(?:0{0,4}:){2,5}ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(host)
  if (!hex) return host
  const high = Number.parseInt(hex[1]!, 16)
  const low = Number.parseInt(hex[2]!, 16)
  return `${high >> 8}.${high & 255}.${low >> 8}.${low & 255}`
}

/**
 * Link-local addresses, including the address every major cloud's metadata
 * service answers on (169.254.169.254). Never a legitimate EHR destination
 * on any protocol -- unlike a genuine private network address, nothing a
 * hospital runs is here, cloud appliance or on-prem box alike -- so this is
 * checked ahead of, and regardless of, both the https allowance and the
 * insecure-endpoint override.
 */
function isLinkLocalOrMetadataHost(hostname: string): boolean {
  const host = ipv4InsideIpv6(hostname.replace(/^\[|\]$/g, "").toLowerCase())

  const v4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host)
  if (v4) {
    const [a, b] = v4.slice(1).map(Number)
    return a === 169 && b === 254
  }

  if (!host.includes(":")) return false
  // fe80::/10 -- tested against the full first 16-bit group (not just its
  // leading byte, unlike the fc00::/7 check below, because /10 falls inside
  // the second byte): fe80 through febf all match.
  const firstGroup = host.split(":")[0]
  if (!/^[0-9a-f]{1,4}$/.test(firstGroup)) return false
  const leadingWord = Number.parseInt(firstGroup.padStart(4, "0"), 16)
  return (leadingWord & 0xffc0) === 0xfe80
}

/**
 * Whether a host is inside the hospital rather than out on the internet.
 *
 * Literal addresses and `.local`-style names only. A DNS name cannot be
 * resolved here without making the validation depend on what a resolver says
 * at the moment somebody presses save -- which is both unreliable and its own
 * way of reaching out to somewhere unintended.
 */
function isPrivateHost(hostname: string): boolean {
  const host = hostname.replace(/^\[|\]$/g, "").toLowerCase()
  if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) return true

  const v4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host)
  if (v4) {
    const [a, b] = v4.slice(1).map(Number)
    if (a === 10 || a === 127) return true
    if (a === 192 && b === 168) return true
    if (a === 172 && b >= 16 && b <= 31) return true
    // Link-local, which is also where cloud metadata services live. Excluded
    // rather than included: nothing a hospital runs is there.
    return false
  }

  // IPv6 unique-local and loopback.
  //
  // Tested as an address, not as a prefix. `startsWith("fd")` also matched
  // `fd-example.com` and `fcbayern.de` -- ordinary public DNS names, which
  // with the insecure exception enabled would have carried the hospital's
  // integration password and its patients' records to the open internet in
  // clear text, on the strength of two letters.
  if (!host.includes(":")) return false
  if (host === "::1") return true

  // fc00::/7 -- the unique-local range. The first byte is the whole test, and
  // it has to be read as a hexadecimal byte rather than as leading characters:
  // `fd00::1` is unique-local, `fdab:...` is, and `fdoo.example` is not an
  // address at all.
  const firstGroup = host.split(":")[0]
  if (!/^[0-9a-f]{1,4}$/.test(firstGroup)) return false
  const leadingByte = Number.parseInt(firstGroup.padStart(4, "0").slice(0, 2), 16)
  return (leadingByte & 0xfe) === 0xfc
}

export const ehrTransportPolicySchema = z.object({
  // HL7 v2 is deliberately not offered. It remains in the database enum so a
  // site that once selected it still reads back correctly, but selecting it
  // now would configure a transport that refuses every message.
  transport: z.enum(["FOLDER", "FHIR"]).nullable(),
  reason: z.string().trim().min(10).max(1000),
}).strict()

export const ehrStagingRetentionSchema = z.object({
  days: z.number().int().min(1).max(14),
  reason: z.string().trim().min(10).max(1000),
}).strict()

export const ehrFolderRequestsSchema = z.object({
  enabled: z.boolean(),
  reason: z.string().trim().min(10).max(1000),
}).strict()

/**
 * Whether a stored transport secret still belongs to the configuration.
 *
 * A secret belongs to the whole authentication arrangement, not to the
 * endpoint alone. Only an endpoint change used to clear it, so switching
 * STATIC_BEARER to OAUTH2_CLIENT_CREDENTIALS kept the bearer token and then
 * sent it as a client secret; changing the token URL presented the existing
 * secret to a different authorisation server; and changing the client id left
 * a secret paired with an identity it was never issued for. Each is a
 * credential going somewhere, or as something, it was never meant to.
 *
 * Clearing is the safe direction. An operator who has to re-enter a secret
 * has been inconvenienced; one who did not realise the old one was still in
 * play has been misled.
 *
 * Re-saving identical settings changes nothing, so correcting a typo in the
 * reason does not cost the credential.
 */
export function authenticationMaterialChanged(
  existing: {
    endpoint?: string | null
    authMode?: string | null
    tokenUrl?: string | null
    clientId?: string | null
    scope?: string | null
  } | null | undefined,
  next: {
    endpoint: string | null
    authMode: string
    tokenUrl: string | null
    clientId: string | null
    scope: string | null
  },
): boolean {
  return (existing?.endpoint ?? null) !== next.endpoint
    || (existing?.authMode ?? null) !== next.authMode
    || (existing?.tokenUrl ?? null) !== next.tokenUrl
    || (existing?.clientId ?? null) !== next.clientId
    || (existing?.scope ?? null) !== next.scope
}
/**
 * Where a network transport sends, and how it presents itself.
 *
 * Separate from the transport choice because these change for different
 * reasons and at different times: a site picks its transport once and adjusts
 * an endpoint or rotates a client id afterwards.
 *
 * Everything here is readable afterwards. Only the secret is sealed, and it is
 * set through the credential route.
 */
export const ehrTransportEndpointSchema = z.object({
  endpoint: safeEhrUrl("EHR_ENDPOINT").nullable(),
  authMode: z.enum(["STATIC_BEARER", "OAUTH2_CLIENT_CREDENTIALS"]),
  tokenUrl: safeEhrUrl("EHR_TOKEN_URL").nullable(),
  clientId: z.string().trim().max(512).nullable(),
  scope: z.string().trim().max(512).nullable(),
  reason: z.string().trim().min(10).max(1000),
}).strict().refine(
  value => value.authMode !== "OAUTH2_CLIENT_CREDENTIALS" || Boolean(value.tokenUrl),
  { message: "OAUTH2_CLIENT_CREDENTIALS requires a token URL", path: ["tokenUrl"] },
)

/**
 * Which of the hospital's identifier systems its record numbers live in.
 *
 * A URI rather than a URL: FHIR names systems as `urn:oid:...` as often as
 * `http://...`, and requiring one shape would reject half of real servers.
 * Null clears it, which returns the appliance to accepting matches
 * unverified -- a step backwards, so it is as audited as setting one.
 */
export const ehrRecordNumberSystemSchema = z.object({
  recordNumberSystem: z.string().trim().min(1).max(2048).nullable(),
  reason: z.string().trim().min(10).max(1000),
}).strict()

/**
 * Which of the hospital's identifier systems its ЕГН values live in.
 *
 * A separate namespace from the record number, and separately configured,
 * because they are separately true: a hospital's admission numbering and the
 * national register are different things and a patient carries a value in
 * each. Verifying an ЕГН against the record number's namespace refuses every
 * correct match, which is what happened until this existed.
 *
 * Also what labels the patient on an outgoing record, so the receiving system
 * can match it. Null clears it, returning ЕГН matches to unverified and
 * outgoing records to LOSPOR's own OID -- a step backwards, so as audited as
 * setting one.
 */
export const ehrNationalIdentifierSystemSchema = z.object({
  nationalIdentifierSystem: z.string().trim().min(1).max(2048).nullable(),
  reason: z.string().trim().min(10).max(1000),
}).strict()

export const ehrTransportCredentialSchema = z.object({
  credential: z.string().trim().min(1).max(4096),
  reason: z.string().trim().min(10).max(1000),
}).strict()

export const ehrTransportCredentialRemoveSchema = z.object({
  reason: z.string().trim().min(10).max(1000),
}).strict()

export const externalAiPolicySchema = z.object({
  externalAiEnabled: z.boolean(),
  reason: z.string().trim().min(10).max(1000),
}).strict()

export const externalAiModelsSchema = z.object({
  advisorModel: z.enum(ADVISOR_MODELS),
  visionModel: z.enum(VISION_MODELS),
  reason: z.string().trim().min(10).max(1000),
}).strict()

export { labScanSettingsSchema, labScanTestSchema } from "./lab-scan-settings"

export const externalAiCredentialSchema = z.object({
  credential: z.string().trim().min(1).max(4096),
  reason: z.string().trim().min(10).max(1000),
}).strict()

export const externalAiCredentialRemoveSchema = z.object({
  reason: z.string().trim().min(10).max(1000),
}).strict()

const preopProfileQuestionSchema = z.object({
  stableKey: z.string().trim().min(1).max(128),
  enabled: z.boolean(),
  required: z.boolean(),
  sortOrder: z.number().int().nonnegative().max(10000),
}).strict()

export const preopProfileUpdateSchema = z.object({
  /** Adults and children each have their own profile (1.5.5). */
  population: z.enum(["ADULT", "PEDIATRIC"]),
  questions: z.array(preopProfileQuestionSchema).min(1).max(BUNDLED_PREOP_QUESTIONS.length),
  reason: z.string().trim().min(10).max(1000),
}).strict()

/**
 * One population's preop and postop sections, order rows and consultation
 * specialties (1.7.0). Every row to keep is listed, in order; a hospital row left out is
 * removed. The service checks the rest against Core.
 */
export const preopSectionsUpdateSchema = z.object({
  population: z.enum(["ADULT", "PEDIATRIC"]),
  sections: z.record(z.string().max(64), z.boolean()),
  orderOptions: z.array(z.object({
    key: z.string().trim().min(1).max(80),
    list: z.enum(["WARD_ORDER", "MEDICATION_INSTRUCTION"]),
    enabled: z.boolean(),
    labelEn: z.string().trim().max(200).optional(),
    labelBg: z.string().trim().max(200).optional(),
    hoursMode: z.enum(["REQUIRED", "OPTIONAL", "NONE"]).optional(),
  }).strict()).max(120),
  consultSpecialtyKeys: z.array(z.string().trim().min(1).max(20)).max(NHIS_SPECIALTIES.length),
  // Which preop vitals are required, and whether a medication may be typed as
  // written (1.11.0). Left out, they stay as they are.
  vitals: z.object({
    required: z.boolean(),
    bloodPressure: z.boolean(),
    heartRate: z.boolean(),
    respiratoryRate: z.boolean(),
  }).strict().optional(),
  medicationsFreeText: z.boolean().optional(),
  // Whether a diagnosis or comorbidity may be typed as written (1.15). Left out, it stays as it is.
  diagnosesFreeText: z.boolean().optional(),
  // Whether the patient questionnaire is in use (1.24.0). Left out, it stays as it is.
  patientQuestionnaire: z.boolean().optional(),
  // The hospital's own minimum fasting hours per intake (1.21.0); a null goes back to the guideline. The service checks
  // the intakes and the hours against Core.
  fastingMinimumHours: z.record(z.string().max(40), z.number().min(0).max(24).nullable()).optional(),
  reason: z.string().trim().min(10).max(1000),
}).strict()

/**
 * One drug group's or one drug's colour (10.0.0), or null to clear it so the
 * group's or the bundled colour applies again. Like a code mapping, a colour
 * is presentation an operator sets many of in a sitting: audited, not
 * password-gated per change.
 */
export const drugColorUpdateSchema = z.object({
  scope: z.enum(["GROUP", "DRUG"]),
  name: z.string().trim().min(1).max(200),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).nullable(),
}).strict()

/**
 * What the audit record keeps of a colour change. The group or drug is already
 * the record's target, and the audit guard refuses a detail field called
 * `name` (found the first time a colour was saved against a real API: the
 * mocked tests never ran the guard).
 */
export function drugColorAuditDetail(input: z.infer<typeof drugColorUpdateSchema>) {
  return { scope: input.scope, color: input.color?.toLowerCase() ?? null }
}

export async function updateHospitalDrugColor(input: z.infer<typeof drugColorUpdateSchema>) {
  const parsed = drugColorUpdateSchema.parse(input)
  return prisma.$transaction(async tx => {
    const actor = await operatorActor(tx)
    await setDrugColor(tx, parsed)
    await logAuditInTransaction(tx, actor.id, "HOSPITAL_DRUG_COLOR_UPDATE", `${parsed.scope}:${parsed.name}`, drugColorAuditDetail(parsed))
    return drugColorsView(tx)
  }, serializableTransaction)
}

/**
 * One change to the operating theatres (10.0.0). The switch is an operator's
 * decision for the whole site, behind the password with a reason; the list
 * itself is named and ordered in a sitting, audited, not password-gated.
 */
export const operatingTheatresChangeSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("policy"), enabled: z.boolean(), reason: z.string().trim().min(10).max(1000) }).strict(),
  z.object({ action: z.literal("add"), name: z.string().max(200) }).strict(),
  z.object({ action: z.literal("rename"), id: z.string().min(1).max(64), name: z.string().max(200) }).strict(),
  z.object({ action: z.literal("retire"), id: z.string().min(1).max(64) }).strict(),
  z.object({ action: z.literal("restore"), id: z.string().min(1).max(64) }).strict(),
  z.object({ action: z.literal("move"), id: z.string().min(1).max(64), direction: z.enum(["up", "down"]) }).strict(),
])

export async function changeHospitalOperatingTheatres(input: z.infer<typeof operatingTheatresChangeSchema>) {
  const parsed = operatingTheatresChangeSchema.parse(input)
  return prisma.$transaction(async tx => {
    const actor = await operatorActor(tx)
    const { reason, ...change } = parsed as typeof parsed & { reason?: string }
    const outcome = await changeOperatingTheatres(tx, change)
    await logAuditInTransaction(tx, actor.id, "HOSPITAL_OPERATING_THEATRES_UPDATE", "operating-theatres", {
      action: change.action,
      ...outcome,
      ...(reason ? { reasonRecorded: true } : {}),
    })
    return operatingTheatresAdminView(tx)
  }, serializableTransaction)
}

/**
 * The unit indicators' thresholds and the names switch (10.0.0), behind the
 * password with a reason: the names switch decides whether colleagues are
 * shown by name to the whole department.
 */
// The ranges Core reads them in (parseIndicatorConfig): anything outside would
// be saved and then silently replaced by the default.
const mapThreshold = z.number().min(10).max(150).nullable()
const sbpThreshold = z.number().min(20).max(200).nullable()
export const indicatorsUpdateSchema = z.object({
  hypotensionBands: z.array(z.object({ key: z.string().min(1).max(32), mapBelow: mapThreshold, sbpBelow: sbpThreshold }).strict()).max(20),
  spo2Below: z.number().min(50).max(100),
  tempBelow: z.number().min(30).max(38),
  painAbove: z.number().int().min(0).max(9),
  paedAtLeast: z.number().int().min(1).max(20),
  namedClinicians: z.boolean(),
  reason: z.string().trim().min(10).max(1000),
}).strict()

export async function updateHospitalIndicators(input: z.infer<typeof indicatorsUpdateSchema>) {
  const { reason, ...config } = indicatorsUpdateSchema.parse(input)
  return prisma.$transaction(async tx => {
    const actor = await operatorActor(tx)
    const before = await readIndicatorConfig(tx)
    const saved = await saveIndicatorConfig(tx, config)
    await logAuditInTransaction(tx, actor.id, "HOSPITAL_INDICATORS_UPDATE", "indicators", {
      reasonRecorded: Boolean(reason),
      namedClinicians: { from: before.namedClinicians, to: saved.namedClinicians },
      thresholdsChanged: JSON.stringify({ ...before, namedClinicians: null }) !== JSON.stringify({ ...saved, namedClinicians: null }),
    })
    return indicatorsControlView(tx)
  }, serializableTransaction)
}

/** What Status shows: the thresholds in use and the bundled ones (Status has no Core). */
export async function indicatorsControlView(db: Prisma.TransactionClient | typeof prisma = prisma) {
  return { config: await readIndicatorConfig(db), defaults: DEFAULT_INDICATOR_CONFIG }
}

export const preopDocumentsUpdateSchema = z.object({
  summaryEnabled: z.boolean(),
  consentEnabled: z.boolean(),
  layout: z.enum(PREOP_DOCUMENT_LAYOUTS),
  reason: z.string().trim().min(10).max(1000),
}).strict()

/**
 * The request a consent text is saved with. The control routes read at most 16 KiB, which is less than
 * the bundled paediatric text (17,321 bytes as JSON: Cyrillic is two bytes a letter), so a consent could not
 * be saved from Status at all. 100,000 letters are about 200 KB; four bytes a character at most is 400 KB.
 */
export const CONSENT_REQUEST_MAX_BYTES = 524_288

export const consentTemplateSaveSchema = z.object({
  population: z.enum(["ADULT", "PEDIATRIC"]),
  title: z.string().trim().min(1).max(CONSENT_TITLE_MAX_LENGTH),
  body: z.string().min(1).max(CONSENT_TEXT_MAX_LENGTH),
  reason: z.string().trim().min(10).max(1000),
}).strict()

export const centralRetrySchema = z.object({
  reason: z.string().trim().min(10).max(1000),
}).strict()

type Database = PrismaClient | Prisma.TransactionClient

async function operatorActor(db: Database = prisma) {
  const installation = await db.hospitalInstallation.findUnique({
    where: { id: "local" },
    select: {
      applianceOperator: {
        select: { id: true, role: true, deletedAt: true, activatedAt: true },
      },
    },
  })
  const actor = installation?.applianceOperator
  // activatedAt, not emailVerifiedAt: the appliance operator is a Hospital
  // account, which never has emailVerifiedAt set (see the User model comment).
  // Checking that field here refused every real operator unconditionally.
  if (!actor || actor.role !== "ADMIN" || actor.deletedAt || !actor.activatedAt) {
    throw new HospitalControlPlaneError("APPLIANCE_OPERATOR_UNAVAILABLE")
  }
  return actor
}

function sha256(value: string | Buffer): string {
  return createHash("sha256").update(value).digest("hex")
}

async function certificateView(path: string | undefined) {
  if (!path) return null
  try {
    const cert = new X509Certificate(await readFile(path))
    return {
      fingerprintSha256: cert.fingerprint256.replaceAll(":", "").toLowerCase(),
      validFrom: new Date(cert.validFrom).toISOString(),
      validTo: new Date(cert.validTo).toISOString(),
    }
  } catch {
    return null
  }
}

function configuredGuidanceDefault(name: string): boolean {
  const value = process.env[name]?.trim().toLowerCase()
  return value !== "false" && value !== "no" && value !== "0"
}

export async function currentGuidancePolicy() {
  // The serverless/public-demo behavior remains the upstream always-on policy.
  // It neither reads nor exposes an appliance runtime choice.
  if (!isHospitalDeployment()) {
    return {
      id: "public-demo",
      adultEnabled: true,
      pediatricEnabled: true,
      changedById: null,
      changeReason: null,
      createdAt: null,
      updatedAt: null,
    }
  }
  const stored = await prisma.clinicalGuidancePolicy.findUnique({ where: { id: "local" } })
  return stored ?? {
    id: "local",
    adultEnabled: configuredGuidanceDefault("HOSPITAL_ADULT_GUIDANCE_DEFAULT"),
    pediatricEnabled: configuredGuidanceDefault("HOSPITAL_PEDIATRIC_GUIDANCE_DEFAULT"),
    changedById: null,
    changeReason: null,
    createdAt: null,
    updatedAt: null,
  }
}

export async function setGuidancePolicy(input: z.infer<typeof guidancePolicySchema>) {
  const parsed = guidancePolicySchema.parse(input)
  return prisma.$transaction(async tx => {
    const actor = await operatorActor(tx)
    const policy = await tx.clinicalGuidancePolicy.upsert({
      where: { id: "local" },
      create: {
        id: "local",
        adultEnabled: parsed.adultEnabled,
        pediatricEnabled: parsed.pediatricEnabled,
        changedById: actor.id,
        changeReason: parsed.reason,
      },
      update: {
        adultEnabled: parsed.adultEnabled,
        pediatricEnabled: parsed.pediatricEnabled,
        changedById: actor.id,
        changeReason: parsed.reason,
      },
    })
    await logAuditInTransaction(tx, actor.id, "HOSPITAL_GUIDANCE_POLICY_UPDATE", policy.id, {
      adultEnabled: policy.adultEnabled,
      pediatricEnabled: policy.pediatricEnabled,
      reasonRecorded: Boolean(parsed.reason),
      prospectiveOnly: true,
    })
    return policy
  })
}

/**
 * Chooses the clinical set the whole appliance works with, from Status. Only the release's own sets: with any other
 * the calculated guidance would go off. The set is checked rule for rule after the change, and one that does not
 * match undoes it. The next update switches to the newest set again.
 */
export async function setClinicalSets(input: z.infer<typeof clinicalSetSelectionSchema>) {
  const parsed = clinicalSetSelectionSchema.parse(input)
  return prisma.$transaction(tx => setClinicalSetsInTransaction(tx, parsed), serializableTransaction)
}

/** The work itself, for a test that rolls everything back. */
export async function setClinicalSetsInTransaction(tx: Prisma.TransactionClient, parsed: z.infer<typeof clinicalSetSelectionSchema>) {
  const wanted = [["ADULT", parsed.adultPresetId], ["PEDIATRIC", parsed.pediatricPresetId]] as const
  const actor = await operatorActor(tx)
  const changed: { clinicalMode: "ADULT" | "PEDIATRIC"; presetId: string }[] = []
  for (const [clinicalMode, presetId] of wanted) {
    if (!presetId) continue
    if (!isReleaseOwnedClinicalSet(clinicalMode, presetId)) throw new HospitalControlPlaneError("CLINICAL_SET_NOT_FOUND")
    const previous = await tx.platformClinicalPresetSelection.findUnique({ where: { clinicalMode }, select: { presetId: true } })
    if (previous?.presetId === presetId) continue
    const preset = await tx.clinicalPreset.findUnique({ where: { id: presetId }, select: { status: true } })
    const evidence = await tx.clinicalRulesetPublicationEvidence.findUnique({ where: { presetId }, select: { contentSha256: true, diffSha256: true } })
    if (preset?.status !== "PUBLISHED" || !evidence) throw new HospitalControlPlaneError("CLINICAL_SET_NOT_FOUND")
    await tx.platformClinicalPresetSelection.upsert({
      where: { clinicalMode },
      create: { clinicalMode, presetId, selectedById: actor.id },
      update: { presetId, selectedById: actor.id, selectedByTechnicalPrincipalId: null, selectedAt: new Date() },
    })
    const readiness = await assessSelectedHospitalClinicalBaseline(clinicalMode, tx)
    if (!readiness.baselineReady) throw new HospitalControlPlaneError("CLINICAL_SET_NOT_READY")
    await recordAdministrativeReason(tx, { action: "CLINICAL_RULESET_SELECT", entityId: presetId, actorId: actor.id, reason: parsed.reason })
    await logAuditInTransaction(tx, actor.id, "CLINICAL_RULESET_SELECT", presetId, {
      scope: "PLATFORM",
      clinicalMode,
      previousPresetId: previous?.presetId ?? null,
      contentSha256: evidence.contentSha256,
      diffSha256: evidence.diffSha256,
      reasonRecorded: true,
    })
    changed.push({ clinicalMode, presetId })
  }
  if (changed.length === 0) throw new HospitalControlPlaneError("CLINICAL_SET_ALREADY_SELECTED")
  return { changed }
}

/**
 * What the audit row for a rename keeps. Not a key called "name": the audit guard refuses that one, as it
 * would a person's name, and a rename that failed on its own audit row would never be saved.
 */
/** What Status sends to save the SPS switches: the settings, which Core's parser checks and clamps, and why. */
export const intraopAutomationUpdateSchema = z.object({ reason: z.string().trim().min(10).max(1000) }).passthrough()

/** The audit row for a change of the SPS switches: which are off and how many, never a reason or a clinician. */
export function intraopAutomationAuditDetail(settings: Awaited<ReturnType<typeof readIntraopAutomation>>) {
  return {
    enabled: settings.enabled,
    groupsOff: Object.entries(settings.groups).filter(([, on]) => !on).map(([key]) => key).sort(),
    linesOff: settings.disabled.length,
    vitalQuestionsEnabled: settings.vitalQuestions.enabled,
    dantroleneVialsMg: settings.dantroleneVialsMg,
    reasonRecorded: true,
  }
}

export async function setHospitalIntraopAutomation(input: unknown) {
  const { reason, ...config } = intraopAutomationUpdateSchema.parse(input)
  void reason
  return prisma.$transaction(async tx => {
    const actor = await operatorActor(tx)
    const saved = await saveIntraopAutomation(tx, config)
    await logAuditInTransaction(tx, actor.id, "INTRAOP_AUTOMATION_UPDATE", "local", intraopAutomationAuditDetail(saved))
    return saved
  }, serializableTransaction)
}

/** What Status sends for the editing-cues switch (10.15.0). */
export const caseActivityUpdateSchema = z.object({ enabled: z.boolean(), reason: z.string().trim().min(10).max(1000) }).strict()

export async function setHospitalCaseActivity(input: unknown) {
  const { enabled } = caseActivityUpdateSchema.parse(input)
  const actor = await operatorActor()
  return writeCaseActivityPolicy({ enabled }, actor.id)
}

/** The quick-login policy: Core parses and clamps it, so a value out of range is the default, never an error. */
export const quickLoginPolicyUpdateSchema = z.object({ reason: z.string().trim().min(10).max(1000) }).passthrough()

export async function setHospitalQuickLoginPolicy(input: unknown) {
  const { reason, ...policy } = quickLoginPolicyUpdateSchema.parse(input)
  void reason
  const actor = await operatorActor()
  return writeQuickLoginPolicy(policy, actor.id)
}

/** A tablet is added, given a new code, renamed or removed (10.15.0). Add and renew answer with the one-time code. */
export const quickLoginTabletSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("add"), name: z.string().trim().min(1).max(60) }).strict(),
  z.object({ action: z.literal("renew"), id: z.string().trim().min(1).max(64) }).strict(),
  z.object({ action: z.literal("rename"), id: z.string().trim().min(1).max(64), name: z.string().trim().min(1).max(60) }).strict(),
  z.object({ action: z.literal("remove"), id: z.string().trim().min(1).max(64) }).strict(),
])

export async function changeHospitalQuickLoginTablet(input: unknown) {
  const change = quickLoginTabletSchema.parse(input)
  const actor = await operatorActor()
  try {
    switch (change.action) {
      case "add": return await addQuickLoginTablet(change.name, actor.id)
      case "renew": return await renewQuickLoginTabletCode(change.id, actor.id)
      case "rename": await renameQuickLoginTablet(change.id, change.name, actor.id); return null
      case "remove": await removeQuickLoginTablet(change.id, actor.id); return null
    }
  } catch (error) {
    if (error instanceof Error && (error as { code?: string }).code === "P2025") throw new HospitalControlPlaneError("QUICK_LOGIN_TABLET_NOT_FOUND")
    throw error
  }
}

export function hospitalNameAuditDetail(previous: string, next: string, reasonRecorded: boolean) {
  return { previousHospitalName: previous, hospitalName: next, reasonRecorded }
}

export async function setHospitalName(input: z.infer<typeof hospitalNameSchema>) {
  const parsed = hospitalNameSchema.parse(input)
  return prisma.$transaction(async tx => {
    const actor = await operatorActor(tx)
    const institution = await tx.institution.findUnique({ where: { id: parsed.institutionId }, select: { id: true, name: true } })
    if (!institution) throw new HospitalControlPlaneError("INSTITUTION_NOT_FOUND")
    const updated = await tx.institution.update({ where: { id: institution.id }, data: { name: parsed.name }, select: { id: true, name: true } })
    // Cases already written keep reading the institution's current name: the record's title is the hospital's,
    // not a copy frozen into each case.
    await logAuditInTransaction(tx, actor.id, "HOSPITAL_NAME_UPDATE", updated.id,
      hospitalNameAuditDetail(institution.name, updated.name, Boolean(parsed.reason)))
    return updated
  }, serializableTransaction)
}

export async function readHospitalLogo(institutionId: string): Promise<string | null> {
  const institution = await prisma.institution.findUnique({ where: { id: institutionId }, select: { logoDataUrl: true } })
  if (!institution) throw new HospitalControlPlaneError("INSTITUTION_NOT_FOUND")
  return institution.logoDataUrl
}

export async function setHospitalLogo(input: z.infer<typeof hospitalLogoSchema>) {
  const parsed = hospitalLogoSchema.parse(input)
  return prisma.$transaction(async tx => {
    const actor = await operatorActor(tx)
    const institution = await tx.institution.findUnique({ where: { id: parsed.institutionId }, select: { id: true } })
    if (!institution) throw new HospitalControlPlaneError("INSTITUTION_NOT_FOUND")
    const updated = await tx.institution.update({ where: { id: institution.id }, data: { logoDataUrl: parsed.logoDataUrl }, select: { id: true, logoDataUrl: true } })
    const bytes = parsed.logoDataUrl ? parseHospitalLogoDataUrl(parsed.logoDataUrl)?.bytes.length ?? 0 : 0
    // Only the fact and the size are audited; the picture itself is not.
    await logAuditInTransaction(tx, actor.id, "HOSPITAL_LOGO_UPDATE", updated.id,
      hospitalLogoAuditDetail(updated.logoDataUrl !== null, bytes, Boolean(parsed.reason)))
    return updated
  }, serializableTransaction)
}

export async function setCaseVisibilityPolicy(
  input: z.infer<typeof caseVisibilityPolicySchema>,
) {
  const parsed = caseVisibilityPolicySchema.parse(input)
  return prisma.$transaction(async tx => {
    const actor = await operatorActor(tx)
    const now = new Date()
    const policy = await tx.hospitalCaseVisibilityPolicy.upsert({
      where: { id: "local" },
      create: {
        id: "local",
        enabled: parsed.enabled,
        changedAt: now,
        changedById: actor.id,
        changeReason: parsed.reason,
      },
      update: {
        enabled: parsed.enabled,
        changedAt: now,
        changedById: actor.id,
        changeReason: parsed.reason,
      },
    })
    await logAuditInTransaction(tx, actor.id, "HOSPITAL_CASE_VISIBILITY_POLICY_UPDATE", policy.id, {
      enabled: policy.enabled,
      reasonRecorded: Boolean(parsed.reason),
      readOnlyOverlay: true,
    })
    return policy
  }, serializableTransaction)
}

/**
 * ЕГН governs whether this site records a national identifier at all -- a
 * heavier, harder-to-reverse commitment than the feature toggles the other
 * control-plane policies carry (guidance, external AI). Status's session
 * check already proves the browser sending this request is still
 * authenticated; the extra Serializable isolation here is not about that --
 * it is about two operators racing to flip the same singleton row, which the
 * default read-committed isolation the sibling setters use would let both
 * "succeed" against a value that was already stale by the time either wrote.
 */
export async function setPatientIdentifierPolicy(
  input: z.infer<typeof patientIdentifierPolicySchema>,
) {
  const parsed = patientIdentifierPolicySchema.parse(input)
  return prisma.$transaction(async tx => {
    const actor = await operatorActor(tx)
    const now = new Date()
    const policy = await tx.hospitalPatientIdentifierPolicy.upsert({
      where: { id: "local" },
      create: {
        id: "local",
        egnPermitted: parsed.egnPermitted,
        ...(parsed.admissionNumberVisible === undefined ? {} : { admissionNumberVisible: parsed.admissionNumberVisible }),
        changedAt: now,
        changedById: actor.id,
        changeReason: parsed.reason,
      },
      update: {
        egnPermitted: parsed.egnPermitted,
        ...(parsed.admissionNumberVisible === undefined ? {} : { admissionNumberVisible: parsed.admissionNumberVisible }),
        changedAt: now,
        changedById: actor.id,
        changeReason: parsed.reason,
      },
    })
    await logAuditInTransaction(tx, actor.id, "HOSPITAL_PATIENT_IDENTIFIER_POLICY_UPDATE", policy.id, {
      egnPermitted: policy.egnPermitted,
      admissionNumberVisible: policy.admissionNumberVisible,
      reasonRecorded: Boolean(parsed.reason),
    })
    return policy
  }, serializableTransaction)
}

/**
 * Which transport, if any, this site uses to receive proposed EHR values.
 * A transport change always invalidates whatever credential was stored:
 * FOLDER and "no transport" need none at all (the sealed-tuple/transport
 * CHECK forbids storing one), and a credential sealed for FHIR cannot open
 * under HL7v2 even if both happen to be present, because sealing binds the
 * ciphertext to the transport it was sealed for. Clearing it here rather
 * than leaving it to be discovered as an unreadable credential later keeps
 * the stored state honest with what the policy actually says.
 */
export async function setEhrTransportPolicy(input: z.infer<typeof ehrTransportPolicySchema>) {
  const parsed = ehrTransportPolicySchema.parse(input)
  return prisma.$transaction(async tx => {
    const actor = await operatorActor(tx)
    const existing = await tx.hospitalEhrTransportPolicy.findUnique({ where: { id: "local" } })
    const previousTransport = existing?.transport ?? null
    const transportChanged = previousTransport !== parsed.transport
    const now = new Date()
    const policy = await tx.hospitalEhrTransportPolicy.upsert({
      where: { id: "local" },
      create: {
        id: "local",
        transport: parsed.transport,
        transportChangedAt: now,
        transportChangedById: actor.id,
        transportChangeReason: parsed.reason,
      },
      update: {
        transport: parsed.transport,
        transportChangedAt: now,
        transportChangedById: actor.id,
        transportChangeReason: parsed.reason,
        ...(transportChanged ? {
          credentialCiphertext: null,
          credentialNonce: null,
          credentialAuthTag: null,
          credentialKeyVersion: null,
          credentialSealKeyFingerprint: null,
          credentialConfiguredAt: null,
          credentialChangedAt: now,
          credentialChangedById: actor.id,
        } : {}),
      },
    })
    await logAuditInTransaction(tx, actor.id, "HOSPITAL_EHR_TRANSPORT_POLICY_UPDATE", policy.id, {
      transport: policy.transport,
      previousTransport,
      reasonRecorded: Boolean(parsed.reason),
      credentialCleared: transportChanged && Boolean(existing?.credentialCiphertext),
    })
    return policy
  })
}

/**
 * How long staged EHR data is kept before the retention job deletes it.
 *
 * Shortening is always allowed, lengthening never past the 14 days an import is
 * offered for (lib/hospital/ehr-retention.ts). The next daily run applies it.
 */
export async function setEhrStagingRetention(input: z.infer<typeof ehrStagingRetentionSchema>) {
  const parsed = ehrStagingRetentionSchema.parse(input)
  return prisma.$transaction(async tx => {
    const actor = await operatorActor(tx)
    const existing = await tx.hospitalEhrTransportPolicy.findUnique({ where: { id: "local" } })
    const now = new Date()
    const policy = await tx.hospitalEhrTransportPolicy.upsert({
      where: { id: "local" },
      create: { id: "local", stagingRetentionDays: parsed.days, stagingRetentionChangedAt: now },
      update: { stagingRetentionDays: parsed.days, stagingRetentionChangedAt: now },
    })
    await logAuditInTransaction(tx, actor.id, "HOSPITAL_EHR_TRANSPORT_POLICY_UPDATE", policy.id, {
      stagingRetentionDays: policy.stagingRetentionDays,
      previousStagingRetentionDays: existing?.stagingRetentionDays ?? 14,
      reasonRecorded: Boolean(parsed.reason),
    })
    return policy
  })
}

/**
 * Whether a lookup on a watched-folder site asks the hospital system (1.5.0).
 *
 * Off until the site's vendor answers request files: a request nobody answers
 * only piles up in outbox/, and the clinician waits for nothing. Only a folder
 * site can switch it on -- FHIR asks by its nature -- and switching the
 * transport away does not need it cleared, because nothing else reads it.
 */
export async function setEhrFolderRequests(input: z.infer<typeof ehrFolderRequestsSchema>) {
  const parsed = ehrFolderRequestsSchema.parse(input)
  return prisma.$transaction(async tx => {
    const actor = await operatorActor(tx)
    const existing = await tx.hospitalEhrTransportPolicy.findUnique({ where: { id: "local" } })
    if (parsed.enabled && existing?.transport !== "FOLDER") {
      throw new HospitalControlPlaneError("EHR_FOLDER_REQUESTS_NOT_ACTIVE")
    }
    const now = new Date()
    const policy = await tx.hospitalEhrTransportPolicy.upsert({
      where: { id: "local" },
      create: { id: "local", folderRequestsEnabled: parsed.enabled, folderRequestsChangedAt: now },
      update: { folderRequestsEnabled: parsed.enabled, folderRequestsChangedAt: now },
    })
    await logAuditInTransaction(tx, actor.id, "HOSPITAL_EHR_TRANSPORT_POLICY_UPDATE", policy.id, {
      folderRequestsEnabled: policy.folderRequestsEnabled,
      previousFolderRequestsEnabled: existing?.folderRequestsEnabled === true,
      reasonRecorded: Boolean(parsed.reason),
    })
    return policy
  }, serializableTransaction)
}

/**
 * Set where a network transport sends, and how it presents itself.
 *
 * Changing the endpoint clears the stored credential. A secret issued by one
 * server is not a secret at another, and carrying it across would either fail
 * confusingly or, far worse, succeed — sending one hospital's clinical data to
 * a server belonging to somebody else.
 */
export async function setEhrTransportEndpoint(
  input: z.infer<typeof ehrTransportEndpointSchema>,
) {
  const parsed = ehrTransportEndpointSchema.parse(input)
  return prisma.$transaction(async tx => {
    const actor = await operatorActor(tx)
    const existing = await tx.hospitalEhrTransportPolicy.findUnique({ where: { id: "local" } })
    const authenticationChanged = authenticationMaterialChanged(existing, parsed)
    const now = new Date()

    const shared = {
      endpoint: parsed.endpoint,
      endpointChangedAt: now,
      endpointChangedById: actor.id,
      authMode: parsed.authMode,
      tokenUrl: parsed.tokenUrl,
      clientId: parsed.clientId,
      scope: parsed.scope,
    }

    const policy = await tx.hospitalEhrTransportPolicy.upsert({
      where: { id: "local" },
      create: { id: "local", ...shared },
      update: {
        ...shared,
        ...(authenticationChanged && existing?.credentialCiphertext ? {
          credentialCiphertext: null,
          credentialNonce: null,
          credentialAuthTag: null,
          credentialKeyVersion: null,
          credentialSealKeyFingerprint: null,
          credentialConfiguredAt: null,
          credentialChangedAt: now,
          credentialChangedById: actor.id,
        } : {}),
      },
    })

    await logAuditInTransaction(tx, actor.id, "HOSPITAL_EHR_TRANSPORT_POLICY_UPDATE", policy.id, {
      endpointConfigured: Boolean(parsed.endpoint),
      // Which part moved, so an operator who finds the credential gone can see
      // why. The endpoint is recorded separately because it is the change most
      // often made on purpose, and the least surprising to have cleared a secret.
      endpointChanged: (existing?.endpoint ?? null) !== parsed.endpoint,
      authenticationChanged,
      authMode: parsed.authMode,
      reasonRecorded: Boolean(parsed.reason),
      credentialCleared: authenticationChanged && Boolean(existing?.credentialCiphertext),
    })
    return policy
  })
}


/**
 * Record which numbering this hospital's record numbers belong to.
 *
 * Until this is set, a patient search matching exactly one record is accepted
 * on the strength of the value alone -- and a hospital numbers the same person
 * several ways, so one clean match can belong to a different numbering
 * entirely. That is what a wrong-patient import looks like from here.
 *
 * Not typed from memory. The operator picks from the systems that have
 * actually arrived in real responses, which is the same recognition-rather-
 * than-recall shape the laboratory code map uses: nobody can recall an OID,
 * and everybody recognises their own admission number when shown one.
 */
export async function setEhrRecordNumberSystem(
  input: z.infer<typeof ehrRecordNumberSystemSchema>,
) {
  const parsed = ehrRecordNumberSystemSchema.parse(input)
  return prisma.$transaction(async tx => {
    const actor = await operatorActor(tx)
    const existing = await tx.hospitalEhrTransportPolicy.findUnique({ where: { id: "local" } })
    const changed = (existing?.recordNumberSystem ?? null) !== parsed.recordNumberSystem
    const now = new Date()

    const shared = {
      recordNumberSystem: parsed.recordNumberSystem,
      recordNumberSystemChangedAt: now,
      recordNumberSystemChangedById: actor.id,
    }
    const policy = await tx.hospitalEhrTransportPolicy.upsert({
      where: { id: "local" },
      create: { id: "local", ...shared },
      update: shared,
    })

    await logAuditInTransaction(tx, actor.id, "HOSPITAL_EHR_RECORD_NUMBER_SYSTEM_UPDATE", policy.id, {
      // The system itself is site configuration rather than a secret, and an
      // operator reviewing this later needs to see what it was changed to.
      recordNumberSystem: parsed.recordNumberSystem,
      changed,
      // Clearing it is a step backwards -- every identity becomes unverified
      // again -- so it is recorded as its own fact rather than inferred.
      cleared: parsed.recordNumberSystem === null,
      reasonRecorded: Boolean(parsed.reason),
    })
    return policy
  })
}
/**
 * Record which numbering this hospital's ЕГН values belong to.
 *
 * The same act as setting the record number's namespace and kept separate for
 * the same reason the two namespaces are separate: a site may hold one and
 * not the other, and a site that has turned national identifiers off holds
 * neither.
 *
 * Not typed from memory where it can be helped. The Status screen offers what
 * a real response actually carried, and accepts a typed value for a server
 * that will not answer a probe -- nobody can recall an OID, and a site whose
 * server is quiet must still be able to configure verification.
 */
export async function setEhrNationalIdentifierSystem(
  input: z.infer<typeof ehrNationalIdentifierSystemSchema>,
) {
  const parsed = ehrNationalIdentifierSystemSchema.parse(input)
  return prisma.$transaction(async tx => {
    const actor = await operatorActor(tx)
    const existing = await tx.hospitalEhrTransportPolicy.findUnique({ where: { id: "local" } })
    const changed = (existing?.nationalIdentifierSystem ?? null) !== parsed.nationalIdentifierSystem
    const now = new Date()

    const shared = {
      nationalIdentifierSystem: parsed.nationalIdentifierSystem,
      nationalIdentifierSystemChangedAt: now,
      nationalIdentifierSystemChangedById: actor.id,
    }
    const policy = await tx.hospitalEhrTransportPolicy.upsert({
      where: { id: "local" },
      create: { id: "local", ...shared },
      update: shared,
    })

    await logAuditInTransaction(tx, actor.id, "HOSPITAL_EHR_NATIONAL_IDENTIFIER_SYSTEM_UPDATE", policy.id, {
      // Site configuration rather than a secret, and an operator reviewing this
      // later needs to see what it was changed to.
      nationalIdentifierSystem: parsed.nationalIdentifierSystem,
      changed,
      // Clearing it returns ЕГН matches to unverified and outgoing records to
      // LOSPOR's own OID, so it is recorded as its own fact rather than inferred.
      cleared: parsed.nationalIdentifierSystem === null,
      reasonRecorded: Boolean(parsed.reason),
    })
    return policy
  })
}

export async function replaceEhrTransportCredential(
  input: z.infer<typeof ehrTransportCredentialSchema>,
) {
  const parsed = ehrTransportCredentialSchema.parse(input)
  return prisma.$transaction(async tx => {
    const actor = await operatorActor(tx)
    const existing = await tx.hospitalEhrTransportPolicy.findUnique({ where: { id: "local" } })
    const transport = existing?.transport ?? null
    // Unlike Mistral, there is no fixed single provider to seal against:
    // which transport a credential binds to can only be read from the
    // stored policy, so (unlike replaceExternalAiCredential) sealing happens
    // after that read rather than before the transaction opens. The
    // plaintext still never reaches Prisma, audit metadata, errors or the
    // returned value.
    if (transport !== "FHIR") {
      throw new HospitalControlPlaneError("EHR_TRANSPORT_NOT_CREDENTIALED")
    }
    const sealed = sealEhrTransportCredential(transport, parsed.credential)
    const now = new Date()
    const policy = await tx.hospitalEhrTransportPolicy.update({
      where: { id: "local" },
      data: {
        credentialCiphertext: sealed.ciphertext,
        credentialNonce: sealed.nonce,
        credentialAuthTag: sealed.authTag,
        credentialKeyVersion: sealed.keyVersion,
        credentialSealKeyFingerprint: sealed.sealKeyFingerprint,
        credentialConfiguredAt: now,
        credentialChangedAt: now,
        credentialChangedById: actor.id,
      },
    })
    await logAuditInTransaction(tx, actor.id, "HOSPITAL_EHR_TRANSPORT_CREDENTIAL_REPLACE", policy.id, {
      transport,
      configured: true,
      reasonRecorded: Boolean(parsed.reason),
    })
    return {
      transport,
      credentialConfigured: true as const,
      credentialConfiguredAt: policy.credentialConfiguredAt,
    }
  })
}

export async function removeEhrTransportCredential(
  input: z.infer<typeof ehrTransportCredentialRemoveSchema>,
) {
  const parsed = ehrTransportCredentialRemoveSchema.parse(input)
  return prisma.$transaction(async tx => {
    const actor = await operatorActor(tx)
    const existing = await tx.hospitalEhrTransportPolicy.findUnique({ where: { id: "local" } })
    const wasConfigured = Boolean(existing?.credentialCiphertext
      && existing.credentialNonce && existing.credentialAuthTag
      && existing.credentialKeyVersion && existing.credentialSealKeyFingerprint
      && existing.credentialConfiguredAt)
    const now = new Date()
    const policy = await tx.hospitalEhrTransportPolicy.upsert({
      where: { id: "local" },
      create: {
        id: "local",
        credentialChangedAt: now,
        credentialChangedById: actor.id,
      },
      update: {
        credentialCiphertext: null,
        credentialNonce: null,
        credentialAuthTag: null,
        credentialKeyVersion: null,
        credentialSealKeyFingerprint: null,
        credentialConfiguredAt: null,
        credentialChangedAt: now,
        credentialChangedById: actor.id,
      },
    })
    await logAuditInTransaction(tx, actor.id, "HOSPITAL_EHR_TRANSPORT_CREDENTIAL_REMOVE", policy.id, {
      transport: policy.transport,
      configured: false,
      wasConfigured,
      reasonRecorded: Boolean(parsed.reason),
    })
    return {
      transport: policy.transport,
      credentialConfigured: false as const,
      credentialConfiguredAt: null,
    }
  })
}

export async function setExternalAiPolicy(input: z.infer<typeof externalAiPolicySchema>) {
  const parsed = externalAiPolicySchema.parse(input)
  return prisma.$transaction(async tx => {
    const actor = await operatorActor(tx)
    const now = new Date()
    const policy = await tx.hospitalExternalAiPolicy.upsert({
      where: { id: "local" },
      create: {
        id: "local",
        externalAiEnabled: parsed.externalAiEnabled,
        policyChangedAt: now,
        policyChangedById: actor.id,
        policyChangeReason: parsed.reason,
      },
      update: {
        externalAiEnabled: parsed.externalAiEnabled,
        policyChangedAt: now,
        policyChangedById: actor.id,
        policyChangeReason: parsed.reason,
      },
    })
    await logAuditInTransaction(tx, actor.id, "HOSPITAL_EXTERNAL_AI_POLICY_UPDATE", policy.id, {
      externalAiEnabled: policy.externalAiEnabled,
      provider: policy.provider,
      reasonRecorded: Boolean(parsed.reason),
    })
    return policy
  })
}

/** Choose the pinned Mistral models; the credential and the on/off policy are untouched. */
export async function setExternalAiModels(input: z.infer<typeof externalAiModelsSchema>) {
  const parsed = externalAiModelsSchema.parse(input)
  return prisma.$transaction(async tx => {
    const actor = await operatorActor(tx)
    const existing = await tx.hospitalExternalAiPolicy.findUnique({ where: { id: "local" } })
    const now = new Date()
    const policy = await tx.hospitalExternalAiPolicy.upsert({
      where: { id: "local" },
      create: {
        id: "local",
        externalAiEnabled: configuredExternalAiDefault(),
        advisorModel: parsed.advisorModel,
        visionModel: parsed.visionModel,
        modelsChangedAt: now,
      },
      update: { advisorModel: parsed.advisorModel, visionModel: parsed.visionModel, modelsChangedAt: now },
    })
    await logAuditInTransaction(tx, actor.id, "HOSPITAL_EXTERNAL_AI_POLICY_UPDATE", policy.id, {
      advisorModel: parsed.advisorModel,
      visionModel: parsed.visionModel,
      previousAdvisorModel: existing?.advisorModel ?? null,
      previousVisionModel: existing?.visionModel ?? null,
      reasonRecorded: Boolean(parsed.reason),
    })
    return policy
  })
}

/**
 * The lab scan's local names and note (1.9.1). Replaces both as a pair; the
 * credential, models and on/off policy are untouched. The audit records counts
 * and that a reason was given, not the names or the note themselves.
 */
export async function setLabScanSettings(input: z.infer<typeof labScanSettingsSchema>) {
  const parsed = labScanSettingsSchema.parse(input)
  const aliases = parsed.aliases.map(alias => ({ printed: alias.printed.trim(), test: alias.test }))
  const instructions = parsed.instructions.trim()
  return prisma.$transaction(async tx => {
    const actor = await operatorActor(tx)
    const existing = await tx.hospitalExternalAiPolicy.findUnique({ where: { id: "local" } })
    const previous = labScanLocalFrom(existing)
    const now = new Date()
    const values = {
      labScanAliases: aliases.length > 0 ? aliases : Prisma.DbNull,
      labScanInstructions: instructions || null,
      labScanChangedAt: now,
    }
    const policy = await tx.hospitalExternalAiPolicy.upsert({
      where: { id: "local" },
      create: { id: "local", externalAiEnabled: configuredExternalAiDefault(), ...values },
      update: values,
    })
    await logAuditInTransaction(tx, actor.id, "HOSPITAL_EXTERNAL_AI_POLICY_UPDATE", policy.id, {
      labScanAliasCount: aliases.length,
      previousLabScanAliasCount: previous.aliases.length,
      labScanInstructionsLength: instructions.length,
      previousLabScanInstructionsLength: previous.instructions.length,
      reasonRecorded: Boolean(parsed.reason),
    })
    return policy
  })
}

export async function replaceExternalAiCredential(
  input: z.infer<typeof externalAiCredentialSchema>,
) {
  const parsed = externalAiCredentialSchema.parse(input)
  // Seal before opening the transaction. The plaintext is never passed to
  // Prisma, audit metadata, errors or the returned value.
  const sealed = sealExternalAiCredential(parsed.credential)
  return prisma.$transaction(async tx => {
    const actor = await operatorActor(tx)
    const now = new Date()
    const policy = await tx.hospitalExternalAiPolicy.upsert({
      where: { id: "local" },
      create: {
        id: "local",
        externalAiEnabled: configuredExternalAiDefault(),
        credentialCiphertext: sealed.ciphertext,
        credentialNonce: sealed.nonce,
        credentialAuthTag: sealed.authTag,
        credentialKeyVersion: sealed.keyVersion,
        credentialSealKeyFingerprint: sealed.sealKeyFingerprint,
        credentialConfiguredAt: now,
        credentialChangedAt: now,
        credentialChangedById: actor.id,
      },
      update: {
        credentialCiphertext: sealed.ciphertext,
        credentialNonce: sealed.nonce,
        credentialAuthTag: sealed.authTag,
        credentialKeyVersion: sealed.keyVersion,
        credentialSealKeyFingerprint: sealed.sealKeyFingerprint,
        credentialConfiguredAt: now,
        credentialChangedAt: now,
        credentialChangedById: actor.id,
      },
    })
    await logAuditInTransaction(tx, actor.id, "HOSPITAL_EXTERNAL_AI_CREDENTIAL_REPLACE", policy.id, {
      provider: policy.provider,
      configured: true,
      reasonRecorded: Boolean(parsed.reason),
    })
    return {
      provider: policy.provider,
      credentialConfigured: true as const,
      credentialConfiguredAt: policy.credentialConfiguredAt,
    }
  })
}

export async function removeExternalAiCredential(
  input: z.infer<typeof externalAiCredentialRemoveSchema>,
) {
  const parsed = externalAiCredentialRemoveSchema.parse(input)
  return prisma.$transaction(async tx => {
    const actor = await operatorActor(tx)
    const existing = await tx.hospitalExternalAiPolicy.findUnique({ where: { id: "local" } })
    const wasConfigured = Boolean(existing?.credentialCiphertext
      && existing.credentialNonce && existing.credentialAuthTag
      && existing.credentialKeyVersion && existing.credentialSealKeyFingerprint
      && existing.credentialConfiguredAt)
    const now = new Date()
    const policy = await tx.hospitalExternalAiPolicy.upsert({
      where: { id: "local" },
      create: {
        id: "local",
        externalAiEnabled: configuredExternalAiDefault(),
        credentialChangedAt: now,
        credentialChangedById: actor.id,
      },
      update: {
        credentialCiphertext: null,
        credentialNonce: null,
        credentialAuthTag: null,
        credentialKeyVersion: null,
        credentialSealKeyFingerprint: null,
        credentialConfiguredAt: null,
        credentialChangedAt: now,
        credentialChangedById: actor.id,
      },
    })
    await logAuditInTransaction(tx, actor.id, "HOSPITAL_EXTERNAL_AI_CREDENTIAL_REMOVE", policy.id, {
      provider: policy.provider,
      configured: false,
      wasConfigured,
      reasonRecorded: Boolean(parsed.reason),
    })
    return {
      provider: policy.provider,
      credentialConfigured: false as const,
      credentialConfiguredAt: null,
    }
  })
}

export async function configureCentralTransport(input: z.infer<typeof centralTransportSchema>) {
  const parsed = centralTransportSchema.parse(input)
  const actor = await operatorActor()
  const config = hospitalConfig()
  const [clientCertificate, caCertificate] = await Promise.all([
    certificateView(config.HOSPITAL_MTLS_CERT_FILE),
    certificateView(config.HOSPITAL_MTLS_CA_FILE),
  ])
  if (!clientCertificate || !caCertificate || !isCentralDeliveryConfigured()) {
    throw new HospitalControlPlaneError("CENTRAL_CERTIFICATES_NOT_READY")
  }
  const configurationHash = sha256(JSON.stringify({
    version: 1,
    centralBaseUrl: parsed.centralBaseUrl,
    siteCode: parsed.siteCode.trim().toUpperCase(),
    siteName: parsed.siteName,
    institutionId: parsed.institutionId,
    clientCertificateFingerprintSha256: clientCertificate.fingerprintSha256,
    caCertificateFingerprintSha256: caCertificate.fingerprintSha256,
  }))
  return enrollHospital({
    token: parsed.token,
    centralBaseUrl: parsed.centralBaseUrl,
    siteCode: parsed.siteCode,
    siteName: parsed.siteName,
    institutionId: parsed.institutionId,
  }, {
    actorId: actor.id,
    reason: parsed.reason,
    configurationHash,
  })
}

export async function setCentralClinicalPolicy(
  input: z.infer<typeof centralClinicalPolicySchema>,
) {
  const parsed = centralClinicalPolicySchema.parse(input)
  return prisma.$transaction(async tx => {
    const actor = await operatorActor(tx)
    const installation = await tx.hospitalInstallation.findUnique({ where: { id: "local" } })
    if (!installation?.institutionId || !installation.centralEnabled
      || !installation.siteId || !installation.transportConfigurationHash) {
      throw new HospitalControlPlaneError("CENTRAL_TRANSPORT_NOT_LOCKED")
    }
    const policy = await tx.centralExportPolicy.upsert({
      where: { institutionId: installation.institutionId },
      create: {
        institutionId: installation.institutionId,
        enabled: parsed.enabled,
        includeRedactedText: parsed.includeRedactedText,
        redactionProfile: parsed.redactionProfile,
        approvedById: parsed.enabled ? actor.id : null,
        approvedAt: parsed.enabled ? new Date() : null,
      },
      update: {
        enabled: parsed.enabled,
        includeRedactedText: parsed.includeRedactedText,
        redactionProfile: parsed.redactionProfile,
        approvedById: parsed.enabled ? actor.id : null,
        approvedAt: parsed.enabled ? new Date() : null,
      },
    })
    await logAuditInTransaction(tx, actor.id, "HOSPITAL_CENTRAL_CLINICAL_POLICY_UPDATE", policy.id, {
      enabled: policy.enabled,
      includeRedactedText: policy.includeRedactedText,
      redactionProfile: policy.redactionProfile,
      transportConfigurationHash: installation.transportConfigurationHash,
      reasonRecorded: Boolean(parsed.reason),
    })
    return policy
  })
}

export async function retryCentralBatch(batchId: string, reason: string) {
  const parsed = centralRetrySchema.parse({ reason })
  return prisma.$transaction(async tx => {
    const actor = await operatorActor(tx)
    const installation = await tx.hospitalInstallation.findUnique({
      where: { id: "local" },
      select: {
        institutionId: true,
        centralEnabled: true,
        siteId: true,
        transportConfigurationHash: true,
        transportConfiguredAt: true,
        transportConfiguredById: true,
      },
    })
    if (!installation?.institutionId || !installation.centralEnabled
      || !installation.siteId || !installation.transportConfigurationHash
      || !installation.transportConfiguredAt || !installation.transportConfiguredById) {
      throw new HospitalControlPlaneError("CENTRAL_TRANSPORT_NOT_LOCKED")
    }
    const policy = await tx.centralExportPolicy.findUnique({
      where: { institutionId: installation.institutionId },
      select: { enabled: true, approvedAt: true },
    })
    if (!policy?.enabled || !policy.approvedAt) {
      throw new HospitalControlPlaneError("CENTRAL_CLINICAL_EXPORT_NOT_ENABLED")
    }
    const batch = await tx.centralDeliveryBatch.findUnique({ where: { id: batchId } })
    if (!batch) throw new HospitalControlPlaneError("CENTRAL_BATCH_NOT_FOUND")
    if (batch.status !== "RETRY" && batch.status !== "REJECTED") {
      throw new HospitalControlPlaneError("CENTRAL_BATCH_NOT_RETRYABLE")
    }
    const retried = await tx.centralDeliveryBatch.update({
      where: { id: batch.id },
      data: {
        status: "RETRY",
        nextAttemptAt: new Date(),
        leaseOwner: null,
        leaseExpiresAt: null,
      },
    })
    await logAuditInTransaction(tx, actor.id, "HOSPITAL_CENTRAL_BATCH_RETRY", batch.id, {
      sequence: batch.sequence,
      priorStatus: batch.status,
      errorCode: batch.errorCode,
      reasonRecorded: Boolean(parsed.reason),
    })
    return retried
  })
}

export async function centralControlView() {
  const config = hospitalConfig()
  const installation = await prisma.hospitalInstallation.findUnique({
    where: { id: "local" },
    select: {
      siteId: true,
      siteCode: true,
      institutionId: true,
      centralBaseUrl: true,
      centralEnabled: true,
      signingKeyId: true,
      centralEncryptionKeyId: true,
      receiptSigningKeyId: true,
      supportedManifestVersions: true,
      maximumUploadBytes: true,
      multipartChunkBytes: true,
      nextSequence: true,
      lastAcceptedBatchId: true,
      enrolledAt: true,
      lastCapabilitiesAt: true,
      lastDeliveryAt: true,
      transportConfigurationHash: true,
      transportConfiguredAt: true,
      // Used only to prove that the transport lock has complete actor
      // evidence. The actor identifier itself is deliberately not returned to
      // Status.
      transportConfiguredById: true,
    },
  })
  const [clientCertificate, caCertificate, policy, batches, queueCounts, awaiting] = await Promise.all([
    certificateView(config.HOSPITAL_MTLS_CERT_FILE),
    certificateView(config.HOSPITAL_MTLS_CA_FILE),
    installation?.institutionId
      ? prisma.centralExportPolicy.findUnique({ where: { institutionId: installation.institutionId } })
      : null,
    prisma.centralDeliveryBatch.findMany({
      orderBy: { createdAt: "desc" },
      take: 50,
      select: {
        id: true,
        sequence: true,
        status: true,
        cutoffFrom: true,
        cutoffTo: true,
        manifestHash: true,
        ciphertextSha256: true,
        receiptHash: true,
        attemptCount: true,
        nextAttemptAt: true,
        errorCode: true,
        createdAt: true,
        generatedAt: true,
        acceptedAt: true,
        _count: { select: { cases: true } },
      },
    }),
    prisma.centralDeliveryBatch.groupBy({ by: ["status"], _count: { _all: true } }),
    installation?.institutionId
      ? countCasesAwaitingCentralExport(installation.institutionId)
      : 0,
  ])
  let endpoint: string | null = null
  if (installation?.centralBaseUrl) {
    try {
      endpoint = new URL(installation.centralBaseUrl).origin
    } catch {
      endpoint = null
    }
  }
  const supported = Array.isArray(installation?.supportedManifestVersions)
    ? installation.supportedManifestVersions.flatMap(item =>
      typeof item === "number" || typeof item === "string" ? [String(item)] : [])
    : []
  // Dynamic, not a static top-level import: @lospor/exchange-contract is
  // ESM-only (its package.json exports carry no "require" condition), and
  // this module is also loaded by standalone tsx scripts (e.g.
  // bootstrap-hospital-admin.ts) that Node resolves as CommonJS, since
  // apps/api's own package.json carries no "type": "module". A static
  // import there fails to resolve; dynamic import() always uses ESM
  // resolution regardless of the caller's module type.
  const { MANIFEST_VERSION } = await import("@lospor/exchange-contract")
  return {
    disabledByDefault: true,
    pushOnly: true,
    credentialsPresent: isCentralDeliveryConfigured(),
    endpoint,
    siteId: installation?.siteId ?? null,
    siteCode: installation?.siteCode ?? null,
    institutionId: installation?.institutionId ?? null,
    transportLocked: Boolean(
      installation?.transportConfigurationHash
      && installation.transportConfiguredAt
      && installation.transportConfiguredById,
    ),
    transportConfigurationHash: installation?.transportConfigurationHash ?? null,
    transportConfiguredAt: installation?.transportConfiguredAt?.toISOString() ?? null,
    clientCertificate,
    caCertificate,
    signingKeyId: installation?.signingKeyId ?? null,
    centralEncryptionKeyId: installation?.centralEncryptionKeyId ?? null,
    receiptSigningKeyId: installation?.receiptSigningKeyId ?? null,
    compatibility: {
      localManifestVersion: String(MANIFEST_VERSION),
      supportedManifestVersions: supported,
      compatible: supported.includes(String(MANIFEST_VERSION)),
      maximumUploadBytes: installation?.maximumUploadBytes ?? null,
      multipartChunkBytes: installation?.multipartChunkBytes ?? null,
    },
    enrolled: Boolean(installation?.centralEnabled && installation.siteId),
    enrolledAt: installation?.enrolledAt?.toISOString() ?? null,
    lastCapabilitiesAt: installation?.lastCapabilitiesAt?.toISOString() ?? null,
    lastDeliveryAt: installation?.lastDeliveryAt?.toISOString() ?? null,
    nextSequence: installation?.nextSequence ?? 1,
    lastAcceptedBatchId: installation?.lastAcceptedBatchId ?? null,
    policy: policy ? {
      enabled: policy.enabled,
      includeRedactedText: policy.includeRedactedText,
      redactionProfile: policy.redactionProfile,
      approvedAt: policy.approvedAt?.toISOString() ?? null,
    } : null,
    casesAwaitingExport: awaiting,
    queuesByStatus: Object.fromEntries(queueCounts.map(row => [row.status, row._count._all])),
    batches: batches.map(batch => ({
      ...batch,
      cutoffFrom: batch.cutoffFrom?.toISOString() ?? null,
      cutoffTo: batch.cutoffTo.toISOString(),
      nextAttemptAt: batch.nextAttemptAt?.toISOString() ?? null,
      createdAt: batch.createdAt.toISOString(),
      generatedAt: batch.generatedAt?.toISOString() ?? null,
      acceptedAt: batch.acceptedAt?.toISOString() ?? null,
      caseCount: batch._count.cases,
      _count: undefined,
    })),
  }
}

/**
 * The preop summary and consent as Status edits them (1.6.2): the switches and
 * layout, the text each population prints today, the bundled texts to start
 * again from, and every saved version. 1.6.0 shipped the Status screens with
 * none of this in the view, so they never appeared.
 */
async function preopDocumentsControlView() {
  const row = await prisma.preopDocumentPolicy.findUnique({ where: { id: "local" } })
  const settings = effectivePreopDocumentSettings(row ? { ...row, layout: row.layout as PreopDocumentLayout } : null)
  const [templates, ...histories] = await Promise.all([
    currentConsentTemplates(prisma),
    ...CONSENT_POPULATIONS.map(population => consentTemplateHistory(prisma, population)),
  ])
  const byPopulation = <T>(pick: (population: ConsentPopulation, index: number) => T) =>
    Object.fromEntries(CONSENT_POPULATIONS.map((population, index) => [population, pick(population, index)])) as Record<ConsentPopulation, T>
  return {
    ...settings,
    updatedAt: row?.updatedAt.toISOString() ?? null,
    templates: byPopulation(population => {
      const { version, title, body, sha256 } = templates[population]
      return { version, title, body, sha256 }
    }),
    bundled: byPopulation(population => ({ ...BUNDLED_CONSENT_TEMPLATES[population] })),
    history: byPopulation((_, index) => histories[index]!),
  }
}

export async function updateHospitalPreopDocuments(input: z.infer<typeof preopDocumentsUpdateSchema>) {
  const parsed = preopDocumentsUpdateSchema.parse(input)
  return prisma.$transaction(async tx => {
    const actor = await operatorActor(tx)
    await updatePreopDocumentPolicy(tx, actor.id, parsed)
  }, serializableTransaction)
}

export async function saveHospitalConsentTemplate(input: z.infer<typeof consentTemplateSaveSchema>) {
  const parsed = consentTemplateSaveSchema.parse(input)
  return prisma.$transaction(async tx => {
    const actor = await operatorActor(tx)
    return saveConsentTemplate(tx, actor.id, parsed)
  }, serializableTransaction)
}

export async function preoperativeControlView() {
  let profiles = await readPreopProfiles(prisma)
  if (!profiles || !await activePreopProfile(prisma, "PEDIATRIC")) {
    // A fresh appliance, or the first look after the 1.5.5 upgrade: create
    // what is missing (the children's profile as a copy of the existing one).
    profiles = await prisma.$transaction(async tx => {
      const actor = await operatorActor(tx)
      return ensurePreopProfiles(tx, actor.id)
    }, serializableTransaction)
  }
  return {
    scope: "APPLIANCE_WIDE" as const,
    catalogVersion: PREOP_CATALOG_VERSION,
    source: "BUNDLED_IMMUTABLE_CATALOG" as const,
    profileAdministrationPath: "/v1/preop/profile",
    documents: await preopDocumentsControlView(),
    administration: {
      catalog: BUNDLED_PREOP_QUESTIONS.map(question => ({
        ...question,
        // Baseline questions have their own control at a fixed place in the
        // form; the order an operator sets applies to the others only.
        fixedInForm: hasDedicatedPreopControl(question.stableKey),
        conditionalRuleKey: question.conditionalRuleKey ?? null,
        omopDomain: question.omopDomain ?? null,
        omopConceptId: question.omopConceptId ?? null,
        omopVocabulary: question.omopVocabulary ?? null,
        omopSourceCode: question.omopSourceCode ?? null,
        options: question.options.map(option => ({
          ...option,
          omopConceptId: option.omopConceptId ?? null,
          omopVocabulary: option.omopVocabulary ?? null,
          omopSourceCode: option.omopSourceCode ?? null,
        })),
      })),
      activeProfile: serializePreopProfile(profiles.ADULT),
      activeProfiles: {
        ADULT: serializePreopProfile(profiles.ADULT),
        PEDIATRIC: serializePreopProfile(profiles.PEDIATRIC),
      },
      // The switchable sections and the two order lists (1.7.0). Status has no
      // Core of its own, so the definitions travel with the choices.
      sections: await preopSectionsControlView(),
    },
  }
}

async function preopSectionsControlView() {
  // Read with the section rows: ensurePreopProfiles skips them.
  const profiles = await readPreopProfiles(prisma)
  const configOf = (population: "ADULT" | "PEDIATRIC") => profiles ? serializePreopProfile(profiles[population]).sectionConfig ?? null : null
  return {
    definitions: PREOP_SWITCHABLE_SECTIONS.map(section => ({
      key: section.key,
      labelEn: section.labelEn,
      labelBg: section.labelBg,
      populations: [...section.populations],
      requires: section.requires ?? null,
      // The postoperative form's switches are kept with the preop ones.
      form: sectionForm(section),
    })),
    // The vitals have their own switches below the sections (1.11.0), so they
    // are no longer listed with what is always on and required.
    fixed: PREOP_FIXED_SECTIONS.filter(section => section.key !== "VITALS").map(section => ({ ...section })),
    postopFixed: POSTOP_FIXED_SECTIONS.map(section => ({ ...section })),
    specialties: NHIS_SPECIALTIES.map(item => ({ key: item.key, labelEn: item.labelEn, labelBg: item.labelBg, clinical: item.clinical, doctor: item.role === "Лекари" })),
    holdHours: [...MEDICATION_HOLD_HOURS],
    configs: { ADULT: configOf("ADULT"), PEDIATRIC: configOf("PEDIATRIC") },
    // Status has no Core: the labels of the 1.11.0 switches travel with the view.
    vitalsSwitches: PREOP_VITALS_SETTING_LABELS.map(entry => ({ ...entry })),
    medicationsFreeText: { ...PREOP_MEDICATIONS_FREE_TEXT_LABEL },
    ...diagnosesSwitchView([configOf("ADULT"), configOf("PEDIATRIC")]),
    ...questionnaireView(
      { ADULT: configOf("ADULT"), PEDIATRIC: configOf("PEDIATRIC") },
      profiles ? { ADULT: enabledQuestions(profiles.ADULT), PEDIATRIC: enabledQuestions(profiles.PEDIATRIC) } : null,
    ),
    fasting: fastingControlView(),
  }
}

/**
 * The fasting intakes of each population with the guideline's hours (1.21.0): Status has no Core, so it is told what
 * the hospital's own minimum hours replace.
 */
export function fastingControlView() {
  const view = (policy: FastingPolicy) => ({
    guideline: policy.name ?? `${policy.id} ${policy.version}`,
    categories: fastingCategoriesFor(policy.population).map(category => ({
      key: category,
      labelEn: fastingCategoryLabel(category, "en"),
      labelBg: fastingCategoryLabel(category, "bg"),
      guidelineHours: fastingMinimumHours(policy, category),
    })),
  })
  return { ADULT: view(ADULT_FASTING_POLICY), PEDIATRIC: view(PEDIATRIC_FASTING_POLICY) }
}

/**
 * The typed-diagnosis switch (1.15), offered only once the vendored API stores it: Core 10.9.0 names it and its profile row,
 * and a profile read by that API carries a boolean diagnosesFreeText. Before that, Status shows no switch rather than one that
 * would save nothing. Read through the module so that this compiles against either Core.
 */
export function diagnosesSwitchView(configs: unknown[]): { diagnosesFreeText?: { labelEn: string; labelBg: string } } {
  const label = (preopOrders as Record<string, unknown>).PREOP_DIAGNOSES_FREE_TEXT_LABEL as { labelEn?: unknown; labelBg?: unknown } | undefined
  const stored = configs.some(config => typeof (config as { diagnosesFreeText?: unknown } | null)?.diagnosesFreeText === "boolean")
  if (!stored || typeof label?.labelEn !== "string" || typeof label.labelBg !== "string") return {}
  return { diagnosesFreeText: { labelEn: label.labelEn, labelBg: label.labelBg } }
}

/** The main questions a population's profile asks. */
function enabledQuestions(profile: { questions: Array<{ enabled: boolean; question: { stableKey: string } }> }): Set<string> {
  return new Set(profile.questions.filter(row => row.enabled).map(row => row.question.stableKey))
}

/**
 * The patient questionnaire (1.24.0): its switch, offered once the vendored API stores it, and, while a population has it
 * on, the address the ward's QR code holds. The address carries which questions each population is asked, so the page
 * on the patient's phone asks those and no others; a population with it off is asked only their illnesses and
 * medications. Status has no Core, so the code is worked out here.
 */
export function questionnaireView(
  configs: Record<"ADULT" | "PEDIATRIC", unknown>,
  enabled: Record<"ADULT" | "PEDIATRIC", ReadonlySet<string>> | null,
): { patientQuestionnaire?: { labelEn: string; labelBg: string; url: string | null } } {
  const label = (preopOrders as Record<string, unknown>).PREOP_PATIENT_QUESTIONNAIRE_LABEL as { labelEn?: unknown; labelBg?: unknown } | undefined
  const on = (population: "ADULT" | "PEDIATRIC") => (configs[population] as { patientQuestionnaire?: unknown } | null)?.patientQuestionnaire
  if (typeof on("ADULT") !== "boolean" && typeof on("PEDIATRIC") !== "boolean") return {}
  if (typeof label?.labelEn !== "string" || typeof label.labelBg !== "string") return {}
  const asked = (population: "ADULT" | "PEDIATRIC") => (on(population) === true && enabled ? enabled[population] : null)
  const url = asked("ADULT") || asked("PEDIATRIC")
    ? patientQuestionnaireWardUrl(patientQuestionnaireHospitalCode({ ADULT: asked("ADULT"), PEDIATRIC: asked("PEDIATRIC") }))
    : null
  return { patientQuestionnaire: { labelEn: label.labelEn, labelBg: label.labelBg, url } }
}

/**
 * An operator's change to one population's sections, order rows or
 * consultation specialties, in place. Cases keep the orders they hold.
 */
export async function updateHospitalPreopSections(input: z.infer<typeof preopSectionsUpdateSchema>) {
  const parsed = preopSectionsUpdateSchema.parse(input)
  return prisma.$transaction(async tx => {
    const actor = await operatorActor(tx)
    const profile = await updatePreopSectionConfig(tx, actor.id, {
      sections: parsed.sections,
      orderOptions: parsed.orderOptions,
      consultSpecialtyKeys: parsed.consultSpecialtyKeys,
      vitals: parsed.vitals,
      medicationsFreeText: parsed.medicationsFreeText,
      // Untyped on purpose: the vendored API before 10.9.0 does not know the key and ignores it.
      ...(parsed.diagnosesFreeText === undefined ? {} : { diagnosesFreeText: parsed.diagnosesFreeText } as Record<string, unknown>),
      ...(parsed.patientQuestionnaire === undefined ? {} : { patientQuestionnaire: parsed.patientQuestionnaire } as Record<string, unknown>),
      ...(parsed.fastingMinimumHours === undefined ? {} : { fastingMinimumHours: parsed.fastingMinimumHours }),
    }, parsed.reason, parsed.population)
    await logAuditInTransaction(tx, actor.id, "HOSPITAL_PREOP_SECTIONS_UPDATE", profile.id, {
      reasonRecorded: Boolean(parsed.reason),
      population: parsed.population,
    })
    return serializePreopProfile(profile).sectionConfig ?? null
  }, serializableTransaction)
}

/**
 * An operator's change to one population's preoperative profile, made in
 * place: which bundled questions are on, their order, and which are required.
 * Every question that population is asked must be listed, and no other.
 */
export async function updateHospitalPreopProfile(
  input: z.infer<typeof preopProfileUpdateSchema>,
) {
  const parsed = preopProfileUpdateSchema.parse(input)
  const keys = new Set(parsed.questions.map(question => question.stableKey))
  const asked = BUNDLED_PREOP_QUESTIONS.filter(question => questionAppliesToPopulation(question.applicability, parsed.population))
  if (asked.some(question => !keys.has(question.stableKey))
    || keys.size !== asked.length
    || parsed.questions.length !== asked.length) {
    throw new HospitalControlPlaneError("PREOP_PROFILE_CATALOG_INCOMPLETE")
  }
  return prisma.$transaction(async tx => {
    const actor = await operatorActor(tx)
    const profile = await updatePreopProfile(tx, actor.id, parsed.questions as ProfileQuestionInput[], parsed.reason, parsed.population)
    await logAuditInTransaction(tx, actor.id, "HOSPITAL_PREOP_PROFILE_UPDATE", profile.id, {
      reasonRecorded: Boolean(parsed.reason),
      population: parsed.population,
    })
    return serializePreopProfile(profile)
  }, serializableTransaction)
}

export async function hospitalControlPlaneView() {
  const [research, central, guidance, caseVisibility, externalAi, baselines, patientIdentifier, ehrTransport, ehrLabCodes, ehrVitalCodes, ehrMedicationCodes, ehrCodeSystems, preoperative] = await Promise.all([
    listHospitalResearchControl(prisma),
    centralControlView(),
    currentGuidancePolicy(),
    caseVisibilityControlView(prisma),
    externalAiControlView(prisma),
    assessHospitalClinicalBaselines(prisma),
    patientIdentifierControlView(prisma),
    ehrTransportControlView(prisma),
    ehrLabCodeMapView(),
    ehrVitalCodeMapView(),
    ehrMedicationCodeMapView(),
    ehrCodeSystemView(),
    preoperativeControlView(),
  ])
  // The drug colours (10.0.0): read apart, so a database that has not been
  // migrated yet still shows every other control.
  const drugColors = await drugColorsView(prisma).catch(() => null)
  // The operating theatres (10.0.0), read apart for the same reason.
  const operatingTheatres = await operatingTheatresAdminView(prisma).catch(() => null)
  // The unit indicators' thresholds (10.0.0).
  const indicators = await indicatorsControlView().catch(() => null)
  // The intraoperative suggestion switches (10.2.0), read apart as well: an older database still shows every other control.
  const intraopAutomation = await intraopAutomationControlView(prisma).catch(() => null)
  // The editing cues and quick login (10.15.0), read apart for the same reason.
  const caseActivity = await caseActivityControlView().catch(() => null)
  const quickLogin = await quickLoginControlView().catch(() => null)
  // How the folder exchange is doing, for a site that uses it (1.5.0). Read
  // from the folders; a failure to read them is not a reason to hide the rest.
  // Loaded only here: the inbox reader brings the clinical vocabularies with it,
  // and every control route would otherwise pay for them on first import.
  const ehrFolder = ehrTransport.transport === "FOLDER"
    ? await import("./ehr-inbox-folder").then(module => module.ehrInboxHealth()).catch(() => null)
    : null
  const pediatricMode = pediatricCapabilities()
  return {
    schemaVersion: 4,
    pediatricMode: {
      ...pediatricMode,
      // This legacy field is now live database truth, not the bundled Core
      // review constant. The release review remains a separate safe fact.
      productionReady: baselines.pediatric.baselineReady,
      releaseReviewed: pediatricMode.productionReady,
      bundledRulesetVersion: pediatricMode.rulesetVersion,
    },
    research,
    central,
    guidance: {
      adultEnabled: guidance.adultEnabled,
      pediatricEnabled: guidance.pediatricEnabled,
      updatedAt: guidance.updatedAt?.toISOString() ?? null,
      baselines,
    },
    caseVisibility,
    externalAi,
    patientIdentifier,
    ehrTransport,
    ehrLabCodes,
    ehrVitalCodes,
    ehrMedicationCodes,
    ehrCodeSystems,
    ehrFolder,
    preoperative,
    drugColors,
    operatingTheatres,
    indicators,
    intraopAutomation,
    caseActivity,
    quickLogin,
  }
}

/**
 * Point one of this hospital's laboratory codes at one of our tests.
 *
 * Unlike the policies above, this is not password-gated per change, and the
 * difference is deliberate. Those decide whether a whole capability is on, or
 * where clinical data is sent; this says what `ХГБ` means. An operator works
 * through dozens of codes in a sitting, and a screen that demanded a password
 * and a written reason for each one would be abandoned halfway, leaving a site
 * half-mapped — which is worse than the risk it was guarding against, because a
 * wrong mapping is visible on the review screen and reversible in a click.
 *
 * It is still audited, and the audit records both sides, so "why is potassium
 * appearing under sodium" has an answer.
 */
export const ehrLabCodeMapSchema = z.object({
  system: z.string().trim().max(512).default(""),
  code: z.string().trim().min(1).max(512),
  test: z.string().trim().min(1).max(200),
  /** Only for a feed that omits units entirely; never overrides a stated one. */
  assumedUnit: z.string().trim().max(64).nullable().default(null),
}).strict()

export const ehrLabCodeUnmapSchema = z.object({
  system: z.string().trim().max(512).default(""),
  code: z.string().trim().min(1).max(512),
}).strict()

export async function setEhrLabCodeMapping(input: z.infer<typeof ehrLabCodeMapSchema>) {
  const parsed = ehrLabCodeMapSchema.parse(input)
  return prisma.$transaction(async tx => {
    const actor = await operatorActor(tx)
    const now = new Date()
    // Checked against the library rather than trusted: it is code, not a table,
    // so nothing at the database level can stop a name that does not exist.
    if (!LAB_LIBRARY.some(test => test.name === parsed.test)) {
      throw new EhrTransportPolicyError("INVALID_CONTROL_REQUEST")
    }
    const previous = await tx.hospitalEhrLabCodeMap.findUnique({
      where: { system_code: { system: parsed.system, code: parsed.code } },
      select: { test: true },
    })
    const row = await tx.hospitalEhrLabCodeMap.upsert({
      where: { system_code: { system: parsed.system, code: parsed.code } },
      create: {
        system: parsed.system,
        code: parsed.code,
        test: parsed.test,
        assumedUnit: parsed.assumedUnit,
        mappedAt: now,
        mappedById: actor.id,
      },
      update: {
        test: parsed.test,
        assumedUnit: parsed.assumedUnit,
        mappedAt: now,
        mappedById: actor.id,
      },
    })
    await logAuditInTransaction(tx, actor.id, "HOSPITAL_EHR_LAB_CODE_MAP", row.id, {
      system: parsed.system,
      code: parsed.code,
      test: parsed.test,
      // Both sides, so a later "why is this result under that test" is
      // answerable without guessing which change did it.
      previousTest: previous?.test || null,
      assumedUnit: parsed.assumedUnit,
    })
    return { system: row.system, code: row.code, test: row.test, mappedAt: row.mappedAt.toISOString() }
  })
}

/**
 * Undo a mapping without forgetting the code.
 *
 * The row survives, holding its count and the laboratory's own name for it, so
 * the code returns to the screen as a question rather than vanishing and being
 * rediscovered the next time a result arrives.
 */
export async function clearEhrLabCodeMapping(input: z.infer<typeof ehrLabCodeUnmapSchema>) {
  const parsed = ehrLabCodeUnmapSchema.parse(input)
  return prisma.$transaction(async tx => {
    const actor = await operatorActor(tx)
    const existing = await tx.hospitalEhrLabCodeMap.findUnique({
      where: { system_code: { system: parsed.system, code: parsed.code } },
      select: { id: true, test: true },
    })
    if (!existing) throw new EhrTransportPolicyError("INVALID_CONTROL_REQUEST")
    await tx.hospitalEhrLabCodeMap.update({
      where: { id: existing.id },
      data: { test: "", assumedUnit: null, mappedAt: new Date(), mappedById: actor.id },
    })
    await logAuditInTransaction(tx, actor.id, "HOSPITAL_EHR_LAB_CODE_UNMAP", existing.id, {
      system: parsed.system,
      code: parsed.code,
      previousTest: existing.test,
    })
    return { system: parsed.system, code: parsed.code }
  })
}

export const ehrVitalCodeMapSchema = z.object({
  system: z.string().trim().max(512).default(""),
  code: z.string().trim().min(1).max(512),
  field: z.enum(FHIR_VITAL_FIELDS),
}).strict()

export const ehrVitalCodeUnmapSchema = z.object({
  system: z.string().trim().max(512).default(""),
  code: z.string().trim().min(1).max(512),
}).strict()

export async function setEhrVitalCodeMapping(input: z.infer<typeof ehrVitalCodeMapSchema>) {
  const parsed = ehrVitalCodeMapSchema.parse(input)
  return prisma.$transaction(async tx => {
    const actor = await operatorActor(tx)
    const previous = await tx.hospitalEhrVitalCodeMap.findUnique({
      where: { system_code: { system: parsed.system, code: parsed.code } },
      select: { id: true, field: true },
    })
    const row = await tx.hospitalEhrVitalCodeMap.upsert({
      where: { system_code: { system: parsed.system, code: parsed.code } },
      create: {
        system: parsed.system,
        code: parsed.code,
        field: parsed.field,
        mappedAt: new Date(),
        mappedById: actor.id,
      },
      update: {
        field: parsed.field,
        mappedAt: new Date(),
        mappedById: actor.id,
      },
    })
    await logAuditInTransaction(tx, actor.id, "HOSPITAL_EHR_VITAL_CODE_MAP", row.id, {
      system: parsed.system,
      code: parsed.code,
      field: parsed.field,
      previousField: previous?.field || null,
    })
    return { system: row.system, code: row.code, field: row.field, mappedAt: row.mappedAt?.toISOString() ?? null }
  })
}

// A product from Core's medication list (catalogId, what Status sends from
// 1.4.16) or an existing Drug row (drugId, an older Status). Exactly one.
export const ehrMedicationCodeMapSchema = z.object({
  system: z.string().trim().max(512).default(""),
  code: z.string().trim().min(1).max(512),
  drugId: z.string().trim().min(1).max(128).optional(),
  catalogId: z.string().trim().regex(/^(cl009|bda):[A-Za-z0-9_-]{1,64}$/).optional(),
}).strict().refine(input => Boolean(input.drugId) !== Boolean(input.catalogId))

export const ehrMedicationCodeUnmapSchema = z.object({
  system: z.string().trim().max(512).default(""),
  code: z.string().trim().min(1).max(512),
}).strict()

export async function setEhrMedicationCodeMapping(input: z.infer<typeof ehrMedicationCodeMapSchema>) {
  const parsed = ehrMedicationCodeMapSchema.parse(input)
  return prisma.$transaction(async tx => {
    const actor = await operatorActor(tx)
    const drug = parsed.catalogId
      ? await ensureCatalogDrug(tx, parsed.catalogId).then(id => id ? { id } : null)
      : await tx.drug.findUnique({ where: { id: parsed.drugId }, select: { id: true } })
    if (!drug) throw new EhrTransportPolicyError("INVALID_CONTROL_REQUEST")
    const previous = await tx.hospitalEhrMedicationCodeMap.findUnique({
      where: { system_code: { system: parsed.system, code: parsed.code } },
      select: { id: true, drugId: true },
    })
    const row = await tx.hospitalEhrMedicationCodeMap.upsert({
      where: { system_code: { system: parsed.system, code: parsed.code } },
      create: {
        system: parsed.system,
        code: parsed.code,
        drugId: drug.id,
        mappedAt: new Date(),
        mappedById: actor.id,
      },
      update: {
        drugId: drug.id,
        mappedAt: new Date(),
        mappedById: actor.id,
      },
    })
    await logAuditInTransaction(tx, actor.id, "HOSPITAL_EHR_MEDICATION_CODE_MAP", row.id, {
      system: parsed.system,
      code: parsed.code,
      drugId: drug.id,
      previousDrugId: previous?.drugId ?? null,
    })
    return { system: row.system, code: row.code, drugId: row.drugId, mappedAt: row.mappedAt?.toISOString() ?? null }
  })
}

export async function clearEhrMedicationCodeMapping(input: z.infer<typeof ehrMedicationCodeUnmapSchema>) {
  const parsed = ehrMedicationCodeUnmapSchema.parse(input)
  return prisma.$transaction(async tx => {
    const actor = await operatorActor(tx)
    const existing = await tx.hospitalEhrMedicationCodeMap.findUnique({
      where: { system_code: { system: parsed.system, code: parsed.code } },
      select: { id: true, drugId: true },
    })
    if (!existing) throw new EhrTransportPolicyError("INVALID_CONTROL_REQUEST")
    await tx.hospitalEhrMedicationCodeMap.update({
      where: { id: existing.id },
      data: { drugId: null, mappedAt: new Date(), mappedById: actor.id },
    })
    await logAuditInTransaction(tx, actor.id, "HOSPITAL_EHR_MEDICATION_CODE_UNMAP", existing.id, {
      system: parsed.system,
      code: parsed.code,
      previousDrugId: existing.drugId,
    })
    return { system: parsed.system, code: parsed.code }
  })
}
export async function clearEhrVitalCodeMapping(input: z.infer<typeof ehrVitalCodeUnmapSchema>) {
  const parsed = ehrVitalCodeUnmapSchema.parse(input)
  return prisma.$transaction(async tx => {
    const actor = await operatorActor(tx)
    const existing = await tx.hospitalEhrVitalCodeMap.findUnique({
      where: { system_code: { system: parsed.system, code: parsed.code } },
      select: { id: true, field: true },
    })
    if (!existing) throw new EhrTransportPolicyError("INVALID_CONTROL_REQUEST")
    await tx.hospitalEhrVitalCodeMap.update({
      where: { id: existing.id },
      data: { field: "", mappedAt: new Date(), mappedById: actor.id },
    })
    await logAuditInTransaction(tx, actor.id, "HOSPITAL_EHR_VITAL_CODE_UNMAP", existing.id, {
      system: parsed.system,
      code: parsed.code,
      previousField: existing.field,
    })
    return { system: parsed.system, code: parsed.code }
  })
}

/**
 * What the mapping screen renders.
 *
 * Three lists, and the split is the design. `unmapped` is the work — codes that
 * have actually arrived and could not be placed, busiest first, so an operator
 * spends their attention where results are actually flowing. `mapped` is what
 * they have already decided, so it can be checked and revised. `tests` is what
 * they may choose from, grouped as the clinical form groups them, because
 * sixty-six names in one flat list is a scroll and the same names under
 * Haematology and Blood gas is a place someone finds haemoglobin in a second.
 *
 * A site that has not integrated yet sees an empty first list, which is honest:
 * there is nothing to map until something has arrived.
 */
/**
 * Say which code list one of this hospital's addresses stands for.
 *
 * Not password-gated, for the lab map's reason: it says what an address means,
 * a wrong answer is visible on the review screen, and it is reversible in a
 * click. An address may be typed before anything has arrived from it, so a
 * site can set this up from its vendor's documentation. A null list takes the
 * answer back: the address returns to the questions if it ever arrived, and is
 * forgotten if it was only typed.
 */
export const ehrCodeSystemAnswerSchema = z.object({
  system: z.string().trim().min(1).max(2048),
  list: z.enum(["ICD10", "ICD10PCS", "KSMP", "NHIS_CL013", "NHIS_CL046", "NHIS_CL024", "OTHER"]).nullable(),
}).strict()

export async function answerEhrCodeSystem(input: z.infer<typeof ehrCodeSystemAnswerSchema>) {
  const parsed = ehrCodeSystemAnswerSchema.parse(input)
  return prisma.$transaction(async tx => {
    const actor = await operatorActor(tx)
    const now = new Date()
    const existing = await tx.hospitalEhrCodeSystem.findFirst({
      where: { system: { equals: parsed.system, mode: "insensitive" } },
      select: { id: true, system: true, list: true, seenCount: true },
    })
    if (!existing && parsed.list === null) throw new EhrTransportPolicyError("INVALID_CONTROL_REQUEST")
    let id: string
    if (existing && parsed.list === null && existing.seenCount === 0) {
      await tx.hospitalEhrCodeSystem.delete({ where: { id: existing.id } })
      id = existing.id
    } else if (existing) {
      await tx.hospitalEhrCodeSystem.update({
        where: { id: existing.id },
        data: { list: parsed.list, answeredAt: parsed.list === null ? null : now },
      })
      id = existing.id
    } else {
      id = (await tx.hospitalEhrCodeSystem.create({
        data: { system: parsed.system, list: parsed.list, answeredAt: now },
        select: { id: true },
      })).id
    }
    await logAuditInTransaction(tx, actor.id, "HOSPITAL_EHR_CODE_SYSTEM_ANSWER", id, {
      system: existing?.system ?? parsed.system,
      list: parsed.list,
      previousList: existing?.list ?? null,
    })
    return { system: existing?.system ?? parsed.system, list: parsed.list }
  })
}

/**
 * What the code-list screen renders: addresses waiting for an answer, busiest
 * first, and the ones already answered.
 */
export async function ehrCodeSystemView() {
  const select = {
    system: true, list: true, seenIn: true, sampleCode: true, sampleLabel: true,
    seenCount: true, lastSeenAt: true, answeredAt: true,
  } as const
  const [waiting, answered] = await Promise.all([
    prisma.hospitalEhrCodeSystem.findMany({
      where: { list: null },
      orderBy: [{ seenCount: "desc" }, { lastSeenAt: "desc" }],
      take: 200,
      select,
    }),
    prisma.hospitalEhrCodeSystem.findMany({
      where: { list: { not: null } },
      orderBy: [{ list: "asc" }, { system: "asc" }],
      select,
    }),
  ])
  const shape = (row: (typeof waiting)[number]) => ({
    ...row,
    lastSeenAt: row.lastSeenAt?.toISOString() ?? null,
    answeredAt: row.answeredAt?.toISOString() ?? null,
  })
  return { waiting: waiting.map(shape), answered: answered.map(shape) }
}

export async function ehrLabCodeMapView() {
  const [unmapped, mapped] = await Promise.all([
    prisma.hospitalEhrLabCodeMap.findMany({
      where: { test: "" },
      orderBy: [{ seenCount: "desc" }, { lastSeenAt: "desc" }],
      take: 200,
      select: { system: true, code: true, reportedLabel: true, seenCount: true, lastSeenAt: true },
    }),
    prisma.hospitalEhrLabCodeMap.findMany({
      where: { test: { not: "" } },
      orderBy: [{ test: "asc" }, { code: "asc" }],
      select: {
        system: true, code: true, test: true, reportedLabel: true,
        assumedUnit: true, seenCount: true, lastSeenAt: true, mappedAt: true,
      },
    }),
  ])
  return {
    unmapped: unmapped.map(row => ({
      ...row,
      lastSeenAt: row.lastSeenAt?.toISOString() ?? null,
    })),
    mapped: mapped.map(row => ({
      ...row,
      lastSeenAt: row.lastSeenAt?.toISOString() ?? null,
      mappedAt: row.mappedAt.toISOString(),
    })),
    tests: LAB_CATEGORIES.flatMap(category =>
      category.tests.map(test => ({ name: test.name, unit: test.unit, category: category.label }))),
  }
}
