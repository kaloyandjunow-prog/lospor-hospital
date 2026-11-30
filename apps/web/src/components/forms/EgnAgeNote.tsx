"use client"

import { useCallback, useLayoutEffect, useMemo, useRef } from "react"
import { useLocale, useTranslations } from "next-intl"
import { useWatch, type Control, type UseFormSetValue } from "react-hook-form"
import { toast } from "sonner"
import { displayPediatricAge } from "@lospor/core/pediatric"
import type { PreopData } from "@/components/forms/preopSchema"
import { validEgnOrNull } from "@/lib/egn-field"
import { egnAgePlan, egnSex, formHasNoAge, formHoldsEgnAge, type EgnAgePlan, type EgnSex } from "@/lib/egn-age"

type SetPlan = Extract<EgnAgePlan, { kind: "set" }>

/**
 * The age a valid ЕГН gives, written into the form and said (2026-11-24). It needs no hospital information system: the ЕГН is
 * the date of birth. When the ЕГН (or the mode) changes, the age is filled if there is none yet, or if the one there is the
 * one this note wrote last (a corrected ЕГН); an age the clinician typed is never overwritten without being asked
 * ("Use the ЕГН's age"). Editing the age afterwards is not undone: only a new ЕГН or mode is acted on. The case's mode is
 * never changed here, only named: a child's ЕГН in an adult case says so.
 */
type ModeProps = {
  /** Switches the case's clinical mode (what the Adult / Paediatric toggle does); absent where the mode cannot be changed. */
  onSwitchMode?: (mode: "ADULT" | "PEDIATRIC") => void
  /** True when switching now would discard entered vitals, scores, a fasting plan or the AI consent. */
  modeSwitchWouldDiscard?: () => boolean
}

export function EgnAgeNote({ control, setValue, onSwitchMode, modeSwitchWouldDiscard }: { control: Control<PreopData>; setValue: UseFormSetValue<PreopData> } & ModeProps) {
  return (
    <>
      <EgnAgeOnly control={control} setValue={setValue} onSwitchMode={onSwitchMode} modeSwitchWouldDiscard={modeSwitchWouldDiscard} />
      <EgnSexNote control={control} setValue={setValue} />
    </>
  )
}

function EgnAgeOnly({ control, setValue, onSwitchMode, modeSwitchWouldDiscard }: { control: Control<PreopData>; setValue: UseFormSetValue<PreopData> } & ModeProps) {
  const t = useTranslations("patientReference")
  const locale = useLocale() === "bg" ? "bg" : "en"
  const [egn, mode, ageYears, ageValue, ageUnit, kind] = useWatch({ control, name: ["patientNationalId", "clinicalMode", "ageYears", "ageValue", "ageUnit", "patientNationalIdType"] })
  // An ЛНЧ has no date of birth: nothing is read from it, even when its digits happen to pass the ЕГН check.
  const plan = useMemo(() => egnAgePlan(kind === "LNCH" ? null : validEgnOrNull(egn), mode ?? "ADULT"), [egn, mode, kind])
  const current = { ageYears, ageValue, ageUnit }
  const lastWritten = useRef<SetPlan | null>(null)
  const handled = useRef<EgnAgePlan | null>(null)

  const write = useCallback((next: SetPlan) => {
    for (const [field, value] of Object.entries(next.patch)) setValue(field as never, value as never, { shouldDirty: true })
    lastWritten.current = next
  }, [setValue])

  // Before paint, so a filled age never shows the "differs" note for a frame first. Acted on when the ЕГН or the mode
  // changes (a new plan), not on every edit of the age.
  useLayoutEffect(() => {
    if (handled.current === plan) return
    handled.current = plan
    if (plan?.kind !== "set") return
    const now = { ageYears, ageValue, ageUnit }
    if (formHoldsEgnAge(plan, now)) return
    const heldLast = lastWritten.current ? formHoldsEgnAge(lastWritten.current, now) : false
    if (formHasNoAge(now) || heldLast) write(plan)
  }, [plan, ageYears, ageValue, ageUnit, write])

  // The ЕГН says the patient belongs to the other mode (a child in an adult case, or the reverse): the case is switched, as
  // the Adult / Paediatric toggle does, when that discards nothing the clinician entered. Otherwise the note below says so
  // and offers the switch. Acted on once per plan, so a switch the clinician reverses is not made again.
  // Remembered by the number, not by the plan (a new object whenever the mode changes): once the ЕГН has switched the case,
  // the clinician's own choice of mode for it stands, and pressing the other mode does not flip it straight back (review 1.15).
  const switchedFor = useRef<string | null>(null)
  useLayoutEffect(() => {
    const number = validEgnOrNull(egn)
    if (plan?.kind !== "other-mode" || !onSwitchMode || !number || switchedFor.current === number) return
    if (modeSwitchWouldDiscard?.()) return
    switchedFor.current = number
    onSwitchMode(plan.mode)
    toast.info(t("egnModeSwitched", { mode: t(plan.mode === "PEDIATRIC" ? "egnModePediatric" : "egnModeAdult"), age: displayPediatricAge(plan.age, locale) }))
  }, [plan, egn, onSwitchMode, modeSwitchWouldDiscard, t, locale])

  // Switched to ЛНЧ: the age this note read from the digits is not the patient's (the number was never an ЕГН), so it
  // goes, but only while the form still holds exactly what was written. An age the clinician typed or changed stays.
  const previousKind = useRef(kind)
  useLayoutEffect(() => {
    if (previousKind.current === kind) return
    previousKind.current = kind
    const written = lastWritten.current
    if (kind !== "LNCH" || !written) return
    if (formHoldsEgnAge(written, { ageYears, ageValue, ageUnit })) {
      for (const field of Object.keys(written.patch)) setValue(field as never, undefined as never, { shouldDirty: true })
    }
    lastWritten.current = null
  }, [kind, ageYears, ageValue, ageUnit, setValue])

  if (!plan) return null
  const shown = (age: { value: number; unit: "DAYS" | "MONTHS" | "YEARS" }) => displayPediatricAge(age, locale)

  if (plan.kind === "other-mode") {
    return (
      <p role="status" data-testid="egn-age-other-mode" className="text-xs font-medium text-amber-700 dark:text-amber-400">
        {t(plan.mode === "PEDIATRIC" ? "egnAgeChild" : "egnAgeAdult", { age: shown(plan.age) })}
        {onSwitchMode ? (
          <button type="button" data-testid="egn-switch-mode" onClick={() => onSwitchMode(plan.mode)}
            className="ml-2 min-h-11 rounded-lg border border-amber-300 px-3 font-semibold hover:bg-amber-50 dark:border-amber-700 dark:hover:bg-amber-950/30">
            {t("egnSwitchModeButton", { mode: t(plan.mode === "PEDIATRIC" ? "egnModePediatric" : "egnModeAdult") })}
          </button>
        ) : null}
      </p>
    )
  }
  if (formHoldsEgnAge(plan, current)) {
    return <p role="status" data-testid="egn-age-applied" className="text-xs text-slate-500 dark:text-slate-400">{t("egnAgeApplied", { age: shown(plan.age) })}</p>
  }
  const entered = ageValue != null && ageUnit ? { value: ageValue, unit: ageUnit } : ageYears != null ? { value: ageYears, unit: "YEARS" as const } : null
  return (
    <div role="status" data-testid="egn-age-differs" className="flex flex-wrap items-center gap-2 text-xs font-medium text-amber-700 dark:text-amber-400">
      <span>{t("egnAgeDiffers", { egn: shown(plan.age), entered: entered ? shown(entered) : "—" })}</span>
      <button type="button" data-testid="egn-age-use" onClick={() => write(plan)}
        className="min-h-11 rounded-lg border border-amber-300 px-3 font-semibold hover:bg-amber-50 dark:border-amber-700 dark:hover:bg-amber-950/30">{t("egnAgeUse")}</button>
    </div>
  )
}

/**
 * The sex the ЕГН records (its ninth digit: even a man, odd a woman), filled when the field is empty or still holds what this
 * note wrote, and offered, never forced, when another was chosen. "Other / unknown" is a choice the clinician made on
 * purpose and is treated like any chosen value.
 */
function EgnSexNote({ control, setValue }: { control: Control<PreopData>; setValue: UseFormSetValue<PreopData> }) {
  const t = useTranslations("patientReference")
  const [egn, sex, kind] = useWatch({ control, name: ["patientNationalId", "sex", "patientNationalIdType"] })
  const fromEgn = useMemo(() => egnSex(kind === "LNCH" ? null : validEgnOrNull(egn)), [egn, kind])
  const lastWritten = useRef<EgnSex | null>(null)
  const handled = useRef<EgnSex | null>(null)

  const write = useCallback((next: EgnSex) => {
    setValue("sex", next, { shouldDirty: true })
    lastWritten.current = next
  }, [setValue])

  useLayoutEffect(() => {
    if (handled.current === fromEgn) return
    handled.current = fromEgn
    if (!fromEgn || sex === fromEgn) return
    if (!sex || sex === lastWritten.current) write(fromEgn)
  }, [fromEgn, sex, write])

  // Switched to ЛНЧ: clear the sex this note read from the digits, unless the clinician has chosen another.
  const previousKind = useRef(kind)
  useLayoutEffect(() => {
    if (previousKind.current === kind) return
    previousKind.current = kind
    if (kind !== "LNCH") return
    if (lastWritten.current && sex === lastWritten.current) setValue("sex", undefined as never, { shouldDirty: true })
    lastWritten.current = null
  }, [kind, sex, setValue])

  if (!fromEgn) return null
  const name = (value: string | null | undefined) => value === "MALE" ? t("egnSexMale") : value === "FEMALE" ? t("egnSexFemale") : value ? t("egnSexOther") : "—"
  if (sex === fromEgn) return <p role="status" data-testid="egn-sex-applied" className="text-xs text-slate-500 dark:text-slate-400">{t("egnSexApplied", { sex: name(fromEgn) })}</p>
  if (!sex) return null
  return (
    <div role="status" data-testid="egn-sex-differs" className="flex flex-wrap items-center gap-2 text-xs font-medium text-amber-700 dark:text-amber-400">
      <span>{t("egnSexDiffers", { egn: name(fromEgn), entered: name(sex) })}</span>
      <button type="button" data-testid="egn-sex-use" onClick={() => write(fromEgn)}
        className="min-h-11 rounded-lg border border-amber-300 px-3 font-semibold hover:bg-amber-50 dark:border-amber-700 dark:hover:bg-amber-950/30">{t("egnSexUse")}</button>
    </div>
  )
}
