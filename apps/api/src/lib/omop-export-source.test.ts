import { describe, expect, it, vi } from "vitest"

vi.mock("server-only", () => ({}))

import { CASE_SELECT, redactEventFreeText, redactExportRow } from "@/lib/omop-export-source"

type Row = Parameters<typeof redactExportRow>[0]

function exportRow(): Row {
  return {
    preop: {
      diagnosis: "Appendicitis, seen by Dr Petrov",
      plannedProcedure: "Laparoscopic appendectomy",
      allergyDetails: "penicillin rash",
      currentMedications: "metformin",
      familyAnesthesiaDetails: "brother had trouble waking",
      difficultAirwayNotes: "short neck",
      medications: [{ nameRaw: "Aspirin 100mg", inn: "acetylsalicylic acid", atcCode: "B01AC06" }],
      assessmentAnswers: [{ state: "YES", optionKey: null, valueText: "call Elena Dimitrova 0888123456" }],
    },
    events: [{ label: "line inserted", value: "left radial" }],
    complications: [{ note: "brief desaturation" }],
    intraop: {
      complications: "none",
      premedicationEvening: "diazepam",
      premedicationMorning: "none",
      keyEvents: { log: [{ id: "e1", note: "patient anxious" }] },
      premedicationRows: [{ nameRaw: "Midazolam 2mg" }],
    },
  } as unknown as Row
}

describe("the export policy's free-text control", () => {
  // Administrators have been offered this setting since 1.0.0. It was
  // validated, persisted and audit-logged, and nothing read it: free text was
  // redacted and sent whatever the answer. Switching it off appeared to work.

  it("sends redacted free text when the policy allows it", () => {
    const row = redactExportRow(exportRow(), { includeRedactedText: true })
    expect(row.preop?.plannedProcedure).toBe("Laparoscopic appendectomy")
    expect(row.intraop?.premedicationEvening).toBe("diazepam")
    expect(row.events[0].label).toBe("line inserted")
  })

  it("defaults to allowing it, so an unset policy behaves as before", () => {
    const row = redactExportRow(exportRow())
    expect(row.preop?.plannedProcedure).toBe("Laparoscopic appendectomy")
    expect(row.complications[0].note).toBe("brief desaturation")
  })

  it("drops every free-text field when the policy refuses it", () => {
    const row = redactExportRow(exportRow(), { includeRedactedText: false })
    expect(row.preop?.allergyDetails).toBeNull()
    expect(row.preop?.currentMedications).toBeNull()
    expect(row.preop?.familyAnesthesiaDetails).toBeNull()
    expect(row.preop?.difficultAirwayNotes).toBeNull()
    expect(row.intraop?.complications).toBeNull()
    expect(row.intraop?.premedicationEvening).toBeNull()
    expect(row.intraop?.premedicationMorning).toBeNull()
    expect(row.events[0].label).toBeNull()
    expect(row.events[0].value).toBeNull()
    expect(row.complications[0].note).toBeNull()
  })

  // A typed answer to a preoperative question leaves as an observation value
  // (10.5.0): cleaned when text may leave, withheld when it may not.
  it("treats a typed preoperative answer as free text", () => {
    const allowed = redactExportRow(exportRow(), { includeRedactedText: true })
    expect(allowed.preop?.assessmentAnswers[0].valueText).not.toMatch(/Elena Dimitrova|0888123456/)
    expect(allowed.preop?.assessmentAnswers[0].state).toBe("YES")
    const refused = redactExportRow(exportRow(), { includeRedactedText: false })
    expect(refused.preop?.assessmentAnswers[0].valueText).toBeNull()
    expect(refused.preop?.assessmentAnswers[0].state).toBe("YES")
  })

  it("empties, rather than drops, the fields the export types as required", () => {
    const row = redactExportRow(exportRow(), { includeRedactedText: false })
    expect(row.preop?.diagnosis).toBe("")
    expect(row.preop?.plannedProcedure).toBe("")
    expect(row.preop?.medications[0].nameRaw).toBe("")
    expect(row.intraop?.premedicationRows[0].nameRaw).toBe("")
  })

  it("empties the freeform timetable without removing the record around it", () => {
    // Dropping keyEvents entirely would take the structured intraoperative
    // record with it, which is the clinical substance of the export.
    const row = redactExportRow(exportRow(), { includeRedactedText: false })
    expect(row.intraop?.keyEvents).toEqual({})
    expect(row.intraop).not.toBeNull()
  })

  it("leaves coded fields alone in both directions", () => {
    // Vocabulary entries are not prose. Dropping them would empty the export of
    // the clinical content it exists to carry.
    for (const includeRedactedText of [true, false]) {
      const row = redactExportRow(exportRow(), { includeRedactedText })
      expect(row.preop?.medications[0].atcCode).toBe("B01AC06")
      expect(row.preop?.medications[0].inn).toBe("acetylsalicylic acid")
    }
  })

  it("takes options as its second argument, not an array index", () => {
    // `rows.map(redactExportRow)` would hand map's index to `options`. It reads
    // as a no-op and silently disables the control on whichever rows are not
    // at index 0.
    const rows = [exportRow(), exportRow()]
    const mapped = rows.map(row => redactExportRow(row, { includeRedactedText: false }))
    expect(mapped.every(row => row.preop?.allergyDetails === null)).toBe(true)
  })
})

describe("the OMOP export source keeps all lab and airway inputs", () => {
  it("selects timestamps, units, source coding, and thresholds for preop labs", () => {
    const select = CASE_SELECT.preop.select
    expect(select.labRows.select).toMatchObject({
      test: true,
      valueNum: true,
      value: true,
      unit: true,
      unitCanon: true,
      loincCode: true,
      sourceVocabulary: true,
      sourceCode: true,
      takenAt: true,
      referenceLow: true,
      referenceHigh: true,
      criticalLow: true,
      criticalHigh: true,
    })
  })

  it("selects intraoperative lab rows and the airway answer flags", () => {
    const select = CASE_SELECT.intraop.select
    expect(select).toMatchObject({
      presentsIntubated: true,
      airwayNotApplicable: true,
    })
    expect(select.labRows.select).toMatchObject({
      unit: true,
      takenAt: true,
      sourceVocabulary: true,
      sourceCode: true,
    })
  })
})

// --- From lospor-api 9.14.2: free text only, coded fields pass through. ---
// 9.14.2: identifying text is no longer refused at save on a hospital
// appliance, so the export is where it is cleaned -- in free text only.
const row914 = {
  id: "c1",
  preop: {
    diagnosis: "Acute Cholecystitis",
    plannedProcedure: "Laparoscopic Cholecystectomy",
    allergyDetails: "Benzylpenicillin Krka",
    currentMedications: "Co-Diovan Novartis",
    familyAnesthesiaDetails: "Майка Мария Иванова, реакция 12.03.1990",
    difficultAirwayNotes: "ЕГН 7501020018 в бележката",
    medications: [
      { nameRaw: "Sodium Chloride", inn: "sodium chloride", atcCode: "B05XA03" },
      // Typed as written (10.6.0): no ATC code, no INN.
      { nameRaw: "Prestarium Neo 5 mg, рецепта от 12.03.2026, тел. 0888123456" },
      { nameRaw: "Ivan Petrov" },
    ],
    assessmentAnswers: [
      { state: "YES", optionKey: "CLEAR_FLUIDS", valueText: "Гладно от 06:00, звъннете на майката Елена Димитрова 0888123456" },
      { state: "YES", optionKey: "YES", valueText: null },
    ],
  },
  events: [{ label: "Propofol Fresenius", value: "Обадете се на Петър Георгиев" }],
  complications: [{ note: "имейл pacient@example.com" }],
  intraop: {
    complications: "Без Особености",
    premedicationEvening: "Midazolam",
    premedicationMorning: null,
    keyEvents: { log: [
      { id: "e1", type: "drug", name: "Sodium Chloride", unit: "mL", note: "дадено от Анна Петрова" },
      { id: "e2", type: "clinical_event", label: "Anaesthesia start" },
    ] },
    premedicationRows: [{ nameRaw: "Midazolam Roche" }],
  },
} as unknown as Row

describe("the OMOP export cleans free text only", () => {
  const out = redactExportRow(row914) as unknown as typeof row914 & Record<string, never>
  const preop = (out as unknown as { preop: Record<string, unknown> }).preop
  const intraop = (out as unknown as { intraop: Record<string, unknown> }).intraop

  it("passes coded vocabulary through untouched", () => {
    expect(preop.diagnosis).toBe("Acute Cholecystitis")
    expect(preop.plannedProcedure).toBe("Laparoscopic Cholecystectomy")
    expect(preop.allergyDetails).toBe("Benzylpenicillin Krka")
    expect(preop.currentMedications).toBe("Co-Diovan Novartis")
    expect((preop.medications as { nameRaw: string }[])[0].nameRaw).toBe("Sodium Chloride")
    expect((out as unknown as { events: { label: string }[] }).events[0].label).toBe("Propofol Fresenius")
    expect((intraop.premedicationRows as { nameRaw: string }[])[0].nameRaw).toBe("Midazolam Roche")
  })

  it("cleans names, dates, ЕГН and email in free text", () => {
    expect(preop.familyAnesthesiaDetails).not.toMatch(/Мария Иванова|12\.03\.1990/)
    expect(preop.difficultAirwayNotes).not.toContain("7501020018")
    expect((out as unknown as { events: { value: string }[] }).events[0].value).not.toContain("Петър Георгиев")
    expect((out as unknown as { complications: { note: string }[] }).complications[0].note).not.toContain("@")
  })

  // A typed answer leaves as the observation value; it used to leave as typed.
  it("cleans the typed answer to a preoperative question, and only that", () => {
    const answers = preop.assessmentAnswers as { state: string; optionKey: string; valueText: string | null }[]
    expect(answers[0].valueText).not.toMatch(/Елена Димитрова|0888123456/)
    expect(answers[0]).toMatchObject({ state: "YES", optionKey: "CLEAR_FLUIDS" })
    expect(answers[1]).toEqual({ state: "YES", optionKey: "YES", valueText: null })
  })

  it("cleans only the typed parts of the event log", () => {
    const log = (intraop.keyEvents as { log: Record<string, unknown>[] }).log
    expect(log[0]).toMatchObject({ name: "Sodium Chloride", unit: "mL" })
    expect(log[0].note).not.toContain("Анна Петрова")
    expect(log[1]).toEqual({ id: "e2", type: "clinical_event", label: "Anaesthesia start" })
  })

  it("accepts a bare event array and leaves other shapes alone", () => {
    expect(redactEventFreeText([{ name: "Propofol Fresenius", comment: "Иван Петров" }]))
      .toEqual([{ name: "Propofol Fresenius", comment: "[REDACTED]" }])
    expect(redactEventFreeText(null)).toBeNull()
  })
})

describe("a current medication typed as written (10.6.0)", () => {
  const preop = (redactExportRow(row914) as unknown as { preop: { medications: { nameRaw: string }[] } }).preop

  it("loses dates and numbers but keeps its trade name, while one picked from the list passes through", () => {
    expect(preop.medications[0].nameRaw).toBe("Sodium Chloride")
    expect(preop.medications[1].nameRaw).toContain("Prestarium Neo 5 mg")
    expect(preop.medications[1].nameRaw).not.toMatch(/12.03.2026|0888123456/)
    // Not a medicine the list knows: the name guess stays on.
    expect(preop.medications[2].nameRaw).not.toContain("Ivan Petrov")
  })

  it("is withheld with the other text where the policy says text may not leave", () => {
    const withheld = (redactExportRow(row914, { includeRedactedText: false }) as unknown as { preop: { medications: { nameRaw: string }[] } }).preop
    expect(withheld.medications.map(row => row.nameRaw)).toEqual(["", "", ""])
  })
})

describe("a diagnosis or comorbidity typed as written (10.9.0)", () => {
  const withTyped = {
    ...row914,
    preop: {
      ...row914.preop,
      diagnoses: [
        { code: "I10", sourceCode: "I10", label: "Essential hypertension" },
        { code: null, sourceCode: null, label: "синдром, пациент Иван Петров 8001011234" },
      ],
      comorbidityRows: [
        { code: null, sourceCode: null, icd10Code: null, label: "family syndrome 8001011234", labelEn: null, labelBg: null },
        { code: "E11", sourceCode: "E11", icd10Code: "E11", label: "Type 2 diabetes", labelEn: "Type 2 diabetes", labelBg: null },
      ],
    },
  } as unknown as Row

  it("is cleaned of an ЕГН and a name before it leaves, while a coded one passes through as it is", () => {
    const preop = (redactExportRow(withTyped) as unknown as { preop: { diagnoses: { label: string }[]; comorbidityRows: { label: string }[] } }).preop
    expect(preop.diagnoses[0]!.label).toBe("Essential hypertension")
    expect(preop.diagnoses[1]!.label).not.toContain("8001011234")
    expect(preop.diagnoses[1]!.label).not.toContain("Иван Петров")
    expect(preop.comorbidityRows[0]!.label).not.toContain("8001011234")
    expect(preop.comorbidityRows[1]!.label).toBe("Type 2 diabetes")
  })

  it("is withheld with the other text when the policy says text may not leave; a coded one still passes", () => {
    const preop = (redactExportRow(withTyped, { includeRedactedText: false }) as unknown as { preop: { diagnoses: { label: string | null }[]; comorbidityRows: { label: string | null }[] } }).preop
    expect(preop.diagnoses[0]!.label).toBe("Essential hypertension")
    expect(preop.diagnoses[1]!.label).toBeNull()
    expect(preop.comorbidityRows[0]!.label).toBeNull()
    expect(preop.comorbidityRows[1]!.label).toBe("Type 2 diabetes")
  })
})
