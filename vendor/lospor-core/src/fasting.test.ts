import { describe, expect, it } from "vitest"
import {
  ADULT_FASTING_POLICY,
  fastedFromTimes,
  fastingAssignmentsFor,
  fastingOrderText,
  fastingPolicyFor,
  fullStomachReasons,
  HOSPITAL_FASTING_POLICY_ID,
  isAssignmentBelowPolicy,
  lastIntakeInstant,
  PEDIATRIC_FASTING_POLICY,
  aspirationRisksOnRecord,
  pregnancyOnRecord,
  fastingOverview,
} from "./fasting"
import { defaultPreopSectionConfig, preopSectionConfigFor } from "./preop-orders"

const SOFIA = "Europe/Sofia"

describe("nil by mouth for both populations (10.14.0)", () => {
  it("gives adults 2 h clear fluids, 6 h milk and a light meal, 8 h fatty food", () => {
    expect(fastingAssignmentsFor(fastingPolicyFor("ADULT")).map(row => [row.category, row.hoursBefore])).toEqual([
      ["CLEAR_FLUIDS", 2], ["NON_HUMAN_MILK", 6], ["LIGHT_MEAL", 6], ["FATTY_MEAL", 8],
    ])
    expect(fastingPolicyFor("ADULT")).toBe(ADULT_FASTING_POLICY)
    expect(fastingPolicyFor("PEDIATRIC")).toBe(PEDIATRIC_FASTING_POLICY)
  })

  it("follows the hospital's own times, and names them as the hospital's", () => {
    const policy = fastingPolicyFor("ADULT", { CLEAR_FLUIDS: 1, LIGHT_MEAL: 6, BREAST_MILK: 3, FATTY_MEAL: 30 })
    expect(policy.id).toBe(HOSPITAL_FASTING_POLICY_ID)
    expect(policy.minimumHours).toEqual({ CLEAR_FLUIDS: 1, NON_HUMAN_MILK: 6, LIGHT_MEAL: 6, FATTY_MEAL: 8 })
    // The guideline's own times are still the guideline.
    expect(fastingPolicyFor("ADULT", { CLEAR_FLUIDS: 2 })).toBe(ADULT_FASTING_POLICY)
  })

  it("warns on an assignment shorter than the policy", () => {
    expect(isAssignmentBelowPolicy({ category: "FATTY_MEAL", hoursBefore: 6 }, ADULT_FASTING_POLICY)).toBe(true)
    expect(isAssignmentBelowPolicy({ category: "CLEAR_FLUIDS", hoursBefore: 2 }, ADULT_FASTING_POLICY)).toBe(false)
  })

  it("reads a typed last intake as the latest such time not after now", () => {
    const now = new Date("2026-12-12T01:00:00Z") // 03:00 in Sofia
    expect(lastIntakeInstant("22:30", now, SOFIA)).toBe("2026-12-11T20:30:00.000Z")
    expect(lastIntakeInstant("02:15", now, SOFIA)).toBe("2026-12-12T00:15:00.000Z")
    expect(lastIntakeInstant("25:00", now, SOFIA)).toBeNull()
  })

  it("says from when an emergency counts as fasted, longest wait first", () => {
    const rows = fastedFromTimes([
      { category: "CLEAR_FLUIDS", lastAt: "2026-12-11T20:30:00Z" },
      { category: "FATTY_MEAL", lastAt: "2026-12-11T18:00:00Z" },
    ], ADULT_FASTING_POLICY, SOFIA)
    expect(rows.map(row => [row.category, row.lastClock, row.fastedClock, row.nextDay])).toEqual([
      ["FATTY_MEAL", "20:00", "04:00", true],
      ["CLEAR_FLUIDS", "22:30", "00:30", true],
    ])
  })

  it("reads the risk factors from the record", () => {
    expect(aspirationRisksOnRecord({
      medications: [{ label: "Ozempic", atcCode: "A10BJ06" }, { label: "Tramadol", atcCode: "N02AX02" }],
      comorbidities: [{ label: "ГЕРБ", code: "K21.9" }],
      diagnoses: [{ label: "Илеус", code: "K56.7" }],
      pregnant: true,
    })).toEqual(["GLP1_AGONIST", "GERD_HIATAL_HERNIA", "BOWEL_OBSTRUCTION", "PREGNANCY", "OPIOIDS"])
    expect(aspirationRisksOnRecord({})).toEqual([])
  })

  it("does not mistake other reflux or obstruction for a full stomach", () => {
    expect(aspirationRisksOnRecord({
      diagnoses: [{ label: "Vesicoureteral reflux", code: "N13.7" }, { label: "Urinary tract obstruction" }, { label: "Артериална непроходимост" }, { label: "Везикоуретерален рефлукс" }],
    })).toEqual([])
    expect(aspirationRisksOnRecord({ diagnoses: [{ label: "Gastro-oesophageal reflux disease" }, { label: "Small bowel obstruction" }] }))
      .toEqual(["GERD_HIATAL_HERNIA", "BOWEL_OBSTRUCTION"])
    expect(aspirationRisksOnRecord({ comorbidities: [{ label: "Reflux", code: "N13.7" }] })).toEqual([])
    for (const label of ["Непроходимост на тънките черва", "Механична непроходимост", "Pyloric obstruction", "Gastric outlet obstruction", "Адхезивна непроходимост"]) {
      expect(aspirationRisksOnRecord({ diagnoses: [{ label }] }), label).toEqual(["BOWEL_OBSTRUCTION"])
    }
    expect(aspirationRisksOnRecord({ diagnoses: [{ label: "Артериална непроходимост" }, { label: "Obstruction of the ureter" }] })).toEqual([])
    // The common Bulgarian abbreviation, and a bare "reflux" with no code, still count.
    expect(aspirationRisksOnRecord({ comorbidities: [{ label: "ГЕРБ" }] })).toEqual(["GERD_HIATAL_HERNIA"])
    expect(aspirationRisksOnRecord({ comorbidities: [{ label: "Рефлукс" }] })).toEqual(["GERD_HIATAL_HERNIA"])
    expect(aspirationRisksOnRecord({ comorbidities: [{ label: "Везикоуретерален рефлукс" }, { label: "Vesicoureteral reflux" }, { label: "Reflux nephropathy" }] })).toEqual([])
  })

  it("treats an emergency, an unknown intake and any factor on the record as a full stomach", () => {
    expect(fullStomachReasons({})).toEqual([])
    expect(fullStomachReasons({ emergency: true, intakeUnknown: true, risks: ["OPIOIDS", "NOT_A_FACTOR", "OPIOIDS"] })).toEqual(["EMERGENCY", "INTAKE_UNKNOWN", "OPIOIDS"])
    // Unknown only counts in an emergency: a planned case has an assignment, not a record.
    expect(fullStomachReasons({ intakeUnknown: true })).toEqual([])
  })

  it("writes the ward's order in words, shortest first", () => {
    expect(fastingOrderText(fastingAssignmentsFor(ADULT_FASTING_POLICY), "bg")).toBe(
      "Бистри течности 2 h, мляко 6 h, лека храна 6 h, мазна или пържена храна 8 h преди операцията",
    )
    expect(fastingOrderText([], "en")).toBe("")
  })

  it("switches adult fasting separately from the children's", () => {
    expect(preopSectionConfigFor(null, "ADULT").sections.ADULT_FASTING).toBe(true)
    expect(preopSectionConfigFor(null, "ADULT").sections.PEDIATRIC_FASTING).toBe(false)
    expect(preopSectionConfigFor(null, "PEDIATRIC").sections.ADULT_FASTING).toBe(false)
    expect(defaultPreopSectionConfig("ADULT").fastingMinimumHours).toBeUndefined()
  })
})

describe("fastingOverview (10.14.0)", () => {
  it("reads a planned adult's order, shortest first", () => {
    const overview = fastingOverview({ adultFasting: [{ category: "FATTY_MEAL", hoursBefore: 8 }, { category: "CLEAR_FLUIDS", hoursBefore: 2 }] })
    expect(overview.population).toBe("ADULT")
    expect(overview.order.map(row => row.category)).toEqual(["CLEAR_FLUIDS", "FATTY_MEAL"])
    expect(overview.fullStomach).toEqual([])
  })

  it("reads an emergency's record and flags an intake not fasted from by the start of surgery", () => {
    const overview = fastingOverview({
      emergencySurgery: true, adultFasting: [{ category: "CLEAR_FLUIDS", hoursBefore: 2 }],
      fastingIntake: [{ category: "CLEAR_FLUIDS", lastAt: "2026-12-11T04:00:00.000Z" }, { category: "FATTY_MEAL", lastAt: "2026-12-11T04:00:00.000Z" }],
    }, { timeZone: "Europe/Sofia", surgeryStart: "2026-12-11T07:00:00.000Z" })
    expect(overview.order).toEqual([])
    expect(overview.fastedFrom.map(row => [row.category, row.fastedClock, row.notFastedAtStart])).toEqual([
      ["FATTY_MEAL", "14:00", true], ["CLEAR_FLUIDS", "08:00", false],
    ])
    expect(overview.fullStomach).toEqual(["EMERGENCY"])
  })

  it("keeps an emergency's order when it has no record, and says when nobody knows", () => {
    expect(fastingOverview({ emergencySurgery: true, pediatricFasting: [{ category: "CLEAR_FLUIDS", hoursBefore: 1 }] }).order).toHaveLength(1)
    const unknown = fastingOverview({ emergencySurgery: true, fastingIntakeUnknown: true, currentMedications: [{ label: "Семаглутид", atcCode: "A10BJ06" }] })
    expect(unknown.intakeUnknown).toBe(true)
    expect(unknown.fullStomach).toEqual(["EMERGENCY", "INTAKE_UNKNOWN", "GLP1_AGONIST"])
  })
})

describe("aspiration risk from the record (10.14.0)", () => {
  it("lists what the diagnoses, home medications and pregnancy answer show, with nothing stored", () => {
    const overview = fastingOverview({
      diagnoses: [{ label: "Хиатална херния", code: "K44.9" }],
      currentMedications: [{ label: "Тирзепатид", atcCode: "A10BX16" }],
      preopAnswers: [{ stableKey: "A13_PREGNANCY", state: "YES" }],
    })
    expect(overview.risks).toEqual(["GLP1_AGONIST", "GERD_HIATAL_HERNIA", "PREGNANCY"])
    expect(overview.fullStomach).toEqual(["GLP1_AGONIST", "GERD_HIATAL_HERNIA", "PREGNANCY"])
    expect(fastingOverview({ diagnoses: [] }).risks).toEqual([])
  })

  it("reads the pregnancy answer from the form, the server row or the printed questionnaire", () => {
    expect(pregnancyOnRecord([{ stableKey: "A13_PREGNANCY", state: "YES" }])).toBe(true)
    expect(pregnancyOnRecord([{ question: { stableKey: "A13_PREGNANCY" }, state: "YES" }])).toBe(true)
    expect(pregnancyOnRecord([{ stableKey: "A13_PREGNANCY", answer: "YES" }])).toBe(true)
    expect(pregnancyOnRecord([{ stableKey: "A13_PREGNANCY", state: "NO" }])).toBe(false)
    expect(pregnancyOnRecord(null)).toBe(false)
    expect(fastingOverview({}, { pregnant: true }).risks).toEqual(["PREGNANCY"])
  })
})
