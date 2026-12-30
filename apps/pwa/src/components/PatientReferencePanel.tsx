import { useState } from "react"
import { ActivityIndicator, Text, TextInput, TouchableOpacity, View } from "react-native"
import { STRINGS } from "@/i18n/strings"
import { PatientEgnError, patientDisplayLine, type PatientReference } from "@/lib/patient-reference"
import { egnFieldIssue } from "@/lib/egn-field"
import { acceptNationalIdTyping, lnchFieldIssue, looksLikeOtherKind, type NationalIdKind } from "@/lib/lnch"
import { NationalIdKindSwitch } from "./NationalIdKindSwitch"
import { EGN_TYPING_MESSAGE_KEYS, type EgnTypingReason } from "@/lib/egn-typing"
import { departmentYear } from "@/lib/iz-year"
import { IzYearChoice } from "./IzYearChoice"
import { colors, useShade, withAlpha } from "@/theme/colors"

type Props = {
  reference: PatientReference | null
  language: string
  onRelink: (patientNumber: string, correctionReason: string, patientNumberYear?: number) => Promise<void>
  /** Present where the site permits ЕГН: lets a saved case get one. */
  onAddEgn?: (nationalId: string, kind: NationalIdKind) => Promise<void>
  allowCorrection?: boolean
}

/** Shows the linked patient marker and requires an explicit confirmation to change it. */
export function PatientReferencePanel({ reference, language, onRelink, onAddEgn, allowCorrection = true }: Props) {
  const shade = useShade()
  const s = STRINGS[language as "en" | "bg"]
  const [editing, setEditing] = useState(false)
  const [patientNumber, setPatientNumber] = useState("")
  const [confirmation, setConfirmation] = useState("")
  const [reason, setReason] = useState("")
  const [patientNumberYear, setPatientNumberYear] = useState<number | undefined>(undefined)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [egn, setEgn] = useState("")
  const [egnSaving, setEgnSaving] = useState(false)
  const [egnError, setEgnError] = useState<string | null>(null)
  const [egnLeft, setEgnLeft] = useState(false)
  const [egnRefused, setEgnRefused] = useState<EgnTypingReason | null>(null)
  const [kind, setKind] = useState<NationalIdKind>("EGN")
  // Checked while typed, with the server's rule, so a typo never needs a round trip.
  const issueOf = (value: string, left: boolean) => kind === "LNCH" ? lnchFieldIssue(value, left) : egnFieldIssue(value, left)
  const otherKind = looksLikeOtherKind(egn, kind)
  // The "looks like an ЛНЧ" hint stands in for the error while typing; once the field is left or Add is pressed, a number
  // that is not valid for the kind chosen says so too, so Add never silently does nothing (review of 1.15).
  const egnIssue = otherKind && !egnLeft ? null : issueOf(egn, egnLeft)
  // The ЕГН/ЛНЧ choice appears only when the number looks like an ЛНЧ (or once ЛНЧ is chosen, so it can be undone).
  const showKindSwitch = otherKind === "LNCH" || kind === "LNCH"
  const switchKind = (next: NationalIdKind) => { setKind(next); setEgnRefused(null); setEgnLeft(false); setEgnError(null) }
  const addEgn = async () => {
    if (!onAddEgn || !egn.trim() || egnSaving) return
    if (issueOf(egn, true)) { setEgnLeft(true); return }
    setEgnSaving(true)
    setEgnError(null)
    try {
      await onAddEgn(egn, kind)
      setEgn("")
    } catch (failure) {
      const code = failure instanceof PatientEgnError ? failure.code : "FAILED"
      setEgnError(code === "INVALID_EGN" ? s.patientEgnInvalid : code === "INVALID_LNCH" ? s.patientLnchInvalid : code === "TAKEN" ? s.patientEgnTaken : s.patientEgnFailed)
    } finally {
      setEgnSaving(false)
    }
  }

  const cancel = () => {
    setPatientNumber("")
    setConfirmation("")
    setReason("")
    setPatientNumberYear(undefined)
    setError(null)
    setEditing(false)
  }

  const confirm = async () => {
    if (!patientNumber.trim() || saving) return
    if (patientNumber.trim() !== confirmation.trim()) {
      setError(language === "bg"
        ? "Двата болнични номера не съвпадат."
        : "The two hospital patient numbers do not match.")
      return
    }
    // Recorded in the audit log, so a correction can be understood later.
    if (!reason.trim()) {
      setError(language === "bg"
        ? "Посочете причина за корекцията."
        : "State a reason for this correction.")
      return
    }
    setSaving(true)
    setError(null)
    try {
      // Only last year is sent: this year is what the server assumes.
      if (patientNumberYear !== undefined && patientNumberYear !== departmentYear()) await onRelink(patientNumber, reason, patientNumberYear)
      else await onRelink(patientNumber, reason)
      cancel()
    } catch {
      // Never place the raw value or a server response into clinician-facing
      // diagnostics. The input remains only long enough to let them retry.
      setError(language === "bg"
        ? "Връзката с пациента не можа да бъде променена. Проверете номера и връзката."
        : "The patient link could not be changed. Check the number and connection.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <View style={{
      borderWidth: 1,
      borderColor: withAlpha(colors.primary, "55"),
      backgroundColor: withAlpha(colors.primary, "10"),
      borderRadius: 12,
      padding: 12,
      marginBottom: 12,
    }}>
      <Text style={{ color: colors.textMuted, fontSize: 12, fontWeight: "800" }}>
        {s.linkedPatient}
      </Text>
      {patientDisplayLine(reference?.display, language) ? (
        <Text testID="patient-display" style={{ color: colors.textPrimary, fontSize: 15, fontWeight: "900", marginTop: 3 }}>{patientDisplayLine(reference?.display, language)}</Text>
      ) : null}
      <Text
        accessibilityLabel={language === "bg" ? "Маскиран болничен номер" : "Masked hospital patient number"}
        style={{ color: colors.textPrimary, fontSize: 18, fontWeight: "900", marginTop: 3 }}
      >
        {reference?.maskedIdentifier ?? (language === "bg" ? "Не е потвърден" : "Not confirmed")}
      </Text>
      {reference?.personMaskedIdentifier ? (
        <Text testID="patient-egn-masked" style={{ color: colors.textSecondary, fontSize: 14, fontWeight: "800", marginTop: 4 }}>
          {reference.personIdentifierType === "LNCH" ? s.patientKindLnch : s.patientKindEgn} {reference.personMaskedIdentifier}
        </Text>
      ) : onAddEgn ? (
        <View style={{ marginTop: 8, gap: 8 }}>
        {showKindSwitch ? (
          <NationalIdKindSwitch kind={kind} language={language} testID="add-egn-kind" disabled={egnSaving}
            onChange={next => { setKind(next); setEgnRefused(null); setEgnLeft(false); setEgnError(null) }} />
        ) : null}
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <TextInput
            testID="add-patient-egn"
            accessibilityLabel={s.patientNationalIdLabel}
            placeholder={s.patientNationalIdLabel}
            placeholderTextColor={colors.textMuted}
            value={egn}
            onChangeText={value => {
              // Digits only, ten at most. Nothing is refused: a number that cannot be an ЕГН (month 13) may be an ЛНЧ, and
              // that is only known at ten digits. The warning says what is wrong with the date meanwhile.
              const accepted = acceptNationalIdTyping(kind, egn, value)
              setEgn(accepted.value); setEgnRefused(accepted.reason)
              if (egnError) setEgnError(null)
            }}
            onBlur={() => setEgnLeft(true)}
            maxLength={12}
            keyboardType="number-pad"
            editable={!egnSaving}
            style={{ flex: 1, minWidth: 0, color: colors.textPrimary, backgroundColor: colors.surface, borderColor: egnIssue ? colors.danger : colors.border, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 }}
          />
          <TouchableOpacity accessibilityRole="button" onPress={addEgn} disabled={egnSaving || !egn.trim() || egnIssue === "invalid"}
            style={{ borderRadius: 9, paddingVertical: 9, paddingHorizontal: 12, backgroundColor: colors.primary, opacity: egnSaving || !egn.trim() || egnIssue === "invalid" ? 0.5 : 1 }}>
            {egnSaving ? <ActivityIndicator size="small" color={shade("#fff")} /> : <Text style={{ color: shade("#fff"), fontWeight: "900" }}>{s.patientEgnAdd}</Text>}
          </TouchableOpacity>
        </View>
        </View>
      ) : null}
      {onAddEgn && !reference?.personMaskedIdentifier && otherKind ? (
        <View testID="add-patient-egn-looks-other" style={{ marginTop: 6 }}>
          <Text style={{ color: colors.warning, fontSize: 12, lineHeight: 16, fontWeight: "700" }}>{otherKind === "LNCH" ? s.patientLooksLnchHint : s.patientLooksEgn}</Text>
          {otherKind === "EGN" ? (
            <TouchableOpacity testID="add-patient-egn-switch-kind" accessibilityRole="button" onPress={() => switchKind(otherKind)}
              style={{ minHeight: 44, justifyContent: "center", alignSelf: "flex-start", paddingHorizontal: 12, marginTop: 4, borderRadius: 10, borderWidth: 1, borderColor: colors.warning }}>
              <Text style={{ color: colors.warning, fontSize: 14, fontWeight: "800" }}>{s.patientSwitchToEgn}</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      ) : null}
      {onAddEgn && !reference?.personMaskedIdentifier && egnRefused && !otherKind
        ? <Text testID="add-patient-egn-typing-refused" style={{ color: colors.warning, fontSize: 12, fontWeight: "700", marginTop: 6 }}>{s[EGN_TYPING_MESSAGE_KEYS[egnRefused]]}</Text>
        : null}
      {onAddEgn && !reference?.personMaskedIdentifier && egnIssue
        ? <Text role="alert" testID="add-patient-egn-error" style={{ color: colors.danger, fontSize: 12, marginTop: 6 }}>{kind === "LNCH" ? (egnIssue === "invalid" ? s.patientLnchInvalid : s.patientLnchIncomplete) : (egnIssue === "invalid" ? s.patientEgnInvalid : s.patientEgnIncomplete)}</Text>
        : egnError ? <Text role="alert" style={{ color: colors.danger, fontSize: 12, marginTop: 6 }}>{egnError}</Text> : null}

      {!allowCorrection ? null : !editing ? (
        <TouchableOpacity accessibilityRole="button" onPress={() => setEditing(true)} style={{ marginTop: 10 }}>
          <Text style={{ color: colors.primary, fontSize: 13, fontWeight: "800" }}>
            {s.correctPatientLink}
          </Text>
        </TouchableOpacity>
      ) : (
        <View style={{ marginTop: 12 }}>
          <Text style={{ color: colors.warning, fontSize: 12, lineHeight: 17, marginBottom: 8 }}>
            {s.patientLinkChangeWarning}
          </Text>
          <TextInput
            accessibilityLabel={language === "bg" ? "Нов болничен номер" : "New hospital patient number"}
            value={patientNumber}
            onChangeText={setPatientNumber}
            maxLength={128}
            autoCapitalize="characters"
            autoCorrect={false}
            editable={!saving}
            secureTextEntry
            style={{
              color: colors.textPrimary,
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderWidth: 1,
              borderRadius: 10,
              paddingHorizontal: 12,
              paddingVertical: 10,
            }}
          />
          <TextInput
            accessibilityLabel={language === "bg" ? "Повторете новия болничен номер" : "Repeat new hospital patient number"}
            value={confirmation}
            onChangeText={setConfirmation}
            maxLength={128}
            autoCapitalize="characters"
            autoCorrect={false}
            editable={!saving}
            secureTextEntry
            style={{
              color: colors.textPrimary,
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderWidth: 1,
              borderRadius: 10,
              paddingHorizontal: 12,
              paddingVertical: 10,
              marginTop: 8,
            }}
          />
          {/* The same number under the other year is another admission. */}
          <IzYearChoice anyTime number={patientNumber.trim() === confirmation.trim() ? patientNumber : ""}
            value={patientNumberYear} onChange={setPatientNumberYear} language={language} />
          <TextInput
            accessibilityLabel={language === "bg" ? "Причина за корекцията" : "Reason for this correction"}
            placeholder={language === "bg" ? "Причина за корекцията" : "Reason for this correction"}
            placeholderTextColor={colors.textMuted}
            value={reason}
            onChangeText={setReason}
            maxLength={500}
            autoCorrect={false}
            editable={!saving}
            style={{
              color: colors.textPrimary,
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderWidth: 1,
              borderRadius: 10,
              paddingHorizontal: 12,
              paddingVertical: 10,
              marginTop: 8,
            }}
          />
          {error ? <Text role="alert" style={{ color: colors.danger, fontSize: 12, marginTop: 6 }}>{error}</Text> : null}
          <View style={{ flexDirection: "row", gap: 8, marginTop: 10 }}>
            <TouchableOpacity
              accessibilityRole="button"
              onPress={confirm}
              disabled={saving || !patientNumber.trim()}
              style={{
                flex: 1,
                alignItems: "center",
                borderRadius: 9,
                paddingVertical: 10,
                backgroundColor: colors.primary,
                opacity: saving || !patientNumber.trim() ? 0.5 : 1,
              }}
            >
              {saving
                ? <ActivityIndicator size="small" color={shade("#fff")} />
                : <Text style={{ color: shade("#fff"), fontWeight: "900" }}>
                    {s.confirmChange}
                  </Text>}
            </TouchableOpacity>
            <TouchableOpacity
              accessibilityRole="button"
              onPress={cancel}
              disabled={saving}
              style={{ alignItems: "center", borderRadius: 9, padding: 10, borderWidth: 1, borderColor: colors.border }}
            >
              <Text style={{ color: colors.textSecondary, fontWeight: "800" }}>
                {s.cancel}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  )
}
