import { AsyncLocalStorage } from "node:async_hooks"
import type { ComponentStatus, DashboardData } from "./types.js"
import { localize, type StatusLocale } from "./locale.js"
import { escapeHtml } from "./util.js"
import type { AttentionItem, AttentionLevel } from "./attention.js"
import type { GoLiveView } from "./go-live.js"
import { failedResearchExports } from "./snapshot.js"
import { CENTRAL_WAIT_WARN_MS, EHR_QUIET_BAD_MS, EHR_QUIET_WARN_MS } from "./thresholds.js"

/**
 * Skins, theme and navigation for Status (Hospital 1.5.4).
 *
 * A skin is only a frame: navigation, layout and colour around the pages,
 * forms and routes Status already had. No route, form field or check behaves
 * differently under any skin, and "legacy" reproduces the pre-1.5.4 look. Each
 * operator picks a skin, a theme and a language under Display settings; the
 * choice lives in this browser's cookies, like the language always has.
 */

export const STATUS_SKINS = ["maphub", "sidebar", "inbox", "index", "console", "legacy"] as const
export type StatusSkin = typeof STATUS_SKINS[number]
export const DEFAULT_SKIN: StatusSkin = "sidebar"
export const STATUS_THEMES = ["system", "light", "dark"] as const
export type StatusTheme = typeof STATUS_THEMES[number]
export type StatusAudience = "password" | "recovery"

export type UiContext = { skin: StatusSkin; theme: StatusTheme; path: string }

const store = new AsyncLocalStorage<UiContext>()

/** Runs a request with its display choices available to every renderer. */
export function withUi<T>(context: UiContext, run: () => T): T {
  return store.run(context, run)
}

/** The display choices of the request being rendered (defaults outside a request). */
export function ui(): UiContext {
  return store.getStore() ?? { skin: DEFAULT_SKIN, theme: "system", path: "/status/" }
}

export const isLegacy = (): boolean => ui().skin === "legacy"

export function parseSkin(value: unknown): StatusSkin | null {
  return typeof value === "string" && (STATUS_SKINS as readonly string[]).includes(value) ? value as StatusSkin : null
}

export function parseTheme(value: unknown): StatusTheme | null {
  return typeof value === "string" && (STATUS_THEMES as readonly string[]).includes(value) ? value as StatusTheme : null
}

// ── navigation ───────────────────────────────────────────────────────────────

/**
 * A part of a page that a link can open directly: `id` is the anchor on the
 * page. Search finds it by its names and `kw`, the words people use for it.
 */
export type NavSection = {
  id: string
  en: string
  bg: string
  kw?: string
  /** Shown only in some states (a credential to remove, an import to resume), so a page may lack it. */
  sometimes?: true
}

/** A sub-page shown as a tab of its page, with sections of its own. */
export type NavTab = { id: string; path: string; en: string; bg: string; kw?: string; sections?: readonly NavSection[] }

/**
 * One page of Status. This list is the site's map: the menus, search and the
 * release check (site-map.test.ts) all read it, so a page, tab or section that
 * is not here fails the check instead of quietly going missing from them.
 */
export type NavItem = {
  id: string
  path: string
  /**
   * Older addresses that show this same page. A form may still answer on one
   * of them; nothing new should link to them.
   */
  also?: readonly string[]
  /** Words people search with that are not in the names (both languages). */
  kw?: string
  sections?: readonly NavSection[]
  tabs?: readonly NavTab[]
  en: string
  bg: string
  /** Shown in lists of pages (index, Configure), not under the page's own heading. */
  descEn: string
  descBg: string
  /** A fact the page itself does not state, shown under its heading. Rare. */
  noteEn?: string
  noteBg?: string
  audiences: readonly StatusAudience[]
}

export type NavGroup = { id: string; en: string; bg: string; items: readonly NavItem[] }

const BOTH: readonly StatusAudience[] = ["password", "recovery"]
const PASSWORD: readonly StatusAudience[] = ["password"]

/**
 * Every page, grouped by what it is for. A recovery session sees only what it
 * may open; the routes still enforce that themselves.
 */
export const NAV_GROUPS: readonly NavGroup[] = [
  { id: "overview", en: "Dashboard", bg: "Табло за управление", items: [
    { id: "overview", path: "/status/", en: "Dashboard", bg: "Табло за управление", descEn: "Is LOSPOR working, and is anything waiting?", descBg: "Работи ли LOSPOR и чака ли нещо?", kw: "home start map tasks начало карта задачи", sections: [{ id: "dash-todo", en: "To do", bg: "Задачи" }, { id: "dash-usage", en: "Users online", bg: "Онлайн потребители" }, { id: "dash-golive", en: "Going live", bg: "Пускане в експлоатация" }], audiences: BOTH },
  ] },
  { id: "services", en: "Status", bg: "Състояние", items: [
    { id: "services", path: "/status/services", en: "Status", bg: "Състояние", descEn: "How each part has worked, and what happened.", descBg: "Как е работила всяка част и какво се е случило.", kw: "uptime incidents events checks health достъпност инциденти събития проверки услуги", sections: [{ id: "svc-availability", en: "Uptime", bg: "Ъптайм" }, { id: "svc-checks", en: "Checks", bg: "Проверки", kw: "certificate disk сертификат диск" }, { id: "svc-incidents", en: "Incident history", bg: "Инциденти" }, { id: "svc-events", en: "Recent operational events", bg: "Последни събития" }, { id: "svc-details", en: "Appliance details", bg: "Данни за системата", kw: "version версия" }], audiences: BOTH },
  ] },
  { id: "clinical", en: "Clinical settings", bg: "Клинични настройки", items: [
    { id: "preop", path: "/status/control/preop", also: ["/status/control", "/status/control/preop/sections"], en: "Preoperative form", bg: "Предоперативна бланка", descEn: "Its sections, the questions asked, ward orders and medication instructions, the summary page and the written consent.", descBg: "Разделите, задаваните въпроси, назначенията и указанията за медикаментите, страницата с обобщение и писменото съгласие.", kw: "preop preoperative предоперативна", tabs: [{ id: "sections", path: "/status/control/preop", en: "Sections", bg: "Раздели", kw: "vital signs required жизнени показатели задължителни medications медикаменти laboratory изследвания nil by mouth гладуване premedication премедикация", sections: [{ id: "preop-sections", en: "Sections of the preoperative form", bg: "Раздели на предоперативната бланка" }] }, { id: "questions", path: "/status/control/preop/questions", en: "Questions", bg: "Въпроси", kw: "anamnesis анамнеза allergy алергия", sections: [{ id: "preop-questions", en: "Preoperative questions", bg: "Предоперативни въпроси" }] }, { id: "orders", path: "/status/control/preop/orders", en: "Orders and instructions", bg: "Назначения и указания", kw: "ward orders назначения medication instructions указания consultation консултация", sections: [{ id: "preop-orders", en: "Ward orders and medication instructions", bg: "Назначения и указания за медикаментите" }, { id: "preop-specialties", en: "Consultation specialties", bg: "Специалности за консултация" }] }, { id: "documents", path: "/status/control/preop/documents", en: "Summary and consent", bg: "Обобщение и съгласие", kw: "consent съгласие print печат layout оформление", sections: [{ id: "preop-documents", en: "Preop summary and written consent", bg: "Предоперативно обобщение и писмено съгласие" }] }], audiences: PASSWORD },
    { id: "intraop", path: "/status/control/intraop", en: "Intraoperative form", bg: "Интраоперативна бланка", descEn: "The questions, suggestions and reminders on the intraoperative record, and the dantrolene vials in stock.", descBg: "Въпросите, предложенията и напомнянията в интраоперативния запис и наличните флакони дантролен.", kw: "sps smart prediction intraoperative интраоперативен предложения напомняния suggestions reminders", tabs: [{ id: "settings", path: "/status/control/intraop", en: "Settings", bg: "Настройки", sections: [{ id: "sps-master", en: "Master switch", bg: "SPS" }, { id: "sps-groups", en: "Groups", bg: "Групи" }, { id: "sps-likely", en: "What Likely now has learned", bg: "Какво са научили напомнянията „Вероятно сега“", kw: "likely now вероятно сега" }, { id: "sps-vitals", en: "Questions from the vital signs", bg: "Въпроси от жизнените показатели", kw: "hypertension хипертензия" }, { id: "sps-monitor", en: "Monitor readings due", bg: "Напомняне за ново отчитане от монитора", kw: "BIS TOF CVP EtCO2 temperature температура" }, { id: "sps-dantrolene", en: "Dantrolene vials in stock", bg: "Флакони дантролен в наличност", kw: "malignant hyperthermia малигнена хипертермия MH" }] }, { id: "readings", path: "/status/control/intraop/readings", en: "Unusual readings", bg: "Необичайни показания", kw: "tails age bands граници възрастови групи" }, { id: "acceptance", path: "/status/control/intraop/acceptance", en: "Statistics", bg: "Статистика", kw: "acceptance trend приемане" }, { id: "cards", path: "/status/control/intraop/cards", en: "Smart cards", bg: "Смарт карти", kw: "preview преглед карти" }], audiences: PASSWORD },
    { id: "postop", path: "/status/control/postop", en: "Postoperative form", bg: "Следоперативна бланка", descEn: "Its sections, the pain scales by age, and what a case needs to be finalised.", descBg: "Разделите, скалите за болка според възрастта и какво е нужно за приключване на случай.", kw: "postoperative pain болка PONV ПОГП PAED delirium делир Aldrete Steward recovery възстановяване handover", sections: [{ id: "postop-sections", en: "Sections of the postoperative form", bg: "Раздели на следоперативната бланка" }], audiences: PASSWORD },
    { id: "guidance", path: "/status/control/clinical", en: "Calculated guidance", bg: "Изчислителни насоки", descEn: "Dose guidance for adults and children, and the rule baselines it uses.", descBg: "Насоки за дозиране при възрастни и деца и базовите правила, на които се основават.", kw: "dose dosing доза дозиране infusion инфузия fluids течности baseline", sections: [{ id: "guidance", en: "Prospective calculation guidance", bg: "Изчислителни насоки" }, { id: "guidance-adult", en: "Adult calculation guidance", bg: "Изчислителни насоки — възрастни" }, { id: "guidance-pediatric", en: "Pediatric calculation guidance", bg: "Изчислителни насоки — деца" }], audiences: PASSWORD },
    { id: "drug-colors", path: "/status/control/drug-colors", en: "Drug colours", bg: "Цветове на медикаментите", descEn: "The colour of each drug group, and of any drug, on the chart and in its menus.", descBg: "Цветът на всяка група медикаменти и на всеки медикамент в картата и менютата ѝ.", kw: "colour color цвят палитра", audiences: PASSWORD },
  ] },
  { id: "facility", en: "Institutional settings", bg: "Настройки на институцията", items: [
    { id: "hospital-details", path: "/status/control/hospital", en: "Hospital details", bg: "Данни за болницата", descEn: "The hospital's name and the logo printed on its documents.", descBg: "Името на болницата и логото, отпечатвано на документите.", kw: "name име logo лого", sections: [{ id: "hospital-name", en: "Hospital name on the record", bg: "Име на болницата" }, { id: "hospital-logo", en: "Hospital logo on the paper documents", bg: "Лого за печат" }], audiences: PASSWORD },
    { id: "theatres", path: "/status/control/theatres", en: "Operating theatres", bg: "Операционни зали", descEn: "Whether cases are given a theatre, and the theatres' names.", descBg: "Дали на случаите се задава зала, и имената на залите.", kw: "theatre OR зала операционна", sections: [{ id: "theatres-list", en: "The theatres", bg: "Зали" }], audiences: PASSWORD },
    { id: "identity", path: "/status/control/identity", en: "Patient identification", bg: "Идентификация на пациента", descEn: "Which number identifies a patient on screens and printouts.", descBg: "Кой номер идентифицира пациента на екрана и в разпечатките.", kw: "ЕГН EGN ИЗ history number номер ЛНЧ", sections: [{ id: "patient-identifier", en: "National identifier (ЕГН) policy", bg: "ЕГН и номер на ИЗ" }], audiences: PASSWORD },
    { id: "indicators", path: "/status/control/indicators", en: "Unit indicators", bg: "Индикатори на отделението", descEn: "Hypotension thresholds by age, the other thresholds, and whether colleagues are named.", descBg: "Прагове за хипотенсия според възрастта, другите прагове и дали колегите се показват по име.", kw: "thresholds прагове", sections: [{ id: "ind-hypotension", en: "Hypotension, by age", bg: "Хипотенсия според възрастта", kw: "MAP" }, { id: "ind-thresholds", en: "Other thresholds", bg: "Други прагове", kw: "SpO2 temperature температура pain болка PAED" }, { id: "ind-opioids", en: "Opioid use per anaesthesiologist", bg: "Употреба на опиоиди по анестезиолог", kw: "names имена" }], audiences: PASSWORD },
  ] },
  { id: "people", en: "Login options", bg: "Настройки за достъп", items: [
    { id: "accounts", path: "/status/accounts", en: "Accounts", bg: "Профили", descEn: "Everyone who signs in to LOSPOR, and the Status administrators.", descBg: "Всички, които влизат в LOSPOR, и администраторите на Status.", kw: "users потребители doctors лекари administrator администратор password парола MFA", sections: [{ id: "accounts-title", en: "Existing clinical and research accounts", bg: "Всички профили" }, { id: "create-account-title", en: "Create a clinical or research account", bg: "Нов профил" }, { id: "status-admin-create-title", en: "Status administrators", bg: "Администратори на Status" }], audiences: PASSWORD },
    { id: "quick-login", path: "/status/control/quick-login", en: "Quick login", bg: "Бърз вход", descEn: "Name and PIN sign-in on registered tablets, and the tablets themselves.", descBg: "Вход с име и ПИН на регистрирани таблети, и самите таблети.", kw: "PIN ПИН tablet таблет", tabs: [{ id: "settings", path: "/status/control/quick-login", en: "Settings", bg: "Настройки", sections: [{ id: "quick-login-forgotten", en: "Locked PIN or forgotten password", bg: "Заключен ПИН или забравена парола" }] }, { id: "tablets", path: "/status/control/quick-login/tablets", en: "Tablets", bg: "Таблети", sections: [{ id: "quick-login-tablets", en: "Registered tablets", bg: "Регистрирани таблети" }] }], audiences: PASSWORD },
    { id: "case-access", path: "/status/control/case-access", en: "Colleagues' cases", bg: "Достъп до случаите на колеги", descEn: "Whether clinicians can read the cases their colleagues recorded.", descBg: "Дали лекарите могат да четат случаите, записани от колегите им.", kw: "colleagues колеги read четене", audiences: PASSWORD },
    { id: "editing-cues", path: "/status/control/editing-cues", en: "Simultaneous entry", bg: "Симултанно попълване", descEn: "Whether colleagues see who has a case open and what was just changed.", descBg: "Дали колегите виждат кой е отворил случая и какво току-що е променено.", kw: "who is editing кой редактира", audiences: PASSWORD },
    { id: "history", path: "/status/control/history", en: "Change history", bg: "История на промените", descEn: "Who changed which setting or account, and when.", descBg: "Кой коя настройка или кой профил е променил, и кога.", kw: "audit одит changes промени log", sections: [{ id: "history", en: "Change history", bg: "История на промените" }], audiences: PASSWORD },
  ] },
  { id: "connections", en: "System communication", bg: "Системна комуникация", items: [
    { id: "hospital", path: "/status/control/ehr", en: "Hospital system", bg: "Болнична информационна система (БИС)", descEn: "The link that brings patient data from the hospital system.", descBg: "Връзката, по която пристигат данните на пациента от БИС.", kw: "HIS EHR FHIR БИС folder папка", sections: [{ id: "ehr-transport", en: "EHR import transport", bg: "Връзка с БИС" }, { id: "ehr-endpoint", en: "Where this appliance sends", bg: "Адрес на БИС (FHIR)", sometimes: true }, { id: "ehr-identifiers", en: "Which numbering a patient number belongs to", bg: "Номерация на пациента", sometimes: true }, { id: "ehr-folder", en: "The watched folder", bg: "Папка на сървъра" }, { id: "ehr-key", en: "Replace the EHR transport credential", bg: "Нови данни за достъп до БИС", sometimes: true }, { id: "ehr-key-remove", en: "Remove the EHR transport credential", bg: "Премахване на данните за достъп до БИС", sometimes: true }], audiences: PASSWORD },
    { id: "codes", path: "/status/control/codes", en: "Codes", bg: "Кодове от БИС", descEn: "How the hospital's lab, drug and vital-sign codes become LOSPOR's.", descBg: "Съпоставяне на кодовете от БИС за изследвания, медикаменти и жизнени показатели с тези в LOSPOR.", kw: "mapping съпоставяне", sections: [{ id: "codes-labs", en: "Laboratory code map", bg: "Кодове на изследванията", kw: "lab" }, { id: "codes-medications", en: "Medication code map", bg: "Кодове на медикаментите", kw: "drugs" }, { id: "codes-vitals", en: "PREOP vital-code map", bg: "Кодове на жизнените показатели", kw: "vitals" }, { id: "codes-lists", en: "Code-list addresses", bg: "Адреси на номенклатурите", kw: "NHIS НЗИС" }], audiences: PASSWORD },
    { id: "terminology", path: "/status/terminology", en: "Terminology package", bg: "Номенклатури", descEn: "The approved terminology package in use, and the one kept for going back.", descBg: "Действащият пакет с номенклатури и предишният, запазен за връщане.", kw: "package пакет nomenclature", sections: [{ id: "term-active", en: "Active approved generation", bg: "Действаща версия" }, { id: "term-actions", en: "Actions", bg: "Действия" }, { id: "term-import", en: "Import an approved package", bg: "Импорт на одобрен пакет", sometimes: true }, { id: "term-resume", en: "Resume an unfinished import", bg: "Възобновяване на незавършен импорт", sometimes: true }, { id: "term-restore", en: "Restore the retained generation", bg: "Възстановяване на запазената версия", sometimes: true }, { id: "term-remove", en: "Permanently remove the rollback generation", bg: "Окончателно изтриване на версията за връщане", sometimes: true }], audiences: BOTH },
    { id: "ai", path: "/status/control/ai", en: "AI assistance", bg: "Помощ от ИИ", descEn: "Mistral (EU) for lab and monitor scans and adult advice.", descBg: "Mistral (ЕС): разчитане на изследвания и монитор, съвети при възрастни.", kw: "Mistral AI ИИ", sections: [{ id: "ai-policy", en: "External AI (Mistral)", bg: "Помощ от ИИ (Mistral, ЕС)" }, { id: "ai-models", en: "AI models", bg: "Модели" }, { id: "ai-lab-scan", en: "Reading lab reports: this hospital's names and notes", bg: "Разчитане на лабораторни резултати: имена и указания на болницата", kw: "scan сканиране" }, { id: "ai-key", en: "Replace the Mistral credential", bg: "Нов API ключ за Mistral", kw: "key ключ" }, { id: "ai-key-remove", en: "Remove the Mistral credential", bg: "Премахване на API ключа за Mistral" }], audiences: PASSWORD },
  ] },
  { id: "studies", en: "Research", bg: "Изследвания", items: [
    { id: "research", path: "/status/control/research", en: "Research access", bg: "Достъп за изследвания", descEn: "Research grants and the exact OMOP exports approved.", descBg: "Разрешения за изследвания и одобрените OMOP набори.", kw: "grants разрешения OMOP export износ", sections: [{ id: "research-grants", en: "Research grants", bg: "Разрешения за изследвания" }, { id: "research-omop", en: "Exact OMOP approvals", bg: "Одобряване на набори от данни (OMOP)" }], audiences: PASSWORD },
    { id: "central", path: "/status/control/central", en: "LOSPOR Central", bg: "LOSPOR Central", descEn: "Sends finished, de-identified cases to LOSPOR Central. Push only.", descBg: "Изпращане на приключените обезличени (анонимизирани) случаи към LOSPOR Central. Връзката е само изходяща.", kw: "push изпращане batches пакети", sections: [{ id: "central-transport", en: "Central transport (push-only)", bg: "Връзка с Central" }, { id: "central-policy", en: "Central automatic clinical delivery", bg: "Автоматично изпращане на клинични данни към Central" }, { id: "central-batches", en: "Central queues, batches and signed receipts", bg: "Изпратени пакети" }], audiences: PASSWORD },
  ] },
  { id: "care", en: "Maintenance", bg: "Поддръжка", items: [
    { id: "updates", path: "/status/release", en: "Updates", bg: "Обновявания", descEn: "New LOSPOR releases, checked against the signature before anything is installed.", descBg: "Нови версии на LOSPOR, проверени спрямо подписа преди инсталиране.", kw: "update upgrade release version версия обновяване", sections: [{ id: "server-step", en: "Step 1. Server updates", bg: "Стъпка 1. Обновяване на сървъра", kw: "ubuntu docker os upgrade операционна система" }, { id: "release-title", en: "This appliance", bg: "Тази инсталация" }, { id: "action-title", en: "Updating", bg: "Обновяване" }], audiences: BOTH },
    { id: "backups", path: "/status/maintenance/backups", also: ["/status/maintenance", "/status/maintenance/offhost"], en: "Backups", bg: "Резервни копия", descEn: "Nightly copies, copies kept elsewhere, and restore drills.", descBg: "Нощни копия, копия извън сървъра и пробно възстановяване.", kw: "backup restore възстановяване drill SFTP", sections: [{ id: "maintenance-backups", en: "Backups", bg: "Резервни копия" }, { id: "maintenance-offhost", en: "Copies kept elsewhere", bg: "Копия извън сървъра" }], audiences: BOTH },
    { id: "server", path: "/status/maintenance/host-os", en: "Server", bg: "Сървър", descEn: "The Ubuntu server and the host agent that carries out maintenance.", descBg: "Сървърът с Ubuntu и услугата за поддръжка.", kw: "Ubuntu reboot restart рестартиране security updates Docker disk диск", sections: [{ id: "maintenance-host-os", en: "Server operating system (Ubuntu)", bg: "Операционна система на сървъра (Ubuntu)" }, { id: "maintenance-now", en: "Host maintenance agent", bg: "Услуга за поддръжка на сървъра" }], audiences: BOTH },
    { id: "security", path: "/status/maintenance/escrow", also: ["/status/maintenance/rotation"], en: "Security", bg: "Сигурност", descEn: "Installation secrets escrow and credential rotation.", descBg: "Копие на ключовете и паролите и смяна на данните за достъп.", kw: "escrow ключове пароли rotation смяна", sections: [{ id: "maintenance-escrow", en: "Secrets escrow", bg: "Копие на ключовете и паролите" }, { id: "maintenance-rotation", en: "Credential rotation", bg: "Смяна на вътрешните пароли" }], audiences: BOTH },
    { id: "support", path: "/status/maintenance/support", also: ["/status/maintenance/settings", "/status/maintenance/advanced"], en: "Installation settings", bg: "Настройки на инсталацията", descEn: "Support bundle, site settings and advanced settings.", descBg: "Пакет за поддръжка, настройки на инсталацията и разширени настройки.", kw: "networks мрежи CIDR email имейл language език update window прозорец restart рестартиране", sections: [{ id: "maintenance-settings", en: "Site settings", bg: "Настройки на инсталацията" }, { id: "maintenance-advanced", en: "Advanced settings", bg: "Разширени настройки" }, { id: "maintenance-support", en: "Support bundle", bg: "Пакет за поддръжка" }], audiences: BOTH },
    { id: "clock", path: "/status/maintenance/clock", en: "Clock", bg: "Часовник", descEn: "The hospital's time zone, and how the server keeps its time.", descBg: "Часовата зона на болницата и как сървърът взема часа.", kw: "time zone часова зона NTP time час", sections: [{ id: "maintenance-clock", en: "Clock", bg: "Часовник" }], audiences: BOTH },
    { id: "golive", path: "/status/go-live", en: "Going live", bg: "Пускане в експлоатация", descEn: "Everything to check and sign before clinical use.", descBg: "Всичко, което трябва да се провери и подпише преди клинична употреба.", kw: "checklist go-live", sections: [{ id: "golive-next", en: "Next step", bg: "Следваща стъпка" }, { id: "golive-stage-reach", en: "Reach the appliance safely", bg: "Сигурен достъп до системата" }, { id: "golive-stage-protect", en: "Protect the data", bg: "Защита на данните" }, { id: "golive-stage-maintain", en: "Maintenance", bg: "Поддръжка" }, { id: "golive-stage-content", en: "Clinical content", bg: "Клинично съдържание" }, { id: "golive-stage-people", en: "Accepted by people", bg: "Приемане от потребителите" }], audiences: BOTH },
  ] },
]

export const EXTRA_PAGES: readonly NavItem[] = [
  { id: "preferences", path: "/status/preferences", en: "Display settings", bg: "Настройки на изгледа", descEn: "Skin, light or dark, and language. Kept in this browser.", descBg: "Облик, светъл или тъмен режим и език. Пазят се в този браузър.", noteEn: "Kept in this browser only.", noteBg: "Пазят се само в този браузър.", kw: "theme тема dark тъмен light светъл skin облик", sections: [{ id: "pref-skin", en: "Skin", bg: "Вид на менюто" }, { id: "pref-legacy", en: "Legacy skin", bg: "Класически вид" }, { id: "pref-theme", en: "Light or dark", bg: "Тема" }, { id: "pref-language", en: "Language", bg: "Език" }, { id: "about-title", en: "About", bg: "За системата" }], audiences: BOTH },
  { id: "search", path: "/status/search", en: "Search", bg: "Търсене", descEn: "Pages, sections and settings, by name.", descBg: "Страници, раздели и настройки по име.", audiences: BOTH },
  { id: "configure", path: "/status/configure", en: "Configure", bg: "Настройки", descEn: "Every setting, grouped by what it is for.", descBg: "Всички настройки, групирани по предназначение.", audiences: BOTH },
]

/** Every path the navigation can lead to, for the language switch's return address. */
export const NAV_PATHS: readonly string[] = [
  ...NAV_GROUPS.flatMap(group => group.items.flatMap(item => [item.path, ...(item.tabs ?? []).map(tab => tab.path), ...(item.also ?? [])])),
  ...EXTRA_PAGES.map(item => item.path),
]

function visibleGroups(audience: StatusAudience): NavGroup[] {
  return NAV_GROUPS
    .map(group => ({ ...group, items: group.items.filter(item => item.audiences.includes(audience)) }))
    .filter(group => group.items.length > 0)
}

function normalizePath(path: string): string {
  return path.length > 8 && path.endsWith("/") ? path.slice(0, -1) : path
}

/**
 * The registered page or tab an internal link opens, and the sections it has,
 * or null for an address the list does not know. `section` is the anchor's
 * section when the link names one this page really has.
 */
export function registeredTarget(href: string): { path: string; item: NavItem; tab: NavTab | null; sections: readonly NavSection[]; section: NavSection | null; anchor: string | null } | null {
  const [rawPath = "", anchor = null] = href.split("#") as [string, string?]
  const path = normalizePath(rawPath.split("?")[0]!)
  const items = [...NAV_GROUPS.flatMap(group => group.items), ...EXTRA_PAGES]
  for (const item of items) {
    const tab = item.tabs?.find(entry => entry.path === path) ?? null
    if (!tab && item.path !== path && !item.also?.includes(path)) continue
    const own = tab ?? (item.tabs?.length && (item.path === path || item.also?.includes(path)) ? item.tabs[0]! : null)
    const sections = own ? own.sections ?? [] : item.sections ?? []
    return { path, item, tab: own, sections, section: anchor ? sections.find(entry => entry.id === anchor) ?? null : null, anchor }
  }
  return null
}

/** The navigation item for a path, or null. */
export function currentItem(path = ui().path): { group: NavGroup | null; item: NavItem } | null {
  const current = normalizePath(path)
  for (const group of NAV_GROUPS) {
    for (const item of group.items) {
      if (item.path === current || item.also?.includes(current) || item.tabs?.some(tab => tab.path === current)) return { group, item }
    }
  }
  const extra = EXTRA_PAGES.find(item => item.path === current)
  if (extra) return { group: null, item: extra }
  // A form's own address (/status/accounts/<id>/role, /status/terminology/actions)
  // is not a page. A save answers on it, and the menus used to lose their place
  // there: the group's submenu vanished right after "saved" (1.11.0). The page
  // a form belongs to is the nearest one above its address.
  const parent = current.slice(0, current.lastIndexOf("/"))
  return parent.length > "/status".length ? currentItem(parent) : null
}

const label = (locale: StatusLocale, entry: { en: string; bg: string }) => locale === "bg" ? entry.bg : entry.en
const current = (on: boolean) => on ? ' aria-current="page"' : ""

/** Line icons for the side menu, one per page (24×24, drawn with the text colour). */
const NAV_ICONS: Record<string, string> = {
  overview: "M3 11l9-8 9 8M5 10v10h14V10",
  services: "M3 12h4l3-8 4 16 3-8h4",
  preop: "M9 3h6v3H9zM7 5H5v16h14V5h-2M8 12h8M8 16h5",
  intraop: "M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M6 18l2.5-2.5M15.5 8.5L18 6",
  guidance: "M6 3h12v18H6zM9 7h6M9 12h.01M12 12h.01M15 12h.01M9 16h.01M12 16h.01M15 16h.01",
  "drug-colors": "M12 3a9 9 0 100 18c1 0 1.5-.8 1.5-1.5 0-1.2-1-1.5-1-2.5S13.3 15 14.5 15H17a4 4 0 004-4c0-4.4-4-8-9-8zM7.5 11h.01M10 7h.01M14.5 7h.01",
  postop: "M3 18V8M3 14h18v4M21 14v-2a3 3 0 00-3-3h-7v5M7 12h.01",
  "hospital-details": "M4 21V5l8-3 8 3v16M4 21h16M9 9h.01M15 9h.01M9 13h.01M15 13h.01M10 21v-4h4v4",
  theatres: "M5 21V4h10l4 2v15M5 21h14M12 12h.01",
  identity: "M3 6h18v12H3zM7 10h4M7 14h6M15 10h3v4h-3z",
  indicators: "M4 20V10M10 20V4M16 20v-7M22 20H2",
  hospital: "M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1",
  codes: "M8 7l-5 5 5 5M16 7l5 5-5 5",
  terminology: "M4 4h6a3 3 0 013 3v13a2 2 0 00-2-2H4zM20 4h-6a1 1 0 00-1 1M20 4v14h-6",
  ai: "M12 3l2 5 5 2-5 2-2 5-2-5-5-2 5-2zM19 15l1 2 2 1-2 1-1 2-1-2-2-1 2-1z",
  "quick-login": "M14 10a4 4 0 10-3.5 4L8 16.5V19h2.5v-2h2v-2l1.2-1.2A4 4 0 0014 10zM15 8h.01",
  "editing-cues": "M4 4l7 17 2-7 7-2z",
  "case-access": "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 100-6 3 3 0 000 6z",
  research: "M9 3h6M10 3v6l-5 10h14L14 9V3M7 15h10",
  central: "M22 2L11 13M22 2l-7 20-4-9-9-4z",
  accounts: "M9 11a3 3 0 100-6 3 3 0 000 6zM3 20c0-3 3-5 6-5s6 2 6 5M16 5a3 3 0 010 6M18 15c2 .5 3 2.5 3 5",
  history: "M3 12a9 9 0 103-6.7M3 4v5h5M12 7v5l3 2",
  updates: "M12 3v12M7 10l5 5 5-5M4 21h16",
  backups: "M4 6c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3zM4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3",
  server: "M3 4h18v7H3zM3 13h18v7H3zM7 7.5h.01M7 16.5h.01",
  security: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z",
  support: "M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M14 4v4M8 10v4M16 16v4",
  clock: "M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l3 2",
  golive: "M5 21V4M5 4h11l-2 4 2 4H5",
}

const navIcon = (id: string) => NAV_ICONS[id]
  ? `<svg class="nav-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="${NAV_ICONS[id]}"/></svg>`
  : ""

// ── headers ───────────────────────────────────────────────────────────────────

function profileMenu(locale: StatusLocale, audience: StatusAudience, languageForm: string): string {
  const who = audience === "recovery"
    ? localize(locale, "Console recovery session", "Сесия за възстановяване от конзолата")
    : localize(locale, "Appliance administrator", "Администратор на системата")
  return `<details class="profile"><summary><span class="avatar" aria-hidden="true">${audience === "recovery" ? "R" : "IT"}</span><span class="sr-only">${localize(locale, "Profile and display settings", "Профил и настройки на изгледа")}</span></summary><div class="profile-menu"><div class="who">${escapeHtml(who)}</div><a href="/status/preferences">${localize(locale, "Display settings", "Настройки на изгледа")}</a>${languageForm}<form class="logout" method="post" action="/status/logout"><button type="submit">${localize(locale, "Sign out", "Изход")}</button></form></div></details>`
}

function pageTitle(locale: StatusLocale, fallback: string): string {
  const found = currentItem()
  const title = found ? label(locale, found.item) : fallback
  const note = found ? (locale === "bg" ? found.item.noteBg : found.item.noteEn) : undefined
  const crumb = found?.group && found.group.items.length > 1 ? `<div class="crumb">${escapeHtml(label(locale, found.group))}</div>` : ""
  return `<div class="skin-title">${crumb}<h1>${escapeHtml(title)}</h1>${note ? `<p>${escapeHtml(note)}</p>` : ""}</div>`
}

/**
 * The header of an authenticated page under a non-legacy skin. Renders the
 * brand and profile row, the navigation for the skin, and the page title.
 */
export function skinHeader(locale: StatusLocale, audience: StatusAudience, languageForm: string, fallbackTitle: string): string {
  const skin = ui().skin
  const groups = visibleGroups(audience)
  const found = currentItem()
  const activeGroup = found?.group?.id ?? null
  const activeItem = found?.item.id ?? null
  const brand = `<a class="brand" href="/status/">${losporSymbol()}<span>LOSPOR Status</span></a>`
  // The index skin searches its own list of pages; every other skin has one box for the whole site.
  const search = skin === "index" ? "" : `<form class="site-search" role="search" method="get" action="/status/search"><label class="sr-only" for="site-search">${localize(locale, "Search Status", "Търсене в Status")}</label><input type="search" id="site-search" name="q" placeholder="${localize(locale, "Search (Ctrl+K)", "Търсене (Ctrl+K)")}" maxlength="100" autocomplete="off"></form><script src="/status/ui.js" defer></script>`
  const head = (nav = "") => `<header class="skin-head">${brand}${nav}${search}${profileMenu(locale, audience, languageForm)}</header>`
  const chips = (group: NavGroup | undefined) => group && group.items.length > 1
    ? `<nav class="chips" aria-label="${escapeHtml(label(locale, group))}">${group.items.map(item => `<a href="${item.path}"${current(item.id === activeItem)}>${escapeHtml(label(locale, item))}</a>`).join("")}</nav>`
    : ""
  const groupOf = (id: string | null) => groups.find(group => group.id === id)
  const navLabel = localize(locale, "Appliance administration", "Управление на системата")

  if (skin === "maphub") {
    const tabs = `<nav class="tabs" aria-label="${navLabel}">${groups.map(group => `<a href="${group.items[0]!.path}"${current(group.id === activeGroup)}>${escapeHtml(label(locale, group))}</a>`).join("")}</nav>`
    return `${head(tabs)}${chips(groupOf(activeGroup))}${pageTitle(locale, fallbackTitle)}`
  }
  if (skin === "sidebar") {
    // One menu down the left side, like a cloud console: every page under its
    // group, and the open page's tabs beneath it. On a narrow screen the list
    // folds behind a Menu button (a checkbox, as Status runs no inline script).
    const here = registeredTarget(ui().path)
    // The open page's sections, one level further in: links that scroll the
    // page. Sections a page does not show right now are taken out once the
    // page is drawn (pruneSectionLinks).
    const sectionLinks = (path: string, sections: readonly NavSection[] | undefined) => sections && sections.length > 1
      ? `<div class="side-secs">${sections.map(section => `<a class="side-sec" href="${path}#${section.id}">${escapeHtml(label(locale, section))}</a>`).join("")}</div>`
      : ""
    const link = (item: NavItem) => {
      const on = item.id === activeItem
      const tabs = on && item.tabs && item.tabs.length > 1 ? item.tabs : null
      const sub = tabs
        ? `<div class="side-sub">${tabs.map(tab => {
          const open = here?.tab?.id === tab.id
          return `<a href="${tab.path}"${current(open)}>${escapeHtml(label(locale, tab))}</a>${open ? sectionLinks(tab.path, tab.sections) : ""}`
        }).join("")}</div>`
        : on ? sectionLinks(item.path, item.sections) : ""
      return `<a class="side-item${on ? " on" : ""}" href="${item.path}"${current(on && !tabs)}>${navIcon(item.id)}<span>${escapeHtml(label(locale, item))}</span></a>${sub}`
    }
    const list = groups.map(group => group.items.length === 1
      ? link(group.items[0]!)
      : `<div class="side-group">${escapeHtml(label(locale, group))}</div>${group.items.map(link).join("")}`).join("")
    const menu = localize(locale, "Menu", "Меню")
    const nav = `<nav class="side-nav" aria-label="${navLabel}">${brand}<input type="checkbox" id="side-toggle" class="side-toggle"><label class="side-toggle-label" for="side-toggle">${menu}</label><div class="side-list">${search}${list}</div></nav>`
    return `${nav}<header class="skin-head side-head">${profileMenu(locale, audience, languageForm)}</header>${pageTitle(locale, fallbackTitle)}`
  }
  if (skin === "inbox") {
    const intent = activeGroup === "overview" ? "inbox" : activeGroup === "services" ? "watch" : activeGroup === "people" ? "people" : "configure"
    const intents = [
      ["inbox", "/status/", localize(locale, "Waiting", "Чака"), localize(locale, "things to do", "задачи")],
      ["watch", "/status/services", localize(locale, "Watch", "Наблюдение"), localize(locale, "services and events", "услуги и събития")],
      ["configure", "/status/configure", localize(locale, "Configure", "Настройки"), localize(locale, "every setting", "всички настройки")],
      ...(audience === "password" ? [["people", "/status/accounts", localize(locale, "People", "Акаунти"), localize(locale, "accounts and access", "профили и достъп")]] : []),
    ] as const
    const rail = `<nav class="skin-nav rail" aria-label="${navLabel}">${intents.map(([id, href, name, sub]) => `<a class="nav-item" href="${href}"${current(id === intent && (found?.item.id !== "configure" || id === "configure"))}><b>${escapeHtml(name)}</b><small>${escapeHtml(sub)}</small></a>`).join("")}</nav>`
    return `${head()}${rail}${chips(groupOf(activeGroup))}${pageTitle(locale, fallbackTitle)}`
  }
  if (skin === "index") {
    const list = groups.map(group => `<div class="nav-group">${escapeHtml(label(locale, group))}</div>${group.items.map(item => `<a class="nav-item index-item" href="${item.path}"${current(item.id === activeItem)} data-search="${escapeHtml(`${item.en} ${item.bg} ${item.descEn} ${item.descBg}`.toLowerCase())}"><b>${escapeHtml(label(locale, item))}</b><small>${escapeHtml(locale === "bg" ? item.descBg : item.descEn)}</small></a>`).join("")}`).join("")
    const nav = `<nav class="skin-nav index" aria-label="${navLabel}"><label class="search"><span class="sr-only">${localize(locale, "Search settings", "Търсене в настройките")}</span><input type="search" id="status-index-search" placeholder="${localize(locale, "Search settings (/)", "Търсене в настройките (/)")}" autocomplete="off"></label>${list}</nav><script src="/status/ui.js" defer></script>`
    return `${head()}${nav}${pageTitle(locale, fallbackTitle)}`
  }
  // console
  const menus = `<nav class="menus" aria-label="${navLabel}">${groups.map(group => group.items.length === 1
    ? `<a class="menu-top" href="${group.items[0]!.path}"${current(group.id === activeGroup)}>${escapeHtml(label(locale, group))}</a>`
    : `<details class="menu"><summary${group.id === activeGroup ? ' class="on"' : ""}>${escapeHtml(label(locale, group))}</summary><div class="menu-list">${group.items.map(item => `<a href="${item.path}"${current(item.id === activeItem)}>${escapeHtml(label(locale, item))}</a>`).join("")}</div></details>`).join("")}</nav>`
  return `${head(menus)}${pageTitle(locale, fallbackTitle)}`
}

/**
 * Takes out of the side menu the section links whose section the page does
 * not show (an import to resume, a key to remove), and a list left with fewer
 * than two.
 */
export function pruneSectionLinks(html: string): string {
  return html.replace(/<div class="side-secs">([\s\S]*?)<\/div>/g, (_list, links: string) => {
    const kept = [...links.matchAll(/<a class="side-sec" href="[^"#]*#([^"]+)">[\s\S]*?<\/a>/g)]
      .filter(match => html.includes(`id="${match[1]}"`))
      .map(match => match[0])
    return kept.length > 1 ? `<div class="side-secs">${kept.join("")}</div>` : ""
  })
}

/** The legacy header's way into Display settings, so legacy is never a dead end. */
export function legacyProfileLink(locale: StatusLocale): string {
  return `<a class="legacy-prefs" href="/status/preferences">${localize(locale, "Display settings", "Настройки на изгледа")}</a>`
}

/** Attributes for <html>: the skin and, unless it follows the computer, the theme. */
export function htmlAttributes(): string {
  const { skin, theme } = ui()
  return ` data-skin="${skin}"${theme === "system" ? "" : ` data-theme="${theme}"`}`
}

/** The search box of the settings-index skin. Served as a file: Status allows no inline script. */
export const STATUS_UI_SCRIPT = `(() => {
  // A search result opens the page at one box: unfold anything it is folded in.
  const found = location.hash.length > 1 ? document.getElementById(decodeURIComponent(location.hash.slice(1))) : null;
  if (found) {
    for (let fold = found.closest("details:not([open])"); fold; fold = fold.parentElement && fold.parentElement.closest("details:not([open])")) fold.open = true;
    if (/^(INPUT|SELECT|TEXTAREA|LABEL)$/.test(found.tagName)) found.scrollIntoView({ block: "center" });
  }
  // The side menu opens scrolled to the page being shown.
  const menu = document.querySelector(".side-nav");
  const open = document.querySelector(".side-item.on");
  if (menu && open && getComputedStyle(menu).position === "fixed") {
    const top = open.getBoundingClientRect().top - menu.getBoundingClientRect().top;
    if (top > menu.clientHeight * 0.6) menu.scrollTop = top - menu.clientHeight * 0.25;
  }
  // The side menu marks the section being read.
  const sectionLinks = [...document.querySelectorAll(".side-sec")];
  if (sectionLinks.length) {
    const targets = sectionLinks.map(link => [link, document.getElementById(link.getAttribute("href").split("#")[1])]).filter(pair => pair[1]);
    let queued = false;
    const mark = () => {
      queued = false;
      // The section whose heading was passed last, a third of the way down the screen.
      const line = innerHeight / 3;
      let current = targets[0];
      for (const pair of targets) if (pair[1].getBoundingClientRect().top <= line) current = pair;
      if (innerHeight + scrollY >= document.documentElement.scrollHeight - 2) current = targets[targets.length - 1];
      targets.forEach(([link]) => link === current[0] ? link.setAttribute("aria-current", "location") : link.removeAttribute("aria-current"));
    };
    addEventListener("scroll", () => { if (!queued) { queued = true; requestAnimationFrame(mark); } }, { passive: true });
    mark();
  }
  const site = document.getElementById("site-search");
  const input = document.getElementById("status-index-search");
  const box = input instanceof HTMLInputElement ? input : site instanceof HTMLInputElement ? site : null;
  if (box) document.addEventListener("keydown", event => {
    const target = event.target;
    const typing = target instanceof HTMLElement && /INPUT|TEXTAREA|SELECT/.test(target.tagName);
    if ((event.key === "/" && !typing) || (event.key.toLowerCase() === "k" && (event.ctrlKey || event.metaKey))) { event.preventDefault(); box.focus(); box.select(); }
  });
  if (!(input instanceof HTMLInputElement)) return;
  const items = [...document.querySelectorAll(".index-item")];
  const groups = [...document.querySelectorAll(".skin-nav.index .nav-group")];
  input.addEventListener("input", () => {
    const query = input.value.trim().toLowerCase();
    for (const item of items) item.hidden = Boolean(query) && !(item.dataset.search || "").includes(query);
    for (const group of groups) {
      let next = group.nextElementSibling, any = false;
      while (next && !next.classList.contains("nav-group")) { if (!next.hidden) any = true; next = next.nextElementSibling; }
      group.hidden = !any;
    }
  });
  input.addEventListener("keydown", event => {
    if (event.key === "Enter") { const first = items.find(item => !item.hidden); if (first) first.click(); }
    if (event.key === "Escape") { input.value = ""; input.dispatchEvent(new Event("input")); }
  });
})();`

// ── display settings ─────────────────────────────────────────────────────────

/** The LOSPOR symbol (apps/web/public/brand, transparent), in the page's text colour. */
export function losporSymbol(): string {
  return `<svg class="lospor-symbol" viewBox="170 60 380 720" aria-hidden="true" focusable="false"><g fill="none" stroke="currentColor" stroke-width="22" stroke-linecap="round" stroke-linejoin="round"><path d="M380 70v58m-52 28c17-20 127-20 144 0"/><path d="M266 215c0-53 60-85 134-85s134 32 134 85v37c0 23-60 41-134 41s-134-18-134-41z"/><rect x="286" y="354" width="228" height="164" rx="23"/><rect x="309" y="377" width="162" height="108" rx="8"/><path d="M263 538h274v30H263z"/><path d="M288 568v153h224V568"/><path d="M266 653h268v39H266z"/><path d="M270 721h260v32H270z"/></g><ellipse cx="400" cy="252" rx="117" ry="39" style="fill:var(--brand)"/></svg>`
}

/** The LOSPOR horizontal logo (apps/web/public/brand), in the page's text colour. */
export function losporLogo(label: string): string {
  return `<svg class="lospor-logo" viewBox="0 0 760 180" role="img" aria-label="${escapeHtml(label)}"><g transform="translate(24 16) scale(.15)" fill="none" stroke="currentColor" stroke-width="28" stroke-linecap="round" stroke-linejoin="round"><path d="M485 147v72m-68 38c23-28 167-28 190 0"/><path d="M337 334c0-69 78-111 175-111s175 42 175 111v48c0 30-78 54-175 54s-175-24-175-54z"/><path d="M344 354c20-30 88-50 168-50s148 20 168 50"/><rect x="359" y="516" width="306" height="177" rx="30"/><rect x="398" y="550" width="195" height="104" rx="12"/><circle cx="624" cy="627" r="18"/><path d="M337 722h350v42H337zM375 764v93h274v-93M351 856h322v44H351z"/><circle cx="410" cy="927" r="23"/><circle cx="614" cy="927" r="23"/><path d="M359 594h-45c-54 0-64 45-64 82 0 34 10 68 34 68s34-34 34-68c0-24-7-47-21-61"/><ellipse cx="512" cy="382" rx="153" ry="51" style="fill:var(--brand)" stroke="none"/><path d="M344 354c20-30 88-50 168-50s148 20 168 50"/></g><text x="142" y="126" fill="currentColor" font-family="Roboto, Arial, sans-serif" font-size="82" font-weight="700" letter-spacing="6">LOSPOR</text><text x="146" y="158" style="fill:var(--brand)" font-family="Roboto, Arial, sans-serif" font-size="18" font-weight="500" letter-spacing="2.2">LARGE OPEN SOURCE PERIOPERATIVE REGISTER</text></svg>`
}


const SKIN_TEXT: Record<StatusSkin, { en: string; bg: string; descEn: string; descBg: string }> = {
  maphub: { en: "Map hub (default)", bg: "Карта (по подразбиране)", descEn: "The map is the front door. Groups across the top, pages as chips.", descBg: "Начало с карта на системата. Групите са отгоре, страниците под тях." },
  sidebar: { en: "Sidebar", bg: "Странично меню", descEn: "Every page in a fixed menu on the left.", descBg: "Всички страници в постоянно меню вляво." },
  inbox: { en: "Inbox", bg: "Входяща кутия", descEn: "Organised by task: waiting, watch, configure, people.", descBg: "Подредено по задачи: чака, наблюдение, настройки, профили." },
  index: { en: "Settings index", bg: "Указател на настройките", descEn: "A searchable list of every page. / to search.", descBg: "Списък на всички страници с търсене. / за търсене." },
  console: { en: "Console", bg: "Конзола", descEn: "Drop-down menus and dense lists, for a big screen.", descBg: "Падащи менюта и плътни списъци за голям екран." },
  legacy: { en: "Legacy", bg: "Класически", descEn: "Status as it looked before 1.5.4, unchanged.", descBg: "Старият вид на Status (преди 1.5.4)." },
}

export function preferencesBody(locale: StatusLocale, saved: boolean): string {
  const { skin, theme } = ui()
  const skinOption = (id: StatusSkin) => `<label class="choice${id === skin ? " on" : ""}"><input type="radio" name="skin" value="${id}"${id === skin ? " checked" : ""}><span class="thumb thumb-${id}" aria-hidden="true"><i></i><i></i><i></i></span><span><b>${escapeHtml(label(locale, SKIN_TEXT[id]))}</b><small>${escapeHtml(locale === "bg" ? SKIN_TEXT[id].descBg : SKIN_TEXT[id].descEn)}</small></span></label>`
  const themeText: Record<StatusTheme, [string, string]> = { system: ["Like this computer", "Като компютъра"], light: ["Light", "Светъл"], dark: ["Dark", "Тъмен"] }
  return `${saved ? `<div class="notice" role="status">${localize(locale, "Saved. These settings apply in this browser.", "Запазено. Настройките важат за този браузър.")}</div>` : ""}<form class="prefs" method="post" action="/status/preferences">
    <section class="section"><h2 id="pref-skin">${localize(locale, "Skin", "Вид на менюто")}</h2><div class="choices">${(["maphub", "sidebar", "inbox", "index", "console"] as const).map(skinOption).join("")}</div>
      <h3 class="legacy-h" id="pref-legacy">${localize(locale, "Legacy skin", "Класически вид")}</h3><div class="choices">${skinOption("legacy")}</div></section>
    <section class="section"><h2 id="pref-theme">${localize(locale, "Light or dark", "Тема")}</h2><div class="choices compact">${STATUS_THEMES.map(id => `<label class="choice${id === theme ? " on" : ""}"><input type="radio" name="theme" value="${id}"${id === theme ? " checked" : ""}><span><b>${escapeHtml(localize(locale, themeText[id][0], themeText[id][1]))}</b></span></label>`).join("")}</div></section>
    <section class="section"><h2 id="pref-language">${localize(locale, "Language", "Език")}</h2><div class="choices compact">${([["bg", "Български"], ["en", "English"]] as const).map(([id, name]) => `<label class="choice${id === locale ? " on" : ""}"><input type="radio" name="locale" value="${id}"${id === locale ? " checked" : ""}><span><b lang="${id}">${name}</b></span></label>`).join("")}</div></section>
    <button type="submit">${localize(locale, "Save", "Запазване")}</button></form>
    <section class="section about" aria-labelledby="about-title"><h2 id="about-title">${localize(locale, "About", "За системата")}</h2><div class="about-card">${losporLogo("LOSPOR — Large Open Source Perioperative Register")}<p>${localize(locale, "LOSPOR Hospital, the on-site appliance of the Large Open Source Perioperative Register. Open source under the AGPL-3.0 licence.", "LOSPOR Hospital — болничната система на Large Open Source Perioperative Register. Отворен код под лиценз AGPL-3.0.")}</p><div class="about-maker"><span>${localize(locale, "Made by", "Разработено от")}</span><a class="maker-badge" href="https://lospor.org" rel="noreferrer"><img src="/status/brand/periop-laboratories.png" alt="PeriOp Laboratories" width="96" height="32"></a></div></div></section>`
}

// ── overview, services, configure ────────────────────────────────────────────

const DOT: Record<string, string> = { operational: "good", degraded: "warn", outage: "bad", unknown: "off", "not-configured": "off" }
const LEVEL_TEXT: Record<AttentionLevel, [string, string]> = { now: ["Now", "Сега"], today: ["Today", "Днес"], soon: ["Soon", "Скоро"], note: ["Note", "Бележка"] }

/** Attention links pointed at /status/maintenance#section; each section now has its own page. */
export function attentionHref(href: string): string {
  const match = /^\/status\/maintenance#maintenance-([a-z-]+)$/.exec(href)
  return match ? `/status/maintenance/${match[1]}` : href
}

export function todoList(items: readonly AttentionItem[], locale: StatusLocale, limit?: number): string {
  const shown = items.slice(0, limit ?? items.length)
  if (!shown.length) return `<p class="empty">${localize(locale, "No tasks planned, and every service is working.", "Няма планирани задачи и всички услуги работят.")}</p>`
  return `<ul class="todo">${shown.map(item => `<li class="lv-${item.level}"><span class="lv">${escapeHtml(localize(locale, LEVEL_TEXT[item.level][0], LEVEL_TEXT[item.level][1]))}</span><span>${escapeHtml(localize(locale, item.en, item.bg))}</span><a class="btn" href="${escapeHtml(attentionHref(item.href))}">${escapeHtml(localize(locale, item.actionEn, item.actionBg))}</a></li>`).join("")}</ul>`
}

export type AvailabilityRange = "24h" | "7d" | "90d"
export const parseRange = (value: unknown): AvailabilityRange => value === "7d" || value === "90d" ? value : "24h"

export function rangeSwitch(range: AvailabilityRange, base: string, locale: StatusLocale): string {
  const names: Record<AvailabilityRange, [string, string]> = { "24h": ["24 h", "24 h"], "7d": ["7 d", "7 дни"], "90d": ["90 d", "90 дни"] }
  return `<nav class="range" aria-label="${localize(locale, "Time range", "Период")}">${(["24h", "7d", "90d"] as const).map(id => `<a href="${base}?range=${id}"${current(id === range)}>${escapeHtml(localize(locale, names[id][0], names[id][1]))}</a>`).join("")}</nav>`
}

const RANGE_MS: Record<AvailabilityRange, number> = { "24h": 24 * 3_600_000, "7d": 7 * 24 * 3_600_000, "90d": 90 * 24 * 3_600_000 }

/**
 * Where the strip starts, in the hospital's time zone: the clock time for 24
 * hours ("09:15"), the date for 7 and 90 days ("9 Dec" / "9.12").
 */
export function rangeStart(range: AvailabilityRange, now: number, zone: string, locale: StatusLocale): string {
  const start = new Date(now - RANGE_MS[range])
  const lang = locale === "bg" ? "bg-BG" : "en-GB"
  const options: Intl.DateTimeFormatOptions = range === "24h"
    ? { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }
    : { day: "numeric", month: "short" }
  try {
    return start.toLocaleString(lang, { ...options, timeZone: zone })
  } catch {
    return start.toLocaleString(lang, { ...options, timeZone: "UTC" })
  }
}

export function availabilityStrips(
  rows: readonly { name: string; statuses: readonly ComponentStatus[] }[],
  range: AvailabilityRange,
  locale: StatusLocale,
  start: { now: number; zone: string } = { now: Date.now(), zone: "Europe/Sofia" },
): string {
  const caption: Record<AvailabilityRange, [string, string]> = {
    "24h": ["15-minute blocks", "блокове по 15 минути"],
    "7d": ["hourly blocks", "блокове по час"],
    "90d": ["daily blocks", "блокове по ден"],
  }
  const known = (statuses: readonly ComponentStatus[]) => statuses.filter(status => status !== "unknown" && status !== "not-configured")
  const percent = (statuses: readonly ComponentStatus[]) => {
    const seen = known(statuses)
    if (!seen.length) return localize(locale, "no data", "няма данни")
    const lost = seen.reduce((sum, status) => sum + (status === "outage" ? 1 : status === "degraded" ? .5 : 0), 0)
    const value = 100 - lost / seen.length * 100
    return `${value === 100 ? "100" : value.toFixed(value > 99.9 ? 2 : 1)} %`
  }
  const [unit, unitBg] = caption[range]
  const from = rangeStart(range, start.now, start.zone, locale)
  return `<div class="avail">${rows.map(row => `<div class="avail-row"><div class="avail-name"><span>${escapeHtml(row.name)}</span><b>${escapeHtml(percent(row.statuses))}</b></div><div class="strip" style="--n:${row.statuses.length}" role="img" aria-label="${escapeHtml(row.name)}: ${escapeHtml(percent(row.statuses))}">${row.statuses.map(status => `<i class="${DOT[status] ?? "off"}"></i>`).join("")}</div></div>`).join("")}<div class="axis" aria-hidden="true"><span>${escapeHtml(from)}</span><span>${localize(locale, unit, unitBg)}</span><span>${localize(locale, "now", "сега")}</span></div></div>`
}

type MapState = "good" | "warn" | "bad" | "off"
/**
 * A box on the map. `sub` is the full sentence, read in the list and on hover;
 * `short` and the box names are what fits inside the box (about 28 characters).
 */
type MapNode = { href: string; x: number; y: number; en: string; bg: string; boxEn?: string; boxBg?: string; sub: string; short?: string; state: MapState }

const RANK: Record<MapState, number> = { off: 0, good: 1, warn: 2, bad: 3 }
const worse = (left: MapState, right: MapState): MapState => RANK[right] > RANK[left] ? right : left
const stateOf = (status: ComponentStatus | undefined): MapState => (DOT[status ?? "unknown"] ?? "off") as MapState

/** "12 min", "5 h", "3 days": how long ago, in the words the map uses. */
function span(ms: number, locale: StatusLocale): string {
  const minutes = Math.max(0, Math.round(ms / 60_000))
  if (minutes < 60) return localize(locale, `${minutes} min`, `${minutes} мин`)
  const hours = Math.round(minutes / 60)
  if (hours < 48) return localize(locale, `${hours} h`, `${hours} ч`)
  return localize(locale, `${Math.round(hours / 24)} days`, `${Math.round(hours / 24)} дни`)
}

function relative(iso: string | null, now: number, locale: StatusLocale): string {
  if (!iso) return localize(locale, "nothing received yet", "още нищо не е получено")
  const ago = span(now - Date.parse(iso), locale)
  return localize(locale, `Last contact with the hospital system ${ago} ago`, `Последна връзка с болничната система е засечена преди ${ago}`)
}

/**
 * Each box on the map, with the colour it has earned.
 *
 * A box is green only when the thing it stands for is known to work. Before
 * 1.5.6 four of them were green for being switched on or set up: a hospital
 * feed silent for days, a refused Mistral key, an update route that could no
 * longer ask, and backups that existed only on this server all looked fine.
 */
export function mapNodes(data: DashboardData, attention: readonly AttentionItem[], locale: StatusLocale, now: number): MapNode[] {
  const ids = new Set(attention.filter(item => item.level !== "note").map(item => item.id))
  const byId = new Map(data.components.map(item => [item.component, item]))
  const snapshot = data.snapshot
  const noData = { sub: localize(locale, "no data yet", "още няма данни"), state: "off" as const }
  const users = snapshot?.activity
  const ehr = snapshot?.integrations?.ehr
  const ai = snapshot?.integrations?.ai
  const central = byId.get("central")

  const hospitalSystem = (): Pick<MapNode, "sub" | "short" | "state"> => {
    if (!ehr) return noData
    if (!ehr.configured) return { sub: localize(locale, "The connection to the HIS is not set up", "Не е настроена връзката с БИС"), short: localize(locale, "not set up", "връзката не е настроена"), state: "off" }
    if (!ehr.lastReceivedAt) return { sub: relative(null, now, locale), state: "warn" }
    const quiet = now - Date.parse(ehr.lastReceivedAt)
    const silent = localize(locale, `no data for ${span(quiet, locale)}`, `няма данни от ${span(quiet, locale)}`)
    if (quiet > EHR_QUIET_BAD_MS) return { sub: silent, state: "bad" }
    if (ehr.readFailures24h) return { sub: localize(locale, `${ehr.readFailures24h} failed reads in 24 h`, `${ehr.readFailures24h} неуспешни четения за 24 h`), state: "warn" }
    if (quiet > EHR_QUIET_WARN_MS) return { sub: silent, state: "warn" }
    if (ehr.unmappedCodes) return { sub: localize(locale, `${ehr.unmappedCodes} codes not mapped`, `${ehr.unmappedCodes} несъпоставени кода`), state: "warn" }
    return { sub: relative(ehr.lastReceivedAt, now, locale), short: localize(locale, `contact ${span(now - Date.parse(ehr.lastReceivedAt), locale)} ago`, `връзка преди ${span(now - Date.parse(ehr.lastReceivedAt), locale)}`), state: "good" }
  }

  const mistral = (): Pick<MapNode, "sub" | "short" | "state"> => {
    if (!ai) return noData
    if (!ai.enabled) return { sub: localize(locale, "switched off", "изключен"), state: "off" }
    if (ai.check?.state === "key-refused") return { sub: localize(locale, "Mistral refuses the key", "Mistral отказва ключа"), state: "bad" }
    if (ai.check?.state === "unreachable") return { sub: localize(locale, "Mistral not answering", "Mistral не отговаря"), state: "warn" }
    return { sub: localize(locale, "switched on, answering", "включен, отговаря"), state: "good" }
  }

  const centralBox = (): Pick<MapNode, "sub" | "short" | "state"> => {
    if (!central) return noData
    if (central.status === "not-configured") return { sub: localize(locale, "not set up", "не е настроен"), state: "off" }
    const waiting = snapshot?.central.casesWithUnacceptedChanges ?? 0
    const since = snapshot?.centralOldestWaitingSince
    const oldest = waiting && since ? now - Date.parse(since) : 0
    const sub = oldest
      ? localize(locale, `${waiting} cases waiting, the oldest for ${span(oldest, locale)}`, `${waiting} случая чакат, най-старият от ${span(oldest, locale)}`)
      : localize(locale, `${waiting} cases waiting`, `${waiting} случая чакат`)
    const short = oldest ? localize(locale, `${waiting} waiting, ${span(oldest, locale)}`, `${waiting} чакат, от ${span(oldest, locale)}`) : undefined
    return { sub, short, state: worse(stateOf(central.status), oldest > CENTRAL_WAIT_WARN_MS ? "warn" : "good") }
  }

  const backups = (): Pick<MapNode, "sub" | "short" | "state"> => {
    if (ids.has("backup")) return { sub: localize(locale, "Backups are not being made", "Резервните копия не се създават"), short: localize(locale, "not being made", "не се създават"), state: "bad" }
    if (ids.has("offhost")) return { sub: localize(locale, "The backup copy outside the server failed", "Резервното копие извън сървъра е неуспешно"), short: localize(locale, "copy outside failed", "копието навън е неуспешно"), state: "warn" }
    if (byId.get("offhost-backup")?.code === "OFFHOST_BACKUP_NOT_CONFIGURED") return { sub: localize(locale, "Copies outside the server are not set up or have a problem", "Копията извън сървъра не са настроени или изпитват проблем"), short: localize(locale, "no copy outside the server", "няма копие извън сървъра"), state: "warn" }
    if (ids.has("drill")) return { sub: localize(locale, "restore drill due", "предстои пробно възстановяване"), state: "warn" }
    return { sub: localize(locale, "Up to date", "Актуални"), state: "good" }
  }

  const updates = (): Pick<MapNode, "sub" | "short" | "state"> => {
    if (ids.has("agent")) return { sub: localize(locale, "Updates and maintenance are not being carried out", "Обновяванията и поддръжката не се изпълняват"), short: localize(locale, "maintenance not running", "поддръжката не се изпълнява"), state: "bad" }
    if (byId.get("update-supply")?.code === "UPDATE_SUPPLY_OFFLINE") return { sub: localize(locale, "Updates are installed offline only: no or broken internet connection", "Обновяванията се инсталират само офлайн, поради липса на или нарушена връзка с интернет"), short: localize(locale, "offline only", "само офлайн"), state: "off" }
    const code = byId.get("appliance-update")?.code
    if (code === "UPDATE_CHECK_FAILED" || code === "UPDATE_CHECK_NEVER_RUN" || code === "UPDATE_CHECK_STALE") return { sub: localize(locale, "cannot check for updates", "не може да провери"), state: "warn" }
    if (attention.some(item => item.id === "release")) return { sub: localize(locale, "new release ready", "има нова версия"), state: "warn" }
    return { sub: localize(locale, "up to date", "няма нови версии"), state: "good" }
  }

  const research = (): Pick<MapNode, "sub" | "short" | "state"> => {
    const browser = byId.get("browser")
    if (!browser) return noData
    if (browser.status === "outage") return { sub: localize(locale, "not answering", "не отговаря"), state: "bad" }
    const failed = failedResearchExports(snapshot)
    if (failed) return { sub: localize(locale, `${failed} exports failed`, `${failed} неуспешни износа`), state: "warn" }
    if (browser.status === "degraded") return { sub: localize(locale, "slow to answer", "отговаря бавно"), state: "warn" }
    return { sub: localize(locale, "working", "работи"), state: stateOf(browser.status) }
  }

  return [
    { href: "/status/accounts", x: 112, y: 62, en: "Users right now", bg: "Потребителите в момента", ...(users ? { sub: String(users.activeUsers), state: "good" as const } : noData) },
    { href: "/status/release", x: 112, y: 200, en: "Updates", bg: "Обновявания", ...updates() },
    { href: "/status/maintenance/backups", x: 112, y: 338, en: "Backups", bg: "Резервни копия", ...backups() },
    { href: "/status/control/ehr", x: 568, y: 62, en: "Hospital information system (HIS)", bg: "Болнична информационна система (БИС)", boxEn: "HIS", boxBg: "БИС", ...hospitalSystem() },
    { href: "/status/control/central", x: 568, y: 200, en: "LOSPOR Central", bg: "LOSPOR Central", ...centralBox() },
    { href: "/status/control/ai", x: 568, y: 338, en: "Mistral AI (EU)", bg: "Mistral AI (ЕС)", ...mistral() },
    { href: "/status/control/research", x: 340, y: 352, en: "Research", bg: "Изследвания", ...research() },
  ]
}

/** The appliance's own parts, drawn as dots inside the centre box. "Server" is the host: disk, certificate, clock, services, database migrations. */
function coreParts(data: DashboardData): { id: string; en: string; bg: string; state: MapState }[] {
  const byId = new Map(data.components.map(item => [item.component, item]))
  const part = (id: string) => stateOf(byId.get(id)?.status)
  const host = ["host-storage", "host-certificate", "host-clock", "host-services", "migrations"]
    .filter(id => byId.has(id)).map(part)
  return [
    { id: "web", en: "Web", bg: "Уеб", state: part("web") },
    { id: "pwa", en: "Mobile app", bg: "Мобилно приложение", state: part("pwa") },
    { id: "api", en: "API", bg: "API", state: part("api") },
    { id: "database", en: "Database", bg: "База данни", state: part("database") },
    { id: "proxy", en: "Gateway", bg: "HTTPS вход", state: part("proxy") },
    { id: "server", en: "Server", bg: "Сървър", state: host.length ? host.reduce(worse, "good") : "off" },
  ]
}

export function overviewMap(data: DashboardData, attention: readonly AttentionItem[], locale: StatusLocale, now: number): string {
  const parts = coreParts(data)
  const known = parts.filter(item => item.state !== "off")
  const worst: MapState = known.length ? known.map(item => item.state).reduce(worse, "good") : "off"
  const nodes = mapNodes(data, attention, locale, now)
  const cx = 340, cy = 196
  const wires = nodes.map((node, index) => {
    const mx = (node.x + cx) / 2 + (node.y < cy ? -30 : node.y > cy ? 30 : 0), my = (node.y + cy) / 2, d = `M${node.x} ${node.y} Q${mx} ${my} ${cx} ${cy}`
    const traffic = node.state === "good" ? `<circle class="packet" r="3.5"><animateMotion dur="${(2.2 + index * .35).toFixed(2)}s" repeatCount="indefinite" path="${d}"/></circle>` : ""
    return `<path class="wire ${node.state}" d="${d}"/>${traffic}`
  }).join("")
  const box = (node: MapNode) => `<a href="${node.href}" class="node ${node.state}"><rect x="${node.x - 94}" y="${node.y - 23}" width="188" height="46" rx="12"/><circle cx="${node.x - 79}" cy="${node.y - 6}" r="4.5"/><text x="${node.x - 69}" y="${node.y - 1}">${escapeHtml(locale === "bg" ? node.boxBg ?? node.bg : node.boxEn ?? node.en)}</text><text class="sub" x="${node.x - 69}" y="${node.y + 14}">${escapeHtml(node.short ?? node.sub)}</text><title>${escapeHtml(`${label(locale, node)}: ${node.sub}`)}</title></a>`
  const dots = parts.map((item, index) => `<circle class="${item.state}" cx="${cx - 82 + (index % 2) * 96}" cy="${cy - 10 + Math.floor(index / 2) * 22}" r="4.5"/><text class="sub" x="${cx - 72 + (index % 2) * 96}" y="${cy - 6 + Math.floor(index / 2) * 22}">${escapeHtml(label(locale, item))}</text>`).join("")
  const core = `<a href="/status/services" class="node core ${worst}"><rect x="${cx - 102}" y="${cy - 62}" width="204" height="124" rx="18"/><text x="${cx - 84}" y="${cy - 34}" class="strong">${localize(locale, "LOSPOR", "LOSPOR")}</text><g class="parts">${dots}</g></a>`
  const coreSub = known.length ? parts.filter(item => item.state === "bad" || item.state === "warn").map(item => label(locale, item)).join(", ") || localize(locale, "Server hardware and services are working", "Хардуерът и услугите на сървъра работят") : localize(locale, "no data yet", "още няма данни")
  const list = `<ul class="map-list" aria-label="${localize(locale, "The appliance and its connections", "Системата и връзките ѝ")}">${[{ href: "/status/services", en: "LOSPOR", bg: "LOSPOR", sub: coreSub, state: worst }, ...nodes].map(node => `<li><a href="${node.href}"><span class="state-dot ${node.state}" aria-hidden="true"></span><span>${escapeHtml(label(locale, node))}</span><small>${escapeHtml(node.sub)}</small></a></li>`).join("")}</ul>`
  return list + `<svg class="map" viewBox="0 0 680 400" role="group" aria-label="${localize(locale, "Map of the appliance and its connections. Each box opens its page.", "Карта на системата и връзките ѝ. Всяко поле отваря своята страница.")}">${wires}${core}${nodes.map(box).join("")}</svg>`
}

export function usageCard(data: DashboardData, locale: StatusLocale): string {
  const activity = data.snapshot?.activity
  if (!activity) return `<section class="card pad"><h2 id="dash-usage">${localize(locale, "Users online", "Онлайн потребители")}</h2><p class="empty">${localize(locale, "Not reported by this API yet.", "Още не се отчита от API.")}</p></section>`
  const days = activity.days
  const max = Math.max(4, ...days.map(day => Math.max(day.started, day.finalized)))
  const width = 300, height = 96, base = 84, step = width / Math.max(1, days.length)
  const y = (value: number) => base - value / max * (base - 6)
  const bars = days.map((day, index) => `<rect class="bar started" x="${(index * step + .5).toFixed(1)}" width="${(step / 2 - .6).toFixed(1)}" y="${y(day.started).toFixed(1)}" height="${(base - y(day.started)).toFixed(1)}" style="animation-delay:${index * 18}ms"><title>${escapeHtml(day.day)}: ${day.started}</title></rect><rect class="bar finalized" x="${(index * step + step / 2).toFixed(1)}" width="${(step / 2 - .6).toFixed(1)}" y="${y(day.finalized).toFixed(1)}" height="${(base - y(day.finalized)).toFixed(1)}" style="animation-delay:${index * 18 + 40}ms"><title>${escapeHtml(day.day)}: ${day.finalized}</title></rect>`).join("")
  return `<section class="card pad"><div class="sec-head"><h2 id="dash-usage">${localize(locale, "Users online", "Онлайн потребители")}</h2><span class="hint">${localize(locale, "active in the last 10 minutes", "активни през последните 10 минути")}</span></div>
    <div class="usage"><b class="big">${activity.activeUsers}</b><span>${localize(locale, `${activity.activeClinical} clinical · ${activity.activeResearch} research`, `${activity.activeClinical} клинични · ${activity.activeResearch} за изследвания`)}</span></div>
    <h3 class="minor">${localize(locale, "Cases per day, last 30 days", "Случаи на ден, последните 30 дни")}</h3>
    <svg class="cases" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" role="img" aria-label="${localize(locale, "Cases started and finalized per day", "Започнати и финализирани случаи на ден")}"><line x1="0" x2="${width}" y1="${base}" y2="${base}" class="axis-line"/>${bars}</svg>
    <div class="legend"><span><i class="started"></i>${localize(locale, "Started", "Започнати")}</span><span><i class="finalized"></i>${localize(locale, "Finalized", "Финализирани")}</span></div></section>`
}

export function goLiveCard(view: GoLiveView, locale: StatusLocale): string {
  const { done, total } = view.progress
  if (total > 0 && done >= total) return ""
  const next = view.nextStep
  return `<section class="card pad"><div class="sec-head"><h2 id="dash-golive">${localize(locale, "Going live", "Пускане в експлоатация")}</h2><a href="/status/go-live">${localize(locale, "Open", "Отваряне")}</a></div><div class="progress" role="img" aria-label="${done} / ${total}"><i style="width:${total ? Math.round(done / total * 100) : 0}%"></i></div><p class="hint">${localize(locale, `${done} of ${total} steps done.`, `${done} от ${total} стъпки са готови.`)}${next ? ` ${localize(locale, "Next:", "Следва:")} ${escapeHtml(localize(locale, next.en, next.bg))}` : ""}</p></section>`
}

export function verdictCard(className: string, text: string, todayCount: number, checked: string, locale: StatusLocale): string {
  const dot = className === "good" ? "good" : className === "bad" ? "bad" : className === "warn" ? "warn" : "off"
  const todo = todayCount === 0
    ? localize(locale, "Nothing to do today.", "Днес няма задачи.")
    : localize(locale, `${todayCount} thing(s) to do today.`, `Задачи за днес: ${todayCount}.`)
  return `<section class="verdict ${dot}" role="status"><span class="state-dot ${dot}" aria-hidden="true"></span><div><strong>${escapeHtml(text)}</strong><span>${escapeHtml(todo)} ${/\d/.test(checked) ? `${localize(locale, "Last check:", "Последна проверка:")} ${escapeHtml(checked)} UTC.` : localize(locale, "Not checked yet.", "Още не е проверено.")}</span></div></section>`
}

export function configureBody(audience: StatusAudience, locale: StatusLocale): string {
  return visibleGroups(audience).filter(group => !["overview", "services"].includes(group.id)).map(group => `<section class="section"><h2 class="sub">${escapeHtml(label(locale, group))}</h2><div class="tiles">${group.items.map(item => `<a class="tile" href="${item.path}"><b>${escapeHtml(label(locale, item))}</b><small>${escapeHtml(locale === "bg" ? item.descBg : item.descEn)}</small></a>`).join("")}</div></section>`).join("")
}

// ── colour and layout ────────────────────────────────────────────────────────

const LEGACY_DARK = `--ink:#ecebe4;--muted:#a6a499;--line:#36372f;--paper:#141511;--card:#1d1e1a;--good:#4cc283;--warn:#e3a54a;--bad:#ef6f78;--unknown:#9b998f;--info:#7fb0ea;--field:#24251f;--field-line:#55564c;--btn-bg:#ecebe4;--btn-fg:#141511;--error-bg:#3a1d20;--error-fg:#ffc9cd;--notice-bg:#17311f;--notice-fg:#bfeccd;--day-good:#2f8a57;--day-warn:#b07a2c;--day-bad:#b04a52;--day-off:#3d3e37;color-scheme:dark`
const SKIN_LIGHT = `--ink:#1a1f2b;--muted:#5f6779;--line:#dde2ec;--paper:#f3f5f9;--card:#ffffff;--sunk:#eef1f6;--good:#13875a;--warn:#b86e00;--bad:#cd2f3c;--unknown:#8a91a3;--info:#3a5bd9;--accent:#3a5bd9;--accent-fg:#ffffff;--good-s:#e3f4ec;--warn-s:#fbf0de;--bad-s:#fbe5e7;--off-s:#eceff5;--node:#ffffff;--wire:#c3cbdb;--glow:#e8edfb;--field:#f7f8fb;--field-line:#cfd5e2;--btn-bg:#3a5bd9;--btn-fg:#ffffff;--error-bg:#fbe5e7;--error-fg:#8a1d27;--notice-bg:#e3f4ec;--notice-fg:#0d5c3d;--day-good:#5fbf8f;--day-warn:#e7ad54;--day-bad:#e0707a;--day-off:#dde2ec`
const SKIN_DARK = `--ink:#e6eaf4;--muted:#8f97ab;--line:#232a3b;--paper:#0b0e16;--card:#121725;--sunk:#0f1320;--good:#3ddc97;--warn:#ffb547;--bad:#ff6b78;--unknown:#6f7890;--info:#8ea8ff;--accent:#8ea8ff;--accent-fg:#0b0e16;--good-s:#132a22;--warn-s:#2e2412;--bad-s:#321a20;--off-s:#1a1f2e;--node:#171e30;--wire:#2c3550;--glow:#1a2240;--field:#0f1320;--field-line:#2c3550;--btn-bg:#8ea8ff;--btn-fg:#0b0e16;--error-bg:#321a20;--error-fg:#ffc2c8;--notice-bg:#132a22;--notice-fg:#b4f0d2;--day-good:#2a9e6c;--day-warn:#b9852f;--day-bad:#b44a55;--day-off:#232a3b;color-scheme:dark`

/** Dark colours for the legacy skin, and the tokens the old fixed colours now use. */
export const THEME_STYLE = `
:root{--brand:#c77c08;--field:#fff;--field-line:#aaa89f;--btn-bg:var(--ink);--btn-fg:#fff;--error-bg:#fff0f0;--error-fg:#711b22;--notice-bg:#effaf4;--notice-fg:#185735;--day-good:#69bd8d;--day-warn:#e9b361;--day-bad:#dd747b;--day-off:#d7d5ce}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){${LEGACY_DARK};--brand:#f6ad2f}}
:root[data-theme="dark"]{${LEGACY_DARK};--brand:#f6ad2f}
input,select,textarea{background:var(--field);border-color:var(--field-line);color:var(--ink)}
button{background:var(--btn-bg);color:var(--btn-fg)}
.logout button,.language button,.preop-drag-handle{background:transparent;color:var(--ink)}
.language button[aria-pressed=true],.language-links a[aria-current=true]{background:var(--ink);color:var(--paper)}
button.danger{background:var(--bad);color:#fff}
.error{background:var(--error-bg);color:var(--error-fg)}
.notice{background:var(--notice-bg);color:var(--notice-fg)}
.day{background:var(--day-off)}.day.operational{background:var(--day-good)}.day.degraded{background:var(--day-warn)}.day.outage{background:var(--day-bad)}.day.unknown,.day.not-configured{background:var(--day-off)}
.secret-card{background:var(--card)}
.legacy-prefs{font-size:.875rem;color:var(--muted);text-decoration:none;border:1px solid var(--line);border-radius:8px;padding:.4rem .7rem}
.legacy-prefs:hover{color:var(--ink)}
.maker{display:flex;align-items:center;justify-content:center;gap:.5rem;padding:.5rem 1rem 2rem;font-size:.8rem;color:var(--muted)}
.maker-badge{display:inline-flex;background:#fff;border-radius:8px;padding:.3rem .55rem;box-shadow:0 1px 2px rgba(0,0,0,.08);outline-offset:2px}
.maker-badge img{display:block;height:22px;width:auto}
@media print{.maker{display:none}}
`

/** Display settings, loaded under every skin so legacy can always switch back. */
export const PREFS_STYLE = `
.choices{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:10px}
.choices.compact{grid-template-columns:repeat(auto-fill,minmax(170px,1fr))}
.choice{display:flex;gap:.7rem;align-items:flex-start;margin:0;font-weight:500;background:var(--card);border:1px solid var(--line);border-radius:14px;padding:.75rem .85rem;cursor:pointer}
.choice.on,.choice:has(input:checked){border-color:var(--accent,var(--info));box-shadow:0 0 0 1px var(--accent,var(--info))}
.choice input{width:auto;margin:.2rem 0 0;flex:none}
.choice small{display:block;color:var(--muted);font-size:.875rem}
.legacy-h{font-size:.875rem;color:var(--muted);margin:1rem 0 .5rem}
.about-card{display:grid;gap:.8rem;justify-items:start;background:var(--card);border:1px solid var(--line);border-radius:14px;padding:1rem 1.1rem;max-width:640px}
.about-card p{margin:0;color:var(--muted);font-size:.94rem}
.lospor-logo{display:block;width:min(320px,100%);height:auto;color:var(--ink)}
.about-maker{display:flex;align-items:center;gap:.5rem;font-size:.875rem;color:var(--muted)}
.thumb{display:grid;grid-template-columns:1fr 2fr;grid-template-rows:6px 1fr;gap:3px;width:54px;height:40px;flex:none;border:1px solid var(--line);border-radius:6px;padding:3px;background:var(--sunk,var(--paper))}
.thumb i{background:var(--line);border-radius:2px}.thumb i:first-child{grid-column:1/-1;background:var(--accent,var(--info))}
.thumb-sidebar{grid-template-columns:1fr 3fr;grid-template-rows:1fr}.thumb-sidebar i:first-child{grid-column:auto}
.thumb-inbox i:nth-child(2){background:var(--warn)}
.thumb-index{grid-template-columns:2fr 3fr;grid-template-rows:1fr}.thumb-index i:first-child{grid-column:auto;background:var(--line)}
.thumb-console{grid-template-columns:3fr 1fr}
.thumb-legacy{background:#f7f6f2;border-color:#deddd6}.thumb-legacy i:first-child{background:#252521}
`

/** Everything the five new skins share, then what sets each apart. */
export const SKIN_STYLE = `
:root[data-skin]:not([data-skin="legacy"]){${SKIN_LIGHT};font:16px/1.55 ui-rounded,"SF Pro Rounded","Segoe UI Variable Text","Segoe UI",system-ui,-apple-system,sans-serif}
@media (prefers-color-scheme:dark){:root[data-skin]:not([data-skin="legacy"]):not([data-theme="light"]){${SKIN_DARK}}}
:root[data-skin]:not([data-skin="legacy"])[data-theme="dark"]{${SKIN_DARK}}
:root:not([data-skin="legacy"]) body{background:var(--paper);color:var(--ink)}
:root:not([data-skin="legacy"]) .shell{width:min(1240px,calc(100% - 2rem))}
:root:not([data-skin="legacy"]) a{color:var(--accent)}
.skin-head{display:flex;flex-wrap:wrap;align-items:center;gap:.6rem 1rem;padding:1rem 0 .7rem}
.skin-head .brand{font-weight:780;color:var(--ink);text-decoration:none;font-size:1.05rem;margin-right:.4rem;display:inline-flex;align-items:center;gap:.45rem}
.lospor-symbol{width:1.15rem;height:2.2rem;flex:none}
.skin-title{margin:.6rem 0 .2rem}
.skin-title h1{font-size:1.45rem;letter-spacing:-.01em;margin:0}
.skin-title p{margin:.2rem 0 0;color:var(--muted);max-width:75ch}
.skin-title .crumb{font-size:.8rem;color:var(--muted);font-weight:650}
.profile{position:relative;margin-left:auto}
.profile summary{list-style:none;cursor:pointer;display:flex;align-items:center}
.profile summary::-webkit-details-marker{display:none}
.avatar{width:2.2rem;height:2.2rem;border-radius:50%;display:grid;place-items:center;background:var(--accent);color:var(--accent-fg);font-weight:750;font-size:.875rem}
.profile-menu{position:absolute;right:0;top:calc(100% + .4rem);z-index:20;min-width:240px;background:var(--card);border:1px solid var(--line);border-radius:14px;padding:.6rem;display:grid;gap:.5rem;box-shadow:0 12px 32px rgba(0,0,0,.18)}
.profile-menu .who{font-size:.875rem;color:var(--muted);padding:.2rem .3rem}
.profile-menu > a{padding:.45rem .5rem;border-radius:9px;text-decoration:none;color:var(--ink);font-weight:600}
.profile-menu > a:hover{background:var(--sunk)}
.profile-menu .language{display:flex;flex-wrap:wrap;gap:.3rem;padding:0 .3rem}
.profile-menu .logout button{width:100%}
:root:not([data-skin="legacy"]) .section{margin:1.1rem 0}
:root:not([data-skin="legacy"]) .section h2{font-size:1rem}
:root:not([data-skin="legacy"]) .card{border-radius:16px;background:var(--card);border-color:var(--line)}
:root:not([data-skin="legacy"]) .component{padding:.8rem 1rem}
:root:not([data-skin="legacy"]) .banner{color:var(--ink);background:var(--good-s);border:1px solid var(--line)}
:root:not([data-skin="legacy"]) .banner.warn{background:var(--warn-s)}:root:not([data-skin="legacy"]) .banner.bad{background:var(--bad-s)}:root:not([data-skin="legacy"]) .banner.unknown{background:var(--off-s)}
:root:not([data-skin="legacy"]) .facts{display:grid;grid-template-columns:1fr;gap:0;padding:.3rem 1rem}
:root:not([data-skin="legacy"]) .fact{border:0;border-top:1px solid var(--line);border-radius:0;padding:.55rem 0;display:grid;grid-template-columns:minmax(9rem,13rem) minmax(0,1fr);gap:1rem;overflow-wrap:anywhere}
:root:not([data-skin="legacy"]) .fact:first-child{border-top:0}
:root:not([data-skin="legacy"]) .fact b{display:block;text-transform:none;letter-spacing:0;font-size:.875rem;font-weight:600;color:var(--muted)}
@media(max-width:620px){:root:not([data-skin="legacy"]) .fact{grid-template-columns:1fr;gap:.1rem}}
:root:not([data-skin="legacy"]) button{border-radius:10px;font-weight:650}
:root:not([data-skin="legacy"]) input,:root:not([data-skin="legacy"]) select,:root:not([data-skin="legacy"]) textarea{border-radius:10px}
:root:not([data-skin="legacy"]) .history{height:1.1rem}
.pad{padding:1rem 1.1rem}
.rows{list-style:none;margin:0;padding:0}
.sec-head{display:flex;justify-content:space-between;align-items:baseline;gap:.6rem;flex-wrap:wrap;margin-bottom:.4rem}
.sec-head h2{margin:0;font-size:1rem}
.hint{color:var(--muted);font-size:.875rem}
.minor{font-size:.875rem;color:var(--muted);margin:.9rem 0 .2rem;font-weight:650}
.verdict{display:flex;gap:.8rem;align-items:flex-start;background:var(--card);border:1px solid var(--line);border-radius:16px;padding:.9rem 1.1rem;margin:.6rem 0 1rem}
.verdict strong{display:block;font-size:1.08rem}
.verdict span{color:var(--muted);font-size:.94rem}
.state-dot{width:.75rem;height:.75rem;border-radius:50%;margin-top:.45rem;flex:none;background:var(--unknown)}
.state-dot.good{background:var(--good);box-shadow:0 0 0 4px var(--good-s)}.state-dot.warn{background:var(--warn);box-shadow:0 0 0 4px var(--warn-s)}.state-dot.bad{background:var(--bad);box-shadow:0 0 0 4px var(--bad-s)}
.overview{margin-top:14px;display:grid;grid-template-columns:minmax(0,1.55fr) minmax(300px,1fr);gap:14px;align-items:start}
.overview > .stack{display:grid;gap:14px}
@media(max-width:900px){.overview{grid-template-columns:1fr}}
.map{display:block;width:100%;height:auto}
.map .wire{fill:none;stroke:var(--wire);stroke-width:2}
.map .wire.warn{stroke:var(--warn);stroke-dasharray:6 5}.map .wire.bad{stroke:var(--bad);stroke-dasharray:6 5}.map .wire.off{stroke-dasharray:2 6}
.map .packet{fill:var(--good)}
.map .node rect{fill:var(--node);stroke:var(--line);stroke-width:1.5}
.map .node:hover rect,.map .node:focus rect{stroke:var(--accent);stroke-width:2}
.map .node.core rect{fill:var(--glow);stroke:var(--accent)}
.map .node text{fill:var(--ink);font-size:12.5px;font-family:inherit}
.map .node .sub{fill:var(--muted);font-size:10.5px}.map .node .strong{font-weight:700}
.map .node circle,.map circle.good{fill:var(--good)}.map .node.warn > circle,.map circle.warn{fill:var(--warn)}.map .node.bad > circle,.map circle.bad{fill:var(--bad)}.map .node.off > circle,.map circle.off{fill:var(--unknown)}
.usage{display:flex;align-items:flex-end;gap:1rem;flex-wrap:wrap}
.usage .big{font-size:2.6rem;line-height:1;font-variant-numeric:tabular-nums}
.usage span{color:var(--muted);font-size:.875rem}
.cases{display:block;width:100%;height:96px}
.cases .axis-line{stroke:var(--line)}
.cases .bar{transform-box:fill-box;transform-origin:50% 100%;animation:grow .7s cubic-bezier(.2,.8,.2,1) both}
.cases .started,.legend .started{fill:var(--accent);background:var(--accent)}.cases .finalized,.legend .finalized{fill:var(--good);background:var(--good)}
.legend{display:flex;gap:1rem;font-size:.8rem;color:var(--muted);margin-top:.3rem}
.legend i{display:inline-block;width:.6rem;height:.6rem;border-radius:2px;margin-right:.3rem}
.todo{list-style:none;margin:0;padding:0}
.todo li{display:grid;grid-template-columns:4.2rem minmax(0,1fr) auto;gap:.3rem .7rem;align-items:center;padding:.55rem 0;border-top:1px solid var(--line);font-size:.94rem}
.todo li:first-child{border-top:0}
.todo .lv{font-size:.8rem;font-weight:750;letter-spacing:.06em;text-transform:uppercase;color:var(--muted)}
.todo .lv-now .lv{color:var(--bad)}.todo .lv-today .lv{color:var(--warn)}.todo .lv-soon .lv{color:var(--info)}
@media(max-width:620px){.todo li{grid-template-columns:4.2rem minmax(0,1fr)}.todo .btn{grid-column:2;justify-self:start}}
.btn{display:inline-flex;align-items:center;border:1px solid var(--line);background:var(--card);color:var(--ink);border-radius:10px;padding:.32rem .7rem;font-size:.875rem;font-weight:650;text-decoration:none;white-space:nowrap}
.btn:hover{border-color:var(--accent)}
.progress{height:8px;border-radius:999px;background:var(--sunk);overflow:hidden;margin:.4rem 0}
.progress i{display:block;height:100%;background:var(--good);border-radius:999px}
.range{display:inline-flex;gap:2px;border-radius:999px;padding:2px;background:var(--sunk);border:1px solid var(--line)}
.range a{padding:.15rem .65rem;border-radius:999px;font-size:.875rem;color:var(--muted);text-decoration:none}
.range a[aria-current=page]{background:var(--card);color:var(--ink);font-weight:650}
.avail{display:grid;gap:.6rem}
.avail-name{display:flex;justify-content:space-between;gap:.6rem;font-size:.875rem}
.avail-name b{font-variant-numeric:tabular-nums}
.strip{display:grid;grid-template-columns:repeat(var(--n),minmax(0,1fr));gap:1px;height:16px;border-radius:6px;overflow:hidden;position:relative}
.strip i{background:var(--day-good)}.strip i.warn{background:var(--day-warn)}.strip i.bad{background:var(--day-bad)}.strip i.off{background:var(--day-off)}
.strip::after{content:"";position:absolute;inset:0;background:var(--card);transform-origin:100% 50%;animation:sweep 1s cubic-bezier(.5,0,.2,1) both}
.axis{display:flex;justify-content:space-between;font-size:.8rem;color:var(--muted)}
.tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:10px}
.tile{display:grid;gap:.15rem;text-decoration:none;color:var(--ink)!important;background:var(--card);border:1px solid var(--line);border-radius:14px;padding:.8rem .95rem}
.tile:hover{border-color:var(--accent)}
.tile small{color:var(--muted)}
.chips{display:flex;flex-wrap:wrap;gap:.4rem;margin:.1rem 0 .2rem}
.chips a{border:1px solid var(--line);background:var(--card);border-radius:999px;padding:.25rem .8rem;font-size:.875rem;text-decoration:none;color:var(--ink)}
.chips a[aria-current=page]{border-color:var(--accent);color:var(--accent);background:var(--glow);font-weight:650}
/* The modern skins already title the page; a section heading that repeats it is hidden, and the preoperative form's tabs are chips like the page's own. */
:root:not([data-skin="legacy"]) .skin-dup{display:none}
:root:not([data-skin="legacy"]) .preop-tabs{display:flex;flex-wrap:wrap;gap:.4rem;margin:.1rem 0 .9rem;padding:0;border:0;background:none}
:root:not([data-skin="legacy"]) .preop-tabs a{border:1px solid var(--line);background:var(--card);border-radius:999px;padding:.25rem .8rem;font-size:.875rem;text-decoration:none;color:var(--ink);min-height:0;flex:none;box-shadow:none}
:root:not([data-skin="legacy"]) .preop-tabs a[aria-current=page]{border-width:1px;box-shadow:none;border-color:var(--accent);color:var(--accent);background:var(--glow);font-weight:650}
@keyframes grow{from{transform:scaleY(0)}}
@keyframes sweep{to{transform:scaleX(0)}}
@media(prefers-reduced-motion:reduce){.cases .bar,.strip::after{animation:none}.strip::after{display:none}.map .packet{display:none}}

@media (max-width:760px),(pointer:coarse){:root[data-skin]:not([data-skin="legacy"]){font-size:17px}}
/* The pre-1.5.4 building blocks, at the new skins' reading size. */
:root:not([data-skin="legacy"]) .component-detail{font-size:.92rem}
:root:not([data-skin="legacy"]) .pill{font-size:.8rem}
:root:not([data-skin="legacy"]) .timeline time,:root:not([data-skin="legacy"]) .foot,:root:not([data-skin="legacy"]) .subbrand{font-size:.875rem}
:root:not([data-skin="legacy"]) .history-caption,:root:not([data-skin="legacy"]) .language-label{font-size:.8rem}
:root:not([data-skin="legacy"]) .state{font-size:.94rem}
:root:not([data-skin="legacy"]) .timeline li{padding:.85rem 1rem}
/* Touch screens: every control at least 44px high. */
@media (pointer:coarse){
  :root:not([data-skin="legacy"]) .tabs a,:root:not([data-skin="legacy"]) .chips a,:root:not([data-skin="legacy"]) .range a,:root:not([data-skin="legacy"]) .nav-item,:root:not([data-skin="legacy"]) .menu summary,:root:not([data-skin="legacy"]) .menu-top,:root:not([data-skin="legacy"]) .menu-list a,:root:not([data-skin="legacy"]) .btn,:root:not([data-skin="legacy"]) .profile-menu > a,:root:not([data-skin="legacy"]) .tile{min-height:44px;display:inline-flex;align-items:center}
  :root:not([data-skin="legacy"]) .nav-item,:root:not([data-skin="legacy"]) .menu-list a,:root:not([data-skin="legacy"]) .profile-menu > a{display:flex}
  :root:not([data-skin="legacy"]) .nav-item:has(small),:root:not([data-skin="legacy"]) .tile{flex-direction:column;align-items:flex-start;justify-content:center}
  :root:not([data-skin="legacy"]) button,:root:not([data-skin="legacy"]) select,:root:not([data-skin="legacy"]) input:not([type=radio]):not([type=checkbox]){min-height:44px}
  :root:not([data-skin="legacy"]) .avatar{width:44px;height:44px}
  :root:not([data-skin="legacy"]) .step-action a,:root:not([data-skin="legacy"]) .sec-head a,:root:not([data-skin="legacy"]) .admin-action summary{display:inline-flex;align-items:center;min-height:44px}
  :root:not([data-skin="legacy"]) .choice{min-height:52px}
  :root:not([data-skin="legacy"]) .choice input,:root:not([data-skin="legacy"]) .check input{width:22px;height:22px}
}
/* The map's labels are drawn to scale; on a phone it becomes a list. */
.map-list{display:none;list-style:none;margin:0;padding:0}
.map-list li{border-top:1px solid var(--line)}
.map-list li:first-child{border-top:0}
.map-list a{display:grid;grid-template-columns:auto minmax(0,1fr);gap:.1rem .7rem;align-items:center;padding:.7rem .2rem;min-height:44px;text-decoration:none;color:var(--ink)}
.map-list .state-dot{margin-top:0}
.map-list small{grid-column:2;color:var(--muted);font-size:.875rem}
@media (max-width:620px){.map{display:none}.map-list{display:block}}
/* map hub */
@media (max-width:760px){
  .chips{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none}
  .chips a{flex:none;white-space:nowrap}
}
/* The profile button stays top right on every screen. Up to 1100px the tabs
   or menus take their own row under the brand; wider, they share its row and
   the tabs scroll rather than wrap if they still do not fit. Menus never
   scroll, since their lists would be clipped. */
.skin-head .brand{white-space:nowrap}
.skin-head .tabs{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;-webkit-overflow-scrolling:touch}
.skin-head .tabs::-webkit-scrollbar{display:none}
.skin-head .tabs a{flex:none;white-space:nowrap}
@media (min-width:1101px){.skin-head:has(> .tabs){flex-wrap:nowrap}.skin-head .tabs{min-width:0}}
@media (max-width:1100px){.skin-head .tabs,.skin-head .menus{order:3;width:100%}.skin-head .profile{order:2}}
.tabs{display:flex;flex-wrap:wrap;gap:4px;background:var(--card);border:1px solid var(--line);border-radius:999px;padding:3px}
.tabs a{border-radius:999px;padding:.28rem .85rem;font-size:.94rem;text-decoration:none;color:var(--muted)}
.tabs a[aria-current=page]{background:var(--accent);color:var(--accent-fg);font-weight:650}

/* sidebar, inbox, index: navigation on the left */
:root[data-skin="sidebar"] .shell:has(> .skin-nav),:root[data-skin="inbox"] .shell:has(> .skin-nav),:root[data-skin="index"] .shell:has(> .skin-nav){display:grid;grid-template-columns:250px minmax(0,1fr);column-gap:22px;grid-template-areas:"head head" "nav chips" "nav title" "nav main" "nav foot";align-items:start}
.shell > .skin-head{grid-area:head}.shell > .skin-nav{grid-area:nav}.shell > .chips{grid-area:chips}.shell > .skin-title{grid-area:title}.shell > main{grid-area:main;min-width:0}.shell > .foot{grid-area:foot}
.skin-nav{position:sticky;top:.8rem;display:grid;gap:2px;background:var(--card);border:1px solid var(--line);border-radius:16px;padding:.6rem;max-height:calc(100vh - 1.6rem);overflow:auto}
.nav-group{font-size:.8rem;letter-spacing:.08em;text-transform:uppercase;color:var(--muted);font-weight:700;padding:.7rem .5rem .2rem}
.nav-item{display:block;padding:.4rem .55rem;border-radius:9px;text-decoration:none;color:var(--ink)!important;font-size:.94rem}
.nav-item:hover{background:var(--sunk)}
.nav-item[aria-current=page]{background:var(--glow);color:var(--accent)!important;font-weight:650}
.nav-item small{display:block;color:var(--muted);font-size:.875rem;font-weight:400}
.rail .nav-item{padding:.6rem .7rem}
.index .search input{margin:0 0 .3rem;font-size:.94rem;padding:.5rem .7rem}
@media(max-width:860px){:root[data-skin="sidebar"] .shell:has(> .skin-nav),:root[data-skin="inbox"] .shell:has(> .skin-nav),:root[data-skin="index"] .shell:has(> .skin-nav){grid-template-columns:1fr;grid-template-areas:"head" "nav" "chips" "title" "main" "foot"}.skin-nav{position:static;max-height:none}}

/* sidebar: one menu down the left side */
:root[data-skin="sidebar"] .shell{width:auto;max-width:1240px;margin:0 0 0 268px;padding:0 2rem}
.side-nav{position:fixed;inset:0 auto 0 0;width:268px;overflow:auto;z-index:15;background:var(--card);border-right:1px solid var(--line);padding:.9rem .75rem 1.5rem;display:flex;flex-direction:column;gap:.5rem}
.side-nav .brand{padding:0 .4rem}
.side-nav .site-search{flex:none;max-width:none;margin:.2rem 0 .4rem}
.side-list{display:flex;flex-direction:column;gap:1px}
.side-group{font-size:.72rem;letter-spacing:.07em;text-transform:uppercase;color:var(--muted);font-weight:700;padding:.95rem .6rem .3rem}
.side-item{display:flex;align-items:center;gap:.6rem;padding:.42rem .6rem;border-radius:8px;text-decoration:none;color:var(--ink)!important;font-size:.93rem;line-height:1.3}
.side-item:hover{background:var(--sunk)}
.side-item.on{background:var(--glow);color:var(--accent)!important;font-weight:650}
.nav-ico{width:18px;height:18px;flex:none;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
.side-sub{display:grid;margin:.15rem 0 .35rem 1.55rem;border-left:1px solid var(--line)}
.side-sub a{padding:.3rem .75rem;margin-left:-1px;border-left:2px solid transparent;font-size:.88rem;color:var(--muted)!important;text-decoration:none}
.side-sub a:hover{color:var(--ink)!important}
.side-sub a[aria-current=page]{border-left-color:var(--accent);color:var(--accent)!important;font-weight:650}
.side-nav .brand{display:inline-flex;align-items:center;gap:.5rem;font-weight:780;font-size:1.05rem;color:var(--ink);text-decoration:none;white-space:nowrap}
/* The open page's tabs are in the menu, so the page does not repeat them (a narrow screen keeps them: its menu is folded). */
@media(min-width:861px){:root[data-skin="sidebar"] :is(.subnav.preop-tabs,.subnav.quick-login-tabs){display:none}}
/* Beside a menu the dashboard is narrower: a to-do's button goes under its text. */
:root[data-skin="sidebar"] .todo li{grid-template-columns:4.2rem minmax(0,1fr)}
:root[data-skin="sidebar"] .todo li .btn{grid-column:2;justify-self:start}
.side-secs{display:grid;margin:.05rem 0 .35rem 1.55rem;border-left:1px dashed var(--line)}
.side-sub .side-secs{margin-left:.9rem}
.side-sec{padding:.22rem .7rem;margin-left:-1px;border-left:2px solid transparent;font-size:.84rem;line-height:1.3;color:var(--muted)!important;text-decoration:none}
.side-sec:hover{color:var(--ink)!important}
.side-sec[aria-current]{border-left-color:var(--accent);color:var(--ink)!important;font-weight:600}
:root[data-skin="sidebar"] .maker{margin-left:268px}
:root[data-skin="sidebar"] main :is(input:not([type=checkbox]):not([type=radio]):not([type=file]):not(.ind-number),select:not(.ind-inline select)){display:block;max-width:34rem}
:root[data-skin="sidebar"] main .form-grid :is(input,select){max-width:none}
:root[data-skin="sidebar"] main .ind-inline select{max-width:14rem}
.action-facts{margin:.3rem 0 .7rem}
.action-facts > summary{cursor:pointer;color:var(--muted);font-size:.9rem}
.action-facts[open] > summary{margin-bottom:.3rem}
.side-toggle{position:absolute;opacity:0;pointer-events:none}
.side-toggle-label{display:none}
.side-head{justify-content:flex-end;min-height:3.2rem;border-bottom:1px solid var(--line)}
@media(max-width:860px){
:root[data-skin="sidebar"] .shell{margin:0 auto;padding:0 1rem}
:root[data-skin="sidebar"] .maker{margin-left:0}
.side-nav{position:sticky;top:0;width:auto;max-height:100vh;margin:0 -1rem;border-right:0;border-bottom:1px solid var(--line);flex-direction:row;flex-wrap:wrap;align-items:center;padding:.6rem 1rem}
.side-toggle-label{display:inline-block;margin:0 0 0 auto;padding:.4rem .9rem;border:1px solid var(--line);border-radius:9px;font-weight:650;cursor:pointer}
.side-toggle:focus-visible + .side-toggle-label{outline:2px solid var(--accent)}
.side-list{display:none;flex-basis:100%;max-height:75vh;overflow:auto}
.side-toggle:checked ~ .side-list{display:flex}
.side-head{position:absolute;top:.55rem;right:7rem;border:0;min-height:0;padding:0;z-index:16}
}

/* console */
:root[data-skin="console"] .shell{width:min(1400px,calc(100% - 2rem))}
:root[data-skin="console"] .skin-head{border-bottom:1px solid var(--line)}
.menus{display:flex;flex-wrap:wrap;gap:2px;align-items:center}
.menu{position:relative}
.menu summary,.menu-top{list-style:none;cursor:pointer;padding:.38rem .7rem;border-radius:8px;font-size:.94rem;color:var(--ink);text-decoration:none;display:inline-block}
.menu summary::-webkit-details-marker{display:none}
.menu summary::after{content:" ▾";color:var(--muted)}
.menu summary.on,.menu-top[aria-current=page]{background:var(--card);box-shadow:0 1px 3px rgba(0,0,0,.12);font-weight:650}
.menu-list{position:absolute;top:100%;left:0;z-index:20;background:var(--card);border:1px solid var(--line);border-radius:12px;padding:.35rem;min-width:240px;display:grid;box-shadow:0 10px 30px rgba(0,0,0,.18)}
.menu-list a{padding:.42rem .6rem;border-radius:8px;text-decoration:none;color:var(--ink)}
.menu-list a:hover{background:var(--sunk)}.menu-list a[aria-current=page]{color:var(--accent);font-weight:650}
:root[data-skin="console"] .component{padding:.55rem .8rem}
:root[data-skin="console"] .section{margin:.8rem 0}
@media print{.skin-head,.skin-nav,.side-nav,.chips,.profile{display:none!important}:root[data-skin="sidebar"] .shell{margin:0;padding:0}}
`
