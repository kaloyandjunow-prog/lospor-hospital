import { describe, expect, it } from "vitest"
import { preopSectionsShape } from "./control-plane.js"
import { preopSectionsUpdateFromForm } from "./preop-sections-form.js"
import { renderPreopSectionsEditor } from "./preop-sections-ui.js"
import { preopSectionsFixture } from "./preop-sections.fixture.js"
import { questionnaireQrSvg, renderQuestionnairePoster } from "./questionnaire-qr.js"

const REASON = "Ward agreed the change"
const URL = "https://questionnaire.lospor.org/#1.AQAAIAQ.AABAAQ"

const withQuestionnaire = (url: string | null) => {
  const sections = preopSectionsFixture()
  sections.patientQuestionnaire = { labelEn: "Patient questionnaire", labelBg: "Въпросник за пациента", url }
  sections.configs.ADULT = { ...sections.configs.ADULT!, patientQuestionnaire: url !== null }
  return sections
}

describe("the patient questionnaire in Status (1.24.0)", () => {
  it("is a section of its own, with a switch per population saved on its own, off unless ticked", () => {
    const html = renderPreopSectionsEditor(withQuestionnaire(URL), "bg")
    const own = html.slice(html.indexOf('id="preop-questionnaire"'))
    expect(html.indexOf('id="preop-questionnaire"')).toBeGreaterThan(html.indexOf('id="preop-sections"'))
    expect(own).toMatch(/name="patient_questionnaire" value="true" checked data-testid="patient-questionnaire-box-ADULT"/)
    expect(own).toMatch(/name="patient_questionnaire" value="true" {2}data-testid="patient-questionnaire-box-PEDIATRIC"/)
    expect(own).toContain('name="part" value="questionnaire"')
    expect(preopSectionsShape(withQuestionnaire(URL))).toBe(true)
    const saved = preopSectionsUpdateFromForm(withQuestionnaire(URL), "ADULT", "questionnaire", {}, REASON)
    expect(saved.patientQuestionnaire).toBe(false)
    // The sections are sent back as they are, not as unticked.
    expect(saved.sections).toEqual(withQuestionnaire(URL).configs.ADULT!.sections)
    expect(preopSectionsUpdateFromForm(withQuestionnaire(URL), "ADULT", "questionnaire", { patient_questionnaire: "true" }, REASON).patientQuestionnaire).toBe(true)
    // The sections form no longer carries it.
    expect(preopSectionsUpdateFromForm(withQuestionnaire(URL), "ADULT", "sections", { patient_questionnaire: "true" }, REASON).patientQuestionnaire).toBeUndefined()
  })

  it("is not shown while the API does not offer it (before the 10.17.0 API is vendored)", () => {
    const sections = preopSectionsFixture()
    expect(renderPreopSectionsEditor(sections, "bg")).not.toContain("preop-questionnaire")
    expect(() => preopSectionsUpdateFromForm(sections, "ADULT", "questionnaire", { patient_questionnaire: "true" }, REASON)).toThrow()
  })

  it("shows the ward's QR code and the sheet to print only while a population has it on", () => {
    const on = renderPreopSectionsEditor(withQuestionnaire(URL), "bg")
    expect(on).toContain('data-testid="patient-questionnaire-qr"')
    expect(on).toContain("/status/control/preop/questionnaire-poster")
    expect(on).toContain("<svg")
    expect(renderPreopSectionsEditor(withQuestionnaire(null), "bg")).not.toContain('data-testid="patient-questionnaire-qr"')
  })

  it("draws only the questionnaire's own address, and refuses another in the view", () => {
    expect(questionnaireQrSvg(URL, 200)).toMatch(/^<svg [^>]*viewBox="0 0 \d+ \d+"/)
    expect(questionnaireQrSvg("https://example.org/#1.A.A", 200)).toBeNull()
    expect(questionnaireQrSvg(`${URL}"><script>`, 200)).toBeNull()
    const sections = withQuestionnaire(URL)
    sections.patientQuestionnaire!.url = "javascript:alert(1)"
    expect(preopSectionsShape(sections)).toBe(false)
  })

  it("prints a sheet in Bulgarian with the code and the address, and says so when it is off", () => {
    const sheet = renderQuestionnairePoster(URL, "bg")
    expect(sheet).toContain("Въпросник преди анестезия")
    expect(sheet).toContain(URL)
    expect(sheet).toContain('<script src="/status/questionnaire-print.js" defer></script>')
    expect(sheet).not.toMatch(/<script>(?!<)/)
    expect(renderQuestionnairePoster(null, "bg")).toContain("изключен")
  })
})
