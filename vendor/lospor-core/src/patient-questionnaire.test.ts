import { describe, expect, it } from "vitest"
import {
  base64UrlDecode,
  base64UrlEncode,
  parsePatientQuestionnairePayload,
  PATIENT_QUESTIONNAIRE,
  patientQuestionnaireFill,
  patientQuestionnaireFlatKeys,
  patientQuestionnaireHospitalCode,
  patientQuestionnaireWardUrl,
  readPatientQuestionnaireHospitalCode,
  splitPatientQuestionnaireQr,
  splitWrittenList,
} from "./patient-questionnaire"

/** Bytes of ASCII text (Core has no TextEncoder in its libraries). */
const ascii = (text: string) => Uint8Array.from(text, ch => ch.charCodeAt(0))

/** One mark per key, Y where asked; "." elsewhere. */
function marks(population: "ADULT" | "PEDIATRIC", set: Record<string, "Y" | "N" | "U">): string {
  return patientQuestionnaireFlatKeys(population).map(key => set[key] ?? ".").join("").replace(/\.+$/, "")
}

describe("base64url", () => {
  it("round-trips every length and refuses what is not base64url", () => {
    for (let n = 0; n < 20; n++) {
      const bytes = Uint8Array.from({ length: n }, (_, i) => (i * 37 + n) & 255)
      expect(base64UrlDecode(base64UrlEncode(bytes))).toEqual(bytes)
    }
    expect(base64UrlDecode("ab+c")).toBeNull()
    expect(base64UrlDecode("abcde")).toBeNull()
  })
})

describe("the hospital's code (10.17.0)", () => {
  it("is a bit per main question, in the list's order, which the page reads back", () => {
    const adult = new Set(["BASE_ALLERGIES", "A15_FUNCTIONAL_STATUS", "A14_BREASTFEEDING"])
    const child = new Set(["BASE_SMOKING", "S2_ALCOHOL_USE"])
    // Pinned: the page (lospor-landing questionnaire/config.js) writes the same for the same choice.
    expect(patientQuestionnaireHospitalCode({ ADULT: adult, PEDIATRIC: child })).toBe("1.AQAAIAQ.AABAAQ")
    expect(readPatientQuestionnaireHospitalCode("#1.AQAAIAQ.AABAAQ")).toEqual({ ADULT: adult, PEDIATRIC: child })
    expect(patientQuestionnaireWardUrl("1.AQAAIAQ.AABAAQ")).toBe("https://questionnaire.lospor.org/#1.AQAAIAQ.AABAAQ")
  })

  it("asks an off population nothing, and ignores a key that is not a main question", () => {
    const code = patientQuestionnaireHospitalCode({ ADULT: new Set(["BASE_ALLERGIES", "A7_DVT", "NOT_A_KEY"]), PEDIATRIC: null })
    expect(readPatientQuestionnaireHospitalCode(code)).toEqual({ ADULT: new Set(["BASE_ALLERGIES"]), PEDIATRIC: new Set() })
    expect(readPatientQuestionnaireHospitalCode("2.AQ.AQ")).toBeNull()
  })

  it("keeps the order a printed code depends on", () => {
    // Appending is fine; moving or removing a question needs a new VERSION.
    expect(PATIENT_QUESTIONNAIRE.ADULT.slice(0, 3).map(item => item.key)).toEqual(["BASE_ALLERGIES", "BASE_LATEX_ALLERGY", "BASE_UNEXPLAINED_ANAESTHESIA_COMPLICATIONS"])
    expect(PATIENT_QUESTIONNAIRE.ADULT).toHaveLength(35)
    expect(PATIENT_QUESTIONNAIRE.PEDIATRIC).toHaveLength(25)
    expect(patientQuestionnaireFlatKeys("ADULT")).toHaveLength(58)
    expect(patientQuestionnaireFlatKeys("PEDIATRIC")).toHaveLength(42)
  })
})

describe("a scanned answer code", () => {
  it("is ours only with our prefix", () => {
    expect(splitPatientQuestionnaireQr("https://example.org")).toBeNull()
    expect(base64UrlEncode(ascii("{}"))).toBe("e30")
    expect(splitPatientQuestionnaireQr("LOSPORQ1J:e30")).toEqual({ compressed: false, bytes: ascii("{}") })
    // {"v":1} deflated the way the page does it (CompressionStream "deflate-raw"); the app inflates it.
    const split = splitPatientQuestionnaireQr("LOSPORQ1D:q1YqU7IyrAUA")
    expect(split?.compressed).toBe(true)
    expect(split?.bytes).toEqual(base64UrlDecode("q1YqU7IyrAUA"))
  })

  it("is refused when its version, population or marks are not this version's", () => {
    expect(parsePatientQuestionnairePayload({ v: 1, c: 2, p: "A", q: "" })).toBeNull()
    expect(parsePatientQuestionnairePayload({ v: 1, c: 1, p: "X", q: "" })).toBeNull()
    expect(parsePatientQuestionnairePayload({ v: 1, c: 1, p: "A", q: "YZ" })).toBeNull()
    expect(parsePatientQuestionnairePayload({ v: 1, c: 1, p: "A", q: "Y".repeat(59) })).toBeNull()
    expect(parsePatientQuestionnairePayload([])).toBeNull()
  })

  it("fills baseline fields, the other answers, allergens, comorbidities and medications", () => {
    const json = {
      v: 1, c: 1, l: "bg", p: "A",
      q: marks("ADULT", {
        BASE_ALLERGIES: "Y", BASE_LATEX_ALLERGY: "N", BASE_STOPBANG_SNORING: "U",
        BASE_UNEXPLAINED_ANAESTHESIA_COMPLICATIONS: "Y", A6_POST_ANAESTHESIA_CONFUSION: "Y",
        A9_TRANSFUSION_HISTORY: "Y", A9_TRANSFUSION_REACTION: "N",
        A13_PREGNANCY: "Y", A4_ADL_DEPENDENCE: "Y", S2_ALCOHOL_USE: "N",
      }),
      x: { BASE_ALLERGIES_DETAIL: "Penicillin, iodine", A13_GESTATIONAL_AGE_KNOWN: 12, A15_FUNCTIONAL_STATUS: "PARTIAL", A4_ADL: ["A4_ADL_WALKING"] },
      a: 34, s: "F", h: 168, w: 61,
      i: ["J45", "K25–K27", "OTHER", "NOPE"], o: "Gout", m: "Euthyrox 50, Concor 5mg",
    }
    const payload = parsePatientQuestionnairePayload(JSON.parse(JSON.stringify(json)))
    expect(payload).not.toBeNull()
    const fill = patientQuestionnaireFill(payload!)
    expect(fill).toMatchObject({ population: "ADULT", age: 34, sex: "FEMALE", heightCm: 168, weightKg: 61 })
    // "Don't know" leaves a baseline field as it is: it has no third state.
    expect(fill.fields).toEqual({ allergies: true, latexAllergy: false, unexplainedAnaesthesiaComplications: true })
    const byKey = new Map(fill.answers.map(answer => [answer.stableKey, answer]))
    expect(byKey.get("A6_POST_ANAESTHESIA_CONFUSION")).toEqual({ stableKey: "A6_POST_ANAESTHESIA_CONFUSION", state: "YES", optionKey: "YES" })
    expect(byKey.get("A9_PREVIOUS_TRANSFUSION")?.state).toBe("YES")
    expect(byKey.get("A9_TRANSFUSION_REACTION")?.state).toBe("NO")
    expect(byKey.get("A13_GESTATIONAL_AGE_KNOWN")).toMatchObject({ state: "YES", valueNumber: 12 })
    expect(byKey.get("A15_FUNCTIONAL_STATUS")).toMatchObject({ state: "YES", optionKey: "PARTIALLY_DEPENDENT" })
    expect(byKey.get("A4_ADL_WALKING")?.state).toBe("YES")
    expect(byKey.get("A4_ADL_WASHING")?.state).toBe("NO")
    expect(byKey.get("S2_ALCOHOL_USE")?.state).toBe("NO")
    expect(byKey.has("BASE_STOPBANG_SNORING")).toBe(false)
    expect(fill.allergens).toEqual(["Penicillin", "iodine"])
    expect(fill.comorbidities).toEqual([
      { code: "J45", labelEn: "Asthma", labelBg: "Бронхиална астма" },
      { code: "K27", labelEn: "Peptic ulcer", labelBg: "Пептична язва" },
      { code: null, labelEn: "Gout", labelBg: "Gout" },
    ])
    expect(fill.medications).toEqual(["Euthyrox 50", "Concor 5mg"])
  })

  it("leaves every question the patient does not know as it is: the profile has no such answer and would refuse the save", () => {
    const unknown = Object.fromEntries(patientQuestionnaireFlatKeys("ADULT").map(key => [key, "U" as const]))
    const payload = parsePatientQuestionnairePayload({ v: 1, c: 1, p: "A", q: marks("ADULT", { ...unknown, S2_ALCOHOL_USE: "N" }) })
    const fill = patientQuestionnaireFill(payload!)
    expect(fill.answers).toEqual([{ stableKey: "S2_ALCOHOL_USE", state: "NO", optionKey: "NO" }])
    expect(fill.fields).toEqual({})
  })

  it("reads a child's code against the children's list", () => {
    const payload = parsePatientQuestionnairePayload({ v: 1, c: 1, p: "C", q: marks("PEDIATRIC", { P1_PREMATURITY_NICU: "Y", P1_BORN_BEFORE_37_WEEKS: "Y", BASE_COLDS_APPLICABLE: "Y" }), x: { P1_GESTATIONAL_AGE_KNOWN: 33 }, i: ["Q24.9"], s: "M" })
    const fill = patientQuestionnaireFill(payload!)
    expect(fill.population).toBe("PEDIATRIC")
    expect(fill.sex).toBe("MALE")
    expect(fill.fields).toEqual({ coldsApplicable: true })
    expect(fill.answers.find(answer => answer.stableKey === "P1_GESTATIONAL_AGE_KNOWN")).toMatchObject({ valueNumber: 33 })
    expect(fill.comorbidities).toEqual([{ code: "Q24.9", labelEn: "Congenital heart defect", labelBg: "Вроден сърдечен порок" }])
  })

  it("splits a written list at commas, semicolons and new lines", () => {
    expect(splitWrittenList(" a , b;c\n\n d ")).toEqual(["a", "b", "c", "d"])
    expect(splitWrittenList(null)).toEqual([])
  })
})
