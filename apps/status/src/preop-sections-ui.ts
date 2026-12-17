import type { PreopFixedSectionView, PreopOrderOptionView, PreopPopulation, PreopSectionConfigView, PreopSectionsView, PreopVitalsSettingsView } from "./control-plane.js"
import { formSectionKeys } from "./preop-sections-form.js"
import { localize, type StatusLocale } from "./locale.js"
import { escapeHtml } from "./util.js"
import { questionnaireQrSvg } from "./questionnaire-qr.js"

/**
 * The Status pages for the form configuration (1.7.0): which preoperative and
 * postoperative sections are on, the ward-order and medication-instruction
 * lists, and the specialties a consultation can name. One editor per
 * population, adults and children, switched as the questions are. Plain HTML
 * forms that work without JavaScript, like the rest of Status.
 */

type Population = { id: PreopPopulation; en: string; bg: string }
const POPULATIONS: Population[] = [
  { id: "ADULT", en: "Adults", bg: "Възрастни" },
  { id: "PEDIATRIC", en: "Children", bg: "Деца" },
]

const label = (entry: { labelEn: string; labelBg: string }, locale: StatusLocale) => escapeHtml(locale === "bg" ? entry.labelBg : entry.labelEn)

function confirm(locale: StatusLocale): string {
  return `<label>${localize(locale, "Reason for the change", "Причина за промяната")}<input name="reason" minlength="10" maxlength="1000" required></label><label>${localize(locale, "Administrator password", "Администраторска парола")}<input name="password" type="password" autocomplete="current-password" maxlength="256" required></label>`
}

/** Adults and children, one shown at a time: the switch links to each editor's anchor. */
function byPopulation(prefix: string, locale: StatusLocale, editor: (population: Population, anchor: string) => string): string {
  const anchor = (population: Population) => `${prefix}-${population.id === "ADULT" ? "adults" : "children"}`
  const switcher = `<nav class="preop-switch" aria-label="${localize(locale, "Profile", "Профил")}">${POPULATIONS.map(population => `<a href="#${anchor(population)}" data-population="${population.id}">${localize(locale, population.en, population.bg)}</a>`).join("")}</nav>`
  return `${switcher}${POPULATIONS.map(population => `<section class="preop-population" id="${anchor(population)}" data-pop="${population.id}"${population.id === "ADULT" ? " data-default" : ""}>${editor(population, anchor(population))}</section>`).join("")}`
}

function fixedList(fixed: PreopFixedSectionView[], locale: StatusLocale): string {
  return `<ul class="component-detail" data-testid="fixed-sections">${fixed.map(section => `<li><strong>${label(section, locale)}</strong> · ${escapeHtml(locale === "bg" ? section.reasonBg : section.reasonEn)}</li>`).join("")}</ul>`
}

function sectionSwitches(sections: PreopSectionsView, population: Population, anchor: string, form: "PREOP" | "POSTOP", locale: StatusLocale): string {
  const config = sections.configs[population.id]
  if (!config) return `<p class="component-detail">${localize(locale, "This profile has not been provisioned yet.", "Този профил още не е създаден.")}</p>`
  const keys = new Set(formSectionKeys(sections, population.id, form))
  const byKey = new Map(sections.definitions.map(definition => [definition.key, definition]))
  const rows = sections.definitions.filter(definition => keys.has(definition.key)).map(definition => {
    const needs = definition.requires ? byKey.get(definition.requires) : undefined
    const needsNote = needs ? ` <span class="component-detail">(${localize(locale, "needs", "изисква")} ${label(needs, locale)})</span>` : ""
    return `<label class="check"><input type="checkbox" name="section_${escapeHtml(definition.key)}" value="true" ${config.sections[definition.key] !== false ? "checked" : ""} data-testid="section-${escapeHtml(definition.key)}-${population.id}"> ${label(definition, locale)}${needsNote}</label>`
  }).join("")
  const part = form === "POSTOP" ? "postop" : "sections"
  const extra = form === "PREOP" ? `${vitalsSwitches(sections, config, population, locale)}${medicationsSwitch(sections, config, population, locale)}${diagnosesSwitch(sections, config, population, locale)}${fastingHours(sections, config, population, locale)}` : ""
  return `<form method="post" action="/status/control/preop-sections#${anchor}"><input type="hidden" name="part" value="${part}"><input type="hidden" name="population" value="${population.id}"><div class="checks">${rows}</div>${extra}${confirm(locale)}<button type="submit">${localize(locale, "Save the sections for", "Запазване за")} ${localize(locale, population.en, population.bg).toLowerCase()}</button></form>`
}

/**
 * Which preoperative vitals hold up the case (1.11.0). The vitals are always
 * shown; these say which must be filled in -- or marked unobtainable -- before
 * the case can continue and be finalised.
 */
function vitalsSwitches(sections: PreopSectionsView, config: PreopSectionConfigView, population: Population, locale: StatusLocale): string {
  const switches = sections.vitalsSwitches ?? []
  if (switches.length === 0) return ""
  const current = { required: true, bloodPressure: true, heartRate: true, respiratoryRate: true, ...(config.vitals ?? {}) }
  const box = (entry: { key: keyof PreopVitalsSettingsView; labelEn: string; labelBg: string }) =>
    `<label class="check"><input type="checkbox" name="vitals_${entry.key}" value="true" ${current[entry.key] ? "checked" : ""} data-testid="vitals-${entry.key}-${population.id}"> ${label(entry, locale)}</label>`
  const [section, ...readings] = switches
  return `<fieldset class="checks" data-testid="vitals-${population.id}"><legend>${localize(locale, "Vital signs before the operation", "Жизнени показатели преди операцията")}</legend><p class="component-detail">${localize(locale,
    "Ticked: required before intraop or closing the case (or marked as not measurable). Not ticked: optional.",
    "Отметнато: задължително преди интраоперативната бланка или приключване на случая (или отбелязано като неизмеримо). Неотметнато: по желание.")}</p>${section ? box(section) : ""}<p class="component-detail">${localize(locale,
    "When vital signs are required, which of them:",
    "Ако жизнените показатели са задължителни, кои от тях:")}</p>${readings.map(box).join("")}</fieldset>`
}

/** Whether a current medication can be typed when it is not in the list (1.11.0); off by default. */
function medicationsSwitch(sections: PreopSectionsView, config: PreopSectionConfigView, population: Population, locale: StatusLocale): string {
  const entry = sections.medicationsFreeText
  if (!entry) return ""
  return `<fieldset class="checks" data-testid="medications-free-text-${population.id}"><legend>${localize(locale, "Current medications", "Хронични медикаменти")}</legend><label class="check"><input type="checkbox" name="medications_free_text" value="true" ${config.medicationsFreeText === true ? "checked" : ""} data-testid="medications-free-text-box-${population.id}"> ${label(entry, locale)}</label><p class="component-detail">${localize(locale,
    "A medication typed in has no code: research receives it as text, and the allergy check compares it by name only.",
    "Въведеният така медикамент няма код: към изследванията отива като текст, а проверката за алергии го сравнява само по име.")}</p></fieldset>`
}

/** Whether a diagnosis or comorbidity can be typed when it is not in the ICD-10 list (1.15); off by default. */
function diagnosesSwitch(sections: PreopSectionsView, config: PreopSectionConfigView, population: Population, locale: StatusLocale): string {
  const entry = sections.diagnosesFreeText
  if (!entry) return ""
  return `<fieldset class="checks" data-testid="diagnoses-free-text-${population.id}"><legend>${localize(locale, "Diagnoses and comorbidities", "Диагнози и придружаващи заболявания")}</legend><label class="check"><input type="checkbox" name="diagnoses_free_text" value="true" ${config.diagnosesFreeText === true ? "checked" : ""} data-testid="diagnoses-free-text-box-${population.id}"> ${label(entry, locale)}</label><p class="component-detail">${localize(locale,
    "A diagnosis typed in has no ICD-10 code: a comma splits it into entries, and research receives it as text (concept 0).",
    "Въведената така диагноза няма МКБ-10 код: запетая я разделя на отделни записи, а към изследванията отива като текст (concept 0).")}</p></fieldset>`
}

/** Whether this population's patients get the questionnaire (1.24.0); off by default. Saved on its own. */
function questionnaireSwitch(sections: PreopSectionsView, population: Population, anchor: string, locale: StatusLocale): string {
  const entry = sections.patientQuestionnaire
  const config = sections.configs[population.id]
  if (!entry || !config) return `<p class="component-detail">${localize(locale, "This profile has not been provisioned yet.", "Този профил още не е създаден.")}</p>`
  return `<form method="post" action="/status/control/preop-sections#${anchor}"><input type="hidden" name="part" value="questionnaire"><input type="hidden" name="population" value="${population.id}"><div class="checks" data-testid="patient-questionnaire-${population.id}"><label class="check"><input type="checkbox" name="patient_questionnaire" value="true" ${config.patientQuestionnaire === true ? "checked" : ""} data-testid="patient-questionnaire-box-${population.id}"> ${label(entry, locale)}</label></div>${confirm(locale)}<button type="submit">${localize(locale, "Save the questionnaire for", "Запазване за")} ${localize(locale, population.en, population.bg).toLowerCase()}</button></form>`
}

/**
 * The patient questionnaire (1.24.0): a section of its own under the form's sections, with its switch per population
 * and, while one has it on, the ward's QR code and the sheet to print. Absent while the API does not offer it.
 */
export function renderPreopQuestionnaire(sections: PreopSectionsView | undefined, locale: StatusLocale): string {
  if (!sections?.patientQuestionnaire) return ""
  return `<div class="component preop-populations" id="preop-questionnaire"><h3>${localize(locale, "Patient questionnaire", "Въпросник за пациента")}</h3><p>${localize(locale,
    "The patient answers the questions switched on in Preoperative questions on their own phone, before the visit; nothing is sent anywhere. The doctor scans the answers into the form on the tablet (PWA). Off for a group, those patients are asked only their illnesses and medications.",
    "Пациентът отговаря на своя телефон преди прегледа на въпросите, включени в „Предоперативни въпроси“; нищо не се изпраща. Лекарят сканира отговорите във формата на таблета (PWA). Ако е изключено за група, тези пациенти се питат само за заболяванията и лекарствата си.")}</p>${byPopulation("questionnaire", locale, (population, anchor) => questionnaireSwitch(sections, population, anchor, locale))}${questionnairePanel(sections, locale)}</div>`
}

/** The ward's QR code (1.24.0), while a population has the questionnaire on, with the sheet to print. */
function questionnairePanel(sections: PreopSectionsView, locale: StatusLocale): string {
  const url = sections.patientQuestionnaire?.url
  const svg = url ? questionnaireQrSvg(url, 200) : null
  if (!url || !svg) return ""
  return `<details class="component" open data-testid="patient-questionnaire-qr"><summary class="component-name">${localize(locale, "The ward's QR code", "QR код за отделението")}</summary><div class="qr">${svg}</div><p class="component-detail">${localize(locale,
    "Put it up in the ward or hand it out before the visit. The code carries the questions switched on now: after a change to them, print it again.",
    "Поставя се в отделението или се дава преди прегледа. Кодът носи включените в момента въпроси: след промяна по тях се отпечатва отново.")}</p><p><a href="/status/control/preop/questionnaire-poster" target="_blank" rel="noopener" data-testid="patient-questionnaire-print">${localize(locale, "Open the sheet to print", "Отваряне на листа за печат")}</a></p></details>`
}

/**
 * The hospital's own minimum fasting hours (1.21.0), under the sections. Empty follows the guideline, shown in grey; a
 * number replaces it on the form's button and on the printout, which then names the hospital's own times.
 */
function fastingHours(sections: PreopSectionsView, config: PreopSectionConfigView, population: Population, locale: StatusLocale): string {
  const fasting = sections.fasting?.[population.id]
  if (!fasting) return ""
  const own = config.fastingMinimumHours ?? {}
  const guideline = escapeHtml(fasting.guideline)
  const rows = fasting.categories.map(category => `<label>${label(category, locale)} (h)<input name="fasting_${escapeHtml(category.key)}" inputmode="decimal" maxlength="4" value="${own[category.key] ?? ""}" placeholder="${category.guidelineHours}" data-testid="fasting-${escapeHtml(category.key)}-${population.id}"></label>`).join("")
  return `<fieldset data-testid="fasting-hours-${population.id}"><legend>${localize(locale, "Nil by mouth: minimum hours before surgery", "Гладуване: минимални часове преди операцията")}</legend><p class="component-detail">${localize(locale,
    `Empty: the guideline (${guideline}), shown in grey. A hospital value, 0 to 24 in whole or half hours, replaces it on the form and the printout, named as the hospital's times.`,
    `Празно: по препоръките (${guideline}), показани в сиво. Стойност на болницата, от 0 до 24 в цели или половин часове, ги заменя във формата и в разпечатката като часове на болницата.`)}</p>${rows}</fieldset>`
}

/** Preoperative form · Sections. */
export function renderPreopSectionsEditor(sections: PreopSectionsView | undefined, locale: StatusLocale): string {
  if (!sections) return ""
  return `<div class="component preop-populations" id="preop-sections"><h3>${localize(locale, "Sections of the preoperative form", "Раздели на предоперативната бланка")}</h3><p>${localize(locale,
    "When a section is switched off, its questions are not shown. Sections needed for the intraoperative form are always shown. A change takes effect the next time the preoperative form is opened; answers already entered are kept.",
    "Когато раздел е изключен, въпросите му не се показват. Разделите, нужни за интраоперативната бланка, се показват винаги. Промяната важи от следващото отваряне на предоперативната бланка; вече въведените отговори се запазват.")}</p><h4>${localize(locale, "Always on", "Винаги включени")}</h4>${fixedList(sections.fixed, locale)}${byPopulation("sections", locale, (population, anchor) => sectionSwitches(sections, population, anchor, "PREOP", locale))}</div>${renderPreopQuestionnaire(sections, locale)}`
}

/** Postoperative form: its sections, and what it asks for, for the operator to see. */
export function renderPostopFormEditor(sections: PreopSectionsView | undefined, locale: StatusLocale): string {
  if (!sections) return ""
  const fixed = sections.postopFixed ?? []
  const scales = `<details class="component" open><summary class="component-name">${localize(locale, "Pain and delirium scales, by age", "Скали за болка и делир по възраст")}</summary><ul class="component-detail" data-testid="postop-pain-rules">
<li>${localize(locale, "Adults, and children from 8 years: NRS, 0 to 10.", "От 8 години: NRS (0–10).")}</li>
<li>${localize(locale, "Children from 28 days to under 8 years: FLACC and FPS-R; either, both or neither is filled in.", "От 28 дни до 8 години: FLACC и FPS-R; попълва се едната, двете или никоя.")}</li>
<li>${localize(locale, "Newborns under 28 days: NIPS.", "Новородени до 28 дни: NIPS.")}</li>
<li>${localize(locale, "Every child, 0 to 18 years: PAED for emergence delirium, when that section is on.", "Деца до 18 години: PAED за делир при събуждане (ако разделът е включен).")}</li>
<li>${localize(locale, "The scales are bundled; the total is worked out.", "Скалите са вградени; сборът се изчислява автоматично.")}</li>
</ul></details>`
  const finalise = `<details class="component"><summary class="component-name">${localize(locale, "What a case needs before it can be finalised", "Какво е нужно за приключване на случай")}</summary><ul class="component-detail" data-testid="finalise-requirements">
<li>${localize(locale, "Preop: age, sex, height, weight; diagnosis and procedure; the required vital signs (Preoperative form → Sections); Mallampati (or unable to obtain); ASA.", "Предоперативно: възраст, пол, ръст, тегло; диагноза и процедура; задължителните жизнени показатели („Предоперативна бланка“ → „Раздели“); Mallampati (или „невъзможно за оценка“); ASA.")}</li>
<li>${localize(locale, "Intraop: start and end time, the technique, no entries after the end, every infusion stop confirmed.", "Интраоперативно: начален и краен час, техника; без записи след края; потвърдено спиране на всяка инфузия.")}</li>
<li>${localize(locale, "Postoperative: every item of the recovery score (Aldrete for adults, Steward for children) and the disposition.", "Следоперативно: всички показатели на оценката за възстановяване (Aldrete при възрастни, Steward при деца) и насочването.")}</li>
</ul><p class="component-detail">${localize(locale, "These are fixed by the release, not by Status. Fields needed to finalise carry a red star in the forms.", "Полетата, нужни за приключване, са отбелязани с червена звездичка във формите.")}</p></details>`
  return `<div class="component preop-populations" id="postop-sections"><h3>${localize(locale, "Sections of the postoperative form", "Раздели на следоперативната бланка")}</h3><p>${localize(locale,
    "Sections of the postoperative form can be switched on or off. The recovery scores and the disposition are always on.",
    "Разделите на следоперативната бланка могат да се включват и изключват. Оценките за възстановяване от анестезия и насочването след събуждане остават винаги включени.")}</p><h4>${localize(locale, "Always on", "Винаги включени")}</h4>${fixedList(fixed, locale)}${byPopulation("postop", locale, (population, anchor) => sectionSwitches(sections, population, anchor, "POSTOP", locale))}${scales}${finalise}</div>`
}

function hoursText(mode: string, locale: StatusLocale): string {
  return mode === "REQUIRED" ? localize(locale, "hours required", "с часове (задължително)")
    : mode === "OPTIONAL" ? localize(locale, "hours optional", "с часове (по избор)")
    : localize(locale, "no hours", "без часове")
}

function orderRow(option: PreopOrderOptionView, locale: StatusLocale): string {
  const key = escapeHtml(option.key)
  const text = option.bundled
    ? `<strong>${label(option, locale)}</strong><span class="component-detail">${localize(locale, "Bundled", "Вграден")}${option.list === "MEDICATION_INSTRUCTION" ? ` · ${hoursText(option.hoursMode, locale)}` : ""}</span>`
    : `<span class="form-grid"><label>EN<input name="labelEn_${key}" maxlength="200" required value="${escapeHtml(option.labelEn)}"></label><label>BG<input name="labelBg_${key}" maxlength="200" required value="${escapeHtml(option.labelBg)}"></label></span><label class="check"><input type="checkbox" name="remove_${key}" value="true"> ${localize(locale, "Remove", "Премахване")}</label>`
  return `<li class="preop-order-row" data-order-key="${key}"><label class="check"><input type="checkbox" name="enabled_${key}" value="true" ${option.enabled ? "checked" : ""} aria-label="${localize(locale, "Offered", "Включен")}"></label><input class="order-number" name="order_${key}" type="number" min="0" max="10000" value="${option.sortOrder}" aria-label="${localize(locale, "Order", "Ред")}"><span class="preop-order-label">${text}</span></li>`
}

/** Preoperative form · Ward orders and medication instructions, with the specialties. */
export function renderPreopOrderListsEditor(sections: PreopSectionsView | undefined, locale: StatusLocale): string {
  if (!sections) return ""
  const lists = (population: Population, anchor: string) => {
    const config = sections.configs[population.id]
    if (!config) return ""
    const list = (id: "WARD_ORDER" | "MEDICATION_INSTRUCTION", title: string) => {
      const rows = config.orderOptions.filter(option => option.list === id).sort((left, right) => left.sortOrder - right.sortOrder)
      return `<h4 class="preop-group-heading">${title}</h4><ol class="preop-order-list" data-testid="order-list-${id}-${population.id}">${rows.map(row => orderRow(row, locale)).join("")}</ol>`
    }
    const add = `<fieldset class="component"><legend>${localize(locale, "Add a row", "Нов ред")}</legend><div class="form-grid"><label>${localize(locale, "List", "Списък")}<select name="newList"><option value="WARD_ORDER">${localize(locale, "Ward orders", "Назначения в отделението")}</option><option value="MEDICATION_INSTRUCTION">${localize(locale, "Medication instructions", "Указания за медикаментите")}</option></select></label><label>${localize(locale, "Hours before surgery (medication rows)", "Часове преди операцията (за медикаменти)")}<select name="newHoursMode"><option value="OPTIONAL">${hoursText("OPTIONAL", locale)}</option><option value="REQUIRED">${hoursText("REQUIRED", locale)}</option><option value="NONE">${hoursText("NONE", locale)}</option></select></label><label>${localize(locale, "Text in English", "Текст на английски")}<input name="newLabelEn" maxlength="200"></label><label>${localize(locale, "Text in Bulgarian", "Текст на български")}<input name="newLabelBg" maxlength="200"></label></div><p class="component-detail">${localize(locale, "Both texts are needed. A new row is added last, switched on.", "Нужни са и двата текста.")}</p></fieldset>`
    return `<form method="post" action="/status/control/preop-sections#${anchor}"><input type="hidden" name="part" value="orders"><input type="hidden" name="population" value="${population.id}">${list("WARD_ORDER", localize(locale, "Preoperative ward orders", "Назначения в отделението"))}${list("MEDICATION_INSTRUCTION", localize(locale, "Medication instructions", "Указания за медикаментите"))}${add}${confirm(locale)}<button type="submit">${localize(locale, "Save the lists for", "Запазване за")} ${localize(locale, population.en, population.bg).toLowerCase()}</button></form>`
  }
  const specialties = (population: Population, anchor: string) => {
    const config = sections.configs[population.id]
    if (!config) return ""
    const on = new Set(config.consultSpecialtyKeys)
    const box = (item: PreopSectionsView["specialties"][number]) => `<label class="check"><input type="checkbox" name="spec_${escapeHtml(item.key)}" value="true" ${on.has(item.key) ? "checked" : ""}> ${label(item, locale)} <span class="component-detail mono">${escapeHtml(item.key)}</span></label>`
    const clinical = sections.specialties.filter(item => item.clinical)
    const others = sections.specialties.filter(item => !item.clinical)
    return `<form method="post" action="/status/control/preop-sections#${anchor}"><input type="hidden" name="part" value="specialties"><input type="hidden" name="population" value="${population.id}"><p class="component-detail">${localize(locale, "Specialties offered", "Включени специалности")}: ${on.size}</p><div class="checks cols">${clinical.map(box).join("")}</div><details><summary>${localize(locale, "Other specialties in the NHIS list (CL006)", "Други специалности (НЗИС)")}</summary><div class="checks cols">${others.map(box).join("")}</div></details>${confirm(locale)}<button type="submit">${localize(locale, "Save the specialties for", "Запазване за")} ${localize(locale, population.en, population.bg).toLowerCase()}</button></form>`
  }
  return `<div class="component preop-populations" id="preop-orders"><h3>${localize(locale, "Ward orders and medication instructions", "Назначения и указания за медикаментите")}</h3><p>${localize(locale,
    "Built-in rows can only be switched off; added rows can be edited or removed. Orders already in cases do not change.",
    "Вградените редове само се изключват; добавените могат да се променят и премахват. Вече назначеното в случаите не се променя.")}</p>${byPopulation("orders", locale, lists)}</div>
<div class="component preop-populations" id="preop-specialties"><h3>${localize(locale, "Consultation specialties", "Специалности за консултация")}</h3><p>${localize(locale,
    "Medical specialities a consultation order can name, from the NHIS list.",
    "Медицинските специалности, които може да се изберат при назначена консултация (от списъка на НЗИС).")}</p>${byPopulation("specialties", locale, specialties)}</div>`
}

/** The sub-tabs of the preoperative form's pages. */
// In the order the form is set up (1.11.0): which sections it has, then what
// is asked in them; the page opens on the sections.
export const PREOP_TABS = ["sections", "questions", "orders", "documents"] as const
export type PreopTab = typeof PREOP_TABS[number]

export function preopTabFor(section: string | undefined): PreopTab {
  const tab = section?.startsWith("preop/") ? section.slice("preop/".length) : "sections"
  return (PREOP_TABS as readonly string[]).includes(tab) ? tab as PreopTab : "sections"
}

export function renderPreopTabs(active: PreopTab, locale: StatusLocale): string {
  const labels: Record<PreopTab, string> = {
    sections: localize(locale, "Sections", "Раздели"),
    questions: localize(locale, "Questions", "Въпроси"),
    orders: localize(locale, "Orders and instructions", "Назначения и указания"),
    documents: localize(locale, "Summary and consent", "Обобщение и съгласие"),
  }
  return `<nav class="statusnav subnav preop-tabs" aria-label="${localize(locale, "Preoperative form", "Предоперативна бланка")}">${PREOP_TABS.map(tab =>
    `<a href="/status/control/preop${tab === "sections" ? "" : `/${tab}`}"${tab === active ? ' aria-current="page"' : ""}>${labels[tab]}</a>`).join("")}</nav>`
}
