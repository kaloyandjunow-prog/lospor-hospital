import type {
  ComponentStatus,
  ComponentView,
  DashboardData,
  DayStatus,
  IncidentView,
  OperationalEventView,
} from "./types.js"
import { localize, type StatusLocale } from "./locale.js"
import { escapeHtml, formatBytes } from "./util.js"
import type {
  AccountDirectory,
  ManagedAccount,
  OneTimeAccountLink,
} from "./account-control.js"
import { MEDICATION_CATALOG_ID, type ClinicalBaselineReadiness, type ControlPlaneView, type EhrFileCheck, type EhrFolderRejectReason, type MedicationCandidate, type PreopAdministrationView, type PreopPopulation } from "./control-plane.js"
import type { HostClockSignal, TerminologyAgentSignal } from "./signals.js"
import {
  ADVANCED_SETTINGS,
  CLOCK_ZONE_KEY,
  EDITABLE_SETTINGS,
  advancedDisplayValue,
  networkListsState,
  RESEARCH_CLOSED,
  type AdvancedProposal,
  type AdvancedUnit,
  type MaintenanceAgentSignal,
  type OffhostSignal,
  type SettingsProposal,
  SECRETS_ESCROW_OFFER_MS,
  type SecretsEscrowOffer,
  type SiteConfigSignal,
  type SupportBundle,
} from "./maintenance.js"
import type { AttentionItem, AttentionLevel } from "./attention.js"
import type { HostOsSignal } from "./host-os.js"
import type { ReleaseDossier } from "./release-dossier.js"
import { GO_LIVE_OWNERS, GO_LIVE_STAGES, type GoLiveCheck, type GoLiveSignoffView, type GoLiveState, type GoLiveStep, type GoLiveView } from "./go-live.js"
import type { MfaLoginChallenge } from "./auth.js"
import { scoreSwitchesFor } from "./preop-score-switches.js"
import { renderPreopDocuments } from "./preop-documents-ui.js"
import { preopTabFor, renderPostopFormEditor, renderPreopOrderListsEditor, renderPreopSectionsEditor, renderPreopTabs } from "./preop-sections-ui.js"
import { DRUG_COLORS_STYLE, renderDrugColorsPage, type DrugColorsQuery } from "./drug-colors-ui.js"
import { renderOperatingTheatresPage, THEATRES_STYLE } from "./operating-theatres-ui.js"
import { quickLoginTabFor, renderEditingCuesPage, renderQuickLoginPage } from "./quick-login-ui.js"
import { INDICATORS_STYLE, renderIndicatorsPage } from "./indicators-ui.js"
import { INTRAOP_STYLE, renderIntraopPage } from "./intraop-ui.js"
import { READINGS_STYLE, renderReadingsPage } from "./readings-ui.js"
import { ACCEPTANCE_STYLE, renderAcceptancePage } from "./acceptance-ui.js"
import { HISTORY_STYLE, renderHistoryPage, type HistoryQuery } from "./history-ui.js"
import { CARD_PREVIEW_STYLE, renderCardPreviewPage, type CardQuery } from "./card-preview-ui.js"
import { renderLabScanPanel, type LabScanDraft } from "./lab-scan-ui.js"
import type { AcceptanceTrendView, AuditHistoryView, CardPreviewView, IntraopReadingsView } from "./control-plane.js"
import { STATUS_SECURITY_EVENT_CODES } from "./auth.js"
import type { StatusAdminLinkPurpose, StatusAdminSummary } from "./db.js"
import { SEARCH_STYLE, searchBody, withFieldAddresses, type SearchHit } from "./site-search.js"
import { pruneSectionLinks, PREFS_STYLE, SKIN_STYLE, THEME_STYLE, htmlAttributes, isLegacy, legacyProfileLink, NAV_PATHS, skinHeader, ui, availabilityStrips, configureBody, goLiveCard, overviewMap, preferencesBody, rangeSwitch, todoList, usageCard, verdictCard, type AvailabilityRange } from "./ui-shell.js"

const STATUS_LABEL_EN: Record<ComponentStatus, string> = {
  operational: "Operational",
  degraded: "Degraded",
  outage: "Unavailable",
  unknown: "Unknown",
  "not-configured": "Not configured",
}

const STATUS_LABEL_BG: Record<ComponentStatus, string> = {
  operational: "Работи",
  degraded: "С проблеми",
  outage: "Недостъпно",
  unknown: "Неизвестно",
  "not-configured": "Не е настроено",
}

// Exported so a test can assert every code a signal can produce has a message.
// Without that, a new resultCode renders on the page as a bare identifier.
export const CODE_MESSAGE: Record<string, string> = {
  API_READY: "The clinical API is accepting work.",
  API_NOT_LIVE: "The clinical API cannot be reached.",
  API_NOT_READY: "The API is running but cannot currently accept clinical work.",
  DATABASE_REACHABLE: "The clinical database is responding.",
  DATABASE_UNREACHABLE: "The clinical database cannot be reached.",
  HTTP_REACHABLE: "The service is responding.",
  HTTP_UNHEALTHY: "The service returned an unhealthy response.",
  HTTP_UNREACHABLE: "The service cannot be reached.",
  TCP_REACHABLE: "The appliance gateway is responding.",
  TCP_UNREACHABLE: "The appliance gateway cannot be reached.",
  RELEASE_CURRENT: "This appliance is running the newest published release.",
  UPDATE_AVAILABLE: "A newer release has been published. Nothing here has changed; applying it is a separate, deliberate step.",
  UPDATE_DOWNLOADED_READY_TO_APPLY: "A newer release has been downloaded and verified, and is ready to be applied.",
  UPDATE_CHECK_FAILED: "The last check could not reach the release registry, so whether a newer release exists is unknown.",
  UPDATE_CHECK_STALE: "No successful check for a newer release in over two weeks.",
  UPDATE_CHECK_NEVER_RUN: "This appliance has never checked whether a newer release exists.",

  // The update agent. An update in progress is not a fault -- the appliance is
  // doing what it was asked to -- so these read as progress, not alarm.
  UPDATE_AGENT_READY: "The update agent is running. Nothing is waiting to be applied.",
  UPDATE_ACCEPTED: "Your request was received. The agent has it.",
  UPDATE_QUEUED: "Accepted, and waiting for the maintenance window. Nothing changes until then.",
  UPDATE_PREPARING: "Downloading and cryptographically verifying the exact release. Running services are unchanged.",
  UPDATE_PREPARED: "The exact signed release and its images are verified and ready to apply.",
  UPDATE_APPLYING: "Applying the update now. This page will stop responding for a few minutes and will come back on its own.",
  UPDATE_COMPLETED: "The update finished. The release shown above is now the one running.",
  UPDATE_ALREADY_INSTALLED: "That exact release is already installed and verified.",
  UPDATE_CANCELLED: "The waiting update request was explicitly cancelled. No release was changed.",
  UPDATE_PREPARE_FAILED: "The release could not be downloaded and verified. Running services were not changed.",
  UPDATE_APPLY_FAILED: "The prepared release could not be applied. Review the host update log before trying again.",
  UPDATE_ACTIVATION_LOCK_PRESENT: "An interrupted activation lock is present. Inspect it with the supported host recovery command; it is never cleared automatically.",
  UPDATE_ACTIVATION_NEEDS_RECOVERY: "Activation began but did not reach a verified end state. A technician must inspect and recover it before another update.",
  UPDATE_AMBIGUOUS_APPLY: "The agent restarted while an apply was in progress. It will not retry an ambiguous database or service mutation automatically.",
  UPDATE_COMMIT_MISMATCH: "Activation returned, but the installed release identity does not match the prepared release. Technical recovery is required.",
  UPDATE_INFLIGHT_CONFLICT: "More than one in-flight update request exists. Nothing will run until a technician reconciles them.",
  UPDATE_INFLIGHT_MISSING: "Durable state names an accepted update, but its root-owned request is missing. Technical reconciliation is required.",
  UPDATE_INFLIGHT_OWNERSHIP_FAILED: "The host could not take root ownership of the consumed request. It will not run.",
  UPDATE_ORPHANED_INFLIGHT: "A root-owned request exists without matching durable state. It will not run automatically.",
  UPDATE_PREPARED_DESCRIPTOR_INVALID: "Prepared release state is missing, changed, or inconsistent with its verified assets.",
  UPDATE_STATE_CORRUPT: "The root-owned update state failed strict validation. Nothing will be applied automatically.",
  UPDATE_REQUEST_EXPIRED: "The update request exceeded the configured maximum age in days and was refused.",
  UPDATE_REQUEST_FUTURE: "The request time is too far in the future. Check the appliance clock; nothing was applied.",
  UPDATE_REQUEST_LOCK_TIMEOUT: "The update agent could not obtain its request lock. No request was consumed.",
  UPDATE_REQUEST_MALFORMED: "The update request has an invalid or incomplete fixed-field format and was refused.",
  UPDATE_REQUEST_OVERSIZED: "The update request is larger than the allowed intent record and was refused.",
  UPDATE_REQUEST_POLICY_INVALID: "The configured request-age policy is invalid. No request will run until it is corrected.",
  UPDATE_REQUEST_REPLAYED: "That request ID already reached a terminal state and cannot be replayed.",
  UPDATE_REQUEST_UNSAFE: "The update request is not a safe regular file and was refused.",
  UPDATE_TIMEZONE_CALCULATION_FAILED: "The next maintenance-window instant could not be calculated in the configured timezone.",
  UPDATE_FAILED: "The update did not complete and was rolled back. The appliance is running the release it was on before.",
  UPDATE_NEEDS_OPERATOR: "An update stopped part-way and nobody has resolved it. Do not restart the appliance; contact whoever maintains it.",
  UPDATE_AGENT_UNAVAILABLE: "The update agent has not reported for ten minutes. Updates will not be applied until it is running again.",
  UPDATE_AGENT_CONFIGURED_FAILED: "The host update agent is configured but has no valid heartbeat. Browser update controls are unavailable.",
  UPDATE_CONSOLE_ONLY: "This appliance intentionally manages updates from the server console rather than from Status.",
  HOST_OBSERVABILITY_MISSING: "The host monitor has not published a valid observation. This state is unknown, not healthy.",
  HOST_OBSERVABILITY_STALE: "The host observation is more than three minutes old. This state is unknown until the host monitor reports again.",
  HOST_STORAGE_OK: "The monitored host filesystems have adequate free capacity.",
  HOST_STORAGE_LOW: "One or more monitored host filesystems are running low on free capacity.",
  HOST_STORAGE_CRITICAL: "One or more monitored host filesystems are critically low on free capacity.",
  HOST_STORAGE_UNKNOWN: "Host filesystem capacity could not be established.",
  HOST_CLOCK_SYNCHRONIZED: "The host clock reports network synchronization.",
  HOST_CLOCK_UNSYNCHRONIZED: "The host clock is not synchronized. TLS checks and clinical timestamps may be unreliable.",
  HOST_CLOCK_UNKNOWN: "Host clock synchronization could not be established.",
  HOST_BACKUP_FRESH: "The root-protected verified-backup evidence is within the four-hour recovery policy and grace period.",
  HOST_BACKUP_AGING: "The latest root-protected verified-backup evidence is approaching the overdue limit.",
  HOST_BACKUP_OVERDUE: "The latest root-protected verified-backup evidence is overdue.",
  HOST_BACKUP_MISSING: "No valid root-protected verified-backup evidence was found.",
  HOST_BACKUP_EVIDENCE_INVALID: "The root-protected verified-backup evidence is malformed or unsafe.",
  OFFHOST_BACKUP_ACKNOWLEDGED: "The newest verified backup has a current off-host acknowledgement.",
  OFFHOST_BACKUP_AGING: "The latest off-host acknowledgement is aging.",
  OFFHOST_BACKUP_PENDING: "The newest verified local backup is still awaiting off-host acknowledgement.",
  OFFHOST_BACKUP_OVERDUE: "The latest off-host backup acknowledgement is overdue.",
  OFFHOST_BACKUP_MISSING: "An off-host copy hook is configured, but no valid acknowledgement has been recorded.",
  OFFHOST_BACKUP_EVIDENCE_INVALID: "The off-host acknowledgement evidence is malformed or unsafe.",
  OFFHOST_BACKUP_NOT_CONFIGURED: "The appliance still uses the safe deferred hook; encrypted off-host backup is not configured.",
  KEY_ESCROW_ACKNOWLEDGED: "The installation secrets are acknowledged as escrowed off this appliance.",
  KEY_ESCROW_MISSING: "No acknowledgement that .env and secrets/ are escrowed off this appliance. Backups hold only their fingerprints, so losing them would permanently end every stored patient identity.",
  KEY_ESCROW_STALE: "The escrow acknowledgement no longer matches the keys in use. Escrow the current secrets and record it again.",
  KEY_ESCROW_EVIDENCE_INVALID: "The secrets escrow acknowledgement is malformed or unsafe.",
  HOST_UPDATE_AGENT_HEALTHY: "The host update-agent service is active and its heartbeat is current.",
  HOST_UPDATE_AGENT_STALE: "The host update-agent service is inactive or its heartbeat is stale.",
  HOST_UPDATE_AGENT_CONSOLE_ONLY: "Browser-managed updates are intentionally disabled; updates are managed from the host console.",
  HOST_UPDATE_AGENT_UNKNOWN: "The host update-agent installation state could not be established.",
  HOST_CERTIFICATE_VALID: "The HTTPS certificate is currently valid for more than 30 days.",
  HOST_CERTIFICATE_TEMPORARY: "The HTTPS certificate is the temporary one made at installation: no device trusts it and it is not meant to stay.",
  HOST_CERTIFICATE_EXPIRING: "The HTTPS certificate expires within 30 days.",
  HOST_OS_CURRENT: "Ubuntu security updates are automatic and up to date.",
  HOST_OS_REBOOT_SCHEDULED: "Ubuntu needs a restart, which the appliance will do itself in the next update window.",
  HOST_OS_REBOOT_REQUIRED: "Ubuntu needs a server restart to finish installing updates. Restart it from Maintenance.",
  HOST_OS_SECURITY_UPDATES_PENDING: "Ubuntu security updates are waiting and automatic updates have not installed them. Install them from Maintenance.",
  HOST_OS_AUTOMATIC_UPDATES_OFF: "Ubuntu's automatic security updates are switched off or not installed.",
  HOST_OS_AUTOMATIC_UPDATES_FAILED: "Ubuntu's last automatic security update failed.",
  HOST_OS_SUPPORT_ENDING: "Standard support for this Ubuntu release ends within six months.",
  HOST_OS_UNSUPPORTED: "This Ubuntu release no longer receives security fixes.",
  HOST_OS_MISSING: "Host monitoring has not reported Ubuntu's update state.",
  HOST_OS_STALE: "Ubuntu's update state has not been reported for more than three minutes.",
  HOST_CERTIFICATE_EXPIRED: "The HTTPS certificate is expired.",
  HOST_CERTIFICATE_MISSING: "The configured operator-supplied HTTPS certificate is missing or unsafe.",
  HOST_CERTIFICATE_UNKNOWN: "HTTPS certificate expiry could not be established.",
  HOST_SERVICES_HEALTHY: "Every expected long-running appliance service is running and not unhealthy.",
  HOST_SERVICES_DEGRADED: "One or more expected appliance services are absent, stopped, or unhealthy.",
  HOST_SERVICES_UNKNOWN: "The host could not establish Docker service health.",
  HOST_RESTORE_LOCK_CLEAR: "No unfinished or unsafe restore journal is present.",
  HOST_RESTORE_LOCK_PRESENT: "A restore journal has not reached a safe terminal state. Review the supported host restore journal before another destructive operation.",
  HOST_RESTORE_LOCK_INVALID: "Restore lock evidence is malformed, unsafe, or inconsistent with its durable boundary marker.",
  HOST_ACTIVATION_LOCK_CLEAR: "No release activation lock is present.",
  HOST_ACTIVATION_LOCK_PRESENT: "A release activation lock is present. Use the supported host recovery command; never remove it manually.",
  HOST_ACTIVATION_LOCK_INVALID: "The release activation lock is not a safe root-owned private directory.",
  UPDATE_SUPPLY_OFFLINE: "Offline update supply is selected. Releases come from verified USB media.",
  UPDATE_SUPPLY_CONNECTED: "Connected update supply is selected. Releases are downloaded from the public GitHub release and verified by signature; no credentials are needed.",
  UPDATE_SUPPLY_MODE_INVALID: "The update supply mode is invalid; no update route can be considered ready.",
  BACKUP_VERIFIED: "The most recent backup passed checksum verification.",
  BACKUP_AGING: "A verified backup will soon be overdue.",
  BACKUP_OVERDUE: "A verified backup is overdue.",
  BACKUP_SIGNAL_MISSING: "No backup result has been recorded yet.",
  PG_DUMP_FAILED: "The database backup could not be created.",
  ARTIFACT_FINALIZE_FAILED: "The backup artifact could not be finalized.",
  BACKUP_CAPACITY_CHECK_FAILED: "The appliance could not check whether backup storage has enough free space.",
  BACKUP_CAPACITY_REFUSED: "The backup did not start because the required free storage capacity is unavailable.",
  BACKUP_CLOCK_INVALID: "The appliance clock could not provide a valid backup time.",
  BACKUP_COMPATIBILITY_METADATA_INVALID: "The backup compatibility information is invalid.",
  BACKUP_DATABASE_SIZE_FAILED: "The database size could not be measured before backup.",
  BACKUP_DUMP_CATALOG_INVALID: "The backup file catalogue is invalid.",
  BACKUP_FSYNC_FAILED: "The backup could not be synchronized safely to storage.",
  BACKUP_KEY_FINGERPRINT_INVALID: "The backup authentication key fingerprint is invalid.",
  BACKUP_LOCK_FAILED: "The backup process could not secure its exclusive lock.",
  BACKUP_MANIFEST_AUTH_FAILED: "The backup manifest failed authentication.",
  BACKUP_MANIFEST_AUTH_KEY_INVALID: "The key used to authenticate backup manifests is invalid.",
  BACKUP_MANIFEST_FINALIZE_FAILED: "The backup manifest could not be finalized.",
  BACKUP_MARKER_WRITE_FAILED: "The verified-backup marker could not be recorded.",
  BACKUP_MIGRATION_FINGERPRINT_FAILED: "The database migration fingerprint could not be recorded.",
  BACKUP_POSTGRES_VERSION_FAILED: "The PostgreSQL version could not be recorded for recovery compatibility.",
  BACKUP_PUBLISHED_VERIFY_FAILED: "The published backup failed its final verification.",
  BACKUP_RETENTION_PIN_FAILED: "The backup could not be protected from retention cleanup.",
  BACKUP_RUN_ID_INVALID: "The backup run identifier is invalid.",
  BACKUP_SCHEMA_FINGERPRINT_FAILED: "The database schema fingerprint could not be recorded.",
  BACKUP_SIGNAL_WRITE_FAILED: "The final backup result could not be written to Status.",
  BACKUP_TEMP_CREATE_FAILED: "Private temporary backup storage could not be created.",
  CHECKSUM_FAILED: "The backup checksum could not be verified.",
  DELIVERY_WORKER_ACTIVE: "The Central delivery worker is checking in.",
  DELIVERY_WORKER_DELAYED: "The delivery worker check-in is delayed.",
  DELIVERY_WORKER_STALE: "The delivery worker has stopped checking in.",
  API_UNAVAILABLE: "The delivery worker cannot reach the API.",
  PROCESS_REQUEST_REJECTED: "The API rejected the delivery worker request.",
  DELIVERY_WORKER_SIGNAL_MISSING: "No delivery-worker check-in has been recorded yet.",
  MIGRATIONS_CURRENT: "Database migrations are current.",
  MIGRATIONS_FAILED: "A database migration needs technical attention.",
  MIGRATIONS_UNKNOWN: "Migration state could not be established.",
  STORAGE_CAPACITY_OK: "Research export storage has adequate free capacity.",
  STORAGE_CAPACITY_LOW: "Research export storage is running low.",
  STORAGE_CAPACITY_CRITICAL: "Research export storage is almost full.",
  STORAGE_CAPACITY_UNKNOWN: "Storage capacity could not be established.",
  EMAIL_CONFIGURED: "Appliance email is configured.",
  EMAIL_NOT_CONFIGURED: "Appliance email has not been configured.",
  CENTRAL_NOT_CONFIGURED: "This appliance is operating without Central delivery.",
  CENTRAL_ENROLMENT_INCOMPLETE: "Central delivery configuration is incomplete.",
  CENTRAL_READY: "Central delivery is configured.",
  RESEARCH_EXPORTS_OK: "No failed research exports require attention.",
  RESEARCH_EXPORTS_FAILED: "One or more research exports require attention.",
  APPLIANCE_SNAPSHOT_UNAVAILABLE: "The last appliance information is stale or unavailable.",
  PROBE_NOT_CONFIGURED: "This health check has not been configured.",
  API_PROBE_NOT_CONFIGURED: "The API health check has not been configured.",
  DATABASE_PROBE_NOT_CONFIGURED: "The database health check has not been configured.",
  OPERATOR_CREDENTIALS_SYNCHRONIZED: "Clinical and status administrator credentials are synchronized.",
  OPERATOR_CREDENTIALS_DIVERGED: "Clinical and status administrator credentials require reconciliation.",
  OPERATOR_CREDENTIALS_UNKNOWN: "Administrator credential synchronization could not be established.",
  STATUS_HISTORY_AVAILABLE: "Availability history is being stored.",
  STATUS_HISTORY_UNAVAILABLE: "Live checks continue, but status history cannot currently be stored.",
}

export const CODE_MESSAGE_BG: Record<string, string> = {
  API_READY: "Клиничното приложение приема заявки.",
  API_NOT_LIVE: "Няма връзка с клиничното приложение.",
  API_NOT_READY: "Клиничното приложение работи, но в момента не може да приема заявки.",
  DATABASE_REACHABLE: "Клиничната база данни отговаря.",
  DATABASE_UNREACHABLE: "Няма връзка с клиничната база данни.",
  HTTP_REACHABLE: "Услугата отговаря.",
  HTTP_UNHEALTHY: "Услугата отговаря, но съобщава за неизправност.",
  HTTP_UNREACHABLE: "Няма връзка с услугата.",
  TCP_REACHABLE: "Входът на системата отговаря.",
  TCP_UNREACHABLE: "Няма връзка с входа на системата.",
  RELEASE_CURRENT: "Системата използва най-новата публикувана версия.",
  UPDATE_AVAILABLE: "Има по-нова версия. Нищо не е променено; прилагате я вие от „Обновявания“.",
  UPDATE_DOWNLOADED_READY_TO_APPLY: "По-нова версия е изтеглена, проверена и готова за прилагане.",
  UPDATE_CHECK_FAILED: "Последната проверка не стигна до списъка с версии; не е известно дали има нова.",
  UPDATE_CHECK_STALE: "Повече от две седмици няма успешна проверка за по-нова версия.",
  UPDATE_CHECK_NEVER_RUN: "Системата още не е проверявала за по-нова версия.",
  UPDATE_AGENT_READY: "Услугата за поддръжка работи. Няма версия, която чака прилагане.",
  UPDATE_ACCEPTED: "Заявката е приета.",
  UPDATE_QUEUED: "Заявката е приета и чака прозореца за поддръжка. Дотогава нищо няма да се промени.",
  UPDATE_PREPARING: "Версията се изтегля и се проверява по подпис. Работещата система не се променя.",
  UPDATE_PREPARED: "Версията е изтеглена, проверена и готова за прилагане.",
  UPDATE_APPLYING: "Обновяването се прилага. Тази страница няма да отговаря няколко минути и ще се върне сама.",
  UPDATE_COMPLETED: "Обновяването завърши. Показаната по-горе версия вече работи.",
  UPDATE_ALREADY_INSTALLED: "Тази версия вече е инсталирана и проверена.",
  UPDATE_CANCELLED: "Чакащата заявка за обновяване беше отменена. Версията не е променена.",
  UPDATE_PREPARE_FAILED: "Версията не можа да бъде изтеглена и проверена. Работещите услуги не са променени.",
  UPDATE_APPLY_FAILED: "Версията не можа да бъде приложена. ИТ отделът трябва да прегледа журнала на услугата за поддръжка, преди да опита отново.",
  UPDATE_ACTIVATION_LOCK_PRESENT: "Има заключване от прекъснато активиране. Проверете го с поддържаната команда за възстановяване; то никога не се премахва автоматично.",
  UPDATE_ACTIVATION_NEEDS_RECOVERY: "Активирането е започнало, но не е завършило в проверено състояние. Преди следващо обновяване техник трябва да го провери и възстанови.",
  UPDATE_AMBIGUOUS_APPLY: "Услугата за поддръжка се рестартира по време на прилагането. Действие с неясен резултат няма да се повтори автоматично.",
  UPDATE_COMMIT_MISMATCH: "Активирането приключи, но инсталираната версия не съвпада с подготвената. Нужно е техническо възстановяване.",
  UPDATE_INFLIGHT_CONFLICT: "Има повече от една започната заявка за обновяване. Нищо няма да се изпълни, докато техник не ги прегледа.",
  UPDATE_INFLIGHT_MISSING: "Записаното състояние сочи прието обновяване, но защитеното копие на заявката липсва. Нужна е техническа проверка.",
  UPDATE_INFLIGHT_OWNERSHIP_FAILED: "Сървърът не можа да прехвърли приетата заявка към root. Тя няма да бъде изпълнена.",
  UPDATE_ORPHANED_INFLIGHT: "Има защитена заявка без съответно записано състояние. Тя няма да бъде изпълнена автоматично.",
  UPDATE_PREPARED_DESCRIPTOR_INVALID: "Състоянието на подготвената версия липсва, променено е или не съвпада с проверените файлове.",
  UPDATE_STATE_CORRUPT: "Защитеното състояние на обновяванията не премина строгата проверка. Нищо няма да бъде приложено автоматично.",
  UPDATE_REQUEST_EXPIRED: "Заявката е по-стара от допустимия брой дни и е отказана.",
  UPDATE_REQUEST_FUTURE: "Часът на заявката е твърде далеч в бъдещето. Проверете часовника на системата; нищо не е приложено.",
  UPDATE_REQUEST_LOCK_TIMEOUT: "Услугата за поддръжка е заета с друга заявка. Нищо не е прието; опитайте отново.",
  UPDATE_REQUEST_MALFORMED: "Заявката е в невалиден или непълен формат и е отказана.",
  UPDATE_REQUEST_OVERSIZED: "Заявката е по-голяма от допустимото и е отказана.",
  UPDATE_REQUEST_POLICY_INVALID: "Настройката за максимална давност на заявките е невалидна. Заявки няма да се изпълняват, докато не бъде поправена.",
  UPDATE_REQUEST_REPLAYED: "Заявка с този идентификатор вече е приключила и не може да бъде изпълнена повторно.",
  UPDATE_REQUEST_UNSAFE: "Заявката не е безопасен обикновен файл и е отказана.",
  UPDATE_TIMEZONE_CALCULATION_FAILED: "Следващият прозорец за поддръжка не можа да бъде изчислен в настроената часова зона.",
  UPDATE_FAILED: "Обновяването не завърши и промените бяха върнати. Системата работи с предишната версия.",
  UPDATE_NEEDS_OPERATOR: "Обновяването спря по средата и никой не е отстранил проблема. Не рестартирайте системата; свържете се с отговорника за нея.",
  UPDATE_AGENT_UNAVAILABLE: "Услугата за поддръжка не отговаря от 10 min. Обновявания няма да се прилагат, докато не заработи отново.",
  UPDATE_AGENT_CONFIGURED_FAILED: "Услугата за поддръжка на сървъра не отговаря. Обновяване от браузъра не е възможно.",
  UPDATE_CONSOLE_ONLY: "Тази инсталация се обновява от конзолата на сървъра, а не от Status.",
  HOST_OBSERVABILITY_MISSING: "Наблюдението на сървъра не е подало валидни данни. Състоянието е неизвестно, а не изправно.",
  HOST_OBSERVABILITY_STALE: "Данните от сървъра са по-стари от 3 min. Състоянието е неизвестно, докато не дойдат нови.",
  HOST_STORAGE_OK: "Наблюдаваните файлови системи имат достатъчно свободно място.",
  HOST_STORAGE_LOW: "Свободното място в една или повече наблюдавани файлови системи намалява.",
  HOST_STORAGE_CRITICAL: "Свободното място в една или повече наблюдавани файлови системи е критично малко.",
  HOST_STORAGE_UNKNOWN: "Свободното място на сървъра не можа да бъде установено.",
  HOST_CLOCK_SYNCHRONIZED: "Часовникът на сървъра е сверен.",
  HOST_CLOCK_UNSYNCHRONIZED: "Часовникът на сървъра не е сверен: часовете в записите и сертификатите може да са неточни. Под Hyper-V часът идва от хоста, иначе от сървър за време.",
  HOST_CLOCK_UNKNOWN: "Не можа да се установи дали часовникът е сверен.",
  HOST_BACKUP_FRESH: "Има проверено резервно копие от последните 4 h.",
  HOST_BACKUP_AGING: "Провереното резервно копие остарява.",
  HOST_BACKUP_OVERDUE: "Провереното резервно копие е просрочено.",
  HOST_BACKUP_MISSING: "Няма проверено резервно копие.",
  HOST_BACKUP_EVIDENCE_INVALID: "Записът за провереното резервно копие е повреден.",
  OFFHOST_BACKUP_ACKNOWLEDGED: "Най-новото резервно копие е копирано извън сървъра.",
  OFFHOST_BACKUP_AGING: "Последното потвърждение за копие извън сървъра остарява.",
  OFFHOST_BACKUP_PENDING: "Най-новото резервно копие още не е копирано извън сървъра.",
  OFFHOST_BACKUP_OVERDUE: "Последното потвърждение за копие извън сървъра е просрочено.",
  OFFHOST_BACKUP_MISSING: "Настроено е копиране извън сървъра, но все още няма валидно потвърждение.",
  OFFHOST_BACKUP_EVIDENCE_INVALID: "Записът за копие извън сървъра е невалиден или небезопасен.",
  OFFHOST_BACKUP_NOT_CONFIGURED: "Шифрованото копиране извън сървъра не е настроено.",
  KEY_ESCROW_ACKNOWLEDGED: "Потвърдено е, че ключовете и паролите на инсталацията са копирани извън сървъра.",
  KEY_ESCROW_MISSING: "Ключовете и паролите на инсталацията не са копирани извън сървъра. Резервните копия не ги съдържат.",
  KEY_ESCROW_STALE: "Потвърждението вече не съответства на използваните ключове. Направете ново копие на текущите ключове и пароли и го отбележете отново.",
  KEY_ESCROW_EVIDENCE_INVALID: "Потвърждението за копие на ключовете и паролите е невалидно или небезопасно.",
  HOST_UPDATE_AGENT_HEALTHY: "Услугата за поддръжка на сървъра работи.",
  HOST_UPDATE_AGENT_STALE: "Услугата за поддръжка на сървъра не работи или не отговаря.",
  HOST_UPDATE_AGENT_CONSOLE_ONLY: "Обновяването от браузъра е умишлено изключено; използва се конзолата на сървъра.",
  HOST_UPDATE_AGENT_UNKNOWN: "Не можа да се установи дали услугата за поддръжка е инсталирана.",
  HOST_CERTIFICATE_VALID: "HTTPS сертификатът е валиден още повече от 30 дни.",
  HOST_CERTIFICATE_TEMPORARY: "HTTPS сертификатът е временният, направен при инсталирането: никое устройство не му вярва и не е предвиден да остане.",
  HOST_CERTIFICATE_EXPIRING: "HTTPS сертификатът изтича в следващите 30 дни.",
  HOST_OS_CURRENT: "Обновяванията за сигурност на Ubuntu се инсталират автоматично и навреме.",
  HOST_OS_REBOOT_SCHEDULED: "Ubuntu трябва да се рестартира и системата ще го направи сама в следващия прозорец за обновявания.",
  HOST_OS_REBOOT_REQUIRED: "Ubuntu трябва да рестартира сървъра, за да завърши обновяванията. Рестартирайте го от „Поддръжка“.",
  HOST_OS_SECURITY_UPDATES_PENDING: "Има чакащи обновявания за сигурност на Ubuntu, които автоматичното обновяване не е инсталирало. Инсталирайте ги от „Поддръжка“.",
  HOST_OS_AUTOMATIC_UPDATES_OFF: "Автоматичните обновявания за сигурност на Ubuntu са изключени или не са инсталирани.",
  HOST_OS_AUTOMATIC_UPDATES_FAILED: "Последното автоматично обновяване за сигурност на Ubuntu не успя.",
  HOST_OS_SUPPORT_ENDING: "Стандартната поддръжка на тази версия на Ubuntu приключва до шест месеца.",
  HOST_OS_UNSUPPORTED: "Тази версия на Ubuntu вече не получава поправки за сигурност.",
  HOST_OS_MISSING: "Наблюдението на сървъра не е отчело състоянието на обновяванията на Ubuntu.",
  HOST_OS_STALE: "Състоянието на обновяванията на Ubuntu не е отчитано повече от 3 min.",
  HOST_CERTIFICATE_EXPIRED: "HTTPS сертификатът е изтекъл.",
  HOST_CERTIFICATE_MISSING: "Сертификатът за HTTPS, предоставен от болницата, липсва или е небезопасен.",
  HOST_CERTIFICATE_UNKNOWN: "Срокът на HTTPS сертификата не можа да бъде установен.",
  HOST_SERVICES_HEALTHY: "Всички очаквани услуги на системата работят и са изправни.",
  HOST_SERVICES_DEGRADED: "Една или повече от очакваните услуги липсват, спрени са или не са изправни.",
  HOST_SERVICES_UNKNOWN: "Състоянието на Docker услугите не можа да бъде установено.",
  HOST_RESTORE_LOCK_CLEAR: "Няма незавършено или небезопасно възстановяване.",
  HOST_RESTORE_LOCK_PRESENT: "Има възстановяване, което не е завършило безопасно. Прегледайте журнала за възстановяване на сървъра преди друга операция, която променя данни.",
  HOST_RESTORE_LOCK_INVALID: "Записът за заключване при възстановяване е невалиден, небезопасен или не съответства на запазения си маркер.",
  HOST_ACTIVATION_LOCK_CLEAR: "Няма заключване за активиране на версия.",
  HOST_ACTIVATION_LOCK_PRESENT: "Има заключване за активиране на версия. Използвайте поддържаната команда за възстановяване на сървъра и никога не го премахвайте ръчно.",
  HOST_ACTIVATION_LOCK_INVALID: "Заключването за активиране на версия не е в защитена директория, достъпна само за root.",
  UPDATE_SUPPLY_OFFLINE: "Избрани са обновявания без интернет. Версиите идват от проверен USB носител.",
  UPDATE_SUPPLY_CONNECTED: "Избрани са обновявания през интернет. Версиите се изтеглят от публичните издания в GitHub и се проверяват по подпис; не са нужни данни за достъп.",
  UPDATE_SUPPLY_MODE_INVALID: "Начинът на обновяване е невалиден; обновяванията не работят.",
  BACKUP_VERIFIED: "Последното резервно копие премина проверката на контролната сума.",
  BACKUP_AGING: "Провереното резервно копие скоро ще бъде просрочено.",
  BACKUP_OVERDUE: "Провереното резервно копие е просрочено.",
  BACKUP_SIGNAL_MISSING: "Все още няма записан резултат от резервно копиране.",
  PG_DUMP_FAILED: "Резервното копие на базата данни не можа да бъде създадено.",
  ARTIFACT_FINALIZE_FAILED: "Файлът с резервното копие не можа да бъде завършен.",
  BACKUP_CAPACITY_CHECK_FAILED: "Не можа да се провери дали има достатъчно свободно място за резервното копие.",
  BACKUP_CAPACITY_REFUSED: "Резервното копиране не започна, защото няма достатъчно свободно място.",
  BACKUP_CLOCK_INVALID: "Часовникът на системата не даде валиден час за резервното копие.",
  BACKUP_COMPATIBILITY_METADATA_INVALID: "Данните за съвместимост на резервното копие са невалидни.",
  BACKUP_DATABASE_SIZE_FAILED: "Размерът на базата данни не можа да бъде измерен преди резервното копиране.",
  BACKUP_DUMP_CATALOG_INVALID: "Каталогът с файловете на резервното копие е невалиден.",
  BACKUP_FSYNC_FAILED: "Резервното копие не можа да бъде записано надеждно на диска.",
  BACKUP_KEY_FINGERPRINT_INVALID: "Отпечатъкът на ключа за удостоверяване на резервните копия е невалиден.",
  BACKUP_LOCK_FAILED: "Процесът за резервно копиране не можа да получи изключителен достъп.",
  BACKUP_MANIFEST_AUTH_FAILED: "Манифестът на резервното копие не премина проверката за автентичност.",
  BACKUP_MANIFEST_AUTH_KEY_INVALID: "Ключът за удостоверяване на манифестите на резервните копия е невалиден.",
  BACKUP_MANIFEST_FINALIZE_FAILED: "Манифестът на резервното копие не можа да бъде завършен.",
  BACKUP_MARKER_WRITE_FAILED: "Отметката за проверено резервно копие не можа да бъде записана.",
  BACKUP_MIGRATION_FINGERPRINT_FAILED: "Отпечатъкът на миграциите на базата данни не можа да бъде записан.",
  BACKUP_POSTGRES_VERSION_FAILED: "Версията на PostgreSQL не можа да бъде записана за проверка на възстановяването.",
  BACKUP_PUBLISHED_VERIFY_FAILED: "Публикуваното резервно копие не премина окончателната проверка.",
  BACKUP_RETENTION_PIN_FAILED: "Резервното копие не можа да бъде защитено от автоматичното изтриване на стари копия.",
  BACKUP_RUN_ID_INVALID: "Идентификаторът на резервното копиране е невалиден.",
  BACKUP_SCHEMA_FINGERPRINT_FAILED: "Отпечатъкът на схемата на базата данни не можа да бъде записан.",
  BACKUP_SIGNAL_WRITE_FAILED: "Крайният резултат от резервното копиране не можа да бъде записан в Status.",
  BACKUP_TEMP_CREATE_FAILED: "Не можа да бъде създадено защитено временно място за резервното копие.",
  CHECKSUM_FAILED: "Контролната сума на резервното копие не можа да бъде потвърдена.",
  DELIVERY_WORKER_ACTIVE: "Изпращането към Central работи.",
  DELIVERY_WORKER_DELAYED: "Сигналът от процеса за изпращане закъснява.",
  DELIVERY_WORKER_STALE: "Процесът за изпращане спря да подава сигнал.",
  API_UNAVAILABLE: "Процесът за изпращане няма връзка с API.",
  PROCESS_REQUEST_REJECTED: "API отхвърли заявката на процеса за изпращане.",
  DELIVERY_WORKER_SIGNAL_MISSING: "Все още няма сигнал от процеса за изпращане.",
  MIGRATIONS_CURRENT: "Миграциите на базата данни са актуални.",
  MIGRATIONS_FAILED: "Миграция на базата данни изисква техническа намеса.",
  MIGRATIONS_UNKNOWN: "Състоянието на миграциите не можа да бъде установено.",
  STORAGE_CAPACITY_OK: "Има достатъчно свободно място за изследователски експорти.",
  STORAGE_CAPACITY_LOW: "Свободното място за изследователски експорти намалява.",
  STORAGE_CAPACITY_CRITICAL: "Мястото за изследователски експорти е почти изчерпано.",
  STORAGE_CAPACITY_UNKNOWN: "Свободното място не можа да бъде установено.",
  EMAIL_CONFIGURED: "Електронната поща на системата е настроена.",
  EMAIL_NOT_CONFIGURED: "Електронната поща на системата не е настроена.",
  CENTRAL_NOT_CONFIGURED: "Системата работи без изпращане към Central.",
  CENTRAL_ENROLMENT_INCOMPLETE: "Настройката за изпращане към Central не е завършена.",
  CENTRAL_READY: "Изпращането към Central е настроено.",
  RESEARCH_EXPORTS_OK: "Няма неуспешни изследователски експорти, които изискват внимание.",
  RESEARCH_EXPORTS_FAILED: "Един или повече изследователски експорти изискват внимание.",
  APPLIANCE_SNAPSHOT_UNAVAILABLE: "Последните данни за системата са остарели или недостъпни.",
  PROBE_NOT_CONFIGURED: "Тази проверка не е настроена.",
  API_PROBE_NOT_CONFIGURED: "Проверката на API не е настроена.",
  DATABASE_PROBE_NOT_CONFIGURED: "Проверката на базата данни не е настроена.",
  OPERATOR_CREDENTIALS_SYNCHRONIZED: "Данните за вход на системния администратор в клиничното приложение и в Status съвпадат.",
  OPERATOR_CREDENTIALS_DIVERGED: "Данните за вход на системния администратор в клиничното приложение и в Status се различават и трябва да се изравнят.",
  OPERATOR_CREDENTIALS_UNKNOWN: "Не можа да се установи дали данните за вход на администратора съвпадат.",
  STATUS_HISTORY_AVAILABLE: "Историята на достъпността се записва.",
  STATUS_HISTORY_UNAVAILABLE: "Текущите проверки продължават, но историята временно не може да се записва.",
}

export const EVENT_MESSAGE_BG: Record<string, string> = {
  AUDIT_WRITE_FAILED: "Неуспешен запис в клиничния одитен журнал",
  EMAIL_DELIVERY_FAILED: "Системен имейл не можа да бъде изпратен",
  AI_PROVIDER_REQUEST_FAILED: "Неуспешна заявка към ИИ (незадължителна функция)",
  RESEARCH_EXPORT_WORKER_FAILED: "Неуспешна обработка на изследователски експорт",
  CENTRAL_DELIVERY_FAILED: "Неуспешно изпращане към Central — ще има нов опит",
  CLINICAL_DATA_SYNC_FAILED: "Неуспешна синхронизация на клинични данни",
  CLINICAL_WRITE_FAILED: "Неуспешна операция с клиничен запис",
  RESEARCH_REQUEST_FAILED: "Неуспешна изследователска заявка",
  CLINICAL_DOCUMENT_RENDER_FAILED: "Клиничен документ не можа да бъде създаден",
  CLINICAL_RULES_OPERATION_FAILED: "Неуспешна операция с клинични правила",
  APPLIANCE_OPERATOR_CHANGED: "Данните за вход на системния администратор са променени",
  STATUS_AUTH_INITIALIZED: "Създадени са данните за вход на системния администратор в Status",
  STATUS_AUTH_CHANGE_PREPARED: "Подготвена е промяна на данните за вход на системния администратор",
  STATUS_AUTH_CHANGED: "Данните за вход на системния администратор в Status са променени",
  STATUS_AUTH_CHANGE_ABORTED: "Чакаща промяна на данните за вход на системния администратор е отменена",
  STATUS_RECOVERY_TOKEN_ISSUED: "Издаден е еднократен токен за възстановяване за Status",
  STATUS_LOGIN_SUCCEEDED: "Системен администратор влезе в Status",
  STATUS_RECOVERY_LOGIN_SUCCEEDED: "Използван е токен за възстановяване за Status",
  STATUS_LOGIN_FAILED: "Неуспешен опит за вход в Status",
  STATUS_LOGIN_RATE_LIMITED: "Входът в Status е временно ограничен след много опити",
  STATUS_MFA_CHALLENGE_ISSUED: "Поискано е двуфакторно удостоверяване при вход в Status",
  STATUS_MFA_ENROLLED: "Системният администратор включи двуфакторно удостоверяване за Status",
  STATUS_MFA_LOGIN_SUCCEEDED: "Системен администратор влезе в Status с двуфакторно удостоверяване",
  STATUS_MFA_RECOVERY_CODE_USED: "Използван е еднократен код за възстановяване при вход в Status",
  STATUS_MFA_LOGIN_FAILED: "Неуспешно двуфакторно удостоверяване при вход в Status",
  STATUS_MFA_LOGIN_RATE_LIMITED: "Двуфакторното удостоверяване в Status е временно ограничено след много опити",
  STATUS_REAUTH_SUCCEEDED: "Действие с повишен риск в Status е потвърдено с парола",
  STATUS_REAUTH_FAILED: "Неуспешно потвърждаване на действие с повишен риск в Status",
  STATUS_REAUTH_RATE_LIMITED: "Действията с повишен риск в Status са временно ограничени след много опити",
  STATUS_ADMIN_CREATED: "Създаден е администратор на Status",
  STATUS_ADMIN_ACTIVATION_ISSUED: "Издадена е връзка за активиране на администратор на Status",
  STATUS_ADMIN_ACTIVATED: "Администратор на Status е активиран",
  STATUS_ADMIN_RECOVERY_ISSUED: "Издадена е връзка за възстановяване на администратор на Status",
  STATUS_ADMIN_RECOVERED: "Администратор на Status завърши възстановяване",
  STATUS_ADMIN_SUSPENDED: "Администратор на Status е блокиран",
  STATUS_TERMINOLOGY_IMPORT_REQUESTED: "Заявено е зареждане на пакет с номенклатури",
  STATUS_TERMINOLOGY_RESUME_REQUESTED: "Заявено е продължаване на зареждането на номенклатури",
  STATUS_TERMINOLOGY_ROLLBACK_REQUESTED: "Заявено е връщане на предишните номенклатури",
  STATUS_TERMINOLOGY_FINALIZE_REQUESTED: "Заявено е окончателно изтриване на предишните номенклатури",
  STATUS_GO_LIVE_SIGNOFF_RECORDED: "Записано е потвърждение за пускане в работа",
  STATUS_GO_LIVE_SIGNOFF_WITHDRAWN: "Оттеглено е потвърждение за пускане в работа",
  STATUS_MAINTENANCE_BACKUP_REQUESTED: "Заявено е резервно копие от Status",
  STATUS_MAINTENANCE_DRILL_REQUESTED: "Заявено е пробно възстановяване от Status",
  STATUS_MAINTENANCE_SETTINGS_REQUESTED: "Заявена е промяна на настройките на инсталацията от Status",
  STATUS_MAINTENANCE_OFFHOST_TEST_REQUESTED: "Заявена е проверка на връзката за копия извън сървъра от Status",
  STATUS_MAINTENANCE_OFFHOST_DRILL_REQUESTED: "Заявена е проверка от копието извън сървъра от Status",
  STATUS_MAINTENANCE_OFFHOST_CONFIG_REQUESTED: "Заявено е задаване на място за копиране извън сървъра от Status",
  STATUS_MAINTENANCE_OFFHOST_DISABLE_REQUESTED: "Заявено е изключване на копията извън сървъра от Status",
  STATUS_MAINTENANCE_ADVANCED_REQUESTED: "Заявена е промяна на разширените настройки от Status",
  STATUS_MAINTENANCE_OS_UPDATE_REQUESTED: "Заявено е инсталиране на обновявания за сигурност на Ubuntu от Status",
  STATUS_MAINTENANCE_OS_CHECK_REQUESTED: "Заявена е проверка за системни обновявания от Status",
  STATUS_MAINTENANCE_OS_UPGRADE_REQUESTED: "Заявено е обновяване на сървъра (Ubuntu и Docker) от Status",
  STATUS_MAINTENANCE_OS_REBOOT_REQUESTED: "Заявено е рестартиране на сървъра от Status",
  STATUS_MAINTENANCE_SUPPORT_BUNDLE_REQUESTED: "Заявен е пакет за поддръжка от Status",
  STATUS_MAINTENANCE_ROTATION_REQUESTED: "Заявена е смяна на вътрешните пароли от Status",
  STATUS_MAINTENANCE_ESCROW_REQUESTED: "Заявено е копие на ключовете и паролите от Status",
  STATUS_SECRETS_ESCROW_DOWNLOADED: "Копие на ключовете и паролите е изтеглено от Status",
  STATUS_MAINTENANCE_REQUEST_WRITE_FAILED: "Заявка за поддръжка не можа да бъде записана на сървъра",
}

for (const code of STATUS_SECURITY_EVENT_CODES) {
  if (!EVENT_MESSAGE_BG[code]) throw new Error(`Missing Bulgarian Status security event: ${code}`)
}

const COMPONENT_LABEL_BG: Record<string, string> = {
  api: "Клинично приложение (API)",
  database: "Клинична база данни",
  web: "Клинично уеб приложение",
  pwa: "Мобилно приложение (PWA)",
  browser: "Сайт за изследвания",
  proxy: "Вход на системата",
  backup: "Проверено резервно копие",
  retention: "Изтриване на данни с изтекъл срок",
  "case-close": "Автоматично приключване на случаи",
  "delivery-worker": "Процес за изпращане към Central",
  "appliance-update": "Версия на инсталацията",
  "update-agent": "Услуга за поддръжка на сървъра",
  "host-storage": "Дисково пространство на сървъра",
  "host-clock": "Часовник на сървъра",
  "host-backup": "Актуалност на резервното копие",
  "offhost-backup": "Копие извън сървъра",
  "key-escrow": "Копие на ключовете и паролите",
  "host-update-agent": "Услуга за поддръжка (проверка на сървъра)",
  "host-certificate": "Срок на HTTPS сертификата",
  "host-os": "Обновявания за сигурност на Ubuntu",
  "host-services": "Услуги на сървъра",
  "host-restore-lock": "Заключване при възстановяване",
  "host-activation-lock": "Заключване при активиране на версия",
  "update-supply": "Начин на обновяване",
  migrations: "Миграции на базата данни",
  "research-storage": "Място за изследователски експорти",
  email: "Системна електронна поща",
  central: "Изпращане към Central",
  "research-exports": "Изследователски експорти",
  "operator-credentials": "Данни за вход на системния администратор",
  "status-history": "История на достъпността",
}

export function statusLabel(status: ComponentStatus, locale: StatusLocale): string {
  return (locale === "bg" ? STATUS_LABEL_BG : STATUS_LABEL_EN)[status]
}

export function codeMessage(code: string, locale: StatusLocale, fallback: string): string {
  return (locale === "bg" ? CODE_MESSAGE_BG[code] : CODE_MESSAGE[code]) ?? fallback
}

export function componentLabel(component: { component: string; label: string }, locale: StatusLocale): string {
  return locale === "bg" ? COMPONENT_LABEL_BG[component.component] ?? component.label : component.label
}

export function utcDate(value: number, locale: StatusLocale): string {
  return new Date(value).toLocaleString(locale === "bg" ? "bg-BG" : "en-GB", { timeZone: "UTC" })
}

const PAGE_STYLE = `
:root{color-scheme:light;--ink:#252521;--muted:#6d6b63;--line:#deddd6;--paper:#f7f6f2;--card:#fff;--good:#17804b;--warn:#aa6400;--bad:#b42b35;--unknown:#73716a;--info:#2864a8;font:16px/1.5 ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif}
*{box-sizing:border-box}body{margin:0;background:var(--paper);color:var(--ink)}a{color:inherit}.shell{width:min(1040px,calc(100% - 2rem));margin:auto}.top{display:flex;align-items:center;justify-content:space-between;padding:1.25rem 0}.brand{font-weight:760;letter-spacing:-.02em}.subbrand{color:var(--muted);font-size:.86rem}.banner{border-radius:14px;padding:1.15rem 1.25rem;color:#fff;margin:.75rem 0 2rem;display:flex;gap:.8rem;align-items:center}.banner.good{background:var(--good)}.banner.warn{background:var(--warn)}.banner.bad{background:var(--bad)}.banner.unknown{background:var(--unknown)}.banner strong{font-size:1.12rem}.dot{display:inline-grid;place-items:center;width:1.35rem;height:1.35rem;border:2px solid currentColor;border-radius:50%;font-size:.75rem;font-weight:bold;flex:none}.section{margin:2rem 0}.section h2{font-size:1.05rem;margin:0 0 .65rem}.card{background:var(--card);border:1px solid var(--line);border-radius:12px;overflow:hidden}.component{padding:1rem 1.1rem;border-bottom:1px solid var(--line)}.component:last-child{border-bottom:0}.component-head{display:flex;align-items:flex-start;justify-content:space-between;gap:1rem}.component-name{font-weight:670}.component-detail{font-size:.86rem;color:var(--muted);margin-top:.2rem}.state{white-space:nowrap;font-weight:650;font-size:.9rem}.state::before{content:"";display:inline-block;width:.62rem;height:.62rem;border-radius:50%;background:currentColor;margin-right:.4rem}.step-action{margin-top:.5rem}
.step-action a{font-weight:650;text-decoration:underline}
.step-command{display:inline-block;font-family:ui-monospace,SFMono-Regular,Consolas,monospace;font-size:.85rem;background:var(--line);border-radius:6px;padding:.25rem .5rem;overflow-wrap:anywhere}
.state.operational{color:var(--good)}.state.degraded{color:var(--warn)}.state.outage{color:var(--bad)}.state.unknown,.state.not-configured{color:var(--unknown)}.history{display:flex;gap:2px;height:1.65rem;margin-top:.85rem}.day{flex:1;min-width:2px;border-radius:2px;background:#ccc}.day.operational{background:#69bd8d}.day.degraded{background:#e9b361}.day.outage{background:#dd747b}.day.unknown,.day.not-configured{background:#d7d5ce}.history-caption{display:flex;justify-content:space-between;color:var(--muted);font-size:.72rem;margin-top:.2rem}.timeline{list-style:none;padding:0;margin:0}.timeline li{padding:1rem 1.1rem;border-bottom:1px solid var(--line)}.timeline li:last-child{border-bottom:0}.timeline time{display:block;color:var(--muted);font-size:.82rem}.pill{font-size:.74rem;font-weight:700;text-transform:uppercase;letter-spacing:.04em}.pill.info{color:var(--info)}.pill.warning{color:var(--warn)}.pill.critical{color:var(--bad)}.empty{padding:1.2rem;color:var(--muted)}.facts{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:.7rem;padding:1rem}.fact{border:1px solid var(--line);border-radius:9px;padding:.75rem}.fact b{display:block;font-size:.76rem;text-transform:uppercase;color:var(--muted);letter-spacing:.04em}.login-wrap{min-height:100vh;display:grid;place-items:center;padding:1rem}.login{width:min(460px,100%);background:var(--card);border:1px solid var(--line);border-radius:14px;padding:1.5rem}.login h1{margin:.2rem 0}.login p{color:var(--muted)}label{font-weight:650;display:block;margin-top:1rem}input,select,textarea{font:inherit;width:100%;border:1px solid #aaa89f;border-radius:8px;padding:.7rem;margin-top:.3rem;background:#fff;color:var(--ink)}textarea{min-height:7rem;resize:vertical}button{font:inherit;font-weight:700;border:0;border-radius:8px;padding:.7rem 1rem;background:var(--ink);color:white;margin-top:1.25rem;cursor:pointer}.logout{margin:0}.logout button{margin:0;background:transparent;color:var(--ink);border:1px solid var(--line);padding:.4rem .7rem}.header-actions{display:flex;align-items:center;gap:.55rem}.top{flex-wrap:wrap;gap:.6rem 1rem}.ident{min-width:0}a.brand{text-decoration:none}.statusnav{display:flex;flex-wrap:wrap;gap:.15rem .35rem;order:3;width:100%;border-top:1px solid var(--line);padding-top:.55rem}.statusnav a{text-decoration:none;color:var(--muted);font-weight:650;font-size:.9rem;padding:.5rem .7rem;border-radius:8px;min-height:2.4rem;display:inline-flex;align-items:center}.statusnav a:hover{background:var(--card);color:var(--ink)}.statusnav a[aria-current=page]{color:var(--ink);background:var(--card);box-shadow:inset 0 -2px 0 var(--ink)}.statusnav a:focus-visible{outline:2px solid var(--ink);outline-offset:2px}.subnav{order:0;border-top:0;border-bottom:1px solid var(--line);padding:0 0 .5rem;margin:0 0 1.1rem}.language{display:flex;gap:.25rem;margin:0}.language button{margin:0;padding:.35rem .55rem;background:transparent;color:var(--ink);border:1px solid var(--line)}.language button[aria-pressed=true]{background:var(--ink);color:#fff}.login .language{justify-content:flex-end;margin-bottom:.75rem}.language-label{font-size:.78rem;color:var(--muted);align-self:center;margin-right:.2rem}.language-links{display:flex;justify-content:flex-end;gap:.35rem;margin-bottom:.75rem}.language-links a{border:1px solid var(--line);border-radius:8px;padding:.35rem .55rem;text-decoration:none}.language-links a[aria-current=true]{background:var(--ink);color:#fff}button.danger{background:var(--bad)}.error{border-left:4px solid var(--bad);background:#fff0f0;color:#711b22;padding:.75rem}.notice{border-left:4px solid var(--good);background:#effaf4;color:#185735;padding:.75rem}.score-partial{border-left:4px solid var(--warn);background:#fff8ec;color:#5c3d06;padding:.6rem .75rem;margin:.6rem 0 0}.score-partial[hidden]{display:none}.divider{display:flex;align-items:center;gap:.7rem;color:var(--muted);margin:1.3rem 0}.divider::before,.divider::after{content:"";height:1px;background:var(--line);flex:1}.foot{color:var(--muted);font-size:.8rem;padding:1rem 0 2.5rem}.form-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.2rem 1rem}.form-grid .wide{grid-column:1/-1}.account-row{display:grid;grid-template-columns:minmax(180px,1.4fr) minmax(150px,1fr) minmax(145px,.8fr) auto;gap:1rem;align-items:center;padding:1rem 1.1rem;border-bottom:1px solid var(--line)}.account-row:last-child{border-bottom:0}.account-actions{display:flex;flex-wrap:wrap;gap:.4rem;justify-content:flex-end}.account-actions form{margin:0}.account-actions button{margin:0;padding:.45rem .65rem;font-size:.82rem}.admin-action{border-top:1px solid var(--line);margin-top:.6rem;padding-top:.25rem}.admin-action summary{font-weight:650;cursor:pointer}.admin-action button{margin-top:.7rem}.secret{font:600 .9rem/1.45 ui-monospace,SFMono-Regular,Consolas,monospace;direction:ltr}.secret-card{border:3px solid var(--ink);padding:1.25rem;background:#fff}.secret-card h2{margin-top:0}.sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}.check-actions{display:flex;flex-wrap:wrap;gap:0 .75rem}.check-actions form{margin:0}
.qr{display:grid;place-items:center;margin:1rem auto;padding:.5rem;width:max-content;max-width:100%;border:1px solid var(--line);background:#fff}.qr svg{display:block;max-width:248px;width:100%;height:auto}.checks{display:grid;gap:.45rem;margin:.75rem 0}.checks.cols{grid-template-columns:repeat(auto-fill,minmax(17rem,1fr));gap:.15rem 1.2rem}.checks.cols .mono{white-space:nowrap;overflow-wrap:normal}.check{display:flex;align-items:flex-start;gap:.55rem;font-weight:500;margin:.25rem 0}.check input{width:auto;flex:none;margin:.25rem 0 0}.pad{padding:1rem}.mono{font-family:ui-monospace,SFMono-Regular,Consolas,monospace;overflow-wrap:anywhere}fieldset{border:1px solid var(--line);border-radius:9px;padding:.75rem 1rem;margin-top:1rem}legend{font-weight:650;padding:0 .3rem}
.preop-population{display:none}.preop-population:target,.preop-populations:not(:has(.preop-population:target)) .preop-population[data-default]{display:block}.preop-switch{display:flex;gap:.4rem;margin:.8rem 0}.preop-switch a{border:1px solid var(--line);border-radius:999px;padding:.35rem .9rem;text-decoration:none}.preop-populations:has(#preop-adults:target) .preop-switch a[data-population="ADULT"],.preop-populations:has(#preop-children:target) .preop-switch a[data-population="PEDIATRIC"],.preop-populations:not(:has(.preop-population:target)) .preop-switch a[data-population="ADULT"]{background:var(--info);color:#fff;border-color:var(--info)}.preop-group-heading{margin:1.2rem 0 .4rem}
.preop-populations:has(.preop-population[data-pop="ADULT"]:target) .preop-switch a[data-population="ADULT"],.preop-populations:has(.preop-population[data-pop="PEDIATRIC"]:target) .preop-switch a[data-population="PEDIATRIC"]{background:var(--info);color:#fff;border-color:var(--info)}
.order-number{width:5.5rem;margin:0}
.preop-tabs{margin:.2rem 0 .9rem}.consent-text{font-weight:400;line-height:1.5;min-height:24rem}.preop-order-panel{margin:.4rem 0 1rem}.preop-order-list,.preop-fixed-list{list-style:none;padding:0;margin:.6rem 0 0;display:grid;gap:.3rem}.preop-order-row{display:grid;grid-template-columns:auto auto minmax(0,1fr) auto auto auto;gap:.6rem;align-items:center;border:1px solid var(--line);border-radius:9px;padding:.4rem .6rem;background:var(--card)}.preop-fixed-row{display:grid;grid-template-columns:minmax(0,1fr) auto auto;gap:.6rem;align-items:center;border:1px solid var(--line);border-radius:9px;padding:.4rem .6rem;background:var(--card)}.preop-order-label .component-detail{display:block}.preop-row-switches{display:flex;gap:1rem;white-space:nowrap}.preop-row-switches .check{margin:0}.preop-order-number{width:5.5rem;margin:0}.preop-order-js .preop-order-number{display:none}.preop-order-row.is-dragging{opacity:.55}.preop-order-row.is-drag-over{border-color:var(--info)}.preop-drag-handle{margin:0;padding:.35rem .55rem;background:transparent;color:var(--muted);border:1px solid var(--line);cursor:grab;font-size:1.1rem;line-height:1}.preop-order-position{font-variant-numeric:tabular-nums;color:var(--muted);min-width:2ch;text-align:right}.preop-order-label{min-width:0}.preop-order-label strong{display:block;overflow-wrap:anywhere}.preop-order-actions{display:flex;gap:.25rem}.preop-order-actions button{margin:0;padding:.35rem .55rem;font-size:.85rem}.preop-order-actions button:disabled{opacity:.4;cursor:not-allowed}
${DRUG_COLORS_STYLE}
${THEATRES_STYLE}
${INDICATORS_STYLE}
${INTRAOP_STYLE}
${READINGS_STYLE}${ACCEPTANCE_STYLE}${HISTORY_STYLE}${CARD_PREVIEW_STYLE}
@media(max-width:760px){.shell{width:min(100% - 1rem,1040px)}.component{padding:.85rem}.component-head{display:block}.state{display:block;margin-top:.35rem}.history{gap:1px}.top{padding:.8rem .2rem}.subbrand{display:none}.statusnav{gap:.1rem}.statusnav a{flex:1 1 auto;justify-content:center;min-height:2.75rem}.form-grid{grid-template-columns:1fr}.account-row{grid-template-columns:1fr}.account-actions{justify-content:flex-start}}
@media(max-width:760px){.preop-order-row{grid-template-columns:auto auto minmax(0,1fr)}.preop-row-switches,.preop-order-number,.preop-order-actions{grid-column:3}.preop-order-actions{justify-content:flex-start}.preop-fixed-row{grid-template-columns:minmax(0,1fr)}}
@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}}
@media print{body{background:#fff}.no-print,.header-actions,.statusnav,.foot{display:none!important}.shell{width:100%}.secret-card{break-inside:avoid}.secret{font-size:10pt;min-height:9rem}}
`

export function languageSwitcher(locale: StatusLocale, returnTo: string): string {
  return `<form class="language" method="post" action="/status/language"><span class="language-label">${localize(locale, "Language", "Език")}</span><input type="hidden" name="returnTo" value="${escapeHtml(returnTo)}"><button type="submit" name="locale" value="bg" lang="bg" aria-pressed="${locale === "bg"}">БГ</button><button type="submit" name="locale" value="en" lang="en" aria-pressed="${locale === "en"}">EN</button></form>`
}

/** Which Status session is looking. Mirrors auth.ts's session `kind`. */
export type StatusNavAudience = "password" | "recovery"

export type StatusNavPath =
  | "/status/"
  | "/status/go-live"
  | "/status/accounts"
  | "/status/control"
  | "/status/terminology"
  | "/status/maintenance"
  | "/status/release"

/**
 * The authenticated Status destinations, in the order they are shown.
 *
 * One registry rather than a conditional in each renderer: which pages a
 * session may open is a fact about the session, and it was previously implied
 * five times over by whichever links a given page happened to print at the
 * bottom. `audiences` is navigation only -- every route still enforces its own
 * server-side check, and hiding a link is never authorization.
 */
export const STATUS_NAV: readonly {
  path: StatusNavPath
  en: string
  bg: string
  audiences: readonly StatusNavAudience[]
}[] = [
  { path: "/status/", en: "Status", bg: "Състояние", audiences: ["password", "recovery"] },
  { path: "/status/go-live", en: "Go-live", bg: "Пускане в работа", audiences: ["password", "recovery"] },
  { path: "/status/accounts", en: "Accounts", bg: "Профили", audiences: ["password"] },
  { path: "/status/control", en: "Hospital controls", bg: "Управление", audiences: ["password"] },
  { path: "/status/terminology", en: "Terminology", bg: "Терминология", audiences: ["password", "recovery"] },
  { path: "/status/maintenance", en: "Maintenance", bg: "Поддръжка", audiences: ["password", "recovery"] },
  { path: "/status/release", en: "Updates", bg: "Обновявания", audiences: ["password", "recovery"] },
]

/**
 * The shared header for every authenticated Status page.
 *
 * A console recovery session is offered only what it can actually open, so it
 * is never sent to a predictable 403. Accounts and Hospital controls refuse it
 * server-side regardless.
 */
function statusHeader(
  activePath: StatusNavPath,
  locale: StatusLocale,
  audience: StatusNavAudience,
  subbrand: string,
): string {
  const links = STATUS_NAV
    .filter(entry => entry.audiences.includes(audience))
    .map(entry => {
      const current = entry.path === activePath
      return `<a href="${entry.path}"${current ? ' aria-current="page"' : ""}>${escapeHtml(locale === "bg" ? entry.bg : entry.en)}</a>`
    })
    .join("")
  const returnTo = NAV_PATHS.includes(ui().path) ? ui().path : activePath
  if (!isLegacy()) return skinHeader(locale, audience, languageSwitcher(locale, returnTo), subbrand)
  const actions = `<div class="header-actions">${legacyProfileLink(locale)}${languageSwitcher(locale, activePath)}<form class="logout" method="post" action="/status/logout"><button type="submit">${localize(locale, "Sign out", "Изход")}</button></form></div>`
  return `<header class="top"><div class="ident"><a class="brand" href="/status/">LOSPOR Hospital</a><div class="subbrand">${subbrand}</div></div><nav class="statusnav" aria-label="${localize(locale, "Appliance administration", "Управление на системата")}">${links}</nav>${actions}</header>`
}

export function page(title: string, body: string, locale: StatusLocale, refresh = false): string {
  return `<!doctype html><html lang="${locale}"${htmlAttributes()}><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${refresh ? '<meta http-equiv="refresh" content="15">' : ""}<title>${escapeHtml(title)}</title><style>${PAGE_STYLE}${THEME_STYLE}${PREFS_STYLE}${isLegacy() ? "" : `${SKIN_STYLE}${SEARCH_STYLE}`}</style></head><body>${withFieldAddresses(pruneSectionLinks(body))}<div class="maker"><span>${localize(locale, "Made by", "Разработено от")}</span><a class="maker-badge" href="https://lospor.org" rel="noreferrer"><img src="/status/brand/periop-laboratories.png" alt="PeriOp Laboratories" width="96" height="32"></a></div></body></html>`
}

export function renderLogin(error: string | null, initialized: boolean, locale: StatusLocale = "bg"): string {
  const message = !initialized
    ? localize(locale,
      "The appliance operator has not been initialized. Hospital IT must complete installation from the server console.",
      "Системният администратор още не е създаден. ИТ отделът трябва да завърши инсталацията от конзолата на сървъра.")
    : error
  return page(
    localize(locale, "Hospital appliance status — sign in", "Вход в Status"),
    `<main class="login-wrap"><section class="login" aria-labelledby="login-title">${languageSwitcher(locale, "/status/login")}<div class="brand">LOSPOR Hospital</div><h1 id="login-title">${localize(locale, "Appliance status", "Вход в Status")}</h1><p>${localize(locale, "This independent page remains available if the clinical API or database is unavailable.", "Status работи отделно и остава достъпен, дори клиничното приложение или базата данни да спрат.")}</p>${message ? `<div class="error" role="alert">${escapeHtml(message)}</div>` : ""}<form method="post" action="/status/login"><label for="email">${localize(locale, "Appliance administrator email", "Имейл")}</label><input id="email" name="email" type="email" autocomplete="username" maxlength="254" required><label for="password">${localize(locale, "Password", "Парола")}</label><input id="password" name="password" type="password" autocomplete="current-password" maxlength="256" required><button type="submit" ${initialized ? "" : "disabled"}>${localize(locale, "Sign in", "Вход")}</button></form><div class="divider">${localize(locale, "or use console recovery", "или влезте с токен за възстановяване (от конзолата)")}</div><form method="post" action="/status/login"><label for="recovery-token">${localize(locale, "Single-use recovery token", "Еднократен токен за възстановяване")}</label><input id="recovery-token" name="recoveryToken" type="password" autocomplete="off" maxlength="256" required><button type="submit" ${initialized ? "" : "disabled"}>${localize(locale, "Use recovery token", "Вход с токена")}</button></form></section></main>`,
    locale,
  )
}

function mfaLanguageSwitcher(locale: StatusLocale, challengeToken: string): string {
  return `<form class="language" method="post" action="/status/login/mfa"><span class="language-label">${localize(locale, "Language", "Език")}</span><input type="hidden" name="challengeToken" value="${escapeHtml(challengeToken)}"><button type="submit" name="locale" value="bg" lang="bg" aria-pressed="${locale === "bg"}" formnovalidate>БГ</button><button type="submit" name="locale" value="en" lang="en" aria-pressed="${locale === "en"}" formnovalidate>EN</button></form>`
}

export function renderMfaLogin(
  error: string | null,
  challenge: MfaLoginChallenge,
  qrSvg: string | null,
  locale: StatusLocale = "bg",
): string {
  const enrollment = challenge.enrollmentRequired
  const expiresAt = utcDate(Date.parse(challenge.expiresAt), locale)
  const instructions = enrollment
    ? localize(
      locale,
      "Scan this QR code with an authenticator app, or enter the setup key manually. Then enter the 6-digit code. The QR code is generated inside the appliance and is not sent anywhere.",
      "Сканирайте QR кода с приложение за удостоверяване (например Microsoft Authenticator) или въведете ключа ръчно, после 6-цифрения код. Кодът се създава на сървъра и не напуска болницата.",
    )
    : localize(
      locale,
      "Enter the 6-digit code from your authenticator app. If the app is unavailable, enter one unused recovery code.",
      "Въведете 6-цифрения код от приложението за удостоверяване. Ако приложението не е достъпно, въведете един неизползван код за възстановяване.",
    )
  const setup = enrollment
    ? `${qrSvg ? `<div class="qr" aria-label="${localize(locale, "Authenticator QR code", "QR код за приложението за удостоверяване")}">${qrSvg}</div>` : ""}<div class="secret-card"><h2>${localize(locale, "Manual setup key", "Ключ за ръчна настройка")}</h2><div class="secret">${escapeHtml(challenge.manualKey ?? "")}</div></div>`
    : ""
  return page(
    localize(locale, "Hospital appliance status — verification", "Вход в Status — двуфакторно удостоверяване"),
    `<main class="login-wrap"><section class="login" aria-labelledby="mfa-title">${mfaLanguageSwitcher(locale, challenge.challengeToken)}<div class="brand">LOSPOR Hospital</div><h1 id="mfa-title">${enrollment ? localize(locale, "Set up two-step verification", "Включване на двуфакторното удостоверяване") : localize(locale, "Two-step verification", "Двуфакторно удостоверяване")}</h1><p>${instructions}</p><p class="meta">${localize(locale, "This sign-in request expires", "Валидно до")} ${escapeHtml(expiresAt)} UTC.${locale === "bg" ? " После започнете отначало." : ""}</p>${error ? `<div class="error" role="alert">${escapeHtml(error)}</div>` : ""}${setup}<form method="post" action="/status/login/mfa"><input type="hidden" name="challengeToken" value="${escapeHtml(challenge.challengeToken)}"><label for="mfa-code">${enrollment ? localize(locale, "6-digit verification code", "6-цифрен код") : localize(locale, "Verification or recovery code", "Код за потвърждение или възстановяване")}</label><input id="mfa-code" name="code" type="text" autocomplete="one-time-code" autocapitalize="characters" spellcheck="false" minlength="6" maxlength="32" ${enrollment ? 'inputmode="numeric" pattern="[0-9]{6}"' : ""} required autofocus><button type="submit">${localize(locale, "Verify and sign in", "Потвърждаване и вход")}</button></form><p><a href="/status/login">${localize(locale, "Start sign-in again", "Започнете отначало")}</a></p></section></main>`,
    locale,
  )
}

export function renderMfaRecoveryCodes(codes: readonly string[], locale: StatusLocale = "bg", continueTo = "/status/"): string {
  return page(
    localize(locale, "Hospital appliance status — recovery codes", "Вход в Status — кодове за възстановяване"),
    `<main class="login-wrap"><section class="login secret-card" aria-labelledby="recovery-title"><div class="brand">LOSPOR Hospital</div><h1 id="recovery-title">${localize(locale, "Save your recovery codes now", "Запазете кодовете за възстановяване сега")}</h1><div class="error" role="alert">${localize(locale, "These ten codes are shown only once. Each code can be used for one sign-in. Store them offline in the hospital IT password vault; anyone who has one can sign in as the appliance operator.", "Десетте кода се показват само веднъж и всеки важи за един вход. Пазете ги в хранилището за пароли на ИТ отдела, не на този компютър: който има код, може да влезе като администратор.")}</div><ol class="secret">${codes.map(code => `<li>${escapeHtml(code)}</li>`).join("")}</ol><p>${localize(locale, "Print or save this page before continuing. The appliance stores only irreversible hashes of these codes.", "Запазете страницата, преди да продължите. Сървърът пази само необратими отпечатъци на кодовете.")}</p><p><a class="button" href="${escapeHtml(continueTo)}">${localize(locale, "I saved the codes — continue", "Запазих кодовете")}</a></p></section></main>`,
    locale,
  )
}

export function banner(components: ComponentView[], locale: StatusLocale): { className: string; symbol: string; text: string } {
  const byId = new Map(components.map(item => [item.component, item]))
  const isOut = (id: string) => byId.get(id)?.status === "outage"
  const major = isOut("api") || isOut("database") || isOut("proxy") || (isOut("web") && isOut("pwa"))
  if (major) return { className: "bad", symbol: "!", text: localize(locale, "Major clinical service outage", "Сериозен срив в клиничните услуги") }
  const clinical = components.filter(item => item.group === "clinical")
  if (!clinical.length || clinical.some(item => item.status === "unknown")) {
    return { className: "unknown", symbol: "?", text: localize(locale, "Clinical status is being established", "Проверява се състоянието на клиничните услуги") }
  }
  if (clinical.some(item => item.status === "outage" || item.status === "degraded")) {
    return { className: "warn", symbol: "!", text: localize(locale, "Some clinical services are degraded", "Някои клинични услуги изпитват проблеми") }
  }
  return { className: "good", symbol: "✓", text: localize(locale, "Clinical services operational", "Клиничните услуги работят") }
}

function historyBars(history: DayStatus[] | undefined, locale: StatusLocale): string {
  const values = history ?? []
  const counts = values.reduce<Record<ComponentStatus, number>>((result, item) => {
    result[item.status] += 1
    return result
  }, { operational: 0, degraded: 0, outage: 0, unknown: 0, "not-configured": 0 })
  const description = locale === "bg"
    ? `${counts.operational} дни без проблеми, ${counts.degraded} дни с проблеми, ${counts.outage} дни с прекъсване, ${counts.unknown} дни без данни`
    : `${counts.operational} operational days, ${counts.degraded} degraded days, ${counts.outage} unavailable days, ${counts.unknown} unknown days`
  return `<div class="history" role="img" aria-label="${localize(locale, "90-day availability history", "Достъпност за последните 90 дни")}: ${escapeHtml(description)}">${values.map(item => `<span class="day ${item.status}" title="${escapeHtml(item.day)}: ${statusLabel(item.status, locale)}"></span>`).join("")}</div><div class="history-caption" aria-hidden="true"><span>${localize(locale, "90 days ago", "Преди 90 дни")}</span><span>${localize(locale, "Today", "Днес")}</span></div>`
}

function componentRow(component: ComponentView, history: DayStatus[] | undefined, locale: StatusLocale): string {
  const fallback = localize(locale, "Operational state recorded by the appliance monitor.", "Работно състояние според наблюдението на сървъра.")
  return `<article class="component"><div class="component-head"><div><div class="component-name">${escapeHtml(componentLabel(component, locale))}</div><div class="component-detail">${escapeHtml(codeMessage(component.code, locale, fallback))}</div></div><div class="state ${component.status}">${statusLabel(component.status, locale)}</div></div>${historyBars(history, locale)}</article>`
}

function group(data: DashboardData, name: ComponentView["group"], title: string, locale: StatusLocale): string {
  const components = data.components.filter(item => item.group === name)
  return `<section class="section" aria-labelledby="${name}-title"><h2 id="${name}-title">${escapeHtml(title)}</h2><div class="card">${components.length ? components.map(item => componentRow(item, data.histories[item.component], locale)).join("") : `<div class="empty">${localize(locale, "Checks are being established.", "Проверките още не са завършили.")}</div>`}</div></section>`
}

export function incidentItem(incident: IncidentView, locale: StatusLocale): string {
  const resolved = incident.resolvedAt !== null
  const fallback = localize(locale, "A service state changed.", "Състоянието на една от услугите се промени.")
  return `<li><strong>${escapeHtml(componentLabel(incident, locale))} — ${resolved ? localize(locale, "Resolved", "Отстранен") : localize(locale, "Active incident", "Активен инцидент")}</strong><div>${escapeHtml(codeMessage(incident.code, locale, fallback))}</div><time datetime="${new Date(incident.openedAt).toISOString()}">${localize(locale, "Started", "Начало")} ${utcDate(incident.openedAt, locale)} UTC${resolved ? ` · ${localize(locale, "resolved", "отстранен")} ${utcDate(incident.resolvedAt!, locale)} UTC` : ""}</time></li>`
}

export function eventItem(event: OperationalEventView, locale: StatusLocale): string {
  const severity = locale === "bg"
    ? { info: "информация", warning: "предупреждение", critical: "критично" }[event.severity]
    : event.severity
  const message = locale === "bg" ? EVENT_MESSAGE_BG[event.code] ?? event.message : event.message
  return `<li><span class="pill ${event.severity}">${escapeHtml(severity)}</span><strong> ${escapeHtml(message)}</strong><time datetime="${new Date(event.occurredAt).toISOString()}">${escapeHtml(event.producer)} · ${utcDate(event.occurredAt, locale)} UTC</time></li>`
}

export function applianceFacts(data: DashboardData, locale: StatusLocale): string {
  const snapshot = data.snapshot
  if (!snapshot) return `<div class="empty">${localize(locale, "Appliance details are not available yet.", "Данните за сървъра още не са налични.")}</div>`
  const stale = !data.snapshotReceivedAt || Date.now() - data.snapshotReceivedAt > 45_000
  const storage = snapshot.research.storage
  const unknown = localize(locale, "Unknown", "Неизвестно")
  return `<div class="facts"><div class="fact"><b>${localize(locale, "Declared appliance release", "Версия на инсталацията")}</b>${escapeHtml(snapshot.versions.hospital ?? unknown)}</div><div class="fact"><b>${localize(locale, "Vendored API / Core base", "Вградена версия на API / Core")}</b>${escapeHtml(snapshot.versions.api ?? unknown)} / ${escapeHtml(snapshot.versions.core ?? unknown)}</div><div class="fact"><b>${localize(locale, "Clinical database size", "Размер на клиничната база данни")}</b>${escapeHtml(formatBytes(snapshot.database.logicalSize.bytes))}</div><div class="fact"><b>${localize(locale, "Research storage available", "Свободно място за изследователски данни")}</b>${escapeHtml(formatBytes(storage.availableBytes))}</div><div class="fact"><b>${localize(locale, "Cases awaiting Central acceptance", "Случаи, които чакат приемане в Central")}</b>${snapshot.central.casesWithUnacceptedChanges}</div><div class="fact"><b>${localize(locale, "Information freshness", "Актуалност на данните")}</b>${stale ? localize(locale, "Cached — currently stale", "От кеша — неактуални") : localize(locale, "Current", "Актуални")}</div></div>`
}

function accountState(account: ManagedAccount, locale: StatusLocale): string {
  if (account.state === "DELETED") return localize(locale, "Deleted", "Изтрит")
  if (account.state === "PENDING_ACTIVATION") {
    return localize(locale, "Waiting for activation", "Очаква активиране")
  }
  return localize(locale, "Active", "Активен")
}

function accountProfile(account: ManagedAccount, locale: StatusLocale): string {
  if (account.accountKind === "RESEARCH_ONLY") {
    return localize(locale, "Research only", "Изследовател")
  }
  if (account.role === "HEAD_OF_DEPT") {
    return localize(locale, "Clinical — head of department", "Началник на отделение")
  }
  if (account.role === "ADMIN") {
    return localize(locale, "Clinical administrator", "Клиничен администратор")
  }
  if (account.role === "ANAESTHESIA_NURSE") {
    return localize(locale, "Clinical — anaesthesia nurse", "Анестезиологична сестра")
  }
  if (account.role === "ANAESTHESIA_SENIOR_NURSE") {
    return localize(locale, "Clinical — senior anaesthesia nurse", "Старша анестезиологична сестра")
  }
  return localize(locale, "Clinical — member", "Клиничен потребител")
}

function expiryLine(
  labelEn: string,
  labelBg: string,
  value: string | null,
  locale: StatusLocale,
): string {
  if (!value) return ""
  return `<div class="component-detail">${localize(locale, labelEn, labelBg)}: ${escapeHtml(utcDate(Date.parse(value), locale))} UTC</div>`
}

function managedAccountRow(account: ManagedAccount, locale: StatusLocale): string {
  let actions = ""
  const statusManagedAuthority = account.accountKind === "CLINICAL"
    ? account.role === "MEMBER" || account.role === "HEAD_OF_DEPT" || account.role === "ANAESTHESIA_NURSE" || account.role === "ANAESTHESIA_SENIOR_NURSE"
    : account.accountKind === "RESEARCH_ONLY" && account.role === "RESEARCHER"
  if (account.state === "PENDING_ACTIVATION"
    && statusManagedAuthority
    && !account.designatedApplianceOperator) {
    actions = `<form method="post" action="/status/accounts/${encodeURIComponent(account.id)}/activation"><button type="submit">${localize(locale, "Replace activation link", "Нова връзка за активиране")}</button></form>`
  } else if (account.state === "ACTIVE"
    && statusManagedAuthority
    && !account.designatedApplianceOperator) {
    actions = `<form method="post" action="/status/accounts/${encodeURIComponent(account.id)}/recovery"><button type="submit">${localize(locale, "Issue recovery link", "Нова връзка за възстановяване")}</button></form>`
  }
  if (account.state === "ACTIVE" && !account.designatedApplianceOperator) {
    const safeId = escapeHtml(account.id)
    const usernameRules = localize(
      locale,
      "Starts with a Latin letter; then Latin letters, numbers, dot, underscore, or hyphen. No spaces, @, slashes, controls, or non-Latin letters. Capitalization is preserved; login remains case-insensitive.",
      "Започва с латинска буква, следвана от латински букви, цифри, точка, долна черта или тире. Без интервали, @, наклонени черти, управляващи знаци и букви извън латиницата. Главните и малките букви се запазват, но при вход не се различават.",
    )
    actions += `<details class="admin-action"><summary>${localize(locale, "Change login username", "Смяна на потребителското име")}</summary><form method="post" action="/status/accounts/${encodeURIComponent(account.id)}/username"><label for="username-${safeId}">${localize(locale, "New login username", "Ново потребителско име")}</label><input id="username-${safeId}" name="username" value="${escapeHtml(account.username)}" minlength="3" maxlength="64" pattern="[A-Za-z][A-Za-z0-9._-]{2,63}" autocomplete="off" spellcheck="false" required><p class="component-detail">${usernameRules} ${localize(locale, "The old username remains reserved. The user receives a one-use recovery link and all sessions are revoked.", "Старото име остава заето. Потребителят получава връзка за възстановяване и всички негови сесии се прекратяват.")}</p><label for="username-reason-${safeId}">${localize(locale, "Reason (10–1000 characters)", "Причина за промяната")}</label><input id="username-reason-${safeId}" name="reason" minlength="10" maxlength="1000" required><label for="username-password-${safeId}">${localize(locale, "Your current Status password", "Администраторска парола")}</label><input id="username-password-${safeId}" name="currentPassword" type="password" autocomplete="current-password" maxlength="256" required><button type="submit">${localize(locale, "Change username and issue recovery", "Смяна на името")}</button></form></details>`
    if (account.accountKind === "CLINICAL") {
      const option = (role: "MEMBER" | "HEAD_OF_DEPT" | "ADMIN" | "ANAESTHESIA_NURSE" | "ANAESTHESIA_SENIOR_NURSE", en: string, bg: string) =>
        `<option value="${role}"${account.role === role ? " selected" : ""}>${localize(locale, en, bg)}</option>`
      actions += `<details class="admin-action"><summary>${localize(locale, "Change clinical role", "Смяна на ролята")}</summary><form method="post" action="/status/accounts/${encodeURIComponent(account.id)}/role"><label for="role-${safeId}">${localize(locale, "Clinical role", "Роля")}</label><select id="role-${safeId}" name="role" required>${account.role === "ANAESTHESIA_NURSE" || account.role === "ANAESTHESIA_SENIOR_NURSE" ? `${option("ANAESTHESIA_NURSE", "Anaesthesia nurse", "Анестезиологична сестра")}${option("ANAESTHESIA_SENIOR_NURSE", "Senior anaesthesia nurse", "Старша анестезиологична сестра")}` : `${option("MEMBER", "Member", "Потребител")}${option("HEAD_OF_DEPT", "Head of department", "Началник на отделение")}${option("ADMIN", "Clinical administrator", "Клиничен администратор")}`}</select><p class="component-detail">${localize(locale, "Role changes revoke active sessions and unused account links. Demoting a head of department does not remove or transfer their own cases.", "Смяната прекратява активните сесии и неизползваните връзки. Случаите на началник на отделение, който стане потребител, остават.")}</p><label for="role-reason-${safeId}">${localize(locale, "Reason (10–1000 characters)", "Причина за промяната")}</label><input id="role-reason-${safeId}" name="reason" minlength="10" maxlength="1000" required><label for="role-password-${safeId}">${localize(locale, "Your current Status password", "Администраторска парола")}</label><input id="role-password-${safeId}" name="currentPassword" type="password" autocomplete="current-password" maxlength="256" required><button type="submit">${localize(locale, "Apply clinical role", "Запазване")}</button></form></details>`
    }
  }
  const operator = account.designatedApplianceOperator
    ? `<div class="component-detail">${localize(locale, "Appliance operator — password is managed by the server credential workflow", "Системен администратор — паролата се сменя само от конзолата на сървъра")}</div>`
    : ""
  const contact = account.email
    ? ` · ${escapeHtml(account.email)}`
    : ""
  return `<div class="account-row"><div><div class="component-name">${escapeHtml(account.name)}</div><div class="component-detail">@${escapeHtml(account.username)}${contact}</div>${operator}</div><div><div>${escapeHtml(account.institutionName ?? localize(locale, "No institution", "Без лечебно заведение"))}</div><div class="component-detail">${escapeHtml(accountProfile(account, locale))} · ${account.locale === "bg" ? "Български" : "English"}</div></div><div><strong>${escapeHtml(accountState(account, locale))}</strong>${expiryLine("Activation link expires", "Връзката за активиране изтича", account.activeActivationExpiresAt, locale)}${expiryLine("Recovery link expires", "Връзката за възстановяване изтича", account.activeRecoveryExpiresAt, locale)}</div><div class="account-actions">${actions}</div></div>`
}

function statusAdminState(admin: StatusAdminSummary, locale: StatusLocale): string {
  if (admin.state === "PENDING_ACTIVATION") {
    return localize(locale, "Waiting for activation", "Очаква активиране")
  }
  if (admin.state === "SUSPENDED") return localize(locale, "Suspended", "Блокиран")
  return localize(locale, "Active", "Активен")
}

function statusAdminAction(
  admin: StatusAdminSummary,
  action: "activation" | "recovery" | "suspend",
  locale: StatusLocale,
): string {
  const labels = {
    activation: ["Issue activation link", "Издаване на връзка за активиране"],
    recovery: ["Issue recovery link", "Издаване на връзка за възстановяване"],
    suspend: ["Suspend administrator", "Блокиране на администратора"],
  } as const
  const id = `${action}-${admin.id}`
  return `<details class="admin-action"><summary>${localize(locale, labels[action][0], labels[action][1])}</summary><form method="post" action="/status/status-admins/${encodeURIComponent(admin.id)}/${action}"><label for="${id}-reason">${localize(locale, "Reason (10–1000 characters)", "Причина за промяната")}</label><input id="${id}-reason" name="reason" minlength="10" maxlength="1000" required><label for="${id}-password">${localize(locale, "Your current Status password", "Администраторска парола")}</label><input id="${id}-password" name="currentPassword" type="password" autocomplete="current-password" maxlength="256" required><button type="submit"${action === "suspend" ? ' class="danger"' : ""}>${localize(locale, labels[action][0], labels[action][1])}</button></form></details>`
}

function statusAdminRow(
  admin: StatusAdminSummary,
  currentAdminId: string | undefined,
  locale: StatusLocale,
): string {
  const badges = [
    admin.initialChief && localize(locale, "Protected initial chief IT", "Главен ИТ администратор (първоначален, защитен)"),
    admin.id === currentAdminId && localize(locale, "You", "Вие"),
  ].filter(Boolean).join(" · ")
  const expiry = admin.activeActivationExpiresAt
    ? `<div class="component-detail">${localize(locale, "Activation expires", "Връзката за активиране изтича")}: ${escapeHtml(utcDate(admin.activeActivationExpiresAt, locale))} UTC</div>`
    : admin.activeRecoveryExpiresAt
      ? `<div class="component-detail">${localize(locale, "Recovery expires", "Връзката за възстановяване изтича")}: ${escapeHtml(utcDate(admin.activeRecoveryExpiresAt, locale))} UTC</div>`
      : ""
  let actions = ""
  if (!admin.initialChief && admin.state !== "ACTIVE") {
    actions = statusAdminAction(admin, "activation", locale)
  } else if (admin.state === "ACTIVE") {
    actions = statusAdminAction(admin, "recovery", locale)
      + (admin.initialChief ? "" : statusAdminAction(admin, "suspend", locale))
  }
  return `<div class="account-row"><div><div class="component-name">${escapeHtml(admin.displayName)}</div><div class="component-detail">${escapeHtml(admin.email)}</div>${badges ? `<div class="component-detail">${escapeHtml(badges)}</div>` : ""}</div><div><strong>${localize(locale, "Full Status administrator", "Администратор на Status с пълни права")}</strong><div class="component-detail">${localize(locale, "Technical operations + clinical/research account supervision", "Управлява сървъра и профилите")}</div></div><div><strong>${escapeHtml(statusAdminState(admin, locale))}</strong>${expiry}</div><div class="account-actions">${actions}</div></div>`
}

export function renderAccounts(
  directory: AccountDirectory | null,
  locale: StatusLocale = "bg",
  error?: string,
  statusAdmins: readonly StatusAdminSummary[] = [],
  currentStatusAdminId?: string,
  audience: StatusNavAudience = "password",
): string {
  const institutions = directory?.institutions ?? []
  const options = institutions.map(institution =>
    `<option value="${escapeHtml(institution.id)}">${escapeHtml(institution.name)} — ${escapeHtml(institution.city)}</option>`
  ).join("")
  const creation = directory
    ? `<form method="post" action="/status/accounts"><div class="form-grid"><div class="wide"><label for="username">${localize(locale, "Login username", "Потребителско име за вход")}</label><input id="username" name="username" minlength="3" maxlength="64" pattern="[A-Za-z][A-Za-z0-9._-]{2,63}" autocomplete="off" spellcheck="false" required><p class="component-detail">${localize(locale, "3–64 characters. Start with a Latin letter; then use Latin letters, numbers, dot, underscore, or hyphen. Uppercase and lowercase are allowed and preserved. Spaces, @, slashes, control characters, and non-Latin letters are not allowed.", "3–64 знака: латински букви, цифри, точка, долна черта или тире; започва с буква. Без интервали и кирилица.")}</p></div><div><label for="firstName">${localize(locale, "First name", "Име")}</label><input id="firstName" name="firstName" maxlength="80" autocomplete="off" required></div><div><label for="lastName">${localize(locale, "Last name", "Фамилия")}</label><input id="lastName" name="lastName" maxlength="80" autocomplete="off" required></div><div><label for="title">${localize(locale, "Title (optional)", "Титла (по желание)")}</label><input id="title" name="title" maxlength="40" autocomplete="off"></div><div><label for="email">${localize(locale, "Contact email (optional; never used to sign in)", "Имейл за контакт (по желание; не служи за вход)")}</label><input id="email" name="email" type="email" maxlength="254" autocomplete="off"></div><div><label for="institutionId">${localize(locale, "Institution / department", "Лечебно заведение / отделение")}</label><select id="institutionId" name="institutionId" required>${options}</select></div><div><label for="accessProfile">${localize(locale, "Account access", "Вид достъп")}</label><select id="accessProfile" name="accessProfile" required><option value="CLINICAL_MEMBER">${localize(locale, "Clinical member", "Клиничен потребител")}</option><option value="CLINICAL_HOD">${localize(locale, "Clinical head of department", "Началник на отделение")}</option><option value="CLINICAL_NURSE">${localize(locale, "Anaesthesia nurse", "Анестезиологична сестра")}</option><option value="CLINICAL_SENIOR_NURSE">${localize(locale, "Senior anaesthesia nurse", "Старша анестезиологична сестра")}</option><option value="RESEARCH_ONLY">${localize(locale, "Research only (no clinical app)", "Изследовател (без достъп до клиничните данни)")}</option></select></div><div><label for="locale">${localize(locale, "Account language", "Език на профила")}</label><select id="locale" name="locale"><option value="bg">Български</option><option value="en">English</option></select></div><div class="wide"><button type="submit">${localize(locale, "Create account and activation link", "Създаване и връзка за активиране")}</button></div></div></form>`
    : `<div class="empty">${localize(locale, "Account controls are currently unavailable.", "Профилите не могат да се заредят.")}</div>`
  const rows = directory?.accounts.length
    ? directory.accounts.map(account => managedAccountRow(account, locale)).join("")
    : `<div class="empty">${localize(locale, "No accounts are available.", "Няма профили.")}</div>`
  const statusAdminRows = statusAdmins.length
    ? statusAdmins.map(admin => statusAdminRow(admin, currentStatusAdminId, locale)).join("")
    : `<div class="empty">${localize(locale, "No Status administrators are available.", "Няма администратори на Status.")}</div>`
  const statusAdminCreation = `<form method="post" action="/status/status-admins"><div class="form-grid"><div><label for="status-admin-name">${localize(locale, "Administrator display name", "Име на администратора")}</label><input id="status-admin-name" name="displayName" maxlength="160" autocomplete="off" required></div><div><label for="status-admin-email">${localize(locale, "Status login email", "Имейл за вход в Status")}</label><input id="status-admin-email" name="email" type="email" maxlength="254" autocomplete="off" required></div><div class="wide"><label for="status-admin-reason">${localize(locale, "Reason (10–1000 characters)", "Причина за промяната")}</label><input id="status-admin-reason" name="reason" minlength="10" maxlength="1000" required></div><div class="wide"><label for="status-admin-password">${localize(locale, "Your current Status password", "Администраторска парола")}</label><input id="status-admin-password" name="currentPassword" type="password" autocomplete="current-password" maxlength="256" required></div><div class="wide"><button type="submit">${localize(locale, "Create Status administrator and activation link", "Създаване и връзка за активиране")}</button></div></div></form>`
  return page(
    localize(locale, "Hospital accounts and access", "Профили"),
    `<div class="shell">${statusHeader("/status/accounts", locale, audience, localize(locale, "Accounts and access", "Профили"))}<main>${error ? `<div class="error" role="alert">${escapeHtml(error)}</div>` : ""}<section class="section" aria-labelledby="accounts-title"><h2 id="accounts-title">${localize(locale, "Existing clinical and research accounts", "Всички профили")}</h2><div class="card">${rows}</div></section><section class="section" aria-labelledby="create-account-title"><h2 id="create-account-title">${localize(locale, "Create a clinical or research account", "Нов профил")}</h2><div class="card"><div class="component"><p>${localize(locale, "Self-registration stays disabled. Create the profile here, then give the one-time activation link directly to the clinician, head of department, administrator, or researcher. No email service is required.", "Профилите се създават само тук. Дайте връзката за активиране лично на човека. Не е нужна електронна поща.")}</p><p class="component-detail">${localize(locale, "Status uses only the private lifecycle control and never receives a clinical or research session.", "Status управлява само създаването и състоянието на профилите и никога не влиза в клиничното или изследователското приложение.")}</p>${creation}</div></div></section><section class="section" aria-labelledby="status-admin-create-title"><h2 id="status-admin-create-title">${localize(locale, "Status administrators", "Администратори на Status")}</h2><div class="card"><div class="component"><p><strong>${localize(locale, "Every Status administrator has the same rights: the appliance and the accounts.", "Всички администратори на Status имат еднакви права: сървърът и профилите.")}</strong></p><p class="component-detail">${localize(locale, "A Status identity does not sign in to the clinical application and grants no access to clinical records by itself. Creating an administrator requires your current password after MFA and a recorded reason.", "Профилът в Status не дава вход в клиничното приложение и достъп до медицински записи. За нов администратор въведете паролата си и причина.")}</p>${statusAdminCreation}</div>${statusAdminRows}</div></section></main><footer class="foot">${localize(locale, "Activation links expire after 72 hours. Recovery links expire after 8 hours. Issuing a replacement immediately invalidates every previous unused link of the same kind.", "Връзката за активиране важи 72 часа, а за възстановяване 8 часа. Нова връзка обезсилва предишната.")}</footer></div>`,
    locale,
  )
}

export function renderOneTimeAccountLink(
  link: OneTimeAccountLink,
  locale: StatusLocale = "bg",
  qrSvg: string | null = null,
): string {
  const activation = link.purpose === "ACTIVATION"
  const title = activation
    ? localize(locale, "One-time activation link", "Еднократна връзка за активиране")
    : localize(locale, "One-time recovery link", "Еднократна връзка за възстановяване")
  const hours = activation ? "72" : "8"
  const qr = qrSvg
    ? `<div class="qr" role="img" aria-label="${localize(locale, "QR code containing the complete one-time link", "QR код на връзката")}">${qrSvg}</div>`
    : ""
  return page(
    title,
    `<div class="shell"><header class="top no-print"><div><div class="brand">LOSPOR Hospital</div><div class="subbrand">${escapeHtml(title)}</div></div></header><main><div class="banner warn" role="alert"><span class="dot" aria-hidden="true">!</span><strong>${localize(locale, "This link is shown once. Copy, scan, or print it before leaving this page.", "Връзката се показва само веднъж. Копирайте я, сканирайте я или я отпечатайте сега.")}</strong></div><section class="section secret-card" aria-labelledby="one-time-link-title"><h2 id="one-time-link-title">${escapeHtml(title)}</h2><p>${localize(locale, `Give this exact link only to the intended account holder. It expires in ${hours} hours and stops working immediately after first use.`, `Дайте я само на човека, за когото е профилът. Важи ${hours} часа и само за едно използване.`)}</p>${qr}<label for="one-time-link">${localize(locale, "Copy this complete link", "Копиране на връзката")}</label><textarea id="one-time-link" class="secret" readonly dir="ltr" spellcheck="false">${escapeHtml(link.url)}</textarea><p><a href="${escapeHtml(link.url)}" rel="noreferrer" target="_blank">${localize(locale, "Open the link on this device", "Отваряне на връзката на това устройство")}</a></p><div class="component-detail">${localize(locale, "Expires", "Изтича")}: ${escapeHtml(utcDate(Date.parse(link.expiresAt), locale))} UTC</div></section><p class="no-print"><a href="/status/accounts">${localize(locale, "I have copied or printed it — back to accounts", "Готово, назад към профилите")}</a></p></main><footer class="foot">${localize(locale, "The QR code is generated locally. The secret is not stored in Status history and cannot be displayed again. A replacement link invalidates this one.", "Връзката не се пази и не може да се покаже отново. Нова връзка обезсилва тази.")}</footer></div>`,
    locale,
  )
}

export function renderStatusAdminOneTimeLink(
  link: { purpose: StatusAdminLinkPurpose; url: string; expiresAt: string },
  locale: StatusLocale = "bg",
  qrSvg: string | null = null,
): string {
  const activation = link.purpose === "ACTIVATION"
  const title = activation
    ? localize(locale, "Status administrator activation", "Активиране на администратор на Status")
    : localize(locale, "Status administrator recovery", "Възстановяване на администратор на Status")
  const hours = activation ? 72 : 8
  return page(
    title,
    `<div class="shell"><header class="top no-print"><div><div class="brand">LOSPOR Hospital</div><div class="subbrand">${escapeHtml(title)}</div></div></header><main><div class="banner warn" role="alert"><span class="dot" aria-hidden="true">!</span><strong>${localize(locale, "This administrator link is shown once. Copy, scan, or print it before leaving.", "Връзката се показва само веднъж. Копирайте я, сканирайте я или я отпечатайте сега.")}</strong></div><section class="section secret-card" aria-labelledby="status-admin-link-title"><h2 id="status-admin-link-title">${escapeHtml(title)}</h2><p>${localize(locale, `Give this link directly to the intended IT administrator. It expires after ${hours} hours and is invalid after its first successful use.`, `Дайте я лично на съответния ИТ администратор. Важи ${hours} часа и само за едно използване.`)}</p>${qrSvg ? `<div class="qr" role="img" aria-label="${localize(locale, "QR code containing the complete one-time administrator link", "QR код на връзката")}">${qrSvg}</div>` : ""}<label for="status-admin-one-time-link">${localize(locale, "Copy this complete link", "Копиране на връзката")}</label><textarea id="status-admin-one-time-link" class="secret" readonly dir="ltr" spellcheck="false">${escapeHtml(link.url)}</textarea><p><a href="${escapeHtml(link.url)}" rel="noreferrer" target="_blank">${localize(locale, "Open the link on this device", "Отваряне на връзката на това устройство")}</a></p><div class="component-detail">${localize(locale, "Expires", "Изтича")}: ${escapeHtml(utcDate(Date.parse(link.expiresAt), locale))} UTC</div></section><p class="no-print"><a href="/status/accounts">${localize(locale, "I copied or printed it — back to accounts", "Готово, назад към профилите")}</a></p></main><footer class="foot">${localize(locale, "Status stores only an irreversible token digest. The URL fragment is never sent in the page request, and replacing the link invalidates this one.", "Нова връзка обезсилва тази.")}</footer></div>`,
    locale,
  )
}

export function renderStatusAdminCredentialSetup(
  purpose: StatusAdminLinkPurpose,
  error: string | null,
  locale: StatusLocale = "bg",
): string {
  const activation = purpose === "ACTIVATION"
  const path = activation ? "/status/admin-activate" : "/status/admin-recover"
  const title = activation
    ? localize(locale, "Activate your Status administrator account", "Активирайте администраторския си профил в Status")
    : localize(locale, "Recover your Status administrator account", "Възстановете администраторския си профил в Status")
  const languageLinks = `<nav class="language-links" aria-label="${localize(locale, "Language", "Език")}"><a class="fragment-language" href="${path}?locale=bg" lang="bg" aria-current="${locale === "bg"}">БГ</a><a class="fragment-language" href="${path}?locale=en" lang="en" aria-current="${locale === "en"}">EN</a></nav>`
  return page(
    title,
    `<main class="login-wrap"><section class="login" aria-labelledby="status-admin-setup-title">${languageLinks}<div class="brand">LOSPOR Hospital</div><h1 id="status-admin-setup-title">${escapeHtml(title)}</h1><p>${localize(locale, "The one-time token is read from the link fragment inside this browser and is not sent until you submit this form. Choose your own password; Status never stores or shows it in plaintext.", "Изберете своя парола. Status не я пази в четим вид.")}</p>${error ? `<div class="error" role="alert">${escapeHtml(error)}</div>` : ""}<form method="post" action="${path}"><input type="hidden" name="locale" value="${locale}"><label for="status-admin-token">${localize(locale, "One-time token", "Еднократен токен")}</label><input id="status-admin-token" name="token" type="password" autocomplete="off" minlength="32" maxlength="256" required><p class="component-detail">${localize(locale, "Opening the complete link fills this automatically. You may also paste the value after #statusAdminToken=.", "Попълва се автоматично, ако отворите цялата връзка.")}</p><label for="status-admin-new-password">${localize(locale, "New password", "Нова парола")}</label><input id="status-admin-new-password" name="password" type="password" autocomplete="new-password" minlength="8" maxlength="256" required><p class="component-detail">${localize(locale, "8–256 characters with an uppercase letter, number, and special character.", "От 8 до 256 знака, с поне една главна буква, цифра и специален знак.")}</p><label for="status-admin-confirm-password">${localize(locale, "Confirm new password", "Потвърдете новата парола")}</label><input id="status-admin-confirm-password" name="confirmPassword" type="password" autocomplete="new-password" minlength="8" maxlength="256" required><button type="submit">${activation ? localize(locale, "Activate administrator", "Активиране на администратора") : localize(locale, "Replace password", "Смяна на паролата")}</button></form><p><a href="/status/login">${localize(locale, "Back to Status sign-in", "Назад към входа в Status")}</a></p><script src="/status/admin-link.js" defer></script></section></main>`,
    locale,
  )
}

export function renderStatusAdminCredentialSuccess(
  purpose: StatusAdminLinkPurpose,
  email: string,
  locale: StatusLocale = "bg",
): string {
  const activation = purpose === "ACTIVATION"
  return page(
    localize(locale, "Status administrator ready", "Администраторът на Status е готов"),
    `<main class="login-wrap"><section class="login" aria-labelledby="status-admin-success-title"><div class="brand">LOSPOR Hospital</div><h1 id="status-admin-success-title">${activation ? localize(locale, "Administrator activated", "Администраторът е активиран") : localize(locale, "Password replaced", "Паролата е сменена")}</h1><div class="notice" role="status">${localize(locale, "The one-time link is now invalid.", "Еднократната връзка вече е невалидна.")}</div><p>${localize(locale, "Sign in with", "Влезте с")} <span class="mono">${escapeHtml(email)}</span>. ${localize(locale, "The first sign-in for this credential generation requires setting up MFA and shows ten one-use recovery codes once.", "При първия вход с тези данни ще трябва да включите потвърждаването в две стъпки, след което еднократно ще видите десет кода за възстановяване.")}</p><p><a href="/status/login">${localize(locale, "Continue to Status sign-in", "Към входа в Status")}</a></p></section></main>`,
    locale,
  )
}

function boolWord(value: boolean, locale: StatusLocale): string {
  return value ? localize(locale, "Yes", "Да") : localize(locale, "No", "Не")
}

function readinessWord(value: boolean, locale: StatusLocale): string {
  return value ? localize(locale, "Ready", "Готово") : localize(locale, "Not ready", "Не е готово")
}

function baselineStatusWord(
  status: NonNullable<ClinicalBaselineReadiness["selected"]>["status"],
  locale: StatusLocale,
): string {
  const labels = {
    DRAFT: ["Draft", "Чернова"],
    PUBLISHED: ["Published", "Публикуван"],
    RETIRED: ["Retired", "Изведен от употреба"],
  } as const
  return localize(locale, labels[status][0], labels[status][1])
}

function baselineReason(
  baseline: ClinicalBaselineReadiness,
  locale: StatusLocale,
): string {
  const reasons: Record<ClinicalBaselineReadiness["reasonCode"], [string, string]> = {
    READY: [
      "The selected, published baseline matches the one bundled with this release.",
      "Избраната публикувана базова конфигурация съвпада точно с доставената със системата.",
    ],
    SELECTION_MISSING: [
      "No platform baseline is selected.",
      "Не е избрана базова конфигурация за системата.",
    ],
    IDENTITY_MISMATCH: [
      "The selected platform preset is not the expected bundled baseline.",
      "Избраният набор не е очакваната базова конфигурация, доставена със системата.",
    ],
    VERSION_MISMATCH: [
      "The selected baseline is not the expected version.",
      "Избраната базова конфигурация не е очакваната версия.",
    ],
    NOT_PUBLISHED: [
      "The selected baseline is not published.",
      "Избраната базова конфигурация не е публикувана.",
    ],
    RULE_COUNT_MISMATCH: [
      "The selected baseline has a different number of rules.",
      "Избраната базова конфигурация има различен брой правила.",
    ],
    RULES_INVALID: [
      "One or more stored rules fail the publication checks.",
      "Едно или повече съхранени правила не преминават проверките за публикуване.",
    ],
    PROFILE_COUNT_MISMATCH: [
      "The selected baseline has different drug, infusion, or fluid profile counts.",
      "Избраната базова конфигурация има различен брой профили за лекарства, инфузии или течности.",
    ],
    DIGEST_MISMATCH: [
      "The selected baseline content does not match the expected SHA-256.",
      "Съдържанието на избраната базова конфигурация не съвпада с очаквания SHA-256.",
    ],
  }
  const reason = reasons[baseline.reasonCode]
  return localize(locale, reason[0], reason[1])
}

function profileCountSummary(
  counts: ClinicalBaselineReadiness["expected"]["profileCounts"] | null,
  locale: StatusLocale,
): string | null {
  if (!counts) return null
  return localize(
    locale,
    `Drug ${counts.drug} · infusion ${counts.infusion} · fluid ${counts.fluid} · total ${counts.total}`,
    `Лекарства ${counts.drug} · инфузии ${counts.infusion} · течности ${counts.fluid} · общо ${counts.total}`,
  )
}

function clinicalBaselineFacts(
  labelEn: string,
  labelBg: string,
  policyEnabled: boolean,
  baseline: ClinicalBaselineReadiness,
  locale: StatusLocale,
): string {
  const selected = baseline.selected
  const active = policyEnabled && baseline.baselineReady
  return `<div class="component"><h3 id="guidance-${labelEn.startsWith("Adult") ? "adult" : "pediatric"}">${escapeHtml(localize(locale, labelEn, labelBg))}</h3><div class="facts">
    ${textFact(localize(locale, "Policy enabled", "Включено"), boolWord(policyEnabled, locale))}
    ${textFact(localize(locale, "Baseline readiness", "Правилата са готови"), readinessWord(baseline.baselineReady, locale))}
    ${textFact(localize(locale, "Calculated guidance available now", "Работят в момента"), boolWord(active, locale))}
  </div><details class="component-detail"><summary>${localize(locale, "Technical details", "Технически данни")}</summary><div class="facts">
    ${textFact(localize(locale, "Expected preset", "Очакван набор"), `${baseline.expected.presetId} · v${baseline.expected.version}`)}
    ${textFact(localize(locale, "Selected preset", "Избран набор"), selected ? `${selected.presetId} · v${selected.version} · ${baselineStatusWord(selected.status, locale)}` : null)}
    ${textFact(localize(locale, "Rules (selected / expected)", "Правила (избрани / очаквани)"), `${selected?.ruleCount ?? 0} / ${baseline.expected.ruleCount}`)}
    ${textFact(localize(locale, "Selected profile counts", "Брой профили (избрани)"), profileCountSummary(selected?.profileCounts ?? null, locale))}
    ${textFact(localize(locale, "Expected profile counts", "Брой профили (очаквани)"), profileCountSummary(baseline.expected.profileCounts, locale))}
    ${hashFact(localize(locale, "Selected baseline SHA-256", "SHA-256 на избраната базова конфигурация"), selected?.digestSha256 ?? null)}
    ${hashFact(localize(locale, "Expected baseline SHA-256", "SHA-256 на очакваната базова конфигурация"), baseline.expected.digestSha256)}
  </div></details><p><strong>${escapeHtml(readinessWord(baseline.baselineReady, locale))}.</strong> ${escapeHtml(baselineReason(baseline, locale))}</p></div>`
}

function permissionSummary(
  grant: ControlPlaneView["research"]["grants"][number],
  locale: StatusLocale,
): string {
  return [
    grant.canQuery && localize(locale, "query", "справки"),
    grant.canInspectCases && localize(locale, "inspect", "преглед"),
    grant.canExportCsv && "CSV",
    grant.canExportJson && "JSON",
    grant.canExportOmop && "OMOP",
    grant.canShare && localize(locale, "sharing", "споделяне"),
  ].filter(Boolean).join(", ")
}

function researchAccountRoleLabel(
  account: ControlPlaneView["research"]["accounts"][number],
  locale: StatusLocale,
): string {
  if (account.accountKind === "RESEARCH_ONLY") {
    return localize(locale, "research-only", "само за изследвания")
  }
  return {
    MEMBER: localize(locale, "clinical member", "клиничен потребител"),
    HEAD_OF_DEPT: localize(locale, "head of department", "началник на отделение"),
    ADMIN: localize(locale, "clinical administrator", "клиничен администратор"),
    ANAESTHESIA_NURSE: localize(locale, "anaesthesia nurse", "анестезиологична сестра"),
    ANAESTHESIA_SENIOR_NURSE: localize(locale, "senior anaesthesia nurse", "старша анестезиологична сестра"),
    RESEARCHER: localize(locale, "researcher", "изследовател"),
  }[account.role]
}

/**
 * What to do about a batch's failure, where the code alone does not say
 * (1.11.0). Central speaking an older contract is not a fault here: the
 * batches wait, and go once Central is updated.
 */
function centralBatchErrorHint(code: string | null, locale: StatusLocale): string {
  if (code !== "CENTRAL_CONTRACT_TOO_OLD") return ""
  return `<div class="component-detail" data-testid="central-contract-too-old">${localize(locale,
    "Central runs an older version than this appliance and would lose part of the data. The data waits here and is sent by itself once Central is updated.",
    "Central е с по-стара версия от този сървър и би загубил част от данните. Данните чакат тук и ще се изпратят сами, щом Central бъде обновен.")}</div>`
}

function centralQueueStatusLabel(status: string, locale: StatusLocale): string {
  const labels: Record<string, [string, string]> = {
    PENDING: ["Pending", "Чака"],
    GENERATING: ["Generating", "Създава се"],
    READY: ["Ready", "Готов за изпращане"],
    UPLOADING: ["Uploading", "Изпраща се"],
    AWAITING_RECEIPT: ["Awaiting receipt", "Чака потвърждение"],
    ACCEPTED: ["Accepted", "Приет"],
    REJECTED: ["Rejected", "Отхвърлен"],
    RETRY: ["Retry", "За повторен опит"],
    CANCELLED: ["Cancelled", "Отменен"],
  }
  const label = labels[status]
  return label ? localize(locale, label[0], label[1]) : status
}

function centralQueueSummary(queues: Record<string, number>, locale: StatusLocale): string {
  const entries = Object.entries(queues).sort(([left], [right]) => left.localeCompare(right))
  if (!entries.length) return localize(locale, "none waiting", "няма чакащи пакети")
  return entries.map(([status, count]) => `${centralQueueStatusLabel(status, locale)}: ${count}`).join(" · ")
}

function hashFact(label: string, value: string | null): string {
  return `<div class="fact"><b>${escapeHtml(label)}</b><span class="mono">${escapeHtml(value ?? "—")}</span></div>`
}

/** Why the inbox refused a file, in the operator's words. */
export function folderRejectReason(reason: EhrFolderRejectReason | null, locale: StatusLocale): string {
  switch (reason) {
    case "unreadable": return localize(locale, "not readable as a JSON object", "не може да се прочете като JSON обект")
    case "too-large": return localize(locale, "larger than 5 MB", "по-голям от 5 MB")
    case "unsupported-format-version": return localize(locale, "a formatVersion this appliance does not know", "formatVersion, който сървърът не познава")
    case "no-identifier": return localize(locale, "no patient identifier", "няма идентификатор на пациента")
    case "unknown-identifier-type": return localize(locale, "identifierType is neither IZ nor EGN", "identifierType не е нито IZ, нито EGN")
    case "nothing-importable": return localize(locale, "no field that can be imported", "няма поле, което може да бъде импортирано")
    default: return localize(locale, "refused", "отказан")
  }
}

function waitingAge(seconds: number, locale: StatusLocale): string {
  if (seconds < 120) return localize(locale, `${seconds} seconds`, `${seconds} секунди`)
  const minutes = Math.round(seconds / 60)
  if (minutes < 120) return localize(locale, `${minutes} minutes`, `${minutes} минути`)
  return localize(locale, `${Math.round(minutes / 60)} hours`, `${Math.round(minutes / 60)} часа`)
}

function fileCheckHtml(check: EhrFileCheck, locale: StatusLocale): string {
  const verdict = check.outcome === "would-import"
    ? localize(locale, "This file would be staged for a clinician to review.", "Този файл ще бъде приет за преглед от лекар.")
    : localize(locale, `This file would be refused: ${folderRejectReason(check.reason, locale)}.`, `Този файл ще бъде отказан: ${folderRejectReason(check.reason, locale)}.`)
  const list = (items: string[]) => items.length ? items.map(item => `<code>${escapeHtml(item)}</code>`).join(", ") : localize(locale, "none", "няма")
  const ignoredReason = (reason: string) => reason === "not-importable"
    ? localize(locale, "not a field this format takes", "поле, което форматът не приема")
    : reason === "wrong-shape"
      ? localize(locale, "the wrong kind of value", "неправилен вид стойност")
      : reason === "invalid-value" ? localize(locale, "a value the form does not accept", "стойност, която формата не приема")
        : reason === "empty" ? localize(locale, "empty", "празно") : reason
  return `<div class="${check.outcome === "would-import" ? "notice" : "error"}" role="status"><h4>${escapeHtml(check.file)}</h4><p>${escapeHtml(verdict)}</p>
    <div class="facts">
      ${textFact(localize(locale, "Identifier type", "Вид идентификатор"), check.identifierType)}
      ${textFact("sourceMessageId", check.sourceMessageId)}
    </div>
    <p>${localize(locale, "Fields offered to the clinician:", "Полета, предложени на лекаря:")} ${list(check.accepted)}</p>
    ${check.ignored.length ? `<p>${localize(locale, "Fields ignored:", "Пропуснати полета:")}</p><ul>${check.ignored.map(entry => `<li><code>${escapeHtml(entry.field)}</code> — ${escapeHtml(ignoredReason(entry.reason))}</li>`).join("")}</ul>` : ""}
    ${check.unknownKeys.length ? `<p>${localize(locale, "Keys this format does not define (often a misspelling):", "Ключове, които форматът не определя (често правописна грешка):")} ${list(check.unknownKeys)}</p>` : ""}
    ${check.labs ? `<p>${localize(locale, `Laboratory results: ${check.labs.received} received, ${check.labs.undated} without a sampling time.`, `Лабораторни резултати: получени ${check.labs.received}, без час на вземане ${check.labs.undated}.`)}</p>${check.labs.unmappedCodes.length ? `<p>${localize(locale, "Tests not mapped yet (they arrive under the hospital's own name; map them in the laboratory codes below):", "Изследвания, които още не са съпоставени (идват с името на болницата; съпоставете ги в лабораторните кодове по-долу):")}</p><ul>${check.labs.unmappedCodes.map(code => `<li>${escapeHtml(code.display || code.code)}${code.system ? ` <code>${escapeHtml(code.system)}</code>` : ""}</li>`).join("")}</ul>` : ""}` : ""}
  </div>`
}

function textFact(label: string, value: string | null): string {
  return `<div class="fact"><b>${escapeHtml(label)}</b>${escapeHtml(value ?? "—")}</div>`
}

function dateFact(label: string, value: string | null, locale: StatusLocale): string {
  return `<div class="fact"><b>${escapeHtml(label)}</b>${value ? `${escapeHtml(utcDate(Date.parse(value), locale))} UTC` : "—"}</div>`
}

// One tab per concern, reached by its own address, for the same reason
// Maintenance stopped being one long page in 1.4.1: eleven sections in a row
// meant EHR integration was scrolled past to reach research, and research
// past to reach external AI. Each is now /status/control/<slug>: a real
// address, linkable and bookmarked, and the POST endpoints are unchanged.
export const HOSPITAL_CONTROL_SECTIONS = ["clinical", "ehr", "research", "ai"] as const
/** Sections the 1.5.4 skins add, and the legacy page that holds each. */
export const SKIN_CONTROL_SECTIONS = ["codes", "identity", "central"] as const
// The pages added since (postop, theatres, indicators, drug colours) are tabs of their own in it too.
const LEGACY_CONTROL_SECTION: Record<string, string> = { codes: "ehr", identity: "ehr", central: "research", preop: "clinical" }

/**
 * Drag and button reordering for the preop profile editor, served from
 * /status/preop-order.js. It must be a same-origin file: Status sends
 * script-src 'self', so an inline <script> is blocked and the controls did
 * nothing. It only rewrites the numeric order_<key> inputs, so publishing still
 * works without it.
 *
 * Since 1.5.5 the page has one editor per population, each its own form with
 * the same input names, so every lookup stays inside the list's own form. The
 * added questions are numbered from the list's data-order-base, above the
 * baseline questions' fixed numbers, so the two never collide.
 */
export const PREOP_ORDER_SCRIPT = `(() => {
  // "Required" is only meaningful for a question that is on: it follows the
  // "Enabled" box straight away, rather than after a save.
  document.querySelectorAll('input[type="checkbox"][name^="enabled_"]').forEach(box => box.addEventListener("change", () => {
    const required = box.form?.querySelector('input[name="required_' + box.name.slice("enabled_".length) + '"]');
    if (!required) return;
    required.disabled = !box.checked;
    if (!box.checked) required.checked = false;
  }));
  // A score switch ticks or unticks every question it needs, and follows them:
  // it reads as on only while all of them are.
  document.querySelectorAll("input[data-score-switch]").forEach(score => {
    const boxes = () => (score.getAttribute("data-score-switch") || "").split(" ").filter(Boolean)
      .map(key => score.form?.querySelector('input[name="enabled_' + key + '"]')).filter(Boolean);
    // Set every box before announcing any: each announcement re-reads all of
    // them, and a half-set group would untick the switch mid-way.
    score.addEventListener("change", () => {
      const on = score.checked;
      boxes().forEach(box => { box.checked = on; });
      boxes().forEach(box => box.dispatchEvent(new Event("change")));
    });
    // Some but not all of its questions on: the score is not drawn anywhere.
    const partial = score.closest(".component")?.querySelector("[data-score-partial]");
    boxes().forEach(box => box.addEventListener("change", () => {
      score.checked = boxes().every(item => item.checked);
      if (partial) partial.hidden = score.checked || !boxes().some(item => item.checked);
    }));
  });
  document.querySelectorAll("[data-preop-order-list]").forEach(list => {
    const scope = list.closest("form") || document;
    const base = Number(list.getAttribute("data-order-base") || "0");
    const status = list.parentElement?.querySelector("[data-preop-order-status]");
    const rows = () => Array.from(list.querySelectorAll("[data-preop-order-row]"));
    list.classList.add("preop-order-js");
    const sync = () => rows().forEach((row, index) => {
      const key = row.getAttribute("data-stable-key");
      const input = key ? scope.querySelector('input[name="order_' + key + '"]') : null;
      if (input) input.value = String(base + index);
      const position = row.querySelector("[data-preop-order-position]");
      if (position) position.textContent = String(index + 1);
      const up = row.querySelector('button[data-move="up"]');
      const down = row.querySelector('button[data-move="down"]');
      if (up) up.disabled = index === 0;
      if (down) down.disabled = index === rows().length - 1;
    });
    const announce = () => { if (status) status.textContent = list.getAttribute("data-order-updated") || ""; };
    const move = (row, direction) => {
      const all = rows();
      const index = all.indexOf(row);
      const target = direction === "up" ? all[index - 1] : all[index + 1];
      if (!target) return;
      if (direction === "up") list.insertBefore(row, target);
      else list.insertBefore(row, target.nextElementSibling);
      sync();
      row.querySelector("[data-drag-handle]")?.focus();
      announce();
    };
    let dragged = null;
    list.addEventListener("click", event => {
      const button = event.target.closest("button[data-move]");
      const row = event.target.closest("[data-preop-order-row]");
      if (button && row) move(row, button.getAttribute("data-move"));
    });
    list.addEventListener("dragstart", event => {
      const row = event.target.closest("[data-preop-order-row]");
      if (!row) return;
      dragged = row;
      row.classList.add("is-dragging");
      row.setAttribute("aria-grabbed", "true");
      event.dataTransfer.effectAllowed = "move";
      event.dataTransfer.setData("text/plain", row.getAttribute("data-stable-key") || "");
    });
    list.addEventListener("dragover", event => {
      if (!dragged) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = "move";
    });
    list.addEventListener("drop", event => {
      event.preventDefault();
      const target = event.target.closest("[data-preop-order-row]");
      if (!dragged || !target || target === dragged) return;
      const rect = target.getBoundingClientRect();
      if (event.clientY < rect.top + rect.height / 2) list.insertBefore(dragged, target);
      else list.insertBefore(dragged, target.nextElementSibling);
      sync();
      announce();
    });
    list.addEventListener("dragend", () => {
      if (dragged) {
        dragged.classList.remove("is-dragging");
        dragged.setAttribute("aria-grabbed", "false");
      }
      dragged = null;
      sync();
    });
    sync();
  });
})()
`

function renderPreopAdministration(
  preoperative: ControlPlaneView["preoperative"],
  locale: StatusLocale,
): string {
  const administration = preoperative.administration
  if (!administration) return ""
  const sectionLabel = (section: string): string => ({
    SAFETY: localize(locale, "Safety", "Безопасност"),
    AIRWAY: localize(locale, "Airway", "Дихателен път"),
    HISTORY: localize(locale, "History", "Анамнеза"),
    CARDIOVASCULAR: localize(locale, "Cardiovascular", "Сърдечно-съдова система"),
    RISK: localize(locale, "Risk", "Риск"),
    CASE: localize(locale, "Case", "Случай"),
    PEDIATRIC_RISK: localize(locale, "Pediatric risk", "Педиатричен риск"),
    PEDIATRIC_SAFETY: localize(locale, "Pediatric safety", "Педиатрична безопасност"),
    ADULT_ADDITIONS: localize(locale, "Adult additions", "Допълнителни въпроси за възрастни"),
    PEDIATRIC_ADDITIONS: localize(locale, "Pediatric additions", "Допълнителни въпроси за деца"),
    SHARED_ADDITIONS: localize(locale, "Adults and children", "Възрастни и деца"),
  }[section] ?? section)
  const optionSummary = (question: PreopAdministrationView["catalog"][number]): string => question.options.length
    ? question.options.map(option => escapeHtml(locale === "bg" ? option.labelBg : option.labelEn)).join(" / ")
    : localize(locale, "Free text or numeric value", "Свободен текст или числова стойност")
  // A view from before 1.5.5 has one profile for both populations.
  const profiles = administration.activeProfiles
    ?? (administration.activeProfile ? { ADULT: administration.activeProfile, PEDIATRIC: administration.activeProfile } : null)
  const populations: Array<{ id: PreopPopulation; anchor: string; label: string }> = [
    { id: "ADULT", anchor: "preop-adults", label: localize(locale, "Adults", "Възрастни") },
    { id: "PEDIATRIC", anchor: "preop-children", label: localize(locale, "Children", "Деца") },
  ]
  const dragLabel = escapeHtml(localize(locale, "Drag to reorder", "Плъзнете за подреждане"))
  const moveUpLabel = escapeHtml(localize(locale, "Move question up", "Преместване на въпроса нагоре"))
  const moveDownLabel = escapeHtml(localize(locale, "Move question down", "Преместване на въпроса надолу"))
  const orderUpdatedMessage = escapeHtml(localize(locale, "Question order updated.", "Редът на въпросите е запазен."))
  const fixedNote = localize(locale, "Fixed place in the form", "Фиксирано място във формата")

  const editor = (population: (typeof populations)[number]): string => {
    const active = profiles?.[population.id] ?? null
    const activeByKey = new Map(active?.questions.map(question => [question.stableKey, question]) ?? [])
    const catalogIndex = new Map(administration.catalog.map((question, index) => [question.stableKey, index]))
    const asked = administration.catalog.filter(question => question.applicability.length === 0 || question.applicability.includes(population.id))
    const byOrder = (left: PreopAdministrationView["catalog"][number], right: PreopAdministrationView["catalog"][number]) =>
      (activeByKey.get(left.stableKey)?.sortOrder ?? 10_000 + (catalogIndex.get(left.stableKey) ?? 0))
      - (activeByKey.get(right.stableKey)?.sortOrder ?? 10_000 + (catalogIndex.get(right.stableKey) ?? 0))
    const fixed = asked.filter(question => question.fixedInForm)
    const labelOf = (key: string) => {
      const question = asked.find(item => item.stableKey === key)
      return question ? (locale === "bg" ? question.labelBg : question.labelEn) : key
    }
    // A score that needs questions of its own: ticking it ticks them (the
    // script does it at once, the server on save); each question can still be
    // switched on alone. On exactly when all of its questions are.
    const scoreSwitches = scoreSwitchesFor(population.id, new Set(asked.map(question => question.stableKey))).map(item => {
      const on = item.questions.every(key => activeByKey.get(key)?.enabled === true)
      const partial = !on && item.questions.some(key => activeByKey.get(key)?.enabled === true)
      const partialHint = `<p class="score-partial" data-score-partial data-testid="score-partial-${escapeHtml(item.key)}"${partial ? "" : " hidden"}>${localize(locale,
        `Only some of these questions are on, so ${escapeHtml(item.name)} is not calculated or shown anywhere. Turn all of them on, or all of them off.`,
        `Включени са само част от въпросите на ${escapeHtml(item.name)}, затова скорът не се изчислява. Включете всички или изключете всички.`)}</p>`
      return `<div class="component"><label class="check"><input type="checkbox" name="score_${escapeHtml(item.key)}" value="true" data-score-switch="${escapeHtml(item.questions.join(" "))}" ${on ? "checked" : ""}> <strong>${escapeHtml(locale === "bg" ? item.labelBg : item.labelEn)}</strong></label><input type="hidden" name="score_${escapeHtml(item.key)}_was" value="${on}"><div class="component-detail">${localize(locale, `Turning on ${escapeHtml(item.name)} turns on these as well`, `Включването на ${escapeHtml(item.name)} включва и тези въпроси`)}: ${item.questions.map(key => escapeHtml(labelOf(key))).join(" · ")}</div>${partialHint}</div>`
    }).join("")
    const movable = asked.filter(question => !question.fixedInForm).sort(byOrder)
    // One row per question: its switches, and for an added question its place
    // in the order (drag, or the up and down buttons). The numeric Order field
    // stays in the row for a browser without JavaScript; the script hides it.
    const switches = (question: PreopAdministrationView["catalog"][number]): string => {
      const current = activeByKey.get(question.stableKey)
      const enabled = current?.enabled ?? false
      const required = current?.required ?? question.requiredDefault
      const key = escapeHtml(question.stableKey)
      return `<span class="preop-row-switches"><label class="check"><input type="checkbox" name="enabled_${key}" value="true" ${enabled ? "checked" : ""}> ${localize(locale, "Enabled", "Включен")}</label><label class="check"><input type="checkbox" name="required_${key}" value="true" ${required && enabled ? "checked" : ""} ${enabled ? "" : "disabled"}> ${localize(locale, "Required", "Задължителен")}</label></span>`
    }
    const labelCell = (question: PreopAdministrationView["catalog"][number]): string => {
      const conditional = question.conditionalRuleKey
        ? ` &#183; ${localize(locale, "shown when", "показва се при")} ${escapeHtml(question.conditionalRuleKey)}`
        : ""
      // The answers it offers, on hover: the row stays one line.
      const answers = `${escapeHtml(question.answerType)} · ${optionSummary(question)}`
      return `<span class="preop-order-label" title="${answers}"><strong>${escapeHtml(locale === "bg" ? question.labelBg : question.labelEn)}</strong><span class="component-detail mono">${escapeHtml(question.stableKey)} &#183; ${escapeHtml(sectionLabel(question.section))}${conditional}</span></span>`
    }
    const orderRows = movable.map((question, index) => {
      const key = escapeHtml(question.stableKey)
      const order = activeByKey.get(question.stableKey)?.sortOrder ?? (catalogIndex.get(question.stableKey) ?? 0)
      return `<li class="preop-order-row" data-preop-order-row data-stable-key="${key}" draggable="true" aria-grabbed="false"><button class="preop-drag-handle" type="button" title="${dragLabel}" aria-label="${dragLabel}" data-drag-handle>&#9776;</button><span class="preop-order-position" data-preop-order-position>${index + 1}</span>${labelCell(question)}${switches(question)}<input class="preop-order-number" name="order_${key}" type="number" min="0" max="10000" value="${order}" required aria-label="${escapeHtml(localize(locale, "Order", "Ред"))}"><span class="preop-order-actions"><button type="button" data-move="up" aria-label="${moveUpLabel}" title="${moveUpLabel}">&#8593;</button><button type="button" data-move="down" aria-label="${moveDownLabel}" title="${moveDownLabel}">&#8595;</button></span></li>`
    }).join("")
    const orderPanel = `<div class="preop-order-panel"><p class="component-detail">${localize(locale, "Switch each question on or off, mark it required, and drag it (or use the up and down buttons) to set its place. The order applies within each section of the form.", "Включете въпроса, отбележете дали е задължителен и го плъзнете на мястото му.")}</p><ol class="preop-order-list" data-preop-order-list data-order-base="1000" data-order-updated="${orderUpdatedMessage}" aria-label="${localize(locale, "Question order", "Ред на въпросите")}">${orderRows}</ol><p class="component-detail" data-preop-order-status aria-live="polite"></p><noscript><p class="component-detail">${localize(locale, "JavaScript is disabled; use the numeric Order field in each row.", "Без JavaScript: използвайте полето „Ред“.")}</p></noscript></div>`
    // Baseline questions keep their own place in the form: switches only.
    const fixedRows = fixed.map(question => {
      const key = escapeHtml(question.stableKey)
      const order = activeByKey.get(question.stableKey)?.sortOrder ?? (catalogIndex.get(question.stableKey) ?? 0)
      return `<li class="preop-fixed-row">${labelCell(question)}<span class="component-detail">${fixedNote}</span>${switches(question)}<input type="hidden" name="order_${key}" value="${order}"></li>`
    }).join("")
    const fixedPanel = `<p class="component-detail">${localize(locale, "Each has its own control at a fixed place in the form, next to the scores it feeds.", "Тези въпроси имат фиксирано място във формата, до скора, за който служат.")}</p><ul class="preop-fixed-list">${fixedRows}</ul>`
    const preview = [...asked]
      .filter(question => activeByKey.get(question.stableKey)?.enabled)
      .sort((left, right) => Number(Boolean(right.fixedInForm)) - Number(Boolean(left.fixedInForm)) || byOrder(left, right))
      .map(question => `<li>${escapeHtml(locale === "bg" ? question.labelBg : question.labelEn)}${question.fixedInForm ? ` <span class="component-detail">(${fixedNote.toLowerCase()})</span>` : ""}${activeByKey.get(question.stableKey)?.required ? ` <strong>(${localize(locale, "required", "задължителен")})</strong>` : ""}</li>`)
      .join("")
    const previewPanel = `<details class="component"><summary class="component-name">${localize(locale, "Preview the form in use", "Как изглежда формата за лекаря")}</summary><p class="component-detail">${localize(locale, "Read-only: the profile in use now. Changes above take effect once saved.", "Показва запазения профил. Промените отгоре се виждат тук след запазване.")}</p><ol>${preview || `<li>${localize(locale, "No questions are enabled.", "Няма включени въпроси.")}</li>`}</ol></details>`
    const heading = (text: string) => `<h4 class="preop-group-heading">${text}</h4>`
    return `<section class="preop-population" id="${population.anchor}"${population.id === "ADULT" ? " data-default" : ""}><div class="facts">${textFact(localize(locale, "Profile", "Профил"), population.label)}${textFact(localize(locale, "Questions asked", "Въпроси"), String(asked.length))}</div><form method="post" action="/status/control/preop-profile#${population.anchor}"><input type="hidden" name="population" value="${population.id}">${scoreSwitches}${heading(localize(locale, "Added questions", "Допълнителни въпроси"))}${orderPanel}${heading(localize(locale, "Baseline questions (fixed place in the form)", "Основни въпроси (фиксирано място)"))}${fixedPanel}<label>${localize(locale, "Reason for the change", "Причина за промяната")}<input name="reason" minlength="10" maxlength="1000" required></label><label>${localize(locale, "Administrator password", "Администраторска парола")}<input name="password" type="password" autocomplete="current-password" maxlength="256" required></label><button type="submit">${localize(locale, "Save the profile for", "Запазване за")} ${population.label.toLowerCase()}</button></form>${previewPanel}</section>`
  }

  const switcher = `<nav class="preop-switch" aria-label="${localize(locale, "Profile", "Профил")}">${populations.map(population => `<a href="#${population.anchor}" data-population="${population.id}">${population.label}</a>`).join("")}</nav>`
  return `<div class="component preop-populations"><h3 id="preop-questions">${localize(locale, "Preoperative questions", "Предоперативни въпроси")}</h3><div class="facts">${textFact(localize(locale, "Catalog version", "Версия на каталога"), profiles?.ADULT.catalogVersion ?? null)}${textFact(localize(locale, "Catalog questions", "Брой въпроси"), String(administration.catalog.length))}</div><p>${localize(locale, "Adults and children each have their own profile. A case follows the profile of its mode, so a question can be required for children and optional for adults. The catalog itself is bundled: labels, answers and rules cannot be edited. Changes apply to every case from its next load; answers already given are kept. Required questions are checked when a clinician continues to intraop.", "Въпросите са вградени и текстът им не се променя. Тук се избира кои да се задават, дали са задължителни и в какъв ред, отделно за възрастни и деца. Промените важат от следващото отваряне на случая; вече дадените отговори се запазват. Задължителните въпроси се проверяват при продължаване към интраоперативния етап.")}</p>${switcher}${populations.map(editor).join("")}<script src="/status/preop-order.js" defer></script></div>`
}

/** One unmapped medication code's search; results null when the search failed. */
export type MedicationSearch = {
  system: string
  code: string
  query: string
  results: MedicationCandidate[] | null
}

export function renderControlPlane(
  view: ControlPlaneView | null,
  locale: StatusLocale = "bg",
  error?: string,
  notice?: string,
  audience: StatusNavAudience = "password",
  section?: string,
  medicationSearch?: MedicationSearch,
  /** Numberings the hospital server just returned, offered in both fields (1.5.0). */
  discoveredNumberings?: readonly string[],
  /** What the inbox would do with the file just checked (1.5.0). */
  fileCheck?: EhrFileCheck,
  /** The Unusual readings tab's data (10.2.0); undefined on every other page. */
  drugColorsQuery?: DrugColorsQuery,
  readings?: IntraopReadingsView | null,
  /** The Acceptance trend tab's data (10.3.0); undefined on every other page. */
  trend?: AcceptanceTrendView | null,
  /** The Change history page's rows (10.3.0) and the filter they were read with; undefined on every other page. */
  history?: AuditHistoryView | null,
  historyQuery?: HistoryQuery,
  /** The Card preview tab's card and the sample patient it was resolved for (10.3.0); undefined on every other page. */
  cardPreview?: CardPreviewView | null,
  cardQuery?: CardQuery,
  /** The lab-scan settings form as sent, with a test scan's rows or the lines refused (1.9.1). */
  labScanDraft?: LabScanDraft,
): string {
  const research = view?.research
  const optionalContact = (email: string | null, separator: string) =>
    email ? `${separator}${escapeHtml(email)}` : ""
  const accountOptions = research?.accounts.map(account =>
    `<option value="${escapeHtml(account.id)}">${escapeHtml(account.name)}${optionalContact(account.email, " — ")} — ${escapeHtml(researchAccountRoleLabel(account, locale))}</option>`
  ).join("") ?? ""
  const institutionOptions = research?.institutions.map(institution =>
    `<option value="${escapeHtml(institution.id)}">${escapeHtml(institution.name)}</option>`
  ).join("") ?? ""
  const activeGrantOptions = research?.grants.filter(grant => grant.active).map(grant =>
    `<option value="${escapeHtml(grant.id)}">${escapeHtml(grant.userName)} — ${escapeHtml(grant.id)}</option>`
  ).join("") ?? ""
  const grantForm = view ? `<form method="post" action="/status/control/research/grants"><div class="form-grid">
    <div><label for="grant-user">${localize(locale, "Eligible active account", "Профил")}</label><select id="grant-user" name="userId" required>${accountOptions}</select><p class="component-detail">${localize(locale, "Clinicians, heads of department, administrators and research-only accounts all require an explicit grant for detailed or exported research data.", "Всеки профил, включително лекарите и администраторите, има нужда от изрично разрешение за подробни или изтеглени изследователски данни.")}</p></div>
    <div><label for="grant-institution">${localize(locale, "Institution scope", "Лечебно заведение")}</label><select id="grant-institution" name="institutionId"><option value="">${localize(locale, "Select an institution", "Изберете лечебно заведение")}</option>${institutionOptions}</select><label class="check"><input type="checkbox" name="allInstitutions" value="true"> ${localize(locale, "All institutions", "Всички лечебни заведения")}</label></div>
    <div class="wide"><label for="grant-purpose">${localize(locale, "Specific research purpose", "Цел на изследването")}</label><textarea id="grant-purpose" name="purpose" maxlength="500" required></textarea></div>
    <div><label for="grant-expiry">${localize(locale, "Validity in days (default 90, maximum 365)", "Срок (дни; по подразбиране 90, най-много 365)")}</label><input id="grant-expiry" name="expiryDays" type="number" min="1" max="365" value="90" required></div>
    <div><label for="grant-supersedes">${localize(locale, "Replace an active grant (optional)", "Замяна на действащо разрешение (по желание)")}</label><select id="grant-supersedes" name="supersedesGrantId"><option value="">${localize(locale, "Issue a separate grant", "Издаване на отделно разрешение")}</option>${activeGrantOptions}</select></div>
    <fieldset class="wide"><legend>${localize(locale, "Separate permissions", "Права")}</legend><div class="checks">
      <label class="check"><input type="checkbox" name="canQuery" value="true" checked> ${localize(locale, "Aggregate queries", "Обобщени справки")}</label>
      <label class="check"><input type="checkbox" name="canInspectCases" value="true"> ${localize(locale, "Inspect pseudonymous cases", "Преглед на псевдонимизирани случаи")}</label>
      <label class="check"><input type="checkbox" name="canExportCsv" value="true"> CSV</label>
      <label class="check"><input type="checkbox" name="canExportJson" value="true"> JSON</label>
      <label class="check"><input type="checkbox" name="canExportOmop" value="true"> OMOP (${localize(locale, "also needs CSV or JSON and exact approval", "изисква и одобрение на набора")})</label>
      <label class="check"><input type="checkbox" name="canShare" value="true"> ${localize(locale, "Share institution cohorts", "Споделяне на кохорти в лечебното заведение")}</label>
    </div></fieldset>
    <div class="wide"><label for="grant-password">${localize(locale, "Administrator password (confirm this change)", "Администраторска парола")}</label><input id="grant-password" name="password" type="password" autocomplete="current-password" maxlength="256" required></div>
    <div class="wide"><button type="submit">${localize(locale, "Issue immutable grant", "Издаване (не може да се променя след това)")}</button></div>
  </div></form>` : `<div class="empty">${localize(locale, "Controls are unavailable.", "Разрешенията не могат да се заредят.")}</div>`

  const grantRows = research?.grants.length ? research.grants.map(grant => {
    const state = grant.active
      ? localize(locale, "Active", "Действащо")
      : grant.supersededAt ? localize(locale, "Replaced", "Заменено")
        : grant.revokedAt ? localize(locale, "Revoked", "Оттеглено")
          : localize(locale, "Expired", "Изтекло")
    const revoke = grant.active ? `<form method="post" action="/status/control/research/grants/${encodeURIComponent(grant.id)}/revoke"><label>${localize(locale, "Revocation reason", "Причина за промяната")}<input name="reason" minlength="10" maxlength="1000" required></label><label>${localize(locale, "Administrator password", "Администраторска парола")}<input name="password" type="password" autocomplete="current-password" maxlength="256" required></label><button class="danger" type="submit">${localize(locale, "Revoke", "Оттегляне")}</button></form>` : ""
    return `<div class="component"><div class="component-head"><div><div class="component-name">${escapeHtml(grant.userName)}${optionalContact(grant.userEmail, " · ")}</div><div class="component-detail">${escapeHtml(grant.allInstitutions ? localize(locale, "All institutions", "Всички лечебни заведения") : grant.institutionName ?? "—")} · ${escapeHtml(permissionSummary(grant, locale))}</div><div class="component-detail">${localize(locale, "Purpose", "Цел")}: ${grant.purpose ? escapeHtml(grant.purpose) : grant.purposeRecorded ? localize(locale, "recorded", "записана") : "—"}</div><div class="component-detail">${localize(locale, "Expires", "Изтича")}: ${grant.expiresAt ? escapeHtml(utcDate(Date.parse(grant.expiresAt), locale)) : "—"} UTC · ${escapeHtml(grant.id)}</div></div><strong>${escapeHtml(state)}</strong></div>${revoke}</div>`
  }).join("") : `<div class="empty">${localize(locale, "No research grants.", "Няма разрешения за изследвания.")}</div>`

  const omopRows = research?.omopRequests.length ? research.omopRequests.map(request =>
    `<div class="component"><div class="component-name">${escapeHtml(request.name)} · ${escapeHtml(request.format.toUpperCase())}</div><div class="component-detail">${escapeHtml(request.requesterName)}${optionalContact(request.requesterEmail, " · ")} · ${localize(locale, "Grant", "Разрешение")} ${escapeHtml(request.grantId)}</div><p>${localize(locale, "Purpose", "Цел")}: ${escapeHtml(request.purpose ?? "—")}</p><details class="component-detail"><summary>${localize(locale, "Technical details", "Технически данни")}</summary><div class="facts">${hashFact(localize(locale, "Definition SHA-256", "SHA-256 на дефиницията"), request.definitionHash)}${hashFact(localize(locale, "Snapshot SHA-256", "SHA-256 на моментната снимка"), request.snapshotHash)}</div></details><div class="facts"><div class="fact"><b>${localize(locale, "Case count", "Брой случаи")}</b>${request.snapshotCaseCount}</div><div class="fact"><b>${localize(locale, "Institutions", "Лечебни заведения")}</b>${escapeHtml(request.scopeInstitutionIds.join(", "))}</div></div><form method="post" action="/status/control/research/omop/${encodeURIComponent(request.id)}/approve"><label>${localize(locale, "Approval reason", "Причина за промяната")}<input name="reason" minlength="10" maxlength="1000" required></label><label>${localize(locale, "Administrator password", "Администраторска парола")}<input name="password" type="password" autocomplete="current-password" maxlength="256" required></label><button type="submit">${localize(locale, "Approve this exact dataset", "Одобряване на набора")}</button></form></div>`
  ).join("") : `<div class="empty">${localize(locale, "No OMOP datasets await approval.", "Няма набори, които чакат одобрение.")}</div>`

  const central = view?.central
  // What an operator reads; the identifiers, keys, fingerprints and limits
  // below are for whoever sets up or debugs the link, folded away (1.11.0).
  const certificateFacts = central ? `<div class="facts">
    ${textFact(localize(locale, "Central endpoint", "Адрес на Central"), central.endpoint)}
    ${textFact(localize(locale, "Hospital site code", "Код на болницата"), central.siteCode)}
    ${textFact(localize(locale, "Enrolled with Central", "Регистрирана в Central"), boolWord(central.enrolled, locale))}
    ${dateFact(localize(locale, "Enrolled", "Регистрирана на"), central.enrolledAt, locale)}
    ${textFact(localize(locale, "Transport locked", "Настройките са заключени"), boolWord(central.transportLocked, locale))}
    ${dateFact(localize(locale, "Last capabilities check", "Последна проверка на Central"), central.lastCapabilitiesAt, locale)}
    ${dateFact(localize(locale, "Last delivery", "Последно изпращане"), central.lastDeliveryAt, locale)}
    ${textFact(localize(locale, "Compatible manifest", "Съвместим формат на пакетите"), boolWord(central.compatibility.compatible, locale))}
  </div><details class="component-detail"><summary>${localize(locale, "Technical details", "Технически данни")}</summary><div class="facts">
    ${textFact(localize(locale, "Hospital site ID", "ID на болницата в Central"), central.siteId)}
    ${textFact(localize(locale, "Institution ID", "ID на лечебното заведение"), central.institutionId)}
    ${textFact(localize(locale, "Hospital signing key ID", "Идентификатор на подписващия ключ на болницата"), central.signingKeyId)}
    ${textFact(localize(locale, "Central encryption key ID", "Идентификатор на ключа за шифроване на Central"), central.centralEncryptionKeyId)}
    ${textFact(localize(locale, "Central receipt signing key ID", "Идентификатор на ключа, с който Central подписва потвържденията"), central.receiptSigningKeyId)}
    ${hashFact(localize(locale, "Transport configuration SHA-256", "SHA-256 на настройките за изпращане"), central.transportConfigurationHash)}
    ${dateFact(localize(locale, "Transport configured", "Настроено на"), central.transportConfiguredAt, locale)}
    ${hashFact(localize(locale, "Client certificate SHA-256", "SHA-256 на клиентския сертификат"), central.clientCertificate?.fingerprintSha256 ?? null)}
    ${dateFact(localize(locale, "Client certificate valid from", "Клиентският сертификат е валиден от"), central.clientCertificate?.validFrom ?? null, locale)}
    ${dateFact(localize(locale, "Client certificate valid to", "Клиентският сертификат е валиден до"), central.clientCertificate?.validTo ?? null, locale)}
    ${hashFact(localize(locale, "Central CA SHA-256", "SHA-256 на удостоверителния орган (CA) на Central"), central.caCertificate?.fingerprintSha256 ?? null)}
    ${dateFact(localize(locale, "Central CA valid from", "CA на Central е валиден от"), central.caCertificate?.validFrom ?? null, locale)}
    ${dateFact(localize(locale, "Central CA valid to", "CA на Central е валиден до"), central.caCertificate?.validTo ?? null, locale)}
    ${textFact(localize(locale, "Local manifest version", "Версия на формата тук"), central.compatibility.localManifestVersion)}
    ${textFact(localize(locale, "Central supported manifest versions", "Версии на формата в Central"), central.compatibility.supportedManifestVersions.join(", ") || null)}
    ${textFact(localize(locale, "Maximum upload bytes", "Максимален размер на пакет (байтове)"), central.compatibility.maximumUploadBytes === null ? null : String(central.compatibility.maximumUploadBytes))}
    ${textFact(localize(locale, "Multipart chunk bytes", "Размер на част при изпращане (байтове)"), central.compatibility.multipartChunkBytes === null ? null : String(central.compatibility.multipartChunkBytes))}
  </div></details>` : ""
  const transport = central ? `<form method="post" action="/status/control/central/transport"><div class="form-grid"><div><label>${localize(locale, "Central HTTPS endpoint", "HTTPS адрес на Central")}<input name="centralBaseUrl" type="url" value="${escapeHtml(central.endpoint ?? "")}" maxlength="2048" required></label></div><div><label>${localize(locale, "Hospital site code", "Код на болницата")}<input name="siteCode" value="${escapeHtml(central.siteCode ?? "")}" maxlength="32" required></label></div><div><label>${localize(locale, "Hospital site name", "Име на болницата")}<input name="siteName" maxlength="160" required></label></div><div><label>${localize(locale, "Institution", "Лечебно заведение")}<select name="institutionId" required>${institutionOptions}</select></label></div><div class="wide"><label>${localize(locale, "One-time Central enrollment token", "Еднократен токен за регистрация в Central")}<input name="token" type="password" autocomplete="off" minlength="20" maxlength="4096" required></label><p class="component-detail">${localize(locale, "The token is sent directly to the private API and is never shown on this page again.", "Токенът се използва веднъж и не се пази.")}</p></div><div class="wide"><label>${localize(locale, "Transport configuration reason", "Причина за промяната")}<input name="reason" minlength="10" maxlength="1000" required></label></div><div class="wide"><label>${localize(locale, "Administrator password (transport lock)", "Администраторска парола")}<input name="password" type="password" autocomplete="current-password" maxlength="256" required></label></div><div class="wide"><button type="submit">${localize(locale, "Configure and lock transport", "Свързване с Central")}</button></div></div></form>` : ""
  const policy = central ? `<form method="post" action="/status/control/central/policy"><p class="component-detail">${localize(locale, "When enabled, every eligible finalized case is queued automatically. Drafts and incomplete cases remain local; clinicians do not approve cases one by one.", "Всеки приключен случай, който отговаря на условията, се изпраща автоматично. Черновите и неприключените случаи не се изпращат.")}</p><div class="checks"><label class="check"><input type="checkbox" name="enabled" value="true" ${central.policy?.enabled ? "checked" : ""}> ${localize(locale, "Approve automatic clinical delivery to Central", "Автоматично изпращане към Central")}</label><label class="check"><input type="checkbox" name="includeRedactedText" value="true" ${central.policy?.includeRedactedText !== false ? "checked" : ""}> ${localize(locale, "Include text after the BG/EN redaction policy", "Изпращане и на свободния текст (личните данни се премахват)")}</label></div><input type="hidden" name="redactionProfile" value="bg-en-v1"><label>${localize(locale, "Clinical approval reason", "Причина за промяната")}<input name="reason" minlength="10" maxlength="1000" required></label><label>${localize(locale, "Administrator password (separate clinical lock)", "Администраторска парола")}<input name="password" type="password" autocomplete="current-password" maxlength="256" required></label><button type="submit">${localize(locale, "Save clinical delivery policy", "Запазване")}</button></form>` : ""
  const batchRows = central?.batches.length ? central.batches.map(batch => {
    const retry = batch.status === "RETRY" || batch.status === "REJECTED"
      ? `<form method="post" action="/status/control/central/batches/${encodeURIComponent(batch.id)}/retry"><label>${localize(locale, "Retry reason", "Причина за промяната")}<input name="reason" minlength="10" maxlength="1000" required></label><label>${localize(locale, "Administrator password", "Администраторска парола")}<input name="password" type="password" autocomplete="current-password" maxlength="256" required></label><button type="submit">${localize(locale, "Queue retry", "Нов опит")}</button></form>` : ""
    return `<div class="component"><div class="component-head"><div><div class="component-name">#${batch.sequence} · ${escapeHtml(centralQueueStatusLabel(batch.status, locale))}</div><div class="component-detail">${localize(locale, "Cases", "Случаи")}: ${batch.caseCount} · ${localize(locale, "Attempts", "Опити")}: ${batch.attemptCount} · ${escapeHtml(batch.errorCode ?? localize(locale, "no failure", "без грешка"))}</div>${centralBatchErrorHint(batch.errorCode, locale)}<div class="component-detail mono">${localize(locale, "Batch (SHA-256)", "Пакет (SHA-256)")}: ${escapeHtml(batch.manifestHash ?? "—")} · ${localize(locale, "Receipt (SHA-256)", "Потвърждение (SHA-256)")}: ${escapeHtml(batch.receiptHash ?? "—")}</div></div><strong>${batch.acceptedAt ? escapeHtml(utcDate(Date.parse(batch.acceptedAt), locale)) + " UTC" : ""}</strong></div>${retry}</div>`
  }).join("") : `<div class="empty">${localize(locale, "No Central batches.", "Няма изпратени пакети.")}</div>`

  const guidance = view?.guidance
  const preoperative = view?.preoperative
  const pediatricMode = view?.pediatricMode
  const pediatricModeFacts = pediatricMode ? `<div class="component"><div class="facts">
      ${textFact(localize(locale, "Pediatric charting", "Документиране на педиатрични случаи"), boolWord(pediatricMode.enabled, locale))}
      ${textFact(localize(locale, "Bundled pediatric content release-reviewed", "Педиатричното съдържание е прегледано"), boolWord(pediatricMode.releaseReviewed, locale))}
      ${textFact(localize(locale, "Bundled pediatric ruleset version", "Версия на педиатричните правила"), pediatricMode.bundledRulesetVersion)}
      ${textFact(localize(locale, "Minimum client version", "Минимална версия на приложението"), pediatricMode.minimumClientVersion)}
    </div><p>${localize(locale, "Pediatric charting is a fixed Hospital capability. Release review of bundled content, the selected database baseline, and the calculation policy are separate facts. Manual pediatric documentation remains available when calculated guidance is not ready or is turned off.", "Педиатричното документиране е винаги включено. Ръчното документиране работи и когато изчислените насоки са изключени.")}</p></div>` : ""
  const baselineFacts = guidance
    ? clinicalBaselineFacts("Adult calculation guidance", "Изчислителни насоки — възрастни", guidance.adultEnabled, guidance.baselines.adult, locale)
      + clinicalBaselineFacts("Pediatric calculation guidance", "Изчислителни насоки — деца", guidance.pediatricEnabled, guidance.baselines.pediatric, locale)
    : ""
  // 1.11.0: the technical rules panel is gone; the questions tab explains itself.
  const preoperativePanel = ""
  // 1.7.0: the preoperative form's page has four tabs, and the postoperative
  // form a page of its own.
  const preopSections = preoperative?.administration?.sections
  const preopTab = preopTabFor(section)
  const preopTabHtml = {
    questions: `${preoperativePanel}${preoperative ? renderPreopAdministration(preoperative, locale) : ""}`,
    sections: renderPreopSectionsEditor(preopSections, locale),
    orders: renderPreopOrderListsEditor(preopSections, locale),
    documents: preoperative ? renderPreopDocuments(preoperative.documents, locale) : "",
  }[preopTab]
  const postopPage = renderPostopFormEditor(preopSections, locale)
  const drugColorsPage = renderDrugColorsPage(view?.drugColors, locale, drugColorsQuery)
  const theatresPage = renderOperatingTheatresPage(view?.operatingTheatres, locale)
  const quickLoginPage = renderQuickLoginPage(view?.quickLogin, locale, quickLoginTabFor(section))
  const editingCuesPage = renderEditingCuesPage(view?.caseActivity, locale)
  const indicatorsPage = renderIndicatorsPage(view?.indicators, locale)
  // Three tabs on one page: the switches, the Unusual readings and the acceptance trend. None is a menu entry of its own.
  const intraopPage = section === "intraop/readings" ? renderReadingsPage(readings, locale)
    : section === "intraop/acceptance" ? renderAcceptancePage(trend, view?.intraopAutomation, locale)
    : section === "intraop/cards" ? renderCardPreviewPage(cardPreview, view?.intraopAutomation, cardQuery ?? { complication: "", patient: "adult" }, locale)
    : renderIntraopPage(view?.intraopAutomation, locale)
  // The preop questions, summary and consent have their own page (1.6.1);
  // the legacy skin keeps them above the guidance, where they always were.
  const guidancePolicy = guidance ? `${pediatricModeFacts}${baselineFacts}<div class="component"><form method="post" action="/status/control/guidance"><div class="checks"><label class="check"><input type="checkbox" name="adultEnabled" value="true" ${guidance.adultEnabled ? "checked" : ""}> ${localize(locale, "Adult prospective calculation guidance policy", "Изчислителни насоки — възрастни")}</label><label class="check"><input type="checkbox" name="pediatricEnabled" value="true" ${guidance.pediatricEnabled ? "checked" : ""}> ${localize(locale, "Pediatric prospective calculation guidance policy", "Изчислителни насоки — деца")}</label></div><p>${localize(locale, "A policy switch cannot make a missing or changed baseline ready. Turning guidance off removes future drug, infusion and fluid suggestions. It does not alter anything already recorded or any historical case.", "Изключването спира предложенията за дози на лекарства, инфузии и течности. Вече записаното не се променя.")}</p><label>${localize(locale, "Change reason", "Причина за промяната")}<input name="reason" minlength="10" maxlength="1000" required></label><label>${localize(locale, "Administrator password", "Администраторска парола")}<input name="password" type="password" autocomplete="current-password" maxlength="256" required></label><button type="submit">${localize(locale, "Save guidance policy", "Запазване")}</button></form></div>` : ""

  // The name the anaesthesia record carries as its title (11.0): the institution's own name, changed here.
  const hospitalLogoControls = research && research.institutions.length > 0 ? `
    <div class="component" data-testid="hospital-logo-control">
    <h3 id="hospital-logo">${localize(locale, "Hospital logo on the paper documents", "Лого за печат")}</h3>
    <p class="component-detail">${localize(locale, "A PNG, JPEG or WebP up to 1 MB, kept on this hospital's server. It prints at the top of every page of the preoperative summary, the informed consent and the anaesthesia record.", "PNG, JPEG или WebP, до 1 MB. Отпечатва се най-горе на предоперативното обобщение, съгласието и анестезиологичния протокол.")}</p>
    <form method="post" action="/status/control/hospital-logo" enctype="multipart/form-data"><div class="form-grid"><div><label>${localize(locale, "Institution", "Лечебно заведение")}<select name="institutionId" required>${institutionOptions}</select></label></div><div><label>${localize(locale, "Logo file", "Файл с лого")}<input type="file" name="logo" accept="image/png,image/jpeg,image/webp" data-testid="hospital-logo-file"></label></div><div class="wide"><label class="check"><input type="checkbox" name="removeLogo" value="true"> ${localize(locale, "Remove the logo", "Премахване")}</label></div><div class="wide"><label>${localize(locale, "Reason for the change", "Причина за промяната")}<input name="reason" minlength="10" maxlength="1000" required></label></div><div class="wide"><label>${localize(locale, "Administrator password", "Администраторска парола")}<input name="password" type="password" autocomplete="current-password" maxlength="256" required></label></div><div class="wide"><button type="submit">${localize(locale, "Save logo", "Запазване")}</button></div></div></form>
    <p class="component-detail">${localize(locale, "Current logo", "Текущо лого")}: ${research.institutions.map(institution => `<img src="/status/hospital-logo?institutionId=${encodeURIComponent(institution.id)}" alt="${localize(locale, "no logo", "няма лого")}" class="hospital-logo-preview" data-testid="hospital-logo-preview" height="48">`).join(" ")}</p></div>` : ""

  const hospitalNameControls = research && research.institutions.length > 0 ? `
    <div class="component" data-testid="hospital-name-control">
    <h3 id="hospital-name">${localize(locale, "Hospital name on the record", "Име на болницата")}</h3>
    <div class="facts">${research.institutions.map(institution => textFact(localize(locale, "Current name", "Текущо име"), institution.name)).join("")}</div>
    <p>${localize(locale, "The anaesthesia record is titled with this name, on screen and on paper. It is the institution's own name, so it changes wherever the institution is named.", "Заглавие на анестезиологичния протокол, на екрана и на хартия. Смяната променя името на лечебното заведение навсякъде.")}</p>
    <form method="post" action="/status/control/hospital-name"><div class="form-grid"><div><label>${localize(locale, "Institution", "Лечебно заведение")}<select name="institutionId" required>${institutionOptions}</select></label></div><div><label>${localize(locale, "New hospital name", "Ново име на болницата")}<input name="name" minlength="2" maxlength="160" required></label></div><div class="wide"><label>${localize(locale, "Reason for the change", "Причина за промяната")}<input name="reason" minlength="10" maxlength="1000" required></label></div><div class="wide"><label>${localize(locale, "Administrator password", "Администраторска парола")}<input name="password" type="password" autocomplete="current-password" maxlength="256" required></label></div><div class="wide"><button type="submit">${localize(locale, "Save hospital name", "Запазване")}</button></div></div></form></div>
  ` : ""

  const caseVisibility = view?.caseVisibility
  const caseVisibilityControls = caseVisibility ? `
    <div class="component"><div class="facts">
      ${textFact(localize(locale, "Hospital-wide colleague case reading", "Достъп до случаите на колеги"), boolWord(caseVisibility.enabled, locale))}
      ${textFact(localize(locale, "Change reason recorded", "Причина за последната промяна"), boolWord(caseVisibility.changeReasonRecorded, locale))}
      ${dateFact(localize(locale, "Policy last changed", "Последна промяна на разрешението"), caseVisibility.changedAt, locale)}
      ${dateFact(localize(locale, "State last updated", "Последна проверка в"), caseVisibility.updatedAt, locale)}
    </div><p>${localize(locale, "When enabled, clinical members, heads of department and administrators can read cases recorded at this hospital. A colleague's case stays read-only: the switch never grants editing, AI actions, handover, correction or other writes. Research-only accounts and other hospitals remain outside the scope. New appliances start with this policy enabled.", "Когато е включено, лекарите, началниците на отделения и администраторите могат да четат случаите в болницата. Случай на колега е само за четене. Профилите за изследвания и другите болници нямат достъп. Включено по подразбиране.")}</p>
    <form method="post" action="/status/control/case-visibility"><div class="checks"><label class="check"><input type="checkbox" name="enabled" value="true" ${caseVisibility.enabled ? "checked" : ""}> ${localize(locale, "Allow clinical accounts to read hospital cases", "Лекарите могат да четат случаите на колегите си")}</label></div><label>${localize(locale, "Policy change reason", "Причина за промяната")}<input name="reason" minlength="10" maxlength="1000" required></label><label>${localize(locale, "Administrator password", "Администраторска парола")}<input name="password" type="password" autocomplete="current-password" maxlength="256" required></label><button type="submit">${localize(locale, "Save case-reading policy", "Запазване")}</button></form></div>
  ` : ""

  const externalAi = view?.externalAi
  const externalAiCapability = externalAi
    ? externalAi.capability === "ENABLED"
      ? localize(locale, "Enabled", "Активен")
      : externalAi.capability === "DISABLED_BY_DEPLOYMENT"
        ? localize(locale, "Disabled by hospital policy", "Изключено")
        : localize(locale, "Mistral credential is not configured", "Не е въведен API ключ за Mistral")
    : "—"
  const modelOptions = (options: string[] | undefined, selected: string | undefined) =>
    (options ?? []).map(model =>
      `<option value="${escapeHtml(model)}" ${model === selected ? "selected" : ""}>${escapeHtml(model)}</option>`).join("")
  const externalAiModels = externalAi?.advisorModel && externalAi.visionModel ? `
    <div class="component"><h3 id="ai-models">${localize(locale, "AI models", "Модели")}</h3><p class="component-detail">${localize(locale, "Mistral retires models from time to time. When the chosen model is retired, AI features stop and Status records an AI request failure with the reason model-unavailable; choose another model here. Only models this release has been checked with are offered.", "Mistral периодично спира стари модели. Ако избраният спре, функциите с ИИ спират да работят; тогава изберете друг. Показват се само модели, проверени с тази версия.")}</p><form method="post" action="/status/control/external-ai/models"><label for="external-ai-advisor-model">${localize(locale, "Pre-operative advisor", "Предоперативен съветник")}</label><select id="external-ai-advisor-model" name="advisorModel">${modelOptions(externalAi.advisorModelOptions, externalAi.advisorModel)}</select><label for="external-ai-vision-model">${localize(locale, "Reading lab reports and monitor photos", "Разчитане на лабораторни резултати и снимки на монитор")}</label><select id="external-ai-vision-model" name="visionModel">${modelOptions(externalAi.visionModelOptions, externalAi.visionModel)}</select><label>${localize(locale, "Change reason", "Причина за промяната")}<input name="reason" minlength="10" maxlength="1000" required></label><label>${localize(locale, "Administrator password", "Администраторска парола")}<input name="password" type="password" autocomplete="current-password" maxlength="256" required></label><button type="submit">${localize(locale, "Save models", "Запазване")}</button></form></div>` : ""
  const externalAiControls = externalAi ? `
    <div class="component"><div class="facts">
      ${textFact(localize(locale, "Provider", "Доставчик"), "Mistral")}
      ${textFact(localize(locale, "External AI policy enabled", "Разрешено"), boolWord(externalAi.externalAiEnabled, locale))}
      ${textFact(localize(locale, "Credential stored", "API ключ"), boolWord(externalAi.credentialStored, locale))}
      ${textFact(localize(locale, "Provider configured", "Настроено"), boolWord(externalAi.providerConfigured, locale))}
      ${textFact(localize(locale, "Current capability", "Състояние"), externalAiCapability)}
      ${dateFact(localize(locale, "Credential configured", "Въведени на"), externalAi.credentialConfiguredAt, locale)}
      ${dateFact(localize(locale, "Credential last changed", "Последна смяна на API ключа"), externalAi.credentialChangedAt, locale)}
      ${dateFact(localize(locale, "Policy last changed", "Последна промяна на разрешението"), externalAi.policyChangedAt, locale)}
      ${externalAi.advisorModel ? textFact(localize(locale, "Advisor model", "Модел на съветника"), externalAi.advisorModel) : ""}
      ${externalAi.visionModel ? textFact(localize(locale, "Image-reading model", "Модел за разчитане на изображения"), externalAi.visionModel) : ""}
      ${externalAi.modelsChangedAt !== undefined ? dateFact(localize(locale, "Models last changed", "Последна смяна на моделите"), externalAi.modelsChangedAt, locale) : ""}
      ${dateFact(localize(locale, "State last updated", "Последна проверка в"), externalAi.updatedAt, locale)}
    </div><p>${localize(locale, "When this policy is enabled and the provider is configured, a clinician's explicit external-AI action may send its selected clinical payload to Mistral. Saving the policy itself sends no clinical data.", "Когато е разрешено, лекарят сам решава кога да изпрати данни към Mistral. Самото разрешение не изпраща нищо.")}</p>
    <form method="post" action="/status/control/external-ai/policy"><div class="checks"><label class="check"><input type="checkbox" name="externalAiEnabled" value="true" ${externalAi.externalAiEnabled ? "checked" : ""}> ${localize(locale, "Allow external-AI features for this hospital", "Разрешаване на помощта от ИИ")}</label></div><label>${localize(locale, "Policy change reason", "Причина за промяната")}<input name="reason" minlength="10" maxlength="1000" required></label><label>${localize(locale, "Administrator password", "Администраторска парола")}<input name="password" type="password" autocomplete="current-password" maxlength="256" required></label><button type="submit">${localize(locale, "Save external-AI policy", "Запазване")}</button></form></div>
    ${externalAiModels}
    ${renderLabScanPanel(externalAi.labScan, locale, labScanDraft)}
    <div class="component"><h3 id="ai-key">${localize(locale, "Replace the Mistral credential","Нов API ключ за Mistral")}</h3><p class="component-detail">${localize(locale, "Enter a new credential. Status passes it once to the private API; neither the plaintext nor the sealed value is returned to or stored by Status.", "Ключът се пази шифрован и не се показва повече.")}</p><form method="post" action="/status/control/external-ai/credential"><label>${localize(locale, "New Mistral credential", "API ключ")}<input name="credential" type="password" autocomplete="off" minlength="1" maxlength="4096" required></label><label>${localize(locale, "Replacement reason", "Причина за промяната")}<input name="reason" minlength="10" maxlength="1000" required></label><label>${localize(locale, "Administrator password", "Администраторска парола")}<input name="password" type="password" autocomplete="current-password" maxlength="256" required></label><button type="submit">${localize(locale, "Replace credential", "Запазване")}</button></form></div>
    <div class="component"><h3 id="ai-key-remove">${localize(locale, "Remove the Mistral credential", "Премахване на API ключа за Mistral")}</h3><p>${localize(locale, "Removal immediately prevents external-AI provider access. It does not silently change the policy checkbox or any historical record.", "Помощта от ИИ спира веднага. Разрешението и старите записи остават.")}</p><form method="post" action="/status/control/external-ai/credential/remove"><label class="check"><input type="checkbox" name="confirmation" value="REMOVE-MISTRAL-CREDENTIAL" required> ${localize(locale, "I understand that this removes the stored Mistral credential", "Потвърждавам премахването")}</label><label>${localize(locale, "Removal reason", "Причина за промяната")}<input name="reason" minlength="10" maxlength="1000" required></label><label>${localize(locale, "Administrator password", "Администраторска парола")}<input name="password" type="password" autocomplete="current-password" maxlength="256" required></label><button type="submit" class="danger">${localize(locale, "Remove credential", "Премахване на данните за достъп")}</button></form></div>
  ` : `<div class="empty">${localize(locale, "External-AI controls are unavailable.", "Настройките за ИИ не могат да се заредят.")}</div>`

  const patientIdentifier = view?.patientIdentifier
  const patientIdentifierControls = patientIdentifier ? `
    <div class="component"><div class="facts">
      ${textFact(localize(locale, "National identifier (ЕГН) linking permitted", "Свързване по ЕГН"), boolWord(patientIdentifier.egnPermitted, locale))}
      ${textFact(localize(locale, "Full ИЗ № shown while a case is open", "Пълен ИЗ № при отворен случай"), boolWord(patientIdentifier.admissionNumberVisible !== false, locale))}
      ${textFact(localize(locale, "Change reason recorded", "Причина за последната промяна"), boolWord(patientIdentifier.changeReasonRecorded, locale))}
      ${dateFact(localize(locale, "Policy last changed", "Последна промяна на разрешението"), patientIdentifier.changedAt, locale)}
      ${dateFact(localize(locale, "State last updated", "Последна проверка в"), patientIdentifier.updatedAt, locale)}
    </div><p>${localize(locale, "ЕГН is what joins a patient's separate admissions into one person; a record number alone restarts every January and cannot do that job. Recording it is nonetheless a heavier privacy commitment than a record number, and the hospital -- not this software's vendor -- is the data controller for it. Turning this off does not remove any ЕГН already recorded; it only stops new links from being created.", "ЕГН свързва хоспитализациите на един пациент; номерът на ИЗ започва отначало всяка година и не може да го замени. ЕГН е по-чувствителен личен данни, а администратор на данните е болницата. Изключването не изтрива вече записаните ЕГН, а само спира новите свързвания.")}</p>
    <form method="post" action="/status/control/patient-identifier"><div class="checks"><label class="check"><input type="checkbox" name="egnPermitted" value="true" ${patientIdentifier.egnPermitted ? "checked" : ""}> ${localize(locale, "Permit ЕГН linking for this hospital", "Свързване на хоспитализациите по ЕГН")}</label><label class="check"><input type="checkbox" name="admissionNumberVisible" value="true" data-testid="admission-number-visible" ${patientIdentifier.admissionNumberVisible !== false ? "checked" : ""}> ${localize(locale, "Show the full ИЗ № (and the first six digits of a known ЕГН) on the dashboard and while a case is open", "Пълен ИЗ № и първите 6 цифри на ЕГН в началния екран и при отворен случай")}</label></div><label>${localize(locale, "Policy change reason", "Причина за промяната")}<input name="reason" minlength="10" maxlength="1000" required></label><label>${localize(locale, "Administrator password", "Администраторска парола")}<input name="password" type="password" autocomplete="current-password" maxlength="256" required></label><button type="submit">${localize(locale, "Save national-identifier policy", "Запазване")}</button></form></div>
  ` : `<div class="empty">${localize(locale, "National-identifier controls are unavailable.", "Настройките за ЕГН не могат да се заредят.")}</div>`

  const ehrTransport = view?.ehrTransport
  const ehrTransportOption = (value: "FOLDER" | "FHIR" | "HL7V2", label: string, labelBg: string) =>
    `<option value="${value}" ${ehrTransport?.transport === value ? "selected" : ""}>${localize(locale, label, labelBg)}</option>`
  const ehrTransportCapability = ehrTransport
    ? ehrTransport.capability === "ENABLED"
      ? localize(locale, "Ready", "Работи")
      : ehrTransport.capability === "DISABLED_BY_DEPLOYMENT"
        ? localize(locale, "No transport chosen", "Не е избран начин на връзка")
        : localize(locale, "Credential not configured", "Не са въведени данни за достъп")
    : "—"
  const ehrTransportCredentialSection = ehrTransport && (ehrTransport.transport === "FHIR" || ehrTransport.transport === "HL7V2")
    ? `
    <div class="component"><h3 id="ehr-key">${localize(locale, "Replace the EHR transport credential", "Нови данни за достъп до БИС")}</h3><p class="component-detail">${localize(locale, "Enter a new credential for the currently chosen transport. Status passes it once to the private API; neither the plaintext nor the sealed value is returned to or stored by Status.", "Данните се пазят шифровани и не се показват повече.")}</p><form method="post" action="/status/control/ehr-transport/credential"><label>${localize(locale, "New transport credential", "Данни за достъп")}<input name="credential" type="password" autocomplete="off" minlength="1" maxlength="4096" required></label><label>${localize(locale, "Replacement reason", "Причина за промяната")}<input name="reason" minlength="10" maxlength="1000" required></label><label>${localize(locale, "Administrator password", "Администраторска парола")}<input name="password" type="password" autocomplete="current-password" maxlength="256" required></label><button type="submit">${localize(locale, "Replace credential", "Запазване")}</button></form></div>
    <div class="component"><h3 id="ehr-key-remove">${localize(locale, "Remove the EHR transport credential", "Премахване на данните за достъп до БИС")}</h3><p>${localize(locale, "Removal immediately prevents the FHIR transport from reaching its endpoint. It does not change which transport is chosen or any historical record.", "Връзката с БИС спира веднага. Вече получените данни остават.")}</p><form method="post" action="/status/control/ehr-transport/credential/remove"><label class="check"><input type="checkbox" name="confirmation" value="REMOVE-EHR-TRANSPORT-CREDENTIAL" required> ${localize(locale, "I understand that this removes the stored transport credential", "Потвърждавам премахването")}</label><label>${localize(locale, "Removal reason", "Причина за промяната")}<input name="reason" minlength="10" maxlength="1000" required></label><label>${localize(locale, "Administrator password", "Администраторска парола")}<input name="password" type="password" autocomplete="current-password" maxlength="256" required></label><button type="submit" class="danger">${localize(locale, "Remove credential", "Премахване на данните за достъп")}</button></form></div>
    ` : `<div class="empty">${localize(locale, "A watched folder needs no credential. Choose FHIR above to configure one.", "При връзка чрез папка не са нужни данни за достъп.")}</div>`
  // ── which numbering a patient's number belongs to ─────────────────────────
  //
  // A hospital numbers the same person several ways -- admission number,
  // permanent record number, national identifier -- and those are separate
  // namespaces holding numbers of the same shape. A search on value alone can
  // return one clean match belonging to a different numbering, which is what a
  // wrong-patient import looks like from here.
  //
  // Until both are answered a match is accepted and marked unverified on the
  // review screen, because a site cannot answer this before it has seen real
  // traffic. The discovery button is what lets it answer: nobody recalls an
  // OID, and everybody recognises their own admission number when shown one.
  // What "Ask the server" returned, offered as a choice in both fields rather
  // than read off a sentence and retyped (1.5.0). A datalist still takes typing,
  // for a numbering the lookup did not happen to show, and needs no script.
  const numberings = discoveredNumberings ?? []
  const numberingList = numberings.length > 0
    ? ` list="ehr-numberings"`
    : ""
  const numberingOptions = numberings.length > 0
    ? `<datalist id="ehr-numberings">${numberings.map(system => `<option value="${escapeHtml(system)}">`).join("")}</datalist>`
    : ""
  const identifierSystemsSection = ehrTransport && ehrTransport.transport === "FHIR" ? `
    <div class="component"><h3 id="ehr-identifiers">${localize(locale, "Which numbering a patient number belongs to", "Номерация на пациента")}</h3>
    <p class="component-detail">${localize(locale,
      "Until these are set, a patient found by number is accepted without being checked, and the review screen says so. Once set, a number found in the wrong numbering is refused. Use Look up a patient to see the numberings this server actually returns, or type one if the server will not answer.",
      "Ако не са зададени, пациент се приема по номер без проверка. Ако са зададени, номер от друга номерация се отказва. Номерацията може да се открие със „Запитване към БИС“ или да се въведе ръчно.")}</p>
    <form method="post" action="/status/control/ehr-transport/discover">
      <label>${localize(locale, "Look up a record number", "Търсене по номер на ИЗ")}<input name="identifier" maxlength="64" placeholder="${localize(locale, "a real record number", "реален номер на ИЗ")}"></label>
      <label>${localize(locale, "Administrator password", "Администраторска парола")}<input name="password" type="password" autocomplete="current-password" maxlength="256" required></label>
      <button type="submit">${localize(locale, "Ask the server", "Запитване към БИС")}</button>
    </form>
    <form method="post" action="/status/control/ehr-transport/identifier-systems">${numberingOptions}
      <label>${localize(locale, "Numbering for record numbers (ИЗ №)", "Номерация за ИЗ №")}<input name="recordNumberSystem"${numberingList} maxlength="2048" value="${escapeHtml(ehrTransport.recordNumberSystem ?? "")}" placeholder="urn:oid:… ${localize(locale, "or", "или")} http://…"></label>
      <label class="inline"><input type="checkbox" name="clearRecordNumberSystem"> ${localize(locale, "Clear it instead", "изчистване")}</label>
      <label>${localize(locale, "Numbering for national identifiers (ЕГН)", "Номерация за ЕГН")}<input name="nationalIdentifierSystem"${numberingList} maxlength="2048" value="${escapeHtml(ehrTransport.nationalIdentifierSystem ?? "")}"></label>
      <label class="inline"><input type="checkbox" name="clearNationalIdentifierSystem"> ${localize(locale, "Clear it instead", "изчистване")}</label>
      <label>${localize(locale, "Reason", "Причина")}<input name="reason" minlength="10" maxlength="1000" required></label>
      <label>${localize(locale, "Administrator password", "Администраторска парола")}<input name="password" type="password" autocomplete="current-password" maxlength="256" required></label>
      <button type="submit">${localize(locale, "Save the numberings", "Запазване")}</button>
    </form></div>
  ` : ""

  // ── where this appliance sends, and how it names a patient ────────────────
  //
  // The endpoint route has existed since the transport did and nothing ever
  // called it, so a site could choose FHIR, store a credential, and then had
  // nowhere to say where to send. That is also why the policy could report
  // itself ready with no endpoint: it was the only reachable state.
  const ehrEndpointSection = ehrTransport && ehrTransport.transport === "FHIR" ? `
    <div class="component"><h3 id="ehr-endpoint">${localize(locale, "Where this appliance sends", "Адрес на БИС (FHIR)")}</h3>
    <p class="component-detail">${localize(locale,
      "The hospital FHIR base address and how this appliance identifies itself to it. Changing any of these clears the stored credential: a bearer token is not a client secret, and a secret issued for one authorisation server does not belong at another.",
      "Смяната на адреса или на удостоверяването изтрива запазените данни за достъп; въведете ги отново.")}</p>
    <form method="post" action="/status/control/ehr-transport/endpoint">
      <label>${localize(locale, "FHIR base address", "Базов FHIR адрес")}<input name="endpoint" type="url" maxlength="2048" value="${escapeHtml(ehrTransport.endpoint ?? "")}" placeholder="https://fhir.hospital.example/r4"></label>
      <label>${localize(locale, "How this appliance authenticates", "Удостоверяване")}<select name="authMode">
        <option value="STATIC_BEARER" ${ehrTransport.authMode === "STATIC_BEARER" ? "selected" : ""}>${localize(locale, "A fixed token", "Постоянен токен")}</option>
        <option value="OAUTH2_CLIENT_CREDENTIALS" ${ehrTransport.authMode === "OAUTH2_CLIENT_CREDENTIALS" ? "selected" : ""}>${localize(locale, "Client credentials (SMART on FHIR)", "Клиентски данни (SMART on FHIR)")}</option>
      </select></label>
      <label>${localize(locale, "Token address, for client credentials", "Адрес за токен (само при SMART on FHIR)")}<input name="tokenUrl" type="url" maxlength="2048" value="${escapeHtml(ehrTransport.tokenUrl ?? "")}"></label>
      <label>${localize(locale, "Client id", "Клиентски идентификатор")}<input name="clientId" maxlength="512" value="${escapeHtml(ehrTransport.clientId ?? "")}"></label>
      <label>${localize(locale, "Scope", "Обхват")}<input name="scope" maxlength="512" value="${escapeHtml(ehrTransport.scope ?? "")}"></label>
      <label>${localize(locale, "Reason", "Причина")}<input name="reason" minlength="10" maxlength="1000" required></label>
      <label>${localize(locale, "Administrator password", "Администраторска парола")}<input name="password" type="password" autocomplete="current-password" maxlength="256" required></label>
      <button type="submit">${localize(locale, "Save the endpoint", "Запазване")}</button>
    </form></div>

    ${identifierSystemsSection}
  ` : ""

  // ── the watched folder: how it is doing, and "check a file" (1.5.0) ─────────
  //
  // Folder drop is what a hospital reaches for when it cannot do FHIR, and the
  // vendor writing the files used to learn what we made of them only by asking.
  // Every file read now leaves an answer in results/, this shows the last day
  // of them, and a sample can be checked here before it is dropped for real.
  const folderHealth = view?.ehrFolder ?? null
  const ehrFolderSection = ehrTransport && ehrTransport.transport === "FOLDER" ? `
    <div class="component"><h3 id="ehr-folder">${localize(locale, "The watched folder", "Папка на сървъра")}</h3>
    ${folderHealth ? `<div class="facts">
      ${textFact(localize(locale, "Files waiting to be read", "Чакащи файлове"), String(folderHealth.waiting))}
      ${textFact(localize(locale, "Oldest waiting file", "Най-старият чакащ файл"), folderHealth.oldestWaitingSeconds === null ? localize(locale, "none", "няма") : waitingAge(folderHealth.oldestWaitingSeconds, locale))}
      ${dateFact(localize(locale, "Last file read", "Последен прочетен файл"), folderHealth.lastReadAt, locale)}
      ${textFact(localize(locale, "Last 24 hours", "Последните 24 часа"), localize(locale, `${folderHealth.last24h.imported} staged, ${folderHealth.last24h.rejected} refused`, `${folderHealth.last24h.imported} приети за преглед, ${folderHealth.last24h.rejected} отказани`))}
    </div>
    ${folderHealth.oldestWaitingSeconds !== null && folderHealth.oldestWaitingSeconds > 600 ? `<p class="component-detail">${localize(locale, "A file has waited more than ten minutes. Files are read every minute once they have stopped changing for 30 seconds; a file that keeps waiting is still being written, or the EHR worker is not running.", "Файл чака над 10 минути: или още се записва, или прочитането не работи.")}</p>` : ""}
    ${folderHealth.recentRejections.length ? `<p>${localize(locale, "Latest refused files (each has its answer in results/):", "Последни отказани файлове (причината е в results/):")}</p><ul>${folderHealth.recentRejections.map(entry => `<li><code>${escapeHtml(entry.file)}</code> — ${escapeHtml(folderRejectReason(entry.reason, locale))} — ${escapeHtml(utcDate(Date.parse(entry.at), locale))} UTC${""}</li>`).join("")}</ul>` : ""}`
    : `<div class="empty">${localize(locale, "The folder could not be read just now.", "Папката не можа да бъде прочетена в момента.")}</div>`}
    <p class="component-detail">${localize(locale,
      "The hospital system writes one JSON file per patient into inbox/; every file read gets an answer in results/ saying what was staged, what was ignored and why. The format is in the folder-drop guide.",
      "Болничната система записва по един JSON файл на пациент в inbox/; за всеки прочетен файл в results/ се появява отговор кое е прието за преглед, кое е пропуснато и защо. Форматът е описан в ръководството за обмен чрез папка.")}</p>
    <h4>${localize(locale, "Asking the hospital system for a patient", "Заявки за данни към БИС")}</h4>
    <p class="component-detail">${localize(locale,
      "When on, a clinician who looks up a patient nothing has arrived for causes a request file in outbox/, and the hospital system answers with an ordinary file in inbox/. Switch it on only once the hospital system's team has built that answer: a request nobody answers leaves the clinician waiting.",
      "Когато са включени, търсене на пациент без получени данни създава заявка в outbox/, а БИС отговаря с файл в inbox/. Включете ги едва когато БИС може да отговаря, иначе лекарят ще чака напразно.")}</p>
    <div class="facts">
      ${textFact(localize(locale, "Requests", "Заявки"), ehrTransport.folderRequestsEnabled ? localize(locale, "on", "включени") : localize(locale, "off", "изключени"))}
      ${dateFact(localize(locale, "Last changed", "Последна промяна"), ehrTransport.folderRequestsChangedAt ?? null, locale)}
    </div>
    <form method="post" action="/status/control/ehr-transport/folder-requests">
      <input type="hidden" name="enabled" value="${ehrTransport.folderRequestsEnabled ? "false" : "true"}">
      <label>${localize(locale, "Reason", "Причина")}<input name="reason" minlength="10" maxlength="1000" required></label>
      <label>${localize(locale, "Administrator password", "Администраторска парола")}<input name="password" type="password" autocomplete="current-password" maxlength="256" required></label>
      <button type="submit"${ehrTransport.folderRequestsEnabled ? ` class="danger"` : ""}>${ehrTransport.folderRequestsEnabled
        ? localize(locale, "Stop asking the hospital system", "Изключване на заявките")
        : localize(locale, "Start asking the hospital system", "Включване на заявките")}</button>
    </form>
    <form method="post" action="/status/control/ehr-transport/check-file" enctype="multipart/form-data">
      <label>${localize(locale, "Check a file before it is dropped (nothing is imported)", "Проверка на файл (без импорт)")}<input type="file" name="file" accept=".json,application/json" required></label>
      <button type="submit">${localize(locale, "Check the file", "Проверка на файла")}</button>
    </form>
    ${fileCheck ? fileCheckHtml(fileCheck, locale) : ""}</div>
  ` : ""

  const ehrTransportControls = ehrTransport ? `
    <div class="component"><div class="facts">
      ${textFact(localize(locale, "Chosen transport", "Начин на връзка"), ehrTransport.transport ?? localize(locale, "none", "няма"))}
      ${textFact(localize(locale, "Credential stored", "Данни за достъп"), boolWord(ehrTransport.credentialStored, locale))}
      ${textFact(localize(locale, "Current capability", "Състояние"), ehrTransportCapability)}
      ${dateFact(localize(locale, "Credential configured", "Въведени на"), ehrTransport.credentialConfiguredAt, locale)}
      ${dateFact(localize(locale, "Credential last changed", "Последна промяна на данните за достъп"), ehrTransport.credentialChangedAt, locale)}
      ${dateFact(localize(locale, "Transport last changed", "Последна смяна на начина на връзка"), ehrTransport.transportChangedAt, locale)}
      ${dateFact(localize(locale, "State last updated", "Последна проверка в"), ehrTransport.updatedAt, locale)}
    </div><p>${localize(locale, "A watched folder is a filesystem path the hospital system writes into; it carries no secret and is fully configured the moment it is chosen. FHIR reaches outside the appliance and needs a sealed credential below. Proposed values from any transport are staged for a clinician to review field by field -- nothing is written into a case on arrival.", "Папка: БИС записва файлове в папка на сървъра; не са нужни данни за достъп. FHIR: сървърът се свързва с БИС и са нужни данни за достъп. При всички начини лекарят преглежда и потвърждава всяко поле; нищо не се записва автоматично.")}</p>
    <form method="post" action="/status/control/ehr-transport/policy"><label for="ehr-transport-select">${localize(locale, "EHR import transport", "Връзка с БИС")}</label><select id="ehr-transport-select" name="transport"><option value="" ${!ehrTransport.transport ? "selected" : ""}>${localize(locale, "None (adapter disabled)", "Изключено")}</option>${ehrTransportOption("FOLDER", "Watched folder", "Папка на сървъра")}${ehrTransportOption("FHIR", "FHIR", "FHIR")}<option value="HL7V2" disabled>${localize(locale, "HL7v2 — not yet available", "HL7v2 (още не се поддържа)")}</option></select><label>${localize(locale, "Transport change reason", "Причина за промяната")}<input name="reason" minlength="10" maxlength="1000" required></label><label>${localize(locale, "Administrator password", "Администраторска парола")}<input name="password" type="password" autocomplete="current-password" maxlength="256" required></label><button type="submit">${localize(locale, "Save transport policy", "Запазване")}</button></form><form method="post" action="/status/control/ehr-transport/retention"><label for="ehr-retention-days">${localize(locale, "Days staged EHR data is kept before it is deleted (1 to 14)", "Срок за съхранение на непрегледаните данни от БИС (1–14 дни)")}</label><input id="ehr-retention-days" name="days" type="number" min="1" max="14" value="${ehrTransport.stagingRetentionDays ?? 14}" required><p class="component-detail">${localize(locale, "Imports nobody reviewed, and the files the folder transport kept, are deleted by the daily retention run. They are offered to clinicians for at most 14 days, so they are never kept longer.", "След срока данните, които лекар не е прегледал, се изтриват автоматично.")}</p><label>${localize(locale, "Change reason", "Причина за промяната")}<input name="reason" minlength="10" maxlength="1000" required></label><label>${localize(locale, "Administrator password", "Администраторска парола")}<input name="password" type="password" autocomplete="current-password" maxlength="256" required></label><button type="submit">${localize(locale, "Save retention", "Запазване")}</button></form></div>
    ${ehrTransportCredentialSection}
    ${ehrEndpointSection}
    ${ehrFolderSection}
  ` : `<div class="empty">${localize(locale, "EHR transport controls are unavailable.", "Настройките на връзката с БИС не могат да се заредят.")}</div>`

  // ── the laboratory code map ────────────────────────────────────────────────
  //
  // Entered from the hospital's side rather than ours. Asking an operator to
  // reproduce ХГБ from memory against our field list is recall, and one wrong
  // character fails silently forever; listing what actually arrived and letting
  // them pick one of our tests is recognition. The counts are the priority
  // order, and a code we already understand never appears — which is what makes
  // an empty first list mean finished rather than not started.
  const labCodes = view?.ehrLabCodes
  const testOptions = (selected: string | null) => (labCodes?.tests ?? []).map(test =>
    `<option value="${escapeHtml(test.name)}" ${test.name === selected ? "selected" : ""}>${escapeHtml(test.category)} · ${escapeHtml(test.name)} (${escapeHtml(test.unit)})</option>`).join("")
  const seenFact = (row: { seenCount: number; lastSeenAt: string | null }) => localize(locale,
    `seen ${row.seenCount}×${row.lastSeenAt ? `, last ${utcDate(Date.parse(row.lastSeenAt), locale)} UTC` : ""}`,
    `получен ${row.seenCount} пъти${row.lastSeenAt ? `, последно ${utcDate(Date.parse(row.lastSeenAt), locale)} UTC` : ""}`)
  const unmappedRows = (labCodes?.unmapped ?? []).map(row => `
    <div class="component"><form method="post" action="/status/control/ehr-lab-codes/map">
      <input type="hidden" name="system" value="${escapeHtml(row.system)}">
      <input type="hidden" name="code" value="${escapeHtml(row.code)}">
      <p><strong>${escapeHtml(row.code)}</strong>${row.reportedLabel ? ` — ${escapeHtml(row.reportedLabel)}` : ""}</p>
      <p class="component-detail">${row.system ? `${escapeHtml(row.system)} · ` : ""}${escapeHtml(seenFact(row))}</p>
      <label>${localize(locale, "Record this as", "Съпоставяне с")}<select name="test" required><option value="">${localize(locale, "Choose a test…", "Изберете изследване…")}</option>${testOptions(null)}</select></label>
      <label>${localize(locale, "Unit these results arrive in, only if they arrive without one", "Мерна единица (ако резултатът идва без такава)")}<input name="assumedUnit" maxlength="64"></label>
      <button type="submit">${localize(locale, "Map this code", "Съпоставяне на кода")}</button>
    </form></div>`).join("")
  const mappedRows = (labCodes?.mapped ?? []).map(row => `
    <div class="component"><div class="facts">
      ${textFact(escapeHtml(row.code), escapeHtml(row.test))}
      ${textFact(localize(locale, "Reported as", "Наименование от БИС"), row.reportedLabel ? escapeHtml(row.reportedLabel) : localize(locale, "no label sent", "без наименование"))}
      ${textFact(localize(locale, "Assumed unit", "Приета мерна единица"), row.assumedUnit ? escapeHtml(row.assumedUnit) : localize(locale, "none — read from each result", "от резултата"))}
      ${textFact(localize(locale, "Traffic", "Получени стойности"), escapeHtml(seenFact(row)))}
      ${dateFact(localize(locale, "Mapped on", "Съпоставен на"), row.mappedAt, locale)}
    </div><form method="post" action="/status/control/ehr-lab-codes/unmap">
      <input type="hidden" name="system" value="${escapeHtml(row.system)}">
      <input type="hidden" name="code" value="${escapeHtml(row.code)}">
      <button type="submit" class="danger">${localize(locale, "Unmap", "Премахване на съпоставянето")}</button>
    </form></div>`).join("")
  const labCodeControls = labCodes ? `
    <div class="component"><p>${localize(locale, "A hospital may send several codes for one test — an analyser each — and every one of them can point at the same entry here. Nothing is blocked while a code is unmapped: the result still reaches the clinician under whatever the laboratory called it, and mapping only decides where it lands. Codes already understood never appear below, so an empty first list means there is nothing left to answer.", "Един анализ може да идва с различни кодове, по един за всеки апарат; всички могат да се съпоставят с един запис в LOSPOR. Несъпоставен резултат пак стига до лекаря с името от лабораторията.")}</p></div>
    <h3 class="sub">${localize(locale, "Waiting for an answer", "Чакат съпоставяне")}</h3>
    ${unmappedRows || `<div class="empty">${localize(locale, "Every code this hospital has sent is understood.", "Няма несъпоставени кодове.")}</div>`}
    <h3 class="sub">${localize(locale, "Already answered", "Съпоставени")}</h3>
    ${mappedRows || `<div class="empty">${localize(locale, "No local codes have been mapped yet.", "Няма съпоставени кодове.")}</div>`}
  ` : `<div class="empty">${localize(locale, "The laboratory code map is unavailable.", "Кодовете на изследванията не могат да се заредят.")}</div>`

  // ── the medication code map ─────────────────────────────────────────────────
  //
  // Mapping is a forward-looking interpretation for new import proposals. The
  // raw HIS medication remains visible and an unmapped medication still follows
  // the ordinary clinician import screen; no accepted or frozen case is edited.
  const medicationCodes = view?.ehrMedicationCodes
  // Only products from the medication list can be chosen: a mapping names a
  // list product (catalogId), and the API makes its Drug row on the spot.
  const medicationDrugOptions = (candidates: readonly MedicationCandidate[]) => candidates
    .filter((drug, index, all) => drug.catalogId && MEDICATION_CATALOG_ID.test(drug.catalogId)
      && all.findIndex(candidate => candidate.catalogId === drug.catalogId) === index)
    .map(drug => {
      const detail = [drug.inn, drug.atcCode, drug.form, drug.strength].filter(Boolean).join(" · ")
      return "<option value='" + escapeHtml(drug.catalogId!) + "'>" + escapeHtml(drug.name) + (detail ? " — " + escapeHtml(detail) : "") + "</option>"
    }).join("")
  const unmappedMedicationRow = (row: NonNullable<typeof medicationCodes>["unmapped"][number], index: number) => {
    const search = medicationSearch && medicationSearch.system === row.system && medicationSearch.code === row.code ? medicationSearch : undefined
    const found = search?.results ?? []
    const searchNote = !search || search.query.length < 2 ? ""
      : search.results === null ? "<p class='component-detail'>" + localize(locale, "The search could not reach the hospital system. Try again.", "Търсенето не можа да се свърже с болничната система. Опитайте отново.") + "</p>"
      : "<p class='component-detail'>" + escapeHtml(localize(locale, `${found.length} found for “${search.query}”`, `Намерени: ${found.length} за „${search.query}“`)) + "</p>"
    const options = medicationDrugOptions([...found, ...(row.candidates ?? [])])
    return "<div class='component' id='medication-code-" + index + "'>" +
    "<p><strong>" + escapeHtml(row.code) + "</strong>" + (row.reportedLabel ? " — " + escapeHtml(row.reportedLabel) : "") + "</p>" +
    "<p class='component-detail'>" + (row.system ? escapeHtml(row.system) + " · " : "") + escapeHtml(seenFact(row)) + "</p>" +
    "<form method='get' action='" + (isLegacy() ? "/status/control/ehr" : "/status/control/codes") + "#medication-code-" + index + "'>" +
    "<input type='hidden' name='medicationSystem' value='" + escapeHtml(row.system) + "'>" +
    "<input type='hidden' name='medicationCode' value='" + escapeHtml(row.code) + "'>" +
    "<label>" + localize(locale, "Search the medication list (name, INN or ATC code)", "Търсене в списъка с лекарства (име, МНН или ATC код)") +
    "<input type='search' name='medicationSearch' minlength='2' maxlength='100' required value='" + escapeHtml(search?.query ?? "") + "'></label>" +
    "<button type='submit'>" + localize(locale, "Search", "Търсене") + "</button></form>" + searchNote +
    "<form method='post' action='/status/control/ehr-medication-codes/map'>" +
    "<input type='hidden' name='system' value='" + escapeHtml(row.system) + "'>" +
    "<input type='hidden' name='code' value='" + escapeHtml(row.code) + "'>" +
    "<label>" + localize(locale, "Interpret this as the LOSPOR drug", "Лекарство в LOSPOR") + "<select name='catalogId' required><option value=''>" +
    (options ? localize(locale, "Choose a drug…", "Изберете лекарство…") : localize(locale, "Search above to find the drug", "Потърсете лекарството по-горе")) + "</option>" + options + "</select></label>" +
    "<button type='submit'>" + localize(locale, "Map this medication", "Съпоставяне на лекарството") + "</button></form></div>"
  }
  const unmappedMedicationRows = (medicationCodes?.unmapped ?? []).map(unmappedMedicationRow).join("")
  const mappedMedicationRows = (medicationCodes?.mapped ?? []).map(row =>
    "<div class='component'><div class='facts'>" +
    textFact(escapeHtml(row.code), escapeHtml(row.drugName)) +
    textFact(localize(locale, "Reported as", "Наименование от БИС"), row.reportedLabel ? escapeHtml(row.reportedLabel) : localize(locale, "no label sent", "без наименование")) +
    textFact(localize(locale, "INN / ATC", "МНН / ATC"), escapeHtml([row.inn, row.atcCode].filter(Boolean).join(" · ") || localize(locale, "not catalogued", "не е в списъка"))) +
    textFact(localize(locale, "Traffic", "Получени стойности"), escapeHtml(seenFact(row))) +
    dateFact(localize(locale, "Mapped on", "Съпоставен на"), row.mappedAt, locale) +
    "</div><form method='post' action='/status/control/ehr-medication-codes/unmap'>" +
    "<input type='hidden' name='system' value='" + escapeHtml(row.system) + "'>" +
    "<input type='hidden' name='code' value='" + escapeHtml(row.code) + "'>" +
    "<button type='submit' class='danger'>" + localize(locale, "Unmap", "Премахване на съпоставянето") + "</button></form></div>").join("")
  const medicationCodeControls = medicationCodes
    ? "<div class='component'><p>" + localize(locale, "Unmapped medications are still offered to clinicians in the normal import review. Mapping only adds a LOSPOR Drug proposal to future imports; it does not backfill, rewrite, or reopen accepted or frozen cases.", "Несъпоставено лекарство пак стига до лекаря при прегледа на данните от БИС. Съпоставянето важи само за бъдещи данни.") + "</p></div>" +
      "<h3 class=\"sub\">" + localize(locale, "Waiting for an answer", "Чакат съпоставяне") + "</h3>" +
      (unmappedMedicationRows || "<div class='empty'>" + localize(locale, "Every medication code this hospital has sent is understood.", "Няма несъпоставени кодове.") + "</div>") +
      "<h3 class=\"sub\">" + localize(locale, "Already answered", "Съпоставени") + "</h3>" +
      (mappedMedicationRows || "<div class='empty'>" + localize(locale, "No local medication codes have been mapped yet.", "Няма съпоставени кодове.") + "</div>")
    : "<div class='empty'>" + localize(locale, "The medication code map is unavailable.", "Кодовете на лекарствата не могат да се заредят.") + "</div>"
  // ── the PREOP vital-code map ──────────────────────────────────────────────
  const vitalCodes = view?.ehrVitalCodes
  const vitalFieldNames: Record<string, [string, string]> = {
    bpSystolic: ["Systolic blood pressure", "Систолно артериално налягане"],
    bpDiastolic: ["Diastolic blood pressure", "Диастолно артериално налягане"],
    heartRate: ["Heart rate", "Сърдечна честота"],
    spO2: ["Oxygen saturation (SpO₂)", "Кислородна сатурация (SpO₂)"],
    temperature: ["Temperature", "Температура"],
    respiratoryRate: ["Respiratory rate", "Дихателна честота"],
  }
  const vitalFieldName = (field: string) => localize(locale, vitalFieldNames[field]?.[0] ?? field, vitalFieldNames[field]?.[1] ?? field)
  const vitalFieldOptions = (selected: string | null) => (vitalCodes?.fields ?? []).map(field =>
    "<option value=\"" + escapeHtml(field) + "\"" + (field === selected ? " selected" : "") + ">" + escapeHtml(vitalFieldName(field)) + "</option>").join("")
  const unmappedVitalRows = (vitalCodes?.unmapped ?? []).map(row =>
    "<div class=\"component\"><form method=\"post\" action=\"/status/control/ehr-vital-codes/map\">" +
    "<input type=\"hidden\" name=\"system\" value=\"" + escapeHtml(row.system) + "\">" +
    "<input type=\"hidden\" name=\"code\" value=\"" + escapeHtml(row.code) + "\">" +
    "<p><strong>" + escapeHtml(row.code) + "</strong>" + (row.reportedLabel ? " — " + escapeHtml(row.reportedLabel) : "") + "</p>" +
    "<p class=\"component-detail\">" + (row.system ? escapeHtml(row.system) + " · " : "") + escapeHtml(seenFact(row)) + "</p>" +
    "<label>" + localize(locale, "Assign this code to", "Този код означава") + "<select name=\"field\" required><option value=\"\">" +
    localize(locale, "Choose a PREOP vital…", "Изберете показател…") + "</option>" + vitalFieldOptions(null) + "</select></label>" +
    "<button type=\"submit\">" + localize(locale, "Assign vital", "Съпоставяне") + "</button></form></div>").join("")
  const mappedVitalRows = (vitalCodes?.mapped ?? []).map(row =>
    "<div class=\"component\"><div class=\"facts\">" +
    textFact(escapeHtml(row.code), escapeHtml(vitalFieldName(row.field))) +
    textFact(localize(locale, "Reported as", "Наименование от БИС"), row.reportedLabel ? escapeHtml(row.reportedLabel) : localize(locale, "no label sent", "без наименование")) +
    textFact(localize(locale, "Traffic", "Получени стойности"), escapeHtml(seenFact(row))) +
    dateFact(localize(locale, "Mapped on", "Съпоставен на"), row.mappedAt, locale) +
    "</div><form method=\"post\" action=\"/status/control/ehr-vital-codes/unmap\">" +
    "<input type=\"hidden\" name=\"system\" value=\"" + escapeHtml(row.system) + "\">" +
    "<input type=\"hidden\" name=\"code\" value=\"" + escapeHtml(row.code) + "\">" +
    "<button type=\"submit\" class=\"danger\">" + localize(locale, "Unmap", "Премахване на съпоставянето") + "</button></form></div>").join("")
  const vitalCodeControls = vitalCodes
    ? "<div class=\"component\"><p>" + localize(locale, "Unknown FHIR vital-sign codes are kept here until the hospital's code is assigned to one of the six PREOP vital fields. Nothing is guessed or written directly into a case; the assignment only teaches future imports where the value belongs.", "Непознат код за жизнен показател остава тук, докато не бъде съпоставен с един от шестте предоперативни показателя. Съпоставянето важи само за бъдещи данни.") + "</p></div>" +
      "<h3 class=\"sub\">" + localize(locale, "Waiting for an answer", "Чакат съпоставяне") + "</h3>" +
      (unmappedVitalRows || "<div class=\"empty\">" + localize(locale, "Every vital-sign code this hospital has sent is understood.", "Няма несъпоставени кодове.") + "</div>") +
      "<h3 class=\"sub\">" + localize(locale, "Already answered", "Съпоставени") + "</h3>" +
      (mappedVitalRows || "<div class=\"empty\">" + localize(locale, "No local vital-sign codes have been assigned yet.", "Няма съпоставени кодове.") + "</div>")
    : "<div class=\"empty\">" + localize(locale, "The PREOP vital-code map is unavailable.", "Кодовете на жизнените показатели не могат да се заредят.") + "</div>"

  // ── code-list addresses ────────────────────────────────────────────────────
  //
  // NHIS publishes no address for its lists, so each hospital system invents
  // one. An address naming its list is recognised on its own; the rest are
  // listed as they arrive, and answering one is picking the list. The same
  // recognition-over-recall bargain as the laboratory map, and nothing waits
  // on it: unanswered codes still arrive as the hospital labelled them.
  const codeSystems = view?.ehrCodeSystems
  const codeListNames: Record<string, [string, string]> = {
    ICD10: ["Diagnoses: ICD-10 (МКБ-10, NHIS CL011)", "Диагнози: МКБ-10 (НЗИС CL011)"],
    ICD10PCS: ["Operations: ICD-10-PCS", "Операции: ICD-10-PCS"],
    KSMP: ["Procedures: КСМП (NCPHA)", "Процедури: КСМП (НЦОЗА)"],
    NHIS_CL013: ["Routes: NHIS CL013 (EDQM)", "Начини на приложение: НЗИС CL013 (EDQM)"],
    NHIS_CL046: ["Routes: NHIS CL046 (HL7)", "Начини на приложение: НЗИС CL046 (HL7)"],
    NHIS_CL024: ["Laboratory tests: NHIS CL024", "Лабораторни изследвания: НЗИС CL024"],
    OTHER: ["Something else: stop asking", "Нещо друго: да не се пита повече"],
  }
  const seenInNames: Record<string, [string, string]> = {
    diagnoses: ["diagnoses", "диагнози"],
    procedures: ["procedures", "процедури"],
    routes: ["routes", "начини на приложение"],
    labs: ["laboratory results", "лабораторни резултати"],
  }
  const codeListName = (list: string) => localize(locale, codeListNames[list]?.[0] ?? list, codeListNames[list]?.[1] ?? list)
  const codeListOptions = (selected: string | null) => Object.keys(codeListNames).map(list =>
    `<option value="${list}" ${list === selected ? "selected" : ""}>${escapeHtml(codeListName(list))}</option>`).join("")
  const codeSystemFacts = (row: { seenIn: string[]; sampleCode: string | null; sampleLabel: string | null; seenCount: number; lastSeenAt: string | null }) => {
    const where = row.seenIn.map(field => localize(locale, seenInNames[field]?.[0] ?? field, seenInNames[field]?.[1] ?? field)).join(", ")
    const sample = [row.sampleCode, row.sampleLabel].filter(Boolean).join(" — ")
    return row.seenCount > 0
      ? `${where ? `${escapeHtml(where)} · ` : ""}${sample ? `${localize(locale, "e.g.", "напр.")} ${escapeHtml(sample)} · ` : ""}${escapeHtml(seenFact(row))}`
      : localize(locale, "entered by hand; nothing has arrived from it yet", "въведен ръчно; от него още не е пристигнало нищо")
  }
  const waitingSystems = (codeSystems?.waiting ?? []).map(row => `
    <div class="component"><form method="post" action="/status/control/ehr-code-systems/answer">
      <input type="hidden" name="system" value="${escapeHtml(row.system)}">
      <p><strong>${escapeHtml(row.system)}</strong></p>
      <p class="component-detail">${codeSystemFacts(row)}</p>
      <label>${localize(locale, "This address is", "Този адрес е")}<select name="list" required><option value="">${localize(locale, "Choose a list…", "Изберете номенклатура…")}</option>${codeListOptions(null)}</select></label>
      <button type="submit">${localize(locale, "Save", "Запазване")}</button>
    </form></div>`).join("")
  const answeredSystems = (codeSystems?.answered ?? []).map(row => `
    <div class="component"><div class="facts">
      ${textFact(escapeHtml(row.system), escapeHtml(codeListName(row.list ?? "")))}
      ${textFact(localize(locale, "Traffic", "Получени стойности"), codeSystemFacts(row))}
      ${dateFact(localize(locale, "Answered on", "Посочено на"), row.answeredAt, locale)}
    </div><form method="post" action="/status/control/ehr-code-systems/answer">
      <input type="hidden" name="system" value="${escapeHtml(row.system)}">
      <input type="hidden" name="list" value="">
      <button type="submit" class="danger">${localize(locale, "Take the answer back", "Отмяна")}</button>
    </form></div>`).join("")
  const codeSystemControls = codeSystems ? `
    <div class="component"><p>${localize(locale, "Each coded value arrives with the address of the list it belongs to, and NHIS publishes no address for its lists, so every hospital system invents its own. An address that names its list, such as …/CL013 or urn:…:ksmp, is recognised on its own. Any other address is listed below once something arrives from it; say once which list it is. Until then its codes still arrive, as the hospital labelled them.", "Всяка кодирана стойност идва с адреса на номенклатурата си. НЗИС не публикува такива адреси и всяка БИС ползва свои. Адрес като …/CL013 се разпознава автоматично; за всеки друг посочете веднъж коя номенклатура е. Дотогава кодовете пак пристигат с наименованията от БИС.")}</p>
    <form method="post" action="/status/control/ehr-code-systems/answer"><label>${localize(locale, "Address from the hospital system's documentation", "Адрес от документацията на БИС")}<input name="system" maxlength="2048" required></label><label>${localize(locale, "This address is", "Този адрес е")}<select name="list" required><option value="">${localize(locale, "Choose a list…", "Изберете номенклатура…")}</option>${codeListOptions(null)}</select></label><button type="submit">${localize(locale, "Add address", "Добавяне на адрес")}</button></form></div>
    <h3 class="sub">${localize(locale, "Waiting for an answer", "Чакат съпоставяне")}</h3>
    ${waitingSystems || `<div class="empty">${localize(locale, "Every address this hospital has sent is understood.", "Всички адреси, изпратени от болницата, са разпознати.")}</div>`}
    <h3 class="sub">${localize(locale, "Already answered", "Съпоставени")}</h3>
    ${answeredSystems || `<div class="empty">${localize(locale, "No addresses have been answered yet.", "Все още няма посочени адреси.")}</div>`}
  ` : `<div class="empty">${localize(locale, "The code-list addresses are unavailable.", "Адресите на номенклатурите не могат да се заредят.")}</div>`

  const newPages: { slug: string; label: string; html: string }[] = [
    { slug: "history", label: localize(locale, "Change history", "История на промените"), html: renderHistoryPage(history, historyQuery ?? { page: 0, category: "", action: "" }, locale) },
    { slug: "intraop", label: localize(locale, "Intraoperative form", "Интраоперативна бланка"), html: `<section class="section"><h2 class="skin-dup">${localize(locale, "Intraoperative form", "Интраоперативна бланка")}</h2><div class="card">${intraopPage}</div></section>` },
    { slug: "postop", label: localize(locale, "Postoperative form", "Следоперативна бланка"), html: `<section class="section"><h2 class="skin-dup">${localize(locale, "Postoperative form", "Следоперативна бланка")}</h2><div class="card">${postopPage || `<div class="empty">${localize(locale, "This API does not offer the postoperative sections yet.", "Този API още не предлага разделите на следоперативната бланка.")}</div>`}</div></section>` },
    { slug: "theatres", label: localize(locale, "Operating theatres", "Операционни зали"), html: `<section class="section"><h2 class="skin-dup">${localize(locale, "Operating theatres", "Операционни зали")}</h2><div class="card">${theatresPage}</div></section>` },
    { slug: "quick-login", label: localize(locale, "Quick login", "Бърз вход"), html: `<section class="section"><h2 class="skin-dup">${localize(locale, "Quick login", "Бърз вход")}</h2><div class="card">${quickLoginPage}</div></section>` },
    { slug: "editing-cues", label: localize(locale, "Simultaneous entry", "Симултанно попълване"), html: `<section class="section"><h2 class="skin-dup">${localize(locale, "Simultaneous entry", "Симултанно попълване")}</h2><div class="card">${editingCuesPage}</div></section>` },
    { slug: "indicators", label: localize(locale, "Unit indicators", "Индикатори на отделението"), html: `<section class="section"><h2 class="skin-dup">${localize(locale, "Unit indicators", "Индикатори на отделението")}</h2><div class="card">${indicatorsPage}</div></section>` },
    { slug: "drug-colors", label: localize(locale, "Drug colours", "Цветове на лекарствата"), html: `<section class="section"><h2 class="skin-dup">${localize(locale, "Drug colours", "Цветове на лекарствата")}</h2><div class="card">${drugColorsPage}</div></section>` },
    // 1.11.0: the hospital's own details and colleagues' cases have pages of their own.
    { slug: "hospital", label: localize(locale, "Hospital details", "Данни за болницата"), html: `<section class="section"><h2 class="skin-dup">${localize(locale, "Hospital details", "Данни за болницата")}</h2><div class="card">${hospitalNameControls}${hospitalLogoControls}</div></section>` },
    { slug: "case-access", label: localize(locale, "Colleagues' cases", "Достъп до случаите на колеги"), html: `<section class="section"><h2 class="skin-dup">${localize(locale, "Colleagues' cases", "Достъп до случаите на колеги")}</h2><div class="card">${caseVisibilityControls}</div></section>` },
  ]
  const legacySections: { slug: string; label: string; html: string }[] = [
    {
      slug: "clinical",
      label: localize(locale, "Clinical guidance", "Клинични насоки"),
      html: `<section class="section"><h2 id="guidance">${localize(locale, "Prospective calculation guidance", "Изчислителни насоки")}</h2><div class="card">${guidance ? `${renderPreopTabs(preopTab, locale)}${preopTabHtml}${guidancePolicy}` : ""}</div></section>`,
    },
    {
      slug: "ehr",
      label: localize(locale, "EHR integration", "Интеграция с БИС"),
      html: `
    <section class="section"><h2 id="patient-identifier">${localize(locale, "National identifier (ЕГН) policy", "ЕГН и номер на ИЗ")}</h2><div class="card">${patientIdentifierControls}</div></section>
    <section class="section"><h2 id="ehr-transport">${localize(locale, "EHR import transport", "Връзка с БИС")}</h2><div class="card">${ehrTransportControls}</div></section>
    <section class="section"><h2 id="codes-labs">${localize(locale, "Laboratory code map", "Кодове на изследванията")}</h2><div class="card">${labCodeControls}</div></section>
    <section class="section"><h2 id="codes-medications">${localize(locale, "Medication code map", "Кодове на лекарствата")}</h2><div class="card">${medicationCodeControls}</div></section>
    <section class="section"><h2 id="codes-vitals">${localize(locale, "PREOP vital-code map", "Кодове на жизнените показатели")}</h2><div class="card">${vitalCodeControls}</div></section>
    <section class="section"><h2 id="codes-lists">${localize(locale, "Code-list addresses", "Адреси на номенклатурите")}</h2><div class="card">${codeSystemControls}</div></section>`,
    },
    {
      slug: "research",
      label: localize(locale, "Research & Central", "Изследвания и Central"),
      html: `
    <section class="section"><h2 id="research-grants">${localize(locale, "Research grants", "Разрешения за изследвания")}</h2><div class="card"><div class="component">${grantForm}</div>${grantRows}</div></section>
    <section class="section"><h2 id="research-omop">${localize(locale, "Exact OMOP approvals", "Одобряване на набори от данни (OMOP)")}</h2><div class="card">${omopRows}</div></section>
    <section class="section"><h2 id="central-transport">${localize(locale, "Central transport (push-only)", "Връзка с Central")}</h2><div class="card"><div class="component"><p>${localize(locale, "The link is outgoing only: Central cannot read or write this hospital's database.", "Връзката е само изходяща: Central не може да чете и да записва в базата на болницата.")}</p>${certificateFacts}${transport}</div></div></section>
    <section class="section"><h2 id="central-policy">${localize(locale, "Central automatic clinical delivery", "Автоматично изпращане на клинични данни към Central")}</h2><div class="card"><div class="component">${policy}</div></div></section>
    <section class="section"><h2 id="central-batches">${localize(locale, "Central queues, batches and signed receipts", "Изпратени пакети")}</h2><div class="card"><div class="component-detail pad">${localize(locale, "Cases awaiting accepted receipt", "Случаи, чакащи потвърждение")}: ${central?.casesAwaitingExport ?? 0} · ${localize(locale, "By state", "По състояние")}: ${escapeHtml(centralQueueSummary(central?.queuesByStatus ?? {}, locale))}</div>${batchRows}</div></section>`,
    },
    {
      slug: "ai",
      label: localize(locale, "External AI", "Външен ИИ"),
      html: `<section class="section"><h2 id="ai-policy">${localize(locale, "External AI (Mistral)", "Помощ от ИИ (Mistral, ЕС)")}</h2><div class="card">${externalAiControls}</div></section>`,
    },
    ...newPages,
  ]
  // 1.5.4 skins give each job its own page; legacy keeps the four pages above.
  const clinicalSection = legacySections.find(entry => entry.slug === "clinical")!
  const aiSection = legacySections.find(entry => entry.slug === "ai")!
  const skinSections: { slug: string; label: string; html: string }[] = [
    { slug: "preop", label: localize(locale, "Preoperative form", "Предоперативна бланка"), html: `<section class="section"><h2 class="skin-dup">${localize(locale, "Preoperative form", "Предоперативна бланка")}</h2>${renderPreopTabs(preopTab, locale)}<div class="card">${preopTabHtml}</div></section>` },
    ...newPages,
    { ...clinicalSection, html: `<section class="section"><h2 id="guidance">${localize(locale, "Prospective calculation guidance", "Изчислителни насоки")}</h2><div class="card">${guidancePolicy}</div></section>` },
    { slug: "ehr", label: localize(locale, "Hospital system", "Болнична информационна система (БИС)"), html: `<section class="section"><h2 id="ehr-transport">${localize(locale, "EHR import transport", "Връзка с БИС")}</h2><div class="card">${ehrTransportControls}</div></section>` },
    { slug: "codes", label: localize(locale, "Codes", "Кодове от БИС"), html: `
    <section class="section"><h2 id="codes-labs">${localize(locale, "Laboratory code map", "Кодове на изследванията")}</h2><div class="card">${labCodeControls}</div></section>
    <section class="section"><h2 id="codes-medications">${localize(locale, "Medication code map", "Кодове на лекарствата")}</h2><div class="card">${medicationCodeControls}</div></section>
    <section class="section"><h2 id="codes-vitals">${localize(locale, "PREOP vital-code map", "Кодове на жизнените показатели")}</h2><div class="card">${vitalCodeControls}</div></section>
    <section class="section"><h2 id="codes-lists">${localize(locale, "Code-list addresses", "Адреси на номенклатурите")}</h2><div class="card">${codeSystemControls}</div></section>` },
    { slug: "identity", label: localize(locale, "Patient identification", "Идентификация на пациента"), html: `<section class="section"><h2 id="patient-identifier">${localize(locale, "National identifier (ЕГН) policy", "ЕГН и номер на ИЗ")}</h2><div class="card">${patientIdentifierControls}</div></section>` },
    { slug: "research", label: localize(locale, "Research access", "Достъп за изследвания"), html: `
    <section class="section"><h2 id="research-grants">${localize(locale, "Research grants", "Разрешения за изследвания")}</h2><div class="card"><div class="component">${grantForm}</div>${grantRows}</div></section>
    <section class="section"><h2 id="research-omop">${localize(locale, "Exact OMOP approvals", "Одобряване на набори от данни (OMOP)")}</h2><div class="card">${omopRows}</div></section>` },
    { slug: "central", label: "LOSPOR Central", html: `
    <section class="section"><h2 id="central-transport">${localize(locale, "Central transport (push-only)", "Връзка с Central")}</h2><div class="card"><div class="component"><p>${localize(locale, "The link is outgoing only: Central cannot read or write this hospital's database.", "Връзката е само изходяща: Central не може да чете и да записва в базата на болницата.")}</p>${certificateFacts}${transport}</div></div></section>
    <section class="section"><h2 id="central-policy">${localize(locale, "Central automatic clinical delivery", "Автоматично изпращане на клинични данни към Central")}</h2><div class="card"><div class="component">${policy}</div></div></section>
    <section class="section"><h2 id="central-batches">${localize(locale, "Central queues, batches and signed receipts", "Изпратени пакети")}</h2><div class="card"><div class="component-detail pad">${localize(locale, "Cases awaiting accepted receipt", "Случаи, чакащи потвърждение")}: ${central?.casesAwaitingExport ?? 0} · ${localize(locale, "By state", "По състояние")}: ${escapeHtml(centralQueueSummary(central?.queuesByStatus ?? {}, locale))}</div>${batchRows}</div></section>` },
    aiSection,
  ]
  const sections = isLegacy() ? legacySections : skinSections
  // A preop tab (preop/questions, ...) is shown on the preop page.
  const baseSection = section?.startsWith("preop/") ? "preop" : section?.startsWith("intraop/") ? "intraop" : section?.startsWith("quick-login/") ? "quick-login" : section
  const requested = isLegacy() ? LEGACY_CONTROL_SECTION[baseSection ?? ""] ?? baseSection : baseSection
  const active = sections.find(entry => entry.slug === requested) ?? sections[0]
  // The modern skins already render the active group's pages in their own
  // navigation (the maphub chips, sidebar, index or console menu). Rendering
  // this old control-plane subnav as well duplicates every clinical page and,
  // on a phone, makes the modern page look as if Legacy had been opened.
  // Legacy has no skin navigation, so it keeps the complete control surface
  // here, including the pages added after the original four sections.
  const subnav = isLegacy()
    ? `<nav class="statusnav subnav control-subnav" aria-label="${escapeHtml(localize(locale, "Hospital control sections", "Раздели на управлението"))}">${
      sections.map(entry => `<a href="/status/control/${entry.slug}"${entry.slug === active.slug ? ' aria-current="page"' : ""}>${escapeHtml(entry.label)}</a>`).join("")
    }</nav>`
    : ""

  return page(
    localize(locale, "Hospital controls", "Управление на болничната система"),
    `<div class="shell">${statusHeader("/status/control", locale, audience, localize(locale, "EHR integration, research, Central and external AI", "БИС, изследвания, Central и външен ИИ"))}<main>${error ? `<div class="error" role="alert">${escapeHtml(error)}</div>` : ""}${notice ? `<div class="notice" role="status">${escapeHtml(notice)}</div>` : ""}${isLegacy() ? `<div class="banner warn" role="status"><span class="dot" aria-hidden="true">!</span><strong>${localize(locale, "This Status login grants no clinical or research data access. It only performs the explicit control shown in each form.", "Status не дава достъп до клинични и изследователски данни.")}</strong></div>` : ""}${subnav}${active.html}
    </main><footer class="foot">${localize(locale, "No enrollment token, password, AI credential, sealed credential value, certificate contents or clinical record is stored or displayed by this page.", "Тази страница не показва пароли, ключове, сертификати и клинични данни.")}</footer></div>`,
    locale,
  )
}

const ATTENTION_LEVEL: Record<AttentionLevel, { tone: string; en: string; bg: string }> = {
  now: { tone: "critical", en: "Now", bg: "Сега" },
  today: { tone: "warning", en: "Today", bg: "Днес" },
  soon: { tone: "info", en: "Soon", bg: "Скоро" },
  note: { tone: "info", en: "For information", bg: "За сведение" },
}

function attentionSection(items: readonly AttentionItem[] | undefined, locale: StatusLocale): string {
  if (items === undefined) return ""
  const body = items.length
    ? `<ol class="timeline">${items.map(item => {
      const level = ATTENTION_LEVEL[item.level]
      return `<li><span class="pill ${level.tone}">${escapeHtml(localize(locale, level.en, level.bg))}</span><strong> ${escapeHtml(localize(locale, item.en, item.bg))}</strong><div><a href="${escapeHtml(item.href)}">${escapeHtml(localize(locale, item.actionEn, item.actionBg))}</a></div></li>`
    }).join("")}</ol>`
    : `<div class="empty">${localize(locale, "Nothing needs attention. Routine care is on track.", "Нищо не изисква внимание. Текущата поддръжка е наред.")}</div>`
  return `<section class="section" aria-labelledby="attention-title"><h2 id="attention-title">${localize(locale, "Needs attention today", "Изисква внимание днес")}</h2><div class="card">${body}</div></section>`
}

export function renderDashboard(
  data: DashboardData,
  locale: StatusLocale = "bg",
  audience: StatusNavAudience = "password",
  attention?: readonly AttentionItem[],
): string {
  const state = banner(data.components, locale)
  const checked = data.lastCheckedAt
    ? utcDate(data.lastCheckedAt, locale)
    : localize(locale, "not yet", "още няма проверка")
  return page(
    localize(locale, "Hospital appliance status", "Състояние на инсталацията"),
    `<div class="shell">${statusHeader("/status/", locale, audience, localize(locale, "Independent appliance status", "Състояние на системата (отделна страница)"))}<main><div class="banner ${state.className}" role="status"><span class="dot" aria-hidden="true">${state.symbol}</span><strong>${escapeHtml(state.text)}</strong></div>${attentionSection(attention, locale)}${group(data, "clinical", localize(locale, "Clinical access", "Клиничен достъп"), locale)}${group(data, "research", localize(locale, "Research and data transfer", "Изследвания и изпращане на данни"), locale)}${group(data, "safety", localize(locale, "Safety and maintenance", "Безопасност и поддръжка"), locale)}<section class="section" aria-labelledby="appliance-title"><h2 id="appliance-title">${localize(locale, "Appliance details", "Данни за системата")}</h2><div class="card">${applianceFacts(data, locale)}</div></section><section class="section" aria-labelledby="incidents-title"><h2 id="incidents-title">${localize(locale, "Incident history", "Инциденти")}</h2><div class="card">${data.incidents.length ? `<ol class="timeline">${data.incidents.map(item => incidentItem(item, locale)).join("")}</ol>` : `<div class="empty">${localize(locale, "No incidents have been recorded.", "Няма записани инциденти.")}</div>`}</div></section><section class="section" aria-labelledby="events-title"><h2 id="events-title">${localize(locale, "Recent operational events", "Последни събития")}</h2><div class="card">${data.events.length ? `<ol class="timeline">${data.events.map(item => eventItem(item, locale)).join("")}</ol>` : `<div class="empty">${localize(locale, "No operational events require attention.", "Няма събития, които изискват внимание.")}</div>`}</div></section></main><footer class="foot">${localize(locale, `Last checked: ${checked} UTC. This monitor contains operational information only, not clinical records. It cannot report loss of power, Docker, the physical server or the hospital network.`, `Последна проверка: ${checked} UTC. Тази страница показва само работна информация, не клинични записи. Тя не може да отчете спиране на тока, на Docker, на физическия сървър или на болничната мрежа.`)}</footer></div>`,
    locale,
    true,
  )
}

// ── the release page ─────────────────────────────────────────────────────────

export type ReleaseView = {
  installedVersion: string
  latestVersion?: string
  fetchedVersion?: string
  fetchedLockSha256?: string
  /** What the agent is doing, if an agent is installed at all. */
  agentPhase?: string
  agentCode?: string
  scheduledFor?: string
  rollbackPolicy?: "service-compatible" | "backup-required"
  agentMode: "healthy" | "console-only" | "failed" | "unconfigured"
  mayPrepare: boolean
  /** When applying would happen if asked for now, in the operator's words. */
  windowDescription: string
  /** False for a recovery session, which may fetch but must not apply. */
  mayApply: boolean
  /** The verified release dossier of the installed and of the downloaded release, when the host has one. */
  installedDossier?: ReleaseDossier
  fetchedDossier?: ReleaseDossier
  /**
   * Step 1, the server under LOSPOR (1.11.0): what Ubuntu reports and the
   * maintenance agent's last check or server update. Absent before the
   * release page knew about it, which renders as before.
   */
  server?: ServerStepView
  notice?: string
  error?: string
}

export type ServerStepView = {
  hostOs: HostOsSignal | null
  /** The maintenance agent is working on something, so nothing more can be asked for. */
  busy: boolean
  /** The maintenance agent's last check or server update, when one was the last thing it did. */
  last?: { action: "os-check" | "os-upgrade"; code: string }
  /** A password session with a healthy, idle maintenance agent. */
  mayManage: boolean
}

const releaseFact =(name: string, value: string) =>
  `<div class="fact"><b>${escapeHtml(name)}</b>${escapeHtml(value)}</div>`

function dossierCard(dossier: ReleaseDossier, title: string, locale: StatusLocale): string {
  const { vulnerabilities, compatibility } = dossier
  const expiries = vulnerabilities.exceptions.map(exception => exception.expiresAt).sort()
  const verdictGood = vulnerabilities.critical === 0
  const exceptionsText = vulnerabilities.exceptions.length === 0
    ? localize(locale, "none", "няма")
    : vulnerabilities.exceptions.map(exception => `${exception.vulnerabilityId} (${exception.image}, ${localize(locale, "until", "до")} ${exception.expiresAt})`).join(", ")
  const facts = [
    releaseFact(localize(locale, "Built from commit", "Изградена от версия на кода (commit)"), dossier.commit.slice(0, 12)),
    releaseFact(localize(locale, "Build run", "Номер на изграждането"), `${dossier.build.runId} / ${dossier.build.runAttempt}`),
    releaseFact(localize(locale, "Images", "Docker образи"), String(dossier.images)),
    releaseFact(localize(locale, "Software components listed", "Брой софтуерни компоненти"), String(dossier.sbomComponents)),
    releaseFact(localize(locale, "Critical vulnerabilities", "Критични уязвимости"), String(vulnerabilities.critical)),
    releaseFact(localize(locale, "High vulnerabilities", "Уязвимости с висока тежест"), String(vulnerabilities.high)),
    releaseFact(localize(locale, "Accepted exceptions", "Приети изключения"), exceptionsText),
    releaseFact(
      localize(locale, "Going back after migration", "Връщане към предишната версия"),
      compatibility.rollbackPolicy === "service-compatible"
        ? localize(locale, `services, for ${compatibility.rollbackWindowDays} day(s)`, `само услугите, до ${compatibility.rollbackWindowDays} дни`)
        : localize(locale, "from a verified backup", "от проверено резервно копие"),
    ),
    releaseFact(localize(locale, "Built from", "Изградена от"), Object.entries(dossier.upstream).map(([name, version]) => `${name} ${version}`).join(", ")),
  ].join("")
  const verdict = verdictGood
    ? localize(locale, `Verified against the signed release. No critical vulnerabilities${expiries.length ? `; the first accepted exception expires ${expiries[0]}` : ""}.`, `Проверено спрямо подписаното издание. Няма критични уязвимости${expiries.length ? `; първото прието изключение изтича на ${expiries[0]}` : ""}.`)
    : localize(locale, "Verified against the signed release, but it reports critical vulnerabilities. Ask LOSPOR support before applying.", "Проверено спрямо подписаното издание, но отчита критични уязвимости. Попитайте поддръжката на LOSPOR, преди да го приложите.")
  return `<div class="component"><div class="component-name">${escapeHtml(title)}</div><div class="component-detail">${escapeHtml(verdict)} <a href="${escapeHtml(dossier.build.runUrl)}" rel="noreferrer">${localize(locale, "Build record on GitHub", "Запис за изграждането в GitHub")}</a></div><div class="facts">${facts}</div></div>`
}

/**
 * Step 1 of an update (1.11.0): the server under LOSPOR. Ubuntu, its security
 * fixes and Docker are installed in one go, in the order losporctl host upgrade
 * uses: backup, packages, services back, health check. Doing it before the
 * LOSPOR update keeps the two outages to one window.
 */
function serverStep(server: ServerStepView, agentHealthy: boolean, locale: StatusLocale): string {
  const title = `<div class="component-name" id="server-step">${localize(locale, "Step 1. The server (Ubuntu and Docker)", "Стъпка 1. Сървърът (Ubuntu и Docker)")}</div>`
  const os = server.hostOs
  if (!os) {
    return `<div class="component">${title}<div class="component-detail">${localize(locale, "Host monitoring has not reported Ubuntu's state yet.", "Състоянието на Ubuntu още не е отчетено.")}</div></div>`
  }
  const unknown = localize(locale, "unknown", "неизвестно")
  const count = (value: number | null) => value === null ? unknown : String(value)
  const waiting = (os.securityUpdates ?? 0) + (os.otherUpdates ?? 0) > 0 || os.dockerUpdates === true
  const facts = `<div class="facts">${[
    releaseFact(localize(locale, "Security updates waiting", "Чакащи обновявания за сигурност"), count(os.securityUpdates)),
    releaseFact(localize(locale, "Other updates waiting", "Други чакащи обновявания"), count(os.otherUpdates)),
    releaseFact("Docker", os.dockerUpdates === null ? unknown : os.dockerUpdates ? localize(locale, "update waiting", "има обновяване") : localize(locale, "up to date", "актуален")),
    releaseFact(localize(locale, "Last checked", "Последна проверка"), os.updatesCheckedAt ? `${utcDate(Date.parse(os.updatesCheckedAt), locale)} UTC` : unknown),
  ].join("")}</div>`
  const last = server.last
    ? `<div class="component-detail">${escapeHtml(maintenanceResult(server.last.code, locale))}</div>`
    : ""
  const restart = os.rebootRequired
    ? `<div class="banner warn" role="status"><strong>${localize(locale, "Ubuntu needs a restart to finish.", "Ubuntu трябва да се рестартира, за да завърши.")}</strong> <a href="/status/maintenance/host-os#maintenance-host-os">${localize(locale, "Restart on the Server page", "Рестартиране в „Сървър“")}</a></div>`
    : ""
  let action: string
  if (server.busy) {
    action = `<p>${localize(locale, "An operation is running on the server. This page follows it.", "На сървъра тече операция. Страницата показва напредъка.")}</p>`
  } else if (!agentHealthy || !server.mayManage) {
    action = ""
  } else if (waiting) {
    action = `${actionFacts({
      prerequisites: ["A healthy host agent and a reachable Ubuntu mirror.", "Работеща услуга за поддръжка и достъп до източниците на Ubuntu."],
      outage: ["Yes when Docker is updated: every clinical service restarts, usually for a few minutes.", "Да, ако се обновява Docker: всички клинични услуги се рестартират, обикновено за няколко минути."],
      backup: ["Yes, a verified backup is taken first; if it fails, nothing is installed.", "Да, първо се прави проверено резервно копие; ако то не успее, нищо не се инсталира."],
      boundary: ["Installed packages are not removed again.", "Инсталираните пакети не се премахват."],
      verification: ["The services start again and the system is checked. A failure is shown here; do not apply a LOSPOR update then.", "Услугите тръгват отново и системата се проверява. Неуспех се показва тук; тогава не прилагайте обновяване на LOSPOR."],
    }, locale)}<form method="post" action="/status/maintenance/actions?from=release"><input type="hidden" name="action" value="os-upgrade">${passwordConfirm("os-upgrade-password", locale)}<button type="submit">${localize(locale, "Update the server", "Обновяване на сървъра")}</button></form>`
  } else {
    action = `<p>${localize(locale, "Nothing is waiting. Check again before a LOSPOR update.", "Няма чакащи обновявания. Проверете отново преди обновяване на LOSPOR.")}</p>`
  }
  return `<div class="component">${title}<div class="component-detail">${localize(locale, "Do this before the LOSPOR update: backup, Ubuntu with its security fixes and Docker, the services back, a health check.", "Направете го преди обновяването на LOSPOR: резервно копие, Ubuntu с поправките за сигурност и Docker, пускане на услугите и проверка.")}</div>${facts}${last}${restart}${action}</div>`
}

function dossierSection(view: ReleaseView, locale: StatusLocale): string {
  const cards: string[] = []
  if (view.installedDossier) {
    cards.push(dossierCard(view.installedDossier, localize(locale, `Installed release ${view.installedDossier.version}`, `Инсталирана версия ${view.installedDossier.version}`), locale))
  }
  if (view.fetchedDossier && view.fetchedDossier.version !== view.installedDossier?.version) {
    cards.push(dossierCard(view.fetchedDossier, localize(locale, `Downloaded release ${view.fetchedDossier.version}`, `Изтеглена версия ${view.fetchedDossier.version}`), locale))
  }
  if (cards.length === 0) return ""
  return `<section class="section" aria-labelledby="dossier-title"><h2 id="dossier-title">${localize(locale, "Release dossier", "Данни за изданието")}</h2><div class="card">${cards.join("")}</div></section>`
}

export function renderRelease(view: ReleaseView, locale: StatusLocale = "bg", audience: StatusNavAudience = "password"): string {
  const readyToApply = view.fetchedVersion !== undefined
    && view.fetchedLockSha256 !== undefined
    && view.fetchedVersion !== view.installedVersion
    && view.fetchedVersion === view.latestVersion

  const busy = view.agentPhase !== undefined
    && ["accepted", "queued", "preparing", "applying"].includes(view.agentPhase)

  const facts = [
    releaseFact(localize(locale, "Installed", "Инсталирана версия"), view.installedVersion),
    releaseFact(localize(locale, "Newest published", "Най-нова версия"), view.latestVersion ?? localize(locale, "not known", "неизвестна")),
    releaseFact(localize(locale, "Downloaded", "Изтеглена версия"), view.fetchedVersion ?? localize(locale, "none", "няма")),
    releaseFact(
      localize(locale, "Rollback after migration", "Връщане към предишната версия"),
      view.rollbackPolicy === "service-compatible"
        ? localize(locale, "proved service rollback", "възможно без възстановяване на базата")
        : view.rollbackPolicy === "backup-required"
          ? localize(locale, "verified backup recovery required", "изисква възстановяване от резервно копие")
          : localize(locale, "not known", "неизвестно"),
    ),
  ].join("")

  // What the agent is doing, in the same words the dashboard uses.
  const agent = view.agentMode === "healthy" && view.agentCode
    ? `<div class="component"><div class="component-name">${localize(locale, "Update agent", "Услуга за поддръжка на сървъра")}</div><div class="component-detail">${escapeHtml(codeMessage(view.agentCode, locale, view.agentCode))}${
        view.scheduledFor ? ` ${localize(locale, "Scheduled for", "Насрочено за")} ${escapeHtml(view.scheduledFor)} UTC.` : ""
      }</div></div>`
    : view.agentMode === "failed"
      ? `<div class="component"><div class="component-name">${localize(locale, "Update agent", "Услуга за поддръжка на сървъра")}</div><div class="component-detail">${localize(locale, "The update agent is configured but its heartbeat is stale. Preparation and Apply are unavailable until the host service is repaired.", "Услугата за поддръжка на сървъра не отговаря. Подготовката и прилагането са спрени, докато ИТ отделът не я поправи.")}</div></div>`
      : view.agentMode === "console-only"
        ? `<div class="component"><div class="component-name">${localize(locale, "Update agent", "Услуга за поддръжка на сървъра")}</div><div class="component-detail">${localize(locale, "This appliance is intentionally console-only. Updates are prepared and applied from the server console.", "Тази инсталация се обновява само от конзолата на сървъра.")}</div></div>`
        : `<div class="component"><div class="component-name">${localize(locale, "Update agent", "Услуга за поддръжка на сървъра")}</div><div class="component-detail">${localize(locale, "Update mode has not been selected. Hospital IT must install the host agent or explicitly choose console-only updates.", "Не е избран начин на обновяване. ИТ отделът трябва да инсталира услугата за поддръжка или да избере обновяване само от конзолата.")}</div></div>`

  let action: string
  if (busy) {
    // Nothing to press. Offering a button that would be refused reads as a
    // broken page rather than as a considered refusal.
    action = `<p>${localize(locale, "An update is already under way. This page will follow it.", "Тече обновяване. Страницата показва напредъка.")}</p>`
  } else if (view.agentMode !== "healthy") {
    action = `<p>${localize(locale, "Browser update controls are unavailable because there is no healthy host update agent. No request can be submitted from this page.", "Обновяване от браузъра не е възможно: услугата за поддръжка на сървъра не работи.")}</p>`
  } else if (!view.mayApply) {
    // A recovery session is break-glass for a lost password. It blocks nothing
    // legitimate: anyone who can issue a recovery token has console access.
    action = `<p>${localize(locale, "You signed in with a recovery token. Recovery sessions can download an update but cannot apply one, because applying restarts the clinical services. Sign in with the administrator password to apply it.", "Със сесия за възстановяване можете да изтеглите обновяването, но не и да го приложите. Влезте с администраторската парола.")}</p>`
  } else if (readyToApply) {
    action = `<form method="post" action="/status/actions/apply"><input type="hidden" name="targetLockSha256" value="${escapeHtml(view.fetchedLockSha256!)}"><p>${escapeHtml(view.windowDescription)}</p><button type="submit">${localize(locale, "Apply", "Прилагане на")} ${escapeHtml(view.fetchedVersion!)}</button></form>`
  } else if (view.mayPrepare && view.latestVersion && view.latestVersion !== view.installedVersion) {
    action = `<form method="post" action="/status/actions/fetch"><p>${localize(locale, "The release has not been downloaded yet. Downloading changes nothing that is running; it can be applied afterwards.", "Версията още не е изтеглена. Изтеглянето не засяга работата; прилагането е отделна стъпка.")}</p><button type="submit">${localize(locale, "Download and verify", "Изтегляне и проверка на")} ${escapeHtml(view.latestVersion)}</button></form>`
  } else {
    action = `<p>${localize(locale, "This appliance is running the newest release it knows about. Nothing to do.", "Инсталирана е най-новата версия.")}</p>`
  }

  const checkAction = view.agentMode === "healthy"
    ? `<form method="post" action="/status/actions/check"><button type="submit">${localize(locale, "Check for new versions", "Проверка за нови версии")}</button></form>`
    : ""
  const serverCheck = view.server && view.agentMode === "healthy" && view.server.mayManage && !view.server.busy
    ? `<form method="post" action="/status/actions/os-check"><button type="submit">${localize(locale, "Check for system updates", "Проверка за системни обновявания")}</button></form>`
    : ""
  const notice = view.notice ? `<div class="banner good" role="status"><strong>${escapeHtml(view.notice)}</strong></div>` : ""
  const error = view.error ? `<div class="error" role="alert">${escapeHtml(view.error)}</div>` : ""
  // With the server step the two checks sit side by side above both steps.
  const checks = view.server ? `<div class="component"><div class="check-actions">${checkAction}${serverCheck}</div></div>` : ""
  const steps = view.server
    ? `${checks}${serverStep(view.server, view.agentMode === "healthy", locale)}<div class="component"><div class="component-name">${localize(locale, "Step 2. LOSPOR", "Стъпка 2. LOSPOR")}</div>${action}</div>`
    : `<div class="component">${checkAction}${action}</div>`

  return page(
    localize(locale, "Hospital appliance release", "Версия на инсталацията"),
    `<div class="shell">${statusHeader("/status/release", locale, audience, localize(locale, "Appliance release", "Версия на инсталацията"))}<main>${notice}${error}<section class="section" aria-labelledby="release-title"><h2 id="release-title">${localize(locale, "This appliance", "Тази инсталация")}</h2><div class="card"><div class="facts">${facts}</div>${agent}</div></section>${dossierSection(view, locale)}<section class="section" aria-labelledby="action-title"><h2 id="action-title">${localize(locale, "Updating", "Обновяване")}</h2><div class="card">${steps}</div></section></main><footer class="foot">${localize(locale, "Applying an update restarts the clinical services and can change the database. It is deliberately a separate step from downloading one.", "Прилагането рестартира клиничните услуги и може да промени базата данни, затова е отделна стъпка.")}</footer></div>`,
    locale,
    // Reloaded every fifteen seconds only while something is running and this page follows it. Otherwise the page holds the
    // administrator-password form of "Update the server", and a reload would empty a password half typed (1.18.2).
    busy || Boolean(view.server?.busy),
  )
}

// ── governed terminology generations ───────────────────────────────────────

export type TerminologyView = {
  state: TerminologyAgentSignal | null
  /** Package folders the host found under reference-data, offered by name. */
  packages?: readonly string[]
  agentMode: "healthy" | "console-only" | "failed" | "unconfigured"
  mayManage: boolean
  recoverySession: boolean
  notice?: string
  error?: string
}

function terminologyResult(code: string, locale: StatusLocale): string {
  const messages: Record<string, readonly [string, string]> = {
    TERMINOLOGY_AGENT_READY: ["The host is ready for a governed terminology operation.", "Сървърът е готов за операция с терминологията."],
    TERMINOLOGY_REQUEST_ACCEPTED: ["The terminology request was accepted by the host.", "Заявката за терминология е приета от сървъра."],
    TERMINOLOGY_IMPORT_RUNNING: ["The approved package is being verified, staged and activated.", "Одобреният пакет се проверява, подготвя и активира."],
    TERMINOLOGY_RESUME_RUNNING: ["The unfinished package import is being resumed.", "Незавършеният импорт на пакета се възобновява."],
    TERMINOLOGY_ROLLBACK_RUNNING: ["The retained terminology generation is being restored.", "Запазената версия на терминологията се възстановява."],
    TERMINOLOGY_FINALIZE_RUNNING: ["The retained rollback generation is being permanently removed.", "Запазената версия за връщане се изтрива окончателно."],
    TERMINOLOGY_IMPORT_COMPLETED: ["The terminology generation was activated and passed the go-live gate.", "Версията на терминологията е активирана и премина проверката преди пускане в работа."],
    TERMINOLOGY_RESUME_COMPLETED: ["The resumed terminology generation was activated and passed the go-live gate.", "Възобновената версия на терминологията е активирана и премина проверката преди пускане в работа."],
    TERMINOLOGY_ROLLBACK_COMPLETED: ["The retained generation was restored and passed the go-live gate.", "Запазената версия е възстановена и премина проверката преди пускане в работа."],
    TERMINOLOGY_FINALIZE_COMPLETED: ["The rollback generation was permanently removed after the active generation passed readiness.", "Версията за връщане е изтрита окончателно, след като активната версия премина проверката за готовност."],
    TERMINOLOGY_IMPORT_FAILED: ["The import did not complete. The live generation was retained; review the host log before resuming.", "Импортът не завърши. Действащата версия е запазена; прегледайте журнала на сървъра, преди да го възобновите."],
    TERMINOLOGY_RESUME_FAILED: ["The resumed import did not complete. The live generation was retained.", "Възобновеният импорт не завърши. Действащата версия е запазена."],
    TERMINOLOGY_ROLLBACK_FAILED: ["Rollback did not complete safely. Keep clinical access closed and review the host.", "Връщането не завърши безопасно. Оставете клиничния достъп затворен и проверете сървъра."],
    TERMINOLOGY_FINALIZE_FAILED: ["Finalization did not complete safely. Review the host before another operation.", "Финализирането не завърши безопасно. Проверете сървъра преди следваща операция."],
    TERMINOLOGY_MAINTENANCE_BUSY: ["A backup or release operation is using the shared maintenance lock. Try again after it finishes.", "Резервно копиране или обновяване използва общото заключване за поддръжка. Опитайте отново, когато приключи."],
    TERMINOLOGY_REQUEST_MALFORMED: ["The host refused an invalid terminology request.", "Сървърът отказа невалидна заявка за терминология."],
    TERMINOLOGY_REQUEST_UNSAFE: ["The host refused an unsafe terminology request file.", "Сървърът отказа небезопасен файл със заявка за терминология."],
    TERMINOLOGY_REQUEST_EXPIRED: ["The terminology request expired before it could be processed.", "Заявката за терминология изтече, преди да бъде обработена."],
    TERMINOLOGY_REQUEST_REPLAYED: ["The host refused a terminology request that was already completed.", "Сървърът отказа заявка за терминология, която вече е приключила."],
    TERMINOLOGY_INFLIGHT_CONFLICT: ["Another terminology operation needs host review.", "Друга операция с терминология изисква проверка на сървъра."],
    TERMINOLOGY_AMBIGUOUS_OPERATION: ["The host restarted during a terminology mutation. It will not guess or retry; Hospital IT must review it from the console.", "Сървърът се рестартира по време на промяна на терминологията. Операцията няма да бъде повторена наслуки; ИТ отделът трябва да я провери от конзолата."],
    TERMINOLOGY_STATE_INVALID: ["The host terminology state is invalid and requires console review.", "Състоянието на терминологията на сървъра е невалидно и изисква проверка от конзолата."],
  }
  const message = messages[code]
  return message ? localize(locale, message[0], message[1]) : localize(
    locale,
    "The host reported an unrecognized terminology result. Hospital IT must review it from the console.",
    "Сървърът съобщи непознат резултат за терминологията. ИТ отделът трябва да го провери от конзолата.",
  )
}

function terminologyActionForm(
  action: "import" | "resume",
  locale: StatusLocale,
  packages: readonly string[] = [],
): string {
  const resume = action === "resume"
  const prefix = resume ? "term-resume" : "term-import"
  // Offered, not imposed: a folder placed since the host last looked can still
  // be typed, and the host validates whichever name arrives.
  const offered = packages.length
    ? `<datalist id="${prefix}-packages">${packages.map(name => `<option value="${escapeHtml(name)}"></option>`).join("")}</datalist><p class="component-detail">${localize(locale, "Found on the server:", "Намерени на сървъра:")} ${packages.map(name => `<code>${escapeHtml(name)}</code>`).join(", ")}</p>`
    : `<p class="component-detail">${localize(locale, "No package folder with a manifest.json was found under reference-data yet.", "В reference-data още няма папка на пакет с manifest.json.")}</p>`
  return `<form method="post" action="/status/terminology/actions"><input type="hidden" name="action" value="${action}"><label for="${prefix}-package">${localize(locale, "Package directory label", "Име на папката на пакета")}</label><input id="${prefix}-package" name="packageDirectory" maxlength="80" pattern="[A-Za-z0-9][A-Za-z0-9._-]{0,79}" autocomplete="off"${packages.length ? ` list="${prefix}-packages"` : ""} required><p class="component-detail">${localize(locale, "Enter one direct folder name already placed by Hospital IT under reference-data. Paths, URLs and shell commands are not accepted.", "Въведете името на една папка, която ИТ отделът вече е поставил направо в reference-data. Пътища, URL адреси и команди не се приемат.")}</p>${offered}<label class="check"><input type="checkbox" name="confirmation" value="STOP-CLINICAL-SERVICES" required><span>${localize(locale, "I understand this temporarily stops the clinical apps while an isolated generation is built and checked.", "Разбирам, че това временно спира клиничните приложения, докато се изгради и провери отделна версия на терминологията.")}</span></label><label for="${prefix}-password">${localize(locale, "Confirm with administrator password", "Потвърдете с администраторската парола")}</label><input id="${prefix}-password" name="password" type="password" autocomplete="current-password" maxlength="256" required><button type="submit">${resume ? localize(locale, "Resume this exact import", "Възобновяване на същия импорт") : localize(locale, "Verify, stage and activate", "Проверка, подготовка и активиране")}</button></form>`
}

export function renderTerminology(view: TerminologyView, locale: StatusLocale = "bg", audience: StatusNavAudience = "password"): string {
  const state = view.state
  const notice = view.notice ? `<div class="banner good" role="status"><strong>${escapeHtml(view.notice)}</strong></div>` : ""
  const error = view.error ? `<div class="error" role="alert">${escapeHtml(view.error)}</div>` : ""
  const active = state?.packageId ? `<div class="facts">${[
    releaseFact(localize(locale, "Approved package", "Одобрен пакет"), state.packageId),
    releaseFact(localize(locale, "Version", "Версия"), state.packageVersion!),
    releaseFact(localize(locale, "Activated (UTC)", "Активирано (UTC)"), state.activatedAt!),
    releaseFact(localize(locale, "Manifest SHA-256", "SHA-256 на манифеста"), state.manifestSha256!),
    releaseFact(localize(locale, "Rollback generation", "Предишна версия"), state.rollbackAvailable ? localize(locale, "retained", "запазена") : localize(locale, "none", "няма")),
  ].join("")}</div>` : `<div class="empty">${localize(locale, "No terminology package is imported. The codes bundled with this release are in use: ICD-10 with Bulgarian names, procedures, the drug list, English diagnosis synonyms and their research numbers. A package is optional.", "Няма зареден пакет. Използват се номенклатурите, вградени в LOSPOR: МКБ-10, процедури, лекарства, изследвания. Пакетът не е задължителен.")}</div>`
  const pendingLabel = state?.pendingPhase ? ({
    verified: localize(locale, "manifest verified", "манифестът е проверен"),
    staged: localize(locale, "isolated database staged", "изолираната база е подготвена"),
    importing: localize(locale, "data import in progress", "импортът на данни е в ход"),
    validated: localize(locale, "staged generation validated", "подготвената версия е проверена"),
    activating: localize(locale, "activation interrupted", "активирането е прекъснато"),
  } as const)[state.pendingPhase] : null
  const pending = state?.pendingPhase
    ? `<div class="component"><div class="component-name">${localize(locale, "Unfinished staged generation", "Незавършено зареждане")}</div><div class="component-detail">${localize(locale, "Recorded phase", "Етап")}: ${escapeHtml(pendingLabel!)}. ${localize(locale, "Resume only with the same package directory.", "Възобновете само със същата папка на пакета.")}</div></div>`
    : ""
  let agent: string
  if (view.agentMode === "healthy" && state) {
    agent = `<div class="component"><div class="component-name">${localize(locale, "Terminology host workflow", "Работа с терминологията на сървъра")}</div><div class="component-detail">${escapeHtml(terminologyResult(state.resultCode, locale))}</div></div>`
  } else if (view.agentMode === "console-only") {
    agent = `<div class="component"><div class="component-name">${localize(locale, "Console-only management", "Управление само от конзолата")}</div><div class="component-detail">${localize(locale, "Browser terminology requests are intentionally disabled. The supported terminology scripts remain available to Hospital IT on the server.", "Управлява се от ИТ отдела от конзолата на сървъра.")}</div></div>`
  } else {
    agent = `<div class="component"><div class="component-name">${localize(locale, "Terminology host workflow", "Работа с терминологията на сървъра")}</div><div class="component-detail">${localize(locale, "No fresh, valid host projection is available. Browser operations are disabled rather than assuming the host is ready.", "Няма актуални данни от сървъра, затова действията са изключени.")}</div></div>`
  }

  let actions: string
  if (!view.mayManage) {
    const detail = view.recoverySession
      ? localize(locale, "A console-recovery session can inspect this page but cannot change terminology. Sign in with the administrator password and MFA.", "Сесията за възстановяване може само да преглежда. За промени влезте с администраторската парола.")
      : state?.phase === "needs-operator"
        ? localize(locale, "The host has stopped after an ambiguous or invalid state. It will not retry from the browser; Hospital IT must review the console first.", "Операцията спря с грешка. ИТ отделът трябва да провери конзолата.")
        : state && ["accepted", "working"].includes(state.phase)
          ? localize(locale, "A terminology operation is already running. This page is read-only until it finishes.", "Тече операция. Изчакайте да приключи.")
          : localize(locale, "Browser terminology operations require a healthy host agent.", "Нужна е работеща услуга за поддръжка на сървъра.")
    actions = `<div class="empty">${detail}</div>`
  } else {
    const resume = state?.pendingPhase ? `<div class="component"><h3 id="term-resume">${localize(locale, "Resume an unfinished import", "Възобновяване на незавършен импорт")}</h3>${terminologyActionForm("resume", locale, view.packages)}</div>` : ""
    const rollback = state?.rollbackAvailable ? `<div class="component"><h3 id="term-restore">${localize(locale, "Restore the retained generation", "Възстановяване на запазената версия")}</h3><p>${localize(locale, "Rollback switches the live database generation and temporarily stops the clinical apps. The currently rejected generation is retained for technical review.", "Връщането временно спира клиничните приложения. Текущата версия се запазва за проверка.")}</p><form method="post" action="/status/terminology/actions"><input type="hidden" name="action" value="rollback"><label class="check"><input type="checkbox" name="confirmation" value="ROLLBACK-TERMINOLOGY" required><span>${localize(locale, "I intend to restore the retained terminology generation.", "Искам да възстановя запазената версия на терминологията.")}</span></label><label for="term-rollback-password">${localize(locale, "Confirm with administrator password", "Потвърдете с администраторската парола")}</label><input id="term-rollback-password" name="password" type="password" autocomplete="current-password" maxlength="256" required><button type="submit" class="danger">${localize(locale, "Rollback terminology", "Връщане на терминологията")}</button></form></div>` : ""
    const finalize = state?.rollbackAvailable ? `<div class="component"><h3 id="term-remove">${localize(locale, "Permanently remove the rollback generation", "Окончателно изтриване на версията за връщане")}</h3><p><strong>${localize(locale, "This cannot be undone.", "Това не може да бъде отменено.")}</strong> ${localize(locale, "Finalize only after the active generation has been clinically accepted. The host checks readiness again before deleting the retained database generation.", "Направете го само след като новата версия е одобрена клинично.")}</p><form method="post" action="/status/terminology/actions"><input type="hidden" name="action" value="finalize"><label class="check"><input type="checkbox" name="confirmation" value="DELETE-ROLLBACK-GENERATION" required><span>${localize(locale, "I intend to permanently remove the only retained rollback generation.", "Искам окончателно да изтрия единствената запазена версия за връщане.")}</span></label><label for="term-finalize-password">${localize(locale, "Confirm with administrator password", "Потвърдете с администраторската парола")}</label><input id="term-finalize-password" name="password" type="password" autocomplete="current-password" maxlength="256" required><button type="submit" class="danger">${localize(locale, "Permanently finalize", "Окончателно приключване")}</button></form></div>` : ""
    const importAction = state?.pendingPhase ? "" : `<div class="component"><h3 id="term-import">${localize(locale, "Import an approved package", "Импорт на одобрен пакет")}</h3><p>${localize(locale, "Hospital IT must obtain and place licensed source files. Status never uploads, downloads or displays them. The host verifies the exact manifest and every SHA-256 before activation.", "ИТ отделът поставя лицензираните файлове на сървъра. Преди активиране сървърът проверява целостта им.")}</p>${terminologyActionForm("import", locale, view.packages)}</div>`
    actions = `${importAction}${resume}${rollback}${finalize}`
  }
  return page(
    localize(locale, "Hospital terminology management", "Управление на терминологията"),
    `<div class="shell">${statusHeader("/status/terminology", locale, audience, localize(locale, "Governed terminology generations", "Версии на терминологията"))}<main>${notice}${error}<section class="section" aria-labelledby="term-active"><h2 id="term-active">${localize(locale, "Active approved generation", "Действаща версия")}</h2><div class="card">${active}${pending}${agent}</div></section><section class="section" aria-labelledby="term-actions"><h2 id="term-actions">${localize(locale, "Actions", "Действия")}</h2><div class="card">${actions}</div></section></main></div>`,
    locale,
  )
}

export type GoLivePageView = GoLiveView & {
  mayManage: boolean
  recoverySession: boolean
  notice?: string
  error?: string
}

const GO_LIVE_BANNER: Record<GoLiveState, { tone: string; en: string; bg: string }> = {
  GO_LIVE_READY: {
    tone: "good",
    en: "Ready for clinical use",
    bg: "Готово за клинична употреба",
  },
  GO_LIVE_BLOCKED: {
    tone: "warn",
    en: "Installed, not yet approved for clinical use",
    bg: "Инсталирано, но все още не е одобрено за клинична употреба",
  },
  MAINTENANCE: {
    tone: "warn",
    en: "Maintenance in progress",
    bg: "В ход е поддръжка",
  },
  RECOVERY_REQUIRED: {
    tone: "bad",
    en: "Recovery required: Hospital IT must review the server console",
    bg: "Нужно е възстановяване: ИТ отделът трябва да провери конзолата на сървъра",
  },
}

function goLiveMark(satisfied: boolean, locale: StatusLocale, optional = false): string {
  return satisfied
    ? `<span class="state operational">${localize(locale, "Done", "Изпълнено")}</span>`
    : optional
      ? `<span class="state unknown">${localize(locale, "Optional", "По избор")}</span>`
      : `<span class="state degraded">${localize(locale, "Not done", "Неизпълнено")}</span>`
}

// What a step is for and how to do it: who owns it, why it matters, and a link
// to the Status page that does it or the console command for what Status
// deliberately cannot do.
function goLiveStepGuide(step: GoLiveStep, locale: StatusLocale): string {
  const owner = GO_LIVE_OWNERS[step.guide.owner]
  const action = step.guide.action
  const actionHtml = !action ? ""
    : action.kind === "link"
      ? `<div class="step-action"><a href="${escapeHtml(action.href)}">${escapeHtml(localize(locale, action.en, action.bg))}</a></div>`
      : `<div class="step-action"><code class="step-command">${escapeHtml(action.command)}</code><div class="component-detail">${escapeHtml(localize(locale, action.en, action.bg))}</div></div>`
  return `<div class="component-detail"><span class="pill info">${escapeHtml(localize(locale, owner.en, owner.bg))}</span> ${escapeHtml(localize(locale, step.guide.whyEn, step.guide.whyBg))}</div>${step.satisfied ? "" : actionHtml}`
}

function goLiveCheckRow(check: GoLiveCheck, step: GoLiveStep | undefined, locale: StatusLocale): string {
  return `<div class="component"><div class="component-head"><div><div class="component-name">${escapeHtml(locale === "bg" ? check.bg : check.en)}</div>${step ? goLiveStepGuide(step, locale) : ""}</div>${goLiveMark(check.satisfied, locale, check.optional)}</div></div>`
}

function goLiveSignoffRow(item: GoLiveSignoffView, view: GoLivePageView, locale: StatusLocale, step?: GoLiveStep): string {
  const label = escapeHtml(locale === "bg" ? item.bg : item.en)
  const detail = item.signoff
    ? `${item.expired ? localize(locale, "Expired: ", "Изтекло: ") : ""}${localize(locale, "signed", "подписано")} ${escapeHtml(new Date(item.signoff.signedAt).toISOString().slice(0, 16).replace("T", " "))} UTC — ${escapeHtml(item.signoff.note)}`
    : localize(locale, "Not signed off", "Не е потвърдено")
  const validity = item.validForMs
    ? ` ${localize(locale, "Valid for 92 days.", "Валидно 92 дни.")}`
    : ""
  const form = view.mayManage
    ? `<details class="admin-action"><summary>${item.signoff ? localize(locale, "Sign again or withdraw", "Потвърдете отново или оттеглете") : localize(locale, "Sign off", "Потвърдете")}</summary><form method="post" action="/status/go-live/signoff"><input type="hidden" name="item" value="${item.id}"><label for="note-${item.id}">${localize(locale, "What was checked, by whom", "Какво е проверено и от кого")}</label><input id="note-${item.id}" name="note" maxlength="300" minlength="3" required><label for="password-${item.id}">${localize(locale, "Confirm with administrator password", "Потвърдете с администраторската парола")}</label><input id="password-${item.id}" name="password" type="password" autocomplete="current-password" maxlength="256" required><button type="submit" name="action" value="sign">${localize(locale, "Record sign-off", "Запишете потвърждението")}</button>${item.signoff ? `<button type="submit" name="action" value="withdraw" class="danger" formnovalidate>${localize(locale, "Withdraw", "Оттеглете")}</button>` : ""}</form></details>`
    : ""
  const kindLabel = `<div class="component-detail">${localize(locale, "Confirmed by a person", "Потвърждава се ръчно")}</div>`
  return `<div class="component"><div class="component-head"><div><div class="component-name">${label}</div>${kindLabel}${step ? goLiveStepGuide(step, locale) : ""}<div class="component-detail">${detail}.${validity}</div></div>${goLiveMark(item.satisfied, locale)}</div>${form}</div>`
}

export function renderGoLive(view: GoLivePageView, locale: StatusLocale = "bg", audience: StatusNavAudience = "password"): string {
  const banner = GO_LIVE_BANNER[view.state]
  const notice = view.notice ? `<div class="notice" role="status">${escapeHtml(view.notice)}</div>` : ""
  const error = view.error ? `<div class="error" role="alert">${escapeHtml(view.error)}</div>` : ""
  const readOnly = view.recoverySession
    ? `<div class="empty">${localize(locale, "A console-recovery session can view this checklist but cannot record sign-offs.", "Сесията за възстановяване може само да преглежда.")}</div>`
    : ""
  const progress = `<p class="component-detail">${escapeHtml(localize(locale,
    `${view.progress.done} of ${view.progress.total} steps done. Leave at any time: this page picks up from what the appliance reports now.`,
    `Изпълнени са ${view.progress.done} от ${view.progress.total} стъпки. Може да прекъснете по всяко време; страницата продължава от текущото състояние.`))}</p>`
  // Only while go-live is simply not finished. During maintenance or recovery
  // the banner already says what comes first, and a "next step" would compete.
  const next = view.state === "GO_LIVE_BLOCKED" && view.nextStep
    ? `<section class="section" aria-labelledby="golive-next"><h2 id="golive-next">${localize(locale, "Next step", "Следваща стъпка")}</h2><div class="card"><div class="component"><div class="component-name">${escapeHtml(localize(locale, view.nextStep.en, view.nextStep.bg))}</div>${goLiveStepGuide(view.nextStep, locale)}${view.nextStep.kind === "signoff" ? `<div class="component-detail">${localize(locale, "Record it below once it is done.", "Потвърдете тук, когато е готово.")}</div>` : ""}</div></div></section>`
    : ""
  const stepById = new Map(view.steps.map(step => [step.id, step]))
  const checkById = new Map(view.checks.map(check => [check.id, check]))
  const signoffById = new Map(view.signoffs.map(item => [item.id, item]))
  const placed = new Set(view.steps.map(step => step.id))
  const stages = GO_LIVE_STAGES.map(stage => {
    const rows = view.steps.filter(step => step.guide.stage === stage.id).map(step => {
      const signoff = signoffById.get(step.id as GoLiveSignoffView["id"])
      if (step.kind === "signoff" && signoff) return goLiveSignoffRow(signoff, view, locale, step)
      const check = checkById.get(step.id)
      return check ? goLiveCheckRow(check, step, locale) : ""
    }).join("")
    const counted = view.steps.filter(step => step.guide.stage === stage.id && !step.optional)
    const done = counted.filter(step => step.satisfied).length
    const total = counted.length
    return `<section class="section" aria-labelledby="golive-stage-${stage.id}"><h2 id="golive-stage-${stage.id}">${escapeHtml(localize(locale, stage.en, stage.bg))} <span class="component-detail">${total ? `${done}/${total}` : localize(locale, "optional", "по избор")}</span></h2><div class="card">${rows}${stage.id === "people" ? readOnly : ""}</div></section>`
  }).join("")
  // A check or sign-off the journey does not place still has to be shown: the
  // verdict counts it. Nothing is hidden because a guide entry is missing.
  const unplaced = [
    ...view.checks.filter(check => !placed.has(check.id)).map(check => goLiveCheckRow(check, stepById.get(check.id), locale)),
    ...view.signoffs.filter(item => !placed.has(item.id)).map(item => goLiveSignoffRow(item, view, locale)),
  ].join("")
  const other = unplaced
    ? `<section class="section" aria-labelledby="golive-other"><h2 id="golive-other">${localize(locale, "Also required", "Изисква се и")}</h2><div class="card">${unplaced}</div></section>`
    : ""
  return page(
    localize(locale, "Clinical go-live readiness", "Готовност за пускане в клинична работа"),
    `<div class="shell">${statusHeader("/status/go-live", locale, audience, localize(locale, "Installed is not the same as ready", "Инсталирано не значи готово"))}<main><div class="banner ${banner.tone}" role="status"><strong>${escapeHtml(locale === "bg" ? banner.bg : banner.en)}</strong></div>${progress}${notice}${error}${next}${stages}${other}</main><footer class="foot">${localize(locale, "The verdict is recomputed from current observations on every view. Sign-offs record only a short note and a pseudonymous operator reference.", "Проверките се правят наново при всяко отваряне. Потвържденията пазят кратка бележка и кой ги е направил.")}</footer></div>`,
    locale,
  )
}

export function renderApplyConfirm(
  version: string,
  targetLockSha256: string,
  confirmation: string,
  windowDescription: string,
  locale: StatusLocale = "bg",
  rollbackPolicy?: "service-compatible" | "backup-required",
): string {
  // Deliberately without the meta refresh: a page that reloads every fifteen
  // seconds while somebody is reading a warning loses their place mid-sentence,
  // and this is the one page that must be read.
  return page(
    localize(locale, "Apply this update?", "Да се приложи ли обновяването?"),
    `<div class="shell"><header class="top"><div><div class="brand">LOSPOR Hospital</div><div class="subbrand">${localize(locale, "Confirm update", "Потвърждаване на обновяването")}</div></div></header><main><section class="section" aria-labelledby="confirm-title"><h2 id="confirm-title">${localize(locale, "Apply", "Прилагане на")} ${escapeHtml(version)}?</h2><div class="card"><div class="component"><p><strong>${localize(locale, "This restarts the clinical services.", "Това рестартира клиничните услуги.")}</strong> ${localize(locale, "Clinicians will not be able to open or save a case while it happens, and this page will stop responding for a few minutes. It comes back on its own.", "Докато трае (няколко минути), лекарите не могат да отварят и запазват случаи, а тази страница не отговаря. След това се връща сама.")}</p><p>${localize(locale, "The update may also change the database in ways that cannot be undone. A backup is taken first, automatically, before anything is altered.", "Обновяването може да промени базата данни необратимо. Преди това автоматично се прави резервно копие.")}</p>${rollbackPolicy === "backup-required" ? `<div class="banner warn" role="alert"><strong>${localize(locale, "This release has no proved old-app/new-schema service rollback. If activation fails after migration starts, recovery uses the verified pre-update backup and requires a technician.", "За тази версия няма връщане без възстановяване на базата. Ако прилагането се провали по средата, възстановяването става от резервното копие отпреди обновяването и изисква техник.")}</strong></div>` : ""}<p>${escapeHtml(windowDescription)}</p></div><div class="component"><form method="post" action="/status/actions/apply/confirm"><input type="hidden" name="targetLockSha256" value="${escapeHtml(targetLockSha256)}"><input type="hidden" name="confirmation" value="${escapeHtml(confirmation)}"><input type="hidden" name="window" value="scheduled"><button type="submit">${localize(locale, "Yes, apply it", "Да, приложете го")}</button></form><form method="post" action="/status/actions/apply/confirm"><input type="hidden" name="targetLockSha256" value="${escapeHtml(targetLockSha256)}"><input type="hidden" name="confirmation" value="${escapeHtml(confirmation)}"><input type="hidden" name="window" value="override"><p class="component-detail">${localize(locale, "Or, if this cannot wait:", "Ако не може да чака:")}</p><button type="submit" class="danger">${localize(locale, "Apply immediately, outside the maintenance window", "Прилагане веднага, извън прозореца за поддръжка")}</button></form><p><a href="/status/release">${localize(locale, "No, go back", "Не, назад")}</a></p></div></div></section></main></div>`,
    locale,
  )
}

// ── maintenance: backup now, restore drill, site settings ────────────────────

export type MaintenanceView = {
  agentMode: "healthy" | "console-only" | "failed" | "unconfigured"
  state: MaintenanceAgentSignal | null
  settings: SiteConfigSignal | null
  offhost: OffhostSignal | null
  hostOs: HostOsSignal | null
  supportBundle: SupportBundle | null
  /** The clock in detail, from the host probe (Hospital 1.15). */
  hostClock?: HostClockSignal | null
  /** The server's clock when the page was made, for the browser to compare its own with. */
  serverNowMs?: number
  /** The escrow copy on offer, whether this administrator made it, and whether Status is still open to every private network. */
  secretsEscrow?: { offer: SecretsEscrowOffer | null; mine: boolean; statusOpenToAllPrivate: boolean }
  mayManage: boolean
  recoverySession: boolean
  notice?: string
  error?: string
}

const MAINTENANCE_RESULTS: Record<string, { en: string; bg: string }> = {
  MAINTENANCE_AGENT_READY: { en: "Ready.", bg: "Готово." },
  MAINTENANCE_RUNNING: { en: "Working on the last request.", bg: "Изпълнява се последната заявка." },
  MAINTENANCE_BACKUP_COMPLETED: { en: "The last backup completed and was verified.", bg: "Последното резервно копие завърши и беше проверено." },
  MAINTENANCE_BACKUP_FAILED: { en: "The last backup failed. Check Backup on the overview.", bg: "Последното резервно копие не успя. Проверете „Резервно копие“ в прегледа." },
  MAINTENANCE_DRILL_PASSED: { en: "The last restore drill passed.", bg: "Последното пробно възстановяване е успешно." },
  MAINTENANCE_DRILL_FAILED: { en: "The last restore drill failed: that backup could not be restored. Take a new backup and ask Hospital IT to review the console.", bg: "Последното пробно възстановяване не успя: резервното копие не можа да бъде възстановено. Направете ново резервно копие и помолете ИТ отдела да провери конзолата." },
  MAINTENANCE_DRILL_NO_BACKUP: { en: "There was no backup to drill. Take a backup first.", bg: "Нямаше резервно копие за проверка. Първо направете резервно копие." },
  MAINTENANCE_CONFIG_APPLIED: { en: "The settings change was applied and the health check passed.", bg: "Промяната на настройките е приложена и проверката на системата е успешна." },
  MAINTENANCE_CONFIG_ROLLED_BACK: { en: "The settings change made the appliance unhealthy, so the previous settings were restored.", bg: "Промяната на настройките наруши работата на системата, затова предишните настройки бяха върнати." },
  MAINTENANCE_CONFIG_REFUSED: { en: "The host refused the settings change. Nothing was changed.", bg: "Сървърът отказа промяната на настройките. Нищо не е променено." },
  MAINTENANCE_CONFIG_INVALID: { en: "The host found the proposed settings invalid. Nothing was changed.", bg: "Сървърът намери предложените настройки за невалидни. Нищо не е променено." },
  MAINTENANCE_CONFIG_CONSOLE_ONLY: { en: "The change touched a setting that can only be changed at the console. Nothing was changed.", bg: "Промяната засягаше настройка, която се променя само от конзолата. Нищо не е променено." },
  MAINTENANCE_CONFIG_PROPOSAL_MISMATCH: { en: "The proposal on the host was not the one confirmed. Nothing was changed.", bg: "Предложението на сървъра не е това, което беше потвърдено. Нищо не е променено." },
  MAINTENANCE_CONFIG_PROPOSAL_UNSAFE: { en: "The proposal file on the host was unsafe. Nothing was changed.", bg: "Файлът с предложението на сървъра беше небезопасен. Нищо не е променено." },
  MAINTENANCE_CONFIG_RECOVERY_REQUIRED: { en: "RECOVERY REQUIRED: the previous settings could not be brought back healthy. Hospital IT must use the console.", bg: "НУЖНО Е ВЪЗСТАНОВЯВАНЕ: предишните настройки не можаха да бъдат върнати в работещо състояние. ИТ отделът трябва да използва конзолата." },
  MAINTENANCE_CONFIG_INTERRUPTED: { en: "A settings change was interrupted part way. Hospital IT must check the console before anything else is changed.", bg: "Промяна на настройките беше прекъсната по средата. ИТ отделът трябва да провери конзолата, преди да се променя каквото и да е друго." },
  MAINTENANCE_INTERRUPTED: { en: "The last operation was interrupted. It changed nothing clinical and can be requested again.", bg: "Последната операция беше прекъсната. Тя не е променила нищо клинично и може да бъде заявена отново." },
  MAINTENANCE_BUSY: { en: "Another maintenance operation was running. Nothing was changed; try again when it finishes.", bg: "Изпълняваше се друга операция по поддръжка. Нищо не е променено; опитайте отново, когато приключи." },
  MAINTENANCE_REQUEST_EXPIRED: { en: "The request waited too long and was not run. Request it again.", bg: "Заявката чака твърде дълго и не беше изпълнена. Заявете я отново." },
  MAINTENANCE_REQUEST_REPLAYED: { en: "A request that had already run was refused.", bg: "Заявка, която вече е била изпълнена, беше отказана." },
  MAINTENANCE_OFFHOST_CONFIGURED: { en: "The off-host destination was saved. Test the connection next.", bg: "Мястото за копия извън сървъра е запазено. Сега проверете връзката." },
  MAINTENANCE_OFFHOST_CONFIG_REFUSED: { en: "The host refused the off-host destination. For a share, check that it is mounted; for SFTP, that the server answers.", bg: "Сървърът отказа мястото за копия извън сървъра. При споделена папка проверете дали е монтирана, а при SFTP — дали сървърът отговаря." },
  MAINTENANCE_OFFHOST_TEST_PASSED: { en: "The connection test passed: a test file was stored, read back unchanged and deleted.", bg: "Проверката на връзката е успешна: пробен файл беше записан, прочетен без промени и изтрит." },
  MAINTENANCE_OFFHOST_TEST_FAILED: { en: "The connection test failed. For SFTP, check that the public key below is installed for the user.", bg: "Проверката на връзката не успя. При SFTP проверете дали публичният ключ по-долу е добавен за потребителя." },
  MAINTENANCE_OFFHOST_DRILL_PASSED: { en: "The off-host drill passed: the newest copy was fetched, authenticated, decrypted and restored into a temporary database.", bg: "Проверката на копието извън сървъра е успешна: най-новото копие беше изтеглено, удостоверено, дешифрирано и възстановено във временна база данни." },
  MAINTENANCE_OFFHOST_DISABLED: { en: "Off-host copies are turned off. Copies already made stay at the destination, and the keys to read them are kept.", bg: "Копията извън сървъра са изключени. Вече направените копия остават на мястото, а ключовете за четенето им се пазят." },
  MAINTENANCE_OFFHOST_DISABLE_FAILED: { en: "Off-host copies could not be turned off. Hospital IT should run sudo losporctl backup offhost disable at the console.", bg: "Копията извън сървъра не можаха да бъдат изключени. ИТ отделът трябва да изпълни sudo losporctl backup offhost disable в конзолата." },
  MAINTENANCE_OFFHOST_CUSTOM_HOOK: { en: "Refused: this appliance already has its own off-host copy script. Use one or the other; Hospital IT must remove that script first.", bg: "Отказано: системата вече има собствен скрипт за копиране извън сървъра. Използвайте само единия начин; ИТ отделът трябва първо да премахне скрипта." },
  MAINTENANCE_OFFHOST_DRILL_FAILED: { en: "The off-host drill failed. Hospital IT should review .data/offhost on the console.", bg: "Проверката на копието извън сървъра не успя. ИТ отделът трябва да прегледа .data/offhost в конзолата." },
  MAINTENANCE_ADVANCED_APPLIED: { en: "The advanced settings were applied and the health check passed.", bg: "Разширените настройки са приложени и проверката на системата е успешна." },
  MAINTENANCE_ADVANCED_INVALID: { en: "The host found an advanced value outside its limits. Nothing was changed.", bg: "Сървърът откри разширена стойност извън допустимите граници. Нищо не е променено." },
  MAINTENANCE_OS_UPDATED: { en: "Ubuntu security updates were installed.", bg: "Обновяванията за сигурност на Ubuntu са инсталирани." },
  MAINTENANCE_OS_CHECKED: { en: "Ubuntu's package lists are current. The count of waiting updates refreshes within a minute.", bg: "Проверката приключи. Броят на чакащите обновявания се опреснява до минута." },
  MAINTENANCE_OS_CHECK_FAILED: { en: "Ubuntu's package sources could not be reached. Hospital IT can see why in .data/host-os/last-check.log.", bg: "Източниците на обновявания на Ubuntu не са достъпни. ИТ отделът може да види причината в .data/host-os/last-check.log." },
  MAINTENANCE_OS_UPGRADED: { en: "The server is up to date (Ubuntu, security fixes and Docker) and the health check passed.", bg: "Сървърът е обновен (Ubuntu, поправките за сигурност и Docker) и проверката на системата е успешна." },
  MAINTENANCE_OS_UPGRADE_FAILED: { en: "Updating the server or the health check afterwards failed. Do not apply a LOSPOR update; Hospital IT runs: sudo losporctl check", bg: "Обновяването на сървъра или проверката след него не успя. Не прилагайте обновяване на LOSPOR; ИТ отделът да изпълни: sudo losporctl check" },
  MAINTENANCE_OS_UPDATE_FAILED: { en: "Installing Ubuntu security updates failed. Hospital IT can see why in .data/host-os/last-security-update.log.", bg: "Инсталирането на обновяванията за сигурност на Ubuntu не успя. ИТ отделът може да види причината в .data/host-os/last-security-update.log." },
  MAINTENANCE_OS_REBOOT_STARTED: { en: "A backup was taken and the server restart was started. Clinical services return on their own in a few minutes.", bg: "Направено е резервно копие и сървърът се рестартира. Клиничните услуги ще се върнат сами след няколко минути." },
  MAINTENANCE_OS_REBOOT_SCHEDULED_STARTED: { en: "Ubuntu needed a restart: a backup was taken and the server restarted itself in the update window.", bg: "Ubuntu изискваше рестартиране: направено е резервно копие и сървърът се рестартира сам в прозореца за обновявания." },
  MAINTENANCE_ROTATION_COMMITTED: { en: "The credentials were rotated and every new one verified. Everyone signs in again. Escrow the installation secrets again now.", bg: "Данните за достъп са сменени и всяка нова стойност е проверена. Всички трябва да влязат отново. Сега запишете отново ключовете и паролите на инсталацията на сигурно място." },
  MAINTENANCE_ROTATION_ROLLED_BACK: { en: "The rotation did not verify, so the previous credentials were restored. Nothing changed for users.", bg: "Смяната не премина проверката, затова предишните данни за достъп са върнати. За потребителите нищо не се промени." },
  MAINTENANCE_ROTATION_REFUSED: { en: "The rotation could not be prepared. Nothing was changed. Hospital IT can see why with: sudo losporctl secrets state", bg: "Смяната не можа да бъде подготвена. Нищо не е променено. ИТ отделът може да види причината с: sudo losporctl secrets state" },
  MAINTENANCE_ROTATION_ALREADY_PENDING: { en: "A rotation is already pending from the console. Hospital IT must commit or roll it back there: sudo losporctl secrets state", bg: "Вече има започната смяна от конзолата. ИТ отделът трябва да я довърши или отмени там: sudo losporctl secrets state" },
  MAINTENANCE_ROTATION_RECOVERY_REQUIRED: { en: "RECOVERY REQUIRED: the rotation stopped with credentials still pending. Hospital IT must run sudo losporctl secrets state at the console.", bg: "НУЖНО Е ВЪЗСТАНОВЯВАНЕ: смяната спря, преди новите данни за достъп да бъдат приложени. ИТ отделът трябва да изпълни sudo losporctl secrets state в конзолата." },
  MAINTENANCE_ROTATION_INTERRUPTED: { en: "A credential rotation was interrupted part way. Hospital IT must run sudo losporctl secrets state at the console before anything else.", bg: "Смяна на данните за достъп беше прекъсната по средата. ИТ отделът трябва да изпълни sudo losporctl secrets state в конзолата, преди каквото и да е друго." },
  MAINTENANCE_SUPPORT_BUNDLE_CREATED: { en: "A support bundle was written. Download it below.", bg: "Пакетът за поддръжка е създаден. Изтеглете го по-долу." },
  MAINTENANCE_SUPPORT_BUNDLE_FAILED: { en: "The support bundle could not be written. Hospital IT can run sudo losporctl support-bundle create at the console.", bg: "Пакетът за поддръжка не можа да бъде създаден. ИТ отделът може да изпълни sudo losporctl support-bundle create в конзолата." },
  MAINTENANCE_ESCROW_READY: { en: "The escrow copy is ready. Download it below within 30 minutes.", bg: "Копието на ключовете и паролите е готово. Изтеглете го по-долу в рамките на 30 минути." },
  MAINTENANCE_ESCROW_RECORDED: { en: "The escrow copy was downloaded, and Go-live now counts the secrets as escrowed.", bg: "Копието на ключовете и паролите е изтеглено и „Пускане в работа“ вече отчита ключовете и паролите като съхранени." },
  MAINTENANCE_ESCROW_FAILED: { en: "The escrow copy could not be written, or did not open to the secrets in use. Nothing was recorded. Hospital IT can run sudo losporctl secrets escrow /media/usb at the console.", bg: "Копието на ключовете и паролите не можа да бъде записано или не отваря текущите ключове и пароли. Нищо не е отбелязано. ИТ отделът може да изпълни sudo losporctl secrets escrow /media/usb в конзолата." },
  MAINTENANCE_ESCROW_DAILY_LIMIT: { en: "Three escrow copies were already made in the last 24 hours, so no new one was written.", bg: "През последните 24 часа вече са направени три копия на ключовете и паролите, затова не е създадено ново." },
  MAINTENANCE_ESCROW_NOT_OFFERED: { en: "The downloaded escrow copy was no longer the one on offer, so nothing was recorded. Create a new copy.", bg: "Изтегленото копие на ключовете и паролите вече не е актуалното, затова нищо не е отбелязано. Създайте ново копие." },
  MAINTENANCE_OS_REBOOT_BACKUP_FAILED: { en: "The backup taken before the restart failed, so the server was not restarted.", bg: "Резервното копие преди рестартирането не успя, затова сървърът не беше рестартиран." },
}

function maintenanceResult(code: string, locale: StatusLocale): string {
  const known = MAINTENANCE_RESULTS[code]
  return known ? localize(locale, known.en, known.bg) : localize(locale, `The host reported ${code}.`, `Сървърът отчете ${code}.`)
}

type ActionFacts = {
  prerequisites: [string, string]
  outage: [string, string]
  backup: [string, string]
  boundary: [string, string]
  verification: [string, string]
}

function actionFacts(facts: ActionFacts, locale: StatusLocale): string {
  const row = (en: string, bg: string, value: [string, string]) =>
    `<div class="fact"><b>${localize(locale, en, bg)}</b>${escapeHtml(localize(locale, value[0], value[1]))}</div>`
  const rows = [
    row("Needs", "Нужно е", facts.prerequisites),
    row("Service interruption", "Прекъсване на работата", facts.outage),
    row("Backup first", "Резервно копие преди това", facts.backup),
    row("Maintenance lock", "Заключване за поддръжка", ["Shared with backups, updates and terminology: one operation at a time.", "Общо за резервните копия, обновяванията и терминологията: само по една операция наведнъж."]),
    row("Cannot be undone", "Не може да се отмени", facts.boundary),
    row("Checked afterwards", "Проверява се след това", facts.verification),
  ].join("")
  // The skins fold these facts away: they matter once, before the first use.
  return isLegacy()
    ? `<div class="facts">${rows}</div>`
    : `<details class="action-facts"><summary>${localize(locale, "What happens", "Какво се случва")}</summary><div class="facts">${rows}</div></details>`
}

function passwordConfirm(id: string, locale: StatusLocale): string {
  return `<label for="${id}">${localize(locale, "Confirm with administrator password", "Потвърдете с администраторската парола")}</label><input id="${id}" name="password" type="password" autocomplete="current-password" maxlength="256" required>`
}

/**
 * The maintenance sections, in the order they are offered.
 *
 * Each is its own address under /status/maintenance. "support" rather than
 * "support-bundle" because /status/maintenance/support-bundle is already the
 * download, and a section of that name would shadow it.
 */
/**
 * The IANA zones offered for the update window, from the runtime's own tz data.
 *
 * Not a hand-kept list: one would drift from the host's /usr/share/zoneinfo,
 * and a zone offered here that the host then rejects is worse than no list at
 * all. Every entry carries at least one "/" and none exceeds the field's 64
 * characters, so the validation this field has always had accepts all of them
 * unchanged -- this adds a way to find a zone, not a new set of valid answers.
 *
 * Sorted so the rendered order is stable between runs and between machines.
 */
export const TIME_ZONES: readonly string[] = Object.freeze(
  [...new Set([
    ...Intl.supportedValuesOf("timeZone"),
    // Intl offers no Etc/* zone, so without this there is no way to pick a
    // fixed UTC+0 at all. Europe/London is not a substitute: it is GMT in
    // winter and BST in summer, so an update window set to it moves by an hour
    // for half the year. Etc/UTC is on the host, carries a "/" like every
    // other entry, and so needs nothing relaxed to be accepted. Bare "UTC" is
    // on the host too but has no "/", and widening the field to admit it is a
    // change to what saves rather than to what is offered.
    "Etc/UTC",
  ])].sort(),
)

/** Which maintenance sections share a page under the 1.5.4 skins. */
const SKIN_MAINTENANCE_PAGES: Record<string, readonly string[]> = {
  backups: ["backups", "offhost"], offhost: ["backups", "offhost"],
  escrow: ["escrow", "rotation"], rotation: ["escrow", "rotation"],
  support: ["settings", "advanced", "support"], settings: ["settings", "advanced", "support"], advanced: ["settings", "advanced", "support"],
  clock: ["clock"],
}

export const MAINTENANCE_SECTIONS = [
  "backups", "offhost", "host-os", "escrow", "support", "rotation", "settings", "advanced", "clock",
] as const

/** The maintenance section an address belongs to: /status/maintenance/escrow and /status/maintenance/settings/preview both name theirs. */
export function maintenanceSectionOf(path: string): (typeof MAINTENANCE_SECTIONS)[number] | undefined {
  const slug = /^\/status\/maintenance\/([a-z-]+)/.exec(path)?.[1]
  return (MAINTENANCE_SECTIONS as readonly string[]).includes(slug ?? "") ? slug as (typeof MAINTENANCE_SECTIONS)[number] : undefined
}

/** Where "No, go back" on a confirmation returns: the page the change was started on. */
function backHref(section: "maintenance-settings" | "maintenance-advanced"): string {
  const slug = maintenanceSectionOf(ui().path)
  return slug === "clock" ? "/status/maintenance/clock" : `/status/maintenance/support#${section}`
}

/** Carries the page a change was started on through its confirmation, so the operator returns there. */
function returnQuery(): string {
  const slug = maintenanceSectionOf(ui().path)
  return slug && slug !== "settings" && slug !== "advanced" ? `?from=${slug}` : ""
}

/** The section each maintenance request's button is on, where the operator returns after asking. */
export const MAINTENANCE_ACTION_SECTION = {
  backup: "backups",
  drill: "backups",
  "offhost-test": "offhost",
  "offhost-drill": "offhost",
  "offhost-disable": "offhost",
  "os-update": "host-os",
  "os-upgrade": "host-os",
  "os-reboot": "host-os",
  "support-bundle": "support",
  "rotate-credentials": "rotation",
} as const satisfies Record<string, (typeof MAINTENANCE_SECTIONS)[number]>

export function renderMaintenance(view: MaintenanceView, locale: StatusLocale = "bg", audience: StatusNavAudience = "password", section?: string): string {
  const notice = view.notice ? `<div class="notice" role="status">${escapeHtml(view.notice)}</div>` : ""
  const error = view.error ? `<div class="error" role="alert">${escapeHtml(view.error)}</div>` : ""
  const state = view.state
  const busy = state !== null && ["accepted", "working"].includes(state.phase)
  const blocked = state?.phase === "needs-operator"
  let current: string
  if (view.agentMode === "console-only") {
    current = localize(locale, "Browser maintenance is intentionally disabled on this appliance. Hospital IT uses losporctl at the console.", "Тази инсталация се поддържа само от конзолата на сървъра.")
  } else if (view.agentMode !== "healthy" || !state) {
    current = localize(locale, "No fresh report from the host maintenance agent. Browser maintenance is disabled rather than assuming the host is ready.", "Услугата за поддръжка на сървъра не отговаря, затова действията от тази страница са изключени.")
  } else {
    current = maintenanceResult(state.resultCode, locale)
  }
  const disabledReason = view.recoverySession
    ? localize(locale, "A console-recovery session can view this page but cannot request maintenance.", "Сесията за възстановяване може само да преглежда. За действия влезте с администраторската парола.")
    : blocked
      ? localize(locale, "The host stopped and needs Hospital IT at the console before anything else is requested.", "Операцията спря с грешка. ИТ отделът трябва да провери конзолата.")
      : busy
        ? localize(locale, "A maintenance operation is running. This page is read-only until it finishes.", "Тече операция. Изчакайте да приключи.")
        : localize(locale, "Browser maintenance needs a healthy host agent.", "Нужна е работеща услуга за поддръжка на сървъра.")
  const actionForm = (action: "backup" | "drill" | "offhost-test" | "offhost-drill" | "offhost-disable" | "os-update" | "os-reboot" | "support-bundle", label: string, danger = false) => view.mayManage
    ? `<form method="post" action="/status/maintenance/actions?from=${MAINTENANCE_ACTION_SECTION[action]}"><input type="hidden" name="action" value="${action}">${passwordConfirm(`${action}-password`, locale)}<button type="submit"${danger ? ' class="danger"' : ""}>${escapeHtml(label)}</button></form>`
    : `<p class="component-detail">${escapeHtml(disabledReason)}</p>`

  const backupCard = `<div class="component"><div class="component-name">${localize(locale, "Back up now", "Резервно копие сега")}</div>${actionFacts({
    prerequisites: ["The database running.", "Работещата база данни."],
    outage: ["None.", "Няма."],
    backup: ["This is the backup.", "Това е резервното копие."],
    boundary: ["Nothing.", "Нищо."],
    verification: ["The backup is checksum-verified before it counts; see Backup on the overview.", "Резервното копие се проверява с контролна сума, преди да се зачете; вижте „Резервно копие“ в прегледа."],
  }, locale)}${actionForm("backup", localize(locale, "Back up now", "Резервно копие сега"))}</div>`

  const drills = state?.drills.length
    ? `<ol class="timeline">${[...state.drills].reverse().map(drill => `<li><time>${escapeHtml(drill.completedAt)}</time><strong>${drill.result === "passed" ? localize(locale, "Passed", "Успешно") : localize(locale, "Failed", "Неуспешно")}</strong> <span class="mono">${escapeHtml(drill.backup)}</span></li>`).join("")}</ol>`
    : `<div class="empty">${localize(locale, "No restore drill has been run from Status yet.", "Още няма пробно възстановяване.")}</div>`
  const drillCard = `<div class="component"><div class="component-name">${localize(locale, "Restore drill", "Пробно възстановяване")}</div><div class="component-detail">${localize(locale, "Proves the newest backup can be restored: it is restored into a separate temporary database, migrated and validated, then the copy is removed. The live database is not touched.", "Проверява, че последното резервно копие може да се възстанови: възстановява го във временна база, проверява го и я изтрива. Работещата база не се засяга.")}</div>${actionFacts({
    prerequisites: ["At least one backup.", "Поне едно резервно копие."],
    outage: ["None. The server is busier for a minute or two.", "Няма. Сървърът е по-натоварен за минута-две."],
    backup: ["No.", "Не."],
    boundary: ["Nothing. The temporary copy is removed.", "Нищо. Временното копие се премахва."],
    verification: ["The result is kept below. Record a passed drill on the Go-live page.", "Резултатът остава по-долу. Отбележете успешната проверка на страницата „Пускане в работа“."],
  }, locale)}${actionForm("drill", localize(locale, "Run a restore drill", "Пробно възстановяване"))}${drills}</div>`

  // One page per concern, reached by its own address.
  //
  // Maintenance used to render all eight of these one after another, so
  // changing a setting meant scrolling past backups, off-host copies, the
  // server OS, escrow, the support bundle and credential rotation to reach it.
  // On a phone that is a long way down. Each is now its own view under
  // /status/maintenance/<name>: real addresses, so they can be linked and
  // bookmarked, they work without JavaScript, and the browser's back button
  // means what it says. The POST endpoints are unchanged.
  const sections: { slug: string; label: string; html: string }[] = [
    {
      slug: "backups",
      label: localize(locale, "Backups", "Резервни копия"),
      html: `<section class="section" aria-labelledby="maintenance-backups"><h2 id="maintenance-backups">${localize(locale, "Backups", "Резервни копия")}</h2><div class="card">${backupCard}${drillCard}</div></section>`,
    },
    { slug: "offhost", label: localize(locale, "Copies kept elsewhere", "Копия извън сървъра"), html: offhostSection(view, disabledReason, actionForm, locale) },
    { slug: "host-os", label: localize(locale, "Server OS", "Операционна система"), html: hostOsSection(view, actionForm, locale) },
    { slug: "escrow", label: localize(locale, "Secrets escrow", "Копие на ключовете и паролите"), html: escrowSection(view, disabledReason, locale) },
    // "support", not "support-bundle": GET /status/maintenance/support-bundle
    // is already the download itself, and a tab of that name would hand the
    // operator a file instead of a page.
    { slug: "support", label: localize(locale, "Support bundle", "Пакет за поддръжка"), html: supportBundleSection(view, actionForm, locale) },
    { slug: "rotation", label: localize(locale, "Credential rotation", "Смяна на вътрешните пароли"), html: rotationSection(view, disabledReason, locale) },
    { slug: "settings", label: localize(locale, "Site settings", "Настройки на инсталацията"), html: settingsSection(view, disabledReason, locale) },
    { slug: "advanced", label: localize(locale, "Advanced settings", "Разширени настройки"), html: advancedSection(view, disabledReason, locale) },
    { slug: "clock", label: localize(locale, "Clock", "Часовник"), html: clockSection(view, disabledReason, locale) },
  ]
  const active = sections.find(entry => entry.slug === section) ?? sections[0]
  // The skins already list these pages in their own menus, and group related
  // sections on one page, so a second row of tabs here only repeated the menu
  // under other names (1.23.0). Legacy has no other way between them.
  const subnav = !isLegacy() ? "" : `<nav class="statusnav subnav" aria-label="${escapeHtml(localize(locale, "Maintenance sections", "Раздели на поддръжката"))}">${
    sections.map(entry => `<a href="/status/maintenance/${entry.slug}"${entry.slug === active.slug ? ' aria-current="page"' : ""}>${escapeHtml(entry.label)}</a>`).join("")
  }</nav>`

  // 1.5.4 skins put related sections on one page (each still has its own
  // route, so every form returns where it was).
  const skinPage = isLegacy() ? [active] : (SKIN_MAINTENANCE_PAGES[active.slug] ?? [active.slug])
    .map(slug => sections.find(entry => entry.slug === slug))
    .filter((entry): entry is (typeof sections)[number] => Boolean(entry))
  // The agent's state stays on every section under the legacy skin: it is one
  // line, and it is the reason a form below it may be disabled. The skins show
  // it on the Server page, and on any page whose forms it is disabling.
  const showAgent = isLegacy() || active.slug === "host-os" || !view.mayManage
  const agent = `<section class="section" aria-labelledby="maintenance-now"><h2 id="maintenance-now">${localize(locale, "Host maintenance agent", "Услуга за поддръжка на сървъра")}</h2><div class="card"><div class="component"><div class="component-detail">${escapeHtml(current)}</div></div></div></section>`

  return page(
    localize(locale, "Appliance maintenance", "Поддръжка на системата"),
    `<div class="shell">${statusHeader("/status/maintenance", locale, audience, localize(locale, "Backups, drills and site settings", "Резервни копия, проверки и настройки"))}<main>${notice}${error}${subnav}${showAgent && (isLegacy() || active.slug !== "host-os") ? agent : ""}${skinPage.map(entry => entry.html).join("")}${!isLegacy() && active.slug === "host-os" ? agent : ""}</main><footer class="foot">${localize(locale, "Status only leaves a request. The host agent checks every request again and does the work; in-place restore and recovery stay at the console.", "Status само подава заявката; услугата за поддръжка я проверява и изпълнява. Възстановяване върху работещата база се прави само от конзолата.")}</footer></div>`,
    locale,
  )
}

const OFFHOST_RESULTS: Record<string, { en: string; bg: string }> = {
  OFFHOST_COPY_ACKNOWLEDGED: { en: "copied and read back", bg: "копирано и проверено" },
  OFFHOST_COPY_FAILED: { en: "failed, will retry", bg: "неуспешно, ще има нов опит" },
  OFFHOST_BUSY: { en: "waited for another maintenance operation", bg: "изчака друга операция по поддръжка" },
  OFFHOST_CAPACITY_REFUSED: { en: "not enough free disk", bg: "няма достатъчно свободно място" },
  OFFHOST_ENCRYPT_FAILED: { en: "could not encrypt", bg: "шифроването не успя" },
  OFFHOST_CONFIG_INVALID: { en: "configuration invalid", bg: "невалидна настройка" },
  OFFHOST_TEST_PASSED: { en: "passed", bg: "успешно" },
  OFFHOST_TEST_FAILED: { en: "failed", bg: "неуспешно" },
  OFFHOST_DRILL_PASSED: { en: "passed", bg: "успешно" },
  OFFHOST_CUSTOM_HOOK_CONFLICT: { en: "stopped: a custom off-host script is also installed", bg: "спряно: инсталиран е и собствен скрипт за копиране извън сървъра" },
}

function offhostResult(result: { at: string; result: string } | undefined, locale: StatusLocale): string {
  if (!result) return localize(locale, "not yet", "още не")
  const known = OFFHOST_RESULTS[result.result]
  const words = known ? localize(locale, known.en, known.bg)
    : result.result.startsWith("OFFHOST_DRILL_") ? localize(locale, "failed", "неуспешно") : result.result
  return `${words} · ${result.at}`
}

function offhostSection(
  view: MaintenanceView,
  disabledReason: string,
  actionForm: (action: "offhost-test" | "offhost-drill" | "offhost-disable", label: string) => string,
  locale: StatusLocale,
): string {
  const offhost = view.offhost
  const destination = offhost?.destination
  const facts = actionFacts({
    prerequisites: ["A share Hospital IT has mounted under /mnt, /media or /srv, or an SFTP account that accepts the key below.", "Споделена папка, монтирана от ИТ отдела в /mnt, /media или /srv, или SFTP акаунт, който приема ключа по-долу."],
    outage: ["None.", "Няма."],
    backup: ["Copies are made from verified backups only.", "Копират се само проверени резервни копия."],
    boundary: ["Nothing here. Keep the encryption key escrowed: without it no copy can be read.", "Нищо тук. Пазете ключа за шифроване на сигурно място: без него никое копие не може да се прочете."],
    verification: ["Every copy is read back and compared before it counts; a drill restores one.", "Всяко копие се прочита обратно и се сравнява, преди да се зачете; проверката възстановява едно от тях."],
  }, locale)
  let current: string
  if (!destination) {
    current = `<div class="empty">${localize(locale, "Off-host copies are not set up. A backup that exists only on this server is lost with it.", "Копирането извън сървъра не е настроено. Копие само на този сървър се губи заедно с него.")}</div>`
  } else {
    const where = destination.type === "mount"
      ? localize(locale, `Share mounted at ${destination.path}`, `Споделена папка в ${destination.path}`)
      : `sftp://${destination.user}@${destination.host}:${destination.port}/${destination.directory}`
    const identities = destination.type === "sftp"
      ? `<div class="component"><div class="component-name">${localize(locale, `Install this public key for ${destination.user} on the SFTP server`, `Инсталирайте този публичен ключ за ${destination.user} на SFTP сървъра`)}</div><div class="component-detail mono">${escapeHtml(offhost?.sshPublicKey ?? "")}</div><div class="component-name">${localize(locale, "Server host keys pinned at setup — confirm them with the server's administrator", "Ключове на SFTP сървъра (потвърдете ги с администратора му)")}</div><div class="component-detail mono">${(offhost?.hostKeyFingerprints ?? []).map(escapeHtml).join("<br>")}</div></div>`
      : ""
    const drills = offhost?.drills.length
      ? `<ol class="timeline">${[...offhost.drills].reverse().map(drill => `<li><time>${escapeHtml(drill.completedAt)}</time><strong>${drill.result === "passed" ? localize(locale, "Passed", "Успешно") : localize(locale, "Failed", "Неуспешно")}</strong> <span class="mono">${escapeHtml(drill.backup)}</span></li>`).join("")}</ol>`
      : ""
    current = `<div class="facts">${[
      releaseFact(localize(locale, "Destination", "Място за копиране"), where),
      releaseFact(localize(locale, "Last copy", "Последно копие"), offhostResult(offhost?.lastRun, locale)),
      releaseFact(localize(locale, "Last connection test", "Последна проверка на връзката"), offhostResult(offhost?.lastTest, locale)),
      releaseFact(localize(locale, "Last drill from off-host", "Последно пробно възстановяване от копие извън сървъра"), offhostResult(offhost?.lastDrill, locale)),
      releaseFact(localize(locale, "Encryption key fingerprint", "Отпечатък на ключа за шифроване"), offhost?.encryptionKeyFingerprint ?? "-"),
    ].join("")}</div>${identities}${actionForm("offhost-test", localize(locale, "Test the connection", "Проверка на връзката"))}${actionForm("offhost-drill", localize(locale, "Drill from the newest off-host copy", "Пробно възстановяване от копие извън сървъра"))}${drills}<details class="admin-action"><summary>${localize(locale, "Turn off off-host copies", "Изключване на копията извън сървъра")}</summary><p class="component-detail">${localize(locale, "New backups stop being copied elsewhere, and Status warns until copies are set up again. Copies already made stay at the destination and the keys to read them are kept.", "Новите резервни копия няма да се копират извън сървъра. Вече направените остават, ключовете за тях също.")}</p>${actionForm("offhost-disable", localize(locale, "Turn off", "Изключване"))}</details>`
  }
  const setup = view.mayManage
    ? `<details class="admin-action"${destination ? "" : " open"}><summary>${destination ? localize(locale, "Change the destination", "Смяна на мястото за копиране") : localize(locale, "Set up off-host copies", "Настройване на копиране извън сървъра")}</summary><form method="post" action="/status/maintenance/offhost"><fieldset><legend>${localize(locale, "Mounted network share (SMB or NFS)", "Монтирана мрежова папка (SMB или NFS)")}</legend><label class="check"><input type="radio" name="type" value="mount" required><span>${localize(locale, "Use a share Hospital IT has already mounted", "Използване на папка, вече монтирана от ИТ отдела")}</span></label><label for="offhost-path">${localize(locale, "Mount path", "Път на монтиране")}</label><input id="offhost-path" name="path" placeholder="/mnt/lospor-backups" maxlength="200" autocomplete="off"></fieldset><fieldset><legend>SFTP</legend><label class="check"><input type="radio" name="type" value="sftp"><span>${localize(locale, "Use an SFTP server (key authentication only)", "Използване на SFTP сървър (само с ключ)")}</span></label><div class="form-grid"><div><label for="offhost-host">${localize(locale, "Server", "Сървър")}</label><input id="offhost-host" name="host" maxlength="253" autocomplete="off"></div><div><label for="offhost-port">${localize(locale, "Port", "Порт")}</label><input id="offhost-port" name="port" value="22" inputmode="numeric" maxlength="5"></div><div><label for="offhost-user">${localize(locale, "User", "Потребител")}</label><input id="offhost-user" name="user" maxlength="32" autocomplete="off"></div><div><label for="offhost-directory">${localize(locale, "Directory", "Директория")}</label><input id="offhost-directory" name="directory" value="lospor-backups" maxlength="200" autocomplete="off"></div></div></fieldset>${passwordConfirm("offhost-password", locale)}<button type="submit">${localize(locale, "Save the destination", "Запазване")}</button></form></details>`
    : `<p class="component-detail">${escapeHtml(disabledReason)}</p>`
  return `<section class="section" aria-labelledby="maintenance-offhost"><h2 id="maintenance-offhost">${localize(locale, "Copies kept elsewhere", "Копия извън сървъра")}</h2><div class="card"><div class="component"><div class="component-detail">${localize(locale, "Each verified backup is encrypted on this server, copied to the destination, read back and compared. Only then does it count as kept elsewhere.", "Всяко резервно копие се шифрова, копира, прочита обратно и сравнява. Едва тогава се смята за запазено извън сървъра.")}</div>${facts}${current}${setup}</div></div></section>`
}

const HOST_OS_WORDS: Record<string, { en: string; bg: string }> = {
  enabled: { en: "on", bg: "включени" },
  disabled: { en: "off", bg: "изключени" },
  "not-installed": { en: "not installed", bg: "не са инсталирани" },
  unknown: { en: "unknown", bg: "неизвестно" },
  success: { en: "succeeded", bg: "успешно" },
  failed: { en: "failed", bg: "неуспешно" },
  never: { en: "not since the server started", bg: "не откакто сървърът е стартиран" },
  passed: { en: "succeeded", bg: "успешно" },
  busy: { en: "waited for another operation", bg: "изчака друга операция" },
  started: { en: "started", bg: "започнато" },
  "security-update": { en: "Security updates", bg: "Обновявания за сигурност" },
  reboot: { en: "Server restart", bg: "Рестартиране на сървъра" },
  upgrade: { en: "Server update (Ubuntu and Docker)", bg: "Обновяване на сървъра (Ubuntu и Docker)" },
}

function hostOsWord(value: string, locale: StatusLocale): string {
  const word = HOST_OS_WORDS[value]
  return word ? localize(locale, word.en, word.bg) : value
}

function hostOsSection(
  view: MaintenanceView,
  actionForm: (action: "os-update" | "os-reboot", label: string, danger?: boolean) => string,
  locale: StatusLocale,
): string {
  const title = `<h2 id="maintenance-host-os">${localize(locale, "Server operating system (Ubuntu)", "Операционна система на сървъра (Ubuntu)")}</h2>`
  const os = view.hostOs
  if (!os) {
    return `<section class="section" aria-labelledby="maintenance-host-os">${title}<div class="card"><div class="empty">${localize(locale, "Host monitoring has not reported Ubuntu's state. Hospital IT can check it with: sudo losporctl host state", "Състоянието на Ubuntu не е отчетено. ИТ отделът може да го провери с: sudo losporctl host state")}</div></div></section>`
  }
  const unknown = localize(locale, "unknown", "неизвестно")
  // A date as it is, a moment as people read it (not 2026-11-16T22:01:29Z).
  const when = (value: string | null) => value ?? unknown
  const at = (value: string | null) => value ? `${utcDate(Date.parse(value), locale)} UTC` : unknown
  const facts = `<div class="facts">${[
    releaseFact(localize(locale, "Ubuntu release", "Версия на Ubuntu"), os.release ?? unknown),
    releaseFact(localize(locale, "Security fixes until", "Поддръжка за сигурност до"), when(os.standardSupportEnds)),
    releaseFact(localize(locale, "Security updates waiting", "Чакащи обновявания за сигурност"), os.securityUpdates === null ? unknown : String(os.securityUpdates)),
    releaseFact(localize(locale, "Other updates waiting", "Други чакащи обновявания"), os.otherUpdates === null ? unknown : String(os.otherUpdates)),
    releaseFact(localize(locale, "Automatic security updates", "Автоматични обновявания за сигурност"), hostOsWord(os.automaticUpdates, locale)),
    releaseFact(localize(locale, "Last automatic run", "Последно автоматично обновяване"), `${hostOsWord(os.lastAutomaticResult, locale)} · ${at(os.lastAutomaticRunAt)}`),
    releaseFact(localize(locale, "Restart needed", "Нужно е рестартиране"), os.rebootRequired ? localize(locale, `yes, since ${at(os.rebootRequiredSince)}`, `да, от ${at(os.rebootRequiredSince)}`) : localize(locale, "no", "не")),
    releaseFact(localize(locale, "Running since", "Последно рестартиране"), at(os.bootedAt)),
    releaseFact(localize(locale, "Restart policy", "Рестартиране"), os.rebootPolicy === "window" ? localize(locale, "automatic, in the update window", "автоматично, в прозореца за обновявания") : localize(locale, "manual", "ръчно")),
    ...(os.lastOperation ? [releaseFact(localize(locale, "Last LOSPOR operation", "Последно действие от Status"), `${hostOsWord(os.lastOperation.action, locale)}: ${hostOsWord(os.lastOperation.result, locale)} · ${at(os.lastOperation.at)}`)] : []),
  ].join("")}</div>`
  const docker = os.dockerUpdates
    ? `<div class="banner warn" role="status"><strong>${localize(locale, "Docker has updates. Installing them restarts every clinical service: install them from Updates, step 1 (or at the console: sudo losporctl host upgrade).", "Има обновявания за Docker. Те рестартират всички клинични услуги: инсталирайте ги от „Обновявания“, стъпка 1 (или от конзолата: sudo losporctl host upgrade).")}</strong> <a href="/status/release#server-step">${localize(locale, "Open Updates", "Към „Обновявания“")}</a></div>`
    : ""
  const update = `<div class="component"><div class="component-name">${localize(locale, "Install security updates now", "Инсталиране на обновяванията за сигурност сега")}</div><div class="component-detail">${localize(locale, "The same security updates Ubuntu installs by itself every night, now. Docker is not updated here.", "Инсталира веднага обновяванията за сигурност, които Ubuntu иначе инсталира през нощта. Docker не се обновява оттук.")}</div>${actionFacts({
    prerequisites: ["A healthy host agent and a reachable Ubuntu mirror.", "Работеща услуга за поддръжка и достъпно огледало на Ubuntu."],
    outage: ["Usually none. A few system services may restart.", "Обикновено няма. Някои системни услуги може да се рестартират."],
    backup: ["No: application data is not touched.", "Не: данните на приложението не се засягат."],
    boundary: ["Installed packages are not removed again.", "Инсталираните пакети не се премахват."],
    verification: ["The result and whether a restart is needed are shown here.", "Резултатът и дали е нужно рестартиране се показват тук."],
  }, locale)}${actionForm("os-update", localize(locale, "Install security updates now", "Инсталиране на обновяванията сега"))}</div>`
  const restart = `<div class="component"><div class="component-name">${localize(locale, "Restart the server", "Рестартиране на сървъра")}</div><div class="component-detail">${os.rebootRequired ? localize(locale, "Ubuntu needs a restart to finish installing updates.", "Ubuntu трябва да се рестартира, за да завърши обновяванията.") : localize(locale, "Ubuntu does not need a restart right now.", "Не е нужно рестартиране.")} ${os.rebootPolicy === "window" ? localize(locale, "With the automatic policy the appliance restarts itself in the update window when needed.", "Сървърът се рестартира сам в прозореца за обновявания, когато е нужно.") : localize(locale, "To have the appliance do it in the update window, choose “Inside the update window” for the restart in Site settings.", "За автоматично рестартиране изберете „Автоматично, в прозореца за обновявания“ в „Настройки на инсталацията“.")}</div>${actionFacts({
    prerequisites: ["A healthy host agent and a successful backup.", "Работеща услуга за поддръжка и успешно резервно копие."],
    outage: ["Yes: clinicians cannot use LOSPOR for a few minutes, and Status goes away until the server is back.", "Да: лекарите не могат да използват LOSPOR няколко минути, а Status е недостъпен, докато сървърът не се върне."],
    backup: ["Yes, a verified backup is taken first; if it fails, the server is not restarted.", "Да, първо се прави проверено резервно копие; ако то не успее, сървърът не се рестартира."],
    boundary: ["Nothing clinical changes.", "Нищо клинично не се променя."],
    verification: ["Every service starts again by itself; the overview shows when they are back.", "Всички услуги стартират отново сами; прегледът показва кога са се върнали."],
  }, locale)}${os.rebootRequired ? actionForm("os-reboot", localize(locale, "Back up and restart now", "Резервно копие и рестартиране сега"), true) : ""}</div>`
  return `<section class="section" aria-labelledby="maintenance-host-os">${title}<div class="card"><div class="component">${facts}${docker}</div>${update}${restart}</div></section>`
}

function rotationSection(view: MaintenanceView, disabledReason: string, locale: StatusLocale): string {
  const form = view.mayManage
    ? `<form method="post" action="/status/maintenance/actions?from=rotation"><input type="hidden" name="action" value="rotate-credentials"><label class="check"><input type="checkbox" name="confirmation" value="ROTATE-CREDENTIALS" required> ${localize(locale, "I understand that everyone using LOSPOR signs in again, and that the installation secrets must be escrowed again afterwards", "Разбирам, че всички потребители ще трябва да влязат отново и че след това трябва да се направи ново копие на ключовете и паролите")}</label>${passwordConfirm("rotate-credentials-password", locale)}<button type="submit" class="danger">${localize(locale, "Rotate the credentials", "Смяна на вътрешните пароли")}</button></form>`
    : `<p class="component-detail">${escapeHtml(disabledReason)}</p>`
  return `<section class="section" aria-labelledby="maintenance-rotation"><h2 id="maintenance-rotation">${localize(locale, "Credential rotation", "Смяна на вътрешните пароли")}</h2><div class="card"><div class="component"><div class="component-detail">${localize(locale, "Replaces the passwords and keys the appliance's own services use to talk to each other: the sign-in session key, the worker tokens, the Status tokens and both database passwords. Patient-identity and encryption keys are never rotated here, because changing them would make stored data unreadable.", "Сменя паролите и ключовете, с които услугите на инсталацията се свързват помежду си. Ключовете за самоличност и шифроване на данните не се сменят оттук, защото старите записи ще станат нечетими.")}</div>${actionFacts({
    prerequisites: ["A healthy host agent and no rotation already pending.", "Работеща услуга за поддръжка и няма започната смяна."],
    outage: ["Services restart for a few minutes, and everyone using the web app, phone app and printouts signs in again. Status sign-in is not affected.", "Услугите се рестартират за няколко минути и всички потребители на уеб приложението, мобилното приложение и разпечатките трябва да влязат отново. Входът в Status не се засяга."],
    backup: ["Not needed: patient data is not touched.", "Не е нужно: данните за пациентите не се засягат."],
    boundary: ["Old credentials stop working. If anything fails, the previous credentials are restored automatically.", "Старите данни за достъп спират да работят. Ако нещо се провали, предишните данни се връщат автоматично."],
    verification: ["Every new credential is checked, and every old one proven refused. Then escrow the installation secrets again.", "Всяка нова стойност се проверява, а за всяка стара се проверява, че вече е отказана. След това запишете отново ключовете и паролите на инсталацията на сигурно място."],
  }, locale)}${form}</div></div></section>`
}

// The secrets escrow copy: made on the server, downloaded to a USB stick on the
// administrator's own computer. The console route stays for sites without a
// working Status or agent.
function escrowSection(view: MaintenanceView, disabledReason: string, locale: StatusLocale): string {
  const escrow = view.secretsEscrow
  if (!escrow) return ""
  const offer = escrow.offer
  const until = offer
    ? new Date(Date.parse(offer.createdAt) + SECRETS_ESCROW_OFFER_MS).toISOString().slice(11, 16)
    : ""
  const current = !offer
    ? ""
    : escrow.mine
      ? `<p><a href="/status/maintenance/escrow/download"><strong>${localize(locale, "Download the escrow copy", "Изтегляне на копието")}</strong></a></p><p class="component-detail">${escapeHtml(localize(locale, `Save it to a USB stick, not to this computer. Offered until ${until} UTC, and removed from the server once downloaded.`, `Запишете го на USB памет, не на този компютър. Достъпно е до ${until} UTC и се изтрива след изтегляне.`))}</p>`
      : `<p class="component-detail">${escapeHtml(localize(locale, `A copy made by another administrator is waiting until ${until} UTC. Only they saw its password, so only they can download it.`, `Копие, направено от друг администратор, чака до ${until} UTC. Може да го изтегли само той.`))}</p>`
  const form = !view.mayManage
    ? `<p class="component-detail">${escapeHtml(disabledReason)}</p>`
    : escrow.statusOpenToAllPrivate
      ? `<p class="component-detail">${localize(locale, "Set the Status network list under Site settings first. The escrow copy is offered only when Status opens from the IT management networks alone. At the console instead: sudo losporctl secrets escrow /media/usb", "Първо ограничете Status до мрежите за ИТ управление („Настройки на инсталацията“). Или от конзолата: sudo losporctl secrets escrow /media/usb")}</p>`
      : `<form method="post" action="/status/maintenance/escrow">${passwordConfirm("escrow-password", locale)}<label for="escrow-code">${localize(locale, "Code from your authenticator app", "Код от приложението за удостоверяване")}</label><input id="escrow-code" name="code" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="one-time-code" required><button type="submit">${localize(locale, "Create the escrow copy", "Създаване на копие")}</button></form>`
  return `<section class="section" aria-labelledby="maintenance-escrow"><h2 id="maintenance-escrow">${localize(locale, "Secrets escrow", "Копие на ключовете и паролите")}</h2><div class="card"><div class="component"><div class="component-detail">${localize(locale, "Backups hold only fingerprints of the secrets. If this server is lost and its secrets exist nowhere else, every stored patient identity is unreadable for good. This writes site.env, .env, advanced.env and secrets/ into one locked file that you download to a USB stick on your own computer. Its password is shown once, when you create it: keep the password in the hospital's password vault and the USB stick somewhere else. Either one alone opens nothing.", "Резервните копия не съдържат ключовете и паролите на инсталацията. Ако сървърът бъде загубен и те не са запазени другаде, данните за самоличност на пациентите стават нечетими завинаги. Тук те се записват в един заключен файл за USB памет. Паролата му се показва само веднъж: пазете я в хранилището за пароли на болницата, а USB паметта на друго място.")}</div>${actionFacts({
    prerequisites: ["Status limited to the IT management networks, your password and a code from your authenticator app.", "Status да е достъпен само от мрежите за ИТ управление, вашата парола и код от приложението за удостоверяване."],
    outage: ["None.", "Няма."],
    backup: ["No.", "Не."],
    boundary: ["Whoever holds the file and its password can read every secret of this installation. At most three copies a day; every one is logged and shown on the overview.", "Който има файла и паролата му, може да прочете всички ключове и пароли на тази инсталация. Най-много три копия на ден; всяко се записва в журнала и се показва в прегледа."],
    verification: ["The server decrypts the copy and requires it to match the secrets in use before offering it. Go-live counts the secrets as escrowed once it is downloaded.", "Сървърът дешифрира копието и проверява, че съвпада с използваните ключове и пароли, преди да го предложи. „Пускане в работа“ отчита ключовете и паролите като съхранени, след като копието бъде изтеглено."],
  }, locale)}${current}${form}</div></div></section>`
}

/** Shown once, straight after the request: the password is not stored anywhere Status can show it again. */
export function renderEscrowPassphrase(passphrase: string, locale: StatusLocale = "bg", audience: StatusNavAudience = "password"): string {
  return page(
    localize(locale, "Escrow copy password", "Парола на копието"),
    `<div class="shell">${statusHeader("/status/maintenance", locale, audience, localize(locale, "Secrets escrow", "Копие на ключовете и паролите"))}<main><section class="section secret-card" aria-labelledby="escrow-passphrase"><h2 id="escrow-passphrase">${localize(locale, "Write down this password now", "Запишете тази парола сега")}</h2><p>${localize(locale, "It opens the escrow copy. It is shown only this once and cannot be shown again. Store it in the hospital's password vault, never on the USB stick with the file.", "Показва се само сега. Пазете я в хранилището за пароли на болницата, никога на USB паметта с файла.")}</p><p class="secret">${escapeHtml(passphrase)}</p><p>${localize(locale, "The server is writing the copy now, which takes about a minute. Then download it from Maintenance within 30 minutes.", "Копието се записва (около минута). След това го изтеглете оттук в рамките на 30 минути.")}</p><p><a href="/status/maintenance/escrow"><strong>${localize(locale, "I have written it down: go to the download", "Записах я, към изтеглянето")}</strong></a></p></section></main></div>`,
    locale,
  )
}

function supportBundleSection(
  view: MaintenanceView,
  actionForm: (action: "support-bundle", label: string) => string,
  locale: StatusLocale,
): string {
  const bundle = view.supportBundle
  const current = bundle
    ? `<div class="facts">${releaseFact(localize(locale, "Last bundle written", "Последен пакет"), `${bundle.createdAt} · ${bundle.release}`)}</div><p><a href="/status/maintenance/support-bundle">${localize(locale, "Download the support bundle", "Изтегляне на пакета")}</a></p>`
    : `<div class="empty">${localize(locale, "No support bundle has been written yet.", "Още няма пакет за поддръжка.")}</div>`
  return `<section class="section" aria-labelledby="maintenance-support"><h2 id="maintenance-support">${localize(locale, "Support bundle", "Пакет за поддръжка")}</h2><div class="card"><div class="component"><div class="component-detail">${localize(locale, "A file for LOSPOR support with versions, states, times and check results only: no patients, cases, accounts, names, addresses or secrets. Read it before you send it.", "Файл за екипа по поддръжка: версии, състояния и резултати от проверки, без пациентски данни, имена, ключове и пароли. Прегледайте го, преди да го изпратите.")}</div>${actionFacts({
    prerequisites: ["A healthy host agent.", "Работеща услуга за поддръжка."],
    outage: ["None. The full health check runs, so the server is busier for a minute.", "Няма. Изпълнява се пълната проверка, затова сървърът е по-натоварен около минута."],
    backup: ["No.", "Не."],
    boundary: ["Nothing. Only the newest bundle is offered here.", "Нищо. Тук се предлага само най-новият пакет."],
    verification: ["The file is offered for download once written.", "Файлът може да се изтегли, след като бъде създаден."],
  }, locale)}${actionForm("support-bundle", localize(locale, "Write a support bundle", "Създаване на пакет"))}${current}</div></div></section>`
}

const ADVANCED_UNIT: Record<AdvancedUnit, { en: string; bg: string }> = {
  hours: { en: "hours", bg: "часа" },
  minutes: { en: "minutes", bg: "минути" },
  days: { en: "days", bg: "дни" },
  gib: { en: "GB", bg: "GB" },
  percent: { en: "%", bg: "%" },
  count: { en: "cases", bg: "случая" },
}

function advancedSection(view: MaintenanceView, disabledReason: string, locale: StatusLocale): string {
  const advanced = view.settings?.advanced
  if (!advanced) return ""
  const rows = ADVANCED_SETTINGS.filter(label => advanced[label.key]).map(label => {
    const setting = advanced[label.key]!
    const unit = localize(locale, ADVANCED_UNIT[label.unit].en, ADVANCED_UNIT[label.unit].bg)
    const limits = localize(
      locale,
      `${advancedDisplayValue(label, setting.minimum)} to ${advancedDisplayValue(label, setting.maximum)} ${unit}; default ${advancedDisplayValue(label, setting.default)}`,
      `от ${advancedDisplayValue(label, setting.minimum)} до ${advancedDisplayValue(label, setting.maximum)} ${unit}; по подразбиране ${advancedDisplayValue(label, setting.default)}`,
    )
    const changed = setting.overridden ? ` <span class="pill warning">${localize(locale, "changed", "променена")}</span>` : ""
    return `<div><label for="advanced-${label.key}">${escapeHtml(localize(locale, label.en, label.bg))} (${escapeHtml(unit)})${changed}</label><input id="advanced-${label.key}" name="${label.key}" value="${escapeHtml(advancedDisplayValue(label, setting.value))}" inputmode="decimal" maxlength="13" autocomplete="off" ${view.mayManage ? "" : "disabled"}><div class="component-detail">${escapeHtml(limits)}</div></div>`
  }).join("")
  const overridden = Object.values(advanced).filter(setting => setting.overridden).length
  const facts = actionFacts({
    prerequisites: ["A healthy host agent.", "Работеща услуга за поддръжка."],
    outage: ["Only the services these values belong to restart, usually for under a minute.", "Рестартират се само услугите, до които се отнасят стойностите, обикновено за по-малко от минута."],
    backup: ["No: only settings change, and the previous values are kept.", "Не: променят се само настройки, а предишните стойности се пазят."],
    boundary: ["Nothing. If the health check fails, the previous values are restored automatically.", "Нищо. Ако проверката на системата не успее, предишните стойности се връщат автоматично."],
    verification: ["The full health check (doctor).", "Пълната проверка на системата (doctor)."],
  }, locale)
  const form = view.mayManage
    ? `<form method="post" action="/status/maintenance/advanced/preview"><div class="form-grid">${rows}</div><button type="submit">${localize(locale, "Review the change", "Преглед на промяната")}</button></form><form method="post" action="/status/maintenance/advanced/preview"><input type="hidden" name="reset" value="all"><button type="submit">${localize(locale, "Return every value to its default", "Връщане на всички стойности по подразбиране")}</button></form>`
    : `<div class="form-grid">${rows}</div><p class="component-detail">${escapeHtml(disabledReason)}</p>`
  return `<section class="section" aria-labelledby="maintenance-advanced"><h2 id="maintenance-advanced">${localize(locale, "Advanced settings", "Разширени настройки")}</h2><div class="card"><details class="component"${overridden > 0 ? " open" : ""}><summary class="component-name">${overridden > 0 ? localize(locale, `${overridden} value(s) differ from the defaults`, `Различни от стойностите по подразбиране: ${overridden}`) : localize(locale, "Every value is the release default", "Всички стойности са по подразбиране")}</summary><p class="component-detail">${localize(locale, "Defaults suit most hospitals. Change these only for a reason you can write down: each value can only be set within limits that keep backups and safety policies intact. Console: sudo losporctl config advanced", "Стойностите по подразбиране са подходящи за повечето болници. Променяйте ги само с причина; границите пазят резервните копия и безопасността. Конзола: sudo losporctl config advanced")}</p>${facts}${form}</details></div></section>`
}

export function renderAdvancedConfirm(
  proposal: AdvancedProposal,
  submitted: Record<string, string>,
  confirmation: string,
  locale: StatusLocale = "bg",
): string {
  const labels = new Map(ADVANCED_SETTINGS.map(label => [label.key, label]))
  const rows = proposal.changes.map(change => {
    const label = labels.get(change.key)
    const shown = (value: string) => label
      ? `${advancedDisplayValue(label, Number(value))} ${localize(locale, ADVANCED_UNIT[label.unit].en, ADVANCED_UNIT[label.unit].bg)}`
      : value
    return `<div class="component"><div class="component-name">${escapeHtml(label ? localize(locale, label.en, label.bg) : change.key)}</div><div class="component-detail mono">${escapeHtml(shown(change.before))} → ${escapeHtml(shown(change.after))}</div></div>`
  }).join("")
  const hidden = Object.entries(submitted)
    .map(([key, value]) => `<input type="hidden" name="${escapeHtml(key)}" value="${escapeHtml(value)}">`).join("")
  return page(
    localize(locale, "Apply these advanced settings?", "Да се приложат ли тези разширени настройки?"),
    `<div class="shell"><header class="top"><div><div class="brand">LOSPOR Hospital</div><div class="subbrand">${localize(locale, "Confirm advanced settings", "Потвърждаване на разширените настройки")}</div></div></header><main><section class="section" aria-labelledby="advanced-confirm"><h2 id="advanced-confirm">${localize(locale, "These values will change", "Тези стойности ще се променят")}</h2><div class="card">${rows}<div class="component"><p>${localize(locale, "Only the services these values belong to restart, usually for under a minute. The health check runs afterwards, and if it fails the previous values are restored automatically.", "Засегнатите услуги се рестартират (обикновено под минута). Ако проверката след това не успее, предишните стойности се връщат автоматично.")}</p><form method="post" action="/status/maintenance/advanced/apply${returnQuery()}">${hidden}<input type="hidden" name="proposalSha256" value="${proposal.sha256}"><input type="hidden" name="confirmation" value="${escapeHtml(confirmation)}">${passwordConfirm("advanced-password", locale)}<button type="submit">${localize(locale, "Apply these values", "Прилагане")}</button></form><p><a href="${backHref("maintenance-advanced")}">${localize(locale, "No, go back", "Не, назад")}</a></p></div></div></section></main></div>`,
    locale,
  )
}

/**
 * The Clock section (Hospital 1.15): the hospital's time zone, and how the server keeps its time.
 *
 * The zone is the one setting the appliance has for time: every new case is started in it, whatever the zone of the
 * phone or the computer it is started from, and the update window is read in it. Its key keeps its old name,
 * HOSPITAL_UPDATE_TIMEZONE, so an installation keeps the value it had; it is changed here, through the same review and
 * confirmation as every site setting, and no longer on the site settings page.
 */
function clockSection(view: MaintenanceView, disabledReason: string, locale: StatusLocale): string {
  const title = `<h2 id="maintenance-clock">${localize(locale, "Clock", "Часовник")}</h2>`
  const zoneSetting = view.settings?.settings[CLOCK_ZONE_KEY]
  const zone = zoneSetting?.value ?? ""
  const zoneText = zone === "" ? localize(locale, "Not set: Europe/Sofia", "Не е зададена: Europe/Sofia") : zone
  const explain = `<p class="component-detail">${localize(locale,
    "Every new case is started in this zone, whatever the zone of the phone or computer it is started from; a case keeps the zone it was started in. Summer and winter time follow the zone's own rules. The update window is read in this zone too. Changing it near New Year changes the year a new ИЗ № belongs to.",
    "Всеки нов случай започва в тази зона, независимо от зоната на телефона или компютъра, от който е започнат; започнатият случай запазва своята зона. Лятното и зимното часово време се сменят сами, по правилата на зоната. В тази зона е и прозорецът за обновявания. Смяна около Нова година променя годината, към която принадлежи нов ИЗ №.")}</p>`
  let zoneControl: string
  if (!view.settings || zoneSetting === undefined) {
    zoneControl = `<div class="empty">${localize(locale, "The host has not reported the time zone.", "Часовата зона не може да се зареди.")}</div>`
  } else if (!view.mayManage || zoneSetting.editable === false) {
    zoneControl = `<div class="facts"><div class="fact"><b>${localize(locale, "Hospital time zone", "Часова зона на болницата")}</b>${escapeHtml(zoneText)}</div></div><p class="component-detail">${escapeHtml(disabledReason)}</p>`
  } else {
    const id = `setting-${CLOCK_ZONE_KEY}`
    zoneControl = `<form method="post" action="/status/maintenance/settings/preview?from=clock"><label for="${id}">${localize(locale, "Hospital time zone", "Часова зона на болницата")}</label>`
      + `<input id="${id}" name="${CLOCK_ZONE_KEY}" list="${id}-zones" value="${escapeHtml(zone)}" maxlength="64" autocomplete="off" placeholder="Europe/Sofia">`
      + `<datalist id="${id}-zones">${TIME_ZONES.map(candidate => `<option value="${escapeHtml(candidate)}"></option>`).join("")}</datalist>`
      + `<button type="submit">${localize(locale, "Review the change", "Преглед на промяната")}</button></form>`
  }

  const clock = view.hostClock ?? null
  const source = !clock ? localize(locale, "Not reported yet", "Още не е отчетено")
    : clock.source === "hyperv-host" ? localize(locale, "The Hyper-V host's clock", "Часовникът на хоста (Hyper-V)")
      : clock.source === "network" ? localize(locale, "A time server on the network", "Сървър за време в мрежата")
        : clock.source === "none" ? localize(locale, "None: the server keeps time on its own", "Няма: сървърът брои сам")
          : localize(locale, "Unknown", "Неизвестно")
  const synced = !clock || clock.synchronized === "unknown" ? `<span class="state unknown">${localize(locale, "Unknown", "Неизвестно")}</span>`
    : clock.synchronized === "yes" ? `<span class="state operational">${localize(locale, "Synchronized", "Сверен")}</span>`
      : `<span class="state outage">${localize(locale, "Not synchronized", "Не е сверен")}</span>`
  const offset = clock?.offsetMs == null ? "—" : `${clock.offsetMs} ms`
  const lastSync = clock?.lastSyncAt ? `${new Date(clock.lastSyncAt).toLocaleString(locale === "bg" ? "bg-BG" : "en-GB", { timeZone: zone || "Europe/Sofia" })}` : "—"
  const advice = clock && (clock.synchronized === "no" || clock.source === "none")
    ? `<p class="component-detail">${localize(locale,
      "Under Hyper-V the server takes its time from the host: check on the host that it keeps its own time (w32tm /query /status). Elsewhere it needs a time server on UDP port 123. At the console: sudo chronyc sources.",
      "Под Hyper-V сървърът взема часа от хоста: проверете на хоста, че часът му е верен (w32tm /query /status). Иначе е нужен сървър за време на UDP порт 123. От конзолата: sudo chronyc sources.")}</p>`
    : ""
  // Filled in by /status/clock.js (Status sends script-src 'self'): this browser's clock against the server's, which
  // catches a host whose own time or zone is wrong while it still reports itself as synchronized.
  const browser = `<p class="component-detail" id="clock-browser" data-server-ms="${view.serverNowMs ?? ""}"
    data-same="${escapeHtml(localize(locale, "This computer's clock agrees with the server's.", "Часовникът на този компютър съвпада със сървъра."))}"
    data-ahead="${escapeHtml(localize(locale, "This computer's clock is {s} s ahead of the server's.", "Часовникът на този компютър избързва с {s} s спрямо сървъра."))}"
    data-behind="${escapeHtml(localize(locale, "This computer's clock is {s} s behind the server's.", "Часовникът на този компютър изостава с {s} s спрямо сървъра."))}"
    data-warn="${escapeHtml(localize(locale, "More than two minutes: check the time of the host and of this computer.", "Повече от две минути: проверете часа на хоста и на този компютър."))}"></p>`
  const clockCard = `<div class="component"><div class="component-name">${localize(locale, "How the server keeps its time", "Как сървърът взема часа")}</div>`
    + `<div class="facts"><div class="fact"><b>${localize(locale, "Source", "Източник")}</b>${escapeHtml(source)}</div>`
    + `<div class="fact"><b>${localize(locale, "State", "Състояние")}</b>${synced}</div>`
    + `<div class="fact"><b>${localize(locale, "From the source", "Разлика от източника")}</b>${escapeHtml(offset)}</div>`
    + `<div class="fact"><b>${localize(locale, "Last agreed", "Последно сверен")}</b>${escapeHtml(lastSync)}</div></div>`
    + advice + browser + `<script src="/status/clock.js" defer></script></div>`

  return `<section class="section" aria-labelledby="maintenance-clock">${title}<div class="card"><div class="component"><div class="component-name">${localize(locale, "Hospital time zone", "Часова зона на болницата")}</div>${explain}${zoneControl}</div>${clockCard}</div></section>`
}

/** The script of the Clock section: this browser's clock against the server's, served from /status/clock.js. */
export const CLOCK_SCRIPT = `(() => {
  const line = document.getElementById("clock-browser")
  if (!line) return
  const server = Number(line.dataset.serverMs)
  if (!Number.isFinite(server) || server <= 0) return
  // The page was made on the server just after this browser asked for it: the browser's clock then is timeOrigin.
  const difference = Math.round((performance.timeOrigin - server) / 1000)
  const size = Math.abs(difference)
  const text = size < 5 ? line.dataset.same : (difference > 0 ? line.dataset.ahead : line.dataset.behind).replace("{s}", String(size))
  line.textContent = size > 120 ? text + " " + line.dataset.warn : text
  if (size > 120) line.classList.add("error")
})()
`

function settingsSection(view: MaintenanceView, disabledReason: string, locale: StatusLocale): string {
  const title = `<h2 id="maintenance-settings">${localize(locale, "Site settings", "Настройки на инсталацията")}</h2>`
  if (!view.settings) {
    return `<section class="section" aria-labelledby="maintenance-settings">${title}<div class="card"><div class="empty">${localize(locale, "The host has not reported the site settings.", "Настройките не могат да се заредят.")}</div></div></section>`
  }
  const settings = view.settings.settings
  const unrepresentable = Object.values(settings).some(setting => setting.value === null)
  const consoleOnly = Object.entries(settings).filter(([, setting]) => !setting.editable)
    .map(([key, setting]) => `<div class="fact"><b class="mono">${escapeHtml(key)}</b>${escapeHtml(setting.value ?? "")}</div>`).join("")
  const facts = actionFacts({
    prerequisites: ["A healthy host agent.", "Работеща услуга за поддръжка."],
    outage: ["Only the services whose settings changed restart, usually for under a minute.", "Рестартират се само услугите с променени настройки, обикновено за по-малко от минута."],
    backup: ["No: only settings change, and the previous settings are kept.", "Не: променят се само настройките, а предишните се пазят."],
    boundary: ["Nothing. If the health check fails, the previous settings are restored automatically.", "Нищо. Ако проверката на системата не успее, предишните настройки се връщат автоматично."],
    verification: ["The full health check (doctor).", "Пълната проверка на системата (doctor)."],
  }, locale)
  const networks = networkListsState(view.settings)
  const networkNotes = [
    networks?.statusOpenToAllPrivate ? localize(locale, "Status can be opened from every internal hospital network, as installed. Enter the IT management networks below; the computer you are using must be in the list.", "По подразбиране Status се отваря от всяка вътрешна мрежа на болницата. Ограничете го до мрежите за ИТ управление; компютърът, от който работите, трябва да е в списъка.") : "",
    networks?.researchClosed ? localize(locale, `The Research website is closed (${RESEARCH_CLOSED}), as installed. Enter the Research or VPN networks below to open it.`, `Сайтът за изследвания е затворен по подразбиране. Въведете мрежите за изследвания или VPN, за да го отворите.`) : "",
  ].filter(Boolean).map(note => `<p class="component-detail"><b>${escapeHtml(note)}</b></p>`).join("")
  let form: string
  if (unrepresentable) {
    form = `<p class="component-detail">${localize(locale, "A setting on the host cannot be shown here exactly, so settings are changed at the console: sudo losporctl config plan.", "Една от настройките не може да се покаже тук, затова промените се правят от конзолата: sudo losporctl config plan.")}</p>`
  } else if (!view.mayManage) {
    // Read-only, not invisible. Replacing the whole form with the reason meant
    // that the moment a session could not change the settings it could not see
    // them either: an operator who had just saved an update window came back to
    // a page that showed neither the window nor the time zone they had set, and
    // nothing said the values were still there. That happens in an ordinary
    // recovery session, and -- until the agent projection was fixed to refresh
    // while idle -- ten minutes after every agent restart.
    //
    // These are the same values the form shows when it is editable, so showing
    // them here reveals nothing new; what it removes is a page that answers
    // "what is configured?" with silence.
    const shown = EDITABLE_SETTINGS
      .filter(setting => setting.key !== CLOCK_ZONE_KEY && settings[setting.key]?.editable !== false)
      .map(setting => {
        const value = settings[setting.key]?.value ?? ""
        const text = value === "" ? localize(locale, "Not set", "Не е зададено") : value
        return `<div class="fact"><b>${escapeHtml(localize(locale, setting.en, setting.bg))}</b>${escapeHtml(text)}</div>`
      }).join("")
    form = `<div class="facts">${shown}</div><p class="component-detail">${escapeHtml(disabledReason)}</p>`
  } else {
    // Each field is drawn from the kind it already declares.
    //
    // Every one of these was a bare text box, so a closed set of two lowercase
    // words was typed blind -- and typed on a phone, which capitalises the first
    // letter, so "Bg", "Connected" and "Manual" were the natural inputs and all
    // three were refused. The accepted values were documented in a label,
    // "Restart after Ubuntu updates (manual or window)", which is the tell that
    // the control could not express them. kind has always known; only the
    // renderer did not ask.
    const fields = EDITABLE_SETTINGS.filter(setting => setting.key !== CLOCK_ZONE_KEY && settings[setting.key]?.editable !== false).map(setting => {
      const value = settings[setting.key]?.value ?? ""
      const id = `setting-${setting.key}`
      const label = `<label for="${id}">${escapeHtml(localize(locale, setting.en, setting.bg))}</label>`
      const option = (candidate: string, text: string) =>
        `<option value="${escapeHtml(candidate)}"${candidate === value ? " selected" : ""}>${escapeHtml(text)}</option>`
      // A value the host holds but this list does not offer must not be replaced
      // by whichever option happens to be first. An unselectable placeholder
      // keeps the choice with the operator; submitting it fails validation and
      // says so, which is honest, where a silent default would not be.
      const placeholder = (choices: readonly string[]) => choices.includes(value) ? ""
        : `<option value="" disabled selected>${escapeHtml(localize(locale, "Choose one", "Изберете"))}</option>`
      const select = (body: string) => `<select id="${id}" name="${setting.key}">${body}</select>`
      let control: string
      switch (setting.kind) {
        case "locale":
          control = select(placeholder(["bg", "en"]) + option("bg", "Български") + option("en", "English"))
          break
        case "supply":
          control = select(placeholder(["connected", "offline"])
            + option("connected", localize(locale, "Over the internet", "През интернет"))
            + option("offline", localize(locale, "Offline (from a USB medium)", "Без интернет (от USB носител)")))
          break
        case "reboot-policy":
          // Blank is a real answer here, so it is an option rather than a gap.
          control = select(option("", localize(locale, "Not set", "Не е зададено"))
            + option("manual", localize(locale, "By hand", "Ръчно"))
            + option("window", localize(locale, "Automatically, in the update window", "Автоматично, в прозореца за обновявания")))
          break
        case "time":
          control = `<input id="${id}" name="${setting.key}" type="time" value="${escapeHtml(value)}" autocomplete="off">`
          break
        case "timezone":
          // A list rather than a select: 418 zones is too many to scroll, and a
          // datalist gives the browser's own type-to-search over all of them
          // while staying an <input>. That matters for what is already here --
          // blank stays a valid answer, and a zone the host holds that this
          // list does not offer is still typeable rather than silently replaced.
          // Every offered zone already satisfies the validation this field has
          // always had, so nothing about what is accepted changes.
          control = `<input id="${id}" name="${setting.key}" list="${id}-zones" value="${escapeHtml(value)}" maxlength="64" autocomplete="off" placeholder="Europe/Sofia">`
            + `<datalist id="${id}-zones">${TIME_ZONES.map(zone => `<option value="${escapeHtml(zone)}"></option>`).join("")}</datalist>`
          break
        default:
          control = `<input id="${id}" name="${setting.key}" value="${escapeHtml(value)}" maxlength="300" autocomplete="off">`
      }
      return `<div>${label}${control}</div>`
    }).join("")
    form = `<form method="post" action="/status/maintenance/settings/preview"><div class="form-grid">${fields}</div><button type="submit">${localize(locale, "Review the change", "Преглед на промяната")}</button></form>`
  }
  return `<section class="section" aria-labelledby="maintenance-settings">${title}<div class="card"><div class="component">${networkNotes}${facts}${form}</div><div class="component"><div class="component-name">${localize(locale, "Changed only at the console", "Променят се само от конзолата")}</div><div class="component-detail">${localize(locale, "Names, certificate and ports change the address this page is reached at.", "Имената, сертификатът и портовете променят адреса, на който се отваря тази страница.")}</div><div class="facts">${consoleOnly}</div></div></div></section>`
}

export function renderSettingsConfirm(
  proposal: SettingsProposal,
  submitted: Record<string, string>,
  confirmation: string,
  locale: StatusLocale = "bg",
): string {
  const labels = new Map(EDITABLE_SETTINGS.map(setting => [setting.key, localize(locale, setting.en, setting.bg)]))
  const blank = localize(locale, "(blank)", "(празно)")
  const rows = proposal.changes.map(change =>
    `<div class="component"><div class="component-name">${escapeHtml(labels.get(change.key) ?? change.key)}</div><div class="component-detail mono">${escapeHtml(change.before || blank)} → ${escapeHtml(change.after || blank)}</div></div>`).join("")
  const hidden = EDITABLE_SETTINGS.filter(setting => submitted[setting.key] !== undefined)
    .map(setting => `<input type="hidden" name="${setting.key}" value="${escapeHtml(submitted[setting.key]!)}">`).join("")
  const networks = proposal.changes.some(change => change.key.endsWith("_CIDRS"))
    ? `<div class="banner warn" role="alert"><strong>${localize(locale, "Network lists decide who can open the site. The computer you are using now stays allowed, but check every other computer that needs access.", "Мрежите определят кой може да отваря сайта. Този компютър остава разрешен; проверете дали всички други, които трябва да имат достъп, са в списъка.")}</strong></div>`
    : ""
  return page(
    localize(locale, "Apply these settings?", "Да се приложат ли тези настройки?"),
    `<div class="shell"><header class="top"><div><div class="brand">LOSPOR Hospital</div><div class="subbrand">${localize(locale, "Confirm settings change", "Потвърждаване на промяната")}</div></div></header><main><section class="section" aria-labelledby="settings-confirm"><h2 id="settings-confirm">${localize(locale, "These settings will change", "Тези настройки ще се променят")}</h2><div class="card">${rows}<div class="component">${networks}<p>${localize(locale, "Services whose settings change restart, usually for under a minute. The health check runs afterwards, and if it fails the previous settings are restored automatically.", "Засегнатите услуги се рестартират (обикновено под минута). Ако проверката след това не успее, предишните настройки се връщат автоматично.")}</p><form method="post" action="/status/maintenance/settings/apply${returnQuery()}">${hidden}<input type="hidden" name="proposalSha256" value="${proposal.sha256}"><input type="hidden" name="confirmation" value="${escapeHtml(confirmation)}">${passwordConfirm("settings-password", locale)}<button type="submit">${localize(locale, "Apply these settings", "Прилагане")}</button></form><p><a href="${backHref("maintenance-settings")}">${localize(locale, "No, go back", "Не, назад")}</a></p></div></div></section></main></div>`,
    locale,
  )
}

// ── 1.5.4 pages for the new skins ────────────────────────────────────────────

export type ServiceWindow = { range: AvailabilityRange; statuses: Record<string, ComponentStatus[]> }

function windowRows(data: DashboardData, window: ServiceWindow, locale: StatusLocale): { name: string; statuses: ComponentStatus[] }[] {
  return data.components
    .filter(component => component.component !== "status-history")
    .map(component => ({
      name: componentLabel(component, locale),
      statuses: window.range === "90d"
        ? (data.histories[component.component] ?? []).map(day => day.status)
        : window.statuses[component.component] ?? [],
    }))
}

/** The map overview: verdict, map, people using it now, one to-do list, going live. */
export function renderOverview(
  data: DashboardData,
  attention: readonly AttentionItem[],
  goLive: GoLiveView,
  locale: StatusLocale,
  audience: StatusNavAudience,
  now = Date.now(),
): string {
  const state = banner(data.components, locale)
  const checked = data.lastCheckedAt ? utcDate(data.lastCheckedAt, locale) : localize(locale, "not yet", "още няма проверка")
  const today = attention.filter(item => item.level === "now" || item.level === "today").length
  const todo = `<section class="card pad"><div class="sec-head"><h2 id="dash-todo">${localize(locale, "To do", "Задачи")}</h2></div>${todoList(attention, locale)}</section>`
  const map = `<section class="card pad">${overviewMap(data, attention, locale, now)}</section>`
  const side = `${usageCard(data, locale)}${goLiveCard(goLive, locale)}`
  const body = ui().skin === "inbox"
    ? `${todo}<div class="overview">${map}<div class="stack">${side}</div></div>`
    : `<div class="overview">${map}<div class="stack">${todo}${side}</div></div>`
  return page(
    localize(locale, "Hospital appliance status", "Състояние на инсталацията"),
    `<div class="shell">${statusHeader("/status/", locale, audience, "")}<main>${verdictCard(state.className, state.text, today, checked, locale)}${body}</main><footer class="foot">${localize(locale, "Operational information only, no clinical record. Counts are totals; no person, patient or case is shown.", "Само работна информация, без клинични записи. Показват се само общи бройки: никой човек, пациент или случай.")}</footer></div>`,
    locale,
    true,
  )
}

/** How each part has worked, over 24 hours, 7 days or 90 days, and what happened. */
export function renderServices(data: DashboardData, window: ServiceWindow, locale: StatusLocale, audience: StatusNavAudience): string {
  const fallback = localize(locale, "Operational state recorded by the appliance monitor.", "Работно състояние според наблюдението на сървъра.")
  const checks = data.components.length
    ? `<ul class="rows">${data.components.map(component => `<li class="component"><div class="component-head"><div><div class="component-name">${escapeHtml(componentLabel(component, locale))}</div><div class="component-detail">${escapeHtml(codeMessage(component.code, locale, fallback))}</div></div><div class="state ${component.status}">${statusLabel(component.status, locale)}</div></div></li>`).join("")}</ul>`
    : `<div class="empty">${localize(locale, "Checks are being established.", "Проверките още не са завършили.")}</div>`
  return page(
    localize(locale, "Services and events", "Състояние"),
    `<div class="shell">${statusHeader("/status/", locale, audience, "")}<main>
      <section class="section"><div class="sec-head"><h2 id="svc-availability">${localize(locale, "Availability", "Достъпност")}</h2>${rangeSwitch(window.range, "/status/services", locale)}</div><div class="card pad">${availabilityStrips(windowRows(data, window, locale), window.range, locale)}</div></section>
      <section class="section"><h2 id="svc-checks">${localize(locale, "Checks", "Проверки")}</h2><div class="card">${checks}</div></section>
      <section class="section"><h2 id="svc-incidents">${localize(locale, "Incident history", "Инциденти")}</h2><div class="card">${data.incidents.length ? `<ol class="timeline">${data.incidents.map(item => incidentItem(item, locale)).join("")}</ol>` : `<div class="empty">${localize(locale, "No incidents have been recorded.", "Няма записани инциденти.")}</div>`}</div></section>
      <section class="section"><h2 id="svc-events">${localize(locale, "Recent operational events", "Последни събития")}</h2><div class="card">${data.events.length ? `<ol class="timeline">${data.events.map(item => eventItem(item, locale)).join("")}</ol>` : `<div class="empty">${localize(locale, "No operational events require attention.", "Няма събития, които изискват внимание.")}</div>`}</div></section>
      <section class="section"><h2 id="svc-details">${localize(locale, "Appliance details", "Данни за системата")}</h2><div class="card">${applianceFacts(data, locale)}</div></section>
    </main><footer class="foot">${localize(locale, "This monitor cannot report loss of power, Docker, the physical server or the hospital network.", "Ако токът, сървърът или болничната мрежа спрат, тази страница не се отваря и не може да го отчете.")}</footer></div>`,
    locale,
    true,
  )
}

/** The inbox skin's index of every setting. */
export function renderConfigure(locale: StatusLocale, audience: StatusNavAudience): string {
  return page(
    localize(locale, "Configure", "Настройки"),
    `<div class="shell">${statusHeader("/status/", locale, audience, "")}<main>${configureBody(audience, locale)}</main></div>`,
    locale,
  )
}

/** Search across pages, sections and settings. */
export function renderSearch(locale: StatusLocale, audience: StatusNavAudience, query: string, hits: readonly SearchHit[]): string {
  return page(
    localize(locale, "Search", "Търсене"),
    `<div class="shell">${statusHeader("/status/", locale, audience, localize(locale, "Search", "Търсене"))}<main>${searchBody(query, hits, locale)}</main></div>`,
    locale,
  )
}

/** Skin, theme and language, kept in this browser. */
export function renderPreferences(locale: StatusLocale, audience: StatusNavAudience, saved = false): string {
  return page(
    localize(locale, "Display settings", "Настройки на изгледа"),
    `<div class="shell">${statusHeader("/status/", locale, audience, localize(locale, "Display settings", "Настройки на изгледа"))}<main>${preferencesBody(locale, saved)}</main></div>`,
    locale,
  )
}
