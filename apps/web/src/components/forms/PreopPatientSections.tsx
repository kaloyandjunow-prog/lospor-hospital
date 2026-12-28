"use client"

import type { ReactNode } from "react"
import { Controller, useWatch, type Control, type UseFormRegister, type UseFormSetValue } from "react-hook-form"
import { useTranslations } from "next-intl"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
import { ClinicalModeAgeFields } from "@/components/forms/PediatricPreopSections"
import { RejectionNote, SectionCard } from "@/components/forms/PreopFormPresentational"
import { ValueCheck } from "@/components/ValueCheck"
import { ConvertedStepper } from "@/components/ConvertedStepper"
import { TagInput, type Tag } from "@/components/TagInput"
import { diagnosisFreeTextRow } from "@/components/forms/diagnosis-free-text"
import { ProcedureOperationPicker } from "@/components/forms/ProcedureOperationPicker"
import GuardedTextarea from "@/components/GuardedTextarea"
import { displayOption } from "@/lib/clinical-display"
import { metadataString } from "@lospor/core/option-contracts"
import { procedureGroupTag } from "@lospor/core/procedure-codes"
import { suggestHighRiskSurgery } from "@lospor/core/risk"
import type { LibraryOption } from "@/hooks/useOptionLibrary"
import type { RangeSpec } from "@/hooks/useOptionLibrary"
import type { PediatricModeCapability } from "@/lib/deployment-capabilities"
import type { PreopData } from "@/components/forms/preopSchema"

type CommonProps = {
  control: Control<PreopData>
  setValue: UseFormSetValue<PreopData>
  fieldErrors: Set<string>
  fe: (key: string) => string
  rejectionOf: (key: string) => string | undefined
  questionList: () => ReactNode
}
type Icd10SearchItem = { code: string; description: string; descriptionBg?: string }
type ProcedureSearchItem = { code: string; group?: string; description: string; domain: string; groupBg?: string; domainBg?: string }

export function PreopDemographicsSection({ control, setValue, fieldErrors, fe, rejectionOf, questionList, pediatricCapability, pediatricRecordReadOnly, isPediatric, heightRange, weightRange, bmi, ibw, abw, bloodGroupOptions, bloodType, rhFactor, locale }: CommonProps & {
  pediatricCapability: PediatricModeCapability
  pediatricRecordReadOnly: boolean
  isPediatric: boolean
  heightRange: RangeSpec
  weightRange: RangeSpec
  bmi: number | null
  ibw: number | null
  abw: number | null
  bloodGroupOptions: LibraryOption[]
  bloodType?: string | null
  rhFactor?: string | null
  locale: string
}) {
  const t = useTranslations()
  return <div id="preop-sec-demographics" className="scroll-mt-24" data-readiness="demographics" data-tour="preop-demographics"><SectionCard title={t("preop.demographicsSection")} error={fieldErrors.has("ageYears") || fieldErrors.has("ageValue") || fieldErrors.has("sex") || fieldErrors.has("heightCm") || fieldErrors.has("weightKg")}><div className="space-y-3" data-testid="demographics-compact"><div className="grid grid-cols-1 gap-3 md:grid-cols-2"><ClinicalModeAgeFields part="mode" compact control={control} setValue={setValue} pediatricCapability={pediatricCapability} existingPediatricRecord={pediatricRecordReadOnly} /><div className="space-y-2"><Label className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t("preop.sex")} <span className="text-red-500">*</span></Label><Controller name="sex" control={control} render={({ field }) => <div className={`grid grid-cols-3 gap-2 ${fe("sex")}`}>{[{ value: "MALE", label: t("preop.male"), icon: "♂" }, { value: "FEMALE", label: t("preop.female"), icon: "♀" }, { value: "OTHER", label: t("preop.other"), icon: "⚥" }].map(opt => <button key={opt.value} type="button" onClick={() => field.onChange(opt.value)} className={`min-h-9 border-2 px-2 py-1.5 text-xs font-semibold transition-colors ${field.value === opt.value ? "border-blue-500 bg-blue-500 text-white dark:bg-slate-600 dark:border-slate-300" : "border-slate-200 dark:border-[#3a3a3a] text-slate-500 dark:text-slate-400 hover:border-slate-300"}`}><span className="mr-1">{opt.icon}</span>{opt.label}</button>)}</div>} /></div></div><div className="grid grid-cols-1 gap-3 md:grid-cols-3"><ClinicalModeAgeFields part="age" compact control={control} setValue={setValue} pediatricCapability={pediatricCapability} existingPediatricRecord={pediatricRecordReadOnly} /><div className="space-y-2"><Label className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t("preop.height")} <span className="text-red-500">*</span></Label><Controller name="heightCm" control={control} render={({ field }) => <div className={fe("heightCm")}><ConvertedStepper measurement="height" canonicalValue={field.value} onCanonicalChange={field.onChange} canonicalMin={isPediatric ? 20 : heightRange.min} canonicalMax={heightRange.max} canonicalStep={isPediatric ? 0.1 : heightRange.step} /><ValueCheck field="heightCm" value={field.value} /></div>} /><RejectionNote msg={rejectionOf("heightCm")} /></div><div className="space-y-2"><Label className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t("preop.weight")} <span className="text-red-500">*</span></Label><Controller name="weightKg" control={control} render={({ field }) => <div className={fe("weightKg")}><ConvertedStepper measurement="weight" canonicalValue={field.value} onCanonicalChange={field.onChange} canonicalMin={isPediatric ? 0.1 : weightRange.min} canonicalMax={weightRange.max} canonicalStep={isPediatric ? 0.1 : weightRange.step} /><ValueCheck field="weightKg" value={field.value} /></div>} /><RejectionNote msg={rejectionOf("weightKg")} /></div></div><div className="flex flex-wrap items-center gap-3">{bmi && <span className="flex items-center gap-1.5"><span className="text-xs text-slate-400 font-medium">{t("preop.bmi")}</span><Badge variant={isPediatric ? "outline" : bmi >= 40 ? "destructive" : bmi >= 30 ? "secondary" : "default"}>{bmi} kg/m²</Badge></span>}{ibw != null && <span className="flex items-center gap-1.5"><span className="text-xs text-slate-400 font-medium">{t("preop.ibw")}</span><Badge variant="outline">{ibw} kg</Badge></span>}{abw && <span className="flex items-center gap-1.5"><span className="text-xs text-slate-400 font-medium">{t("preop.abw")}</span><Badge variant="outline" className="border-amber-300 text-amber-700">{abw} kg</Badge></span>}{ibw != null && <span className="text-xs text-slate-400">{isPediatric ? "McLaren · CDC 2000" : t("preop.devineFormula")}</span>}<label className="ml-auto flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">{t("preop.bloodType")}<select value={bloodType && rhFactor ? `${bloodType}|${rhFactor}` : ""} onChange={event => { const [type, rh] = event.target.value.split("|"); setValue("bloodType", (type || undefined) as PreopData["bloodType"]); setValue("rhFactor", (rh || undefined) as PreopData["rhFactor"]) }} className="h-9 rounded-md border border-slate-200 bg-white px-2 text-sm font-semibold normal-case text-slate-700 dark:border-[#3a3a3a] dark:bg-[#2a2a2a] dark:text-slate-200"><option value="">—</option>{bloodGroupOptions.map(opt => { const type = metadataString(opt.metadata, "bloodType"); const rh = metadataString(opt.metadata, "rhFactor"); return type && rh ? <option key={opt.value} value={`${type}|${rh}`}>{displayOption("BLOOD_GROUP", opt, locale)}</option> : null })}</select></label></div>{(fieldErrors.has("ageYears") || fieldErrors.has("sex") || fieldErrors.has("heightCm") || fieldErrors.has("weightKg")) && <p className="text-red-500 text-xs">{t("preop.requiredDemographics")}</p>}</div>{questionList()}</SectionCard></div>
}

/** The planned operation looks high-risk (open aortic, abdominal or thoracic) and the box is not ticked: said, never ticked for them (10.18.0). */
function HighRiskSurgeryHint({ control }: { control: Control<PreopData> }) {
  const t = useTranslations()
  const [procedures, checked] = useWatch({ control, name: ["procedures", "highRiskSurgery"] })
  if (checked || !suggestHighRiskSurgery(procedures)) return null
  return <span className="text-xs font-semibold text-blue-700 dark:text-blue-300" data-testid="high-risk-hint">{t("preop.highRiskSuggested")}</span>
}

export function PreopCaseSection({ control, setValue, register, fieldErrors, fe, rejectionOf, questionList, shown, shownField, locale, procedureUndetermined, diagnosesFreeText = false }: CommonProps & { diagnosesFreeText?: boolean; register: UseFormRegister<PreopData>; shown: (key: string) => boolean; shownField: (key: string) => boolean; locale: string; procedureUndetermined: boolean }) {
  const t = useTranslations()
  return <div id="preop-sec-case" className="scroll-mt-24" data-readiness="case_details" data-tour="preop-diagnosis"><SectionCard title={t("preop.caseSection")} error={fieldErrors.has("diagnoses") || fieldErrors.has("procedures")}><div className="grid grid-cols-1 sm:grid-cols-2 gap-4"><div className="space-y-1 sm:col-span-2"><Label>{t("preop.diagnosis")} <span className="text-red-500">*</span></Label><Controller name="diagnoses" control={control} render={({ field }) => <div className={fe("diagnoses")}><TagInput value={(field.value ?? []) as Tag[]} onChange={field.onChange} searchUrl={`/api/search/icd10?locale=${locale}`} renderSuggestion={(item: Icd10SearchItem) => ({ label: locale === "bg" ? (item.descriptionBg || item.description) : item.description, sub: item.code, code: item.code, system: "ICD-10", labelEn: item.description, labelBg: item.descriptionBg })} allowFreeText={false} freeTextRow={diagnosesFreeText ? diagnosisFreeTextRow(t) : undefined} minSearchLength={2} placeholder={t("preop.diagnosisPlaceholder")} /></div>} />{fieldErrors.has("diagnoses") && <p className="text-red-500 text-xs">{t("preop.diagnosisRequired")}</p>}<RejectionNote msg={rejectionOf("diagnoses")} /></div><div className="space-y-1 sm:col-span-2"><div className="flex flex-wrap items-center justify-between gap-2"><Label>{t("preop.procedure")} <span className="text-red-500">*</span></Label><Controller name="procedureUndetermined" control={control} render={({ field }) => <label className="inline-flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300 cursor-pointer"><Checkbox data-testid="procedure-undetermined" checked={!!field.value} onCheckedChange={value => { field.onChange(value === true); if (value === true) setValue("procedures", [], { shouldDirty: true }) }} />{t("preop.procedureUndetermined")}</label>} /></div><Controller name="procedures" control={control} render={({ field }) => <div className={fe("procedures")}><TagInput disabled={procedureUndetermined} value={(field.value ?? []) as Tag[]} onChange={field.onChange} searchUrl="/api/search/procedures" renderSuggestion={(item: ProcedureSearchItem) => procedureGroupTag({ group: item.group || item.description, domain: item.domain, groupBg: item.groupBg, domainBg: item.domainBg }, locale === "bg" ? "bg" : "en")} placeholder={t("preop.procedurePlaceholder")} /><ProcedureOperationPicker value={(field.value ?? []) as Tag[]} onChange={field.onChange} /></div>} />{fieldErrors.has("procedures") && <p className="text-red-500 text-xs">{t("preop.procedureRequired")}</p>}<RejectionNote msg={rejectionOf("procedures")} /></div><div className="space-y-1 col-span-full"><Label>{t("preop.teamNotes")} <span className="font-normal text-slate-400">({t("common.optional")})</span></Label><GuardedTextarea {...register("teamNotes")} maxLength={500} rows={2} placeholder={t("preop.teamNotesPlaceholder")} /><RejectionNote msg={rejectionOf("teamNotes")} /></div></div><div className="flex flex-wrap gap-3 pt-1">{shownField("highRiskSurgery") && <div className="flex items-center gap-2"><Controller name="highRiskSurgery" control={control} render={({ field }) => <Checkbox id="highRiskSurgery" checked={!!field.value} onCheckedChange={field.onChange} />} /><Label htmlFor="highRiskSurgery" className="font-normal cursor-pointer">{t("preop.highRiskSurgery")}</Label><HighRiskSurgeryHint control={control} /></div>}{shown("BASE_SURGERY_URGENCY") && <><Controller name="elective" control={control} render={({ field }) => <button type="button" onClick={() => { field.onChange(!field.value); if (!field.value) setValue("emergencySurgery", false) }} className={`px-4 py-1.5 rounded-full border-2 text-sm font-semibold transition-all ${field.value ? "bg-green-600 border-green-600 text-white scale-105 shadow" : "border-green-300 text-green-600 hover:border-green-400"}`}>{t("preop.elective")}</button>} /><Controller name="emergencySurgery" control={control} render={({ field }) => <button type="button" onClick={() => { field.onChange(!field.value); if (!field.value) setValue("elective", false) }} className={`px-4 py-1.5 rounded-full border-2 text-sm font-semibold transition-all ${field.value ? "bg-red-600 border-red-600 text-white scale-105 shadow" : "border-red-300 text-red-500 hover:border-red-400"}`}>{t("preop.emergencySurgery")}</button>} /></>}</div>{questionList()}</SectionCard></div>
}
