import { QUESTIONNAIRE_PRINT_SCRIPT, renderQuestionnairePoster } from "./questionnaire-qr.js"
import { randomBytes } from "node:crypto"
import { Hono, type Context } from "hono"
import { deleteCookie, getCookie, setCookie } from "hono/cookie"
import type { AuthService } from "./auth.js"
import { AuthError } from "./auth.js"
import type { StatusConfig } from "./config.js"
import type { StatusDatabase } from "./db.js"
import { parseSafeOperationalEvent } from "./event-contract.js"
import { localize, parseStatusLocale, statusLocale, type StatusLocale } from "./locale.js"
import {
  readAgentInstallationSignal,
  readAgentSignal,
  readAutoUpdateSignal,
  readTerminologyAgentSignal,
  readTerminologyPackagesSignal,
  readUpdateSignal,
  readHostClockSignal,
  readCertificateSignal,
} from "./signals.js"
import type { MaintenanceView, MedicationSearch, ReleaseView } from "./ui.js"
import { PERIOP_LOGO_PNG } from "./brand.js"
import { DEFAULT_PALETTE, parsePalette } from "./palettes.js"
import { DEFAULT_SKIN, NAV_PATHS, STATUS_UI_SCRIPT, parseRange, parseTheme, ui, withUi } from "./ui-shell.js"
import {
  CLOCK_SCRIPT,
  PREOP_ORDER_SCRIPT,
  STATUS_NAV,
  renderAccounts,
  renderApplyConfirm,
  renderOverview,
  renderServices,
  renderConfigure,
  renderPreferences,
  renderSearch,
  maintenanceSectionOf,
  MAINTENANCE_SECTIONS,
  MAINTENANCE_ACTION_SECTION,
  renderLogin,
  renderMfaLogin,
  renderMfaRecoveryCodes,
  renderOneTimeAccountLink,
  type LinkHolder,
  renderStatusAdminCredentialSetup,
  renderStatusAdminCredentialSuccess,
  renderStatusAdminOneTimeLink,
  renderControlPlane,
  renderGoLive,
  renderEscrowPassphrase,
  renderMaintenance,
  renderSettingsConfirm,
  renderAdvancedConfirm,
  renderRelease,
  renderTerminology,
  TIME_ZONES,
} from "./ui.js"
import { collectFields, normalizeSearch, searchPages, searchSite, type SearchField } from "./site-search.js"
import { evaluateGoLive, isGoLiveSignoffItem } from "./go-live.js"
import { attentionItems } from "./attention.js"
import { readHostOsSignal } from "./host-os.js"
import { readReleaseDossier } from "./release-dossier.js"
import {
  ADVANCED_SETTINGS,
  EDITABLE_SETTINGS,
  advancedDisplayValue,
  buildAdvancedProposal,
  buildSettingsProposal,
  cidrListContains,
  networkListsState,
  buildOffhostProposal,
  checkHospitalCertificate,
  offhostDestinationFromForm,
  readMaintenanceAgentSignal,
  readOffhostSignal,
  CLOCK_ZONE_KEY,
  readSiteConfigSignal,
  readSupportBundle,
  generateEscrowPassphrase,
  readSecretsEscrowBundle,
  readSecretsEscrowOffer,
  settingProblem,
} from "./maintenance.js"
import {
  mintConfirmation,
  newRequestId,
  requestCheck,
  requestFetch,
  submitRequest,
  submitTerminologyRequest,
  submitMaintenanceRequest,
  CERTIFICATE_PROPOSAL_MAX_BYTES,
  verifyConfirmation,
} from "./update-requests.js"
import { constantTimeEqual, isRecord, safeJsonParse, sha256 } from "./util.js"
import { applyScoreSwitches } from "./preop-score-switches.js"
import { PreopSectionsFormError, isPreopSectionsPart, preopSectionsUpdateFromForm } from "./preop-sections-form.js"
import { drugColorUpdateFromForm, type DrugColorsQuery } from "./drug-colors-ui.js"
import { theatreListChangeFromForm } from "./operating-theatres-ui.js"
import { indicatorsUpdateFromForm } from "./indicators-ui.js"
import { quickLoginPolicyFromForm, quickLoginTabletChangeFromForm } from "./quick-login-ui.js"
import { intraopUpdateFromForm } from "./intraop-ui.js"
import { readingsUpdateFromForm } from "./readings-ui.js"
import { UNUSUAL_READINGS_SCRIPT } from "./readings-script.js"
import { INTRAOP_SEARCH_SCRIPT } from "./intraop-search-script.js"
import { historyQueryOf, type HistoryQuery } from "./history-ui.js"
import { cardQueryOf, type CardQuery } from "./card-preview-ui.js"
import {
  LAB_SCAN_FORM_MAX_BYTES, LAB_SCAN_IMAGE_MAX_BYTES, LAB_SCAN_IMAGE_TYPES, LAB_SCAN_SAVE_PATH, LAB_SCAN_TEST_PATH,
  parseAliasLines, type LabScanDraft,
} from "./lab-scan-ui.js"
import {
  AccountControlClient,
  AccountControlError,
  type AccountControlPort,
  type AccountCreateRequest,
  type AccountAccessProfile,
  type ClinicalAccountRole,
} from "./account-control.js"
import { accountLinkQrSvg } from "./account-qr.js"
import { SITE_SETTINGS_SCRIPT } from "./site-settings-script.js"

/** A sample, not an archive; the API refuses more. */
const EHR_CHECK_FILE_MAX_BYTES = 1024 * 1024
import {
  ControlPlaneClient,
  ControlPlaneClientError,
  CONSENT_FORM_MAX_BYTES,
  CONSENT_TEXT_MAX_LENGTH,
  isPreopDocumentLayout,
  EHR_CODE_LIST_ANSWERS,
  MEDICATION_CATALOG_ID,
  type ControlPlanePort,
  type EhrCodeListAnswer,
  type EhrFileCheck,
  type ResearchGrantInput,
} from "./control-plane.js"

// Deliberately vague about the hours, and deliberately not read from
// configuration here. The maintenance window is the agent's to enforce; if
// Status held the values it could describe a window it does not control, and a
// page that names the wrong time is worse than one that names none. When a
// request is actually queued the agent reports the exact time, and that is what
// the page shows.
function windowDescription(locale: StatusLocale): string {
  return localize(
    locale,
    "Applied in the overnight maintenance window, outside the operating list, unless applied now.",
    "Прилага се в нощния прозорец за поддръжка, извън оперативната програма, освен ако не е избрано незабавно прилагане.",
  )
}

const COOKIE_NAME = "lospor_status_session"
const LOCALE_COOKIE_NAME = "lospor_status_locale"
// Display choices (1.5.4), kept in this browser like the language.
// Held a layout choice until 1.23, when Status kept one layout. Cleared on the next save of Display settings.
const SKIN_COOKIE_NAME = "lospor_status_skin"
const THEME_COOKIE_NAME = "lospor_status_theme"
const PALETTE_COOKIE_NAME = "lospor_status_palette"
const NO_STORE = "private, no-store, max-age=0"
const STATUS_ADMIN_FRAGMENT_SCRIPT = `(() => {
  const fragment = location.hash.startsWith("#") ? location.hash.slice(1) : "";
  const token = new URLSearchParams(fragment).get("statusAdminToken");
  const input = document.querySelector('input[name="token"]');
  if (token && input instanceof HTMLInputElement) input.value = token;
  for (const link of document.querySelectorAll("a.fragment-language")) {
    if (link instanceof HTMLAnchorElement && location.hash) link.href += location.hash;
  }
  if (location.hash) history.replaceState(null, "", location.pathname + location.search);
})();`
// Derived from the navigation registry rather than maintained beside it: a
// sixth destination added there would otherwise silently lose its language
// switch. /status/login is not navigation, so it is listed on its own.
const LOCALE_RETURN_PATHS = new Set<string>([
  ...STATUS_NAV.map(entry => entry.path),
  ...NAV_PATHS,
  "/status/login",
])

type AppDependencies = {
  db: StatusDatabase
  auth: AuthService
  config: StatusConfig
  accountControl?: AccountControlPort
  controlPlane?: ControlPlanePort
  now?: () => number
}

function accountControlMessage(code: string, locale: StatusLocale): string {
  const messages: Record<string, [string, string]> = {
    ACCOUNT_CONTROL_NOT_CONFIGURED: [
      "Account controls have not been configured on this appliance.",
      "Управлението на профили не е настроено на тази система.",
    ],
    ACCOUNT_CONTROL_UNAVAILABLE: [
      "The clinical API cannot currently perform account controls.",
      "Клиничното приложение в момента не може да управлява профили.",
    ],
    ACCOUNT_CONTROL_INVALID_RESPONSE: [
      "The account service returned an invalid response. Nothing was changed.",
      "Услугата за профили върна невалиден отговор. Нищо не е променено.",
    ],
    INVALID_REQUEST: ["The account details are not valid.", "Данните за профила не са валидни."],
    USERNAME_ALREADY_REGISTERED: ["That username is already in use.", "Това потребителско име вече се използва."],
    EMAIL_ALREADY_REGISTERED: ["That email already has an account.", "За този имейл вече има профил."],
    INSTITUTION_NOT_FOUND: ["The selected institution no longer exists.", "Избраното лечебно заведение вече не съществува."],
    INSTITUTION_CANNOT_HAVE_HOD: [
      "The selected entry is not a department and cannot have a head of department.",
      "Избраният запис не е отделение и не може да има началник на отделение.",
    ],
    ACCOUNT_NOT_FOUND: ["The account no longer exists.", "Профилът вече не съществува."],
    ACCOUNT_ALREADY_ACTIVE: [
      "The account is already active; a recovery link applies instead.",
      "Профилът вече е активен; вместо това се издава връзка за възстановяване.",
    ],
    ACCOUNT_NOT_ACTIVE: [
      "The account is not active yet; an activation link applies instead.",
      "Профилът още не е активен; вместо това се издава връзка за активиране.",
    ],
    ACCOUNT_PROFILE_FIXED: [
      "A nurse account stays a nurse or senior nurse account, and a doctor's cannot become a nurse's. A separate account is needed.",
      "Профилът на сестра остава профил на сестра или старша сестра, а профилът на лекар не може да стане профил на сестра. Нужен е отделен профил.",
    ],
    ACCOUNT_AUTHORITY_PROTECTED: [
      "This account's authority cannot be managed from Status.",
      "Правомощията на този профил не могат да се управляват от Status.",
    ],
    APPLIANCE_OPERATOR_MANAGED: [
      "The appliance operator password must be changed through the server credential workflow.",
      "Паролата на системния администратор се сменя само от конзолата на сървъра.",
    ],
    LAST_CLINICAL_ADMIN: [
      "The last active clinical administrator cannot be demoted.",
      "Последният активен клиничен администратор не може да получи по-ниска роля.",
    ],
    UNAUTHORIZED: ["The private account service refused this request.", "Вътрешната услуга за профили отказа заявката."],
    ACCOUNT_CONTROL_FAILED: ["The account operation failed. Nothing was changed.", "Операцията с профила не успя. Нищо не е променено."],
  }
  const message = messages[code] ?? messages.ACCOUNT_CONTROL_FAILED!
  return localize(locale, message[0], message[1])
}

function statusAdminMessage(code: string, locale: StatusLocale): string {
  const messages: Record<string, [string, string]> = {
    INVALID_INPUT: [
      "The administrator details, reason or password are not valid.",
      "Данните за администратора, причината или паролата не са валидни.",
    ],
    INVALID_CREDENTIALS: [
      "The current Status password was not accepted. Nothing was changed.",
      "Текущата парола за Status не беше приета. Нищо не е променено.",
    ],
    RATE_LIMITED: [
      "Too many confirmation attempts. Next attempt possible in 15 minutes.",
      "Твърде много опити за потвърждение. Следващ опит — след 15 минути.",
    ],
    ADMIN_ALREADY_EXISTS: [
      "That email already belongs to a Status administrator.",
      "Този имейл вече принадлежи на администратор на Status.",
    ],
    ADMIN_NOT_FOUND: [
      "That Status administrator no longer exists.",
      "Този администратор на Status вече не съществува.",
    ],
    ADMIN_STATE_INVALID: [
      "That action is not available for the administrator's current state.",
      "Това действие не е достъпно при текущото състояние на администратора.",
    ],
    PROTECTED_ADMIN: [
      "The protected initial chief IT administrator cannot be suspended or reactivated here.",
      "Защитеният първоначален главен ИТ администратор не може да бъде блокиран или отблокиран оттук.",
    ],
    LAST_ADMIN: [
      "The last enabled Status administrator cannot be suspended.",
      "Последният активен администратор на Status не може да бъде блокиран.",
    ],
    TOKEN_INVALID: [
      "This one-time link is invalid, expired, replaced, or already used.",
      "Тази еднократна връзка е невалидна, изтекла, заменена или вече използвана.",
    ],
  }
  const message = messages[code] ?? messages.ADMIN_STATE_INVALID!
  return localize(locale, message[0], message[1])
}

function controlPlaneMessage(code: string, locale: StatusLocale): string {
  const messages: Record<string, [string, string]> = {
    CONTROL_NOT_CONFIGURED: [
      "Hospital controls have not been configured on this appliance.",
      "Управлението на болничната система не е настроено на този сървър.",
    ],
    CONTROL_UNAVAILABLE: [
      "The private hospital control service is currently unavailable.",
      "Вътрешната услуга за управление в момента не е достъпна.",
    ],
    CONTROL_INVALID_RESPONSE: [
      "The hospital control service returned an invalid response. Nothing was changed.",
      "Услугата за управление върна невалиден отговор. Нищо не е променено.",
    ],
    INVALID_CONTROL_REQUEST: [
      "Some values are not valid. Nothing was changed.",
      "Някои стойности не са валидни. Нищо не е променено.",
    ],
    RESEARCH_ACCOUNT_NOT_FOUND: ["The research account no longer exists.", "Изследователският профил вече не съществува."],
    RESEARCH_PRINCIPAL_NOT_ELIGIBLE: ["Only an active clinician, head of department, administrator or research-only account can be chosen.", "Може да се избере само активен лекар, началник на отделение, администратор или профил само за изследвания."],
    RESEARCH_ACCOUNT_NOT_ACTIVE: ["The research account is not active yet.", "Изследователският профил още не е активен."],
    RESEARCH_GRANT_NOT_FOUND: ["The research grant no longer exists.", "Разрешението за изследвания вече не съществува."],
    GRANT_TO_SUPERSEDE_NOT_FOUND: ["The grant selected for replacement is no longer active.", "Разрешението, избрано за замяна, вече не е действащо."],
    GRANT_ALREADY_TERMINAL: ["That grant is already revoked, replaced, or expired.", "Разрешението вече е оттеглено, заменено или изтекло."],
    OMOP_REQUEST_NOT_FOUND: ["The OMOP request no longer exists.", "Заявката за OMOP вече не съществува."],
    OMOP_REQUEST_ALREADY_APPROVED: ["That exact OMOP dataset is already approved.", "Този OMOP набор вече е одобрен."],
    OMOP_REQUEST_NOT_APPROVABLE: ["The OMOP request no longer matches a frozen pending dataset.", "Заявката за OMOP вече не съответства на замразен набор, който чака одобрение."],
    OMOP_GRANT_NOT_ACTIVE: ["The grant bound to this OMOP dataset is no longer active.", "Разрешението, свързано с този OMOP набор, вече не е действащо."],
    CENTRAL_ENDPOINT_INVALID: ["The Central address must be a valid HTTPS address.", "Адресът на Central трябва да е валиден HTTPS адрес."],
    CENTRAL_CERTIFICATES_NOT_READY: ["The Central client and CA certificates are not installed yet.", "Клиентският сертификат и CA сертификатът за Central още не са инсталирани."],
    CENTRAL_TRANSPORT_NOT_LOCKED: ["Clinical export needs the Central connection set up and locked first.", "Изпращането на клинични данни изисква първо настроена и заключена връзка с Central."],
    CENTRAL_CLINICAL_EXPORT_NOT_ENABLED: ["A batch can be sent again only while clinical export to Central is on and approved.", "Пакет може да се изпрати отново само при включено и разрешено изпращане на клинични данни към Central."],
    CENTRAL_BATCH_NOT_FOUND: ["The Central batch no longer exists.", "Пакетът за Central вече не съществува."],
    CENTRAL_BATCH_NOT_RETRYABLE: ["Only a rejected or retryable Central batch can be queued again.", "В опашката може да се върне само отхвърлен пакет или пакет за повторен опит."],
    EXTERNAL_AI_SEAL_KEY_UNAVAILABLE: ["The server key that protects the Mistral key is unavailable. Nothing was changed.", "Ключът на сървъра, който защитава API ключа за Mistral, не е достъпен. Нищо не е променено."],
    EXTERNAL_AI_PROVIDER_NOT_CONFIGURED: ["External AI needs a valid Mistral key first.", "Външният ИИ изисква първо валиден API ключ за Mistral."],
    EXTERNAL_AI_SEAL_KEY_INVALID: ["The server key that protects the Mistral key is not valid. Nothing was changed.", "Ключът на сървъра, който защитава API ключа за Mistral, не е валиден. Нищо не е променено."],
    EXTERNAL_AI_CREDENTIAL_REQUIRED: ["The new Mistral key is missing. Nothing was changed.", "Липсва новият API ключ за Mistral. Нищо не е променено."],
    EXTERNAL_AI_CREDENTIAL_UNREADABLE: ["The stored Mistral key cannot be opened with this server's key. It must be replaced or removed before external AI is turned on.", "Запазеният API ключ за Mistral не може да се отвори с ключа на този сървър. Трябва да се замени или премахне, преди да се включи външният ИИ."],
    CLINICAL_SET_NOT_FOUND: ["That guidance set is not installed here. Nothing was changed.", "Този набор клинични насоки не е инсталиран тук. Нищо не е променено."],
    CLINICAL_SET_NOT_READY: ["The stored rules of that set differ from the ones delivered with the system. Nothing was changed.", "Записаните правила на този набор се различават от доставените със системата. Нищо не е променено."],
    CLINICAL_SET_ALREADY_SELECTED: ["These guidance sets are already in use. Nothing was changed.", "Тези набори вече са в употреба. Нищо не е променено."],
    APPLIANCE_OPERATOR_UNAVAILABLE: ["The designated appliance administrator is unavailable.", "Определеният системен администратор не е достъпен."],
    EHR_TRANSPORT_SEAL_KEY_UNAVAILABLE: ["The server key that protects the EHR access details is unavailable. Nothing was changed.", "Ключът на сървъра, който защитава данните за достъп до БИС, не е достъпен. Нищо не е променено."],
    EHR_TRANSPORT_SEAL_KEY_INVALID: ["The server key that protects the EHR access details is not valid. Nothing was changed.", "Ключът на сървъра, който защитава данните за достъп до БИС, не е валиден. Нищо не е променено."],
    EHR_TRANSPORT_CREDENTIAL_REQUIRED: ["The new EHR access details are missing. Nothing was changed.", "Липсват новите данни за достъп до БИС. Нищо не е променено."],
    EHR_TRANSPORT_CREDENTIAL_UNREADABLE: ["The stored EHR access details cannot be opened with this server's key. They must be replaced or removed, or the connection chosen again.", "Запазените данни за достъп до БИС не могат да се отворят с ключа на този сървър. Трябва да се заменят или премахнат, или каналът да се избере отново."],
    EHR_FOLDER_REQUESTS_NOT_ACTIVE: ["Requests to the hospital system need the watched folder as the connection. Nothing was changed.", "Заявките към болничната система изискват наблюдавана папка като канал. Нищо не е променено."],
    EHR_TRANSPORT_NOT_CREDENTIALED: ["Access details apply only to a FHIR connection; a watched folder needs none.", "Данни за достъп се задават само при канал FHIR; наблюдаваната папка не изисква такива."],
    PREOP_PROFILE_CATALOG_INCOMPLETE: ["The preoperative profile must include every bundled question its population is asked. Nothing was changed.", "Профилът за предоперативна оценка трябва да съдържа всички вградени въпроси, които се задават на тази група. Нищо не е променено."],
    PREOP_QUESTION_OTHER_POPULATION: ["A question that population is never asked cannot be in its profile. Nothing was changed.", "Въпрос, който не се задава на тази група, не може да е в нейния профил. Нищо не е променено."],
    DUPLICATE_PREOP_QUESTION_ORDER: ["Each preoperative question needs a unique order number. Nothing was changed.", "Всеки въпрос за предоперативна оценка трябва да има уникален номер за подреждане. Нищо не е променено."],
    CONSENT_TEXT_INVALID: ["The consent text was not saved: it is empty, too long, or names a field LOSPOR does not fill in or a technique tag it does not know. Nothing was changed.", "Текстът на съгласието не е запазен: празен е, твърде дълъг е или съдържа поле, което LOSPOR не попълва, или непознат етикет на техника. Нищо не е променено."],
    MEDICATION_INSTRUCTIONS_NEED_CURRENT_MEDICATIONS: ["Medication instructions name drugs from the current medications, so they cannot be on while Current medications is off. Nothing was changed.", "Указанията за медикаментите посочват медикаменти от приеманите, затова не могат да са включени, докато „Приемани медикаменти“ е изключен. Нищо не е променено."],
    ORDER_OPTION_LABELS_REQUIRED: ["An added row needs its text in English and Bulgarian, up to 200 characters each. Nothing was changed.", "Добавен ред трябва да има текст на английски и на български, до 200 знака всеки. Нищо не е променено."],
    BUNDLED_ORDER_OPTION_CANNOT_BE_REMOVED: ["A bundled row can be switched off but not removed. Nothing was changed.", "Вграден ред може да се изключи, но не и да се премахне. Нищо не е променено."],
    INVALID_FASTING_HOURS: ["A fasting time must be empty (the guideline) or 0 to 24 hours, in whole or half hours. Nothing was changed.", "Времето за гладуване трябва да е празно (по препоръките) или от 0 до 24 часа, в цели или половин часове. Нищо не е променено."],
    UNKNOWN_PREOP_SECTION: ["That section does not exist for this population. Nothing was changed.", "Този раздел не съществува за тази група. Нищо не е променено."],
    INTRAOP_AUTOMATION_INVALID: ["A setting is out of range: the cases a band needs, a share of readings, or no dantrolene vial size ticked. Nothing was changed.", "Настройка е извън допустимото: случаите, нужни на група, дял от показанията или не е отбелязан размер флакон дантролен. Нищо не е променено."],
    INDICATOR_THRESHOLD_INVALID: ["A threshold is missing or out of range: SpO₂ 50–100 %, temperature 30–38 °C, pain 0–9, PAED 1–20, MAP 10–150 mmHg, systolic 20–200 mmHg. Nothing was changed.", "Праг липсва или е извън допустимото: SpO₂ 50–100 %, температура 30–38 °C, болка 0–9, PAED 1–20, САН 10–150 mmHg, систолно 20–200 mmHg. Нищо не е променено."],
    THEATRE_NAME_INVALID: ["A theatre needs a name of up to 60 characters. Nothing was changed.", "Залата трябва да има име до 60 знака. Нищо не е променено."],
    THEATRE_NAME_TAKEN: ["An active theatre already has that name. Nothing was changed.", "Действаща зала вече има това име. Нищо не е променено."],
    THEATRE_NOT_FOUND: ["That theatre is not in the list any more. Nothing was changed.", "Тази зала вече не е в списъка. Нищо не е променено."],
    DRUG_COLOR_INVALID: ["That is not a colour LOSPOR can use. Nothing was changed.", "Това не е цвят, който LOSPOR може да използва. Нищо не е променено."],
    DRUG_COLOR_TARGET_NOT_FOUND: ["That drug or group is not in the drug list any more. Nothing was changed.", "Този медикамент или група вече не е в списъка. Нищо не е променено."],
    UNKNOWN_SPECIALTY: ["That specialty is not in the NHIS list. Nothing was changed.", "Тази специалност не е в списъка на НЗИС. Нищо не е променено."],
    DISABLED_QUESTION_CANNOT_BE_REQUIRED: ["A disabled preoperative question cannot be required. Nothing was changed.", "Изключен въпрос за предоперативна оценка не може да бъде задължителен. Нищо не е променено."],
    HOSPITAL_CONTROL_FAILED: ["The hospital control operation failed. Nothing was changed.", "Операцията не успя. Нищо не е променено."],
    CONTROL_FAILED: ["The hospital control operation failed. Nothing was changed.", "Операцията не успя. Нищо не е променено."],
  }
  const message = messages[code] ?? messages.HOSPITAL_CONTROL_FAILED!
  return localize(locale, message[0], message[1])
}

function securityHeaders(response: Response): void {
  response.headers.set("cache-control", NO_STORE)
  response.headers.set("content-security-policy", "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; script-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'")
  response.headers.set("referrer-policy", "no-referrer")
  response.headers.set("x-content-type-options", "nosniff")
  response.headers.set("x-frame-options", "DENY")
  response.headers.set("permissions-policy", "camera=(), microphone=(), geolocation=(), payment=(), usb=()")
}

function sameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin")
  if (!origin) return false
  // Chromium deliberately serializes the origin as `null` after an operator
  // proceeds through the self-signed certificate on the loopback-only outage
  // listener. Keep that documented recovery route usable without weakening
  // the normal proxied origin check: this exception is HTTPS, direct (never
  // forwarded), browser-declared same-origin navigation, and loopback only.
  if (origin === "null") {
    if (request.headers.has("x-forwarded-host") || request.headers.has("x-forwarded-proto")) return false
    if (request.headers.get("sec-fetch-site") !== "same-origin") return false
    if (request.headers.get("sec-fetch-mode") !== "navigate") return false
    try {
      const requestUrl = new URL(request.url)
      const host = request.headers.get("host")
      if (requestUrl.protocol !== "https:" || !host) return false
      const hostUrl = new URL(`https://${host}/`)
      return ["localhost", "127.0.0.1", "[::1]"].includes(hostUrl.hostname)
        && ["localhost", "127.0.0.1", "[::1]"].includes(requestUrl.hostname)
    } catch {
      return false
    }
  }
  try {
    const originUrl = new URL(origin)
    const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim()
    const host = forwardedHost || request.headers.get("host")
    const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim()
    const protocol = forwardedProto || new URL(request.url).protocol.replace(":", "")
    return Boolean(host) && originUrl.host === host && originUrl.protocol === `${protocol}:`
  } catch {
    return false
  }
}

function secureRequest(context: Context): boolean {
  return new URL(context.req.url).protocol === "https:"
    || context.req.header("x-forwarded-proto")?.split(",")[0]?.trim() === "https"
}

function clientAddress(request: Request): string {
  const candidate = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
    || request.headers.get("x-real-ip")?.trim()
    || request.headers.get("x-lospor-status-peer")?.trim()
    || "local"
  return /^[0-9a-f:.]{2,64}$/i.test(candidate) ? candidate : "invalid"
}

function eventProducer(authorization: string | undefined, tokens: ReadonlyMap<string, string>): string | null {
  const supplied = authorization?.startsWith("Bearer ") ? authorization.slice(7) : ""
  let match: string | null = null
  for (const [producer, expected] of tokens) {
    if (constantTimeEqual(supplied, expected)) {
      match = producer.endsWith("-previous") ? producer.slice(0, -9) : producer
    }
  }
  return match
}

/**
 * The page a request belongs to. A maintenance form posts to its own address
 * and names the page its button is on (?from=clock), so a refusal or a notice
 * is shown there and the menu marks that page (1.23.0).
 */
function pagePath(url: URL): string {
  // Status administrators are managed on the accounts page.
  if (url.pathname.startsWith("/status/status-admins")) return "/status/accounts"
  const from = url.searchParams.get("from") ?? ""
  if (!url.pathname.startsWith("/status/maintenance/")) return url.pathname
  if (from === "release") return "/status/release"
  return (MAINTENANCE_SECTIONS as readonly string[]).includes(from) ? `/status/maintenance/${from}` : url.pathname
}

export function createStatusApp({
  db,
  auth,
  config,
  accountControl: providedAccountControl,
  controlPlane: providedControlPlane,
  now = Date.now,
}: AppDependencies): Hono {
  const app = new Hono()
  const accounts = new AccountControlClient(
    config.accountControlUrl ?? null,
    config.accountControlToken ?? null,
    config.probeTimeoutMs ?? 3_000,
  )
  const accountControl = providedAccountControl ?? accounts
  const derivedControlPlaneUrl = config.accountControlUrl?.replace(/\/accounts\/?$/, "/control-plane") ?? null
  const controls = new ControlPlaneClient(
    config.controlPlaneUrl ?? derivedControlPlaneUrl,
    config.accountControlToken ?? null,
    config.probeTimeoutMs ?? 3_000,
  )
  const controlPlane = providedControlPlane ?? controls
  const currentLocale = (context: Context): StatusLocale =>
    statusLocale(getCookie(context, LOCALE_COOKIE_NAME), statusLocale(config.defaultLocale))

  /**
   * Why a maintenance request could not be written, kept rather than discarded.
   *
   * These calls all ended `.catch(() => "failed")`, so an operational failure --
   * a directory the container cannot write, a read-only mount -- reached the
   * operator as an unexplained "could not be recorded" and reached nobody else
   * at all. Status writes no logs by design, so the reason goes where the rest
   * of its diagnostics go: the event list, and from there the support bundle.
   *
   * The operator still sees the same sentence. Only the diagnosis improves.
   */
  const maintenanceRequestFailed = (requestId: string, error: unknown): "failed" => {
    const errno = (error as { code?: unknown } | null)?.code
    const path = (error as { path?: unknown } | null)?.path
    const reason = error instanceof Error ? error.message : String(error)
    db.insertEvent({
      id: requestId,
      producer: "status-maintenance",
      occurredAt: now(),
      code: "STATUS_MAINTENANCE_REQUEST_WRITE_FAILED",
      severity: "warning",
      message: `A maintenance request could not be written: ${reason || "unknown error"}`,
      facts: {
        ...(errno === undefined ? {} : { errno: String(errno) }),
        ...(path === undefined ? {} : { path: String(path) }),
      },
    })
    return "failed"
  }

  app.use("*", async (context, next) => {
    await next()
    securityHeaders(context.res)
  })

  // Light or dark and colours follow the signed-in administrator's profile
  // (1.23); before sign-in, or for one who never saved them, the browser's.
  app.use("/status/*", (context, next) => {
    const profile = auth.displayFor(getCookie(context, COOKIE_NAME))
    return withUi({
      skin: DEFAULT_SKIN,
      theme: parseTheme(profile?.theme) ?? parseTheme(getCookie(context, THEME_COOKIE_NAME)) ?? "system",
      palette: parsePalette(profile?.palette) ?? parsePalette(getCookie(context, PALETTE_COOKIE_NAME)) ?? DEFAULT_PALETTE,
      path: pagePath(new URL(context.req.url)),
      name: profile?.name,
    }, next)
  })

  app.get("/internal/health/live", context => {
    try {
      db.sqlite.prepare("SELECT 1").get()
      return context.json({ schemaVersion: 1, status: "ok" })
    } catch {
      return context.json({ schemaVersion: 1, status: "unavailable" }, 503)
    }
  })

  app.post("/internal/events", async context => {
    const producer = eventProducer(context.req.header("authorization"), config.eventTokens)
    if (!producer) return context.json({ error: "Unauthorized", code: "UNAUTHORIZED" }, 401)
    const length = Number(context.req.header("content-length") ?? "0")
    if (!Number.isFinite(length) || length > 4096) {
      return context.json({ error: "Invalid event", code: "INVALID_EVENT" }, 400)
    }
    let value: unknown
    try {
      const text = await context.req.text()
      if (Buffer.byteLength(text) > 4096) throw new Error("oversize")
      value = safeJsonParse(text)
    } catch {
      return context.json({ error: "Invalid event", code: "INVALID_EVENT" }, 400)
    }
    const event = parseSafeOperationalEvent(value, now())
    if (!event) return context.json({ error: "Invalid event", code: "INVALID_EVENT" }, 400)
    const inserted = db.insertEvent({ ...event, producer })
    if (inserted === null) {
      return context.json({ error: "Event storage unavailable", code: "EVENT_STORAGE_UNAVAILABLE" }, 503)
    }
    return context.json({ accepted: true, duplicate: !inserted }, 202)
  })

  app.get("/status", context => context.redirect("/status/", 308))
  app.post("/status/language", async context => {
    const locale = currentLocale(context)
    if (!sameOrigin(context.req.raw)) {
      return context.text(localize(locale, "Forbidden", "Забранено"), 403)
    }
    const contentLength = Number(context.req.header("content-length") ?? "0")
    if (!Number.isFinite(contentLength) || contentLength > 1024) {
      return context.text(localize(locale, "Invalid request", "Невалидна заявка"), 400)
    }
    const body = await context.req.parseBody().catch(() => ({}))
    const selected = isRecord(body) ? parseStatusLocale(body.locale) : null
    const returnTo = isRecord(body) && typeof body.returnTo === "string"
      && LOCALE_RETURN_PATHS.has(body.returnTo) ? body.returnTo : "/status/"
    if (!selected) {
      return context.text(localize(locale, "Invalid language", "Невалиден език"), 400)
    }
    setCookie(context, LOCALE_COOKIE_NAME, selected, {
      path: "/status",
      httpOnly: true,
      secure: secureRequest(context),
      sameSite: "Strict",
      maxAge: 365 * 24 * 60 * 60,
    })
    return context.redirect(returnTo, 303)
  })
  app.get("/status/brand/periop-laboratories.png", context => context.body(
    new Uint8Array(PERIOP_LOGO_PNG),
    200,
    { "content-type": "image/png", "cache-control": "public, max-age=86400" },
  ))
  app.get("/status/site-settings.js", context => context.body(
    SITE_SETTINGS_SCRIPT,
    200,
    { "content-type": "text/javascript; charset=utf-8" },
  ))
  app.get("/status/ui.js", context => context.body(
    STATUS_UI_SCRIPT,
    200,
    { "content-type": "text/javascript; charset=utf-8" },
  ))
  app.get("/status/admin-link.js", context => context.body(
    STATUS_ADMIN_FRAGMENT_SCRIPT,
    200,
    { "content-type": "text/javascript; charset=utf-8" },
  ))
  app.get("/status/intraop-search.js", context => context.body(
    INTRAOP_SEARCH_SCRIPT,
    200,
    { "content-type": "text/javascript; charset=utf-8" },
  ))
  app.get("/status/unusual-readings.js", context => context.body(
    UNUSUAL_READINGS_SCRIPT,
    200,
    { "content-type": "text/javascript; charset=utf-8" },
  ))
  app.get("/status/clock.js", context => context.body(
    CLOCK_SCRIPT,
    200,
    { "content-type": "text/javascript; charset=utf-8" },
  ))
  app.get("/status/questionnaire-print.js", context => context.body(
    QUESTIONNAIRE_PRINT_SCRIPT,
    200,
    { "content-type": "text/javascript; charset=utf-8" },
  ))
  app.get("/status/preop-order.js", context => context.body(
    PREOP_ORDER_SCRIPT,
    200,
    { "content-type": "text/javascript; charset=utf-8" },
  ))

  const statusAdminSetupLocale = (context: Context): StatusLocale => {
    const selected = parseStatusLocale(context.req.query("locale"))
    if (!selected) return currentLocale(context)
    setCookie(context, LOCALE_COOKIE_NAME, selected, {
      path: "/status",
      httpOnly: true,
      secure: secureRequest(context),
      sameSite: "Strict",
      maxAge: 365 * 24 * 60 * 60,
    })
    return selected
  }

  app.get("/status/admin-activate", context => context.html(
    renderStatusAdminCredentialSetup("ACTIVATION", null, statusAdminSetupLocale(context)),
  ))
  app.get("/status/admin-recover", context => context.html(
    renderStatusAdminCredentialSetup("RECOVERY", null, statusAdminSetupLocale(context)),
  ))

  const redeemStatusAdmin = async (
    context: Context,
    purpose: "ACTIVATION" | "RECOVERY",
  ) => {
    let locale = currentLocale(context)
    if (!sameOrigin(context.req.raw)) return context.text(localize(locale, "Forbidden", "Забранено"), 403)
    const contentLength = Number(context.req.header("content-length") ?? "0")
    if (!Number.isFinite(contentLength) || contentLength > 4096) {
      return context.html(renderStatusAdminCredentialSetup(
        purpose,
        statusAdminMessage("INVALID_INPUT", locale),
        locale,
      ), 400)
    }
    const parsed = await context.req.parseBody().catch(() => ({}))
    const body = isRecord(parsed) ? parsed : {}
    const selectedLocale = parseStatusLocale(body.locale)
    if (selectedLocale) locale = selectedLocale
    const token = typeof body.token === "string" ? body.token : ""
    const password = typeof body.password === "string" ? body.password : ""
    const confirmPassword = typeof body.confirmPassword === "string" ? body.confirmPassword : ""
    if (password !== confirmPassword) {
      return context.html(renderStatusAdminCredentialSetup(
        purpose,
        localize(locale, "The two passwords do not match.", "Двете пароли не съвпадат."),
        locale,
      ), 400)
    }
    try {
      const result = await auth.redeemStatusAdminLink({ token, purpose, password })
      if (selectedLocale) {
        setCookie(context, LOCALE_COOKIE_NAME, selectedLocale, {
          path: "/status",
          httpOnly: true,
          secure: secureRequest(context),
          sameSite: "Strict",
          maxAge: 365 * 24 * 60 * 60,
        })
      }
      return context.html(renderStatusAdminCredentialSuccess(purpose, result.email, locale))
    } catch (error) {
      const code = error instanceof AuthError ? error.code : "ADMIN_STATE_INVALID"
      return context.html(renderStatusAdminCredentialSetup(
        purpose,
        statusAdminMessage(code, locale),
        locale,
      ), code === "TOKEN_INVALID" ? 410 : 400)
    }
  }

  app.post("/status/admin-activate", context => redeemStatusAdmin(context, "ACTIVATION"))
  app.post("/status/admin-recover", context => redeemStatusAdmin(context, "RECOVERY"))

  app.get("/status/login", context => {
    const locale = currentLocale(context)
    if (auth.validateSession(getCookie(context, COOKIE_NAME))) {
      return context.redirect("/status/", 303)
    }
    return context.html(renderLogin(null, Boolean(db.getAuth()), locale))
  })
  app.get("/status/", async context => {
    const locale = currentLocale(context)
    const session = getCookie(context, COOKIE_NAME)
    const kind = auth.validateSessionKind(session)
    if (!kind) {
      return context.html(renderLogin(null, Boolean(db.getAuth()), locale))
    }
    const dashboard = db.getDashboard(now())
    const [maintenance, offhost, hostOs, siteConfig, terminology] = await Promise.all([
      readMaintenanceAgentSignal(config.updateStateDir, now()),
      readOffhostSignal(config.updateStateDir, now()),
      readHostOsSignal(config.updateStateDir, now()),
      readSiteConfigSignal(config.updateStateDir),
      readTerminologyAgentSignal(config.updateStateDir, now()),
    ])
    const goLive = evaluateGoLive({ components: dashboard.components, terminology, networkLists: networkListsState(siteConfig), signoffs: db.listGoLiveSignoffs(), now: now() })
    const attention = attentionItems({ components: dashboard.components, maintenance, offhost, hostOs, siteConfig, goLive, escrowDownloadedAt: db.latestOperationalEventAt("STATUS_SECRETS_ESCROW_DOWNLOADED"), snapshot: dashboard.snapshot, now: now() })
    return context.html(renderOverview(dashboard, attention, goLive, locale, kind, now()))
  })

  app.get("/status/services", async context => {
    const locale = currentLocale(context)
    const kind = auth.validateSessionKind(getCookie(context, COOKIE_NAME))
    if (!kind) return context.html(renderLogin(null, Boolean(db.getAuth()), locale))
    const dashboard = db.getDashboard(now())
    const range = parseRange(context.req.query("range"))
    const components = dashboard.components.map(component => component.component)
    const statuses = range === "24h"
      ? db.availabilityWindow(components, now(), 24 * 3_600_000, 15 * 60_000)
      : range === "7d" ? db.availabilityWindow(components, now(), 7 * 24 * 3_600_000, 3_600_000) : {}
    // The strip's start is written in the hospital's time zone, as the clock page shows it.
    const zone = (await readSiteConfigSignal(config.updateStateDir))?.settings[CLOCK_ZONE_KEY]?.value || "Europe/Sofia"
    return context.html(renderServices(dashboard, { range, statuses }, locale, kind, { now: now(), zone }))
  })

  app.get("/status/configure", context => {
    const locale = currentLocale(context)
    const kind = auth.validateSessionKind(getCookie(context, COOKIE_NAME))
    if (!kind) return context.html(renderLogin(null, Boolean(db.getAuth()), locale))
    return context.html(renderConfigure(locale, kind))
  })

  // Search reads the pages as the signed-in operator sees them, so its fields
  // are this hospital's own labels. The pages are read again at most once a
  // minute per kind of session and language, and after any change is saved.
  const searchFields = new Map<string, { at: number; fields: Promise<SearchField[]> }>()
  app.use("/status/*", async (context, next) => {
    if (context.req.method !== "GET" && context.req.method !== "HEAD") searchFields.clear()
    await next()
  })
  app.get("/status/search", async context => {
    const locale = currentLocale(context)
    const kind = auth.validateSessionKind(getCookie(context, COOKIE_NAME))
    if (!kind) return context.html(renderLogin(null, Boolean(db.getAuth()), locale))
    const query = (context.req.query("q") ?? "").slice(0, 100)
    const pages = searchPages(kind)
    if (!normalizeSearch(query)) return context.html(renderSearch(locale, kind, query, []))
    const key = `${kind}:${locale}`
    const cached = searchFields.get(key)
    let fields = cached && now() - cached.at < 60_000 ? cached.fields : undefined
    if (!fields) {
      const headers = new Headers()
      for (const name of ["cookie", "host", "x-forwarded-for", "x-forwarded-proto"]) {
        const value = context.req.header(name)
        if (value) headers.set(name, value)
      }
      fields = collectFields(pages, async path => {
        const response = await app.request(path, { headers })
        return response.status === 200 && (response.headers.get("content-type") ?? "").includes("text/html") ? await response.text() : null
      })
      searchFields.set(key, { at: now(), fields })
    }
    return context.html(renderSearch(locale, kind, query, searchSite(query, pages, await fields, locale)))
  })

  app.get("/status/preferences", context => {
    const locale = currentLocale(context)
    const kind = auth.validateSessionKind(getCookie(context, COOKIE_NAME))
    if (!kind) return context.html(renderLogin(null, Boolean(db.getAuth()), locale))
    const name = auth.nameFor(getCookie(context, COOKIE_NAME))
    const notice = context.req.query("name") === "saved" ? "saved" as const : context.req.query("name") === "invalid" ? "invalid" as const : undefined
    return context.html(renderPreferences(locale, kind, context.req.query("saved") === "1", name === null ? null : { value: name, notice }))
  })

  // 1.23: the signed-in administrator's own name.
  app.post("/status/preferences/name", async context => {
    const locale = currentLocale(context)
    if (!sameOrigin(context.req.raw)) return context.text(localize(locale, "Forbidden", "Забранено"), 403)
    const contentLength = Number(context.req.header("content-length") ?? "0")
    if (!Number.isFinite(contentLength) || contentLength > 2048) {
      return context.text(localize(locale, "Invalid request", "Невалидна заявка"), 400)
    }
    const body = await context.req.parseBody().catch(() => ({}))
    const record = isRecord(body) ? body : {}
    const result = auth.renameSelf(getCookie(context, COOKIE_NAME), typeof record.displayName === "string" ? record.displayName : "")
    if (result === "signed-out") return context.html(renderLogin(null, Boolean(db.getAuth()), locale))
    return context.redirect(`/status/preferences?name=${result === "invalid" ? "invalid" : "saved"}`, 303)
  })

  app.post("/status/preferences", async context => {
    const locale = currentLocale(context)
    if (!sameOrigin(context.req.raw)) return context.text(localize(locale, "Forbidden", "Забранено"), 403)
    if (!auth.validateSessionKind(getCookie(context, COOKIE_NAME))) return context.html(renderLogin(null, Boolean(db.getAuth()), locale))
    const contentLength = Number(context.req.header("content-length") ?? "0")
    if (!Number.isFinite(contentLength) || contentLength > 1024) {
      return context.text(localize(locale, "Invalid request", "Невалидна заявка"), 400)
    }
    const body = await context.req.parseBody().catch(() => ({}))
    const record = isRecord(body) ? body : {}
    const theme = parseTheme(record.theme)
    // A form from before palettes (1.23) sends none: the default.
    const palette = record.palette === undefined ? DEFAULT_PALETTE : parsePalette(record.palette)
    const selectedLocale = typeof record.locale === "string" && ["bg", "en"].includes(record.locale) ? statusLocale(record.locale) : null
    if (!theme || !palette || !selectedLocale) return context.text(localize(locale, "Invalid request", "Невалидна заявка"), 400)
    const cookie = { path: "/status", httpOnly: true, secure: secureRequest(context), sameSite: "Strict" as const, maxAge: 365 * 24 * 60 * 60 }
    deleteCookie(context, SKIN_COOKIE_NAME, { path: "/status", secure: secureRequest(context) })
    auth.saveDisplay(getCookie(context, COOKIE_NAME), theme, palette)
    // Kept in the browser as well, for the sign-in page.
    setCookie(context, THEME_COOKIE_NAME, theme, cookie)
    setCookie(context, PALETTE_COOKIE_NAME, palette, cookie)
    setCookie(context, LOCALE_COOKIE_NAME, selectedLocale, cookie)
    return context.redirect("/status/preferences?saved=1", 303)
  })

  app.post("/status/login", async context => {
    const locale = currentLocale(context)
    if (!sameOrigin(context.req.raw)) return context.text(localize(locale, "Forbidden", "Забранено"), 403)
    const contentLength = Number(context.req.header("content-length") ?? "0")
    if (!Number.isFinite(contentLength) || contentLength > 2048) {
      return context.text(localize(locale, "Invalid request", "Невалидна заявка"), 400)
    }
    let body: Record<string, unknown>
    try {
      const parsed = await context.req.parseBody()
      body = isRecord(parsed) ? parsed : {}
    } catch {
      return context.html(renderLogin(
        localize(locale, "The sign-in request was not accepted.", "Заявката за вход не беше приета."),
        Boolean(db.getAuth()), locale,
      ), 400)
    }
    try {
      if (typeof body.recoveryToken === "string" && body.recoveryToken.length > 0) {
        const result = await auth.loginWithRecoveryToken({
          recoveryToken: body.recoveryToken,
          clientAddress: clientAddress(context.req.raw),
        })
        setCookie(context, COOKIE_NAME, result.sessionToken, {
          path: "/status",
          httpOnly: true,
          secure: secureRequest(context),
          sameSite: "Strict",
          maxAge: 8 * 60 * 60,
        })
        return context.redirect("/status/", 303)
      }
      const challenge = await auth.beginPasswordLogin({
        email: typeof body.email === "string" ? body.email : "",
        password: typeof body.password === "string" ? body.password : "",
        clientAddress: clientAddress(context.req.raw),
      })
      const qrSvg = challenge.otpauthUri
        ? await accountLinkQrSvg(challenge.otpauthUri)
        : null
      return context.html(renderMfaLogin(null, challenge, qrSvg, locale))
    } catch (error) {
      const status = error instanceof AuthError && error.code === "RATE_LIMITED" ? 429 : 401
      const message = error instanceof AuthError && error.code === "RATE_LIMITED"
        ? localize(locale, "Too many attempts. Next attempt possible in 15 minutes.", "Твърде много опити. Следващ опит — след 15 минути.")
        : error instanceof AuthError && error.code === "NOT_INITIALIZED"
          ? localize(locale, "The appliance operator has not been initialized.", "Системният администратор още не е създаден.")
          : localize(locale, "The credentials were not accepted.", "Данните за вход не бяха приети.")
      return context.html(renderLogin(message, Boolean(db.getAuth()), locale), status)
    }
  })

  app.post("/status/login/mfa", async context => {
    const locale = currentLocale(context)
    if (!sameOrigin(context.req.raw)) return context.text(localize(locale, "Forbidden", "Забранено"), 403)
    const contentLength = Number(context.req.header("content-length") ?? "0")
    if (!Number.isFinite(contentLength) || contentLength > 4096) {
      return context.text(localize(locale, "Invalid request", "Невалидна заявка"), 400)
    }
    let body: Record<string, unknown>
    try {
      const parsed = await context.req.parseBody()
      body = isRecord(parsed) ? parsed : {}
    } catch {
      return context.html(renderLogin(
        localize(locale, "The verification request was not accepted. Sign-in starts again.", "Заявката за потвърждаване не беше приета. Входът започва отначало."),
        Boolean(db.getAuth()),
        locale,
      ), 400)
    }
    const challengeToken = typeof body.challengeToken === "string" ? body.challengeToken : ""
    const selectedLocale = parseStatusLocale(body.locale)
    if (selectedLocale) {
      try {
        const challenge = auth.describeMfaChallenge(challengeToken)
        setCookie(context, LOCALE_COOKIE_NAME, selectedLocale, {
          path: "/status",
          httpOnly: true,
          secure: secureRequest(context),
          sameSite: "Strict",
          maxAge: 365 * 24 * 60 * 60,
        })
        const qrSvg = challenge.otpauthUri
          ? await accountLinkQrSvg(challenge.otpauthUri)
          : null
        return context.html(renderMfaLogin(null, challenge, qrSvg, selectedLocale))
      } catch {
        return context.html(renderLogin(
          localize(selectedLocale, "This sign-in request expired.", "Заявката за вход изтече."),
          Boolean(db.getAuth()),
          selectedLocale,
        ), 401)
      }
    }
    try {
      const result = auth.completeMfaLogin({
        challengeToken,
        code: typeof body.code === "string" ? body.code : "",
        clientAddress: clientAddress(context.req.raw),
      })
      setCookie(context, COOKIE_NAME, result.sessionToken, {
        path: "/status",
        httpOnly: true,
        secure: secureRequest(context),
        sameSite: "Strict",
        maxAge: 8 * 60 * 60,
      })
      // Where to land is a convenience: it must never turn a good sign-in into a failed one.
      const landing = await signedInLanding().catch(() => "/status/")
      return result.recoveryCodes
        ? context.html(renderMfaRecoveryCodes(result.recoveryCodes, locale, landing))
        : context.redirect(landing, 303)
    } catch (error) {
      const rateLimited = error instanceof AuthError && error.code === "RATE_LIMITED"
      const invalidChallenge = error instanceof AuthError && error.code === "MFA_CHALLENGE_INVALID"
      if (invalidChallenge) {
        return context.html(renderLogin(
          localize(locale, "This sign-in request expired.", "Заявката за вход изтече."),
          Boolean(db.getAuth()),
          locale,
        ), 401)
      }
      try {
        const challenge = auth.describeMfaChallenge(challengeToken)
        const qrSvg = challenge.otpauthUri
          ? await accountLinkQrSvg(challenge.otpauthUri)
          : null
        const message = rateLimited
          ? localize(locale, "Too many attempts. Next attempt possible in 15 minutes.", "Твърде много опити. Следващ опит — след 15 минути.")
          : localize(locale, "The verification code was not accepted.", "Кодът за потвърждение не беше приет.")
        return context.html(renderMfaLogin(message, challenge, qrSvg, locale), rateLimited ? 429 : 401)
      } catch {
        return context.html(renderLogin(
          localize(locale, "This sign-in request expired.", "Заявката за вход изтече."),
          Boolean(db.getAuth()),
          locale,
        ), 401)
      }
    }
  })

  app.post("/status/logout", context => {
    const locale = currentLocale(context)
    if (!sameOrigin(context.req.raw)) return context.text(localize(locale, "Forbidden", "Забранено"), 403)
    auth.logout(getCookie(context, COOKIE_NAME))
    deleteCookie(context, COOKIE_NAME, {
      path: "/status",
      secure: secureRequest(context),
    })
    return context.redirect("/status/", 303)
  })

  // ── account provisioning and one-time links ───────────────────────────────
  //
  // Status owns only the operator session and calls one narrow API endpoint
  // with its service bearer. It never receives a clinical JWT and therefore
  // cannot use the clinical or research APIs as the operator.

  const passwordAccountSession = (context: Context): "ok" | "missing" | "recovery" => {
    const kind = auth.validateSessionKind(getCookie(context, COOKIE_NAME))
    return kind === "password" ? "ok" : kind === "recovery" ? "recovery" : "missing"
  }

  const accountDirectory = async () => {
    try {
      return { directory: await accountControl.list(), error: undefined }
    } catch (error) {
      const code = error instanceof AccountControlError ? error.code : "ACCOUNT_CONTROL_FAILED"
      return { directory: null, error: code }
    }
  }

  const unifiedAccountsPage = async (context: Context, error?: string) => {
    const locale = currentLocale(context)
    const result = await accountDirectory()
    const principal = auth.statusSessionPrincipal(getCookie(context, COOKIE_NAME))
    return renderAccounts(
      result.directory,
      locale,
      error ?? (result.error ? accountControlMessage(result.error, locale) : undefined),
      auth.listStatusAdmins(),
      principal?.adminId,
    )
  }

  app.get("/status/accounts", async context => {
    const locale = currentLocale(context)
    const session = passwordAccountSession(context)
    if (session === "missing") return context.html(renderLogin(null, Boolean(db.getAuth()), locale))
    if (session === "recovery") {
      return context.html(renderAccounts(
        null,
        locale,
        localize(
          locale,
          "Managing accounts needs a sign-in with the administrator password; a console recovery session cannot create credentials or links.",
          "Управлението на профили изисква вход с администраторската парола; сесия за възстановяване от конзолата не може да създава данни за вход или връзки.",
        ),
      ), 403)
    }
    return context.html(await unifiedAccountsPage(context))
  })

  app.post("/status/accounts", async context => {
    const locale = currentLocale(context)
    if (!sameOrigin(context.req.raw)) return context.text(localize(locale, "Forbidden", "Забранено"), 403)
    const session = passwordAccountSession(context)
    if (session === "missing") return context.html(renderLogin(null, Boolean(db.getAuth()), locale))
    if (session === "recovery") return context.text(localize(locale, "Forbidden", "Забранено"), 403)
    const contentLength = Number(context.req.header("content-length") ?? "0")
    if (!Number.isFinite(contentLength) || contentLength > 8192) {
      return context.html(await unifiedAccountsPage(
        context,
        accountControlMessage("INVALID_REQUEST", locale),
      ), 400)
    }
    const body = await context.req.parseBody().catch(() => ({}))
    const value = isRecord(body) ? body : {}
    const profile = typeof value.accessProfile === "string"
      && ["CLINICAL_MEMBER", "CLINICAL_HOD", "CLINICAL_NURSE", "CLINICAL_SENIOR_NURSE", "RESEARCH_ONLY"].includes(value.accessProfile)
      ? value.accessProfile as AccountAccessProfile
      : null
    const selectedLocale = value.locale === "en" ? "en" : value.locale === "bg" ? "bg" : null
    const input: AccountCreateRequest | null = profile && selectedLocale
      && typeof value.username === "string"
      && /^[A-Za-z][A-Za-z0-9._-]{2,63}$/.test(value.username)
      && typeof value.email === "string"
      && typeof value.firstName === "string"
      && typeof value.lastName === "string"
      && typeof value.title === "string"
      && typeof value.institutionId === "string"
      ? {
          username: value.username,
          email: value.email === "" ? null : value.email,
          firstName: value.firstName,
          lastName: value.lastName,
          title: value.title,
          institutionId: value.institutionId,
          accessProfile: profile,
          locale: selectedLocale,
        }
      : null
    if (!input) {
      return context.html(await unifiedAccountsPage(
        context,
        accountControlMessage("INVALID_REQUEST", locale),
      ), 400)
    }
    try {
      const created = await accountControl.create(input)
      return context.html(renderOneTimeAccountLink(
        created.oneTimeLink,
        locale,
        await accountLinkQrSvg(created.oneTimeLink.url),
        { name: created.account.name, login: created.account.username },
      ), 201)
    } catch (error) {
      const code = error instanceof AccountControlError ? error.code : "ACCOUNT_CONTROL_FAILED"
      return context.html(await unifiedAccountsPage(
        context,
        accountControlMessage(code, locale),
      ), 400)
    }
  })

  // Read after the link is issued, and never in its way: a link that cannot be shown again is shown without a name.
  const accountHolder = async (userId: string): Promise<LinkHolder | null> => {
    try {
      const account = (await accountControl.list()).accounts.find(item => item.id === userId)
      return account ? { name: account.name, login: account.username } : null
    } catch {
      return null
    }
  }
  const statusAdminHolder = (adminId: string): LinkHolder | null => {
    const admin = auth.listStatusAdmins().find(item => item.id === adminId)
    return admin ? { name: admin.displayName, login: admin.email } : null
  }

  const accountLinkAction = async (
    context: Context,
    purpose: "ACTIVATION" | "RECOVERY",
  ) => {
    const locale = currentLocale(context)
    if (!sameOrigin(context.req.raw)) return context.text(localize(locale, "Forbidden", "Забранено"), 403)
    const session = passwordAccountSession(context)
    if (session === "missing") return context.html(renderLogin(null, Boolean(db.getAuth()), locale))
    if (session === "recovery") return context.text(localize(locale, "Forbidden", "Забранено"), 403)
    const userId = context.req.param("id")
    if (!userId || userId.length > 128 || !/^[A-Za-z0-9_-]+$/.test(userId)) {
      return context.html(await unifiedAccountsPage(
        context,
        accountControlMessage("INVALID_REQUEST", locale),
      ), 400)
    }
    try {
      const link = purpose === "ACTIVATION"
        ? await accountControl.reissueActivation(userId)
        : await accountControl.issueRecovery(userId)
      return context.html(renderOneTimeAccountLink(
        link,
        locale,
        await accountLinkQrSvg(link.url),
        await accountHolder(userId),
      ))
    } catch (error) {
      const code = error instanceof AccountControlError ? error.code : "ACCOUNT_CONTROL_FAILED"
      return context.html(await unifiedAccountsPage(
        context,
        accountControlMessage(code, locale),
      ), 400)
    }
  }

  app.post("/status/accounts/:id/activation", context =>
    accountLinkAction(context, "ACTIVATION"))
  app.post("/status/accounts/:id/recovery", context =>
    accountLinkAction(context, "RECOVERY"))

  const accountAuthorityStatus = (code: string): 400 | 401 | 404 | 409 | 422 | 429 => {
    if (code === "INVALID_CREDENTIALS") return 401
    if (code === "RATE_LIMITED") return 429
    if (code.includes("NOT_FOUND")) return 404
    if (code === "INSTITUTION_CANNOT_HAVE_HOD") return 422
    if (code.includes("ALREADY") || code.includes("PROTECTED") || code === "ACCOUNT_PROFILE_FIXED"
      || code.includes("MANAGED") || code.includes("LAST_")
      || code === "ACCOUNT_NOT_ACTIVE") return 409
    return 400
  }

  const accountAuthorityAction = async (
    context: Context,
    action: "ROLE" | "USERNAME",
  ) => {
    const locale = currentLocale(context)
    if (!sameOrigin(context.req.raw)) return context.text(localize(locale, "Forbidden", "Забранено"), 403)
    const session = passwordAccountSession(context)
    if (session === "missing") return context.html(renderLogin(null, Boolean(db.getAuth()), locale))
    if (session === "recovery") return context.text(localize(locale, "Forbidden", "Забранено"), 403)
    const contentLength = Number(context.req.header("content-length") ?? "0")
    if (!Number.isFinite(contentLength) || contentLength > 8192) {
      return context.html(await unifiedAccountsPage(
        context,
        accountControlMessage("INVALID_REQUEST", locale),
      ), 400)
    }
    const parsed = await context.req.parseBody().catch(() => ({}))
    const body = isRecord(parsed) ? parsed : {}
    const userId = context.req.param("id") ?? ""
    const reason = typeof body.reason === "string" ? body.reason.normalize("NFC").trim() : ""
    const currentPassword = typeof body.currentPassword === "string" ? body.currentPassword : ""
    if (!/^[A-Za-z0-9_-]{1,128}$/.test(userId)
      || reason.length < 10 || reason.length > 1000 || /\p{Cc}/u.test(reason)) {
      return context.html(await unifiedAccountsPage(
        context,
        accountControlMessage("INVALID_REQUEST", locale),
      ), 400)
    }
    try {
      await auth.reauthenticatePassword(getCookie(context, COOKIE_NAME), currentPassword)
    } catch (error) {
      const code = error instanceof AuthError ? error.code : "INVALID_CREDENTIALS"
      return context.html(await unifiedAccountsPage(
        context,
        statusAdminMessage(code, locale),
      ), accountAuthorityStatus(code))
    }
    try {
      if (action === "ROLE") {
        const role = typeof body.role === "string"
          && ["MEMBER", "HEAD_OF_DEPT", "ADMIN", "ANAESTHESIA_NURSE", "ANAESTHESIA_SENIOR_NURSE"].includes(body.role)
          ? body.role as ClinicalAccountRole
          : null
        if (!role) throw new AccountControlError("INVALID_REQUEST")
        await accountControl.changeRole(userId, role, reason)
        return context.redirect("/status/accounts", 303)
      }
      const username = typeof body.username === "string" ? body.username : ""
      if (!/^[A-Za-z][A-Za-z0-9._-]{2,63}$/.test(username)) {
        throw new AccountControlError("INVALID_REQUEST")
      }
      const changed = await accountControl.changeUsername(userId, username, reason)
      return context.html(renderOneTimeAccountLink(
        changed.oneTimeLink,
        locale,
        await accountLinkQrSvg(changed.oneTimeLink.url),
        await accountHolder(userId),
      ))
    } catch (error) {
      const code = error instanceof AccountControlError ? error.code : "ACCOUNT_CONTROL_FAILED"
      return context.html(await unifiedAccountsPage(
        context,
        accountControlMessage(code, locale),
      ), accountAuthorityStatus(code))
    }
  }

  app.post("/status/accounts/:id/role", context => accountAuthorityAction(context, "ROLE"))
  app.post("/status/accounts/:id/username", context => accountAuthorityAction(context, "USERNAME"))

  const statusAdminActionStatus = (code: string): 400 | 401 | 409 | 429 => {
    if (code === "INVALID_CREDENTIALS") return 401
    if (code === "RATE_LIMITED") return 429
    if (["ADMIN_ALREADY_EXISTS", "ADMIN_STATE_INVALID", "PROTECTED_ADMIN", "LAST_ADMIN"]
      .includes(code)) return 409
    return 400
  }

  const statusAdminOneTimeUrl = (
    context: Context,
    purpose: "ACTIVATION" | "RECOVERY",
    token: string,
  ): string => {
    const path = purpose === "ACTIVATION" ? "/status/admin-activate" : "/status/admin-recover"
    return `${new URL(path, context.req.url).toString()}#statusAdminToken=${encodeURIComponent(token)}`
  }

  app.post("/status/status-admins", async context => {
    const locale = currentLocale(context)
    if (!sameOrigin(context.req.raw)) return context.text(localize(locale, "Forbidden", "Забранено"), 403)
    const session = passwordAccountSession(context)
    if (session === "missing") return context.html(renderLogin(null, Boolean(db.getAuth()), locale))
    if (session === "recovery") return context.text(localize(locale, "Forbidden", "Забранено"), 403)
    const contentLength = Number(context.req.header("content-length") ?? "0")
    if (!Number.isFinite(contentLength) || contentLength > 8192) {
      return context.html(await unifiedAccountsPage(
        context,
        statusAdminMessage("INVALID_INPUT", locale),
      ), 400)
    }
    const parsed = await context.req.parseBody().catch(() => ({}))
    const body = isRecord(parsed) ? parsed : {}
    try {
      const link = await auth.createStatusAdmin({
        sessionToken: getCookie(context, COOKIE_NAME),
        currentPassword: typeof body.currentPassword === "string" ? body.currentPassword : "",
        email: typeof body.email === "string" ? body.email : "",
        displayName: typeof body.displayName === "string" ? body.displayName : "",
        reason: typeof body.reason === "string" ? body.reason : "",
      })
      const url = statusAdminOneTimeUrl(context, link.purpose, link.token)
      return context.html(renderStatusAdminOneTimeLink(
        { purpose: link.purpose, url, expiresAt: link.expiresAt },
        locale,
        await accountLinkQrSvg(url),
        { name: typeof body.displayName === "string" ? body.displayName.trim() : "", login: typeof body.email === "string" ? body.email.trim() : null },
      ), 201)
    } catch (error) {
      const code = error instanceof AuthError ? error.code : "ADMIN_STATE_INVALID"
      return context.html(await unifiedAccountsPage(
        context,
        statusAdminMessage(code, locale),
      ), statusAdminActionStatus(code))
    }
  })

  const statusAdminLinkAction = async (
    context: Context,
    purpose: "ACTIVATION" | "RECOVERY",
  ) => {
    const locale = currentLocale(context)
    if (!sameOrigin(context.req.raw)) return context.text(localize(locale, "Forbidden", "Забранено"), 403)
    const session = passwordAccountSession(context)
    if (session === "missing") return context.html(renderLogin(null, Boolean(db.getAuth()), locale))
    if (session === "recovery") return context.text(localize(locale, "Forbidden", "Забранено"), 403)
    const contentLength = Number(context.req.header("content-length") ?? "0")
    if (!Number.isFinite(contentLength) || contentLength > 8192) {
      return context.html(await unifiedAccountsPage(
        context,
        statusAdminMessage("INVALID_INPUT", locale),
      ), 400)
    }
    const parsed = await context.req.parseBody().catch(() => ({}))
    const body = isRecord(parsed) ? parsed : {}
    try {
      const link = await auth.issueStatusAdminLink({
        sessionToken: getCookie(context, COOKIE_NAME),
        currentPassword: typeof body.currentPassword === "string" ? body.currentPassword : "",
        targetAdminId: context.req.param("id") ?? "",
        purpose,
        reason: typeof body.reason === "string" ? body.reason : "",
      })
      const url = statusAdminOneTimeUrl(context, link.purpose, link.token)
      return context.html(renderStatusAdminOneTimeLink(
        { purpose: link.purpose, url, expiresAt: link.expiresAt },
        locale,
        await accountLinkQrSvg(url),
        statusAdminHolder(context.req.param("id") ?? ""),
      ))
    } catch (error) {
      const code = error instanceof AuthError ? error.code : "ADMIN_STATE_INVALID"
      return context.html(await unifiedAccountsPage(
        context,
        statusAdminMessage(code, locale),
      ), statusAdminActionStatus(code))
    }
  }

  app.post("/status/status-admins/:id/activation", context =>
    statusAdminLinkAction(context, "ACTIVATION"))
  app.post("/status/status-admins/:id/recovery", context =>
    statusAdminLinkAction(context, "RECOVERY"))
  app.post("/status/status-admins/:id/suspend", async context => {
    const locale = currentLocale(context)
    if (!sameOrigin(context.req.raw)) return context.text(localize(locale, "Forbidden", "Забранено"), 403)
    const session = passwordAccountSession(context)
    if (session === "missing") return context.html(renderLogin(null, Boolean(db.getAuth()), locale))
    if (session === "recovery") return context.text(localize(locale, "Forbidden", "Забранено"), 403)
    const contentLength = Number(context.req.header("content-length") ?? "0")
    if (!Number.isFinite(contentLength) || contentLength > 8192) {
      return context.html(await unifiedAccountsPage(
        context,
        statusAdminMessage("INVALID_INPUT", locale),
      ), 400)
    }
    const parsed = await context.req.parseBody().catch(() => ({}))
    const body = isRecord(parsed) ? parsed : {}
    try {
      await auth.suspendStatusAdmin({
        sessionToken: getCookie(context, COOKIE_NAME),
        currentPassword: typeof body.currentPassword === "string" ? body.currentPassword : "",
        targetAdminId: context.req.param("id") ?? "",
        reason: typeof body.reason === "string" ? body.reason : "",
      })
      return context.redirect("/status/accounts", 303)
    } catch (error) {
      const code = error instanceof AuthError ? error.code : "ADMIN_STATE_INVALID"
      return context.html(await unifiedAccountsPage(
        context,
        statusAdminMessage(code, locale),
      ), statusAdminActionStatus(code))
    }
  })

  // ── research, Central and calculation-guidance control plane ─────────────
  //
  // Status receives policy and operational metadata only. Every mutation is
  // preceded by a fresh check of the current appliance-operator password; a
  // recovery session cannot use this surface. The private service bearer is
  // never sent to the browser and does not grant clinical/research data access.

  const controlDirectory = async () => {
    try {
      return { view: await controlPlane.get(), error: undefined }
    } catch (error) {
      const code = error instanceof ControlPlaneClientError ? error.code : "HOSPITAL_CONTROL_FAILED"
      return { view: null, error: code }
    }
  }

  const controlHtml = async (
    locale: StatusLocale,
    error?: string,
    notice?: string,
    section?: string,
    medicationSearch?: MedicationSearch,
    discoveredNumberings?: readonly string[],
    fileCheck?: EhrFileCheck,
    drugColorsQuery?: DrugColorsQuery,
    historyQuery?: HistoryQuery,
    cardQuery?: CardQuery,
    labScanDraft?: LabScanDraft,
  ) => {
    const current = await controlDirectory()
    // The Unusual readings tab is large and read on its own, only when that tab is open.
    const readings = section === "intraop/readings" ? await controlPlane.intraopReadings().catch(() => null) : undefined
    const trend = section === "intraop/acceptance" ? await controlPlane.intraopAcceptance().catch(() => null) : undefined
    const cardPreview = section === "intraop/cards" && cardQuery ? await controlPlane.cardPreview(cardQuery).catch(() => null) : undefined
    const history = section === "history" && historyQuery ? await controlPlane.auditHistory(historyQuery).catch(() => null) : undefined
    // The menus follow the page, not the address. A save answers on the
    // form's own address (/status/control/preop-sections), which no menu
    // knows, so the group's submenu disappeared right after "saved" (1.11.0).
    // Every section is its page's address under /status/control.
    return withUi({ ...ui(), path: section ? `/status/control/${section}` : ui().path }, () => renderControlPlane(
      current.view,
      locale,
      error ?? (current.error ? controlPlaneMessage(current.error, locale) : undefined),
      notice,
      "password",
      section,
      medicationSearch,
      discoveredNumberings,
      fileCheck,
      drugColorsQuery,
      readings,
      trend,
      history,
      historyQuery,
      cardPreview,
      cardQuery,
      labScanDraft,
    ))
  }

  // One unmapped medication code's search of the medication list, asked for
  // with a plain GET form so the page keeps working without JavaScript.
  const medicationSearchFor = async (context: Context): Promise<MedicationSearch | undefined> => {
    const query = (context.req.query("medicationSearch") ?? "").trim().slice(0, 100)
    const code = (context.req.query("medicationCode") ?? "").trim()
    if (!code || code.length > 512) return undefined
    const system = (context.req.query("medicationSystem") ?? "").trim().slice(0, 512)
    const results = query.length >= 2 ? await controlPlane.searchMedications(query).catch(() => null) : []
    return { system, code, query, results }
  }

  type ControlStatus = 400 | 401 | 403 | 404 | 409 | 422 | 429 | 500 | 503
  const controlErrorStatus = (code: string): ControlStatus => {
    if (code === "CONTROL_UNAVAILABLE") return 503
    if (code === "CENTRAL_CLINICAL_EXPORT_NOT_ENABLED"
      || code === "EXTERNAL_AI_SEAL_KEY_UNAVAILABLE"
      || code === "EXTERNAL_AI_PROVIDER_NOT_CONFIGURED"
      || code === "EHR_TRANSPORT_SEAL_KEY_UNAVAILABLE"
      || code === "EHR_TRANSPORT_NOT_CREDENTIALED") return 409
    if (code.includes("NOT_FOUND")) return 404
    if (code.includes("NOT_ACTIVE") || code.includes("TERMINAL")
      || code.includes("NOT_READY") || code.includes("NOT_LOCKED")
      || code.includes("NOT_APPROVABLE") || code.includes("NOT_RETRYABLE")
      || code.includes("UNAVAILABLE") || code.includes("ALREADY")) return 409
    if (code.includes("REQUIRED") || code.includes("MISMATCH")) return 422
    if (code === "HOSPITAL_CONTROL_FAILED" || code === "CONTROL_FAILED") return 500
    return 400
  }

  /**
   * A control that is audited but not password-gated, for work done in bulk.
   *
   * Everything below still applies — same origin, a real password session, a
   * bounded body — and only the per-change password prompt is dropped. It is
   * used for the laboratory code map, where an operator answers dozens of
   * questions in a sitting: demanding a password for each would see the screen
   * abandoned halfway and the site left half-mapped, which is worse than the
   * risk, because a wrong mapping is visible on the review screen and undone in
   * a click.
   *
   * Not for anything that decides whether a capability is on, or where clinical
   * data goes. Those keep the prompt.
   */
  const bulkControlAction = async (
    context: Context,
    action: (body: Record<string, unknown>) => Promise<void>,
    notice: (locale: StatusLocale) => string,
    section?: string,
  ) => {
    const locale = currentLocale(context)
    if (!sameOrigin(context.req.raw)) return context.text(localize(locale, "Forbidden", "Забранено"), 403)
    const session = passwordAccountSession(context)
    if (session === "missing") return context.html(renderLogin(null, Boolean(db.getAuth()), locale))
    if (session === "recovery") {
      return context.html(await controlHtml(locale, localize(
        locale,
        "These settings need a sign-in with the administrator password; a console recovery session cannot authorise them.",
        "Тези настройки изискват вход с администраторската парола; сесия за възстановяване от конзолата не може да ги разрешава.",
      ), undefined, section), 403)
    }
    const contentLength = Number(context.req.header("content-length") ?? "0")
    if (!Number.isFinite(contentLength) || contentLength > 16_384) {
      return context.html(await controlHtml(locale, controlPlaneMessage("INVALID_CONTROL_REQUEST", locale), undefined, section), 400)
    }
    const parsed = await context.req.parseBody().catch(() => null)
    const body = isRecord(parsed) ? parsed : null
    if (!body) {
      return context.html(await controlHtml(locale, controlPlaneMessage("INVALID_CONTROL_REQUEST", locale), undefined, section), 400)
    }
    try {
      await action(body)
      return context.html(await controlHtml(locale, undefined, notice(locale), section))
    } catch (error) {
      const code = error instanceof ControlPlaneClientError ? error.code : "HOSPITAL_CONTROL_FAILED"
      return context.html(
        await controlHtml(locale, controlPlaneMessage(code, locale), undefined, section),
        controlErrorStatus(code),
      )
    }
  }

  /**
   * A control action behind the administrator password, with its outcome.
   *
   * `notice` receives whatever the action returned. Almost every action here
   * returns nothing and its notice ignores the argument; the read-only probe
   * is the exception, and it has something to say -- the numberings a real
   * response carried are the whole reason for running it.
   */
  const sensitiveControlAction = async <T>(
    context: Context,
    action: (body: Record<string, unknown>) => Promise<T>,
    notice: (locale: StatusLocale, result: T) => string,
    section?: string,
    /** Numberings a discovery returned, offered in the form it re-renders. */
    numberingsOf?: (result: T) => readonly string[],
    /** A consent text is long, and Cyrillic triples in a form body. */
    maximumBytes = 16_384,
  ) => {
    const locale = currentLocale(context)
    if (!sameOrigin(context.req.raw)) return context.text(localize(locale, "Forbidden", "Забранено"), 403)
    const session = passwordAccountSession(context)
    if (session === "missing") return context.html(renderLogin(null, Boolean(db.getAuth()), locale))
    if (session === "recovery") {
      return context.html(await controlHtml(locale, localize(
        locale,
        "These settings need a sign-in with the administrator password; a console recovery session cannot authorise them.",
        "Тези настройки изискват вход с администраторската парола; сесия за възстановяване от конзолата не може да ги разрешава.",
      ), undefined, section), 403)
    }
    const contentLength = Number(context.req.header("content-length") ?? "0")
    if (!Number.isFinite(contentLength) || contentLength > maximumBytes) {
      return context.html(await controlHtml(locale, controlPlaneMessage("INVALID_CONTROL_REQUEST", locale), undefined, section), 400)
    }
    const parsed = await context.req.parseBody().catch(() => null)
    const body = isRecord(parsed) ? parsed : null
    if (!body || typeof body.password !== "string") {
      return context.html(await controlHtml(locale, controlPlaneMessage("INVALID_CONTROL_REQUEST", locale), undefined, section), 400)
    }
    try {
      await auth.reauthenticatePassword(getCookie(context, COOKIE_NAME), body.password)
    } catch (error) {
      const rateLimited = error instanceof AuthError && error.code === "RATE_LIMITED"
      const message = rateLimited
        ? localize(locale, "Too many confirmation attempts. Next attempt possible in 15 minutes.", "Твърде много опити за потвърждение. Следващ опит — след 15 минути.")
        : localize(locale, "The administrator password was not accepted. Nothing was changed.", "Администраторската парола не беше приета. Нищо не е променено.")
      return context.html(await controlHtml(locale, message, undefined, section), rateLimited ? 429 : 401)
    }
    try {
      const result = await action(body)
      return context.html(await controlHtml(locale, undefined, notice(locale, result), section, undefined, numberingsOf?.(result)))
    } catch (error) {
      const code = error instanceof ControlPlaneClientError ? error.code : "HOSPITAL_CONTROL_FAILED"
      return context.html(
        await controlHtml(locale, controlPlaneMessage(code, locale), undefined, section),
        controlErrorStatus(code),
      )
    }
  }

  const formText = (
    body: Record<string, unknown>,
    name: string,
    minimum: number,
    maximum: number,
  ): string => {
    const value = body[name]
    if (typeof value !== "string") throw new ControlPlaneClientError("INVALID_CONTROL_REQUEST")
    const normalized = value.trim()
    if (normalized.length < minimum || normalized.length > maximum) {
      throw new ControlPlaneClientError("INVALID_CONTROL_REQUEST")
    }
    return normalized
  }
  const formBoolean = (body: Record<string, unknown>, name: string): boolean => body[name] === "true"
  const formId = (value: string | undefined): string => {
    if (!value || value.length > 128 || !/^[A-Za-z0-9_-]+$/.test(value)) {
      throw new ControlPlaneClientError("INVALID_CONTROL_REQUEST")
    }
    return value
  }

  const formCatalogId = (value: string): string => {
    if (!MEDICATION_CATALOG_ID.test(value)) throw new ControlPlaneClientError("INVALID_CONTROL_REQUEST")
    return value
  }

  const controlGet = async (context: Context, section?: string) => {
    const locale = currentLocale(context)
    const session = passwordAccountSession(context)
    if (session === "missing") return context.html(renderLogin(null, Boolean(db.getAuth()), locale))
    if (session === "recovery") {
      return context.html(renderControlPlane(null, locale, localize(
        locale,
        "These settings need a sign-in with the administrator password.",
        "Тези настройки изискват вход с администраторската парола.",
      ), undefined, "recovery", section), 403)
    }
    const medicationSearch = section === "ehr" || section === "codes" ? await medicationSearchFor(context) : undefined
    // The drug colours page's search and the colour being changed, from plain GET links (10.0.0).
    const drugColorsQuery: DrugColorsQuery | undefined = section === "drug-colors"
      ? { q: context.req.query("q")?.slice(0, 100), edit: context.req.query("edit")?.slice(0, 220) }
      : undefined
    const historyQuery = section === "history" ? historyQueryOf(name => context.req.query(name)) : undefined
    const cardQuery = section === "intraop/cards" ? cardQueryOf(name => context.req.query(name)) : undefined
    return context.html(await controlHtml(locale, undefined, undefined, section, medicationSearch, undefined, undefined, drugColorsQuery, historyQuery, cardQuery))
  }
  app.get("/status/control", context => controlGet(context))
  // One address per section, written as literals rather than a loop so the
  // navigation registry test, which scans this file for registered status
  // paths, can still see them.
  app.get("/status/control/preop", context => controlGet(context, "preop"))
  // 1.7.0: the preoperative form's tabs, and the postoperative form.
  app.get("/status/control/preop/sections", context => controlGet(context, "preop/sections"))
  app.get("/status/control/preop/questions", context => controlGet(context, "preop/questions"))
  app.get("/status/control/preop/orders", context => controlGet(context, "preop/orders"))
  app.get("/status/control/preop/documents", context => controlGet(context, "preop/documents"))
  // 1.24.0: the patient questionnaire's sheet for the ward, on a page of its own to print.
  app.get("/status/control/preop/questionnaire-poster", async context => {
    const locale = currentLocale(context)
    if (passwordAccountSession(context) !== "ok") return context.redirect("/status/control/preop/sections")
    const current = await controlDirectory()
    const url = current.view?.preoperative?.administration?.sections?.patientQuestionnaire?.url ?? null
    return context.html(renderQuestionnairePoster(url, locale))
  })
  app.get("/status/control/postop", context => controlGet(context, "postop"))
  app.get("/status/control/drug-colors", context => controlGet(context, "drug-colors"))
  // 1.11.0: the hospital's own details, and colleagues' cases, each their own page.
  app.get("/status/control/hospital", context => controlGet(context, "hospital"))
  app.get("/status/control/case-access", context => controlGet(context, "case-access"))
  app.get("/status/control/theatres", context => controlGet(context, "theatres"))
  app.get("/status/control/indicators", context => controlGet(context, "indicators"))
  // 10.15.0: quick login on registered tablets, and who is editing what.
  app.get("/status/control/quick-login", context => controlGet(context, "quick-login"))
  app.get("/status/control/quick-login/tablets", context => controlGet(context, "quick-login/tablets"))
  app.get("/status/control/editing-cues", context => controlGet(context, "editing-cues"))
  app.get("/status/control/intraop", context => controlGet(context, "intraop"))
  // The Unusual readings tab of the SPS page: not a page of its own in any menu.
  app.get("/status/control/intraop/readings", context => controlGet(context, "intraop/readings"))
  app.get("/status/control/intraop/acceptance", context => controlGet(context, "intraop/acceptance"))
  app.get("/status/control/intraop/cards", context => controlGet(context, "intraop/cards"))
  // The change history: a page of its own, read from the audit rows.
  app.get("/status/control/history", context => controlGet(context, "history"))
  app.get("/status/control/clinical", context => controlGet(context, "clinical"))
  app.get("/status/control/ehr", context => controlGet(context, "ehr"))
  app.get("/status/control/research", context => controlGet(context, "research"))
  app.get("/status/control/ai", context => controlGet(context, "ai"))
  // One page per job (1.5.4).
  app.get("/status/control/codes", context => controlGet(context, "codes"))
  app.get("/status/control/identity", context => controlGet(context, "identity"))
  app.get("/status/control/central", context => controlGet(context, "central"))

  app.post("/status/control/research/grants", context => sensitiveControlAction(
    context,
    async body => {
      const expiryDays = Number(formText(body, "expiryDays", 1, 3))
      const allInstitutions = formBoolean(body, "allInstitutions")
      const institutionId = typeof body.institutionId === "string" && body.institutionId.trim()
        ? formId(body.institutionId.trim()) : null
      const supersedesGrantId = typeof body.supersedesGrantId === "string" && body.supersedesGrantId.trim()
        ? formId(body.supersedesGrantId.trim()) : null
      const input: ResearchGrantInput = {
        userId: formId(formText(body, "userId", 1, 128)),
        institutionId: allInstitutions ? null : institutionId,
        allInstitutions,
        purpose: formText(body, "purpose", 3, 500),
        expiryDays,
        supersedesGrantId,
        canQuery: formBoolean(body, "canQuery"),
        canInspectCases: formBoolean(body, "canInspectCases"),
        canExportCsv: formBoolean(body, "canExportCsv"),
        canExportJson: formBoolean(body, "canExportJson"),
        canExportOmop: formBoolean(body, "canExportOmop"),
        canShare: formBoolean(body, "canShare"),
      }
      if (!Number.isInteger(expiryDays) || expiryDays < 1 || expiryDays > 365
        || allInstitutions === Boolean(institutionId)) {
        throw new ControlPlaneClientError("INVALID_CONTROL_REQUEST")
      }
      await controlPlane.issueGrant(input)
    },
    locale => localize(locale, "Research grant issued.", "Разрешението за изследвания е издадено."),
    "research",
  ))

  app.post("/status/control/research/grants/:id/revoke", context => sensitiveControlAction(
    context,
    body => controlPlane.revokeGrant(formId(context.req.param("id")), formText(body, "reason", 10, 1000)),
    locale => localize(locale, "Research grant revoked.", "Разрешението за изследвания е оттеглено."),
    "research",
  ))

  app.post("/status/control/research/omop/:id/approve", context => sensitiveControlAction(
    context,
    body => controlPlane.approveOmop(formId(context.req.param("id")), formText(body, "reason", 10, 1000)),
    locale => localize(locale, "The frozen OMOP dataset was approved.", "Замразеният OMOP набор е одобрен."),
    "research",
  ))

  app.post("/status/control/central/transport", context => sensitiveControlAction(
    context,
    body => controlPlane.configureCentral({
      token: formText(body, "token", 20, 4096),
      centralBaseUrl: formText(body, "centralBaseUrl", 8, 2048),
      siteCode: formText(body, "siteCode", 2, 32),
      siteName: formText(body, "siteName", 2, 160),
      institutionId: formId(formText(body, "institutionId", 1, 128)),
      reason: formText(body, "reason", 10, 1000),
    }),
    locale => localize(locale, "Central connection set up and locked.", "Връзката с Central е настроена и заключена."),
    "central",
  ))

  app.post("/status/control/central/policy", context => sensitiveControlAction(
    context,
    body => {
      if (body.redactionProfile !== "bg-en-v1") {
        throw new ControlPlaneClientError("INVALID_CONTROL_REQUEST")
      }
      return controlPlane.setCentralPolicy({
        enabled: formBoolean(body, "enabled"),
        includeRedactedText: formBoolean(body, "includeRedactedText"),
        redactionProfile: "bg-en-v1",
        reason: formText(body, "reason", 10, 1000),
      })
    },
    locale => localize(locale, "Central clinical export settings saved.", "Настройките за изпращане на клинични данни към Central са запазени."),
    "central",
  ))

  app.post("/status/control/central/batches/:id/retry", context => sensitiveControlAction(
    context,
    body => controlPlane.retryCentralBatch(formId(context.req.param("id")), formText(body, "reason", 10, 1000)),
    locale => localize(locale, "Batch queued for another attempt.", "Пакетът е поставен в опашката за нов опит."),
    "central",
  ))

  app.post("/status/control/guidance", context => sensitiveControlAction(
    context,
    body => controlPlane.setGuidance({
      adultEnabled: formBoolean(body, "adultEnabled"),
      pediatricEnabled: formBoolean(body, "pediatricEnabled"),
      reason: formText(body, "reason", 10, 1000),
    }),
    locale => localize(locale, "Guidance settings saved; earlier records are unchanged.", "Настройките на насоките са запазени; по-старите записи не се променят."),
    "clinical",
  ))

  app.post("/status/control/guidance/sets", context => sensitiveControlAction(
    context,
    body => controlPlane.setClinicalSets({
      ...(body.adultPresetId ? { adultPresetId: formText(body, "adultPresetId", 1, 128) } : {}),
      ...(body.pediatricPresetId ? { pediatricPresetId: formText(body, "pediatricPresetId", 1, 128) } : {}),
      reason: formText(body, "reason", 10, 1000),
    }),
    locale => localize(locale, "The chosen guidance set is in use; earlier records are unchanged.", "Избраният набор клинични насоки вече е в употреба; по-старите записи не се променят."),
    "clinical",
  ))

  app.post("/status/control/case-visibility", context => sensitiveControlAction(
    context,
    body => controlPlane.setCaseVisibilityPolicy({
      enabled: formBoolean(body, "enabled"),
      reason: formText(body, "reason", 10, 1000),
    }),
    locale => localize(locale, "Case-reading setting saved. Write permissions are unchanged.", "Настройката за четене на случаите е запазена. Правата за запис не се променят."),
    "case-access",
  ))

  // The logo, for the preview on the Status page: the administrator's session, never public.
  app.get("/status/hospital-logo", async context => {
    if (passwordAccountSession(context) !== "ok") return context.text("Forbidden", 403)
    const institutionId = context.req.query("institutionId") ?? ""
    if (!/^[A-Za-z0-9_-]{1,128}$/.test(institutionId)) return context.text("Not found", 404)
    const dataUrl = await controlPlane.hospitalLogo(institutionId).catch(() => null)
    const match = dataUrl ? /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl) : null
    if (!match) return context.text("Not found", 404)
    return context.body(Buffer.from(match[2]!, "base64"), 200, { "content-type": match[1]!, "cache-control": "no-store", "x-content-type-options": "nosniff" })
  })

  app.post("/status/control/hospital-logo", context => sensitiveControlAction(
    context,
    async body => {
      const remove = formBoolean(body, "removeLogo")
      const file = body.logo
      let logoDataUrl: string | null = null
      if (!remove) {
        if (!(file instanceof File) || file.size === 0 || file.size > 1024 * 1024 || (file.type !== "image/png" && file.type !== "image/jpeg" && file.type !== "image/webp")) {
          throw new ControlPlaneClientError("INVALID_CONTROL_REQUEST")
        }
        logoDataUrl = `data:${file.type};base64,${Buffer.from(await file.arrayBuffer()).toString("base64")}`
      }
      await controlPlane.setHospitalLogo({ institutionId: formId(formText(body, "institutionId", 1, 128)), logoDataUrl, reason: formText(body, "reason", 10, 1000) })
      return remove
    },
    (locale, removed) => removed
      ? localize(locale, "Hospital logo removed.", "Логото на болницата е премахнато.")
      : localize(locale, "Hospital logo saved. It prints at the top of the preop summary, the consent and the anaesthesia record.", "Логото на болницата е запазено. Печата се най-горе на предоперативното обобщение, съгласието и анестезиологичния протокол."),
    "hospital",
    undefined,
    1.5 * 1024 * 1024,
  ))

  app.post("/status/control/hospital-name", context => sensitiveControlAction(
    context,
    body => controlPlane.setHospitalName({
      institutionId: formId(formText(body, "institutionId", 1, 128)),
      name: formText(body, "name", 2, 160),
      reason: formText(body, "reason", 10, 1000),
    }),
    locale => localize(locale, "Hospital name saved. Records show it from now on, finished ones included.", "Името на болницата е запазено. Протоколите го показват оттук нататък, включително приключените."),
    "hospital",
  ))

  app.post("/status/control/preop-profile", context => sensitiveControlAction(
    context,
    async body => {
      const view = await controlPlane.get()
      const catalog = view.preoperative.administration?.catalog
      if (!catalog || catalog.length === 0) throw new ControlPlaneClientError("INVALID_CONTROL_REQUEST")
      // Adults and children each have their own profile (1.5.5); the form
      // lists exactly the questions its population is asked.
      const population = body.population === "PEDIATRIC" ? "PEDIATRIC" : body.population === "ADULT" ? "ADULT" : null
      if (!population) throw new ControlPlaneClientError("INVALID_CONTROL_REQUEST")
      const asked = catalog.filter(question => question.applicability.length === 0 || question.applicability.includes(population))
      const orders = new Set<number>()
      const questions = asked.map(question => {
        const orderText = formText(body, `order_${question.stableKey}`, 1, 6)
        const sortOrder = Number(orderText)
        if (!Number.isSafeInteger(sortOrder) || sortOrder < 0 || sortOrder > 10000 || orders.has(sortOrder)) {
          throw new ControlPlaneClientError("DUPLICATE_PREOP_QUESTION_ORDER")
        }
        orders.add(sortOrder)
        return {
          stableKey: question.stableKey,
          enabled: body[`enabled_${question.stableKey}`] === "true",
          // Unticking "Enabled" leaves "Required" ticked in the form; that is
          // the operator turning the question off, not a contradiction to refuse.
          required: body[`enabled_${question.stableKey}`] === "true" && body[`required_${question.stableKey}`] === "true",
          sortOrder,
        }
      })
      return controlPlane.updatePreopProfile({
        population,
        // A score switch (Gupta) turns its questions on or off together.
        questions: applyScoreSwitches(population, body, questions),
        reason: formText(body, "reason", 10, 1000),
      })
    },
    locale => localize(locale, "Preoperative profile saved. Cases of that group follow it from their next opening; answers already given are kept.", "Профилът за предоперативна оценка е запазен. Случаите от тази група го следват от следващото си отваряне; дадените отговори се запазват."),
    "preop/questions",
  ))

  // The preop sections, the postop sections, the order lists or the
  // specialties of one population (1.7.0): each form is read on top of the
  // configuration in use and the whole of it sent back.
  app.post("/status/control/preop-sections", async context => {
    // The page to answer on is read from the form, so the form is read here, before sensitiveControlAction's own checks. Only
    // a request that would pass them is read at all (1.18.2): an unauthenticated or cross-origin post, or one that declares a
    // body larger than this form may be, used to be read in full first.
    const declared = Number(context.req.header("content-length") ?? "0")
    const mayRead = sameOrigin(context.req.raw) && passwordAccountSession(context) === "ok" && Number.isFinite(declared) && declared <= 65_536
    const parsed = mayRead ? await context.req.raw.clone().formData().catch(() => null) : null
    const part = parsed?.get("part")
    const page = part === "postop" ? "postop" : part === "orders" || part === "specialties" ? "preop/orders" : "preop/sections"
    return sensitiveControlAction(
      context,
      async body => {
        const view = await controlPlane.get()
        const sections = view.preoperative.administration?.sections
        const population = body.population === "PEDIATRIC" ? "PEDIATRIC" : body.population === "ADULT" ? "ADULT" : null
        if (!sections || !population || !isPreopSectionsPart(body.part)) throw new ControlPlaneClientError("INVALID_CONTROL_REQUEST")
        try {
          return await controlPlane.updatePreopSections(preopSectionsUpdateFromForm(sections, population, body.part, body, formText(body, "reason", 10, 1000)))
        } catch (error) {
          if (error instanceof PreopSectionsFormError) throw new ControlPlaneClientError(error.code)
          throw error
        }
      },
      locale => localize(locale, "Saved. Cases of that group follow the change from their next opening; what a case already holds is kept.", "Запазено. Случаите от тази група следват промяната от следващото си отваряне; въведеното в случая се запазва."),
      page,
      undefined,
      65_536,
    )
  })

  app.post("/status/control/preop-documents", context => sensitiveControlAction(
    context,
    body => controlPlane.updatePreopDocuments({
      summaryEnabled: formBoolean(body, "summaryEnabled"),
      // The consent prints from the summary: it cannot be on without it.
      consentEnabled: formBoolean(body, "summaryEnabled") && formBoolean(body, "consentEnabled"),
      layout: isPreopDocumentLayout(body.layout) ? body.layout : "B",
      reason: formText(body, "reason", 10, 1000),
    }),
    locale => localize(locale, "Preop summary and consent settings saved. They apply from the next preop.", "Настройките за предоперативно обобщение и съгласие са запазени. Важат от следващия предоперативен преглед."),
    "preop/documents",
  ))

  app.post("/status/control/consent-template", context => sensitiveControlAction(
    context,
    body => {
      const population = body.population === "PEDIATRIC" ? "PEDIATRIC" : body.population === "ADULT" ? "ADULT" : null
      if (!population) throw new ControlPlaneClientError("INVALID_CONTROL_REQUEST")
      return controlPlane.saveConsentTemplate({
        population,
        title: formText(body, "title", 1, 200),
        body: formText(body, "body", 1, CONSENT_TEXT_MAX_LENGTH),
        reason: formText(body, "reason", 10, 1000),
      })
    },
    locale => localize(locale, "Consent text saved as a new version. Sheets printed from now on carry it; earlier sheets keep theirs.", "Текстът на съгласието е запазен като нова версия. Листовете, отпечатани отсега нататък, го съдържат; по-ранните запазват своята."),
    "preop/documents",
    undefined,
    // 100,000 Bulgarian characters are about 600 KB in a form body (each letter is six bytes once encoded).
    CONSENT_FORM_MAX_BYTES,
  ))

  app.post("/status/control/external-ai/policy", context => sensitiveControlAction(
    context,
    body => controlPlane.setExternalAiPolicy({
      externalAiEnabled: formBoolean(body, "externalAiEnabled"),
      reason: formText(body, "reason", 10, 1000),
    }),
    locale => localize(locale, "External AI setting saved.", "Настройката за външен ИИ е запазена."),
    "ai",
  ))

  app.post("/status/control/external-ai/credential", context => sensitiveControlAction(
    context,
    body => controlPlane.replaceExternalAiCredential({
      credential: formText(body, "credential", 1, 4096),
      reason: formText(body, "reason", 10, 1000),
    }),
    locale => localize(locale, "Mistral key replaced. Status does not show or keep it.", "API ключът за Mistral е заменен. Status не го показва и не го пази."),
    "ai",
  ))

  app.post("/status/control/external-ai/credential/remove", context => sensitiveControlAction(
    context,
    body => {
      if (body.confirmation !== "REMOVE-MISTRAL-CREDENTIAL") {
        throw new ControlPlaneClientError("INVALID_CONTROL_REQUEST")
      }
      return controlPlane.removeExternalAiCredential(formText(body, "reason", 10, 1000))
    },
    locale => localize(locale, "Mistral key removed.", "API ключът за Mistral е премахнат."),
    "ai",
  ))

  app.post("/status/control/external-ai/models", context => sensitiveControlAction(
    context,
    body => {
      // The private API accepts only its pinned list; this only keeps
      // anything that is not a model name from being forwarded at all.
      const advisorModel = typeof body.advisorModel === "string" ? body.advisorModel.trim() : ""
      const visionModel = typeof body.visionModel === "string" ? body.visionModel.trim() : ""
      if (!/^[a-z0-9][a-z0-9.-]{0,63}$/.test(advisorModel) || !/^[a-z0-9][a-z0-9.-]{0,63}$/.test(visionModel)) {
        throw new ControlPlaneClientError("INVALID_CONTROL_REQUEST")
      }
      return controlPlane.setExternalAiModels({ advisorModel, visionModel, reason: formText(body, "reason", 10, 1000) })
    },
    locale => localize(locale, "AI models saved. The next AI request uses them.", "ИИ моделите са запазени. Следващата заявка към ИИ ги използва."),
    "ai",
  ))

  // The lab scan's local names and note (1.9.1): save, or test on a photo with
  // the form as it stands. One form, so a test never loses what was typed. Both
  // need the administrator password: a test sends the photo to the AI provider.
  const labScanAction = async (context: Context, mode: "save" | "test") => {
    const locale = currentLocale(context)
    if (!sameOrigin(context.req.raw)) return context.text(localize(locale, "Forbidden", "Забранено"), 403)
    const session = passwordAccountSession(context)
    if (session === "missing") return context.html(renderLogin(null, Boolean(db.getAuth()), locale))
    if (session === "recovery") {
      return context.html(await controlHtml(locale, localize(
        locale,
        "These settings need a sign-in with the administrator password; a console recovery session cannot authorise them.",
        "Тези настройки изискват вход с администраторската парола; сесия за възстановяване от конзолата не може да ги разрешава.",
      ), undefined, "ai"), 403)
    }
    const page = (error: string | undefined, notice: string | undefined, draft?: LabScanDraft) =>
      controlHtml(locale, error, notice, "ai", undefined, undefined, undefined, undefined, undefined, undefined, draft)
    const contentLength = Number(context.req.header("content-length") ?? "0")
    if (!Number.isFinite(contentLength) || contentLength > LAB_SCAN_FORM_MAX_BYTES) {
      return context.html(await page(localize(locale, "The photo must be up to 10 MB.", "Снимката трябва да е до 10 MB."), undefined), 413)
    }
    const parsed = await context.req.parseBody().catch(() => null)
    const body = isRecord(parsed) ? parsed : null
    if (!body || typeof body.password !== "string") {
      return context.html(await page(controlPlaneMessage("INVALID_CONTROL_REQUEST", locale), undefined), 400)
    }
    const draft: LabScanDraft = {
      aliasesText: typeof body.aliases === "string" ? body.aliases.slice(0, 60_000) : "",
      instructions: typeof body.instructions === "string" ? body.instructions.slice(0, 5_000) : "",
    }
    try {
      await auth.reauthenticatePassword(getCookie(context, COOKIE_NAME), body.password)
    } catch (error) {
      const rateLimited = error instanceof AuthError && error.code === "RATE_LIMITED"
      return context.html(await page(rateLimited
        ? localize(locale, "Too many confirmation attempts. Next attempt possible in 15 minutes.", "Твърде много опити за потвърждение. Следващ опит — след 15 минути.")
        : localize(locale, "The administrator password was not accepted. Nothing was changed.", "Администраторската парола не беше приета. Нищо не е променено."), undefined, draft), rateLimited ? 429 : 401)
    }
    try {
      const view = (await controlPlane.get()).externalAi.labScan
      if (!view) throw new ControlPlaneClientError("CONTROL_INVALID_RESPONSE")
      const { aliases, problems } = parseAliasLines(draft.aliasesText, view.libraryNames, view.limits.printed)
      if (problems.length > 0 || aliases.length > view.limits.aliases || draft.instructions.trim().length > view.limits.instructions) {
        const tooMany = aliases.length > view.limits.aliases
          ? localize(locale, `At most ${view.limits.aliases} names.`, `Най-много ${view.limits.aliases} имена.`)
          : draft.instructions.trim().length > view.limits.instructions
            ? localize(locale, `The notes are longer than ${view.limits.instructions} characters.`, `Указанията са по-дълги от ${view.limits.instructions} знака.`)
            : undefined
        return context.html(await page(tooMany, undefined, { ...draft, problems }), 400)
      }
      if (mode === "save") {
        await controlPlane.setLabScanSettings({ aliases, instructions: draft.instructions.trim(), reason: formText(body, "reason", 10, 1000) })
        return context.html(await page(undefined, localize(locale,
          "Lab-scan names and notes saved. The next lab scan uses them.",
          "Имената и указанията за разчитане са запазени. Следващото разчитане ги използва.")))
      }
      const image = body.image
      if (!(image instanceof File) || image.size === 0) {
        return context.html(await page(localize(locale, "No photo chosen for the test.", "Не е избрана снимка за пробата."), undefined, draft), 400)
      }
      if (image.size > LAB_SCAN_IMAGE_MAX_BYTES || !(LAB_SCAN_IMAGE_TYPES as readonly string[]).includes(image.type)) {
        return context.html(await page(localize(locale, "The photo must be a JPEG, PNG or WebP of up to 10 MB.", "Снимката трябва да е JPEG, PNG или WebP до 10 MB."), undefined, draft), 400)
      }
      const test = await controlPlane.testLabScan({
        aliases,
        instructions: draft.instructions.trim(),
        imageBase64: Buffer.from(await image.arrayBuffer()).toString("base64"),
        mimeType: image.type,
      })
      return context.html(await page(undefined, undefined, { ...draft, test }))
    } catch (error) {
      const code = error instanceof ControlPlaneClientError ? error.code : "HOSPITAL_CONTROL_FAILED"
      return context.html(await page(controlPlaneMessage(code, locale), undefined, draft), controlErrorStatus(code))
    }
  }
  app.post(LAB_SCAN_SAVE_PATH, context => labScanAction(context, "save"))
  app.post(LAB_SCAN_TEST_PATH, context => labScanAction(context, "test"))

  app.post("/status/control/patient-identifier", context => sensitiveControlAction(
    context,
    body => controlPlane.setPatientIdentifierPolicy({
      egnPermitted: formBoolean(body, "egnPermitted"),
      admissionNumberVisible: formBoolean(body, "admissionNumberVisible"),
      reason: formText(body, "reason", 10, 1000),
    }),
    locale => localize(locale, "The national-identifier (ЕГН) policy was saved and audited.", "Настройката за ЕГН е запазена и записана в одитния журнал."),
    "identity",
  ))

  app.post("/status/control/ehr-transport/policy", context => sensitiveControlAction(
    context,
    body => {
      // An empty selection means "no transport" (the adapter disabled), not
      // a fourth enum value -- EhrImportTransport has none for that state.
      const raw = typeof body.transport === "string" ? body.transport.trim() : ""
      const transport = raw === "" ? null : raw
      // HL7 v2 is not accepted. The option is shown disabled in the form so
      // its absence reads as "not yet" rather than as an oversight, but a
      // disabled option is a hint and not a boundary: a hand-posted form would
      // sail past it, and the private API refuses the value anyway.
      if (transport !== null && transport !== "FOLDER" && transport !== "FHIR") {
        throw new ControlPlaneClientError("INVALID_CONTROL_REQUEST")
      }
      return controlPlane.setEhrTransportPolicy({
        transport,
        reason: formText(body, "reason", 10, 1000),
      })
    },
    locale => localize(locale, "EHR import connection saved.", "Каналът за импорт от БИС е запазен."),
    "ehr",
  ))

  app.post("/status/control/ehr-transport/folder-requests", context => sensitiveControlAction(
    context,
    body => controlPlane.setEhrFolderRequests({
      enabled: formBoolean(body, "enabled"),
      reason: formText(body, "reason", 10, 1000),
    }),
    locale => localize(locale,
      "Hospital system request setting saved. It applies to the next patient lookup.",
      "Настройката за заявки към болничната система е запазена. Прилага се при следващото търсене на пациент."),
    "ehr",
  ))

  app.post("/status/control/ehr-transport/retention", context => sensitiveControlAction(
    context,
    body => {
      const raw = typeof body.days === "string" ? body.days.trim() : ""
      if (!/^\d{1,2}$/.test(raw) || Number(raw) < 1 || Number(raw) > 14) {
        throw new ControlPlaneClientError("INVALID_CONTROL_REQUEST")
      }
      return controlPlane.setEhrStagingRetention({ days: Number(raw), reason: formText(body, "reason", 10, 1000) })
    },
    locale => localize(locale, "Import retention saved. The next daily clean-up applies it.", "Срокът за пазене на импортираните данни е запазен. Прилага се при следващото ежедневно почистване."),
    "ehr",
  ))

  // "Check a file" (1.5.0): the inbox's own reader run on a sample the
  // hospital system's team produced, with nothing staged. It changes nothing,
  // so it asks for a signed-in administrator rather than the password again;
  // and it takes a real file, so it is not held to the 16 KB of a settings form.
  app.post("/status/control/ehr-transport/check-file", async context => {
    const locale = currentLocale(context)
    if (!sameOrigin(context.req.raw)) return context.text(localize(locale, "Forbidden", "Забранено"), 403)
    const session = passwordAccountSession(context)
    if (session === "missing") return context.html(renderLogin(null, Boolean(db.getAuth()), locale))
    if (session === "recovery") {
      return context.html(await controlHtml(locale, localize(
        locale,
        "These settings need a sign-in with the administrator password; a console recovery session cannot authorise them.",
        "Тези настройки изискват вход с администраторската парола; сесия за възстановяване от конзолата не може да ги разрешава.",
      ), undefined, "ehr"), 403)
    }
    const tooBig = localize(locale, "The file must be up to 1 MB.", "Файлът трябва да е до 1 MB.")
    const contentLength = Number(context.req.header("content-length") ?? "0")
    if (!Number.isFinite(contentLength) || contentLength > EHR_CHECK_FILE_MAX_BYTES + 65_536) {
      return context.html(await controlHtml(locale, tooBig, undefined, "ehr"), 413)
    }
    const body = await context.req.parseBody().catch(() => null)
    const upload = isRecord(body) ? body.file : null
    const content = upload instanceof File ? await upload.text() : typeof body?.content === "string" ? body.content : ""
    const name = upload instanceof File && upload.name ? upload.name : undefined
    if (!content.trim()) {
      return context.html(await controlHtml(locale, localize(locale, "No file chosen to check.", "Не е избран файл за проверка."), undefined, "ehr"), 400)
    }
    if (Buffer.byteLength(content, "utf8") > EHR_CHECK_FILE_MAX_BYTES) return context.html(await controlHtml(locale, tooBig, undefined, "ehr"), 413)
    try {
      const check = await controlPlane.checkEhrFile({ content, ...(name ? { file: name.slice(0, 200) } : {}) })
      return context.html(await controlHtml(locale, undefined, undefined, "ehr", undefined, undefined, check))
    } catch (error) {
      const code = error instanceof ControlPlaneClientError ? error.code : "HOSPITAL_CONTROL_FAILED"
      return context.html(await controlHtml(locale, controlPlaneMessage(code, locale), undefined, "ehr"), controlErrorStatus(code))
    }
  })

  app.post("/status/control/ehr-transport/discover", context => sensitiveControlAction(
    context,
    body => {
      const raw = typeof body.identifier === "string" ? body.identifier.trim() : ""
      return controlPlane.discoverEhrTransport(raw === "" ? {} : { identifier: raw })
    },
    (locale, result) => {
      // The numberings are the answer. Listed rather than chosen for the
      // operator: which of three is the admission number is theirs to say.
      if (result.identifierSystems.length > 0) {
        return localize(locale,
          `This server returned: ${result.identifierSystems.join(", ")}. The numbering the record numbers use is chosen from the list in the field below.`,`Сървърът върна: ${result.identifierSystems.join(", ")}. Номерацията на ИЗ се избира от списъка в полето по-долу.`)
      }
      if (result.patientFound === false) {
        return localize(locale,
          "The server answered but found no patient with that number. The numberings show only on a real record.",
          "Сървърът отговори, но не намери пациент с този номер. Номерациите се виждат само от реален запис.")
      }
      return localize(locale,
        "The server answered. A real record number above shows which numberings it uses.",
        "Сървърът отговори. Реален номер на ИЗ по-горе показва кои номерации използва.")
    },
    "ehr",
    result => result.identifierSystems,
  ))

  app.post("/status/control/ehr-transport/endpoint", context => sensitiveControlAction(
    context,
    body => {
      // Blank means "not configured", not an empty string. A stored empty
      // endpoint would satisfy every presence check and fail at the point of
      // use, which is the failure the readiness gate exists to prevent.
      const optional = (field: string) => {
        const raw = typeof body[field] === "string" ? (body[field] as string).trim() : ""
        return raw === "" ? null : raw
      }
      const authMode = typeof body.authMode === "string" ? body.authMode.trim() : ""
      if (authMode !== "STATIC_BEARER" && authMode !== "OAUTH2_CLIENT_CREDENTIALS") {
        throw new ControlPlaneClientError("INVALID_CONTROL_REQUEST")
      }
      return controlPlane.setEhrTransportEndpoint({
        endpoint: optional("endpoint"),
        authMode,
        tokenUrl: optional("tokenUrl"),
        clientId: optional("clientId"),
        scope: optional("scope"),
        reason: formText(body, "reason", 10, 1000),
      })
    },
    locale => localize(locale,
      "EHR address saved. The stored access details were cleared: they belong to the setup they were issued for.",
      "Адресът на БИС е запазен. Запазените данни за достъп са изтрити: те важат само за настройката, за която са издадени."),
    "ehr",
  ))

  app.post("/status/control/ehr-transport/identifier-systems", context => sensitiveControlAction(
    context,
    body => {
      // A field left out of the form is left alone; a field present and blank
      // clears that numbering. The two are different acts and the form
      // distinguishes them with a checkbox, because clearing returns matches
      // to unverified and should never happen by omission.
      const chosen = (field: string, clearField: string) => {
        if (body[clearField] === "on") return null
        const raw = typeof body[field] === "string" ? (body[field] as string).trim() : ""
        return raw === "" ? undefined : raw
      }
      const recordNumberSystem = chosen("recordNumberSystem", "clearRecordNumberSystem")
      const nationalIdentifierSystem = chosen("nationalIdentifierSystem", "clearNationalIdentifierSystem")
      if (recordNumberSystem === undefined && nationalIdentifierSystem === undefined) {
        throw new ControlPlaneClientError("INVALID_CONTROL_REQUEST")
      }
      return controlPlane.setEhrIdentifierSystems({
        ...(recordNumberSystem !== undefined ? { recordNumberSystem } : {}),
        ...(nationalIdentifierSystem !== undefined ? { nationalIdentifierSystem } : {}),
        reason: formText(body, "reason", 10, 1000),
      })
    },
    locale => localize(locale,
      "Numbering saved. Patient matches are checked against it from now on.",
      "Номерацията е запазена. Пациентите се проверяват спрямо нея оттук нататък."),
    "ehr",
  ))

  app.post("/status/control/ehr-transport/credential", context => sensitiveControlAction(
    context,
    body => controlPlane.replaceEhrTransportCredential({
      credential: formText(body, "credential", 1, 4096),
      reason: formText(body, "reason", 10, 1000),
    }),
    locale => localize(locale, "EHR access details replaced. Status does not show or keep them.", "Данните за достъп до БИС са заменени. Status не ги показва и не ги пази."),
    "ehr",
  ))

  // The unit indicators' thresholds and names switch (10.0.0), behind the
  // password with a reason.
  app.post("/status/control/indicators", context => sensitiveControlAction(
    context,
    async body => {
      const view = (await controlPlane.get()).indicators
      if (!view) throw new ControlPlaneClientError("INVALID_CONTROL_REQUEST")
      return controlPlane.updateIndicators(indicatorsUpdateFromForm(view, body, formText(body, "reason", 10, 1000)))
    },
    locale => localize(locale, "Indicator settings saved. Cases are counted by them from the next opening of the indicators.", "Настройките на индикаторите са запазени. Случаите се отчитат по тях от следващото отваряне на индикаторите."),
    "indicators",
  ))

  // SPS (10.2.0): the switches, the vitals limits
  // and the dantrolene vials in stock, behind the password with a reason.
  app.post("/status/control/intraop", context => sensitiveControlAction(
    context,
    async body => {
      const view = (await controlPlane.get()).intraopAutomation
      if (!view) throw new ControlPlaneClientError("INVALID_CONTROL_REQUEST")
      return controlPlane.updateIntraopAutomation(intraopUpdateFromForm(view, body, formText(body, "reason", 10, 1000)))
    },
    locale => localize(locale, "SPS settings saved. Open records apply them on their next opening.", "Настройките на SPS са запазени. Отворените записи ги прилагат при следващото отваряне."),
    "intraop",
  ))

  // Quick login (10.15.0): the policy, then the tablets. A new or renewed tablet's one-time code is in the answer
  // and shown once, in the notice; it is never in the page afterwards.
  app.post("/status/control/quick-login", context => sensitiveControlAction(
    context,
    async body => {
      const view = (await controlPlane.get()).quickLogin
      if (!view) throw new ControlPlaneClientError("INVALID_CONTROL_REQUEST")
      return controlPlane.setQuickLoginPolicy(quickLoginPolicyFromForm(view, body, formText(body, "reason", 10, 1000)))
    },
    locale => localize(locale, "Quick login settings saved.", "Настройките на бързия вход са запазени."),
    "quick-login",
  ))
  app.post("/status/control/quick-login/tablets", context => sensitiveControlAction(
    context,
    async body => {
      formText(body, "reason", 10, 1000)
      return controlPlane.changeQuickLoginTablet(quickLoginTabletChangeFromForm(body))
    },
    (locale, pairing) => pairing
      ? localize(locale, `Tablet "${pairing.name}": code to type on the tablet within 30 minutes, shown only now: ${pairing.pairingCode.slice(0, 4)}-${pairing.pairingCode.slice(4)}`, `Таблет „${pairing.name}“: код за въвеждане на таблета до 30 минути, показва се само сега: ${pairing.pairingCode.slice(0, 4)}-${pairing.pairingCode.slice(4)}`)
      : localize(locale, "Tablet change saved.", "Промяната на таблета е запазена."),
    "quick-login/tablets",
  ))
  app.post("/status/control/editing-cues", context => sensitiveControlAction(
    context,
    body => controlPlane.setCaseActivity({ enabled: formBoolean(body, "enabled"), reason: formText(body, "reason", 10, 1000) }),
    locale => localize(locale, "Setting saved. Open records apply it within a minute.", "Настройката е запазена. Отворените записи я прилагат до минута."),
    "editing-cues",
  ))

  // The Unusual readings tab saves the limits and the cases a band needs, over the settings already in force.
  app.post("/status/control/intraop/readings", context => sensitiveControlAction(
    context,
    async body => {
      const view = (await controlPlane.get()).intraopAutomation
      if (!view) throw new ControlPlaneClientError("INVALID_CONTROL_REQUEST")
      return controlPlane.updateIntraopAutomation(readingsUpdateFromForm(view, body, formText(body, "reason", 10, 1000)))
    },
    locale => localize(locale, "Limits saved. Open records apply them on their next opening.", "Границите са запазени. Отворените записи ги прилагат при следващото отваряне."),
    "intraop/readings",
  ))

  // The operating theatres' switch (10.0.0): a decision for the whole site,
  // behind the password with a reason.
  app.post("/status/control/operating-theatres/policy", context => sensitiveControlAction(
    context,
    body => controlPlane.changeOperatingTheatres({ action: "policy", enabled: body.enabled === "true", reason: formText(body, "reason", 10, 1000) }),
    locale => localize(locale, "Operating theatres setting saved. The apps follow it from their next load.", "Настройката за операционните зали е запазена. Приложенията я следват при следващото си зареждане."),
    "theatres",
  ))

  // The theatres themselves: named and ordered in a sitting, audited.
  app.post("/status/control/operating-theatres", context => bulkControlAction(
    context,
    body => controlPlane.changeOperatingTheatres(theatreListChangeFromForm(body)),
    locale => localize(locale, "Saved. Cases already started keep their theatre's name.", "Запазено. Започналите случаи запазват името на залата си."),
    "theatres",
  ))

  // A drug group's or one drug's colour (10.0.0). Presentation set many at a
  // sitting, like a code mapping: audited, not password-gated per change.
  app.post("/status/control/drug-colors", context => bulkControlAction(
    context,
    async body => {
      const view = await controlPlane.get()
      await controlPlane.updateDrugColor(drugColorUpdateFromForm(view.drugColors, body))
    },
    locale => localize(locale, "Colour saved. The web and the phone show it from their next load of the drug list; every case, earlier ones too, is drawn in the current colours.", "Цветът е запазен. Уеб и телефонът го показват при следващото зареждане на списъка с медикаменти; всички случаи, и по-ранните, се показват в текущите цветове."),
    "drug-colors",
  ))

  app.post("/status/control/ehr-lab-codes/map", context => bulkControlAction(
    context,
    body => controlPlane.mapEhrLabCode({
      system: formText(body, "system", 0, 512),
      code: formText(body, "code", 1, 512),
      test: formText(body, "test", 1, 200),
      // Blank means "read the unit from each result", which is the ordinary
      // case. Only a feed that sends no units at all needs this filled in.
      assumedUnit: formText(body, "assumedUnit", 0, 64) || null,
    }),
    locale => localize(locale, "Laboratory code mapped.", "Лабораторният код е съпоставен."),
    "codes",
  ))

  app.post("/status/control/ehr-lab-codes/unmap", context => bulkControlAction(
    context,
    body => controlPlane.unmapEhrLabCode({
      system: formText(body, "system", 0, 512),
      code: formText(body, "code", 1, 512),
    }),
    locale => localize(locale, "Mapping removed. The code is back in the list awaiting mapping.", "Съпоставянето е премахнато. Кодът се връща в списъка, който чака съпоставяне."),
    "codes",
  ))

  app.post("/status/control/ehr-vital-codes/map", context => bulkControlAction(
    context,
    body => controlPlane.mapEhrVitalCode({
      system: formText(body, "system", 0, 512),
      code: formText(body, "code", 1, 512),
      field: formText(body, "field", 1, 64),
    }),
    locale => localize(locale, "Vital-sign code mapped.", "Кодът за жизнен показател е съпоставен."),
    "codes",
  ))

  app.post("/status/control/ehr-vital-codes/unmap", context => bulkControlAction(
    context,
    body => controlPlane.unmapEhrVitalCode({
      system: formText(body, "system", 0, 512),
      code: formText(body, "code", 1, 512),
    }),
    locale => localize(locale, "Vital-sign mapping removed. The code is back in the list awaiting mapping.", "Съпоставянето на жизнения показател е премахнато. Кодът се връща в списъка, който чака съпоставяне."),
    "codes",
  ))

  app.post("/status/control/ehr-medication-codes/map", context => bulkControlAction(
    context,
    body => controlPlane.mapEhrMedicationCode({
      system: formText(body, "system", 0, 512),
      code: formText(body, "code", 1, 512),
      catalogId: formCatalogId(formText(body, "catalogId", 1, 80)),
    }),
    locale => localize(locale, "Medication code mapped. Future imports propose the chosen LOSPOR drug.", "Кодът на медикамента е съпоставен. При бъдещи импорти избраният медикамент от LOSPOR се предлага автоматично."),
    "codes",
  ))

  app.post("/status/control/ehr-medication-codes/unmap", context => bulkControlAction(
    context,
    body => controlPlane.unmapEhrMedicationCode({
      system: formText(body, "system", 0, 512),
      code: formText(body, "code", 1, 512),
    }),
    locale => localize(locale, "Medication mapping removed. Existing cases are unchanged.", "Съпоставянето на медикамента е премахнато. Съществуващите случаи не се променят."),
    "codes",
  ))
  app.post("/status/control/ehr-code-systems/answer", context => bulkControlAction(
    context,
    body => {
      // Blank takes the answer back; anything else must be one of the lists.
      const raw = formText(body, "list", 0, 32)
      if (raw !== "" && !EHR_CODE_LIST_ANSWERS.includes(raw as EhrCodeListAnswer)) {
        throw new ControlPlaneClientError("INVALID_CONTROL_REQUEST")
      }
      return controlPlane.answerEhrCodeSystem({
        system: formText(body, "system", 1, 2048),
        list: raw === "" ? null : raw as EhrCodeListAnswer,
      })
    },
    locale => localize(locale, "Address named. Its codes are read that way from the next import.", "Адресът е посочен. Кодовете от него се четат така от следващия импорт."),
    "codes",
  ))

  app.post("/status/control/ehr-transport/credential/remove", context => sensitiveControlAction(
    context,
    body => {
      if (body.confirmation !== "REMOVE-EHR-TRANSPORT-CREDENTIAL") {
        throw new ControlPlaneClientError("INVALID_CONTROL_REQUEST")
      }
      return controlPlane.removeEhrTransportCredential(formText(body, "reason", 10, 1000))
    },
    locale => localize(locale, "EHR access details removed.", "Данните за достъп до БИС са премахнати."),
    "ehr",
  ))

  // ── governed terminology generations ─────────────────────────────────────
  //
  // The browser sends only one fixed action and, for import/resume, one direct
  // directory label. It cannot select a path, command, manifest, database,
  // image or source URL. The root host agent derives the packaged operation,
  // shares the backup/update maintenance lock, and projects only bounded
  // provenance back into Status.

  const terminologyPage = async (
    locale: StatusLocale,
    kind: "password" | "recovery",
    extra: { notice?: string; error?: string } = {},
  ) => {
    const [state, agent, installation] = await Promise.all([
      readTerminologyAgentSignal(config.updateStateDir, now()),
      readAgentSignal(config.updateStateDir, now()),
      readAgentInstallationSignal(config.updateStateDir, now()),
    ])
    const agentFresh = agent !== null && now() - Date.parse(agent.observedAt) <= 10 * 60_000
    const terminologyFresh = state !== null && now() - Date.parse(state.observedAt) <= 10 * 60_000
    const agentMode = installation?.mode === "console-only" ? "console-only" as const
      : agentFresh ? "healthy" as const
        : installation?.mode === "agent" || agent !== null ? "failed" as const
          : "unconfigured" as const
    const blockedPhase = state !== null
      && ["accepted", "working", "needs-operator"].includes(state.phase)
    const packages = await readTerminologyPackagesSignal(config.updateStateDir, now())
    return renderTerminology({
      state,
      packages: packages?.packages ?? [],
      agentMode,
      recoverySession: kind === "recovery",
      mayManage: kind === "password" && agentMode === "healthy" && terminologyFresh && !blockedPhase,
      ...extra,
    }, locale, kind)
  }

  app.get("/status/terminology", async context => {
    const locale = currentLocale(context)
    const kind = auth.validateSessionKind(getCookie(context, COOKIE_NAME))
    if (!kind) return context.html(renderLogin(null, Boolean(db.getAuth()), locale))
    return context.html(await terminologyPage(locale, kind))
  })

  app.post("/status/terminology/actions", async context => {
    const locale = currentLocale(context)
    if (!sameOrigin(context.req.raw)) return context.text(localize(locale, "Forbidden", "Забранено"), 403)
    const sessionToken = getCookie(context, COOKIE_NAME)
    const kind = auth.validateSessionKind(sessionToken)
    if (!kind) return context.html(renderLogin(null, Boolean(db.getAuth()), locale))
    if (kind !== "password") {
      return context.html(await terminologyPage(locale, kind, {
        error: localize(
          locale,
          "Console-recovery sessions cannot change terminology. Nothing was requested.",
          "Сесия с токен за възстановяване не може да променя терминологията. Не е подадена заявка.",
        ),
      }), 403)
    }
    const contentLength = Number(context.req.header("content-length") ?? "0")
    if (!Number.isFinite(contentLength) || contentLength > 4096) {
      return context.html(await terminologyPage(locale, kind, {
        error: localize(locale, "The terminology request is invalid.", "Заявката за терминология е невалидна."),
      }), 400)
    }
    const parsed = await context.req.parseBody().catch(() => null)
    const body = isRecord(parsed) ? parsed : null
    const action = body?.action
    if (!body || typeof body.password !== "string"
      || !["import", "resume", "rollback", "finalize"].includes(String(action))) {
      return context.html(await terminologyPage(locale, kind, {
        error: localize(locale, "The terminology request is invalid.", "Заявката за терминология е невалидна."),
      }), 400)
    }
    const terminologyAction = action as "import" | "resume" | "rollback" | "finalize"
    const expectedConfirmation = {
      import: "STOP-CLINICAL-SERVICES",
      resume: "STOP-CLINICAL-SERVICES",
      rollback: "ROLLBACK-TERMINOLOGY",
      finalize: "DELETE-ROLLBACK-GENERATION",
    }[terminologyAction]
    const needsPackage = terminologyAction === "import" || terminologyAction === "resume"
    const packageDirectory = needsPackage && typeof body.packageDirectory === "string"
      ? body.packageDirectory.trim() : null
    if (body.confirmation !== expectedConfirmation
      || (needsPackage && (!packageDirectory
        || !/^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/.test(packageDirectory)))
      || (!needsPackage && body.packageDirectory !== undefined)) {
      return context.html(await terminologyPage(locale, kind, {
        error: localize(
          locale,
          "The required confirmation or package directory is invalid. Nothing was requested.",
          "Задължителното потвърждение или името на папката са невалидни. Не е подадена заявка.",
        ),
      }), 400)
    }

    const currentState = await readTerminologyAgentSignal(config.updateStateDir, now())
    const [agent, installation] = await Promise.all([
      readAgentSignal(config.updateStateDir, now()),
      readAgentInstallationSignal(config.updateStateDir, now()),
    ])
    const agentFresh = agent !== null && now() - Date.parse(agent.observedAt) <= 10 * 60_000
    const terminologyFresh = currentState !== null
      && now() - Date.parse(currentState.observedAt) <= 10 * 60_000
    const eligible = installation?.mode !== "console-only" && agentFresh && terminologyFresh
      && !["accepted", "working", "needs-operator"].includes(currentState?.phase ?? "needs-operator")
      && (terminologyAction !== "resume" || currentState?.pendingPhase !== undefined)
      && (terminologyAction !== "import" || currentState?.pendingPhase === undefined)
      && (!["rollback", "finalize"].includes(terminologyAction) || currentState?.rollbackAvailable === true)
    if (!eligible) {
      return context.html(await terminologyPage(locale, kind, {
        error: localize(
          locale,
          "The server does not offer that terminology operation at the moment. Nothing was requested.",
          "Сървърът в момента не предлага тази операция с терминологията. Не е подадена заявка.",
        ),
      }), 409)
    }
    try {
      await auth.reauthenticatePassword(sessionToken, body.password)
    } catch (error) {
      const rateLimited = error instanceof AuthError && error.code === "RATE_LIMITED"
      return context.html(await terminologyPage(locale, kind, {
        error: rateLimited
          ? localize(locale, "Too many confirmation attempts. Next attempt possible in 15 minutes.", "Твърде много опити за потвърждение. Следващ опит — след 15 минути.")
          : localize(locale, "The administrator password was not accepted. Nothing was requested.", "Администраторската парола не беше приета. Не е подадена заявка."),
      }), rateLimited ? 429 : 401)
    }
    const administrator = auth.statusSessionPrincipal(sessionToken)
    if (!administrator || administrator.kind !== "password") {
      return context.html(await terminologyPage(locale, kind, {
        error: localize(locale, "The administrator identity is unavailable. Nothing was requested.", "Администраторът не може да бъде определен. Не е подадена заявка."),
      }), 409)
    }
    const requestId = newRequestId()
    const outcome = await submitTerminologyRequest(config.updateRequestsDir, {
      requestId,
      action: terminologyAction,
      packageDirectory,
      operatorRef: `status-operator-${sha256(administrator.email).slice(0, 16)}`,
    }, now()).catch(error => maintenanceRequestFailed(requestId, error))
    if (outcome !== "submitted") {
      const message = outcome === "already-pending"
        ? localize(locale, "A terminology operation is already waiting on the host. Nothing replaced it.", "На сървъра вече чака операция с терминологията. Тя не е заменена.")
        : localize(locale, "The terminology request could not be recorded. Nothing was changed.", "Заявката за терминология не можа да бъде записана. Нищо не е променено.")
      return context.html(await terminologyPage(locale, kind, { error: message }), outcome === "already-pending" ? 409 : 500)
    }
    db.insertEvent({
      id: requestId,
      producer: "status-terminology",
      occurredAt: now(),
      code: `STATUS_TERMINOLOGY_${terminologyAction.toUpperCase()}_REQUESTED`,
      severity: "info",
      message: "A governed terminology operation was requested",
      facts: {},
    })
    return context.redirect("/status/terminology", 303)
  })

  // ── maintenance: backup now, restore drill, site settings ──────────────────
  //
  // Same shape as terminology: the browser sends a fixed action confirmed with
  // the administrator password. A settings change is previewed first, and the
  // confirmation is bound to this session and to the exact proposal. The root
  // host agent checks every request again and does the work.

  /** The pseudonymous reference a password session's requests carry. */
  const operatorRefOf = (sessionToken: string | undefined): string | null => {
    const administrator = auth.statusSessionPrincipal(sessionToken)
    return administrator?.kind === "password" ? `status-operator-${sha256(administrator.email).slice(0, 16)}` : null
  }

  const maintenanceView = async (
    kind: "password" | "recovery",
    { sessionToken, ...extra }: { notice?: string; error?: string; sessionToken?: string } = {},
  ): Promise<MaintenanceView> => {
    const [state, settings, offhost, hostOs, supportBundle, agent, installation, escrowOffer, hostClock, certificate] = await Promise.all([
      readMaintenanceAgentSignal(config.updateStateDir, now()),
      readSiteConfigSignal(config.updateStateDir),
      readOffhostSignal(config.updateStateDir, now()),
      readHostOsSignal(config.updateStateDir, now()),
      readSupportBundle(config.updateStateDir),
      readAgentSignal(config.updateStateDir, now()),
      readAgentInstallationSignal(config.updateStateDir, now()),
      readSecretsEscrowOffer(config.updateStateDir, now()),
      readHostClockSignal(config.updateStateDir, now()),
      readCertificateSignal(config.updateStateDir),
    ])
    const agentFresh = agent !== null && now() - Date.parse(agent.observedAt) <= 10 * 60_000
    const agentMode = installation?.mode === "console-only" ? "console-only" as const
      : agentFresh ? "healthy" as const
        : installation?.mode === "agent" || agent !== null ? "failed" as const
          : "unconfigured" as const
    const idle = state !== null && !["accepted", "working", "needs-operator"].includes(state.phase)
    return {
      agentMode,
      state,
      settings,
      offhost,
      hostOs,
      supportBundle,
      hostClock,
      certificate,
      serverNowMs: now(),
      secretsEscrow: {
        offer: escrowOffer,
        mine: escrowOffer !== null && escrowOffer.operatorRef === operatorRefOf(sessionToken),
        statusOpenToAllPrivate: networkListsState(settings)?.statusOpenToAllPrivate !== false,
      },
      recoverySession: kind === "recovery",
      mayManage: kind === "password" && agentMode === "healthy" && idle,
      ...extra,
    }
  }
  // A form answers on its own address (/status/maintenance/escrow,
  // /status/maintenance/settings/preview, ...). The page it answers with is the
  // one the form is on, so the operator stays where they were (1.23.0).
  const maintenancePage = async (
    locale: StatusLocale,
    kind: "password" | "recovery",
    extra: { notice?: string; error?: string; sessionToken?: string } = {},
    section?: string,
  ) => {
    // A server update refused on the Updates page is answered there.
    if (!section && ui().path === "/status/release") return renderRelease(await releaseView(locale, { error: extra.error }), locale, kind)
    const slug = section ?? maintenanceSectionOf(ui().path)
    const view = await maintenanceView(kind, extra)
    return withUi({ ...ui(), path: slug ? `/status/maintenance/${slug}` : ui().path }, () => renderMaintenance(view, locale, kind, slug))
  }

  const maintenanceGet = async (context: Context, section?: string) => {
    const locale = currentLocale(context)
    const sessionToken = getCookie(context, COOKIE_NAME)
    const kind = auth.validateSessionKind(sessionToken)
    if (!kind) return context.html(renderLogin(null, Boolean(db.getAuth()), locale))
    return context.html(await maintenancePage(locale, kind, { sessionToken }, section))
  }

  app.get("/status/maintenance", context => maintenanceGet(context))
  // One address per maintenance section, each written out.
  //
  // Not a :section parameter: /status/maintenance/support-bundle is the
  // download itself, and a pattern that also matched it would hand back a page
  // where a file was expected. Static routes cannot shadow one another.
  //
  // Written as literals rather than a loop so the navigation registry test,
  // which scans this file for registered status paths, can still see them. A
  // route it cannot see is a route nobody is checking.
  app.get("/status/maintenance/backups", context => maintenanceGet(context, "backups"))
  app.get("/status/maintenance/offhost", context => maintenanceGet(context, "offhost"))
  app.get("/status/maintenance/host-os", context => maintenanceGet(context, "host-os"))
  app.get("/status/maintenance/escrow", context => maintenanceGet(context, "escrow"))
  app.get("/status/maintenance/support", context => maintenanceGet(context, "support"))
  app.get("/status/maintenance/rotation", context => maintenanceGet(context, "rotation"))
  app.get("/status/maintenance/settings", context => maintenanceGet(context, "settings"))
  app.get("/status/maintenance/advanced", context => maintenanceGet(context, "advanced"))
  app.get("/status/maintenance/clock", context => maintenanceGet(context, "clock"))
  app.get("/status/maintenance/certificate", context => maintenanceGet(context, "certificate"))

  /** The checks every maintenance POST shares, in order. A string is the refusal. */
  const maintenanceBody = async (
    context: Context,
    locale: StatusLocale,
    kind: "password" | "recovery",
  ): Promise<{ refusal: string; status: 400 | 403 } | { body: Record<string, unknown> }> => {
    if (kind !== "password") {
      return { refusal: await maintenancePage(locale, kind, {
        error: localize(locale, "Console-recovery sessions cannot request maintenance. Nothing was requested.", "Сесия с токен за възстановяване не може да заявява поддръжка. Не е подадена заявка."),
      }), status: 403 as const }
    }
    const contentLength = Number(context.req.header("content-length") ?? "0")
    const parsed = Number.isFinite(contentLength) && contentLength <= 8192
      ? await context.req.parseBody().catch(() => null) : null
    if (!isRecord(parsed)) {
      return { refusal: await maintenancePage(locale, kind, {
        error: localize(locale, "The maintenance request is invalid. Nothing was requested.", "Заявката за поддръжка е невалидна. Не е подадена заявка."),
      }), status: 400 as const }
    }
    return { body: parsed }
  }

  const confirmAdministrator = async (
    sessionToken: string | undefined,
    password: unknown,
    locale: StatusLocale,
  ): Promise<{ operatorRef: string } | { refusal: string; status: 401 | 409 | 429 }> => {
    if (typeof password !== "string") {
      return { refusal: await maintenancePage(locale, "password", {
        error: localize(locale, "The administrator password was not accepted. Nothing was requested.", "Администраторската парола не беше приета. Не е подадена заявка."),
      }), status: 401 }
    }
    try {
      await auth.reauthenticatePassword(sessionToken, password)
    } catch (error) {
      const rateLimited = error instanceof AuthError && error.code === "RATE_LIMITED"
      return { refusal: await maintenancePage(locale, "password", {
        error: rateLimited
          ? localize(locale, "Too many confirmation attempts. Next attempt possible in 15 minutes.", "Твърде много опити за потвърждение. Следващ опит — след 15 минути.")
          : localize(locale, "The administrator password was not accepted. Nothing was requested.", "Администраторската парола не беше приета. Не е подадена заявка."),
      }), status: rateLimited ? 429 : 401 }
    }
    const administrator = auth.statusSessionPrincipal(sessionToken)
    if (!administrator || administrator.kind !== "password") {
      return { refusal: await maintenancePage(locale, "password", {
        error: localize(locale, "The administrator identity is unavailable. Nothing was requested.", "Администраторът не може да бъде определен. Не е подадена заявка."),
      }), status: 409 }
    }
    return { operatorRef: `status-operator-${sha256(administrator.email).slice(0, 16)}` }
  }

  const notOffered = (locale: StatusLocale) => maintenancePage(locale, "password", {
    error: localize(locale, "The host is not offering maintenance right now. The page has been refreshed and nothing was requested.", "Сървърът в момента не предлага поддръжка. Страницата е презаредена и не е подадена заявка."),
  })

  const submitted = (body: Record<string, unknown>) => {
    const values: Record<string, string> = {}
    for (const setting of EDITABLE_SETTINGS) {
      const value = body[setting.key]
      if (typeof value === "string") values[setting.key] = value.trim().replace(/\s+/g, " ")
    }
    return values
  }

  /** The proposal these values make, or the reason there is none. */
  const settingsProposal = async (context: Context, values: Record<string, string>, locale: StatusLocale) => {
    // Each refusal says what is wrong and, for a network list, the exact value to write.
    const invalid = EDITABLE_SETTINGS.flatMap(setting => {
      const value = values[setting.key]
      const problem = value === undefined ? null : settingProblem(setting, value)
      return problem ? [{ setting, problem }] : []
    })
    if (invalid.length > 0) {
      return { error: localize(
        locale,
        `These values are not valid. ${invalid.map(({ setting, problem }) => `${setting.en}: ${problem.en}`).join(" ")} Nothing was requested.`,
        `Тези стойности са невалидни. ${invalid.map(({ setting, problem }) => `${setting.bg}: ${problem.bg}`).join(" ")} Не е подадена заявка.`,
      ) }
    }
    const current = await readSiteConfigSignal(config.updateStateDir)
    // The zone comes from a drop-down: blank, a listed zone, or the zone already
    // held (kept even when the list no longer offers it, so saving other
    // settings never fails on it).
    const zone = values[CLOCK_ZONE_KEY]
    if (zone !== undefined && zone !== "" && !TIME_ZONES.includes(zone) && zone !== current?.settings[CLOCK_ZONE_KEY]?.value) {
      return { error: localize(
        locale,
        "This time zone is not in the list. Nothing was requested.",
        "Тази часова зона не е в списъка. Не е подадена заявка.",
      ) }
    }
    const proposal = current ? buildSettingsProposal(current, values) : null
    if (!current || !proposal) {
      return { error: localize(locale, "The server has reported no settings that can be changed here. Console: sudo losporctl config plan.", "Сървърът не е отчел настройки, които могат да се променят тук. Конзола: sudo losporctl config plan.") }
    }
    // Nobody locks themselves out of this page from this page.
    const statusList = proposal.changes.find(change => change.key === "HOSPITAL_STATUS_ALLOWED_CIDRS")
    if (statusList && !cidrListContains(statusList.after, clientAddress(context.req.raw))) {
      return { error: localize(locale, "The new Status network list leaves out the computer in use, so saving it would lock it out. Nothing was requested.", "Новият списък с мрежи за Status не включва използвания компютър и запазването му би го оставило без достъп. Не е подадена заявка.") }
    }
    return { proposal }
  }

  app.post("/status/maintenance/actions", async context => {
    const locale = currentLocale(context)
    if (!sameOrigin(context.req.raw)) return context.text(localize(locale, "Forbidden", "Забранено"), 403)
    const sessionToken = getCookie(context, COOKIE_NAME)
    const kind = auth.validateSessionKind(sessionToken)
    if (!kind) return context.html(renderLogin(null, Boolean(db.getAuth()), locale))
    const parsed = await maintenanceBody(context, locale, kind)
    if ("refusal" in parsed) return context.html(parsed.refusal, parsed.status)
    const action = parsed.body.action
    if (action !== "backup" && action !== "drill" && action !== "offhost-test" && action !== "offhost-drill" && action !== "offhost-disable"
      && action !== "os-update" && action !== "os-upgrade" && action !== "os-reboot" && action !== "support-bundle" && action !== "rotate-credentials") {
      return context.html(await maintenancePage(locale, kind, {
        error: localize(locale, "The maintenance request is invalid. Nothing was requested.", "Заявката за поддръжка е невалидна. Не е подадена заявка."),
      }), 400)
    }
    const section: string = MAINTENANCE_ACTION_SECTION[action]
    // Rotation signs everyone out of the clinical apps, so it needs the literal
    // confirmation as well as the password.
    if (action === "rotate-credentials" && parsed.body.confirmation !== "ROTATE-CREDENTIALS") {
      return context.html(await maintenancePage(locale, kind, {
        error: localize(locale, "Rotating the credentials needs the confirmation that everyone signs in again. Nothing was requested.", "Смяната на данните за достъп изисква потвърждение, че всички влизат отново. Не е подадена заявка."),
      }, section), 400)
    }
    const offered = await maintenanceView(kind)
    // A restart is offered only when Ubuntu asks for one; at any other time it
    // is a console decision (sudo losporctl host reboot).
    if (!offered.mayManage || (action.startsWith("offhost-") && !offered.offhost?.destination)
      || (action.startsWith("os-") && !offered.hostOs) || (action === "os-reboot" && !offered.hostOs?.rebootRequired)) {
      return context.html(await notOffered(locale), 409)
    }
    const confirmed = await confirmAdministrator(sessionToken, parsed.body.password, locale)
    if ("refusal" in confirmed) return context.html(confirmed.refusal, confirmed.status)
    const requestId = newRequestId()
    const outcome = await submitMaintenanceRequest(config.updateRequestsDir, {
      requestId, action, operatorRef: confirmed.operatorRef,
    }, now()).catch(error => maintenanceRequestFailed(requestId, error))
    if (outcome !== "submitted") {
      return context.html(await maintenancePage(locale, kind, {
        error: outcome === "already-pending"
          ? localize(locale, "A maintenance request is already waiting on the host. Nothing replaced it.", "На сървъра вече чака заявка за поддръжка. Тя не е заменена.")
          : localize(locale, "The maintenance request could not be recorded. Nothing was changed.", "Заявката за поддръжка не можа да бъде записана. Нищо не е променено."),
      }, section), outcome === "already-pending" ? 409 : 500)
    }
    db.insertEvent({
      id: requestId,
      producer: "status-maintenance",
      occurredAt: now(),
      code: ({
        backup: "STATUS_MAINTENANCE_BACKUP_REQUESTED",
        drill: "STATUS_MAINTENANCE_DRILL_REQUESTED",
        "offhost-test": "STATUS_MAINTENANCE_OFFHOST_TEST_REQUESTED",
        "offhost-drill": "STATUS_MAINTENANCE_OFFHOST_DRILL_REQUESTED",
        "offhost-disable": "STATUS_MAINTENANCE_OFFHOST_DISABLE_REQUESTED",
        "os-update": "STATUS_MAINTENANCE_OS_UPDATE_REQUESTED",
        "os-upgrade": "STATUS_MAINTENANCE_OS_UPGRADE_REQUESTED",
        "os-reboot": "STATUS_MAINTENANCE_OS_REBOOT_REQUESTED",
        "support-bundle": "STATUS_MAINTENANCE_SUPPORT_BUNDLE_REQUESTED",
        "rotate-credentials": "STATUS_MAINTENANCE_ROTATION_REQUESTED",
      } as const)[action],
      severity: "info",
      message: ({
        backup: "A backup was requested from Status",
        drill: "A restore drill was requested from Status",
        "offhost-test": "An off-host connection test was requested from Status",
        "offhost-drill": "A drill from the off-host copy was requested from Status",
        "offhost-disable": "Turning off off-host copies was requested from Status",
        "os-update": "Installing Ubuntu security updates was requested from Status",
        "os-upgrade": "Updating the server (Ubuntu and Docker) was requested from Status",
        "os-reboot": "A server restart was requested from Status",
        "support-bundle": "A support bundle was requested from Status",
        "rotate-credentials": "A credential rotation was requested from Status",
      } as const)[action],
      facts: { operatorRef: confirmed.operatorRef },
    })
    // The server update is step 1 on the Updates page, which follows it. Every
    // other request returns to the page its button is on.
    return context.redirect(action === "os-upgrade" ? "/status/release" : `/status/maintenance/${section}`, 303)
  })

  // The newest support bundle, as a download. losporctl reduced it to
  // allowlisted fields and it is checked again here; a console-recovery session
  // may view the page but not take the file away.
  app.get("/status/maintenance/support-bundle", async context => {
    const locale = currentLocale(context)
    const kind = auth.validateSessionKind(getCookie(context, COOKIE_NAME))
    if (!kind) return context.html(renderLogin(null, Boolean(db.getAuth()), locale))
    if (kind !== "password") {
      return context.html(await maintenancePage(locale, kind, {
        error: localize(locale, "Console-recovery sessions cannot download the support bundle.", "Сесия с токен за възстановяване не може да изтегля пакета за поддръжка."),
      }), 403)
    }
    const bundle = await readSupportBundle(config.updateStateDir)
    if (!bundle) {
      return context.html(await maintenancePage(locale, kind, {
        error: localize(locale, "There is no support bundle to download yet.", "Още няма пакет за поддръжка за изтегляне."),
      }), 404)
    }
    return context.body(bundle.content, 200, {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="lospor-support-${bundle.createdAt.replace(/[^0-9TZ]/g, "")}.json"`,
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
    })
  })

  // Secrets escrow from Status. Taking every secret of the installation away is
  // the most sensitive thing Status does, so beyond the ordinary maintenance
  // checks it needs Status limited to the IT management networks, the password
  // and a fresh authenticator code. Status generates the passphrase, shows it
  // once and keeps nothing; the host writes and checks the copy, allows three a
  // day, and records escrow when Status reports the download.
  app.post("/status/maintenance/escrow", async context => {
    const locale = currentLocale(context)
    if (!sameOrigin(context.req.raw)) return context.text(localize(locale, "Forbidden", "Забранено"), 403)
    const sessionToken = getCookie(context, COOKIE_NAME)
    const kind = auth.validateSessionKind(sessionToken)
    if (!kind) return context.html(renderLogin(null, Boolean(db.getAuth()), locale))
    const parsed = await maintenanceBody(context, locale, kind)
    if ("refusal" in parsed) return context.html(parsed.refusal, parsed.status)
    const offered = await maintenanceView(kind, { sessionToken })
    if (!offered.mayManage) return context.html(await notOffered(locale), 409)
    if (offered.secretsEscrow?.statusOpenToAllPrivate !== false) {
      return context.html(await maintenancePage(locale, kind, {
        sessionToken,
        error: localize(locale, "Status still opens from every private network; its network list comes first. Nothing was requested.", "Status все още се отваря от всички вътрешни мрежи; първо се задават мрежите му. Не е подадена заявка."),
      }), 409)
    }
    const { password, code } = parsed.body
    const refused = (message: [string, string], status: 401 | 429) => maintenancePage(locale, kind, {
      sessionToken, error: localize(locale, message[0], message[1]),
    }).then(html => context.html(html, status))
    if (typeof password !== "string" || typeof code !== "string") {
      return refused(["The password and authenticator code were not accepted. Nothing was requested.", "Паролата и кодът от приложението за удостоверяване не бяха приети. Не е подадена заявка."], 401)
    }
    try {
      await auth.reauthenticateWithMfa(sessionToken, password, code)
    } catch (error) {
      return error instanceof AuthError && error.code === "RATE_LIMITED"
        ? refused(["Too many confirmation attempts. Next attempt possible in 15 minutes.", "Твърде много опити за потвърждение. Следващ опит — след 15 минути."], 429)
        : refused(["The password and authenticator code were not accepted. Nothing was requested.", "Паролата и кодът от приложението за удостоверяване не бяха приети. Не е подадена заявка."], 401)
    }
    const operatorRef = operatorRefOf(sessionToken)
    if (!operatorRef) return context.html(await notOffered(locale), 409)
    const passphrase = generateEscrowPassphrase(randomBytes)
    const content = `${passphrase}\n`
    const requestId = newRequestId()
    const outcome = await submitMaintenanceRequest(config.updateRequestsDir, {
      requestId, action: "secrets-escrow", operatorRef, proposal: { content, sha256: sha256(content) },
    }, now()).catch(error => maintenanceRequestFailed(requestId, error))
    if (outcome !== "submitted") {
      return context.html(await maintenancePage(locale, kind, {
        sessionToken,
        error: outcome === "already-pending"
          ? localize(locale, "A maintenance request is already waiting on the host. Nothing replaced it.", "На сървъра вече чака заявка за поддръжка. Тя не е заменена.")
          : localize(locale, "The escrow request could not be recorded. Nothing was changed.", "Заявката за копие на ключовете и паролите не можа да бъде записана. Нищо не е променено."),
      }), outcome === "already-pending" ? 409 : 500)
    }
    db.insertEvent({
      id: requestId,
      producer: "status-maintenance",
      occurredAt: now(),
      code: "STATUS_MAINTENANCE_ESCROW_REQUESTED",
      severity: "warning",
      message: "A secrets escrow copy was requested from Status",
      facts: { operatorRef },
    })
    context.header("cache-control", "no-store")
    return context.html(renderEscrowPassphrase(passphrase, locale, kind))
  })

  // The copy, once, to the administrator who asked for it and saw its password.
  // Handing it out is reported to the host, which records escrow and removes it.
  app.get("/status/maintenance/escrow/download", async context => {
    const locale = currentLocale(context)
    const sessionToken = getCookie(context, COOKIE_NAME)
    const kind = auth.validateSessionKind(sessionToken)
    if (!kind) return context.html(renderLogin(null, Boolean(db.getAuth()), locale))
    const unavailable = async (message: [string, string], status: 403 | 404 | 409) =>
      context.html(await maintenancePage(locale, kind, { sessionToken, error: localize(locale, message[0], message[1]) }), status)
    if (kind !== "password") {
      return unavailable(["Console-recovery sessions cannot download the escrow copy.", "Сесия с токен за възстановяване не може да изтегля копието на ключовете и паролите."], 403)
    }
    const offer = await readSecretsEscrowOffer(config.updateStateDir, now())
    const operatorRef = operatorRefOf(sessionToken)
    if (!offer) {
      return unavailable(["There is no escrow copy to download yet; a new copy is offered for 30 minutes.", "Още няма копие на ключовете и паролите за изтегляне; новото копие е достъпно 30 минути."], 404)
    }
    if (offer.operatorRef !== operatorRef) {
      return unavailable(["This escrow copy was made by another administrator; only that administrator can download it.", "Това копие на ключовете и паролите е направено от друг администратор; може да го изтегли само той."], 403)
    }
    const bytes = await readSecretsEscrowBundle(config.updateStateDir, offer)
    if (!bytes) {
      return unavailable(["The escrow copy on the server does not match what was offered; a new copy is needed.", "Копието на ключовете и паролите на сървъра не съвпада с предложеното; нужно е ново копие."], 409)
    }
    const requestId = newRequestId()
    const outcome = await submitMaintenanceRequest(config.updateRequestsDir, {
      requestId, action: "secrets-escrow-delivered", operatorRef, delivered: offer.sha256,
    }, now()).catch(error => maintenanceRequestFailed(requestId, error))
    if (outcome !== "submitted") {
      return unavailable(["Another maintenance request is waiting on the server. The escrow copy can be downloaded again in a minute.", "На сървъра чака друга заявка за поддръжка. Копието на ключовете и паролите може да се изтегли отново след минута."], 409)
    }
    db.insertEvent({
      id: requestId,
      producer: "status-maintenance",
      occurredAt: now(),
      code: "STATUS_SECRETS_ESCROW_DOWNLOADED",
      severity: "warning",
      message: "A secrets escrow copy was downloaded from Status",
      facts: { operatorRef, sha256: offer.sha256 },
    })
    return context.body(new Uint8Array(bytes), 200, {
      "content-type": "application/octet-stream",
      "content-disposition": `attachment; filename="${offer.fileName}"`,
      "content-length": String(bytes.length),
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
    })
  })

// A hospital certificate: three files and, if the key has one, its password.
  // Checked here so the administrator hears at once what is wrong; the host
  // agent checks it all again before anything changes (1.25.0).
  app.post("/status/maintenance/certificate", async context => {
    const locale = currentLocale(context)
    if (!sameOrigin(context.req.raw)) return context.text(localize(locale, "Forbidden", "Забранено"), 403)
    const sessionToken = getCookie(context, COOKIE_NAME)
    const kind = auth.validateSessionKind(sessionToken)
    if (!kind) return context.html(renderLogin(null, Boolean(db.getAuth()), locale))
    const refuse = async (en: string, bg: string, status: 400 | 403 | 409 | 500 = 400) =>
      context.html(await maintenancePage(locale, kind, { error: localize(locale, en, bg) }, "certificate"), status)
    if (kind !== "password") return refuse("Console-recovery sessions cannot request maintenance. Nothing was requested.", "Сесия с токен за възстановяване не може да заявява поддръжка. Не е подадена заявка.", 403)
    const contentLength = Number(context.req.header("content-length") ?? "0")
    const parsed = Number.isFinite(contentLength) && contentLength <= 98_304
      ? await context.req.parseBody().catch(() => null) : null
    if (!isRecord(parsed)) return refuse("The files could not be received. Each file must be under 32 KB. Nothing was requested.", "Файловете не можаха да бъдат получени. Всеки файл трябва да е под 32 KB. Не е подадена заявка.")
    const text = async (value: unknown): Promise<string | null> => {
      if (!(value instanceof File) || value.size === 0 || value.size > CERTIFICATE_PROPOSAL_MAX_BYTES) return null
      return value.text()
    }
    const [chain, key, authority] = await Promise.all([text(parsed.chain), text(parsed.key), text(parsed.authority)])
    if (chain === null || key === null || authority === null) return refuse("Three files are needed: the certificate with its chain, the private key and the authority's root. Nothing was requested.", "Нужни са три файла: сертификатът с веригата, частният ключ и кореновият сертификат на удостоверителя. Не е подадена заявка.")
    if (!(await maintenanceView(kind)).mayManage) return context.html(await notOffered(locale), 409)
    const site = (await readSiteConfigSignal(config.updateStateDir))?.settings
    const domains = ["HOSPITAL_CLINICAL_DOMAIN", "HOSPITAL_RESEARCH_DOMAIN"]
      .map(name => site?.[name]?.value)
      .filter((value): value is string => typeof value === "string" && value !== "")
      .map(value => value.toLowerCase())
    const checked = checkHospitalCertificate({
      chain, key, authority, domains, now: now(), maxBytes: CERTIFICATE_PROPOSAL_MAX_BYTES,
      keyPassword: typeof parsed.keyPassword === "string" && parsed.keyPassword !== "" ? parsed.keyPassword : undefined,
    })
    if (!checked.ok) {
      const problems: Record<string, [string, string]> = {
        "chain-unreadable": ["The certificate file is not a PEM certificate. A .pfx file needs exporting as .pem first.", "Файлът на сертификата не е PEM сертификат. Файл .pfx трябва първо да се изнесе като .pem."],
        "key-unreadable": ["The key file is not a private key.", "Файлът на ключа не е частен ключ."],
        "key-password": ["The key is protected by a password, and the password given does not open it.", "Ключът е защитен с парола и въведената парола не го отваря."],
        "authority-unreadable": ["The root file must hold exactly one certificate.", "Файлът на корена трябва да съдържа точно един сертификат."],
        "key-mismatch": ["The key does not belong to the certificate.", "Ключът не принадлежи на сертификата."],
        "untrusted": ["The certificate does not lead to the root given. The chain may be missing an intermediate certificate.", "Сертификатът не води до посочения корен. Възможно е във веригата да липсва междинен сертификат."],
        "not-yet-valid": ["The certificate is not valid yet.", "Сертификатът още не е валиден."],
        "expiring": ["The certificate ends within 30 days.", "Сертификатът изтича до 30 дни."],
        "names": [`The certificate does not cover: ${(checked.missing ?? []).join(", ")}.`, `Сертификатът не покрива: ${(checked.missing ?? []).join(", ")}.`],
        "too-large": ["The files are too large together.", "Файловете са твърде големи заедно."],
      }
      const [en, bg] = problems[checked.problem]!
      return refuse(`${en} Nothing was requested.`, `${bg} Не е подадена заявка.`)
    }
    const confirmed = await confirmAdministrator(sessionToken, parsed.password, locale)
    if ("refusal" in confirmed) return context.html(confirmed.refusal, confirmed.status)
    const requestId = newRequestId()
    const outcome = await submitMaintenanceRequest(config.updateRequestsDir, {
      requestId, action: "certificate", operatorRef: confirmed.operatorRef, proposal: checked.proposal,
    }, now()).catch(error => maintenanceRequestFailed(requestId, error))
    if (outcome !== "submitted") {
      return outcome === "already-pending"
        ? refuse("A maintenance request is already waiting on the host. Nothing replaced it.", "На сървъра вече чака заявка за поддръжка. Тя не е заменена.", 409)
        : refuse("The certificate could not be recorded. Nothing was changed.", "Сертификатът не можа да бъде записан. Нищо не е променено.", 500)
    }
    db.insertEvent({
      id: requestId,
      producer: "status-maintenance",
      occurredAt: now(),
      code: "STATUS_MAINTENANCE_CERTIFICATE_REQUESTED",
      severity: "info",
      message: "A hospital certificate was requested from Status",
      facts: { operatorRef: confirmed.operatorRef, notAfter: checked.notAfter },
    })
    return context.redirect("/status/maintenance/certificate", 303)
  })

  // Setting up off-host copies names only a destination: a mount path, or an
  // SFTP host, port, user and directory. The host generates and keeps every key.
  app.post("/status/maintenance/offhost", async context => {
    const locale = currentLocale(context)
    if (!sameOrigin(context.req.raw)) return context.text(localize(locale, "Forbidden", "Забранено"), 403)
    const sessionToken = getCookie(context, COOKIE_NAME)
    const kind = auth.validateSessionKind(sessionToken)
    if (!kind) return context.html(renderLogin(null, Boolean(db.getAuth()), locale))
    const parsed = await maintenanceBody(context, locale, kind)
    if ("refusal" in parsed) return context.html(parsed.refusal, parsed.status)
    const destination = offhostDestinationFromForm(parsed.body)
    if (!destination) {
      return context.html(await maintenancePage(locale, kind, {
        error: localize(locale, "The destination is not valid: a share needs an absolute mount path outside the appliance; SFTP needs a server, port, user and directory. Nothing was requested.", "Мястото е невалидно: за споделена папка е нужен абсолютен път на монтиране извън системата, а за SFTP — сървър, порт, потребител и директория. Не е подадена заявка."),
      }), 400)
    }
    if (!(await maintenanceView(kind)).mayManage) return context.html(await notOffered(locale), 409)
    const confirmed = await confirmAdministrator(sessionToken, parsed.body.password, locale)
    if ("refusal" in confirmed) return context.html(confirmed.refusal, confirmed.status)
    const requestId = newRequestId()
    const outcome = await submitMaintenanceRequest(config.updateRequestsDir, {
      requestId, action: "offhost-config", operatorRef: confirmed.operatorRef, proposal: buildOffhostProposal(destination),
    }, now()).catch(error => maintenanceRequestFailed(requestId, error))
    if (outcome !== "submitted") {
      return context.html(await maintenancePage(locale, kind, {
        error: outcome === "already-pending"
          ? localize(locale, "A maintenance request is already waiting on the host. Nothing replaced it.", "На сървъра вече чака заявка за поддръжка. Тя не е заменена.")
          : localize(locale, "The destination could not be recorded. Nothing was changed.", "Мястото за копиране не можа да бъде записано. Нищо не е променено."),
      }), outcome === "already-pending" ? 409 : 500)
    }
    db.insertEvent({
      id: requestId,
      producer: "status-maintenance",
      occurredAt: now(),
      code: "STATUS_MAINTENANCE_OFFHOST_CONFIG_REQUESTED",
      severity: "info",
      message: "An off-host backup destination was requested from Status",
      facts: { operatorRef: confirmed.operatorRef, type: destination.type },
    })
    return context.redirect("/status/maintenance/offhost", 303)
  })

  // Changes nothing. A POST so the preview cannot be prefetched or linked to.
  app.post("/status/maintenance/settings/preview", async context => {
    const locale = currentLocale(context)
    if (!sameOrigin(context.req.raw)) return context.text(localize(locale, "Forbidden", "Забранено"), 403)
    const sessionToken = getCookie(context, COOKIE_NAME)
    const kind = auth.validateSessionKind(sessionToken)
    if (!kind) return context.html(renderLogin(null, Boolean(db.getAuth()), locale))
    const parsed = await maintenanceBody(context, locale, kind)
    if ("refusal" in parsed) return context.html(parsed.refusal, parsed.status)
    if (!(await maintenanceView(kind)).mayManage) return context.html(await notOffered(locale), 409)
    const values = submitted(parsed.body)
    const result = await settingsProposal(context, values, locale)
    if ("error" in result) return context.html(await maintenancePage(locale, kind, { error: result.error }), 400)
    if (result.proposal.changes.length === 0) {
      return context.html(await maintenancePage(locale, kind, {
        notice: localize(locale, "Nothing to change: these are the settings already in use.", "Няма какво да се промени: това са настройките, които вече се използват."),
      }))
    }
    const confirmation = mintConfirmation(config.rateLimitKey, sha256(sessionToken!), result.proposal.sha256, now())
    return context.html(renderSettingsConfirm(result.proposal, values, confirmation, locale))
  })

  app.post("/status/maintenance/settings/apply", async context => {
    const locale = currentLocale(context)
    if (!sameOrigin(context.req.raw)) return context.text(localize(locale, "Forbidden", "Забранено"), 403)
    const sessionToken = getCookie(context, COOKIE_NAME)
    const kind = auth.validateSessionKind(sessionToken)
    if (!kind) return context.html(renderLogin(null, Boolean(db.getAuth()), locale))
    const parsed = await maintenanceBody(context, locale, kind)
    if ("refusal" in parsed) return context.html(parsed.refusal, parsed.status)
    const result = await settingsProposal(context, submitted(parsed.body), locale)
    if ("error" in result) return context.html(await maintenancePage(locale, kind, { error: result.error }), 400)
    const proposal = result.proposal
    // The settings on the host must still be the ones the preview was built on,
    // and the confirmation must be this session's, for this exact proposal.
    if (parsed.body.proposalSha256 !== proposal.sha256
      || !verifyConfirmation(config.rateLimitKey, sha256(sessionToken!), proposal.sha256, String(parsed.body.confirmation ?? ""), now())) {
      return context.html(await maintenancePage(locale, kind, {
        error: localize(locale, "The confirmation has expired, or the settings on the server changed in the meantime. Nothing was requested.", "Потвърждението е изтекло или настройките на сървъра са се променили междувременно. Не е подадена заявка."),
      }), 409)
    }
    if (proposal.changes.length === 0 || !(await maintenanceView(kind)).mayManage) {
      return context.html(await notOffered(locale), 409)
    }
    const confirmed = await confirmAdministrator(sessionToken, parsed.body.password, locale)
    if ("refusal" in confirmed) return context.html(confirmed.refusal, confirmed.status)
    const requestId = newRequestId()
    const outcome = await submitMaintenanceRequest(config.updateRequestsDir, {
      requestId,
      action: "config",
      operatorRef: confirmed.operatorRef,
      proposal: { content: proposal.content, sha256: proposal.sha256 },
    }, now()).catch(error => maintenanceRequestFailed(requestId, error))
    if (outcome !== "submitted") {
      return context.html(await maintenancePage(locale, kind, {
        error: outcome === "already-pending"
          ? localize(locale, "A maintenance request is already waiting on the host. Nothing replaced it.", "На сървъра вече чака заявка за поддръжка. Тя не е заменена.")
          : localize(locale, "The settings request could not be recorded. Nothing was changed.", "Заявката за настройките не можа да бъде записана. Нищо не е променено."),
      }), outcome === "already-pending" ? 409 : 500)
    }
    db.insertEvent({
      id: requestId,
      producer: "status-maintenance",
      occurredAt: now(),
      code: "STATUS_MAINTENANCE_SETTINGS_REQUESTED",
      severity: "info",
      message: "A site settings change was requested from Status",
      facts: { operatorRef: confirmed.operatorRef, settings: proposal.changes.map(change => change.key).join(" ") },
    })
    return context.redirect(`/status/maintenance/${maintenanceSectionOf(ui().path) ?? "settings"}`, 303)
  })

  // Advanced settings follow the site-settings shape exactly: preview, then a
  // confirmation bound to this session and this exact advanced.env, then the
  // administrator password. "Return every value to its default" is a preview
  // of the defaults. The host checks every value against its limits again.

  const advancedSubmitted = async (body: Record<string, unknown>) => {
    const values: Record<string, string> = {}
    if (body.reset === "all") {
      const current = await readSiteConfigSignal(config.updateStateDir)
      for (const label of ADVANCED_SETTINGS) {
        const setting = current?.advanced?.[label.key]
        if (setting) values[label.key] = advancedDisplayValue(label, setting.default)
      }
      return values
    }
    for (const label of ADVANCED_SETTINGS) {
      const value = body[label.key]
      if (typeof value === "string") values[label.key] = value.trim().replace(",", ".")
    }
    return values
  }

  const advancedProposal = async (values: Record<string, string>, locale: StatusLocale) => {
    const current = await readSiteConfigSignal(config.updateStateDir)
    const result = current ? buildAdvancedProposal(current, values) : null
    if (!result) {
      return { error: localize(locale, "The server has reported no advanced settings that can be changed here. Console: sudo losporctl config advanced", "Сървърът не е отчел разширени настройки, които могат да се променят тук. Конзола: sudo losporctl config advanced") }
    }
    if ("invalid" in result) {
      const names = (language: "en" | "bg") => result.invalid
        .map(key => ADVANCED_SETTINGS.find(label => label.key === key)?.[language] ?? key).join(", ")
      return { error: localize(locale, `These values are outside their limits: ${names("en")}. Nothing was requested.`, `Тези стойности са извън допустимите граници: ${names("bg")}. Не е подадена заявка.`) }
    }
    return { proposal: result }
  }

  // Changes nothing. A POST so the preview cannot be prefetched or linked to.
  app.post("/status/maintenance/advanced/preview", async context => {
    const locale = currentLocale(context)
    if (!sameOrigin(context.req.raw)) return context.text(localize(locale, "Forbidden", "Забранено"), 403)
    const sessionToken = getCookie(context, COOKIE_NAME)
    const kind = auth.validateSessionKind(sessionToken)
    if (!kind) return context.html(renderLogin(null, Boolean(db.getAuth()), locale))
    const parsed = await maintenanceBody(context, locale, kind)
    if ("refusal" in parsed) return context.html(parsed.refusal, parsed.status)
    if (!(await maintenanceView(kind)).mayManage) return context.html(await notOffered(locale), 409)
    const values = await advancedSubmitted(parsed.body)
    const result = await advancedProposal(values, locale)
    if ("error" in result) return context.html(await maintenancePage(locale, kind, { error: result.error }), 400)
    if (result.proposal.changes.length === 0) {
      return context.html(await maintenancePage(locale, kind, {
        notice: localize(locale, "Nothing to change: these are the values already in use.", "Няма какво да се промени: това са стойностите, които вече се използват."),
      }))
    }
    const confirmation = mintConfirmation(config.rateLimitKey, sha256(sessionToken!), result.proposal.sha256, now())
    return context.html(renderAdvancedConfirm(result.proposal, values, confirmation, locale))
  })

  app.post("/status/maintenance/advanced/apply", async context => {
    const locale = currentLocale(context)
    if (!sameOrigin(context.req.raw)) return context.text(localize(locale, "Forbidden", "Забранено"), 403)
    const sessionToken = getCookie(context, COOKIE_NAME)
    const kind = auth.validateSessionKind(sessionToken)
    if (!kind) return context.html(renderLogin(null, Boolean(db.getAuth()), locale))
    const parsed = await maintenanceBody(context, locale, kind)
    if ("refusal" in parsed) return context.html(parsed.refusal, parsed.status)
    const result = await advancedProposal(await advancedSubmitted(parsed.body), locale)
    if ("error" in result) return context.html(await maintenancePage(locale, kind, { error: result.error }), 400)
    const proposal = result.proposal
    if (parsed.body.proposalSha256 !== proposal.sha256
      || !verifyConfirmation(config.rateLimitKey, sha256(sessionToken!), proposal.sha256, String(parsed.body.confirmation ?? ""), now())) {
      return context.html(await maintenancePage(locale, kind, {
        error: localize(locale, "The confirmation has expired, or the values on the server changed in the meantime. Nothing was requested.", "Потвърждението е изтекло или стойностите на сървъра са се променили междувременно. Не е подадена заявка."),
      }), 409)
    }
    if (proposal.changes.length === 0 || !(await maintenanceView(kind)).mayManage) {
      return context.html(await notOffered(locale), 409)
    }
    const confirmed = await confirmAdministrator(sessionToken, parsed.body.password, locale)
    if ("refusal" in confirmed) return context.html(confirmed.refusal, confirmed.status)
    const requestId = newRequestId()
    const outcome = await submitMaintenanceRequest(config.updateRequestsDir, {
      requestId,
      action: "advanced",
      operatorRef: confirmed.operatorRef,
      proposal: { content: proposal.content, sha256: proposal.sha256 },
    }, now()).catch(error => maintenanceRequestFailed(requestId, error))
    if (outcome !== "submitted") {
      return context.html(await maintenancePage(locale, kind, {
        error: outcome === "already-pending"
          ? localize(locale, "A maintenance request is already waiting on the host. Nothing replaced it.", "На сървъра вече чака заявка за поддръжка. Тя не е заменена.")
          : localize(locale, "The advanced settings request could not be recorded. Nothing was changed.", "Заявката за разширените настройки не можа да бъде записана. Нищо не е променено."),
      }), outcome === "already-pending" ? 409 : 500)
    }
    db.insertEvent({
      id: requestId,
      producer: "status-maintenance",
      occurredAt: now(),
      code: "STATUS_MAINTENANCE_ADVANCED_REQUESTED",
      severity: "info",
      message: "An advanced settings change was requested from Status",
      facts: { operatorRef: confirmed.operatorRef, settings: proposal.changes.map(change => change.key).join(" ") },
    })
    return context.redirect(`/status/maintenance/${maintenanceSectionOf(ui().path) ?? "advanced"}`, 303)
  })

  // ── clinical go-live readiness ─────────────────────────────────────────────
  //
  // The verdict is computed from the stored component observations and the
  // terminology projection on every request, so it cannot lag what the
  // dashboard shows. Only the attestations a person makes are stored.

  // Where a password sign-in lands: the Go-live journey while the appliance is
  // installed but not yet approved, so the next step is the first thing seen,
  // and the overview otherwise. During maintenance or recovery the overview's
  // "needs attention" list is what matters, so it is not redirected there.
  const signedInLanding = async () => {
    const [terminology, siteConfig] = await Promise.all([
      readTerminologyAgentSignal(config.updateStateDir, now()),
      readSiteConfigSignal(config.updateStateDir),
    ])
    const { state } = evaluateGoLive({
      components: db.getDashboard(now()).components,
      terminology,
      networkLists: networkListsState(siteConfig),
      signoffs: db.listGoLiveSignoffs(),
      now: now(),
    })
    return state === "GO_LIVE_BLOCKED" ? "/status/go-live" : "/status/"
  }

  const goLivePage = async (
    locale: StatusLocale,
    kind: "password" | "recovery",
    extra: { notice?: string; error?: string } = {},
  ) => {
    const [terminology, siteConfig] = await Promise.all([
      readTerminologyAgentSignal(config.updateStateDir, now()),
      readSiteConfigSignal(config.updateStateDir),
    ])
    const view = evaluateGoLive({
      components: db.getDashboard(now()).components,
      terminology,
      networkLists: networkListsState(siteConfig),
      signoffs: db.listGoLiveSignoffs(),
      now: now(),
    })
    return renderGoLive({ ...view, mayManage: kind === "password", recoverySession: kind === "recovery", ...extra }, locale, kind)
  }

  app.get("/status/go-live", async context => {
    const locale = currentLocale(context)
    const kind = auth.validateSessionKind(getCookie(context, COOKIE_NAME))
    if (!kind) return context.html(renderLogin(null, Boolean(db.getAuth()), locale))
    return context.html(await goLivePage(locale, kind))
  })

  app.post("/status/go-live/signoff", async context => {
    const locale = currentLocale(context)
    if (!sameOrigin(context.req.raw)) return context.text(localize(locale, "Forbidden", "Забранено"), 403)
    const sessionToken = getCookie(context, COOKIE_NAME)
    const kind = auth.validateSessionKind(sessionToken)
    if (!kind) return context.html(renderLogin(null, Boolean(db.getAuth()), locale))
    if (kind !== "password") {
      return context.html(await goLivePage(locale, kind, {
        error: localize(locale, "Console-recovery sessions cannot record sign-offs. Nothing was changed.", "Сесия с токен за възстановяване не може да записва потвърждения. Нищо не е променено."),
      }), 403)
    }
    const contentLength = Number(context.req.header("content-length") ?? "0")
    const parsed = Number.isFinite(contentLength) && contentLength <= 4096
      ? await context.req.parseBody().catch(() => null) : null
    const body = isRecord(parsed) ? parsed : null
    const note = typeof body?.note === "string" ? body.note.trim() : ""
    const action = body?.action
    if (!body || typeof body.password !== "string" || !isGoLiveSignoffItem(body.item)
      || (action !== "sign" && action !== "withdraw")
      || (action === "sign" && (note.length < 3 || note.length > 300
        || [...note].some(character => character.charCodeAt(0) < 32 || character.charCodeAt(0) === 127)))) {
      return context.html(await goLivePage(locale, kind, {
        error: localize(locale, "The sign-off request is invalid. A note of 3 to 300 characters is required. Nothing was changed.", "Заявката за потвърждение е невалидна. Нужна е бележка от 3 до 300 знака. Нищо не е променено."),
      }), 400)
    }
    try {
      await auth.reauthenticatePassword(sessionToken, body.password)
    } catch (error) {
      const rateLimited = error instanceof AuthError && error.code === "RATE_LIMITED"
      return context.html(await goLivePage(locale, kind, {
        error: rateLimited
          ? localize(locale, "Too many confirmation attempts. Next attempt possible in 15 minutes.", "Твърде много опити за потвърждение. Следващ опит — след 15 минути.")
          : localize(locale, "The administrator password was not accepted. Nothing was changed.", "Администраторската парола не беше приета. Нищо не е променено."),
      }), rateLimited ? 429 : 401)
    }
    const administrator = auth.statusSessionPrincipal(sessionToken)
    if (!administrator || administrator.kind !== "password") {
      return context.html(await goLivePage(locale, kind, {
        error: localize(locale, "The administrator identity is unavailable. Nothing was changed.", "Администраторът не може да бъде определен. Нищо не е променено."),
      }), 409)
    }
    const operatorRef = `status-operator-${sha256(administrator.email).slice(0, 16)}`
    if (action === "sign") {
      db.recordGoLiveSignoff({ item: body.item, operatorRef, note, signedAt: now() })
    } else {
      db.withdrawGoLiveSignoff(body.item)
    }
    db.insertEvent({
      id: newRequestId(),
      producer: "status-go-live",
      occurredAt: now(),
      code: action === "sign" ? "STATUS_GO_LIVE_SIGNOFF_RECORDED" : "STATUS_GO_LIVE_SIGNOFF_WITHDRAWN",
      severity: "info",
      message: action === "sign" ? "A go-live sign-off was recorded" : "A go-live sign-off was withdrawn",
      facts: { item: body.item, operatorRef },
    })
    return context.redirect("/status/go-live", 303)
  })

  // ── the release page and its two-step confirmation ─────────────────────────
  //
  // All under /status/, so the Caddyfile allowlist already covers them and no
  // new boundary is introduced. Every one checks the session and the origin,
  // exactly as POST /status/login does.

  const releaseView = async (
    locale: StatusLocale,
    extra: { notice?: string; error?: string; mayApply?: boolean } = {},
  ): Promise<ReleaseView> => {
    const update = await readUpdateSignal(config.signalsDir, now())
    const [agent, installation] = await Promise.all([
      readAgentSignal(config.updateStateDir, now()),
      readAgentInstallationSignal(config.updateStateDir, now()),
    ])
    const agentFresh = agent !== null && now() - Date.parse(agent.observedAt) <= 10 * 60_000
    const agentMode = installation?.mode === "console-only" ? "console-only" as const
      : agentFresh ? "healthy" as const
        : installation?.mode === "agent" || agent !== null ? "failed" as const
          : "unconfigured" as const
    const operatorBlocked = agent?.phase === "needs-operator"
    const installedVersion = config.installedVersion ?? update?.installedVersion ?? "-"
    const fetchedVersion = agent?.preparedVersion ?? update?.fetchedVersion
    const [installedDossier, fetchedDossier, hostOs, maintenance, autoUpdate] = await Promise.all([
      readReleaseDossier(config.updateStateDir, installedVersion),
      readReleaseDossier(config.updateStateDir, fetchedVersion),
      readHostOsSignal(config.updateStateDir, now()),
      readMaintenanceAgentSignal(config.updateStateDir, now()),
      readAutoUpdateSignal(config.updateStateDir, now()),
    ])
    // Step 1, the server (1.11.0): offered only with a healthy, idle agent.
    const maintenanceBusy = maintenance !== null && ["accepted", "working", "needs-operator"].includes(maintenance.phase)
    const lastServer = maintenance?.lastAction === "os-check" || maintenance?.lastAction === "os-upgrade"
      ? { action: maintenance.lastAction, code: maintenance.resultCode }
      : undefined
    const server = {
      hostOs,
      busy: maintenanceBusy,
      ...(lastServer ? { last: lastServer } : {}),
      mayManage: (extra.mayApply ?? true) && agentMode === "healthy" && maintenance !== null && !maintenanceBusy,
    }
    return {
      server,
      ...(autoUpdate ? { autoUpdate } : {}),
      ...(installedDossier ? { installedDossier } : {}),
      ...(fetchedDossier ? { fetchedDossier } : {}),
      installedVersion: config.installedVersion ?? update?.installedVersion ?? "-",
      ...(update?.latestVersion === undefined ? {} : { latestVersion: update.latestVersion }),
      ...((agent?.preparedVersion ?? update?.fetchedVersion) === undefined ? {} : { fetchedVersion: agent?.preparedVersion ?? update?.fetchedVersion }),
      ...((agent?.preparedLockSha256 ?? update?.fetchedLockSha256) === undefined ? {} : { fetchedLockSha256: agent?.preparedLockSha256 ?? update?.fetchedLockSha256 }),
      ...(agent?.rollbackPolicy === undefined ? {} : { rollbackPolicy: agent.rollbackPolicy }),
      ...(agent?.phase === undefined ? {} : { agentPhase: agent.phase }),
      ...(agent?.resultCode === undefined ? {} : { agentCode: agent.resultCode }),
      ...(agent?.scheduledFor === undefined ? {} : { scheduledFor: agent.scheduledFor }),
      windowDescription: windowDescription(locale),
      agentMode,
      ...extra,
      mayPrepare: agentMode === "healthy" && !operatorBlocked,
      mayApply: (extra.mayApply ?? true) && agentMode === "healthy" && !operatorBlocked,
    }
  }

  const fetchedReleaseIsCurrentTarget = (view: ReleaseView): boolean =>
    view.fetchedVersion !== undefined
    && view.fetchedLockSha256 !== undefined
    && view.fetchedVersion !== view.installedVersion
    && view.fetchedVersion === view.latestVersion

  app.get("/status/release", async context => {
    const locale = currentLocale(context)
    const session = getCookie(context, COOKIE_NAME)
    const kind = auth.validateSessionKind(session)
    if (!kind) return context.html(renderLogin(null, Boolean(db.getAuth()), locale))
    return context.html(renderRelease(await releaseView(locale, { mayApply: kind === "password" }), locale, kind))
  })

  app.post("/status/actions/fetch", async context => {
    const locale = currentLocale(context)
    if (!sameOrigin(context.req.raw)) return context.text(localize(locale, "Forbidden", "Забранено"), 403)
    // A recovery session may download. Nothing running changes, and refusing it
    // would block the harmless half of the job for no benefit.
    const kind = auth.validateSessionKind(getCookie(context, COOKIE_NAME))
    if (!kind) {
      return context.html(renderLogin(null, Boolean(db.getAuth()), locale))
    }
    const view = await releaseView(locale)
    if (!view.mayPrepare || !view.latestVersion || view.latestVersion === view.installedVersion) {
      return context.html(renderRelease(await releaseView(locale, {
        error: localize(locale, "No healthy update agent can prepare that release.", "Няма работеща услуга за поддръжка, която да подготви тази версия."),
      }), locale))
    }
    const outcome = await requestFetch(config.updateRequestsDir, view.latestVersion, now())
      .catch(error => maintenanceRequestFailed(newRequestId(), error))
    if (outcome === "already-pending") {
      return context.html(renderRelease(await releaseView(locale, {
        error: localize(locale, "A release is already waiting to be prepared.", "Вече има версия, която чака да бъде подготвена."),
      }), locale))
    }
    if (outcome === "failed") {
      return context.html(renderRelease(await releaseView(locale, {
        error: localize(locale, "The preparation request could not be recorded. Nothing was downloaded.", "Заявката за подготовка не можа да бъде записана. Нищо не е изтеглено."),
      }), locale))
    }
    return context.redirect("/status/release", 303)
  })

  app.post("/status/actions/check", async context => {
    const locale = currentLocale(context)
    if (!sameOrigin(context.req.raw)) return context.text(localize(locale, "Forbidden", "Забранено"), 403)
    const kind = auth.validateSessionKind(getCookie(context, COOKIE_NAME))
    if (!kind) return context.html(renderLogin(null, Boolean(db.getAuth()), locale))
    const view = await releaseView(locale)
    if (view.agentMode !== "healthy") return context.html(renderRelease(await releaseView(locale, { error: localize(locale, "No healthy update agent can check for releases.", "Няма работеща услуга за поддръжка, която да провери за нови версии.") }), locale, kind))
    const outcome = await requestCheck(config.updateRequestsDir, now()).catch(error => maintenanceRequestFailed(newRequestId(), error))
    if (outcome === "already-pending") return context.html(renderRelease(await releaseView(locale, { error: localize(locale, "An update check is already waiting. Nothing further was requested.", "Проверка за обновявания вече чака. Не е подадена нова заявка.") }), locale, kind))
    if (outcome === "failed") return context.html(renderRelease(await releaseView(locale, { error: localize(locale, "The update check request could not be recorded.", "Заявката за проверка не можа да бъде записана.") }), locale, kind))
    return context.redirect("/status/release", 303)
  })
  // Step 1 of an update (1.11.0): refresh Ubuntu's package lists so the page
  // counts what is waiting now. It installs nothing, so like the release check
  // it needs no password, only an administrator signed in with one.
  app.post("/status/actions/os-check", async context => {
    const locale = currentLocale(context)
    if (!sameOrigin(context.req.raw)) return context.text(localize(locale, "Forbidden", "Забранено"), 403)
    const session = getCookie(context, COOKIE_NAME)
    const kind = auth.validateSessionKind(session)
    if (!kind) return context.html(renderLogin(null, Boolean(db.getAuth()), locale))
    const operatorRef = operatorRefOf(session)
    const view = await releaseView(locale, { mayApply: kind === "password" })
    if (!operatorRef || !view.server?.mayManage) {
      return context.html(renderRelease(await releaseView(locale, {
        mayApply: kind === "password",
        error: localize(locale, "A system update check cannot be requested right now. Nothing was requested.", "В момента не може да се поиска проверка за системни обновявания. Не е подадена заявка."),
      }), locale, kind), 409)
    }
    const requestId = newRequestId()
    const outcome = await submitMaintenanceRequest(config.updateRequestsDir, { requestId, action: "os-check", operatorRef }, now())
      .catch(error => maintenanceRequestFailed(requestId, error))
    if (outcome !== "submitted") {
      return context.html(renderRelease(await releaseView(locale, {
        error: outcome === "already-pending"
          ? localize(locale, "A maintenance request is already waiting on the host. Nothing replaced it.", "На сървъра вече чака заявка за поддръжка. Тя не е заменена.")
          : localize(locale, "The check request could not be recorded.", "Заявката за проверка не можа да бъде записана."),
      }), locale, kind), outcome === "already-pending" ? 409 : 500)
    }
    db.insertEvent({
      id: requestId,
      producer: "status-maintenance",
      occurredAt: now(),
      code: "STATUS_MAINTENANCE_OS_CHECK_REQUESTED",
      severity: "info",
      message: "A check for Ubuntu and Docker updates was requested from Status",
      facts: { operatorRef },
    })
    return context.redirect("/status/release", 303)
  })

  // Acts on nothing. A POST rather than a GET so the confirmation cannot be
  // prefetched, bookmarked, or arrived at by a link someone was sent.
  app.post("/status/actions/apply", async context => {
    const locale = currentLocale(context)
    if (!sameOrigin(context.req.raw)) return context.text(localize(locale, "Forbidden", "Забранено"), 403)
    const session = getCookie(context, COOKIE_NAME)
    const kind = auth.validateSessionKind(session)
    if (!kind) return context.html(renderLogin(null, Boolean(db.getAuth()), locale))
    if (kind !== "password") {
      return context.html(renderRelease(await releaseView(locale, { mayApply: false }), locale))
    }

    const body = await context.req.parseBody().catch(() => ({}))
    const target = isRecord(body) ? String(body.targetLockSha256 ?? "") : ""
    const view = await releaseView(locale)
    // The digest the page offered has to match the one still on offer. If a
    // newer release landed while the operator was reading, this is where they
    // find out rather than approving something they never saw.
    if (!/^[a-f0-9]{64}$/.test(target) || target !== view.fetchedLockSha256 || !fetchedReleaseIsCurrentTarget(view)) {
      return context.html(renderRelease(await releaseView(locale, {
        error: localize(locale, "That release is no longer the one ready to apply. This page has been refreshed.", "Тази версия вече не е готова за прилагане. Страницата е презаредена."),
      }), locale))
    }

    const confirmation = mintConfirmation(config.rateLimitKey, sha256(session!), target, now())
    return context.html(renderApplyConfirm(
      view.fetchedVersion ?? localize(locale, "the downloaded release", "изтеглената версия"),
      target, confirmation, windowDescription(locale), locale, view.rollbackPolicy,
    ))
  })

  app.post("/status/actions/apply/confirm", async context => {
    const locale = currentLocale(context)
    if (!sameOrigin(context.req.raw)) return context.text(localize(locale, "Forbidden", "Забранено"), 403)
    const session = getCookie(context, COOKIE_NAME)
    const kind = auth.validateSessionKind(session)
    if (!kind) return context.html(renderLogin(null, Boolean(db.getAuth()), locale))
    if (kind !== "password") {
      return context.html(renderRelease(await releaseView(locale, { mayApply: false }), locale))
    }

    const body = await context.req.parseBody().catch(() => ({}))
    const target = isRecord(body) ? String(body.targetLockSha256 ?? "") : ""
    const confirmation = isRecord(body) ? String(body.confirmation ?? "") : ""
    const window = isRecord(body) && body.window === "override" ? "override" : "scheduled"

    if (!verifyConfirmation(config.rateLimitKey, sha256(session!), target, confirmation, now())) {
      return context.html(renderRelease(await releaseView(locale, {
        error: localize(locale, "The confirmation has expired or was not issued for this release.", "Потвърждението е изтекло или не е издадено за тази версия."),
      }), locale))
    }

    const view = await releaseView(locale)
    if (target !== view.fetchedLockSha256 || !fetchedReleaseIsCurrentTarget(view)) {
      return context.html(renderRelease(await releaseView(locale, {
        error: localize(locale, "That release is no longer the one ready to apply. This page has been refreshed.", "Тази версия вече не е готова за прилагане. Страницата е презаредена."),
      }), locale))
    }

    const requestId = newRequestId()
    const outcome = await submitRequest(config.updateRequestsDir, {
      requestId,
      targetVersion: view.fetchedVersion!,
      window,
    }, now()).catch(error => maintenanceRequestFailed(requestId, error))

    if (outcome === "already-pending") {
      return context.html(renderRelease(await releaseView(locale, {
        error: localize(locale, "An update is already waiting to be applied. Nothing further was requested.", "Вече има обновяване, което чака да бъде приложено. Не е подадена нова заявка."),
      }), locale))
    }
    if (outcome === "failed") {
      return context.html(renderRelease(await releaseView(locale, {
        error: localize(locale, "The request could not be recorded. Nothing has been changed.", "Заявката не можа да бъде записана. Нищо не е променено."),
      }), locale))
    }
    return context.redirect("/status/release", 303)
  })
  app.get("/status/api/state", context => {
    if (!auth.validateSession(getCookie(context, COOKIE_NAME))) {
      return context.json({ error: "Unauthorized", code: "UNAUTHORIZED" }, 401)
    }
    return context.json({ schemaVersion: 1, ...db.getDashboard(now()) })
  })

  app.notFound(context => context.json({ error: "Not found", code: "NOT_FOUND" }, 404))
  app.onError((_error, context) => context.json({ error: "Service unavailable", code: "INTERNAL_ERROR" }, 500))
  return app
}
