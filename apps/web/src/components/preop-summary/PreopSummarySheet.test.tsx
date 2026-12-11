// @vitest-environment jsdom

import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { BUNDLED_CONSENT_TEMPLATES, type PreopDocumentLayout, type PreopQuestionnaireItem } from "@lospor/core/preop-documents"
import { ConsentSheet } from "./ConsentSheet"
import { preopDocumentPages } from "./PreopDocumentPages"
import { PreopSummarySheet, type PreopSummaryData } from "./PreopSummarySheet"

const PRINTED = new Date("2026-10-16T08:00:00Z")

const question = (stableKey: string, answer: PreopQuestionnaireItem["answer"], extra: Partial<PreopQuestionnaireItem> = {}): PreopQuestionnaireItem => ({
  stableKey, parentKey: null, formSection: "anamnesis", label: { en: stableKey, bg: stableKey }, answer, option: null, ...extra,
})

const QUESTIONNAIRE = [
  question("A11_DYSPHAGIA_ASPIRATION", "YES", { formSection: "airway", label: { en: "Dysphagia", bg: "Дисфагия" } }),
  question("A11_LIQUIDS", "YES", { formSection: "airway", parentKey: "A11_DYSPHAGIA_ASPIRATION", label: { en: "Liquids", bg: "Течности" } }),
  question("BASE_SMOKING", "NO", { label: { en: "Smoking", bg: "Тютюнопушене" } }),
  question("BASE_RCRI_CHF", null, { label: { en: "Heart failure", bg: "Сърдечна недостатъчност" } }),
]

const ADULT_TEMPLATE = { population: "ADULT" as const, version: 3, sha256: "b".repeat(64), ...BUNDLED_CONSENT_TEMPLATES.ADULT }
const CHILD_TEMPLATE = { population: "PEDIATRIC" as const, version: 0, sha256: "a".repeat(64), ...BUNDLED_CONSENT_TEMPLATES.PEDIATRIC }

function data(preop: Record<string, unknown>, extra: Partial<PreopSummaryData> = {}, layout: PreopDocumentLayout = "B"): PreopSummaryData {
  return {
    caseCode: "2026-0007",
    institution: { name: "МБАЛ Пример", city: "София" },
    intraop: { timezone: "Europe/Sofia" },
    createdBy: { name: "А. Николов", title: "д-р" },
    user: { name: "А. Николов", title: "д-р" },
    preop: { ageYears: 55, sex: "FEMALE", heightCm: 164, weightKg: 78, allergies: false, latexAllergy: false, ...preop },
    preopDocuments: { summaryEnabled: true, consentEnabled: true, layout, templates: { ADULT: ADULT_TEMPLATE, PEDIATRIC: CHILD_TEMPLATE } },
    preopQuestionnaire: QUESTIONNAIRE,
    ...extra,
  } as unknown as PreopSummaryData
}

function renderPages(source: PreopSummaryData, locale = "bg", techniques: Parameters<typeof preopDocumentPages>[0]["techniques"] = []) {
  return render(<>{preopDocumentPages({ data: source, locale, printedAt: PRINTED, techniques }).map(({ key, page }) => <div key={key} data-page={key}>{page}</div>)}</>)
}

describe("the preop summary sheet", () => {
  it("prints the whole questionnaire: yes, no and unanswered, follow-ups under their question", () => {
    render(<PreopSummarySheet locale="bg" printedAt={PRINTED} data={data({ allergies: true, allergyDetails: "[{\"label\":\"Латекс\"}]", asaScore: "II", apfelScore: 3, plannedProcedure: "Хистеректомия", elective: true })} />)
    expect(screen.getByTestId("preop-summary-allergy").textContent).toBe("АЛЕРГИЯ: Латекс")
    const questionnaire = screen.getByTestId("preop-questionnaire").textContent ?? ""
    expect(questionnaire).toContain("ТютюнопушенеНе")
    expect(questionnaire).toContain("Сърдечна недостатъчност—")
    expect(questionnaire).toContain("– ТечностиДа")
    expect(questionnaire.indexOf("Анамнеза")).toBeLessThan(questionnaire.indexOf("Дихателни пътища"))
    expect(screen.getByTestId("preop-summary-scores").textContent).toContain("Apfel 3 / 4")
    expect(screen.getByText("Хистеректомия · планова")).toBeTruthy()
  })

  it("leaves the name and ID as lines for the pen, and the plan to be written by hand", () => {
    render(<PreopSummarySheet locale="en" printedAt={PRINTED} data={data({})} />)
    const sheet = screen.getByTestId("preop-summary-sheet")
    expect(sheet.textContent).toContain("Patient name")
    expect(sheet.textContent).toContain("Conclusion")
  })

  it("names the colleague the case was handed to", () => {
    render(<PreopSummarySheet locale="en" printedAt={PRINTED} data={data({}, { user: { name: "S. Dimitrova", title: "Dr" } })} />)
    expect(screen.getByTestId("preop-summary-sheet").textContent).toContain("Handed over for the intraoperative stage to:Dr S. Dimitrova")
  })

  it("prints no airway heading without an airway value", () => {
    render(<PreopSummarySheet locale="en" printedAt={PRINTED} data={data({}, { preopQuestionnaire: [] })} />)
    expect(screen.getByTestId("preop-summary-sheet").textContent).not.toContain("Airway")
  })
})

describe("layout A: Document №2", () => {
  it("prints the questionnaire under yes and no columns, and the report for the pen", () => {
    renderPages(data({ ageValue: 7, ageUnit: "YEARS", ageYears: 7, pediatricFasting: [{ category: "CLEAR_FLUIDS", hoursBefore: 1 }] }, {}, "A"))
    const sheet = screen.getByTestId("preop-summary-sheet")
    expect(sheet.dataset.layout).toBe("A")
    expect(sheet.textContent).toContain("Лист за предоперативна анестезиологична консултация на деца от 0 до 14 г.")
    const rows = screen.getByTestId("preop-questionnaire").querySelectorAll("tr[data-answer]")
    const smoking = [...rows].find(row => row.textContent?.startsWith("Тютюнопушене"))!
    expect(smoking.querySelectorAll("td")[2]!.textContent).toBe("Х")
    expect(sheet.textContent).toContain("Да спре приема на вода 1 часа преди операцията")
    // The children's text, signed by a parent.
    expect(screen.getByTestId("consent-signers").textContent).toContain("Родител")
  })
})

describe("layout C: the consent per technique", () => {
  it("describes the ticked techniques and general anaesthesia, each with a box for initials, and names the rest", () => {
    renderPages(data({}, {}, "C"), "bg", ["block"])
    expect(screen.getByTestId("preop-summary-techniques").textContent).toContain("Периферен нервен блок")
    const consent = screen.getByTestId("consent-sheet")
    const described = [...consent.querySelectorAll("[data-technique]")].map(node => (node as HTMLElement).dataset.technique)
    expect(described).toEqual(["general", "block"])
    expect(consent.textContent).toContain("Инициали")
    expect(screen.getByTestId("consent-not-planned").textContent).toContain("Канюлиране на артерия")
    expect(consent.textContent).toContain("Декларация")
  })
})

describe("layout D: one sheet, both sides", () => {
  it("prints a dense front with the emergency frame, and the consent as a word-for-word table", () => {
    renderPages(data({ emergencySurgery: true }, {}, "D"))
    expect(screen.getByTestId("preop-summary-emergency")).toBeTruthy()
    const table = screen.getByTestId("consent-table")
    expect(table.querySelectorAll("tbody tr")).toHaveLength(8)
    expect(table.textContent).toContain("С помощта на венозни медикаменти и/или газ ще Ви приспим.")
  })
})

describe("layout E: a copy for the hospital and one for the patient", () => {
  it("has the hospital's copy signed, and a take-home page and the full text without signatures", () => {
    renderPages(data({ ageValue: 7, ageUnit: "YEARS", ageYears: 7, pediatricFasting: [{ category: "BREAST_MILK", hoursBefore: 4 }] }, {}, "E"))
    expect(screen.getByTestId("preop-summary-acknowledgement").textContent).toContain("анестезията на детето си")
    expect(screen.getByTestId("consent-signers").textContent).toContain("Родител")
    expect(screen.getByTestId("preop-patient-fasting").textContent).toContain("Кърма4 h преди операцията")
    const keep = screen.getByTestId("consent-keep")
    expect(keep.textContent).toContain("Екземпляр за родителя")
    expect(keep.querySelector("[data-testid=consent-signers]")).toBeNull()
  })
})

describe("the consent pages", () => {
  it("prints the text without its technique tags, and the parent signs for a child under 14", () => {
    render(<ConsentSheet template={CHILD_TEMPLATE} values={{ procedure: "Херниотомия" }} ageYears={7} locale="bg" caseCode="2026-0007" />)
    const sheet = screen.getByTestId("consent-sheet")
    expect(sheet.textContent).toContain("Обща анестезия")
    expect(sheet.textContent).not.toContain("[general]")
    expect(sheet.textContent).toContain("Херниотомия")
    expect(screen.getByTestId("consent-signers").textContent).toMatch(/^Родител, настойник, попечител.*Лекар анестезиолог/)
    expect(sheet.textContent).toContain("вграден")
  })

  it("has the patient and a parent sign from 14 to 18", () => {
    render(<ConsentSheet template={ADULT_TEMPLATE} values={{}} ageYears={16} locale="bg" />)
    const signers = screen.getByTestId("consent-signers").textContent ?? ""
    expect(signers).toContain("Пациент")
    expect(signers).toContain("Родител")
    expect(screen.getByTestId("consent-sheet").textContent).toContain("вариант 3")
  })

  it("prints only the summary when the consent is off", () => {
    const off = data({})
    off.preopDocuments = { summaryEnabled: true, consentEnabled: false, layout: "B", templates: null }
    renderPages(off)
    expect(screen.queryByTestId("consent-sheet")).toBeNull()
  })
})

describe("the planned anaesthesia", () => {
  it("prints on the plan and the consent's line when recorded", () => {
    renderPages(data({ plannedAnaesthesia: { techniques: ["GENERAL_TIVA"], airwayDevices: ["LMA"], vascularAccesses: [{ site: "ART_RADIAL" }] } }))
    expect(screen.getByTestId("preop-summary-sheet").textContent).toContain("Обща анестезия: тотална интравенозна анестезия (ТИВА); Ларингеална маска (LMA); Артериален достъп (Arteria radialis)")
    expect(screen.getByTestId("consent-planned-anaesthesia").textContent).toBe("Обща анестезия: тотална интравенозна анестезия (ТИВА); Ларингеална маска (LMA); Артериален достъп (Arteria radialis)")
  })

  it("leaves both lines for the pen when nothing is planned", () => {
    renderPages(data({}))
    expect(screen.queryByTestId("consent-planned-anaesthesia")).toBeNull()
  })

  it("prints the doctor's title once and latex once", () => {
    renderPages(data({ allergies: true, latexAllergy: true, allergyDetails: [{ label: "Латекс" }] }, { createdBy: { name: "д-р А. Николов", title: "д-р" } }))
    expect(screen.getByTestId("preop-summary-allergy").textContent).toBe("АЛЕРГИЯ: Латекс")
    expect(screen.getByTestId("preop-summary-sheet").textContent).not.toContain("д-р д-р")
  })
})

describe("the consent's fasting list", () => {
  it("prints the hours assigned to the child at the preop visit", () => {
    renderPages(data({ ageYears: 7, pediatricFasting: [
      { category: "CLEAR_FLUIDS", hoursBefore: 1, policyId: "APAGBI_FASTING", policyVersion: "2023" },
      { category: "SOLID_FOOD_OR_COW_MILK", hoursBefore: 6, policyId: "APAGBI_FASTING", policyVersion: "2023" },
    ] }))
    const consent = screen.getByTestId("consent-sheet").textContent ?? ""
    expect(consent).toContain("вода или чай — 1 час преди анестезията;")
    expect(consent).toContain("друга храна или краве мляко — 6 часа преди анестезията.")
    expect(consent).not.toContain("друга храна — 8 часа")
  })
})

describe("the Broselow colour", () => {
  const child = { ageValue: 4, ageUnit: "YEARS", ageYears: 4, heightCm: 100, weightKg: 16 }

  it("is printed beside a child's measurements, named so a black-and-white copy still says it", () => {
    render(<PreopSummarySheet locale="bg" printedAt={PRINTED} data={data(child, { clinicalMode: "PEDIATRIC" })} />)
    const badge = screen.getByTestId("broselow-badge")
    expect(badge.dataset.zone).toBe("WHITE")
    expect(badge.textContent).toContain("Broselow Бял")
    expect(badge.textContent).toContain("по ръст")
  })

  it("is on the children's Document №2 as well, and in English", () => {
    renderPages(data({ ...child, heightCm: 115 }, { clinicalMode: "PEDIATRIC" }, "A"), "en")
    const badge = screen.getByTestId("broselow-badge")
    expect(badge.dataset.zone).toBe("BLUE")
    expect(badge.textContent).toContain("Broselow Blue")
  })

  it("falls back to weight when no height was recorded", () => {
    render(<PreopSummarySheet locale="en" printedAt={PRINTED} data={data({ ...child, heightCm: null, weightKg: 13 }, { clinicalMode: "PEDIATRIC" })} />)
    expect(screen.getByTestId("broselow-badge").dataset.zone).toBe("YELLOW")
    expect(screen.getByTestId("broselow-badge").textContent).toContain("by weight")
  })

  it("is not printed for an adult", () => {
    render(<PreopSummarySheet locale="en" printedAt={PRINTED} data={data({ heightCm: 100, weightKg: 16 }, { clinicalMode: "ADULT" })} />)
    expect(screen.queryByTestId("broselow-badge")).toBeNull()
  })
})

describe("the ward orders and medication instructions", () => {
  const ORDERS = {
    preopWardOrders: [
      { id: "1", optionKey: "CORRECT_ELECTROLYTES", kind: "SIMPLE", labelEn: "Correct electrolyte disturbances", labelBg: "Корекция на дисйонемия", conceptId: 4171615, specialtyKey: null, specialtyLabelEn: null, specialtyLabelBg: null, labTest: null, labLoinc: null },
      { id: "2", optionKey: "CONSULTATION", kind: "CONSULT", labelEn: "Consultation with", labelBg: "Консултация с", conceptId: 4304361, specialtyKey: "1004", specialtyLabelEn: "Internal diseases", specialtyLabelBg: "Вътрешни болести", labTest: null, labLoinc: null },
      { id: "3", optionKey: "INVESTIGATE", kind: "LAB", labelEn: "Investigate", labelBg: "Изследване на", conceptId: 4013385, specialtyKey: null, specialtyLabelEn: null, specialtyLabelBg: null, labTest: "INR", labLoinc: "6301-6" },
    ],
    preopMedicationInstructions: [
      { id: "a", optionKey: "STOP_BEFORE_SURGERY", labelEn: "Stop taking", labelBg: "Спрете приема на", conceptId: 764611, medicationLabel: "Metformin", medicationInn: "metformin", medicationAtc: null, hoursBefore: 48 },
      { id: "b", optionKey: "DO_NOT_STOP", labelEn: "Don't stop taking", labelBg: "Не спирайте приема на", conceptId: 0, medicationLabel: "Bisoprolol", medicationInn: null, medicationAtc: null, hoursBefore: null },
    ],
  }

  it("prints both lists on the summary, in the sheet's language", () => {
    render(<PreopSummarySheet locale="bg" printedAt={PRINTED} data={data(ORDERS)} />)
    expect(screen.getByTestId("preop-summary-ward-orders").textContent).toBe("Корекция на дисйонемияКонсултация с Вътрешни болестиИзследване на INR")
    expect(screen.getByTestId("preop-summary-medication-instructions").textContent)
      .toBe("Спрете приема на Metformin 48 h (2 дни) преди операциятаНе спирайте приема на Bisoprolol")
  })

  it("prints no heading for a case without orders", () => {
    render(<PreopSummarySheet locale="en" printedAt={PRINTED} data={data({})} />)
    expect(screen.queryByTestId("preop-summary-ward-orders")).toBeNull()
    expect(screen.queryByTestId("preop-summary-medication-instructions")).toBeNull()
  })

  it("fills in Document №2's own rows, and keeps the pen lines when there is nothing to fill", () => {
    const { unmount } = render(<>{preopDocumentPages({ data: data(ORDERS, {}, "A"), locale: "en", printedAt: PRINTED, techniques: [] }).map(({ key, page }) => <div key={key}>{page}</div>)}</>)
    const sheet = screen.getAllByTestId("preop-summary-sheet")[0]!.textContent ?? ""
    expect(sheet).toContain("Stop taking Metformin 48 h (2 days) before the operation")
    expect(sheet).toContain("Continue taking Bisoprolol")
    expect(sheet).toContain("consultation with Internal diseases")
    expect(sheet).toContain("Correct electrolyte disturbances")
    expect(sheet).toContain("Investigate INR")
    expect(sheet).not.toContain("days before the operation")
    unmount()
    render(<>{preopDocumentPages({ data: data({}, {}, "A"), locale: "en", printedAt: PRINTED, techniques: [] }).map(({ key, page }) => <div key={key}>{page}</div>)}</>)
    expect(screen.getAllByTestId("preop-summary-sheet")[0]!.textContent).toContain("days before the operation")
  })

  it("tells the patient what to take and what to stop, on the page that goes home", () => {
    renderPages(data(ORDERS, {}, "E"), "bg")
    expect(screen.getByTestId("preop-patient-take").textContent).toContain("Bisoprolol")
    expect(screen.getByTestId("preop-patient-stop").textContent).toContain("Metformin — спрете 48 h (2 дни) преди операцията")
  })

  const PREMED = { preopPremedicationOrders: { DAY_BEFORE: "Midazolam 7.5 mg PO", MORNING: "Pantoprazole 40 mg PO; Midazolam 3.75 mg PO" } }

  it("prints the premedication ordered for the ward, a line per phase", () => {
    render(<PreopSummarySheet locale="en" printedAt={PRINTED} data={data(PREMED)} />)
    const lines = [...screen.getByTestId("preop-summary-premedication").querySelectorAll("li")].map(li => li.textContent)
    expect(lines).toEqual(["on the evening before the operation: Midazolam 7.5 mg PO", "on the morning of the operation: Pantoprazole 40 mg PO, Midazolam 3.75 mg PO"])
    render(<PreopSummarySheet locale="en" printedAt={PRINTED} data={data({ preopPremedicationOrders: { DAY_BEFORE: "", MORNING: "" } })} />)
    expect(screen.getAllByTestId("preop-summary-premedication")).toHaveLength(1)
  })

  it("fills Document №2's premedication row, and adds the evening only when ordered", () => {
    const pages = (preop: Record<string, unknown>) => render(<>{preopDocumentPages({ data: data(preop, {}, "A"), locale: "en", printedAt: PRINTED, techniques: [] }).map(({ key, page }) => <div key={key}>{page}</div>)}</>)
    const { unmount } = pages(PREMED)
    expect(screen.getByTestId("doc2-premed-night").textContent).toContain("Midazolam 7.5 mg PO")
    expect(screen.getByTestId("doc2-premed-morning").textContent).toContain("Pantoprazole 40 mg PO, Midazolam 3.75 mg PO")
    unmount()
    pages({})
    expect(screen.queryByTestId("doc2-premed-night")).toBeNull()
    expect(screen.queryByTestId("doc2-premed-morning")).toBeNull()
  })
})

describe("the report layout (2026-12-11)", () => {
  const sections = () => [...screen.getByTestId("preop-summary-sheet").querySelectorAll("[data-section]")].map(node => (node as HTMLElement).dataset.section)

  it("prints every preop field that was filled in: exam, notes, airway extras, readings that could not be taken", () => {
    render(<PreopSummarySheet locale="bg" printedAt={PRINTED} data={data({
      physicalExamReport: "Корем болезнен в дясна илиачна ямка", notes: "Пълен стомах — RSI",
      mallampati: "II", retrognathia: true, facialHair: true, cormackLehane: "III", airwayUnobtainable: false,
      bpSystolic: 148, bpDiastolic: 92, heartRateUnobtainable: true, asaScore: "II", emergencySurgery: true,
      familyAnesthesiaProblems: true, familyAnesthesiaDetails: "Майка: продължително събуждане",
      plannedProcedure: "Апендектомия", procedureUndetermined: true,
    })} />)
    const sheet = screen.getByTestId("preop-summary-sheet").textContent ?? ""
    expect(sheet).toContain("Корем болезнен в дясна илиачна ямка")
    expect(sheet).toContain("Пълен стомах — RSI")
    expect(sheet).toContain("Ретрогнатия")
    expect(sheet).toContain("Брада / лицево окосмяване")
    expect(sheet).toContain("Cormack–Lehane (прогнозна): III")
    expect(sheet).toContain("АН 148/92")
    expect(sheet).toContain("СЧ неизмерим")
    expect(sheet).toContain("Майка: продължително събуждане")
    expect(sheet).toContain("обемът ще се определи по време на операцията")
    expect(screen.getByTestId("preop-summary-asa").textContent).toBe("II E")
  })

  it("prints every laboratory result, flagged against its range", () => {
    render(<PreopSummarySheet locale="en" printedAt={PRINTED} data={data({ labResults: [
      { test: "Haemoglobin (Hb)", value: "142", unit: "g/L" },
      { test: "Leucocytes (WBC)", value: "14.2", unit: "×10⁹/L" },
      ...Array.from({ length: 18 }, (_, index) => ({ test: `Test ${index}`, value: String(index + 1), unit: "u" })),
    ] })} />)
    const rows = screen.getByTestId("preop-summary-labs").querySelectorAll("tbody tr")
    expect(rows).toHaveLength(20)
    expect((rows[0] as HTMLElement).dataset.flag).toBe("none")
    expect((rows[1] as HTMLElement).dataset.flag).toBe("high")
    expect(rows[1]!.textContent).toContain("↑ high")
  })

  it("prints the fasting hours in the side column, and a line for the pen when none were set", () => {
    const { unmount } = render(<PreopSummarySheet locale="en" printedAt={PRINTED} data={data({ pediatricFasting: [{ category: "CLEAR_FLUIDS", hoursBefore: 2 }, { category: "SOLID_FOOD_OR_COW_MILK", hoursBefore: 6 }] })} />)
    expect(screen.getByTestId("preop-summary-fasting").textContent).toBe("2 hClear fluids6 hSolid food or cow's milk")
    unmount()
    render(<PreopSummarySheet locale="en" printedAt={PRINTED} data={data({})} />)
    expect(screen.getByTestId("preop-summary-fasting-pen")).toBeTruthy()
  })

  it("leaves out an empty section and numbers the rest without a gap", () => {
    render(<PreopSummarySheet locale="en" printedAt={PRINTED} data={data({ plannedProcedure: "Appendicectomy", labResults: [] }, { preopQuestionnaire: [] })} />)
    expect(sections()).toEqual(["case", "conclusion"])
    const headings = [...screen.getByTestId("preop-summary-sheet").querySelectorAll("[data-section] h3")].map(node => node.textContent)
    expect(headings).toEqual(["I. Diagnosis and operation", "II. Conclusion"])
  })
})

describe("nil by mouth on the sheet (10.14.0)", () => {
  it("prints an adult's order in the side column and in words for the ward", () => {
    render(<PreopSummarySheet locale="bg" printedAt={PRINTED} data={data({ adultFasting: [{ category: "CLEAR_FLUIDS", hoursBefore: 2 }, { category: "LIGHT_MEAL", hoursBefore: 6 }] }, { clinicalMode: "ADULT" })} />)
    expect(screen.getByTestId("preop-summary-fasting").textContent).toContain("6 hЛека храна")
    expect(screen.getByTestId("preop-summary-fasting-order").textContent).toContain("Гладуване: Бистри течности 2 h, лека храна 6 h преди операцията")
    expect(screen.queryByTestId("preop-summary-full-stomach")).toBeNull()
  })

  it("prints an emergency's last intake, from when it is fasted, and a full stomach", () => {
    render(<PreopSummarySheet locale="bg" printedAt={PRINTED} data={data({
      emergencySurgery: true, adultFasting: [{ category: "CLEAR_FLUIDS", hoursBefore: 2 }],
      fastingIntake: [{ category: "CLEAR_FLUIDS", lastAt: "2026-12-11T04:00:00.000Z" }], currentMedications: [{ label: "Семаглутид", atcCode: "A10BJ06" }],
    }, { clinicalMode: "ADULT" })} />)
    expect(screen.getByTestId("preop-summary-fasted-from").textContent).toContain("06:00")
    expect(screen.getByTestId("preop-summary-fasted-from").textContent).toContain("на гладно от 08:00")
    expect(screen.getByTestId("preop-summary-full-stomach").textContent).toContain("Пълен стомах – RSI")
    expect(screen.queryByTestId("preop-summary-fasting-order")).toBeNull()
  })

  it("prints that nobody knows the last intake", () => {
    render(<PreopSummarySheet locale="bg" printedAt={PRINTED} data={data({ emergencySurgery: true, fastingIntakeUnknown: true }, { clinicalMode: "ADULT" })} />)
    expect(screen.getByTestId("preop-summary-intake-unknown").textContent).toBe("Последният прием е неизвестен")
    expect(screen.queryByTestId("preop-summary-fasting-pen")).toBeNull()
  })
})
