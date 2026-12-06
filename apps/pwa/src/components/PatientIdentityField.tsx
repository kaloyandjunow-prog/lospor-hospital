import { Text } from "react-native"
import { Controller, type Control } from "react-hook-form"
import { STRINGS } from "@/i18n/strings"
import type { PreopFormInput } from "@/lib/preop-form-schema"
import { addCasePatientEgn, relinkCasePatientReference, type PatientReference } from "@/lib/patient-reference"
import type { NationalIdKind } from "@/lib/lnch"
import { colors } from "@/theme/colors"
import { Field, StyledInput } from "./ui"
import { PatientReferencePanel } from "./PatientReferencePanel"
import { IzYearChoice } from "./IzYearChoice"

type Props = {
  caseId: string | null
  control: Control<PreopFormInput>
  error?: string
  language: string
  reference: PatientReference | null
  onReferenceChange: (reference: PatientReference) => void
  allowCorrection: boolean
  /** The ИЗ № is finished (the field was left, or Enter was pressed): the case may be created from it. Never while typing. */
  onNumberDone?: () => void
  /** Whether this site permits linking by national identifier (ЕГН/ЛНЧ) at all. */
  egnPermitted: boolean
  /** The server accepted this national number for the case: the form holds it (never saved) so age and sex can be read from a valid ЕГН. */
  onNationalIdAdded?: (digits: string, kind: NationalIdKind) => void
}

/**
 * Keeps patient identity entry/relinking separate from the clinical form UI.
 *
 * Only the ИЗ № is typed here. The ЕГН/ЛНЧ is added once the case exists (the panel below), where it is checked and, if it
 * looks like an ЛНЧ, the kind can be switched. Typing both at the start saved only the ИЗ № and the ЕГН had to be entered
 * again to join the admissions.
 */
export function PatientIdentityField({
  caseId,
  control,
  error,
  language,
  reference,
  onReferenceChange,
  allowCorrection,
  onNumberDone,
  egnPermitted,
  onNationalIdAdded,
}: Props) {
  if (caseId) {
    return (
      <PatientReferencePanel
        reference={reference}
        language={language}
        allowCorrection={allowCorrection}
        onAddEgn={egnPermitted ? async (nationalId, kind) => {
          const personMaskedIdentifier = await addCasePatientEgn(caseId, nationalId, undefined, kind)
          if (reference) onReferenceChange({ ...reference, personMaskedIdentifier, personIdentifierType: kind })
          onNationalIdAdded?.(nationalId.replace(/\s+/g, ""), kind)
        } : undefined}
        onRelink={async (patientNumber, correctionReason, patientNumberYear) => {
          onReferenceChange(await relinkCasePatientReference(
            caseId, reference?.id ?? "", patientNumber, correctionReason, undefined, patientNumberYear,
          ))
        }}
      />
    )
  }

  const label = language === "bg" ? "Болничен номер на пациента" : "Hospital patient number"

  return (
    <Field
      label={label}
      required
      error={error}
    >
      <Controller control={control} name="patientNumber" render={({ field }) => (
        <>
          <StyledInput
            value={field.value ?? ""}
            onChangeText={field.onChange}
            maxLength={128}
            autoCapitalize="characters"
            autoCorrect={false}
            returnKeyType="done"
            onBlur={onNumberDone}
            onSubmitEditing={onNumberDone}
            accessibilityLabel={label}
          />
          <Text style={{ color: colors.textMuted, fontSize: 12, lineHeight: 16, marginTop: 6 }}>
            {STRINGS[language as "en" | "bg"].patientNumberPseudonymNote}
          </Text>
          {/* ИЗ № restarts every January: for 60 days, which year it is from. */}
          <Controller control={control} name="patientNumberYear" render={({ field: year }) => (
            <IzYearChoice number={field.value} value={year.value} onChange={year.onChange} language={language} />
          )} />
        </>
      )} />
    </Field>
  )
}
