import { useState } from "react"
import { Text, TouchableOpacity, View } from "react-native"
import { egnFieldIssue } from "@/lib/egn-field"
import { acceptNationalIdTyping, lnchFieldIssue, looksLikeOtherKind, type NationalIdKind } from "@/lib/lnch"
import { NationalIdKindSwitch } from "./NationalIdKindSwitch"
import { EGN_TYPING_MESSAGE_KEYS, type EgnTypingReason } from "@/lib/egn-typing"
import { Controller, useController, type Control } from "react-hook-form"
import { STRINGS } from "@/i18n/strings"
import type { PreopFormInput } from "@/lib/preop-form-schema"
import { addCasePatientEgn, relinkCasePatientReference, type PatientReference } from "@/lib/patient-reference"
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
  /** Whether this site permits linking by national identifier (ЕГН) at all. */
  egnPermitted: boolean
}

/** Keeps patient identity entry/relinking separate from the clinical form UI. */
export function PatientIdentityField({
  caseId,
  control,
  error,
  language,
  reference,
  onReferenceChange,
  allowCorrection,
  egnPermitted,
}: Props) {
  // An unfinished ЕГН is only called unfinished once the field is left.
  const [egnLeft, setEgnLeft] = useState(false)
  // Why the last key was refused: said under the field until the next one that is accepted.
  const [egnRefused, setEgnRefused] = useState<EgnTypingReason | null>(null)
  const { field: kindField } = useController({ control, name: "patientNationalIdType" })
  if (caseId) {
    return (
      <PatientReferencePanel
        reference={reference}
        language={language}
        allowCorrection={allowCorrection}
        onAddEgn={egnPermitted ? async (nationalId, kind) => {
          const personMaskedIdentifier = await addCasePatientEgn(caseId, nationalId, undefined, kind)
          if (reference) onReferenceChange({ ...reference, personMaskedIdentifier, personIdentifierType: kind })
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
      {/* The ЕГН joins this patient's admissions across years; the record
          number restarts every January. Optional, and only where the site
          permits national identifiers. */}
      {egnPermitted ? (
        <Controller control={control} name="patientNationalId" render={({ field }) => {
          // A typo shows while it is typed (the server's rule), never as an
          // "Invalid request" once the whole preop form is filled.
          const s = STRINGS[language as "en" | "bg"]
          const kind: NationalIdKind = kindField.value === "LNCH" ? "LNCH" : "EGN"
          const lnch = kind === "LNCH"
          const other = looksLikeOtherKind(field.value, kind)
          const issue = other ? null : lnch ? lnchFieldIssue(field.value, egnLeft) : egnFieldIssue(field.value, egnLeft)
          return (
            <View style={{ marginTop: 12 }}>
              <Text style={{ color: colors.textSecondary, fontSize: 12, fontWeight: "800", marginBottom: 4 }}>{s.patientNationalIdLabel}</Text>
              <NationalIdKindSwitch kind={kind} language={language} onChange={next => {
                if (next === kind) return
                kindField.onChange(next); setEgnRefused(null); setEgnLeft(false)
              }} />
              <View style={{ height: 8 }} />
              <StyledInput
                value={field.value ?? ""}
                onChangeText={text => {
                  // A digit that can no longer lead to a real date of birth is not taken (month 13, 31 April ...).
                  const accepted = acceptNationalIdTyping(kind, field.value ?? "", text)
                  setEgnRefused(accepted.reason)
                  field.onChange(accepted.value)
                }}
                onBlur={() => { setEgnLeft(true); field.onBlur() }}
                maxLength={12}
                keyboardType="number-pad"
                autoCorrect={false}
                accessibilityLabel="ЕГН"
                testID="patient-egn"
              />
              {egnRefused ? (
                <Text testID="patient-egn-typing-refused" style={{ color: colors.warning, fontSize: 12, lineHeight: 16, marginTop: 6, fontWeight: "700" }}>
                  {s[EGN_TYPING_MESSAGE_KEYS[egnRefused]]}
                </Text>
              ) : null}
              {egnRefused && !lnch ? (
                <Text testID="patient-egn-try-lnch" style={{ color: colors.textMuted, fontSize: 12, lineHeight: 16, marginTop: 4 }}>{s.patientEgnTryLnch}</Text>
              ) : null}
              {other ? (
                <View testID="patient-egn-looks-other" style={{ marginTop: 6 }}>
                  <Text style={{ color: colors.warning, fontSize: 12, lineHeight: 16, fontWeight: "700" }}>{other === "LNCH" ? s.patientLooksLnch : s.patientLooksEgn}</Text>
                  <TouchableOpacity testID="patient-egn-switch-kind" accessibilityRole="button" onPress={() => { kindField.onChange(other); setEgnRefused(null); setEgnLeft(false) }}
                    style={{ minHeight: 44, justifyContent: "center", alignSelf: "flex-start", paddingHorizontal: 12, marginTop: 4, borderRadius: 10, borderWidth: 1, borderColor: colors.warning }}>
                    <Text style={{ color: colors.warning, fontSize: 14, fontWeight: "800" }}>{other === "LNCH" ? s.patientSwitchToLnch : s.patientSwitchToEgn}</Text>
                  </TouchableOpacity>
                </View>
              ) : null}
              {issue ? (
                <Text role="alert" testID="patient-egn-error" style={{ color: colors.danger, fontSize: 12, lineHeight: 16, marginTop: 6 }}>
                  {lnch ? (issue === "invalid" ? s.patientLnchInvalid : s.patientLnchIncomplete) : (issue === "invalid" ? s.patientEgnInvalid : s.patientEgnIncomplete)}
                </Text>
              ) : lnch ? (
                <Text testID="patient-lnch-no-age-sex" style={{ color: colors.textMuted, fontSize: 12, lineHeight: 16, marginTop: 6 }}>
                  {s.patientLnchNoAgeSex}
                </Text>
              ) : (
                <Text style={{ color: colors.textMuted, fontSize: 12, lineHeight: 16, marginTop: 6 }}>
                  {s.patientEgnHint}
                </Text>
              )}
            </View>
          )
        }} />
      ) : null}
    </Field>
  )
}
