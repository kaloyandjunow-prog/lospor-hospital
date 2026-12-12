import {
  ControlPlaneClientError,
  type CaseActivityView,
  type QuickLoginPolicyUpdate,
  type QuickLoginTabletChange,
  type QuickLoginView,
} from "./control-plane.js"
import { localize, type StatusLocale } from "./locale.js"
import { escapeHtml } from "./util.js"

/**
 * The quick-login page and the "who is editing what" page (10.15.0). Both are off by default and both are a decision
 * for the whole hospital, behind the administrator password with a reason. Plain HTML forms that work without JavaScript.
 */

export const QUICK_LOGIN_PATH = "/status/control/quick-login"
export const EDITING_CUES_PATH = "/status/control/editing-cues"
const TABLET_ACTION = "/status/control/quick-login/tablets"
const ANCHOR = "quick-login"

/** Quick login has two pages (10.15.0): the policy, and the registered tablets with their one-time codes. */
export const QUICK_LOGIN_TABS = ["settings", "tablets"] as const
export type QuickLoginTab = typeof QUICK_LOGIN_TABS[number]

export function quickLoginTabFor(section: string | undefined): QuickLoginTab {
  return section === "quick-login/tablets" ? "tablets" : "settings"
}

export function renderQuickLoginTabs(active: QuickLoginTab, locale: StatusLocale): string {
  const labels: Record<QuickLoginTab, string> = {
    settings: localize(locale, "Settings", "Настройки"),
    tablets: localize(locale, "Tablets", "Таблети"),
  }
  return `<nav class="statusnav subnav quick-login-tabs" aria-label="${localize(locale, "Quick login", "Бърз вход")}">${QUICK_LOGIN_TABS.map(tab =>
    `<a href="${QUICK_LOGIN_PATH}${tab === "settings" ? "" : "/tablets"}"${tab === active ? ' aria-current="page"' : ""}>${labels[tab]}</a>`).join("")}</nav>`
}

const text = (body: Record<string, unknown>, name: string, max: number): string => {
  const value = body[name]
  if (typeof value !== "string" || value.trim() === "" || value.length > max) throw new ControlPlaneClientError("INVALID_CONTROL_REQUEST")
  return value.trim()
}

const whole = (body: Record<string, unknown>, name: string, min: number, max: number): number => {
  const raw = typeof body[name] === "string" ? (body[name] as string).trim() : ""
  const value = Number(raw)
  if (raw === "" || !Number.isInteger(value) || value < min || value > max) throw new ControlPlaneClientError("INVALID_CONTROL_REQUEST")
  return value
}

/** The policy form's values, checked against the limits the API sent. */
export function quickLoginPolicyFromForm(view: QuickLoginView, body: Record<string, unknown>, reason: string): QuickLoginPolicyUpdate {
  const pinLength = whole(body, "pinLength", 1, 99)
  if (!view.pinLengths.includes(pinLength)) throw new ControlPlaneClientError("INVALID_CONTROL_REQUEST")
  const idleRaw = typeof body.idleLogoutMinutes === "string" ? body.idleLogoutMinutes.trim() : ""
  const idle = idleRaw === "" || idleRaw === "never" ? null : whole(body, "idleLogoutMinutes", 1, 1440)
  if (idle !== null && !view.idleMinutes.includes(idle)) throw new ControlPlaneClientError("INVALID_CONTROL_REQUEST")
  const { limits } = view
  return {
    enabled: body.enabled === "true",
    pinLength,
    maxAttempts: whole(body, "maxAttempts", limits.maxAttempts.min, limits.maxAttempts.max),
    passwordEveryDays: whole(body, "passwordEveryDays", limits.passwordEveryDays.min, limits.passwordEveryDays.max),
    recentDays: whole(body, "recentDays", limits.recentDays.min, limits.recentDays.max),
    idleLogoutMinutes: idle,
    reason,
  }
}

/** A tablet form's change: add, new code, rename or remove. */
export function quickLoginTabletChangeFromForm(body: Record<string, unknown>): QuickLoginTabletChange {
  switch (body.action) {
    case "add": return { action: "add", name: text(body, "name", 60) }
    case "renew": return { action: "renew", id: text(body, "id", 64) }
    case "rename": return { action: "rename", id: text(body, "id", 64), name: text(body, "name", 60) }
    case "remove": return { action: "remove", id: text(body, "id", 64) }
    default: throw new ControlPlaneClientError("INVALID_CONTROL_REQUEST")
  }
}

const hidden = (name: string, value: string) => `<input type="hidden" name="${name}" value="${escapeHtml(value)}">`

const confirm = (locale: StatusLocale) =>
  `<label>${localize(locale, "Reason for the change", "Причина за промяната")}<input name="reason" minlength="10" maxlength="1000" required></label>`
  + `<label>${localize(locale, "Administrator password", "Администраторска парола")}<input name="password" type="password" autocomplete="current-password" maxlength="256" required></label>`

const when = (iso: string | null, locale: StatusLocale) =>
  iso ? new Date(iso).toLocaleString(locale === "bg" ? "bg-BG" : "en-GB", { dateStyle: "short", timeStyle: "short" }) : "–"

/** Hospital control · Quick login. */
export function renderQuickLoginPage(view: QuickLoginView | null | undefined, locale: StatusLocale, tab: QuickLoginTab = "settings"): string {
  const intro = `<p>${localize(locale,
    "Lets people on a registered tablet sign in with their name and a short PIN instead of typing their password. Off by default. Administrators never get a PIN. A person's name appears on a tablet only after they have signed in there with their password, and a password change or reset removes their PIN. Register each tablet below: it shows a one-time code that is typed on the tablet once.",
    "Позволява на хората на регистриран таблет да влизат с име и кратък ПИН вместо с парола. Изключено по подразбиране. Администраторите нямат ПИН. Името на човек се показва на таблета само след като е влязъл на него с парола, а смяна или възстановяване на паролата премахва ПИН. Регистрирайте всеки таблет по-долу: показва се еднократен код, който се въвежда на таблета веднъж.")}</p>`
  if (!view) {
    return `${renderQuickLoginTabs(tab, locale)}<div class="component" id="${ANCHOR}">${intro}<div class="empty">${localize(locale, "This API does not offer quick login yet.", "Не е налично в тази версия.")}</div></div>`
  }
  const { policy, limits } = view
  const number = (name: string, label: string, value: number, range: { min: number; max: number }) =>
    `<label>${label}<input name="${name}" type="number" inputmode="numeric" min="${range.min}" max="${range.max}" value="${value}" required></label>`
  const pins = view.pinLengths.map(length => `<option value="${length}"${policy.pinLength === length ? " selected" : ""}>${length} ${localize(locale, "digits", "цифри")}</option>`).join("")
  const idle = [`<option value="never"${policy.idleLogoutMinutes === null ? " selected" : ""}>${localize(locale, "Never", "Никога")}</option>`]
    .concat(view.idleMinutes.map(minutes => `<option value="${minutes}"${policy.idleLogoutMinutes === minutes ? " selected" : ""}>${minutes} min</option>`)).join("")
  const form = `<form method="post" action="${QUICK_LOGIN_PATH}#${ANCHOR}" data-testid="quick-login-policy">`
    + `<label class="check"><input type="checkbox" name="enabled" value="true"${policy.enabled ? " checked" : ""}> ${localize(locale, "Allow quick login on registered tablets", "Бърз вход на регистрирани таблети")}</label>`
    + `<p class="component-detail">${policy.enabled
      ? localize(locale, "On: people who have signed in on a registered tablet can use their PIN there.", "Включено: хората, влизали с парола на регистриран таблет, могат да ползват ПИН там.")
      : localize(locale, "Off: every tablet asks for the password. Switching it off signs out everyone who signed in with a PIN.", "Изключено: всеки таблет иска парола. Изключването отписва всички, влезли с ПИН.")}</p>`
    + `<label>${localize(locale, "PIN length", "Дължина на ПИН")}<select name="pinLength">${pins}</select></label>`
    + `<p class="component-detail">${localize(locale, "Changing the length removes everyone's PIN: each person chooses a new one in Settings after their next password sign-in.", "Промяната на дължината премахва ПИН на всички: всеки избира нов в Настройки след следващия вход с парола.")}</p>`
    + number("maxAttempts", localize(locale, "Wrong PINs in a row before the password is needed", "Грешни ПИН подред, преди да се иска парола"), policy.maxAttempts, limits.maxAttempts)
    + number("passwordEveryDays", localize(locale, "The password is asked again after (days)", "Паролата се иска отново след (дни)"), policy.passwordEveryDays, limits.passwordEveryDays)
    + number("recentDays", localize(locale, "A tablet lists people who signed in within (days)", "Таблетът показва хората, влизали през последните (дни)"), policy.recentDays, limits.recentDays)
    + `<label>${localize(locale, "Sign out an unused tablet after", "Отписване на неизползван таблет след")}<select name="idleLogoutMinutes">${idle}</select></label>`
    + `${confirm(locale)}<button type="submit">${localize(locale, "Save", "Запазване")}</button></form>`

  const stateWord = (state: string) => state === "PAIRED" ? localize(locale, "Registered", "Регистриран")
    : state === "WAITING" ? localize(locale, "Waiting for its code", "Чака кода си")
      : localize(locale, "Code expired", "Кодът е изтекъл")
  const rows = view.tablets.map(tablet => `<li class="component" data-tablet="${escapeHtml(tablet.id)}"><strong>${escapeHtml(tablet.name)}</strong> · ${stateWord(tablet.state)}`
    + ` <span class="component-detail">${localize(locale, "Last used", "Последно ползван")}: ${escapeHtml(when(tablet.lastUsedAt, locale))} · ${tablet.people} ${localize(locale, tablet.people === 1 ? "person" : "people", tablet.people === 1 ? "човек" : "души")}</span>`
    + `<details class="admin-action"><summary>${localize(locale, "Change", "Промяна")}</summary>`
    + `<form method="post" action="${TABLET_ACTION}#${ANCHOR}">${hidden("action", "rename")}${hidden("id", tablet.id)}<label>${localize(locale, "Name", "Име")}<input name="name" maxlength="60" required value="${escapeHtml(tablet.name)}"></label>${confirm(locale)}<button type="submit">${localize(locale, "Rename", "Преименуване")}</button></form>`
    + `<form method="post" action="${TABLET_ACTION}#${ANCHOR}">${hidden("action", "renew")}${hidden("id", tablet.id)}${confirm(locale)}<button type="submit">${localize(locale, "New code (the tablet is registered again)", "Нов код (таблетът се регистрира наново)")}</button></form>`
    + `<form method="post" action="${TABLET_ACTION}#${ANCHOR}">${hidden("action", "remove")}${hidden("id", tablet.id)}${confirm(locale)}<button type="submit" class="danger">${localize(locale, "Remove (signs out everyone on it)", "Премахване (отписва всички на него)")}</button></form>`
    + `</details></li>`).join("")
  const list = view.tablets.length
    ? `<ul class="plain" data-testid="quick-login-tablets">${rows}</ul>`
    : `<div class="empty">${localize(locale, "No tablets are registered yet.", "Още няма регистрирани таблети.")}</div>`
  const add = `<form method="post" action="${TABLET_ACTION}#${ANCHOR}" data-testid="quick-login-add">${hidden("action", "add")}`
    + `<label>${localize(locale, "New tablet", "Нов таблет")}<input name="name" maxlength="60" required placeholder="${localize(locale, "e.g. Theatre 2 tablet", "напр. Таблет, Зала 2")}"></label>${confirm(locale)}`
    + `<button type="submit">${localize(locale, "Register and show the code", "Регистриране и показване на кода")}</button></form>`
    + `<p class="component-detail">${localize(locale, "The code is shown once, here, and works for 30 minutes. On the tablet: sign-in screen, then the tablet's setup, then type the code.", "Кодът се показва веднъж, тук, и важи 30 минути. На таблета: входният екран, настройка на таблета, въвеждане на кода.")}</p>`

  const forgotten = `<div class="component"><h3>${localize(locale, "A person is locked out or has forgotten their password", "Човек е заключен или е забравил паролата си")}</h3><p class="component-detail">${localize(locale,
    "Too many wrong PINs lock the PIN until the person signs in with their password. If they have forgotten the password, give them a new one: in Accounts, issue a recovery link. Setting the new password removes the old PIN and its lock, and they choose a new PIN in Settings.",
    "Твърде много грешни ПИН заключват ПИН до влизане с паролата. Ако човекът е забравил паролата си, дайте му нова: в Профили издайте връзка за възстановяване. Новата парола премахва стария ПИН и заключването му, а човекът избира нов ПИН в Настройки.")}</p><p><a href="/status/accounts">${localize(locale, "Open Accounts", "Към Профили")}</a></p></div>`
  if (tab === "tablets") {
    return `${renderQuickLoginTabs(tab, locale)}<div class="component" id="${ANCHOR}"><h3>${localize(locale, "Registered tablets", "Регистрирани таблети")}</h3>${list}${add}</div>`
  }
  return `${renderQuickLoginTabs(tab, locale)}<div class="component" id="${ANCHOR}">${intro}${form}</div>${forgotten}`
}

/** Hospital control · Who is editing what. */
export function renderEditingCuesPage(view: CaseActivityView | null | undefined, locale: StatusLocale): string {
  const intro = `<p>${localize(locale,
    "Shows colleagues who has a case open and which part they are working in, and lights up what a colleague has just changed. Off by default. It shows names, never patient details, and nothing is stored beyond the minute.",
    "Показва на колегите кой е отворил случая и в коя част работи, и осветява току-що променено от колега. Изключено по подразбиране. Показват се имена, никога данни за пациента, и нищо не се пази повече от минута.")}</p>`
  if (!view) {
    return `<div class="component" id="editing-cues">${intro}<div class="empty">${localize(locale, "This API does not offer it yet.", "Не е налично в тази версия.")}</div></div>`
  }
  return `<div class="component" id="editing-cues">${intro}<form method="post" action="${EDITING_CUES_PATH}#editing-cues" data-testid="editing-cues-policy">`
    + `<label class="check"><input type="checkbox" name="enabled" value="true"${view.enabled ? " checked" : ""}> ${localize(locale, "Show who is editing what", "Показване кой какво редактира")}</label>`
    + `${confirm(locale)}<button type="submit">${localize(locale, "Save", "Запазване")}</button></form></div>`
}
