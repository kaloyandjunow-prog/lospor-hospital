"use client"

import { usePostopAutosave } from "@/components/forms/postop/usePostopAutosave"
import { useSectionValues } from "@/hooks/useSectionValues"
import { useKeepOnLeave } from "@/hooks/useKeepOnLeave"
import { DispositionButtons } from "@/components/forms/postop/DispositionButtons"
import { PostopWardWarning } from "@/components/forms/postop/PostopWardWarning"
import { useLiveSectionPull } from "@/app/(app)/cases/new/useLiveSectionPull"
import { useForm, useWatch, Controller, type Resolver } from "react-hook-form"
import { useEffect, useMemo, useState } from "react"
import { SectionCard } from "@/components/forms/shared/SectionCard"
import { useScrollToReadiness } from "@/lib/readiness-focus"
import { zodResolver } from "@hookform/resolvers/zod"
import { useTranslations, useLocale } from "next-intl"
import { toast } from "sonner"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Textarea } from "@/components/ui/textarea"
import { ChevronLeft, Save } from "lucide-react"
import { ClinicalYesNo } from "@/components/ClinicalYesNo"
import { useOptionLibrary, useRange } from "@/hooks/useOptionLibrary"
import { displayOption } from "@/lib/clinical-display"
import { handoverItemText } from "@lospor/core/handover-limits"
import { preopAgeDays } from "@lospor/core/vital-questions"
import type { PreopLayout } from "@/lib/preop-layout"
import {
  aldreteBand,
  aldreteTotal as calculateAldreteTotal,
  stewardBand,
  stewardTotal as calculateStewardTotal,
  normalizeHandoverCodes,
  suggestAldreteCirculation,
  suggestAldreteSpO2,
  type HandoverGroup as CoreHandoverGroup,
} from "@lospor/core/postop"
import {
  FLACC_ITEMS,
  FLACC_TOTAL_MAX,
  NIPS_ITEMS,
  NIPS_TOTAL_MAX,
  PAED_ITEMS,
  PAED_TOTAL_MAX,
  flaccBand,
  flaccTotal,
  nipsBand,
  nipsTotal,
  paedOffered,
  paedTotal,
  painScaleLabel,
  painScalesFor,
  painSummaryEntries,
  selfReportBand,
  type FlaccField,
  type NipsField,
  type PaedField,
} from "@lospor/core/postop-pain"
import { paedRiskBand } from "@lospor/core/risk"
import { usePostopProcedurePrefill } from "@/components/forms/postop/usePostopProcedurePrefill"
import { preopSectionConfigFor, type PreopSectionConfig } from "@lospor/core/preop-orders"
import type { PediatricAgeUnit } from "@lospor/core/pediatric"
import { FLACC_POINT_TONE, ItemScale, ScaleTotal, SelfReportScale } from "@/components/forms/postop/PainScales"
import { PostopSectionNav, type PostopNavSection, type PostopSectionId } from "@/components/forms/postop/PostopSectionNav"
import { CaseSidebar, type CaseStages, type SidebarPatient } from "@/components/forms/CaseSidebar"
import { broselowZone } from "@lospor/core/broselow"

import { postopSchema, type PostopData } from "@/components/forms/postopSchema"
import { TagInput, type Tag } from "@/components/TagInput"
import { ProcedureOperationPicker } from "@/components/forms/ProcedureOperationPicker"
import { procedureGroupTag } from "@lospor/core/procedure-codes"
import { RecoveryVitals } from "@/components/forms/postop/RecoveryVitals"
import { RecoveryScore, type AldreteKey } from "@/components/forms/postop/RecoveryScore"
import { usePostopScoreProjection } from "@/components/forms/postop/usePostopScoreProjection"

type ProcedureSearchItem = { code: string; group?: string; description: string; domain: string; groupBg?: string; domainBg?: string }
export type { PostopData }



type ScoredItem = FlaccField | NipsField | PaedField
export type HandoverGroup = Omit<CoreHandoverGroup, "id">

export const normaliseHandoverCodes = normalizeHandoverCodes

/** The patient's age as the preoperative record holds it, for the pain scales. */
export type PostopPatientAge = { ageValue?: number | null; ageUnit?: PediatricAgeUnit | null; ageYears?: number | null }

export function PostopForm({ onSubmit, onLeave, onBack, submitting, onAutoSave, defaultValues, rejectedFields, clinicalMode = "ADULT", patientAge, preopSystolic, sectionConfigs, layoutMode = "scroll", focus = null, patient = null, stages, caseId, plannedProcedures = [], procedureUndetermined = false }: {
  /** The planned procedures, which the procedure done is filled in with (10.0.0). */
  plannedProcedures?: Tag[]
  /** The planned procedure was not yet known: the procedure done is then required. */
  procedureUndetermined?: boolean
  /** The patient's key facts and where the case is, for the case panel (sidebar layout). */
  patient?: SidebarPatient | null
  stages?: CaseStages; caseId?: string | null
  onSubmit: (data: PostopData) => void
  /** The values as the step is left, for when it is opened again. */
  onLeave?: (data: PostopData) => void
  onBack: () => void
  submitting?: boolean
  onAutoSave?: (data: PostopData) => void
  initialComplicationsText?: string
  defaultValues?: Partial<PostopData>
  /** Values the server refused, keyed by field, shown beside the field itself. */
  rejectedFields?: Map<string, string>
  clinicalMode?: "ADULT" | "PEDIATRIC"
  patientAge?: PostopPatientAge | null
  /** The preoperative systolic pressure, for the Aldrete circulation suggestion. */
  preopSystolic?: number | null
  /** The hospital's section switches, per population, from the preop profile. */
  sectionConfigs?: Partial<Record<"ADULT" | "PEDIATRIC", PreopSectionConfig>> | null
  layoutMode?: PreopLayout
  /** A part to bring into view on arrival, from a readiness "Go to" (1.5.0). */
  focus?: string | null
}) {
  const t      = useTranslations()
  useScrollToReadiness(focus)
  const locale = useLocale()
  const language = locale === "bg" ? "bg" : "en"
  const isPediatric = clinicalMode === "PEDIATRIC"
  const sectionConfig = useMemo(() => preopSectionConfigFor(sectionConfigs, clinicalMode), [sectionConfigs, clinicalMode])
  const sectionOn = (key: keyof PreopSectionConfig["sections"]) => sectionConfig.sections[key]
  const painScales = painScalesFor({ clinicalMode, ...patientAge })

  const { options: dispositionOptions } = useOptionLibrary("DISPOSITION")
  const { options: handoverOptions }    = useOptionLibrary("HANDOVER_ITEM")
  const HANDOVER_GROUPS: HandoverGroup[] = handoverOptions
    .filter(o => !o.parentId)
    .map(group => ({
      group: displayOption("HANDOVER_ITEM", group, locale),
      items: handoverOptions.filter(o => o.parentId === group.id).map(item => ({
        code: item.value,
        label: handoverItemText(item.value, displayOption("HANDOVER_ITEM", item, locale), preopAgeDays(patientAge), locale),
      })),
    }))
  const recoveryBpSystolicRange  = useRange("BP_SYSTOLIC_RANGE")
  const recoveryBpDiastolicRange = useRange("BP_DIASTOLIC_RANGE")
  const recoveryHeartRateRange   = useRange("HEART_RATE_RANGE")
  const recoverySpo2Range        = useRange("SPO2_RANGE")
  const recoveryTemperatureRange = useRange("TEMPERATURE_RANGE")
  const { register, handleSubmit, control, setValue, getValues } = useForm<PostopData>({
    // Same zod-v4/react-hook-form resolver-typing friction as IntraopForm.tsx/PreopForm.tsx
    resolver: zodResolver(postopSchema) as Resolver<PostopData>,
    defaultValues: {
      ponv: null,
      handoverItems: [],
      // Recovery observations start unset. They used to be pre-filled with random values in normal adult ranges, and
      // this form autosaved on mount, so opening it recorded a blood pressure, pulse, saturation and temperature nobody took.
      ...Object.fromEntries(Object.entries(defaultValues ?? {}).filter(([, v]) => v !== undefined && v !== null)),
      performedProcedures: defaultValues?.performedProcedures?.length ? defaultValues.performedProcedures : [],
      ...(defaultValues?.handoverItems ? { handoverItems: normaliseHandoverCodes(defaultValues.handoverItems) } : {}),
    },
  })
  const { setScore, projected } = usePostopScoreProjection(defaultValues, setValue)

  usePostopAutosave({ control, getValues, onAutoSave })
  useKeepOnLeave(getValues, onLeave)
  useSectionValues("postop", caseId, (name, value) => setValue(name as keyof PostopData, value as never))
  const sectionRead = useLiveSectionPull("postop", { getValues, setValue } as unknown as Parameters<typeof useLiveSectionPull>[1], caseId, { onOpen: true })
  usePostopProcedurePrefill({ getValues, setValue, plannedProcedures, sectionRead })

  const aldreteWatched = useWatch({ control, name: ["aldreteActivity", "aldreteRespiration", "aldreteCirculation", "aldreteConsciousness", "aldreteSpO2"] })
  const stewardWatched = useWatch({ control, name: ["stewardConsciousness", "stewardAirway", "stewardMovement"] })
  const aldreteVals = [
    projected("aldreteActivity", aldreteWatched[0]),
    projected("aldreteRespiration", aldreteWatched[1]),
    projected("aldreteCirculation", aldreteWatched[2]),
    projected("aldreteConsciousness", aldreteWatched[3]),
    projected("aldreteSpO2", aldreteWatched[4]),
  ]
  const stewardVals = [
    projected("stewardConsciousness", stewardWatched[0]),
    projected("stewardAirway", stewardWatched[1]),
    projected("stewardMovement", stewardWatched[2]),
  ]
  // A child is scored on Steward instead of Aldrete (10.0.0); the card, its
  // total and its band all follow the case's clinical mode.
  const aldreteTotal = isPediatric
    ? calculateStewardTotal({ stewardConsciousness: stewardVals[0], stewardAirway: stewardVals[1], stewardMovement: stewardVals[2] })
    : calculateAldreteTotal({
      aldreteActivity: aldreteVals[0],
      aldreteRespiration: aldreteVals[1],
      aldreteCirculation: aldreteVals[2],
      aldreteConsciousness: aldreteVals[3],
      aldreteSpO2: aldreteVals[4],
    })
  const scoreMax = isPediatric ? 6 : 10
  // Null until every component is assessed; a partial score has no total, and
  // colouring it "destructive" would read as a sick patient rather than an
  // unfinished form.
  const aldreteStatus = aldreteTotal == null ? null : isPediatric ? stewardBand(aldreteTotal) : aldreteBand(aldreteTotal)
  const disposition   = useWatch({ control, name: "disposition" })
  const handoverItems = useWatch({ control, name: "handoverItems" }) ?? []
  const [recoveryBpUTO, recoveryHeartRateUTO, recoverySpo2UTO, recoveryTemperatureUTO] =
    useWatch({ control, name: ["recoveryBpUnobtainable", "recoveryHeartRateUnobtainable", "recoverySpO2Unobtainable", "recoveryTemperatureUnobtainable"] })

  // What the recovery observations suggest for two Aldrete items (10.0.0):
  // shown beside the item, set only when the clinician taps it.
  const [recoverySystolic, recoverySpO2] = useWatch({ control, name: ["recoveryBpSystolic", "recoverySpO2"] })
  const suggestions: Partial<Record<AldreteKey, { score: number; text: string }>> = {}
  if (!isPediatric && sectionOn("POSTOP_RECOVERY_VITALS")) {
    const spo2 = recoverySpo2UTO ? null : suggestAldreteSpO2(recoverySpO2 == null ? null : Number(recoverySpO2))
    if (spo2 != null) suggestions.aldreteSpO2 = { score: spo2, text: t("postop.suggest.spo2", { score: spo2, value: Number(recoverySpO2) }) }
    const circulation = recoveryBpUTO ? null : suggestAldreteCirculation(recoverySystolic == null ? null : Number(recoverySystolic), preopSystolic)
    if (circulation != null) {
      suggestions.aldreteCirculation = { score: circulation, text: t("postop.suggest.circulation", { score: circulation, recovery: Number(recoverySystolic), preop: preopSystolic ?? "" }) }
    }
  }

  // Pain and delirium, item by item.
  const itemValues = useWatch({ control, name: [...FLACC_ITEMS, ...NIPS_ITEMS, ...PAED_ITEMS].map(item => item.key) }) as (number | null | undefined)[]
  const items = Object.fromEntries([...FLACC_ITEMS, ...NIPS_ITEMS, ...PAED_ITEMS].map((item, index) => [item.key, projected(item.key, itemValues[index])])) as Record<ScoredItem, number | null | undefined>
  const setItem = (key: ScoredItem, value: number | null) => setScore(key, value)
  const flacc = flaccTotal(items)
  const nips = nipsTotal(items)
  const paed = paedTotal(items)
  const [fpsrWatched, nrsWatched] = useWatch({ control, name: ["fpsrScore", "painScoreNRS"] })
  const fpsr = projected("fpsrScore", fpsrWatched)
  const nrs = projected("painScoreNRS", nrsWatched)

  useEffect(() => {
    if (disposition === "WARD" || disposition === "PACU") return
    if (handoverItems.length) setValue("handoverItems", [], { shouldDirty: true })
    if (getValues("dispositionNotes")) setValue("dispositionNotes", "", { shouldDirty: true })
  }, [disposition, getValues, handoverItems.length, setValue])

  // ── Sections ──
  const showVitals = sectionOn("POSTOP_RECOVERY_VITALS")
  const showPain = sectionOn("POSTOP_PAIN")
  const showDelirium = paedOffered(clinicalMode) && sectionOn("POSTOP_DELIRIUM")
  const showPonv = sectionOn("POSTOP_PONV")
  const showHandover = sectionOn("POSTOP_HANDOVER")
  const scoreMissing = aldreteTotal == null
  const sections: PostopNavSection[] = [
    ...(showVitals ? [{ id: "vitals" as const, label: t("postop.section.vitals"), missing: false }] : []),
    { id: "score", label: t("postop.section.score"), missing: scoreMissing },
    ...(showPain || showDelirium || showPonv ? [{ id: "pain" as const, label: t("postop.section.pain"), missing: false }] : []),
    { id: "discharge", label: t("postop.section.discharge"), missing: !disposition },
  ]
  // Without the case panel the tabs mark a missing part as preop does: once
  // the clinician has tried to save, not before (10.0.0).
  const [attempted, setAttempted] = useState(false)
  const [activeTab, setActiveTab] = useState<PostopSectionId>(() => focus === "disposition" ? "discharge" : focus === "recovery" ? "score" : sections[0].id)
  const tabs = layoutMode === "tabs"
  const sidebar = layoutMode === "sidebar"
  const hidden = (id: PostopSectionId) => tabs && activeTab !== id ? "hidden" : ""
  const sidebarScores = [
    { label: t(isPediatric ? "postop.scoreShort.steward" : "postop.scoreShort.aldrete"), value: aldreteTotal == null ? "—" : `${aldreteTotal} / ${scoreMax}` },
    ...painSummaryEntries({
      flaccTotal: flacc, nipsTotal: nips, paedScore: paed,
      fpsrScore: fpsr == null ? null : Number(fpsr), painScoreNRS: nrs == null ? null : Number(nrs),
    }, language).map(entry => ({ label: entry.label, value: entry.value })),
  ]
  const legacyPain = defaultValues?.pediatricPainScale && defaultValues?.pediatricPainScore != null
    ? t("postop.pain.earlier", { scale: painScaleLabel(defaultValues.pediatricPainScale), score: defaultValues.pediatricPainScore })
    : null

  return (
    <form onSubmit={event => { setAttempted(true); void handleSubmit(onSubmit, () => { toast.error(t("case.valueOutOfRange")) })(event) }} className={sidebar ? "space-y-6 lg:grid lg:grid-cols-[minmax(0,1fr)_16rem] lg:gap-x-6" : "space-y-6"}>
      {sidebar ? (
        <CaseSidebar
          stages={stages ?? { current: 2 }}
          sections={sections}
          anchorPrefix="postop-sec-"
          patient={patient}
          broselow={isPediatric ? broselowZone({ clinicalMode, heightCm: patient?.heightCm ?? null, weightKg: patient?.weightKg ?? null }) : null}
          factsTitle={t("preop.sidebar.scores")}
          facts={sidebarScores}
          action={(
            <Button type="submit" disabled={submitting} className="h-auto min-h-9 w-full gap-2 whitespace-normal bg-green-600 py-2 hover:bg-green-700">
              <Save className="h-4 w-4" /> {submitting ? t("common.saving") : t("postop.saveCase")}
            </Button>
          )}
          testId="postop-sidebar"
          stripTestId="postop-section-strip"
        />
      ) : (
        <PostopSectionNav layout={layoutMode} sections={attempted ? sections : sections.map(section => ({ ...section, missing: false }))} activeTab={activeTab} onTab={setActiveTab} label={t("case.steps.postop")} />
      )}

      {showVitals && <div className={hidden("vitals")}><RecoveryVitals control={control} setValue={setValue} isPediatric={isPediatric} rejectedFields={rejectedFields} unobtainable={{ bp: recoveryBpUTO, heartRate: recoveryHeartRateUTO, spo2: recoverySpo2UTO, temperature: recoveryTemperatureUTO }} ranges={{ bpSystolic: recoveryBpSystolicRange, bpDiastolic: recoveryBpDiastolicRange, heartRate: recoveryHeartRateRange, spo2: recoverySpo2Range, temperature: recoveryTemperatureRange }} /></div>}
      <div className={hidden("score")}><RecoveryScore control={control} isPediatric={isPediatric} suggestions={suggestions} total={aldreteTotal} max={scoreMax} status={aldreteStatus} onScoreChange={setScore} /></div>

      {/* Pain, emergence delirium and PONV */}
      {(showPain || showDelirium || showPonv) && (
      <div id="postop-sec-pain" className={`scroll-mt-28 space-y-6 ${hidden("pain")}`}>
        {showPain && (
          <SectionCard title={t("postop.pain.title")}>
            <p className="text-xs text-blue-700 dark:text-blue-300" data-testid="pain-scales-offered">
              {t("postop.pain.offered", { scales: painScales.map(painScaleLabel).join(", ") })}
            </p>
            {legacyPain ? <p className="text-xs text-slate-500">{legacyPain}</p> : null}
            {painScales.includes("NIPS") && (
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">NIPS</p>
                <ItemScale items={NIPS_ITEMS} values={items} onChange={setItem} language={language} testId="nips-scale" />
                <ScaleTotal label="NIPS" total={nips} max={NIPS_TOTAL_MAX} band={nips == null ? null : nipsBand(nips)} language={language} />
              </div>
            )}
            {painScales.includes("FLACC") && (
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">FLACC</p>
                <ItemScale items={FLACC_ITEMS} values={items} onChange={setItem} language={language} testId="flacc-scale" pointTone={FLACC_POINT_TONE} />
                <ScaleTotal label="FLACC" total={flacc} max={FLACC_TOTAL_MAX} band={flacc == null ? null : flaccBand(flacc)} language={language} />
              </div>
            )}
            {painScales.includes("FPS_R") && (
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">FPS-R</p>
                <p className="text-xs text-slate-400">{t("postop.pain.faceHint")}</p>
                <Controller name="fpsrScore" control={control} render={({ field }) => (
                  <SelfReportScale kind="FPS_R" value={projected("fpsrScore", field.value == null ? null : Number(field.value))} onChange={value => setScore("fpsrScore", value)} />
                )} />
                <ScaleTotal label="FPS-R" total={fpsr == null ? null : Number(fpsr)} max={10} band={fpsr == null ? null : selfReportBand(Number(fpsr))} language={language} />
              </div>
            )}
            {painScales.includes("NRS") && (
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t("postop.painNRS")}</p>
                <Controller name="painScoreNRS" control={control} render={({ field }) => (
                  <SelfReportScale kind="NRS" value={projected("painScoreNRS", field.value == null ? null : Number(field.value))} onChange={value => setScore("painScoreNRS", value)} />
                )} />
              </div>
            )}
          </SectionCard>
        )}

        {showDelirium && (
          <SectionCard title={t("postop.delirium.title")}>
            <ItemScale items={PAED_ITEMS} values={items} onChange={setItem} language={language} testId="paed-scale" />
            <ScaleTotal
              label="PAED"
              total={paed ?? (PAED_ITEMS.some(item => items[item.key] != null) ? null : defaultValues?.paedScore ?? null)}
              max={PAED_TOTAL_MAX}
              band={paed == null ? null : t(`postop.delirium.${paedRiskBand(paed).key}`)}
              language={language}
            />
          </SectionCard>
        )}

        {showPonv && (
          <SectionCard title={t("postop.ponvTitle")}>
            <Controller name="ponv" control={control} render={({ field }) => (
              <ClinicalYesNo id="ponv" label={t("postop.ponv")} value={field.value ?? null} onChange={field.onChange} />
            )} />
          </SectionCard>
        )}
      </div>
      )}

      {/* Disposition */}
      <div id="postop-sec-discharge" data-tour="postop-disposition" className={`scroll-mt-28 ${hidden("discharge")}`}>
      <SectionCard title={t("postop.dispositionSection")} readiness="disposition" required>
        {/* The procedure done (10.0.0): always on; what the export takes as performed. */}
        <div className="space-y-1" data-testid="performed-procedure">
          <Label>{t("postop.performedProcedure")}{procedureUndetermined && <span className="text-red-500"> *</span>}</Label>
          <p className="text-xs text-slate-500 dark:text-slate-400">{procedureUndetermined ? t("postop.performedProcedureUndetermined") : t("postop.performedProcedureHint")}</p>
          <Controller name="performedProcedures" control={control} render={({ field }) => (
            <div>
              <TagInput
                value={(field.value ?? []) as Tag[]}
                onChange={field.onChange}
                searchUrl="/api/search/procedures"
                renderSuggestion={(item: ProcedureSearchItem) =>
                  procedureGroupTag({ group: item.group || item.description, domain: item.domain, groupBg: item.groupBg, domainBg: item.domainBg }, locale === "bg" ? "bg" : "en")}
                placeholder={t("preop.procedurePlaceholder")}
              />
              <ProcedureOperationPicker value={(field.value ?? []) as Tag[]} onChange={field.onChange} />
            </div>
          )} />
        </div>
        <div className="space-y-1">
          <Label>{t("postop.dispatchTo")} <span className="text-red-500">*</span></Label>
          <Controller name="disposition" control={control} render={({ field }) => (
            <DispositionButtons options={dispositionOptions} value={field.value} onChange={next => {
              field.onChange(next)
              if (next === "WARD" || next === "PACU") return
              setValue("handoverItems", [], { shouldDirty: true })
              setValue("dispositionNotes", "", { shouldDirty: true })
            }} />
          )} />
        </div>

        {disposition === "WARD" && aldreteStatus !== "ready" && (
          <PostopWardWarning score={aldreteTotal ?? null} scale={isPediatric ? "Steward" : "Aldrete"} />
        )}
        {/* Handover checklist — WARD or PACU only */}
        {showHandover && (disposition === "WARD" || disposition === "PACU") && (
          <div data-tour="postop-handover" className="space-y-4 pt-2 border-t border-slate-100 dark:border-[#2a2a2a]">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">{locale === "bg" ? "Указания при предаване" : "Handover instructions"}</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-4">
              {HANDOVER_GROUPS.map(({ group, items: groupItems }) => (
                <div key={group}>
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2">{group}</p>
                  <div className="space-y-1.5">
                    {groupItems.map(({ code, label }) => {
                      const checked = handoverItems.includes(code)
                      return (
                        <label key={code} className="flex items-start gap-2 cursor-pointer group">
                          <Checkbox
                            id={code}
                            checked={checked}
                            onCheckedChange={v => {
                              setValue("handoverItems", v
                                ? [...handoverItems, code]
                                : handoverItems.filter(c => c !== code)
                              )
                            }}
                            className="mt-0.5 shrink-0"
                          />
                          <span className="text-xs text-slate-600 dark:text-slate-300 leading-snug group-hover:text-slate-800 dark:group-hover:text-slate-100 transition-colors">
                            {label}
                          </span>
                        </label>
                      )
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {showHandover && (disposition === "WARD" || disposition === "PACU") && (
        <div className="space-y-1">
          <Label>{t("postop.handoverNotes")}</Label>
          <Textarea
              placeholder={t("postop.handoverNotesPlaceholder")}
            rows={3}
            {...register("dispositionNotes")}
          />
        </div>
        )}
      </SectionCard>
      </div>{/* /postop-disposition */}

      <div className="flex justify-between">
        <Button type="button" variant="outline" size="lg" className="gap-2" onClick={onBack}>
          <ChevronLeft className="h-4 w-4" /> {t("common.back")}
        </Button>
        <Button type="submit" size="lg" className="gap-2 bg-green-600 hover:bg-green-700" disabled={submitting} data-tour="postop-submit">
          <Save className="h-4 w-4" />
          {submitting ? t("common.saving") : t("postop.saveCase")}
        </Button>
      </div>
    </form>
  )
}
