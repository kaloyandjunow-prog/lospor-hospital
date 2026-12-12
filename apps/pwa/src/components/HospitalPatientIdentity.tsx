import { useWatch, type Control, type UseFormGetValues, type UseFormSetValue } from "react-hook-form"
import type { PreopFormInput } from "@/lib/preop-form-schema"
import type { PatientReference } from "@/lib/patient-reference"
import type { EhrImportCapability, PediatricModeCapability } from "@/lib/deployment-capabilities"
import { EgnAgeNote } from "@/components/EgnAgeNote"
import { PatientIdentityField } from "@/components/PatientIdentityField"
import { EhrImportOffer } from "@/components/EhrImportOffer"
import { recordEhrDecisions } from "@/lib/ehr-import"
import { ehrFieldLabel } from "@/lib/ehr-field-labels"
import { applyClinicalModeSwitch, applyEhrImportToForm, modeSwitchWouldDiscard, toggleClinicalMode } from "@/lib/clinical-mode-switch"

type Props = {
  control: Control<PreopFormInput>
  getValues: UseFormGetValues<PreopFormInput>
  setValue: UseFormSetValue<PreopFormInput>
  caseId: string | null
  error: string | undefined
  language: string
  reference: PatientReference | null
  onReferenceChange: (reference: PatientReference | null) => void
  onNumberDone: () => void
  ehrImport: EhrImportCapability
  pediatricModeCapability: PediatricModeCapability
  pediatricMode: boolean
  /** Saves the case if it has no id yet, and returns the id (null when it cannot be created). */
  ensureCase: () => Promise<string | null>
}

/**
 * The appliance's patient block on the preoperative form: the ИЗ № (or ЕГН/ЛНЧ), the age read from an ЕГН, and the
 * offer to import from the hospital system. Hospital only; kept out of the shared form page so that page stays close
 * to upstream.
 */
export function HospitalPatientIdentity({
  control, getValues, setValue, caseId, error, language, reference, onReferenceChange, onNumberDone,
  ehrImport, pediatricModeCapability, pediatricMode, ensureCase,
}: Props) {
  // The record number as typed, for the import lookup. Watched rather than
  // read from getValues so the offer appears as soon as it is entered.
  const patientNumber = useWatch({ control, name: "patientNumber" })
  const nationalId = useWatch({ control, name: "patientNationalId" })
  const nationalIdType = useWatch({ control, name: "patientNationalIdType" })

  // ИЗ № unless the site permits ЕГН and the clinician says so.
  // The ЕГН finds the patient across admissions; without one, the record number.
  // An ЛНЧ is not looked up in the hospital system: it has no ЕГН for it to match.
  const identifierType: "IZ" | "EGN" = nationalIdType !== "LNCH" && nationalId?.trim() ? "EGN" : "IZ"

  // Accepting is what brings the case into being: the imported values are
  // usually what make it saveable. ensureCase does that and returns the
  // id. A failure loses the decision record, not the values.
  const recordAcceptedBeforeCase = async (importId: string, appliedKeys: string[]) => {
    const id = await ensureCase()
    if (!id) return
    await recordEhrDecisions(id, importId, appliedKeys, [])
  }

  return (
    <>
      <PatientIdentityField
        caseId={caseId}
        egnPermitted={ehrImport.egnPermitted}
        control={control}
        error={error}
        language={language}
        reference={reference}
        onReferenceChange={onReferenceChange}
        onNumberDone={onNumberDone}
        allowCorrection
        onNationalIdAdded={(digits, kind) => {
          // Held in the form, never saved: what the server accepted is what age and sex may be read from.
          setValue("patientNationalId", digits)
          setValue("patientNationalIdType", kind)
        }}
      />
      {ehrImport.egnPermitted ? (
        <EgnAgeNote
          control={control}
          setValue={setValue}
          language={language}
          onSwitchMode={pediatricModeCapability.enabled ? next => applyClinicalModeSwitch(next,
            { ageYears: getValues("ageYears"), ageValue: getValues("ageValue"), ageUnit: getValues("ageUnit") }, setValue as never) : undefined}
          modeSwitchWouldDiscard={() => modeSwitchWouldDiscard(field => getValues(field as never))}
        />
      ) : null}
      {/* Directly under the number, because that is what it answers.
          The offer only exists once the case has an id and this
          deployment says it has a hospital system to ask. */}
      <EhrImportOffer
        caseId={caseId}
        onAcceptedBeforeCase={recordAcceptedBeforeCase}
        onRequestModeChange={pediatricModeCapability.enabled
          ? () => toggleClinicalMode(pediatricMode, getValues, setValue as never) : undefined}
        identifierType={identifierType}
        identifier={((nationalIdType !== "LNCH" ? nationalId?.trim() : null) || patientNumber) ?? null}
        available={ehrImport.enabled}
        transport={ehrImport.transport}
        folderRequests={ehrImport.folderRequests}
        language={language}
        current={getValues() as unknown as Record<string, unknown>}
        currentClinicalMode={pediatricMode ? "PEDIATRIC" : "ADULT"}
        labelFor={field => ehrFieldLabel(field, language)}
        modeChangeAvailable={pediatricModeCapability.enabled}
        onApply={(patch, modeChange) => applyEhrImportToForm(patch, modeChange, getValues as never, setValue as never)}
      />
    </>
  )
}
