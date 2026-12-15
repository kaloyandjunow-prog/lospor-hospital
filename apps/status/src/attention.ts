import type { GoLiveView } from "./go-live.js"
import type { HostOsSignal } from "./host-os.js"
import { networkListsState, type MaintenanceAgentSignal, type OffhostSignal, type SiteConfigSignal } from "./maintenance.js"
import { CENTRAL_WAIT_WARN_MS, EHR_QUIET_BAD_MS, EHR_QUIET_WARN_MS, NEW_ADMINISTRATOR_NOTICE_MS } from "./thresholds.js"
import { failedResearchExports } from "./snapshot.js"
import type { ApplianceSnapshot, ComponentView } from "./types.js"

// "Needs attention today": the checks Status already makes, turned into things
// to do. A component row says what is true; an item here says what a person
// should do about it, how soon, and where. Nothing is stored: the list is
// recomputed from current observations on every view, so it cannot go stale.

export type AttentionLevel = "now" | "today" | "soon" | "note"

export type AttentionItem = {
  id: string
  level: AttentionLevel
  en: string
  bg: string
  href: string
  actionEn: string
  actionBg: string
}

const DAY_MS = 24 * 60 * 60_000
const LEVEL_ORDER: Record<AttentionLevel, number> = { now: 0, today: 1, soon: 2, note: 3 }

// Every button opens the page where the problem is shown or fixed, never the
// dashboard it is already on (1.23.0). site-map.test.ts checks each address.
const CHECKS = "/status/services#svc-checks"
const SERVER = "/status/maintenance/host-os"
const BACKUPS = "/status/maintenance/backups"
const OFFHOST = "/status/maintenance/backups#maintenance-offhost"
const ESCROW = "/status/maintenance/escrow"
const SITE_SETTINGS = "/status/maintenance/support#maintenance-settings"
const ADVANCED = "/status/maintenance/support#maintenance-advanced"

export function attentionItems(input: {
  components: readonly ComponentView[]
  maintenance: MaintenanceAgentSignal | null
  offhost: OffhostSignal | null
  hostOs: HostOsSignal | null
  siteConfig: SiteConfigSignal | null
  goLive: GoLiveView | null
  /** When a secrets escrow copy was last downloaded from Status, if ever. */
  escrowDownloadedAt?: number | null
  /** The appliance snapshot, for the connections the overview map draws (1.5.6). */
  snapshot?: ApplianceSnapshot | null
  now: number
}): AttentionItem[] {
  const byComponent = new Map(input.components.map(component => [component.component, component]))
  const code = (component: string) => byComponent.get(component)?.code
  const status = (component: string) => byComponent.get(component)?.status
  const items: AttentionItem[] = []
  const add = (item: AttentionItem) => { if (!items.some(existing => existing.id === item.id)) items.push(item) }

  if (status("host-activation-lock") === "outage" || code("host-restore-lock") === "HOST_RESTORE_LOCK_INVALID") {
    add({ id: "recovery", level: "now", en: "An update or restore stopped part way. Nothing else should be changed until Hospital IT has looked.", bg: "Обновяване или възстановяване спря по средата. Не променяйте нищо друго, докато ИТ отделът не провери.", href: "/status/services", actionEn: "Hospital IT: sudo losporctl status", actionBg: "ИТ отдел: sudo losporctl status" })
  }
  if (input.maintenance?.phase === "needs-operator") {
    add({ id: "maintenance-stopped", level: "now", en: "A maintenance operation stopped and needs Hospital IT at the console.", bg: "Операция по поддръжка спря и ИТ отделът трябва да провери конзолата.", href: SERVER, actionEn: "See Maintenance", actionBg: "Вижте „Поддръжка“" })
  }
  if (input.components.some(component => component.group === "clinical" && component.status === "outage")
    || status("host-services") === "outage") {
    add({ id: "services-down", level: "now", en: "Some appliance services are not running.", bg: "Някои услуги на системата не работят.", href: CHECKS, actionEn: "Hospital IT: sudo losporctl status", actionBg: "ИТ отдел: sudo losporctl status" })
  }
  if (code("host-storage") === "HOST_STORAGE_CRITICAL") {
    add({ id: "disk", level: "now", en: "The server is almost out of disk space. Backups and updates will stop.", bg: "На сървъра почти няма свободно място. Резервните копия и обновяванията ще спрат.", href: CHECKS, actionEn: "Hospital IT: free space or add disk", actionBg: "ИТ отдел: освободете място или добавете диск" })
  } else if (code("host-storage") === "HOST_STORAGE_LOW") {
    add({ id: "disk", level: "soon", en: "Disk space on the server is getting low.", bg: "Свободното място на сървъра намалява.", href: CHECKS, actionEn: "Hospital IT: plan more disk", actionBg: "ИТ отдел: предвидете още дисково пространство" })
  }
  const certificate = code("host-certificate")
  if (certificate === "HOST_CERTIFICATE_EXPIRED" || certificate === "HOST_CERTIFICATE_MISSING") {
    add({ id: "certificate", level: "now", en: "The HTTPS certificate has expired or is missing. Browsers and phones will refuse the site.", bg: "HTTPS сертификатът е изтекъл или липсва. Браузърите и телефоните няма да отварят сайта.", href: CHECKS, actionEn: "Hospital IT: sudo losporctl config certificate", actionBg: "ИТ отдел: sudo losporctl config certificate" })
  } else if (certificate === "HOST_CERTIFICATE_TEMPORARY") {
    add({ id: "certificate", level: "today", en: "The HTTPS certificate is the temporary one: every device warns and phones cannot install the app.", bg: "HTTPS сертификатът е временният: всяко устройство предупреждава и телефоните не могат да инсталират приложението.", href: CHECKS, actionEn: "Hospital IT: sudo losporctl config certificate operator FULLCHAIN KEY CA", actionBg: "ИТ отдел: sudo losporctl config certificate operator FULLCHAIN KEY CA" })
  } else if (certificate === "HOST_CERTIFICATE_EXPIRING") {
    add({ id: "certificate", level: "soon", en: "The HTTPS certificate expires within 30 days.", bg: "HTTPS сертификатът изтича до 30 дни.", href: CHECKS, actionEn: "Hospital IT: renew it", actionBg: "ИТ отдел: подновете го" })
  }
  if (status("host-backup") === "outage" || status("backup") === "outage") {
    add({ id: "backup", level: "today", en: "Backups have stopped or cannot be verified.", bg: "Резервните копия са спрели или не могат да бъдат проверени.", href: BACKUPS, actionEn: "Back up now", actionBg: "Резервно копие сега" })
  }
  if (code("host-clock") === "HOST_CLOCK_UNSYNCHRONIZED") {
    add({ id: "clock", level: "today", en: "The server clock is not synchronized. Record times and certificates depend on it.", bg: "Часовникът на сървъра не е сверен. От него зависят часовете в записите и сертификатите.", href: "/status/maintenance/clock", actionEn: "Hospital IT: check time synchronization", actionBg: "ИТ отдел: проверете откъде сървърът взема часа" })
  }
  const offhost = code("offhost-backup")
  if (offhost === "OFFHOST_BACKUP_NOT_CONFIGURED") {
    add({ id: "offhost", level: "note", en: "LOSPOR does not copy backups off this server. That is fine if the hospital backs up the whole VM; otherwise set up copies kept elsewhere.", bg: "LOSPOR не копира резервните копия извън този сървър. Това е наред, ако болницата прави резервно копие на цялата виртуална машина; иначе настройте копиране извън сървъра.", href: OFFHOST, actionEn: "Set up copies", actionBg: "Настройване на копиране" })
  } else if (offhost && !["OFFHOST_BACKUP_ACKNOWLEDGED", "OFFHOST_BACKUP_PENDING"].includes(offhost)) {
    add({ id: "offhost", level: "today", en: "Copies kept elsewhere are late or failing.", bg: "Копирането извън сървъра закъснява или не успява.", href: OFFHOST, actionEn: "Test the connection", actionBg: "Проверка на връзката" })
  }
  const escrow = code("key-escrow")
  if (escrow === "KEY_ESCROW_STALE" || escrow === "KEY_ESCROW_EVIDENCE_INVALID") {
    add({ id: "escrow", level: "today", en: "The escrowed installation secrets no longer match the keys in use. Escrow them again.", bg: "Съхраненото копие на ключовете и паролите вече не съответства на използваните ключове. Направете ново копие.", href: ESCROW, actionEn: "Create a new escrow copy", actionBg: "Създаване на ново копие на ключовете и паролите" })
  } else if (escrow === "KEY_ESCROW_MISSING") {
    add({ id: "escrow", level: "soon", en: "The installation secrets have not been escrowed off the server.", bg: "Ключовете и паролите на инсталацията не са копирани извън сървъра.", href: ESCROW, actionEn: "Create the escrow copy", actionBg: "Създаване на копие" })
  }
  // Every secret left the appliance in that file. Shown for a week, so a copy
  // nobody expected is noticed by whoever opens Status next.
  if (input.escrowDownloadedAt != null && input.now - input.escrowDownloadedAt <= 7 * DAY_MS) {
    add({ id: "escrow-downloaded", level: "note", en: `A secrets escrow copy was downloaded from Status on ${new Date(input.escrowDownloadedAt).toISOString().slice(0, 16).replace("T", " ")} UTC. If nobody at the hospital expected it, treat it as a security incident.`, bg: `Копие на ключовете и паролите е изтеглено от Status на ${new Date(input.escrowDownloadedAt).toISOString().slice(0, 16).replace("T", " ")} UTC. Ако никой в болницата не го е очаквал, третирайте го като инцидент със сигурността.`, href: ESCROW, actionEn: "See Secrets escrow", actionBg: "Вижте „Копие на ключовете и паролите“" })
  }
  if (status("host-update-agent") === "degraded" || status("update-agent") === "outage" || status("update-agent") === "degraded") {
    add({ id: "agent", level: "today", en: "The host maintenance agent is not working, so updates and Maintenance requests will not run.", bg: "Услугата за поддръжка на сървъра не работи, затова обновяванията и заявките от „Поддръжка“ няма да се изпълняват.", href: SERVER, actionEn: "See Server", actionBg: "Вижте „Сървър“" })
  }
  for (const component of ["retention", "case-close"] as const) {
    if (status(component) === "outage") {
      add({ id: component, level: "today", en: component === "retention" ? "The daily data-retention purge is failing or overdue." : "Cases are not being closed automatically.", bg: component === "retention" ? "Ежедневното изтриване на данни с изтекъл срок за съхранение не успява или закъснява." : "Случаите не се приключват автоматично.", href: CHECKS, actionEn: "Hospital IT: sudo losporctl status", actionBg: "ИТ отдел: sudo losporctl status" })
    }
  }
  const update = code("appliance-update")
  if (update === "UPDATE_AVAILABLE" || update === "UPDATE_DOWNLOADED_READY_TO_APPLY") {
    add({ id: "release", level: "soon", en: "A new LOSPOR release is available.", bg: "Налична е нова версия на LOSPOR.", href: "/status/release", actionEn: "See Updates", actionBg: "Вижте „Обновявания“" })
  }

  const hostOs = input.hostOs
  const os = code("host-os")
  const osHref = SERVER
  if (os === "HOST_OS_UNSUPPORTED") {
    add({ id: "os-support", level: "today", en: "This Ubuntu release no longer receives security fixes. Plan a move to a supported release.", bg: "Тази версия на Ubuntu вече не получава поправки за сигурност. Планирайте преминаване към поддържана версия.", href: osHref, actionEn: "See Ubuntu", actionBg: "Вижте Ubuntu" })
  } else if (os === "HOST_OS_SUPPORT_ENDING") {
    add({ id: "os-support", level: "soon", en: "Standard support for this Ubuntu release ends within six months.", bg: "Стандартната поддръжка на тази версия на Ubuntu приключва до шест месеца.", href: osHref, actionEn: "See Ubuntu", actionBg: "Вижте Ubuntu" })
  }
  if (os === "HOST_OS_AUTOMATIC_UPDATES_OFF" || os === "HOST_OS_AUTOMATIC_UPDATES_FAILED") {
    add({ id: "os-automatic", level: "today", en: "Ubuntu's automatic security updates are off or failing.", bg: "Автоматичните обновявания за сигурност на Ubuntu са изключени или не успяват.", href: osHref, actionEn: "Install security updates now", actionBg: "Инсталиране на обновяванията сега" })
  }
  if (os === "HOST_OS_SECURITY_UPDATES_PENDING") {
    add({ id: "os-updates", level: "today", en: `${hostOs?.securityUpdates ?? "Some"} Ubuntu security updates are waiting.`, bg: `Чакат ${hostOs?.securityUpdates ?? "няколко"} обновявания за сигурност на Ubuntu.`, href: osHref, actionEn: "Install security updates now", actionBg: "Инсталиране на обновяванията сега" })
  }
  if (hostOs?.rebootRequired && os !== "HOST_OS_REBOOT_SCHEDULED") {
    const since = hostOs.rebootRequiredSince ? input.now - Date.parse(hostOs.rebootRequiredSince) : 0
    add({ id: "os-reboot", level: since > 7 * DAY_MS ? "today" : "soon", en: "Ubuntu needs a server restart to finish installing updates.", bg: "Ubuntu трябва да рестартира сървъра, за да завърши обновяванията.", href: osHref, actionEn: "Restart the server", actionBg: "Рестартиране на сървъра" })
  }
  if (hostOs?.dockerUpdates) {
    add({ id: "os-docker", level: "note", en: "Docker has updates. They restart every service, so Hospital IT installs them in the maintenance window.", bg: "Има обновявания за Docker. Те рестартират всички услуги, затова ИТ отделът ги инсталира в прозореца за поддръжка.", href: osHref, actionEn: "Hospital IT: sudo losporctl host upgrade", actionBg: "ИТ отдел: sudo losporctl host upgrade" })
  }

  // Restore drills: evidence from Status or from the off-host copy. The
  // go-live sign-off counts a drill for 92 days, so this asks at the same age.
  const drills = [...(input.maintenance?.drills ?? []), ...(input.offhost?.drills ?? [])]
    .sort((left, right) => Date.parse(left.completedAt) - Date.parse(right.completedAt))
  const latest = drills.at(-1)
  if (latest?.result === "failed") {
    add({ id: "drill", level: "today", en: "The last restore drill failed: that backup could not be restored.", bg: "Последното пробно възстановяване не успя: резервното копие не можа да бъде възстановено.", href: BACKUPS, actionEn: "Take a backup and drill again", actionBg: "Направете резервно копие и опитайте отново" })
  } else if (!latest || input.now - Date.parse(latest.completedAt) > 92 * DAY_MS) {
    add({ id: "drill", level: "soon", en: latest ? "No restore drill in the last three months." : "No restore drill has been run from Status yet.", bg: latest ? "Няма пробно възстановяване през последните три месеца." : "Още няма пробно възстановяване, пуснато от Status.", href: BACKUPS, actionEn: "Run a restore drill", actionBg: "Пробно възстановяване" })
  }

  if (input.goLive?.state === "GO_LIVE_BLOCKED") {
    const remaining = input.goLive.checks.filter(check => !check.satisfied).length
      + input.goLive.signoffs.filter(signoff => !signoff.satisfied).length
    add({ id: "go-live", level: "note", en: `${remaining} go-live item(s) remain before clinical use.`, bg: `Остават ${remaining} стъпки преди клинична употреба.`, href: "/status/go-live", actionEn: "See Go-live", actionBg: "Вижте „Пускане в работа“" })
  }
  const networks = networkListsState(input.siteConfig)
  if (networks?.statusOpenToAllPrivate) {
    add({ id: "status-networks", level: "today", en: "Status can be opened from every internal hospital network. Limit it to the IT management networks.", bg: "Status може да се отвори от всяка вътрешна мрежа на болницата. Ограничете го до мрежите за ИТ управление.", href: SITE_SETTINGS, actionEn: "Set the Status networks", actionBg: "Задайте мрежите за Status" })
  }
  if (networks?.researchClosed) {
    add({ id: "research-networks", level: "soon", en: "The Research website is closed to every network until its networks are set.", bg: "Сайтът за изследвания е затворен за всички мрежи, докато не се зададат мрежите му.", href: SITE_SETTINGS, actionEn: "Set the Research networks", actionBg: "Задайте мрежите за изследвания" })
  }
  const overridden = Object.values(input.siteConfig?.advanced ?? {}).filter(setting => setting.overridden).length
  if (overridden > 0) {
    add({ id: "advanced", level: "note", en: `${overridden} advanced setting(s) differ from the defaults on this appliance.`, bg: `Разширени настройки, различни от стойностите по подразбиране: ${overridden}.`, href: ADVANCED, actionEn: "See Advanced settings", actionBg: "Вижте „Разширени настройки“" })
  }

  connectionItems(input.snapshot ?? null, byComponent, input.now).forEach(add)

  return items.sort((left, right) => LEVEL_ORDER[left.level] - LEVEL_ORDER[right.level])
}

const HOUR_MS = 60 * 60_000
const quietFor = (ms: number): [string, string] => ms < 48 * HOUR_MS
  ? [`${Math.round(ms / HOUR_MS)} hours`, `${Math.round(ms / HOUR_MS)} часа`]
  : [`${Math.round(ms / DAY_MS)} days`, `${Math.round(ms / DAY_MS)} дни`]

/**
 * The connections the overview map draws (1.5.6). Each box that is amber or
 * red there has its item here, at the same thresholds, so the map never shows
 * a colour the to-do list cannot explain.
 */
function connectionItems(
  snapshot: ApplianceSnapshot | null,
  byComponent: ReadonlyMap<string, ComponentView>,
  now: number,
): AttentionItem[] {
  const items: AttentionItem[] = []
  const ehr = snapshot?.integrations?.ehr
  if (ehr?.configured) {
    const quiet = ehr.lastReceivedAt ? now - Date.parse(ehr.lastReceivedAt) : null
    if (quiet === null) {
      items.push({ id: "ehr-quiet", level: "soon", en: "Nothing has arrived from the hospital system since it was set up.", bg: "От болничната система още не е пристигнало нищо, откакто е настроена.", href: "/status/control/ehr", actionEn: "See Hospital system", actionBg: "Вижте „БИС“" })
    } else if (quiet > EHR_QUIET_WARN_MS) {
      const [en, bg] = quietFor(quiet)
      items.push({ id: "ehr-quiet", level: quiet > EHR_QUIET_BAD_MS ? "today" : "soon", en: `Nothing has arrived from the hospital system for ${en}. Laboratory results are not reaching the records.`, bg: `От болничната система не е пристигнало нищо от ${bg}. Лабораторните резултати не стигат до записите.`, href: "/status/control/ehr", actionEn: "See Hospital system", actionBg: "Вижте „БИС“" })
    }
    if (ehr.readFailures24h) {
      items.push({ id: "ehr-reads", level: "today", en: `The hospital system could not be read ${ehr.readFailures24h} time(s) in the last 24 hours. Clinicians may see empty allergy or laboratory lists for those patients.`, bg: `Болничната система не можа да бъде прочетена ${ehr.readFailures24h} път(и) през последните 24 часа. Лекарите може да видят празни списъци с алергии или изследвания за тези пациенти.`, href: "/status/control/ehr", actionEn: "See Hospital system", actionBg: "Вижте „БИС“" })
    }
    if (ehr.unmappedCodes) {
      items.push({ id: "ehr-unmapped", level: "soon", en: `${ehr.unmappedCodes} code(s) from the hospital system are not mapped, so their values are not brought into records.`, bg: `${ehr.unmappedCodes} код(а) от болничната система не са съпоставени, затова стойностите им не влизат в записите.`, href: "/status/control/codes", actionEn: "Map the codes", actionBg: "Съпоставете кодовете" })
    }
  }
  const check = snapshot?.integrations?.ai.enabled ? snapshot.integrations.ai.check : undefined
  if (check?.state === "key-refused") {
    items.push({ id: "ai-check", level: "today", en: "Mistral refuses the API key, so lab scans and AI advice do not work.", bg: "Mistral отказва API ключа, затова сканирането на изследвания и съветите от ИИ не работят.", href: "/status/control/ai", actionEn: "Replace the key", actionBg: "Сменете ключа" })
  } else if (check?.state === "unreachable") {
    items.push({ id: "ai-check", level: "soon", en: "Mistral is not answering. Lab scans and AI advice wait until it does.", bg: "Mistral не отговаря. Сканирането на изследвания и съветите от ИИ чакат, докато отговори.", href: "/status/control/ai", actionEn: "See Mistral AI", actionBg: "Вижте „Mistral AI“" })
  }
  const update = byComponent.get("appliance-update")?.code
  if (byComponent.get("update-supply")?.code !== "UPDATE_SUPPLY_OFFLINE"
    && (update === "UPDATE_CHECK_FAILED" || update === "UPDATE_CHECK_NEVER_RUN" || update === "UPDATE_CHECK_STALE")) {
    items.push({ id: "update-check", level: "soon", en: "The appliance cannot check for new releases, so it would not know about a security fix.", bg: "Системата не може да провери за нови версии и не би разбрала за поправка на сигурността.", href: "/status/release", actionEn: "See Updates", actionBg: "Вижте „Обновявания“" })
  }
  if (byComponent.get("browser")?.status === "outage") {
    items.push({ id: "research-down", level: "today", en: "The Research website is not answering.", bg: "Сайтът за изследвания не отговаря.", href: CHECKS, actionEn: "Hospital IT: sudo losporctl status", actionBg: "ИТ отдел: sudo losporctl status" })
  }
  const failed = failedResearchExports(snapshot)
  if (failed) {
    items.push({ id: "exports-failed", level: "soon", en: `${failed} research export(s) failed this week. The researchers who asked for them have nothing to download.`, bg: `${failed} износ(а) за изследвания не успяха тази седмица. Изследователите, които са ги поискали, нямат какво да изтеглят.`, href: "/status/control/research", actionEn: "See Research", actionBg: "Вижте „Изследвания“" })
  }
  const since = snapshot?.centralOldestWaitingSince
  if (since && (snapshot?.central.casesWithUnacceptedChanges ?? 0) > 0 && now - Date.parse(since) > CENTRAL_WAIT_WARN_MS) {
    const [en, bg] = quietFor(now - Date.parse(since))
    items.push({ id: "central-waiting", level: "soon", en: `A case has been waiting ${en} to be sent to LOSPOR Central.`, bg: `Случай чака ${bg} да бъде изпратен към LOSPOR Central.`, href: "/status/control/central", actionEn: "See LOSPOR Central", actionBg: "Вижте „LOSPOR Central“" })
  }
  const added = snapshot?.lastAdministratorAddedAt ? Date.parse(snapshot.lastAdministratorAddedAt) : null
  if (added !== null && now - added <= NEW_ADMINISTRATOR_NOTICE_MS) {
    const when = new Date(added).toISOString().slice(0, 16).replace("T", " ")
    items.push({ id: "new-admin", level: "note", en: `Someone was made an administrator on ${when} UTC. If nobody at the hospital expected it, treat it as a security incident.`, bg: `На ${when} UTC някой е направен администратор. Ако никой в болницата не го е очаквал, третирайте го като инцидент със сигурността.`, href: "/status/accounts", actionEn: "See Accounts", actionBg: "Вижте „Профили“" })
  }
  return items
}
