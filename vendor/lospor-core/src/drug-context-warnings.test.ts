import { describe, expect, it } from "vitest"
import { drugContextWarnings, takesAntithrombotic, techniqueContextWarnings } from "./drug-context-warnings"

const med = (label: string, atcCode?: string) => ({ currentMedications: [{ label, atcCode }] })

describe("warnings that need the patient", () => {
  it("warns about a neuraxial block on an anticoagulant, by code or by a typed name in either script", () => {
    for (const patient of [med("Apixaban", "B01AF02"), med("warfarin"), med("Варфарин 5 mg"), med("Плавикс"), med("синтром")]) {
      expect(techniqueContextWarnings(["SPINAL_SINGLE_LUMBAR"], patient).map(w => w.key)).toEqual(["neuraxial_anticoagulant"])
    }
    expect(techniqueContextWarnings(["GENERAL_TIVA"], med("Apixaban", "B01AF02"))).toEqual([])
  })
  it("does not warn for aspirin alone, another medicine, or no record", () => {
    expect(takesAntithrombotic(med("Aspirin", "B01AC06"))).toBe(false)
    expect(takesAntithrombotic(med("Метформин"))).toBe(false)
    expect(techniqueContextWarnings(["EPIDURAL_LUMBAR"], null)).toEqual([])
  })
  it("warns about a drug given by a neuraxial route", () => {
    expect(drugContextWarnings({ name: "Bupivacaine", route: "Intrathecal" }, med("Xarelto", "B01AF01"))).toHaveLength(1)
    expect(drugContextWarnings({ name: "Bupivacaine", route: "IV" }, med("Xarelto", "B01AF01"))).toEqual([])
  })
  it("warns about ketorolac with renal failure or an anticoagulant", () => {
    const keys = (patient: object) => drugContextWarnings({ name: "Ketorolac" }, patient).map(w => w.key)
    for (const item of [{ code: "N18.4" }, { code: "N17.9" }, { code: "Z99.2" }, { label: "ХБН III ст." }, { label: "Хронична бъбречна недостатъчност" }, { label: "CKD" }]) {
      expect(keys({ comorbidities: [item] })).toEqual(["ketorolac_renal"])
    }
    for (const item of [{ code: "N20.0", label: "Бъбречна колика" }, { label: "Бъбречна киста" }, { label: "Дихателна недостатъчност" }]) expect(keys({ comorbidities: [item] })).toEqual([])
    expect(keys({ ...med("Apixaban", "B01AF02"), diagnoses: [{ code: "N18.9" }] })).toEqual(["ketorolac_renal", "ketorolac_anticoagulant"])
    expect(drugContextWarnings({ name: "Paracetamol" }, { comorbidities: [{ code: "N18.4" }] })).toEqual([])
  })
  it("warns about methylergometrine with hypertension or pre-eclampsia only", () => {
    const drug = { name: "Methylergometrine", atcCode: "G02AB01" }
    for (const item of [{ code: "I10" }, { code: "O14.1" }, { label: "прееклампсия" }, { label: "Хипертония" }]) {
      expect(drugContextWarnings(drug, { diagnoses: [item] }).map(w => w.key)).toEqual(["methylergometrine_hypertension"])
    }
    for (const item of [{ code: "I27.0", label: "Pulmonary hypertension" }, { label: "Белодробна хипертония" }, { code: "O12" }]) expect(drugContextWarnings(drug, { comorbidities: [item] })).toEqual([])
    expect(drugContextWarnings({ name: "Oxytocin" }, { diagnoses: [{ code: "I10" }] })).toEqual([])
  })
})
