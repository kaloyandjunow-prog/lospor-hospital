"use client"

import { Controller, type Control, type UseFormRegister, type UseFormSetValue, type UseFormWatch } from "react-hook-form"
import { useLocale, useTranslations } from "next-intl"
import { isTypedAllergy, namesLatex, searchAllergens } from "@lospor/core/allergens"
import type { ReactNode } from "react"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Separator } from "@/components/ui/separator"
import { StableColumns } from "@/components/forms/StableColumns"
import { ClinicalYesNo } from "@/components/ClinicalYesNo"
import { TagInput, type Tag } from "@/components/TagInput"
import { RejectionNote } from "@/components/forms/PreopFormPresentational"
import type { PreopData } from "@/components/forms/preopSchema"

type DrugSearchItem = { name: string; inn?: string; strength?: string; atcCode?: string }

/**
 * The anamnesis card of the preoperative form: allergies, family and personal
 * anaesthetic history, dentition, habits and the adult score factors, then
 * the profile questions placed in this section (`children`).
 *
 * Each baseline control is drawn only while the hospital profile asks its
 * question (`shownField`).
 */
export function PreopAnamnesisFields({
  control, register, setValue, watch, allergies, familyAnesthesiaProblems, isPediatric,
  rcriSuggested, stopBangBPSuggested, shownField, rejectionOf, columns = false, children, mhQuestions,
}: {
  control: Control<PreopData>
  register: UseFormRegister<PreopData>
  setValue: UseFormSetValue<PreopData>
  watch: UseFormWatch<PreopData>
  allergies: boolean | null | undefined
  familyAnesthesiaProblems: boolean | null | undefined
  isPediatric: boolean
  rcriSuggested: Partial<Record<string, boolean>>
  stopBangBPSuggested: boolean
  shownField: (field: string) => boolean
  rejectionOf: (key: string) => string | undefined
  /** Two columns on a wide screen (the sidebar layout); the legacy page keeps one. */
  columns?: boolean
  children?: ReactNode
  /** The profile questions of the MH group, drawn under its heading (10.0.0). */
  mhQuestions?: ReactNode
}) {
  const t = useTranslations()
  const locale = useLocale()
  return (
    <div className="space-y-3">
      <StableColumns columns={columns}>
      {/* Allergies */}
      {shownField("allergies") && (<>
      <div className="flex items-center gap-2">
        <Controller name="allergies" control={control} render={({ field }) => (
          <ClinicalYesNo id="allergies" name={t("preop.allergies")} value={field.value ?? null} tone="danger" onChange={(answer) => {
            field.onChange(answer)
            // Cleared on "no" and on "not asked" alike: either way the
            // recorded allergens no longer have a question behind them.
            if (answer !== true) setValue("allergyDetails", [], { shouldDirty: true })
          }} />
        )} />
        <Label htmlFor="allergies" className="font-normal cursor-pointer">{t("preop.allergies")}</Label>
      </div>
      {allergies && (
        <>
          <Controller name="allergyDetails" control={control} render={({ field }) => (
            <TagInput
              value={(field.value ?? []) as Tag[]}
              onChange={(tags) => {
                // Latex has its own question below, and the banner in theatre follows that one.
                const added = tags.length > (field.value ?? []).length
                if (added && tags.some(tag => namesLatex(tag.label)) && shownField("latexAllergy")) setValue("latexAllergy", true, { shouldDirty: true })
                field.onChange(tags)
              }}
              extraSuggestions={query => searchAllergens(query, locale).map((name): DrugSearchItem => ({ name }))}
              freeTextRow={{ label: typed => t("preop.medicationAddTyped", { typed }), typedMark: t("preop.medicationTypedMark"), isTyped: isTypedAllergy }}
              searchUrl="/api/search/drugs"
              renderSuggestion={(item: DrugSearchItem) => ({
                label: item.inn ? `${item.inn}${item.strength ? ` ${item.strength}` : ""}` : item.name,
                sub: item.name !== item.inn ? item.name : undefined,
                inn: item.inn ?? undefined,
                atcCode: item.atcCode ?? undefined,
              })}
              placeholder={t("preop.allergenSearchPlaceholder")}
            />
          )} />
          <RejectionNote msg={rejectionOf("allergyDetails")} />
        </>
      )}
      </>)}
      {shownField("latexAllergy") && (
      <div className="flex items-center gap-2">
        <Controller name="latexAllergy" control={control} render={({ field }) => (
          <ClinicalYesNo id="latexAllergy" name={t("preop.latexAllergy")} value={field.value ?? null} onChange={field.onChange} tone="danger" />
        )} />
        <Label htmlFor="latexAllergy" className="font-normal cursor-pointer">{t("preop.latexAllergy")}</Label>
      </div>
      )}
      <Separator />
      {/* Personal anaesthetic history — the patient, not the family */}
      {shownField("unexplainedAnaesthesiaComplications") && (
      <div className="flex items-center gap-2">
        <Controller name="unexplainedAnaesthesiaComplications" control={control} render={({ field }) => (
          <ClinicalYesNo id="unexplainedAnaesthesiaComplications" name={t("preop.unexplainedAnaesthesiaComplications")} value={field.value ?? null} tone="danger" onChange={field.onChange} />
        )} />
        <Label htmlFor="unexplainedAnaesthesiaComplications" className="font-normal cursor-pointer">{t("preop.unexplainedAnaesthesiaComplications")}</Label>
      </div>
      )}
      {/* A difficult airway before is history, not an examination finding (10.9.0): asked here, with its notes. */}
      {shownField("difficultAirwayHistory") && (<>
      <div className="flex items-center gap-2">
        <Controller name="difficultAirwayHistory" control={control} render={({ field }) => (
          <ClinicalYesNo id="difficultAirwayHistory" name={t("preop.difficultAirway")} value={field.value ?? null} tone="danger" onChange={field.onChange} />
        )} />
        <Label htmlFor="difficultAirwayHistory" className="font-normal cursor-pointer">{t("preop.difficultAirway")}</Label>
      </div>
      {watch("difficultAirwayHistory") === true && (
        <>
          <Textarea maxLength={500} placeholder={t("preop.difficultAirwayDetails")} {...register("difficultAirwayNotes")} />
          <RejectionNote msg={rejectionOf("difficultAirwayNotes")} />
        </>
      )}
      </>)}
      <Separator />
      {/* Malignant hyperthermia susceptibility (10.0.0): the patient's own MH,
          the one family-history question with what it names, and the symptoms. */}
      <div className="space-y-2" data-testid="preop-mh-susceptibility">
      <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">{t("preop.mhSusceptibility")}</p>
      {shownField("malignantHyperthermiaHistory") && (
      <div className="flex items-center gap-2">
        <Controller name="malignantHyperthermiaHistory" control={control} render={({ field }) => (
          <ClinicalYesNo id="malignantHyperthermiaHistory" name={t("preop.malignantHyperthermiaHistory")} value={field.value ?? null} tone="danger" onChange={field.onChange} />
        )} />
        <Label htmlFor="malignantHyperthermiaHistory" className="font-normal cursor-pointer">{t("preop.malignantHyperthermiaHistory")}</Label>
      </div>
      )}
      {shownField("familyAnesthesiaProblems") && (<>
      <div className="flex items-center gap-2">
        <Controller name="familyAnesthesiaProblems" control={control} render={({ field }) => (
          <ClinicalYesNo id="familyAnesthesiaProblems" name={t("preop.familyAnesthesia")} value={field.value ?? null} tone="danger" onChange={(answer) => {
            field.onChange(answer)
            if (answer !== true) setValue("familyAnesthesiaDetails", "", { shouldDirty: true })
          }} />
        )} />
        <Label htmlFor="familyAnesthesiaProblems" className="font-normal cursor-pointer">{t("preop.familyAnesthesia")}</Label>
      </div>
      {familyAnesthesiaProblems && (
        <>
          <Textarea maxLength={500} placeholder={t("common.details")} {...register("familyAnesthesiaDetails")} />
          <RejectionNote msg={rejectionOf("familyAnesthesiaDetails")} />
        </>
      )}
      </>)}
      {mhQuestions}
      </div>
      <Separator />
      {/* Dental */}
      {shownField("dentalProsthetics") && (
      <div className="flex items-center gap-2">
        <Controller name="dentalProsthetics" control={control} render={({ field }) => (
          <ClinicalYesNo id="dentalProsthetics" name={t("preop.dentalProsthetics")} value={field.value ?? null} onChange={field.onChange} />
        )} />
        <Label htmlFor="dentalProsthetics" className="font-normal cursor-pointer">{t("preop.dentalProsthetics")}</Label>
      </div>
      )}
      {shownField("looseTeeth") && (
      <div className="flex items-center gap-2">
        <Controller name="looseTeeth" control={control} render={({ field }) => (
          <ClinicalYesNo id="looseTeeth" name={t("preop.looseTeeth")} value={field.value ?? null} onChange={field.onChange} />
        )} />
        <Label htmlFor="looseTeeth" className="font-normal cursor-pointer">{t("preop.looseTeeth")}</Label>
      </div>
      )}
      <Separator />
      {/* Habits */}
      <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">{t("preop.harmfulHabits")}</p>
      {shownField("smoking") && (
      <div className="flex items-center gap-2">
        <Controller name="smoking" control={control} render={({ field }) => (
          <ClinicalYesNo id="smoking" name={t("preop.smoking")} value={field.value ?? null} onChange={field.onChange} />
        )} />
        <Label htmlFor="smoking" className="font-normal cursor-pointer">{t("preop.smoking")}</Label>
      </div>
      )}
      {shownField("substanceAbuse") && (
      <div className="flex items-center gap-2">
        <Controller name="substanceAbuse" control={control} render={({ field }) => (
          <ClinicalYesNo id="substanceAbuse" name={t("preop.substanceAbuse")} value={field.value ?? null} onChange={field.onChange} />
        )} />
        <Label htmlFor="substanceAbuse" className="font-normal cursor-pointer">{t("preop.substanceAbuse")}</Label>
      </div>
      )}

      {!isPediatric && (<>
      <Separator />

      {/* RCRI */}
      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">{t("preop.rcriTitle")}</p>
        <p className="text-xs text-slate-400">{t("preop.rcriHint")}</p>
        {([
          { id:"rcriIschemicHeart", labelKey:"preop.factor.rcriIschemicHeart" },
          { id:"rcriCHF",           labelKey:"preop.factor.rcriCHF" },
          { id:"rcriCVD",           labelKey:"preop.factor.rcriCVD" },
          { id:"rcriInsulinDM",     labelKey:"preop.factor.rcriInsulinDM" },
          { id:"rcriCreatinine",    labelKey:"preop.factor.rcriCreatinine" },
        ] as const).filter(item => shownField(item.id)).map(item => {
          const suggested = rcriSuggested[item.id as keyof typeof rcriSuggested]
          const checked = !!watch(item.id)
          return (
            <div key={item.id} className="flex items-start gap-2">
              <Controller name={item.id} control={control} render={({ field }) => (
                <ClinicalYesNo id={item.id} name={t(item.labelKey)} value={field.value ?? null} onChange={field.onChange} className="mt-0.5" />
              )} />
              <div>
                <Label htmlFor={item.id} className="font-normal cursor-pointer leading-snug">{t(item.labelKey)}</Label>
                {suggested && !checked && (
                  <p className="text-xs text-amber-600 dark:text-amber-400 mt-0.5">{t("preop.suggestedReviewConfirm")}</p>
                )}
              </div>
            </div>
          )
        })}
      </div>

      <Separator />

      {/* APFEL */}
      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">{t("preop.apfelTitle")}</p>
        <p className="text-xs text-slate-400">{t("preop.apfelHint")}</p>
        {([
          { id:"apfelPONVHistory",   labelKey:"preop.factor.apfelPONVHistory" },
          { id:"apfelPostopOpioids", labelKey:"preop.factor.apfelPostopOpioids" },
        ] as const).filter(item => shownField(item.id)).map(item => (
          <div key={item.id} className="flex items-center gap-2">
            <Controller name={item.id} control={control} render={({ field }) => (
              <ClinicalYesNo id={item.id} name={t(item.labelKey)} value={field.value ?? null} onChange={field.onChange} />
            )} />
            <Label htmlFor={item.id} className="font-normal cursor-pointer">{t(item.labelKey)}</Label>
          </div>
        ))}
      </div>

      <Separator />

      {/* STOP-BANG */}
      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">{t("preop.stopBangTitle")}</p>
        <p className="text-xs text-slate-400">{t("preop.stopBangHint")}</p>
        {([
          { id:"stopbangSnoring",  labelKey:"preop.factor.stopbangSnoring" },
          { id:"stopbangTired",    labelKey:"preop.factor.stopbangTired" },
          { id:"stopbangObserved", labelKey:"preop.factor.stopbangObserved" },
          { id:"stopbangBP",       labelKey:"preop.factor.stopbangBP" },
          { id:"stopbangNeck",     labelKey:"preop.factor.stopbangNeck" },
        ] as const).filter(item => shownField(item.id)).map(item => {
          const suggested = item.id === "stopbangBP" && stopBangBPSuggested
          const checked = !!watch(item.id)
          return (
            <div key={item.id} className="flex items-start gap-2">
              <Controller name={item.id} control={control} render={({ field }) => (
                <ClinicalYesNo id={item.id} name={t(item.labelKey)} value={field.value ?? null} onChange={field.onChange} className="mt-0.5" />
              )} />
              <div>
                <Label htmlFor={item.id} className="font-normal cursor-pointer leading-snug">{t(item.labelKey)}</Label>
                {suggested && !checked && (
                  <p className="text-xs text-amber-600 dark:text-amber-400 mt-0.5">{t("preop.suggestedReviewConfirm")}</p>
                )}
              </div>
            </div>
          )
        })}
      </div>
      </>)}
      </StableColumns>
      {children}
    </div>
  )
}
