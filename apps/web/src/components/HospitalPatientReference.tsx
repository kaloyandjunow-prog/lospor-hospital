"use client"

import { useState } from "react"
import { useLocale, useTranslations } from "next-intl"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import type { PatientDisplay } from "@/lib/hospital-patient-reference"
import { egnFieldIssue } from "@/lib/egn-field"
import { EGN_TYPING_MESSAGE_KEYS, type EgnTypingReason } from "@/lib/egn-typing"
import { acceptNationalIdTyping, lnchFieldIssue, looksLikeOtherKind, type NationalIdKind } from "@/lib/lnch"
import { IzYearChoice } from "@/components/IzYearChoice"
import { lastYearOnly } from "@/lib/iz-year"

type RelinkResult = { ok: true } | { ok: false; error: string }

export function HospitalPatientReference({
  maskedIdentifier,
  personMaskedIdentifier = null,
  personIdentifierType = null,
  display = null,
  onAddEgn,
  onRelink,
  disabled = false,
}: {
  maskedIdentifier: string | null
  /** The person's ЕГН, masked, when recorded. */
  personMaskedIdentifier?: string | null
  /** ЕГН or ЛНЧ: what the masked number is, for its label. */
  personIdentifierType?: NationalIdKind | null
  /** The full ИЗ № and the first six digits of a known ЕГН, while the site shows them. */
  display?: PatientDisplay | null
  /** Present where the site permits ЕГН: lets a saved case get one. */
  onAddEgn?: (nationalId: string, kind: NationalIdKind) => Promise<RelinkResult>
  onRelink: (patientNumber: string, correctionReason: string, patientNumberYear?: number) => Promise<RelinkResult>
  disabled?: boolean
}) {
  const [egn, setEgn] = useState("")
  const [egnError, setEgnError] = useState<string | null>(null)
  const [egnSaving, setEgnSaving] = useState(false)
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
  const chooseKind = (next: NationalIdKind) => { if (next !== kind) { setKind(next); setEgnRefused(null); setEgnLeft(false); setEgnError(null) } }
  async function addEgn() {
    if (!onAddEgn || !egn.trim() || egnSaving || disabled) return
    if (issueOf(egn, true)) { setEgnLeft(true); return }
    setEgnSaving(true)
    setEgnError(null)
    const result = await onAddEgn(egn.trim(), kind).catch(() => ({ ok: false as const, error: "" }))
    setEgnSaving(false)
    if (result.ok) setEgn("")
    else setEgnError(result.error || null)
  }
  const t = useTranslations("patientReference")
  const tc = useTranslations("case")
  const locale = useLocale() === "bg" ? "bg" : "en"
  const [stage, setStage] = useState<"closed" | "edit" | "confirm">("closed")
  const [patientNumber, setPatientNumber] = useState("")
  const [patientNumberConfirmation, setPatientNumberConfirmation] = useState("")
  const [patientNumberYear, setPatientNumberYear] = useState<number | undefined>(undefined)
  const [correctionReason, setCorrectionReason] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  function closeEditor() {
    setStage("closed")
    setPatientNumber("")
    setPatientNumberConfirmation("")
    setPatientNumberYear(undefined)
    setCorrectionReason("")
    setError(null)
  }

  function reviewCorrection() {
    if (!patientNumber.trim()) {
      setError(t("required"))
      return
    }
    if (patientNumber !== patientNumberConfirmation) {
      setError(t("mismatch"))
      return
    }
    setError(null)
    setStage("confirm")
  }

  async function confirmCorrection() {
    const nextPatientNumber = patientNumber.trim()
    if (!nextPatientNumber || saving || disabled) return
    if (!correctionReason.trim()) {
      setError(t("reasonRequired"))
      return
    }
    setSaving(true)
    setError(null)
    try {
      // Only last year is sent: this year is what the server assumes, and the request stays as it was.
      const lastYear = lastYearOnly(patientNumberYear) !== undefined
      const result = lastYear
        ? await onRelink(nextPatientNumber, correctionReason.trim(), patientNumberYear)
        : await onRelink(nextPatientNumber, correctionReason.trim())
      if (!result.ok) {
        setError(result.error)
        return
      }
      closeEditor()
    } catch {
      setError(t("updateFailed"))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="mt-2 max-w-xl rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-[#333] dark:bg-[#181818]">
      {display ? (
        <p data-testid="patient-display" className="mb-1 text-sm font-semibold text-slate-800 dark:text-slate-100">
          {display.admissionNumber ? <span>{tc("admissionNumberShort")} <span className="font-mono">{display.admissionNumber}</span></span> : null}
          {display.admissionNumber && display.egnPrefix ? " · " : null}
          {display.egnPrefix ? <span>{tc("egnPrefixShort")} <span className="font-mono">{display.egnPrefix}</span></span> : null}
        </p>
      ) : null}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          {t("label")}
        </span>
        {maskedIdentifier ? (
          <code data-testid="masked-patient-identifier" className="text-sm font-semibold text-slate-700 dark:text-slate-200">
            {maskedIdentifier}
          </code>
        ) : (
          <span role="status" className="text-xs text-amber-700 dark:text-amber-300">
            {t("unavailable")}
          </span>
        )}
        {stage === "closed" && (
          <Button
            type="button"
            variant="link"
            size="sm"
            className="h-auto p-0 text-xs"
            disabled={disabled}
            onClick={() => setStage("edit")}
          >
            {t("correct")}
          </Button>
        )}
      </div>

      {personMaskedIdentifier ? (
        <div className="mt-1 flex items-center gap-3">
          <span data-testid="patient-person-kind" className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t(personIdentifierType === "LNCH" ? "egnKindLnch" : "egnKindEgn")}</span>
          <code data-testid="masked-patient-egn" className="text-sm font-semibold text-slate-700 dark:text-slate-200">{personMaskedIdentifier}</code>
        </div>
      ) : onAddEgn ? (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <Label htmlFor="add-patient-egn" className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t("egnKindLabel")}</Label>
          {showKindSwitch ? (
            <div role="radiogroup" aria-label={t("egnKindLabel")} data-testid="add-egn-kind" className="inline-grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
              {(["EGN", "LNCH"] as const).map(option => (
                <button key={option} type="button" role="radio" aria-checked={kind === option} data-testid={`add-egn-kind-${option.toLowerCase()}`}
                  disabled={disabled || egnSaving} onClick={() => chooseKind(option)}
                  className={`min-h-11 min-w-11 rounded-md px-3 text-xs font-semibold ${kind === option ? "bg-white text-slate-900 shadow-sm dark:bg-slate-600 dark:text-white" : "text-slate-500 dark:text-slate-400"}`}>
                  {t(option === "EGN" ? "egnKindEgn" : "egnKindLnch")}
                </button>
              ))}
            </div>
          ) : null}
          <Input id="add-patient-egn" data-testid="add-patient-egn" className={`h-8 w-40${egnIssue ? " border-red-500" : ""}`} autoComplete="off" inputMode="numeric" maxLength={12}
            aria-invalid={egnIssue ? true : undefined}
            disabled={disabled || egnSaving} value={egn} onBlur={() => setEgnLeft(true)}
            onChange={event => {
              // Digits only, ten at most. Nothing is refused: a number that cannot be an ЕГН (month 13) may be an ЛНЧ, and
              // that is only known at ten digits. The warning says what is wrong with the date meanwhile.
              const accepted = acceptNationalIdTyping(kind, egn, event.target.value)
              setEgn(accepted.value); setEgnRefused(accepted.reason)
              if (egnError) setEgnError(null)
            }} />
          <Button type="button" size="sm" variant="outline" className="h-8" disabled={disabled || egnSaving || !egn.trim() || egnIssue === "invalid"} onClick={() => void addEgn()}>
            {t("egnAdd")}
          </Button>
          {otherKind ? (
            <span role="status" data-testid="egn-looks-other" className="flex flex-wrap items-center gap-2 text-xs font-medium text-amber-700 dark:text-amber-400">
              {t(otherKind === "LNCH" ? "egnLooksLnchHint" : "egnLooksEgn")}
              {otherKind === "EGN" ? <button type="button" data-testid="egn-switch-kind" onClick={() => chooseKind(otherKind)} className="min-h-11 rounded-lg border border-amber-300 px-3 font-semibold hover:bg-amber-50 dark:border-amber-700 dark:hover:bg-amber-950/30">
                {t("egnSwitchToEgn")}
              </button> : null}
            </span>
          ) : null}
          {egnRefused && !otherKind ? <span role="status" data-testid="egn-typing-refused" className="text-xs font-medium text-amber-700 dark:text-amber-400">{t(EGN_TYPING_MESSAGE_KEYS[egnRefused])}</span> : null}
          {egnIssue ? <span role="alert" className="text-xs text-red-500">{t(kind === "LNCH" ? (egnIssue === "invalid" ? "lnchInvalid" : "lnchIncomplete") : (egnIssue === "invalid" ? "egnInvalid" : "egnIncomplete"))}</span>
            : egnError ? <span role="alert" className="text-xs text-red-500">{egnError}</span> : null}
        </div>
      ) : null}

      {stage === "edit" && (
        <div className="mt-3 space-y-2">
          <Label htmlFor="correct-hospital-patient-number">{t("newNumber")}</Label>
          <Input
            id="correct-hospital-patient-number"
            type="password"
            autoComplete="new-password"
            name="hospital-patient-number-correction"
            maxLength={128}
            disabled={disabled}
            value={patientNumber}
            onChange={event => {
              setPatientNumber(event.target.value)
              if (error) setError(null)
            }}
          />
          <Label htmlFor="confirm-hospital-patient-number">{t("repeatNumber")}</Label>
          <Input
            id="confirm-hospital-patient-number"
            type="password"
            autoComplete="new-password"
            name="hospital-patient-number-confirmation"
            maxLength={128}
            disabled={disabled}
            value={patientNumberConfirmation}
            onChange={event => {
              setPatientNumberConfirmation(event.target.value)
              if (error) setError(null)
            }}
          />
          <IzYearChoice anyTime number={patientNumber === patientNumberConfirmation ? patientNumber : ""} value={patientNumberYear}
            onChange={setPatientNumberYear} locale={locale} />
          <p className="text-xs text-slate-500">{t("privacy")}</p>
          {error && <p role="alert" className="text-xs text-red-600">{error}</p>}
          <div className="flex gap-2">
            <Button type="button" size="sm" disabled={disabled} onClick={reviewCorrection}>{t("review")}</Button>
            <Button type="button" size="sm" variant="outline" disabled={disabled} onClick={closeEditor}>{t("cancel")}</Button>
          </div>
        </div>
      )}

      {stage === "confirm" && (
        <div className="mt-3 space-y-2" role="alertdialog" aria-labelledby="patient-relink-confirm-title">
          <p id="patient-relink-confirm-title" className="text-sm font-semibold text-slate-800 dark:text-slate-100">
            {t("confirmTitle")}
          </p>
          <p className="text-xs text-slate-600 dark:text-slate-300">{t("confirmBody")}</p>
          <Label htmlFor="patient-relink-reason">{t("reason")}</Label>
          <Input
            id="patient-relink-reason"
            maxLength={500}
            disabled={saving || disabled}
            value={correctionReason}
            onChange={event => {
              setCorrectionReason(event.target.value)
              if (error) setError(null)
            }}
          />
          {error && <p role="alert" className="text-xs text-red-600">{error}</p>}
          <div className="flex gap-2">
            <Button type="button" size="sm" disabled={saving || disabled} onClick={confirmCorrection}>
              {saving ? t("saving") : t("confirm")}
            </Button>
            <Button type="button" size="sm" variant="outline" disabled={saving || disabled} onClick={() => setStage("edit")}>
              {t("back")}
            </Button>
            <Button type="button" size="sm" variant="ghost" disabled={saving || disabled} onClick={closeEditor}>
              {t("cancel")}
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
