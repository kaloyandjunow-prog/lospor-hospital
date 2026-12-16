import { describe, expect, it, vi } from "vitest"
import { readPatientQuestionnaireHospitalCode } from "@lospor/core/patient-questionnaire"
import { PREOP_PATIENT_QUESTIONNAIRE_LABEL } from "@lospor/core/preop-orders"

vi.mock("server-only", () => ({}))
vi.mock("@/lib/prisma", () => ({ prisma: {} }))

const asked = { ADULT: new Set(["BASE_ALLERGIES", "A7_VTE_HISTORY", "NOT_IN_THE_QUESTIONNAIRE"]), PEDIATRIC: new Set(["BASE_SMOKING"]) }

// The patient questionnaire (1.24.0): its switch, and the address the ward's QR code holds.
describe("the patient questionnaire in the preop sections view", () => {
  it("is not offered while no profile carries the stored flag (an API before 10.17.0)", async () => {
    const { questionnaireView } = await import("./control-plane")
    expect(questionnaireView({ ADULT: { diagnosesFreeText: true }, PEDIATRIC: null }, asked)).toEqual({})
  })

  it("is offered off, with Core's label and no address, until a population turns it on", async () => {
    const { questionnaireView } = await import("./control-plane")
    expect(questionnaireView({ ADULT: { patientQuestionnaire: false }, PEDIATRIC: { patientQuestionnaire: false } }, asked))
      .toEqual({ patientQuestionnaire: { ...PREOP_PATIENT_QUESTIONNAIRE_LABEL, url: null } })
  })

  it("puts the questions each population is asked in the address; a population with it off is asked none", async () => {
    const { questionnaireView } = await import("./control-plane")
    const url = questionnaireView({ ADULT: { patientQuestionnaire: true }, PEDIATRIC: { patientQuestionnaire: false } }, asked).patientQuestionnaire?.url
    expect(url).toMatch(/^https:\/\/questionnaire\.lospor\.org\/#1\./)
    expect(readPatientQuestionnaireHospitalCode(url!.split("#")[1])).toEqual({ ADULT: new Set(["BASE_ALLERGIES", "A7_VTE_HISTORY"]), PEDIATRIC: new Set() })
    const both = questionnaireView({ ADULT: { patientQuestionnaire: true }, PEDIATRIC: { patientQuestionnaire: true } }, asked).patientQuestionnaire?.url
    expect(readPatientQuestionnaireHospitalCode(both!.split("#")[1])?.PEDIATRIC).toEqual(new Set(["BASE_SMOKING"]))
  })
})
