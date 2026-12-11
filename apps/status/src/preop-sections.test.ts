import { describe, expect, it } from "vitest"
import { preopSectionsShape } from "./control-plane.js"
import { PreopSectionsFormError, newCustomOrderKey, preopSectionsUpdateFromForm } from "./preop-sections-form.js"
import { renderPostopFormEditor, renderPreopOrderListsEditor, renderPreopSectionsEditor } from "./preop-sections-ui.js"
import { preopSectionsFixture } from "./preop-sections.fixture.js"

const REASON = "Ward agreed the change"

describe("a form read on top of the configuration in use (1.7.0)", () => {
  it("changes only the postop sections from the postop form, and sends the rest back as it is", () => {
    const sections = preopSectionsFixture()
    const update = preopSectionsUpdateFromForm(sections, "PEDIATRIC", "postop", {
      section_POSTOP_RECOVERY_VITALS: "true", section_POSTOP_PAIN: "true", section_POSTOP_PONV: "true",
      // PAED left unticked: switched off.
    }, REASON)
    expect(update.sections).toMatchObject({ POSTOP_DELIRIUM: false, POSTOP_PAIN: true, MEDICAL_HISTORY: true, PEDIATRIC_FASTING: true })
    expect(update.orderOptions).toHaveLength(3)
    expect(update.consultSpecialtyKeys).toEqual(["1001"])
    expect(update.reason).toBe(REASON)
  })

  it("does not touch a section the population does not have", () => {
    const update = preopSectionsUpdateFromForm(preopSectionsFixture(), "ADULT", "postop", { section_POSTOP_DELIRIUM: "true" }, REASON)
    expect(update.sections.POSTOP_DELIRIUM).toBe(false)
  })

  it("switches preop sections without changing the postop ones", () => {
    const update = preopSectionsUpdateFromForm(preopSectionsFixture(), "ADULT", "sections", { section_CURRENT_MEDICATIONS: "true" }, REASON)
    expect(update.sections).toMatchObject({ MEDICAL_HISTORY: false, CURRENT_MEDICATIONS: true, MEDICATION_INSTRUCTIONS: false, POSTOP_PAIN: true })
  })

  it("reorders, renames, removes and adds rows of the order lists", () => {
    const update = preopSectionsUpdateFromForm(preopSectionsFixture(), "ADULT", "orders", {
      enabled_NONE: "true", order_NONE: "5",
      enabled_CUSTOM_ABC123: "true", order_CUSTOM_ABC123: "1", labelEn_CUSTOM_ABC123: "Shave and mark", labelBg_CUSTOM_ABC123: "Обръсване и маркиране",
      // STOP left unticked: switched off.
      newList: "MEDICATION_INSTRUCTION", newHoursMode: "REQUIRED", newLabelEn: "Halve the dose", newLabelBg: "Половин доза",
    }, REASON, () => "CUSTOM_NEW1")
    expect(update.orderOptions).toEqual([
      { key: "STOP", list: "MEDICATION_INSTRUCTION", enabled: false },
      { key: "CUSTOM_NEW1", list: "MEDICATION_INSTRUCTION", enabled: true, labelEn: "Halve the dose", labelBg: "Половин доза", hoursMode: "REQUIRED" },
      { key: "CUSTOM_ABC123", list: "WARD_ORDER", enabled: true, labelEn: "Shave and mark", labelBg: "Обръсване и маркиране" },
      { key: "NONE", list: "WARD_ORDER", enabled: true },
    ])
    const removed = preopSectionsUpdateFromForm(preopSectionsFixture(), "ADULT", "orders", { remove_CUSTOM_ABC123: "true", remove_NONE: "true" }, REASON)
    // A bundled row cannot be removed; it stays, switched off.
    expect(removed.orderOptions.map(row => row.key)).toEqual(["STOP", "NONE"])
  })

  it("refuses a new row with only one language", () => {
    expect(() => preopSectionsUpdateFromForm(preopSectionsFixture(), "ADULT", "orders", { newList: "WARD_ORDER", newLabelEn: "Only English" }, REASON))
      .toThrow(PreopSectionsFormError)
  })

  it("keeps the specialties ticked", () => {
    const update = preopSectionsUpdateFromForm(preopSectionsFixture(), "ADULT", "specialties", { spec_1002: "true" }, REASON)
    expect(update.consultSpecialtyKeys).toEqual(["1002"])
  })

  it("makes keys the API accepts for a hospital's own rows", () => {
    expect(newCustomOrderKey()).toMatch(/^CUSTOM_[A-Z0-9_]{1,60}$/)
  })
})

describe("the pages", () => {
  it("accepts the view the API sends", () => {
    expect(preopSectionsShape(preopSectionsFixture())).toBe(true)
    expect(preopSectionsShape({ ...preopSectionsFixture(), configs: { ADULT: { sections: { A: "yes" } } } })).toBe(false)
  })

  it("shows the preop switches without the postop ones, and children's sections for children only", () => {
    const html = renderPreopSectionsEditor(preopSectionsFixture(), "en")
    expect(html).toContain('name="section_MEDICAL_HISTORY"')
    expect(html).not.toContain("section_POSTOP_PAIN")
    expect(html).toContain('data-testid="section-PEDIATRIC_FASTING-PEDIATRIC"')
    expect(html).not.toContain('data-testid="section-PEDIATRIC_FASTING-ADULT"')
    expect(html).toContain("(needs Current medications)")
  })

  it("shows the postop switches, what is always on, the pain scales by age and what a case needs to finalise", () => {
    const html = renderPostopFormEditor(preopSectionsFixture(), "bg")
    expect(html).toContain('data-testid="section-POSTOP_DELIRIUM-PEDIATRIC"')
    expect(html).not.toContain('data-testid="section-POSTOP_DELIRIUM-ADULT"')
    expect(html).toContain("Скор при възстановяване (Aldrete / Steward)")
    expect(html).toContain('data-testid="postop-pain-rules"')
    expect(html).toContain("NIPS")
    expect(html).toContain('data-testid="finalise-requirements"')
    expect(html).toContain('name="part" value="postop"')
  })

  it("lets a bundled row be switched off but only a hospital's own be edited or removed", () => {
    const html = renderPreopOrderListsEditor(preopSectionsFixture(), "en")
    expect(html).toContain('name="enabled_NONE"')
    expect(html).not.toContain('name="labelEn_NONE"')
    expect(html).not.toContain('name="remove_NONE"')
    expect(html).toContain('name="labelEn_CUSTOM_ABC123"')
    expect(html).toContain('name="remove_CUSTOM_ABC123"')
    expect(html).toContain('name="spec_1001" value="true" checked')
  })
})

/**
 * Preop vitals required or optional, and medications typed as written
 * (1.11.0): on the preop sections form, per population, where the API offers
 * them.
 */
describe("the vitals and typed-medication switches (1.11.0)", () => {
  const withSwitches = () => {
    const sections = preopSectionsFixture()
    sections.vitalsSwitches = [
      { key: "required", labelEn: "Vital signs required", labelBg: "Жизнените показатели са задължителни" },
      { key: "bloodPressure", labelEn: "Blood pressure", labelBg: "Артериално налягане" },
      { key: "heartRate", labelEn: "Heart rate", labelBg: "Сърдечна честота" },
      { key: "respiratoryRate", labelEn: "Respiratory rate", labelBg: "Дихателна честота" },
    ]
    sections.medicationsFreeText = { labelEn: "Typed medications", labelBg: "Свободно въведени медикаменти" }
    sections.configs.PEDIATRIC = { ...sections.configs.PEDIATRIC!, vitals: { required: false, bloodPressure: true, heartRate: true, respiratoryRate: true }, medicationsFreeText: true }
    return sections
  }

  it("shows them on the preop form, as each population has them, and not on the postop one", () => {
    const html = renderPreopSectionsEditor(withSwitches(), "bg")
    expect(html).toMatch(/name="vitals_required" value="true" checked data-testid="vitals-required-ADULT"/)
    expect(html).toMatch(/name="vitals_required" value="true" {2}data-testid="vitals-required-PEDIATRIC"/)
    expect(html).toMatch(/name="medications_free_text" value="true" {2}data-testid="medications-free-text-box-ADULT"/)
    expect(html).toMatch(/name="medications_free_text" value="true" checked data-testid="medications-free-text-box-PEDIATRIC"/)
    expect(renderPostopFormEditor(withSwitches(), "bg")).not.toContain("vitals_required")
    expect(preopSectionsShape(withSwitches())).toBe(true)
  })

  it("sends what the form ticked, and nothing from a form that does not carry them", () => {
    const update = preopSectionsUpdateFromForm(withSwitches(), "PEDIATRIC", "sections", { vitals_required: "true", vitals_bloodPressure: "true" }, REASON)
    expect(update.vitals).toEqual({ required: true, bloodPressure: true, heartRate: false, respiratoryRate: false })
    expect(update.medicationsFreeText).toBe(false)
    const orders = preopSectionsUpdateFromForm(withSwitches(), "PEDIATRIC", "orders", {}, REASON)
    expect(orders.vitals).toBeUndefined()
    expect(orders.medicationsFreeText).toBeUndefined()
  })

  it("is left out where the API does not offer it", () => {
    expect(renderPreopSectionsEditor(preopSectionsFixture(), "en")).not.toContain("vitals_required")
    expect(preopSectionsUpdateFromForm(preopSectionsFixture(), "ADULT", "sections", {}, REASON).vitals).toBeUndefined()
  })
})

describe("the typed-diagnosis switch (1.15)", () => {
  const withDiagnoses = () => {
    const sections = preopSectionsFixture()
    sections.diagnosesFreeText = { labelEn: "Typed diagnoses", labelBg: "Свободно въведени диагнози" }
    sections.configs.ADULT = { ...sections.configs.ADULT!, diagnosesFreeText: true }
    return sections
  }

  it("shows it on the preop form, as each population has it, and sends what was ticked", () => {
    const html = renderPreopSectionsEditor(withDiagnoses(), "bg")
    expect(html).toMatch(/name="diagnoses_free_text" value="true" checked data-testid="diagnoses-free-text-box-ADULT"/)
    expect(html).toMatch(/name="diagnoses_free_text" value="true" {2}data-testid="diagnoses-free-text-box-PEDIATRIC"/)
    expect(html).toContain("concept 0")
    expect(preopSectionsShape(withDiagnoses())).toBe(true)
    expect(preopSectionsUpdateFromForm(withDiagnoses(), "ADULT", "sections", { diagnoses_free_text: "true" }, REASON).diagnosesFreeText).toBe(true)
    expect(preopSectionsUpdateFromForm(withDiagnoses(), "ADULT", "sections", {}, REASON).diagnosesFreeText).toBe(false)
    expect(preopSectionsUpdateFromForm(withDiagnoses(), "ADULT", "orders", {}, REASON).diagnosesFreeText).toBeUndefined()
  })

  it("is not shown while the API does not offer it (before the 10.9.0 API is vendored)", () => {
    const sections = preopSectionsFixture()
    expect(renderPreopSectionsEditor(sections, "bg")).not.toContain("diagnoses_free_text")
    expect(preopSectionsUpdateFromForm(sections, "ADULT", "sections", { diagnoses_free_text: "true" }, REASON).diagnosesFreeText).toBeUndefined()
  })
})

describe("the hospital's own fasting hours (1.21.0)", () => {
  const withFasting = () => {
    const sections = preopSectionsFixture()
    sections.fasting = {
      ADULT: { guideline: "ASA 2017 · ESAIC 2011", categories: [
        { key: "CLEAR_FLUIDS", labelEn: "Clear fluids", labelBg: "Бистри течности", guidelineHours: 2 },
        { key: "FATTY_MEAL", labelEn: "Fatty or fried meal", labelBg: "Мазна или пържена храна", guidelineHours: 8 },
      ] },
      PEDIATRIC: { guideline: "APAGBI 2023", categories: [
        { key: "CLEAR_FLUIDS", labelEn: "Clear fluids", labelBg: "Бистри течности", guidelineHours: 1 },
      ] },
    }
    sections.configs.ADULT = { ...sections.configs.ADULT!, fastingMinimumHours: { FATTY_MEAL: 6 } }
    return sections
  }

  it("shows the guideline in grey and the hospital's own hours, per population", () => {
    const html = renderPreopSectionsEditor(withFasting(), "bg")
    expect(html).toContain('name="fasting_FATTY_MEAL" inputmode="decimal" maxlength="4" value="6" placeholder="8" data-testid="fasting-FATTY_MEAL-ADULT"')
    expect(html).toContain('name="fasting_CLEAR_FLUIDS" inputmode="decimal" maxlength="4" value="" placeholder="2" data-testid="fasting-CLEAR_FLUIDS-ADULT"')
    expect(html).toContain('placeholder="1" data-testid="fasting-CLEAR_FLUIDS-PEDIATRIC"')
    expect(html).toContain("APAGBI 2023")
    expect(preopSectionsShape(withFasting())).toBe(true)
  })

  it("sends a number as the hospital's hours and an empty field as the guideline", () => {
    const update = preopSectionsUpdateFromForm(withFasting(), "ADULT", "sections", { fasting_CLEAR_FLUIDS: "", fasting_FATTY_MEAL: "6,5" }, REASON)
    expect(update.fastingMinimumHours).toEqual({ CLEAR_FLUIDS: null, FATTY_MEAL: 6.5 })
    expect(preopSectionsUpdateFromForm(withFasting(), "ADULT", "orders", {}, REASON).fastingMinimumHours).toBeUndefined()
  })

  it("refuses hours that are not whole or half hours from 0 to 24", () => {
    for (const bad of ["25", "2.3", "-1", "two", "1e1"]) {
      expect(() => preopSectionsUpdateFromForm(withFasting(), "ADULT", "sections", { fasting_CLEAR_FLUIDS: bad }, REASON))
        .toThrow(PreopSectionsFormError)
    }
  })

  it("is not shown, and sends nothing, while the API does not offer it", () => {
    const sections = preopSectionsFixture()
    expect(renderPreopSectionsEditor(sections, "bg")).not.toContain("fasting_")
    expect(preopSectionsUpdateFromForm(sections, "ADULT", "sections", { fasting_CLEAR_FLUIDS: "3" }, REASON).fastingMinimumHours).toBeUndefined()
  })
})
