"use client"

import { useState } from "react"
import { useLocale, useTranslations } from "next-intl"
import type { UseFormRegisterReturn } from "react-hook-form"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { egnFieldIssue } from "@/lib/egn-field"
import { acceptNationalIdTyping, lnchFieldIssue, looksLikeOtherKind, type NationalIdKind } from "@/lib/lnch"
import { EGN_TYPING_MESSAGE_KEYS, type EgnTypingReason } from "@/lib/egn-typing"

/**
 * The optional ЕГН of a new case. A typo shows here while it is typed, not as
 * an "Invalid request" once the whole preop form is filled; the case still
 * saves without it (see the new-case page), so a wrong ЕГН never blocks the
 * record.
 */
export function PatientEgnField({ registration, value, kind: kindProp, onKindChange }: {
  registration: UseFormRegisterReturn
  value: string | undefined
  /** The kind of number, when the form holds it; the field keeps its own choice (ЕГН) otherwise. */
  kind?: NationalIdKind
  onKindChange?: (kind: NationalIdKind) => void
}) {
  const t = useTranslations("patientReference")
  const locale = useLocale()
  const [left, setLeft] = useState(false)
  // Why the last key was refused: said under the field until the next one that is accepted.
  const [refused, setRefused] = useState<EgnTypingReason | null>(null)
  const [ownKind, setOwnKind] = useState<NationalIdKind>("EGN")
  const kind = kindProp ?? ownKind
  const lnch = kind === "LNCH"
  // A number valid only as the other kind: said, with the switch, instead of "not valid".
  const other = looksLikeOtherKind(value, kind)
  const issue = other ? null : lnch ? lnchFieldIssue(value, left) : egnFieldIssue(value, left)
  const choose = (next: NationalIdKind) => {
    if (next === kind) return
    setOwnKind(next); onKindChange?.(next); setRefused(null); setLeft(false)
  }
  return (
    <div className="space-y-1 pt-2">
      <Label htmlFor="hospital-patient-egn" className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t("egnKindLabel")}</Label>
      <div role="radiogroup" aria-label={t("egnKindLabel")} data-testid="egn-kind" className="grid w-full max-w-xs grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
        {(["EGN", "LNCH"] as const).map(option => (
          <button
            key={option}
            type="button"
            role="radio"
            aria-checked={kind === option}
            data-testid={`egn-kind-${option.toLowerCase()}`}
            onClick={() => choose(option)}
            className={`min-h-11 rounded-lg px-3 text-sm font-semibold transition-colors ${kind === option
              ? "bg-white text-slate-900 shadow-sm dark:bg-slate-600 dark:text-white"
              : "text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"}`}
          >
            {t(option === "EGN" ? "egnKindEgn" : "egnKindLnch")}
          </button>
        ))}
      </div>
      <Input
        id="hospital-patient-egn"
        autoComplete="off"
        inputMode="numeric"
        maxLength={14}
        aria-invalid={issue ? true : undefined}
        aria-describedby={issue ? "hospital-patient-egn-error" : undefined}
        className={issue ? "border-red-500 focus-visible:ring-red-500" : undefined}
        {...registration}
        onChange={event => {
          // An ЕГН: a digit that can no longer lead to a real date of birth is not taken (month 13, 31 April ...).
          // An ЛНЧ has no date: digits only.
          const accepted = acceptNationalIdTyping(kind, value ?? "", event.target.value)
          if (accepted.value !== event.target.value) event.target.value = accepted.value
          setRefused(accepted.reason)
          return registration.onChange(event)
        }}
        onBlur={event => { setLeft(true); return registration.onBlur(event) }}
      />
      {refused ? (
        <p role="status" data-testid="egn-typing-refused" className="text-xs font-medium text-amber-700 dark:text-amber-400">
          {t(EGN_TYPING_MESSAGE_KEYS[refused])}
        </p>
      ) : null}
      {refused && !lnch ? <p data-testid="egn-try-lnch" className="text-xs text-slate-500 dark:text-slate-400">{t("egnTypeTryLnch")}</p> : null}
      {other ? (
        <div role="status" data-testid="egn-looks-other" className="flex flex-wrap items-center gap-2 text-xs font-medium text-amber-700 dark:text-amber-400">
          <span>{t(other === "LNCH" ? "egnLooksLnch" : "egnLooksEgn")}</span>
          <button type="button" data-testid="egn-switch-kind" onClick={() => choose(other)}
            className="min-h-11 rounded-lg border border-amber-300 px-3 font-semibold hover:bg-amber-50 dark:border-amber-700 dark:hover:bg-amber-950/30">
            {t(other === "LNCH" ? "egnSwitchToLnch" : "egnSwitchToEgn")}
          </button>
        </div>
      ) : null}
      {issue ? (
        <p id="hospital-patient-egn-error" role="alert" className="text-xs text-red-500">
          {t(lnch ? (issue === "invalid" ? "lnchInvalid" : "lnchIncomplete") : (issue === "invalid" ? "egnInvalid" : "egnIncomplete"))}
        </p>
      ) : lnch ? (
        <p data-testid="lnch-no-age-sex" className="text-xs text-slate-500 dark:text-slate-400">{t("lnchNoAgeSex")}</p>
      ) : (
        <p className="text-xs text-slate-400">
          {locale === "bg"
            ? "По желание. Свързва постъпванията на същия пациент. Остава в болницата."
            : "Optional. Joins this patient's admissions. Stays in this hospital."}
        </p>
      )}
    </div>
  )
}
