"use client"

import type { ContextWarning } from "@lospor/core/drug-context-warnings"
import { clinicalTimeZone } from "@lospor/core/clinical-zone"
import { caseClockOf } from "@/lib/case-clock"
import type { VitalKey } from "@/types/timetable"
import { useState, useRef, useEffect, useMemo, useCallback } from "react"
import { useIntraopLibraryConfig } from "@/lib/use-intraop-library-config"
import { useDarkTheme } from "@/lib/drug-tone"
import { nowMarkerGeometry } from "@/lib/timetable-clock"
import { chartAfterEndCase, type EndCaseResult } from "@/lib/intraop-end-case"
import { useFluidChartActions } from "@/hooks/useFluidChartActions"
import { clinicalProvenance } from "@/lib/intraop-provenance"
import { patchWebClinicalPreferences, syncWebClinicalPreferences } from "@/lib/clinical-preferences-web"
import { useLocale, useTranslations } from "next-intl"
import { Plus } from "lucide-react"
import { useIntraopDoseOptions } from "@/components/intraop/use-intraop-dose-options"
import { clinicalEventName, displayClinicalCode } from "@/lib/clinical-display"
import { useIntraopDisplay } from "@/components/intraop/useIntraopDisplay"
import { FluidConflictPopover } from "@/components/intraop/FluidConflictPopover"
import { GasSettingsPopover } from "@/components/intraop/GasSettingsPopover"
import { AgentPopover } from "@/components/intraop/AgentPopover"
import { agentEntry } from "@lospor/core/agent-entry"
import type { PediatricAgentProfileRule } from "@lospor/core/clinical-rules"
import { EventPickerPopover } from "@/components/intraop/EventPickerPopover"
import { DefibrillationDialog } from "./intraop/DefibrillationDialog"
import { defibrillationDialogProps, moreComplicationCategories, quickComplicationOption } from "./intraop/event-picker-extras"
import { VitalsPopover } from "@/components/intraop/VitalsPopover"
import { FluidPickerPopover } from "@/components/intraop/FluidPickerPopover"
import { DoseEditPopover } from "@/components/intraop/DoseEditPopover"
import { DOSE_UNITS, doseEntryNotice } from "@lospor/core/dose-entry"
import { drugOptionUnit } from "@lospor/core/option-library"
import { baseInfusionName } from "@/components/intraop/infusion-naming"
import { InfusionMenuPopover } from "@/components/intraop/InfusionMenuPopover"
import { tciPumpTotal } from "@/components/intraop/TciLaneOverlay"
import { columnForWallClock } from "@lospor/core/timetable"
import { clockTimeFromHhmm, instantWithinCase } from "@lospor/core/time-entry"
import { intraopClockSpanEnd } from "@lospor/core/intraop-commands"
import { AgentLane, GasSettingsLane } from "@/components/intraop/TimetableGasLanes"
import { ClinicalEventsLane, DrugLane } from "@/components/intraop/TimetablePointLanes"
import { FluidLane } from "@/components/intraop/TimetableFluidLane"
import { FluidBolusLane } from "@/components/intraop/TimetableFluidBolusLane"
import { fluidProductTotals } from "@lospor/core/intraop-totals"
import { InfusionLane } from "@/components/intraop/TimetableInfusionLane"
import { FluidStopDialog, type FluidStopState } from "@/components/intraop/FluidStopDialog"
import { infusionLaneColor } from "@lospor/core/infusion-lane-color"
import { TimetableVitalsRows } from "@/components/intraop/TimetableVitalsRows"
import { TimetableTimeHeader } from "@/components/intraop/TimetableTimeHeader"
import { useTimetableDrag } from "@/components/intraop/use-timetable-drag"
import { agentExtendDragHandlers } from "@/components/intraop/agent-extend-drag"
import { agentLanes } from "@/components/intraop/agent-lanes"
import { useTouchDrag } from "@/components/intraop/touch-drag"
import { DosingFlyout } from "@/components/intraop/DosingFlyout"
import { flyoutInfusion } from "@/components/intraop/flyout-infusion"
import { TciPatientContext } from "@/components/intraop/tci-patient-context"
import { tciPatientFrom } from "@lospor/core/tci"
import { createDoseSurfaces } from "@/components/intraop/dose-surfaces"
import {
  DEFAULT_INF,
  buildDrugFlyoutState,
  buildFluidFlyoutState,
} from "@/components/intraop/flyout-state"
import { RateChangeDialog, type RateChangeState } from "@/components/intraop/RateChangeDialog"
import { rateDialogChange, rateDialogSurface, type InfusionRecord } from "@/components/intraop/rate-dialog-surface"
import { computeRowGeometry } from "@/components/intraop/timetable-row-geometry"
import { type PendingFluidEntry, type TtFP, type TtSel } from "@/components/intraop/timetable-types"
import { addMinutes, floorTo5, timeToMins, toHHMM, calcDuration } from "@/lib/timetable-time"
import { FLUID_CAT_COLOR, computeFluidRows, fluidCategory, fluidColor } from "@/lib/timetable-fluid-rows"
import { groupLabsByDraw, type LabResult } from "@lospor/core/labs"
import { gridOriginMs, serverNow } from "@/lib/intraop-clock"
import { SuggestionHost, type SuggestionSheets } from "@/components/intraop/SuggestionHost"
import { useDeathPrompt } from "@/lib/use-death-prompt"
import { TimetableJetLane } from "@/components/intraop/TimetableJetLane"
import { TourniquetPicker } from "@/components/intraop/TourniquetPicker"
import { bodyBandFor } from "@lospor/core/tourniquet-body"
import { tourniquetStatus, TOURNIQUET_MINUTES } from "@lospor/core/intraop-suggestions"
import { JetPopover } from "@/components/intraop/JetPopover"
import { changeJet, DEFAULT_JET_SETTINGS, jetSegmentAt, jetSettingsAtColumn, startJet, stopJet } from "@/components/intraop/jet-lane"
import { DEEPEN_INFUSIONS, suggestionFluidFor, suggestionFluidPrefill, suggestionPrefill } from "@/components/intraop/suggestion-prefill"
import { TimetableLabsLane } from "@/components/intraop/TimetableLabsLane"
import type { GasSettingsSegment, TimetableData } from "@/types/timetable"
import { FluidRateDialog } from "@/components/intraop/FluidRateDialog"
import {
  MedicationPickerPortals,
  scenarioPickerLabels,
} from "@/components/intraop/MedicationScenarioPickers"
import { HotkeysModal } from "@/components/intraop/HotkeysModal"
import { useIntraopUiCopy } from "@/components/intraop/ui-copy"
import { useIntraopFavourites } from "@/hooks/useIntraopFavourites"
import { offerRemoveEndCaseStops, useIntraopResumeWindow } from "@/hooks/useIntraopResumeWindow"
import { useDrugHandlers } from "@/hooks/useDrugHandlers"
import { useVitalsHandlers } from "@/hooks/useVitalsHandlers"
import { useClinicalEventHandlers } from "@/hooks/useClinicalEventHandlers"
import { useInfusionHandlers } from "@/hooks/useInfusionHandlers"
import { useFluidHandlers } from "@/hooks/useFluidHandlers"
import { agentEditMode, useAgentHandlers } from "@/hooks/useAgentHandlers"
import { useGasSettingsHandlers } from "@/hooks/useGasSettingsHandlers"
import { useVitalDraftEntry } from "@/hooks/useVitalDraftEntry"
import { DivChart, VITAL_ROW_DEFS } from "@/components/intraop/TimetableVitalsChart"
import { cvpDisplayRange, cvpToDisplay } from "@lospor/core/monitoring-values"
import { mayCommitVitalDefault } from "@lospor/core/monitoring-values"
import { useUnitPreferences } from "@/hooks/useUnitPreferences"
import { createDrugChipResolver } from "@/components/intraop/drug-chip-resolver"
import { createEndDropHandlers } from "@/components/intraop/end-drop-handlers"
import { endCaseColumn, useEndCaseWindow, type EndCaseRequest } from "@/components/intraop/use-end-case-window"
import type { EndCaseMissing } from "@/components/intraop/EndCaseMissing"
import type { QuickMedication } from "@/components/intraop/ScenarioPicker"
import { quickMedicationSource, withQuickEntry, type QuickMedicationEntry } from "@/components/intraop/quick-medication"
import { useTimetableHistory } from "@/components/intraop/useTimetableHistory"
import { TimetableToolbar } from "@/components/intraop/TimetableToolbar"
import { TimetableMenuHost } from "@/components/intraop/TimetableMenuHost"
import { TIMETABLE_MENU_COPY } from "@/components/intraop/timetable-menu-copy"
import { chartRootElement, useFullscreen } from "@/components/intraop/use-fullscreen"
import { TimetableEndOverlays } from "@/components/intraop/TimetableEndOverlays"
import { type IntraopVitalKey } from "@lospor/core/intraop-vitals"
import { evaluateVitalInput } from "@/lib/intraop-vital-entry"
import {
  groupClinicalEvents,
  optionStyleMap,
} from "@lospor/core/option-library"
import {
  isClinicalRuleHidden,
  visibleClinicalOptions,
  type AdultDoseProfileRule,
  type PediatricDrugProfileRule,
  type PediatricFluidProfileRule,
  type PediatricInfusionProfileRule,
} from "@lospor/core/clinical-rules"
import type { PediatricAgeUnit } from "@lospor/core/pediatric"
import { drugAdministrationAudit } from "@/lib/drug-administration-audit"
import { COL_W, INTERVAL, LABEL_W, ROW_COLS, rectAnchor } from "@/components/intraop/timetable-layout"
import { useFollowNow } from "@/components/intraop/use-follow-now"

// The selectable libraries (agents, drugs, fluids, clinical events, infusion
// configs/weight-basis, LA concentrations, bolus dose hints) used to be
// hardcoded module-level literals. They're now derived via useMemo from the
// OptionLibrary API inside the IntraopTimetable component itself — plain
// local consts, not mutated module state, so two instances of this component
// can never stomp on each other's data. calcSuggestedDose/bolusRange/
// fluidColor/fluidCategory/computeFluidRows live inside the component for
// the same reason (they read this derived data via closure). calcInfusionTotal
// and WeightBasisMap live in src/lib/infusion-calc.ts since IntraopForm.tsx
// and EndCaseModal.tsx (a separate component file) both need them too, and
// a cross-file caller can't reach this component's closures.

// ── Types ─────────────────────────────────────────────────────────────────────
// Canonical definitions live in src/types/timetable.ts (shared with the
// server-side projection in src/lib/case-events.ts) — re-exported here so
// every existing "@/components/IntraopTimetable" import site keeps working.
export type {
  VitalsEntry, TimetableDrug, TimetableFluid, AgentSegment,
  TimetableInfusion, ClinicalEvent, GasSettingsSegment, TimetableData,
} from "@/types/timetable"
export type { LogEvent as IntraopLogEvent } from "@/types/timetable"

// One declaration, not two. These were separate interfaces of the same name —
// legal, since TypeScript merges them, but the split was organic growth rather
// than meaning, and it read as an accidental duplicate.
interface Props {
  startTime: string
  startedAt?: string
  endTime?: string
  caseStarted?: boolean
  monitoring?: Record<string, boolean>
  ibw?: number | null
  tbw?: number | null
  showAgentRow?: boolean
  /** Jet among the ventilation modes (10.2.0): the jet lane shows. */
  showJetRow?: boolean
  data: TimetableData
  onChange: (d: TimetableData) => void
  onEndCase?: (endedAt?: string) => void; endCaseRequest?: EndCaseRequest | null; onEndCaseRequestDone?: () => void // see use-end-case-window
  /** A death charted in theatre (10.2.0): the postop destination becomes Deceased. */
  onDeath?: () => void
  endCaseMissing?: EndCaseMissing // what the record lacks, asked in the End case window (10.18.0)
  onResumeCase?: () => void
  /** The saved end instant: a reopened ended case can still be resumed (9.12.1). */
  endedAt?: string | null
  attention?: import("@/lib/use-intraop-attention").WebIntraopAttention // Core intraop-attention (9.13.0)
  /** What the suggestions need from the form beyond the chart: the lines and the airway (10.2.0). */
  suggestionForm?: Pick<SuggestionSheets, "linesOf" | "markLineFailed" | "openAirway">
  /** Ended automatically after 48 hours: Resume is offered with no time limit. */
  autoEnded?: boolean
  onPostopContinued?: (items: string[]) => void
  onInfusionTotals?: (totals: { name: string; total: number; unit: string }[]) => void

  /**
   * Laboratory draws taken during the case.
   *
   * A prop rather than part of TimetableData, because TimetableData is a
   * projection of the event stream and these are a field on the record. The
   * lane renders them; it does not own them.
   */
  labResults?: LabResult[]
  /** Scroll to this vitals row in the current column and focus it (the Monitoring tab's reading chip). */
  focusVitalRequest?: { key: VitalKey; nonce: number } | null
  /** The case techniques (a unilateral spinal pre-sets the intrathecal dose to hyperbaric). */
  techniques?: readonly string[]
  /** Open the draw at this instant -- an existing one, or a new one. */
  onOpenLabDraw?: (takenAt: string) => void
  /** Open the full list of everything recorded. */
  onOpenAllLabs?: () => void

  clinicalMode?: "ADULT" | "PEDIATRIC"
  /** Warnings that need the patient and not only the drug. */
  contextWarnings?: (drug: { name: string; route?: string }) => ContextWarning[]
  prospectiveGuidanceEnabled: boolean
  pediatricAgeValue?: number | null
  pediatricAgeUnit?: PediatricAgeUnit | null
  patientHeightCm?: number | null
  patientSex?: string | null
  pediatricDrugProfiles?: readonly PediatricDrugProfileRule[]
  pediatricFluidProfiles?: readonly PediatricFluidProfileRule[]
  pediatricAgentProfiles?: readonly PediatricAgentProfileRule[]
  pediatricInfusionProfiles?: readonly PediatricInfusionProfileRule[]
  adultDoseProfiles?: readonly AdultDoseProfileRule[]
  pediatricRulesSource?: "server" | "cache" | null
  pediatricRulesCachedAt?: string | null
  pediatricRulesLoading?: boolean
  pediatricRulesError?: string | null
  clinicalPresetId?: string | null
  clinicalPresetVersion?: number | null
  clinicalPresetScope?: "PLATFORM" | "INSTITUTION" | "USER" | null
}

// ── Component ─────────────────────────────────────────────────────────────────

export function IntraopTimetable({
  clinicalMode = "ADULT",
  contextWarnings,
  prospectiveGuidanceEnabled,
  pediatricAgeValue = null,
  pediatricAgeUnit = null,
  patientHeightCm = null,
  patientSex = null,
  pediatricDrugProfiles = [],
  pediatricFluidProfiles = [],
  pediatricAgentProfiles = [],
  pediatricInfusionProfiles = [],
  adultDoseProfiles = [],
  pediatricRulesSource = null,
  pediatricRulesCachedAt = null,
  pediatricRulesLoading = false,
  pediatricRulesError = null,
  clinicalPresetId = null,
  clinicalPresetVersion = null,
  clinicalPresetScope = null,
  startTime,
  startedAt,
  endTime,
  caseStarted = false,
  monitoring,
  ibw,
  tbw,
  showAgentRow = false,
  data,
  onChange,
  onEndCase, endCaseMissing, onDeath, endCaseRequest = null, onEndCaseRequestDone,
  onResumeCase,
  endedAt, attention, suggestionForm, showJetRow = false,
  autoEnded = false,
  onPostopContinued,
  onInfusionTotals,
  labResults = [],
  focusVitalRequest,
  techniques,
  onOpenLabDraw,
  onOpenAllLabs,
}: Props) {
  const t = useTranslations()
  const locale = useLocale()
  const uiCopy = useIntraopUiCopy()
  const isBg = locale.startsWith("bg")
  const isPediatric = clinicalMode === "PEDIATRIC"
  const tciPatient = useMemo(() => tciPatientFrom({ ageValue: pediatricAgeValue, ageUnit: pediatricAgeUnit, weightKg: tbw, heightCm: patientHeightCm, sex: patientSex }), [pediatricAgeValue, pediatricAgeUnit, tbw, patientHeightCm, patientSex])
  const pediatricAge = useMemo(
    () => isPediatric && pediatricAgeValue != null && pediatricAgeUnit
      ? { value: pediatricAgeValue, unit: pediatricAgeUnit }
      : null,
    [isPediatric, pediatricAgeUnit, pediatricAgeValue],
  )
  const trustedStartMs = useMemo(() => {
    if (!startedAt) return null
    const ms = Date.parse(startedAt)
    return Number.isFinite(ms) ? ms : null
  }, [startedAt])
  /** Column 0's own start — see gridOriginMs for why this is not the raw start. */
  const gridStartMs = useMemo(() => gridOriginMs(trustedStartMs), [trustedStartMs])

  // Laboratory draws, placed on the grid by when the specimen was taken.
  // Collapsed by default: most cases have none, and a lane that is always open
  // costs every case the vertical space the vitals and drugs need.
  const [labsExpanded, setLabsExpanded] = useState(false)
  const labDraws = useMemo(() => {
    if (gridStartMs == null) return []
    return groupLabsByDraw(labResults)
      .filter((draw): draw is { takenAt: string; results: LabResult[] } => draw.takenAt !== null)
      .map(draw => ({
        // Floored to the column the draw falls in. An undated draw is dropped
        // rather than parked at column zero, where it would read as having been
        // taken at induction.
        colIdx: Math.floor((Date.parse(draw.takenAt) - gridStartMs) / (INTERVAL * 60_000)),
        takenAt: draw.takenAt,
        results: draw.results,
      }))
      .filter(draw => draw.colIdx >= 0)
  }, [gridStartMs, labResults])
  const tsForCol = useCallback((col: number): string | null => {
    if (trustedStartMs === null) return null
    return new Date(trustedStartMs + col * INTERVAL * 60_000).toISOString()
  }, [trustedStartMs])
  // Derived (not mutated) from the shared library — see the comment above
  // this component for why these are plain local consts instead of the
  // module-level mutated containers this used to be.
  const { eventLibOpts, agentLibOpts, drugLibOpts, infusionLibOpts, fluidLibOpts, agentRuleOf } = useIntraopDoseOptions({
    isPediatric, adultDoseProfiles, pediatricDrugProfiles, pediatricInfusionProfiles, pediatricAgentProfiles, pediatricAge, tbw,
  })

  // Naming lives in useIntraopDisplay so anything split out of this component
  // can be handed the same words rather than rebuilding them.
  const {
    displayDrugName,
    displayFluidName,
    displayInfusionName,
    displayAgentName,
    displayEventName,
    displayGroupName,
    displayFluidLaneLabel,
    displayScenarioName,
  } = useIntraopDisplay({
    locale,
    drugOptions: drugLibOpts,
    fluidOptions: fluidLibOpts,
    infusionOptions: infusionLibOpts,
    agentOptions: agentLibOpts,
  })

  // INFUSION_CONFIGS must keep every infusion so recorded ones still resolve;
  // this set is what the picker offers.
  const visibleInfusionNames = useMemo(
    () => new Set(visibleClinicalOptions(infusionLibOpts).map(option => option.label)),
    [infusionLibOpts],
  )
  const hiddenInfusionNames = useMemo(
    () => new Set(infusionLibOpts.filter(isClinicalRuleHidden).map(option => option.label)),
    [infusionLibOpts],
  )

  // Options in, configuration out — see @/lib/use-intraop-library-config.
  const {
    QUICK_DRUGS, HIDDEN_DRUGS, BOLUS_DOSES, BOLUS_CONFIGS,
    LA_CONCENTRATIONS, DRUG_ROUTES, QUICK_DOSES, BOLUS_ROUTE_PROFILES,
    QUICK_FLUIDS, FLUID_QUICK_VOLUMES, FLUID_ROUTES, FLUID_CONCENTRATIONS,
    FLUID_DEFAULT_CONCENTRATIONS, FLUID_CONFIGS,
    INFUSION_CONFIGS, INFUSION_WEIGHT_BASIS, INFUSION_ROUTES, QUICK_RATES,
    INFUSION_ROUTE_PROFILES,
  } = useIntraopLibraryConfig({ drugLibOpts, fluidLibOpts, infusionLibOpts, techniques, dark: useDarkTheme() })
  // Each drug's chip on the chart, in the colour its menu shows (10.0.0): the
  // hospital's own, else its group's. Drawn in the colours in use, so an
  // earlier case follows a change too.
  const drugChipFor = useMemo(() => createDrugChipResolver([...QUICK_DRUGS, ...HIDDEN_DRUGS]), [QUICK_DRUGS, HIDDEN_DRUGS])

  const getFluidColor = useCallback((name: string) => fluidColor(name, QUICK_FLUIDS), [QUICK_FLUIDS])
  const getFluidCategory = useCallback((name: string) => fluidCategory(name, QUICK_FLUIDS), [QUICK_FLUIDS])
  const fluidRows = useMemo(() => computeFluidRows(data.fluids ?? [], QUICK_FLUIDS), [data.fluids, QUICK_FLUIDS])

  const CLINICAL_EVENT_CATS = useMemo(() => {
    return groupClinicalEvents(eventLibOpts)
  }, [eventLibOpts])


  const { INH_AGENTS, AGENT_STYLE } = useMemo(() => {
    return {
      INH_AGENTS: agentLibOpts.map(option => option.label),
      AGENT_STYLE: optionStyleMap(agentLibOpts),

    }
  }, [agentLibOpts])

  // Every dose the chart suggests is resolved here — paediatric profile, then
  // adult profile, then the option library, then nothing. See dose-surfaces.
  const doseSurfaces = createDoseSurfaces({
    guidanceEnabled: prospectiveGuidanceEnabled,
    isPediatric,
    pediatricAge,
    ibw,
    tbw,
    patientHeightCm,
    patientSex,
    pediatricDrugProfiles,
    pediatricFluidProfiles,
    pediatricInfusionProfiles,
    adultDoseProfiles,
    drugOptions: drugLibOpts,
    bolusDoses: BOLUS_DOSES,
    bolusConfigs: BOLUS_CONFIGS,
    bolusRouteProfiles: BOLUS_ROUTE_PROFILES,
    infusionRouteProfiles: INFUSION_ROUTE_PROFILES,
    fluidConfigs: FLUID_CONFIGS,
    fluidQuickVolumes: FLUID_QUICK_VOLUMES,
    fluidRoutes: FLUID_ROUTES,
    fluidConcentrations: FLUID_CONCENTRATIONS,
    fluidDefaultConcentrations: FLUID_DEFAULT_CONCENTRATIONS,
    manualDoseOnlyHint: t("pediatric.manualDoseOnly"),
    techniques,
  })

  const [colCount, setColCount]           = useState(ROW_COLS)  // start with 1 row
  const [chartOpen, setChartOpen]         = useState(() => typeof window !== "undefined" && localStorage.getItem("vitalsExpanded") !== "false")
  // Every in-progress drag lives in one reducer; see intraop/use-timetable-drag.
  // Bars dragged by a finger as by a mouse (10.0.0).
  const touchDragRoot = useRef<HTMLDivElement>(null)
  const touchDragReady = useTouchDrag(touchDragRoot)
  const [drag, dragActions] = useTimetableDrag()
  // Extending an infusion segment
  // Whole-bar drag
  // Rate-pill drag
  // Misc infusion UI state
  const [agentSwitch, setAgentSwitch] = useState<{ names: string; proceed: (stopOthers: boolean) => void } | null>(null)
  const [deleteInfPrompt, setDeleteInfPrompt] = useState<string | null>(null); const [tciStop, setTciStop] = useState<import("@/components/intraop/TimetableEndOverlays").TciStopRequest | null>(null)
  const [menuEndDrop, setMenuEndDrop] = useState<((target: import("@/components/intraop/TimetableMenuHost").ContinuousTarget, stopped: boolean) => void) | null>(null)
  const registerEndDrop = useCallback((fn: (target: import("@/components/intraop/TimetableMenuHost").ContinuousTarget, stopped: boolean) => void) => setMenuEndDrop(() => fn), [])
  const [hoverDiscontinue, setHoverDiscontinue] = useState<string | null>(null)
  // Right-grip (extend endCol) and left-grip (extend startCol backward)
  // Item-level selection (pill or infusion bar)
  const [sel, setSel] = useState<TtSel | null>(null)
  // Floating prompt portal
  const [fp, setFp] = useState<TtFP | null>(null)
  // Quick-pick column (header click) + live "now" tracking
  const [selectedCol, setSelectedCol] = useState<number>(0)
  const [nowOffsetPx, setNowOffsetPx] = useState<number | null>(null)
  // Dynamic column width — fills available container width in stacked mode
  const [colW, setColW] = useState(COL_W)
  const rowsContainerRef = useRef<HTMLDivElement>(null)
  const prevColRef                    = useRef<number | null>(null)
  const { resumeSecsLeft, resumeUntilLabel, startWindow, clearWindow } = useIntraopResumeWindow(endedAt, attention?.timeZone)
  // In-cell drug picker
  const [drugPicker, setDrugPicker]   = useState<{ ci: number; rect: DOMRect } | null>(null)
  // Shortlist the clinician chose in settings — the same server-side list the
  // phone reads, so both devices open on the same favourites.
  const { favouriteDrugs, favouriteInfusions } = useIntraopFavourites()
  // In-cell fluid picker
  const [fluidPicker, setFluidPicker] = useState<{ ci: number; rect: DOMRect } | null>(null)
  const [fpSearch,    setFpSearch]    = useState("")
  // In-cell infusion picker — separate row/entry point from the drug picker,
  // so starting an infusion no longer requires picking a drug then choosing
  // "Infusion" (matches mobile's separate Drug/Infusion/Fluid/Agent rows).
  const [infPicker, setInfPicker]     = useState<{ ci: number; rect: DOMRect } | null>(null)
  // Infusion context menu + rate-change dialog
  const [infMenu, setInfMenu] = useState<{ segId: string; name: string; color: string; rect: DOMRect; stopped?: boolean; fromPillCol?: number } | null>(null)
  // baseDrugName: the drug name without the concentration suffix, for LA_CONCENTRATIONS lookup.
  const [rateDialog, setRateDialog] = useState<(RateChangeState & { segId: string; rect: DOMRect; baseDrugName?: string }) | null>(null)
  // Timetable layout mode
  const [layout, setLayout] = useState<"expand" | "scroll">(() =>
    typeof window !== "undefined"
      ? ((localStorage.getItem("timetableLayout") as "expand" | "scroll") ?? "expand")
      : "expand"
  )
  const endCase = useEndCaseWindow(endCaseRequest, onEndCaseRequestDone)
  const [showHotkeys, setShowHotkeys] = useState(false) // keyboard shortcuts popup
  // Inline discontinue: infusion/agent two-step confirm; fluid volume prompt
  const [discConfirmId, setDiscConfirmId] = useState<string | null>(null)
  const [discFluidState, setDiscFluidState] = useState<FluidStopState | null>(null)
  const [fluidRateDialog, setFluidRateDialog] = useState<{
    id: string
    rate: string
    rect: DOMRect; col?: number // col: the cell it was opened from (the menu)
  } | null>(null)
  // Dose / rate editor
  const [doseEditDrug, setDoseEditDrug] = useState<{ idx: number; dose: string; unit: string; rect: DOMRect } | null>(null)
  // Free-text drug entry was removed in 5.3.0: the option library is the
  // vocabulary, and an off-library name cannot be ATC-coded, dose-checked or
  // exported. Mobile never offered it.
  // Clinical events picker
  const [eventPicker, setEventPicker]         = useState<{ ci: number; rect: DOMRect } | null>(null)
  const [evSearch, setEvSearch]               = useState("")

  // Vitals input refs (keyed "${col}-${rowKey}") for Tab column navigation
  const vitalsInputRefs = useRef<Map<string, HTMLInputElement>>(new Map())
  // Vitals slider popup
  const [vitalsPopup, setVitalsPopup] = useState<{
    col: number; key: VitalKey
    min: number; max: number; step: number; defaultVal: number
    defaultIsPriorReading: boolean
    label: string; unit: string; color: string
    rect: DOMRect
  } | null>(null)

  // Stable refs
  const dataRef        = useRef(data)
  const rawOnChangeRef = useRef(onChange)   // raw parent callback — used only by clock auto-extend
  const layoutRef      = useRef(layout)
  const colCountRef    = useRef(colCount)
  useEffect(() => { dataRef.current = data },              [data])
  useEffect(() => { rawOnChangeRef.current = onChange },   [onChange])
  useEffect(() => { layoutRef.current = layout },          [layout])
  useEffect(() => { colCountRef.current = colCount },      [colCount])
  // Persist layout/vitals settings and listen for changes from the Settings panel
  useEffect(() => {
    localStorage.setItem("timetableLayout", layout)
    window.dispatchEvent(new StorageEvent("storage", { key: "timetableLayout", newValue: layout }))
  }, [layout])
  useEffect(() => {
    localStorage.setItem("vitalsExpanded", chartOpen ? "true" : "false")
  }, [chartOpen])
  useEffect(() => {
    const h = (e: StorageEvent) => {
      if (e.key === "timetableLayout" && (e.newValue === "expand" || e.newValue === "scroll"))
        setLayout(e.newValue)
      if (e.key === "vitalsExpanded")
        setChartOpen(e.newValue !== "false")
    }
    window.addEventListener("storage", h)
    return () => window.removeEventListener("storage", h)
  }, [])
  useEffect(() => {
    void syncWebClinicalPreferences().then(preferences => {
      setLayout(preferences.timetableLayout)
      setChartOpen(preferences.vitalsChartExpanded)
    }).catch(() => {})
  }, [])

  // Reset inline-discontinue state when selection changes
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { setDiscConfirmId(null); setDiscFluidState(null) }, [sel])

  // Resize-aware column width: fill available width in stacked mode
  useEffect(() => {
    const el = rowsContainerRef.current
    if (!el) return
    const update = () => {
      if (layoutRef.current !== "expand") { setColW(COL_W); return }
      const w = el.getBoundingClientRect().width
      if (w > LABEL_W) setColW(Math.max(COL_W, Math.floor((w - LABEL_W) / ROW_COLS)))
    }
    const ro = new ResizeObserver(update)
    ro.observe(el); update()
    return () => ro.disconnect()
  }, [])
  // Recompute width immediately on layout-mode toggle, not just on resize.
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect */
    if (layout !== "expand") setColW(COL_W)
    else { const el = rowsContainerRef.current; if (el) { const w = el.getBoundingClientRect().width; if (w > LABEL_W) setColW(Math.max(COL_W, Math.floor((w - LABEL_W) / ROW_COLS))) } }
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [layout])

  const { onChangeRef, undoRef, redoRef, depth: histDepth } = useTimetableHistory(dataRef, rawOnChangeRef)

  const uid = useCallback((): string => {
    return typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : Array.from(crypto.getRandomValues(new Uint8Array(16))).map(b => b.toString(16).padStart(2, "0")).join("")
  }, [])

  // A drug opened without its unit takes the library's (its route's); with none, the sheet asks.
  const libraryUnitOf = (name: string) => { const option = drugLibOpts.find(item => item.label === name); return option ? drugOptionUnit(option) : "" }
  const flyoutPreset = { id: clinicalPresetId, version: clinicalPresetVersion, scope: clinicalPresetScope }

  const routeContext = { surfaces: doseSurfaces, isPediatric, ibw, tbw }
  /** The dose panel for a medicine; null when a rule hides it for this patient. */
  const drugPanel = (col: number, name: string, unit: string, r: Pick<DOMRect, "top" | "bottom" | "left" | "right" | "width">, mode: "bolus" | "infusion", manualOnlyOverride = false) =>
    buildDrugFlyoutState({
      guidanceEnabled: prospectiveGuidanceEnabled, col, name, unit: unit || libraryUnitOf(name), mode,
      anchor: { top: r.top, bottom: r.bottom, left: r.left, right: r.right, width: r.width },
      surfaces: doseSurfaces, isPediatric, ibw, tbw, infusionConfigs: INFUSION_CONFIGS, infusionRoutes: INFUSION_ROUTES,
      drugRoutes: DRUG_ROUTES, quickDoses: QUICK_DOSES, quickRates: QUICK_RATES, preset: flyoutPreset, manualOnlyOverride,
    })
  function openFP(col: number, name: string, unit: string, anchorEl: Element, mode: "bolus" | "infusion", manualOnlyOverride = false, entry?: QuickMedicationEntry) {
    const next = drugPanel(col, name, unit, anchorEl.getBoundingClientRect(), mode, manualOnlyOverride)
    // Null means a rule hides this drug for this patient: the tap does nothing.
    if (next) setFp(entry ? withQuickEntry(next, entry, routeContext, locale) : next)
  }
  /** "propofol 160" in a menu's search: the units and routes are those the panel itself would open with. */
  const quickMedication = (mode: "bolus" | "infusion"): QuickMedication => ({
    kind: mode === "bolus" ? "drug" : "infusion", locale: locale === "bg" ? "bg" : "en",
    sourceOf: item => {
      const panel = drugPanel(0, item.name, item.unit ?? "", new DOMRect(), mode, item.manualEntryOnly)
      return panel && quickMedicationSource(panel, routeContext)
    },
  })

  function openFluidFP(col: number, name: string, category: string, rect: DOMRect) {
    setFp(buildFluidFlyoutState({
      guidanceEnabled: prospectiveGuidanceEnabled,
      col,
      name,
      category,
      anchor: { top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right, width: rect.width },
      surfaces: doseSurfaces,
      clinicalMode,
      ibw,
      tbw,
      fluidColor: getFluidColor,
      preset: flyoutPreset,
    }))
  }

  function fpCommitBolus() {
    if (!fp) return
    // Ruleset rounding is applied by the shared resolver to the autofill.
    // Preserve a clinician's subsequent manual entry exactly as entered.
    const dose = fp.dose
    // Coded identity (drugId/atcCode/inn) comes from the matching catalog
    // row when the library has it — currently empty, so these are
    // undefined today, but the field flows all the way through to the
    // chart/cache/export once the drug library is populated.
    const lib = drugLibOpts.find(o => o.label === fp.name)
    const administrationAudit = drugAdministrationAudit(fp)
    onChange({
      ...data,
      drugs: [...data.drugs, {
        colIdx: fp.col,
        name: fp.name,
        dose,
        unit: fp.unit,
        drugId: lib?.drugId ?? undefined,
        atcCode: lib?.atcCode ?? undefined,
        inn: lib?.inn ?? undefined,
        route: fp.route,
        ...administrationAudit,
        ...(fp.suggestion ? { suggestion: fp.suggestion } : {}),
      }],
    })
    setFp(null)
  }
  function fpCommitFluid() {
    if (!fp) return
    if (fp.fluidProfileConflict) return
    const fluidEntryMode = fp.fluidEntryMode ?? "VOLUME"
    const parsedRate = Number(fp.fluidRate)
    const bolusMl = Math.round(Number(fp.fluidBolus))
    if (fluidEntryMode === "BOLUS" && !(bolusMl > 0)) return
    if (fluidEntryMode === "RATE" && (!Number.isFinite(parsedRate) || parsedRate <= 0)) return
    const category = getFluidCategory(fp.name)
    const pending: PendingFluidEntry = {
      name: fp.name,
      category,
      color: FLUID_CAT_COLOR[category] ?? getFluidColor(fp.name),
      fluidEntryMode: fluidEntryMode === "RATE" ? "RATE" : "VOLUME",
      volume: fluidEntryMode === "BOLUS" ? String(bolusMl) : fluidEntryMode === "VOLUME" ? fp.dose : "0",
      ...(fluidEntryMode === "BOLUS" ? { bagVolumeMl: bolusMl } : fluidEntryMode === "VOLUME"
        ? { bagVolumeMl: Number(fp.dose) || 0 }
        : { rate: parsedRate, unit: "mL/h" as const }),
      ...(fp.concentration ? { concentration: fp.concentration } : {}),
      ...(fp.suggestion ? { suggestion: fp.suggestion } : {}),
      ...clinicalProvenance(fp),
    }
    const anchor = fp.anchor
    if (fluidEntryMode === "BOLUS") { setFp(null); addFluidBolus(pending, fp.col, anchor); return }
    const conflict = checkFluidConflict(pending, fp.col, anchor)
    setFp(null)
    if (!conflict) addFluidDirect(pending, fp.col)
  }
  function fpCommitInfusion(record?: InfusionRecord) {
    if (!fp) return
    const built = flyoutInfusion({ fp, record, id: `${fp.name}-${fp.col}-${uid()}`, configs: INFUSION_CONFIGS, libraryOptions: infusionLibOpts, weightBasis: INFUSION_WEIGHT_BASIS })
    const infusion = fp.suggestion ? { ...built, suggestion: fp.suggestion } : built
    onChange({ ...data, infusions: [...(data.infusions??[]), infusion] })
    setFp(null)
  }

  // ── Vitals ──────────────────────────────────────────────────────────────────
  // Display only, and only CVP uses it. Storage stays mmHg.
  const { cvpUnit } = useUnitPreferences()
  /** A stored vital as the clinician sees it. Only CVP is ever converted. */
  const vitalToDisplay = useCallback(
    (key: VitalKey, stored: number) =>
      key === "cvp" && cvpUnit === "cmH2O" ? cvpToDisplay(stored, "cmH2O") : stored,
    [cvpUnit],
  )
  const { setVital: setVitalCell, lastVitalBefore } = useVitalsHandlers(dataRef, rawOnChangeRef)

  // A vitals edit is a chart edit like any other: the form turns it into a
  // vital event (Core timetableEditToEventOps), so nothing is debounced here.
  const { vitalDrafts, activeVitalCell, setActiveVitalCell, setVital, typeVital, dropVital, commitVital, refusedVital } = useVitalDraftEntry({
    setVitalCell,
    cvpUnit,
  })

  // 10.8.0: the chart cursor is the keyboard (arrows, Enter, Del with Undo); Esc still lets go of a selection.
  useEffect(() => {
    if (!sel) return
    const handle = (e: KeyboardEvent) => { if (e.key === "Escape") setSel(null) }
    window.addEventListener("keydown", handle)
    return () => window.removeEventListener("keydown", handle)
  }, [sel])

  // Close vitals popup on Enter; arrow keys adjust slider value
  useEffect(() => {
    if (!vitalsPopup) return
    const popup = vitalsPopup
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Enter") {
        e.preventDefault(); e.stopPropagation()
        const draft = vitalDrafts[`${popup.col}-${popup.key}`]
        if (draft !== undefined && evaluateVitalInput(
          popup.key as IntraopVitalKey,
          draft,
          popup.key === "cvp" ? cvpUnit : "mmHg",
        ).error) return
        const cur = dataRef.current.vitals[popup.col]?.[popup.key]
        if (cur === undefined && mayCommitVitalDefault(popup.key, popup.defaultIsPriorReading)) {
          setVital(popup.col, popup.key, String(popup.defaultVal))
        }
        setVitalsPopup(null)
        return
      }
      if (e.key === "ArrowRight" || e.key === "ArrowUp" || e.key === "ArrowLeft" || e.key === "ArrowDown") {
        e.preventDefault(); e.stopPropagation()
        // Step in the unit on screen, not the unit stored. popup.min/max/step
        // and defaultVal all describe the displayed scale, so a stored mmHg CVP
        // has to be converted up before stepping and is converted back by
        // setVital -- mixing the two would move the value a little further
        // wrong on every keypress.
        const stored = dataRef.current.vitals[popup.col]?.[popup.key]
        const cur = stored == null ? popup.defaultVal : vitalToDisplay(popup.key, stored)
        const delta = (e.key === "ArrowRight" || e.key === "ArrowUp") ? popup.step : -popup.step
        const next  = Math.min(popup.max, Math.max(popup.min, cur + delta))
        setVital(popup.col, popup.key, String(next))
      }
    }
    window.addEventListener("keydown", handleKey, true) // capture phase — beats input handlers
    return () => window.removeEventListener("keydown", handleKey, true)
  }, [vitalsPopup, setVital, vitalToDisplay, vitalDrafts, cvpUnit])

  // Undo / redo
  useEffect(() => {
    function handleUndoRedo(e: KeyboardEvent) {
      if (!e.ctrlKey) return
      if (e.key === "z" && !e.shiftKey) {
        e.preventDefault()
        undoRef.current()
      }
      if (e.key === "y" || (e.key === "z" && e.shiftKey)) {
        e.preventDefault()
        redoRef.current()
      }
    }
    window.addEventListener("keydown", handleUndoRedo)
    return () => window.removeEventListener("keydown", handleUndoRedo)
  }, [redoRef, undoRef])

  // Freeze and clear the live clock as soon as case ends
  const endTimeRef = useRef(endTime)
  useEffect(() => { endTimeRef.current = endTime }, [endTime])
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { if (endTime) setNowOffsetPx(null) }, [endTime])

  // On mount: expand colCount to cover all loaded data + the end time so a
  // resumed/ended case shows the full timetable rather than just the first hour.
  // Skip this for brand-new cases with no data (caseStarted=false, no endTime,
  // no bars) — let the live clock grow the table naturally instead.
  useEffect(() => {
    if (!caseStarted && !endTime) return
    const startMins = timeToMins(floorTo5(startTime || "08:00"))

    const dataMax = Math.max(
      0,
      ...(data.agents         ?? []).map(a => a.endCol),
      ...(data.infusions      ?? []).map(i => i.endCol),
      ...(data.fluids         ?? []).map(f => f.endCol),
      ...(data.drugs          ?? []).map(d => d.colIdx),
      ...(data.clinicalEvents ?? []).map(e => e.colIdx),
      data.vitals && data.vitals.length > 0 ? data.vitals.length - 1 : 0,
    )

    const endMax = endTime ? (() => {
      const endMins  = timeToMins(endTime)
      const diffMins = endMins >= startMins ? endMins - startMins : (1440 - startMins) + endMins
      return Math.max(0, Math.floor(diffMins / INTERVAL))
    })() : 0

    const needed = Math.max(dataMax, endMax) + 1
    if (needed > ROW_COLS) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setColCount(Math.ceil(needed / ROW_COLS) * ROW_COLS)
    }
  }, [caseStarted, data, endTime, startTime])

  // ── Live clock: advance selectedCol + pixel offset every 10 s ──────────────
  useEffect(() => {
    if (!caseStarted) return          // case not started — don't run clock
    function tick() {
      if (endTimeRef.current) return  // case ended — stop the clock
      const now = serverNow()
      // Measured from the grid origin (column 0's own start), so the marker lands
      // on the wall clock instead of sitting up to 4:59 to the left of it.
      // Where the marker goes and how wide the table needs to be is arithmetic,
      // and lives in @/lib/timetable-clock where it has a test. Everything that
      // follows — the setters, the auto-extend, the back-fill — stays here.
      const geometry = nowMarkerGeometry({
        gridStartMs,
        now,
        intervalMinutes: INTERVAL,
        columnWidthPx: COL_W,
        colCount: colCountRef.current,
        layout: layoutRef.current,
        rowCols: ROW_COLS,
        growUntilMs: trustedStartMs == null ? undefined : intraopClockSpanEnd(trustedStartMs, now),
      })
      if (geometry.offsetPx === null) { setNowOffsetPx(null); prevColRef.current = null; return }
      {
        const { trueCol, col } = geometry
        if (geometry.requiredColCount !== null) setColCount(geometry.requiredColCount)
        setNowOffsetPx(geometry.offsetPx)
        setSelectedCol(col)

        // Running bars need no extending and vitals autofill is not done here:
        // the chart is the projection of the event log, read at now, and
        // autofill writes vital events (useIntraopEventAutofill).
        prevColRef.current = trueCol
      }
    }
    tick()
    const id = setInterval(tick, 10_000)
    return () => clearInterval(id)
  }, [gridStartMs, caseStarted, trustedStartMs])

  const nowCol    = nowOffsetPx !== null ? Math.min(Math.floor(nowOffsetPx / COL_W), colCount - 1) : null
  // The Monitoring tab's reading chip: the current column of that monitor's row, scrolled to and ready to type in.
  const focusNonce = focusVitalRequest?.nonce
  useEffect(() => {
    if (!focusVitalRequest) return
    const input = vitalsInputRefs.current.get(`${nowCol ?? 0}-${focusVitalRequest.key}`)
    if (!input) return
    input.scrollIntoView({ block: "center", inline: "center", behavior: "smooth" })
    input.focus({ preventScroll: true })
  // Only a new request moves the focus; the clock ticking must not.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusNonce])

  // Column index of the case end time (handles midnight crossing)
  const endCol = endTime ? (() => {
    const startMins = timeToMins(floorTo5(startTime || "08:00"))
    const endMins   = timeToMins(endTime)
    const diffMins  = endMins >= startMins ? endMins - startMins : (1440 - startMins) + endMins
    return Math.max(0, Math.floor(diffMins / INTERVAL))
  })() : null

  const { activeRowRef, hourStripRef } = useFollowNow({ nowCol, caseStarted, colW, rowsContainerRef })
  // Drag-to-extend state: startCol of segment being extended

  const roundedStart = floorTo5(startTime || "08:00")
  const times  = Array.from({ length: colCount }, (_, i) => addMinutes(roundedStart, i * INTERVAL))

  // Show only rows whose monitor is active; fall back to all rows if no monitoring passed
  //
  // CVP is the one row whose scale follows a preference. It is stored in mmHg
  // and may be entered in cmH2O, so the row's unit, bounds and step are
  // restated here rather than in the shared table -- the table is a module
  // constant and cannot see a per-user setting. The step tightens below the
  // equivalent of 10 mmHg, so the granularity is the same clinical range in
  // either unit.
  const activeRows = (monitoring
    ? VITAL_ROW_DEFS.filter(row => row.monitors.some(m => monitoring[m]))
    : VITAL_ROW_DEFS
  ).map(row => {
    if (row.key !== "cvp" || cvpUnit !== "cmH2O") return row
    const range = cvpDisplayRange("cmH2O")
    return { ...row, unit: "cmH₂O", min: range.min, max: range.max, step: 0.1,
             defaultVal: cvpToDisplay(8, "cmH2O") }
  })

  const gasSegmentAt = (ci: number): GasSettingsSegment | null => (data.gasSettings ?? []).find(g => ci >= g.startCol && ci <= g.endCol) ?? null
  const plannedGasChangeAt = (ci: number) => (data.gasSettings ?? []).flatMap(g => g.settingsChanges ?? []).find(c => c.planned && c.col === ci) ?? null

  // ── Clinical Events ───────────────────────────────────────────────────────────
  const { addClinicalEvent, removeClinicalEvent, addDefibrillation } = useClinicalEventHandlers(dataRef, onChangeRef)
  const [defibCol, setDefibCol] = useState<number | null>(null) // a shock at this column (10.1.0)
  // The card the shock was opened from (10.2.0): the saved shock carries its tag.
  const [defibSuggestion, setDefibSuggestion] = useState<string | null>(null)

  // ── Drugs ───────────────────────────────────────────────────────────────────
  const { removeDrug } = useDrugHandlers(data, onChange)

  // ── Infusions ────────────────────────────────────────────────────────────────
  const { removeInfusion, extendInfusion, setInfusionPumpTotal, extendInfusionLeft, restoreInfusion, applyInfRateChange } =
    useInfusionHandlers(data, onChange, dataRef, onChangeRef, nowCol)


  // ── Fluids ──────────────────────────────────────────────────────────────────
  const { removeFluid, resumeFluid, continueFluid } =
    useFluidHandlers(data, onChange, dataRef, onChangeRef, nowCol)

  const {
    fluidConflict, setFluidConflict, addFluidDirect, checkFluidConflict, applyFluidRateChange, finalizedFluid, addFluidBolus, fluidConflictSameBag, setFluidBolusVolume,
    fluidConflictRunInParallel, fluidConflictStopExisting, fluidConflictFinishedAnswer, fluidConflictConfirmVolume, stopFluid,
  } = useFluidChartActions({ dataRef, onChangeRef, nowCol, tsForCol, uid, getFluidCategory, displayFluidName })

  // ── Agents ──────────────────────────────────────────────────────────────────
  const {
    agents, agentPicker, agentPickerRect, pickerAtCol, pickerN2o, setPickerN2o, pickerPercent, setPickerPercent,
    pendingAgentName, setPendingAgentName,
    startAgent, updateAgentExtras, openPickerForSeg, openPickerEmpty, closeAgentPicker,
    removeSegment, extendSegment, resumeSegment, continueAgent,
  } = useAgentHandlers(data, onChange, dataRef, onChangeRef, nowCol, (running, proceed) => setAgentSwitch({ names: running.map(agent => agent.name).join(", "), proceed }))


  // One lane per volatile agent: several may run at once (1.4.9). The empty lane to start one is there only while there is none
  // (10.9.1); a second agent is started from the first one's menu.
  const agentTracks = useMemo(() => agentLanes(agents, displayAgentName, t("intraop.timetable.inhAgent")), [agents, displayAgentName, t])

  // ── Gas settings (FGF / carrier gas / FiO2) ──────────────────────────────────
  const {
    gasSettings, gasPicker, gasPickerRect, pickerFgf, setPickerFgf, pickerCarrierGas, setPickerCarrierGas, pickerFio2, setPickerFio2,
    openPickerForSeg: openGasPickerForSeg, openPickerEmpty: openGasPickerEmpty, closeGasPicker,
    startGas, applyGasChange, stopGas,
  } = useGasSettingsHandlers(data, onChange, dataRef, onChangeRef)

  const { handleEndDrop } = createEndDropHandlers({ agents, infusions: data.infusions ?? [], fluids: data.fluids ?? [], endDrop: (target, stopped) => menuEndDrop?.(target, stopped) })

  function handleEndCaseConfirm(result: EndCaseResult) {
    onChangeRef.current(chartAfterEndCase(dataRef.current, result, endCaseColumn(endCase.at, gridStartMs, INTERVAL, colCount, nowCol), finalizedFluid))
    startWindow(serverNow())
    onEndCase?.(endCase.at ?? undefined)
    if (result.continuedItems.length > 0) onPostopContinued?.(result.continuedItems)
    if (result.infusionTotals.length > 0) onInfusionTotals?.(result.infusionTotals)
    endCase.close()
  }

  // ── Extend drag-and-drop ─────────────────────────────────────────────────────
  const { onGripDragStart, onAgentCellDragOver, onAgentCellDrop, onAgentDragEnd } = agentExtendDragHandlers([drag, dragActions], handleEndDrop)

  // ── Drug/fluid drag ──────────────────────────────────────────────────────────
  function onDrugDragOver(e: React.DragEvent, col: number)  { if (e.dataTransfer.types.includes("ext-inf") || e.dataTransfer.types.includes("ext-fluid") || e.dataTransfer.types.includes("extend-agent")) return; e.preventDefault(); dragActions.dropTargetOver(col) }
  function onDrugDrop(e: React.DragEvent, col: number) {
    e.preventDefault(); dragActions.dropTargetOver(null)
    const type = e.dataTransfer.getData("item-type")
    if (type === "move-drug") {
      const idx = parseInt(e.dataTransfer.getData("item-idx"))
      if (!isNaN(idx)) onChange({ ...data, drugs: data.drugs.map((d, i) => i === idx ? { ...d, colIdx: col } : d) })
      return
    }
    if (type !== "drug") return
    openFP(col, e.dataTransfer.getData("item-name"), e.dataTransfer.getData("item-unit"), e.currentTarget, "bolus")
  }
  function onFluidDrop(e: React.DragEvent, col: number) {
    e.preventDefault(); dragActions.fluidDropTargetOver(null)
    const type = e.dataTransfer.getData("item-type")
    if (type === "move-fluid") {
      const id = e.dataTransfer.getData("item-id")
      if (id) {
        const fl = (data.fluids ?? []).find(f => f.id === id)
        if (fl) {
          const span = fl.endCol - fl.startCol
          onChange({ ...data, fluids: (data.fluids ?? []).map(f => f.id === id ? { ...f, startCol: col, endCol: col + span } : f) })
        }
      }
      return
    }
    if (type !== "fluid") return
    const name = e.dataTransfer.getData("item-name")
    const anchor = (e.currentTarget as HTMLElement).getBoundingClientRect()
    openFluidFP(col, name, getFluidCategory(name), anchor)
  }


  // ── Shared styles ─────────────────────────────────────────────────────────────
  const cellCls     = "w-full text-center text-sm font-mono bg-white/60 dark:bg-transparent outline-none focus:bg-blue-50 dark:focus:bg-blue-900/30 rounded transition-colors py-1 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none text-slate-700 dark:text-[#d0d0d0]"
  const rowLabelCls = "text-xs font-semibold text-slate-400 dark:text-[#888] uppercase tracking-wide text-right pr-2 leading-none select-none"

  // ── Per-row renderer ──────────────────────────────────────────────────────────
  function renderRow(rowIdx: number, overrideColStart?: number, overrideColEnd?: number) {
    // Geometry and bar-edge rules live in ./intraop/timetable-row-geometry, where
    // the now-marker and post-case boundary can be checked at their edges.
    const {
      colStart,
      colEnd,
      columns: rowCols,
      isActiveRow,
      width: rowW,
      nowPx: rowNowPx,
      endOverlayLeft: rowEndOverlayLeft,
    } = computeRowGeometry({
      rowIdx,
      rowCols: ROW_COLS,
      colCount,
      colW,
      labelW: LABEL_W,
      nowCol,
      nowOffsetPx,
      baseColW: COL_W,
      endCol,
      caseEnded: !!endTime,
      overrideColStart,
      overrideColEnd,
    })


    return (
      <div key={rowIdx} ref={isActiveRow ? activeRowRef : undefined}
        className="rounded-lg border border-slate-200 dark:border-[#2e2e2e] bg-white dark:bg-[#1c1c1c] overflow-hidden">
        {/* Row label bar */}
        <div className="flex items-center justify-between px-3 py-1 bg-slate-50 dark:bg-[#1a1a1a] border-b border-slate-100 dark:border-[#2a2a2a]">
          <span className="text-xs font-mono font-semibold text-slate-400 dark:text-[#666]">
            {times[colStart]}{" - "}{addMinutes(times[Math.min(colEnd - 1, times.length - 1)], INTERVAL)}
          </span>
          {isActiveRow && (endTime
            ? <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400"><span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-500" />{uiCopy.timetable.caseEndedBadge}</span>
            : <span className="inline-flex items-center gap-1 text-xs font-semibold text-orange-500 dark:text-orange-400"><span className="inline-block w-1.5 h-1.5 rounded-full bg-orange-500 animate-ping opacity-75" />{uiCopy.timetable.liveBadge}</span>
          )}
        </div>
        <div style={{ width: rowW, position: "relative" }}>

          {/* Now-line (only active row, hidden after case end) */}
          {rowNowPx !== null && (
            <div style={{ position:"absolute", left: LABEL_W + rowNowPx - 1, top:0, bottom:0, width:2, zIndex:6, pointerEvents:"none" }}
              className="bg-orange-400/50 dark:bg-orange-500/40" />
          )}

          {/* Emerald end-line — vertical marker at the case end boundary */}
          {rowEndOverlayLeft !== null && rowEndOverlayLeft > 0 && (
            <div style={{ position:"absolute", left: LABEL_W + rowEndOverlayLeft - 1, top:0, bottom:0, width:2, zIndex:7, pointerEvents:"none" }}
              className="bg-emerald-400/80 dark:bg-emerald-500/60" />
          )}

          {/* Post-case overlay — blocks interaction and shows "Case Finished" */}
          {rowEndOverlayLeft !== null && (
            <div
              style={{ position:"absolute", left: LABEL_W + rowEndOverlayLeft, top:0, right:0, bottom:0, zIndex:20 }}
              className="bg-slate-50/80 dark:bg-[#0d0d0d]/80 flex items-center justify-center"
              onClick={e => e.stopPropagation()}
              onMouseDown={e => e.stopPropagation()}
              onDoubleClick={e => e.stopPropagation()}>
              {/* Only show badge when there's enough horizontal space */}
              {(rowEndOverlayLeft === 0 || colEnd - Math.max(endCol ?? 0, colStart) > 2) && (
                <div className="flex flex-col items-center gap-1 select-none pointer-events-none">
                  <div className="w-8 h-8 rounded-full bg-emerald-100 dark:bg-emerald-900/50 border-2 border-emerald-300 dark:border-emerald-700 flex items-center justify-center shadow-sm">
                    <svg className="w-4 h-4 text-emerald-600 dark:text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                  </div>
                  <span className="px-2 text-center text-xs font-bold tracking-wide uppercase text-emerald-700 dark:text-emerald-300">{t("intraop.timetable.caseFinished")}</span>
                </div>
              )}
            </div>
          )}

          {/* Chart */}
          {chartOpen && (
            <DivChart vitals={data.vitals} colStart={colStart} rowColCount={rowCols.length} activeRows={activeRows} />
          )}

          <TimetableVitalsRows
            rows={activeRows}
            vitals={data.vitals}
            rowCols={rowCols}
            colCount={colCount}
            colW={colW}
            labelWidth={LABEL_W}
            rowLabelClass={rowLabelCls}
            cellClass={cellCls}
            emptyLabel={t("intraop.timetable.selectMonitoringToPopulate")}
            isFirstRow={rowIdx === 0}
            inputRefs={vitalsInputRefs}
            drafts={vitalDrafts}
            activeCell={activeVitalCell}
            onFocusCell={setActiveVitalCell}
            onBlurCell={cell => setActiveVitalCell(current => current === cell ? null : current)}
            typeVital={typeVital}
            dropVital={dropVital}
            commitVital={commitVital}
            refused={refusedVital}
            lastVitalBefore={lastVitalBefore}
            onOpenStepper={setVitalsPopup}
          />

          <TimetableTimeHeader
            label={t("intraop.timetable.time")}
            labelWidth={LABEL_W}
            rowCols={rowCols}
            colW={colW}
            times={times}
            selectedCol={selectedCol}
            onSelectCol={setSelectedCol}
            endCol={endCol}
            nowCol={nowCol}
            isActiveRow={isActiveRow}
            caseEnded={!!endTime}
          />

          {showAgentRow && agentTracks.map(track => (
            <AgentLane
              key={track.key}
              label={track.label}
              labelWidth={LABEL_W}
              rowLabelClass={rowLabelCls}
              rowCols={rowCols}
              colStart={colStart}
              colEnd={colEnd}
              colW={colW}
              nowCol={nowCol}
              sel={sel}
              setSel={setSel}
              discConfirmId={discConfirmId}
              setDiscConfirmId={setDiscConfirmId}
              agents={track.agents}
              segmentAt={ci => track.agents.find(a => ci >= a.startCol && ci <= a.endCol) ?? null}
              agentStyle={AGENT_STYLE}
              displayAgentName={displayAgentName}
              drag={drag}
              onCellDragOver={onAgentCellDragOver}
              onCellDrop={onAgentCellDrop}
              onGripDragStart={onGripDragStart}
              onDragEnd={onAgentDragEnd}
              openPickerForSeg={openPickerForSeg}
              openPickerEmpty={openPickerEmpty}
              resumeSegment={resumeSegment}
              extendSegment={extendSegment}
              removeSegment={removeSegment}
              continueAgent={continueAgent}
            />
          ))}

          {/* Gas settings shares the agent row's gating (GA technique selected)
              but starts empty until it is tapped. */}
          {showAgentRow && (
            <GasSettingsLane
              labelWidth={LABEL_W}
              rowLabelClass={rowLabelCls}
              rowCols={rowCols}
              colStart={colStart}
              colEnd={colEnd}
              colW={colW}
              nowCol={nowCol}
              sel={sel}
              setSel={setSel}
              discConfirmId={discConfirmId}
              setDiscConfirmId={setDiscConfirmId}
              locale={locale}
              gasSegmentAt={gasSegmentAt}
              plannedGasChangeAt={plannedGasChangeAt}
              openPickerForSeg={openGasPickerForSeg}
              openPickerEmpty={openGasPickerEmpty}
              stopGas={stopGas}
            />
          )}
          {(showJetRow || (data.jetSettings?.length ?? 0) > 0) && (
            <TimetableJetLane
              labelWidth={LABEL_W}
              rowLabelClass={rowLabelCls}
              rowCols={rowCols}
              colStart={colStart}
              colEnd={colEnd}
              colW={colW}
              segmentAt={col => jetSegmentAt(data, col)}
              onOpen={(col, seg, rect) => setJetPicker({ col, seg, rect })}
            />
          )}

          {/* 10.8.0: continuous items first, then bolus drugs, events and labs (rule 4). */}
          {/* One row per infusion (two syringes of propofol = two rows); Resume keeps its row: the runs share the infusion's id. */}
          {[...new Set((data.infusions ?? []).map(i => i.name))].flatMap(drugName => [...new Set((data.infusions ?? []).filter(i => i.name === drugName).map(i => i.id))].map(id => ({ drugName, segs: (data.infusions ?? []).filter(i => i.id === id) }))).map(({ drugName, segs }) => {
            return (
              <InfusionLane
                key={segs[0].id} projectRunning={!endedAt}
                drugName={drugName}
                color={infusionLaneColor(data.infusions ?? [], segs[0], INFUSION_CONFIGS)}
                segments={segs}
                labelWidth={LABEL_W}
                rowCols={rowCols}
                colStart={colStart}
                colEnd={colEnd}
                colW={colW}
                nowCol={nowCol}
                sel={sel}
                setSel={setSel}
                clearSel={() => setSel(null)}
                displayInfusionName={displayInfusionName}
                discConfirmId={discConfirmId}
                setDiscConfirmId={setDiscConfirmId}
                hoverDiscontinue={hoverDiscontinue}
                drag={drag}
                dragActions={dragActions}
                extendInfusion={extendInfusion}
                onEndDrop={(id, col) => handleEndDrop("infusion", id, col)}
                extendInfusionLeft={extendInfusionLeft}
                applyInfRateChange={applyInfRateChange}
                onOpenMenu={setInfMenu}
              />
            )
          })}

          {/* Infusion drop zone — always-visible entry point, separate from
              the Drug row, so starting an infusion never goes through a
              drug-then-bolus/infusion choice. */}
          <div className="flex min-h-[40px] border-t border-slate-200 dark:border-[#2e2e2e] bg-blue-50/20 dark:bg-blue-950/5">
            <div data-tt-label style={{ width: LABEL_W, minWidth: LABEL_W }} className={rowLabelCls + " py-1.5 flex items-center justify-end"}><span className="opacity-50">{t("intraop.timetable.infusions")}</span></div>
            {rowCols.map(ci => (
              <div key={ci} style={{ width: colW, minWidth: colW }}
                className="border-l border-slate-100 dark:border-[#2a2a2a] flex items-center justify-center">
                <button type="button" tabIndex={-1} data-testid="add-infusion" data-now={ci === nowCol ? "" : undefined}
                  onClick={e => { const rect = (e.currentTarget as HTMLElement).getBoundingClientRect(); setInfPicker({ ci, rect }) }}
                  className="tt-add flex items-center justify-center gap-0.5 text-xs font-semibold rounded border border-dashed border-blue-300 dark:border-blue-700 text-blue-400 dark:text-blue-500 hover:bg-blue-50 dark:hover:bg-blue-900/20 px-1 py-1 transition-colors w-[72px]">
                  <Plus className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>

          {/* One lane per fluid line: a case can run several bags of the same
              fluid at once, and stacking them would read as one line at twice
              the rate. */}
          {fluidRows.map(({ label, segs, color }) => (
            <FluidLane
              key={label}
              label={displayFluidLaneLabel(label)}
              color={color}
              segments={segs}
              labelWidth={LABEL_W}
              rowCols={rowCols}
              colStart={colStart}
              colEnd={colEnd}
              colW={colW}
              sel={sel}
              setSel={setSel}
              displayFluidName={displayFluidName}
              drag={drag}
              dragActions={dragActions}
              onEndDrop={(id, col) => handleEndDrop("fluid", id, col)}
              resumeFluid={resumeFluid}
              continueFluid={continueFluid}
              removeFluid={removeFluid}
              onChangeRate={setFluidRateDialog}
              onDiscontinue={setDiscFluidState}
            />
          ))}
          <FluidBolusLane boluses={(data.fluids ?? []).filter(fluid => fluid.bolus)} labelWidth={LABEL_W} rowLabelClass={rowLabelCls} rowCols={rowCols} colW={colW} displayFluidName={displayFluidName} />

          {/* Fluid drop zone */}
          <div className="flex min-h-[40px] border-t border-slate-200 dark:border-[#2e2e2e] bg-cyan-50/20 dark:bg-cyan-950/5">
            <div data-tt-label style={{ width: LABEL_W, minWidth: LABEL_W }} className={rowLabelCls + " py-1.5 flex items-center justify-end"}><span className="opacity-50">{t("intraop.timetable.fluids")}</span></div>
            {rowCols.map(ci => (
              <div key={ci} style={{ width: colW, minWidth: colW }}
                onDragOver={e => { if (e.dataTransfer.types.includes("ext-inf") || e.dataTransfer.types.includes("ext-fluid") || e.dataTransfer.types.includes("extend-agent")) return; e.preventDefault(); dragActions.fluidDropTargetOver(ci) }}
                onDragLeave={() => dragActions.fluidDropTargetOver(null)}
                onDrop={e => onFluidDrop(e, ci)}
                className={`border-l border-slate-100 dark:border-[#2a2a2a] flex items-center justify-center transition-colors ${drag.fluidDragOver===ci ? "bg-cyan-100 dark:bg-cyan-900/20" : ""}`}>
                <button type="button" tabIndex={-1} data-testid="add-fluid" data-now={ci === nowCol ? "" : undefined}
                  onClick={e => { const rect = (e.currentTarget as HTMLElement).getBoundingClientRect(); setFluidPicker({ ci, rect }); setFpSearch("") }}
                  className="tt-add flex items-center justify-center gap-0.5 text-xs font-semibold rounded border border-dashed border-cyan-300 dark:border-cyan-700 text-cyan-400 dark:text-cyan-500 hover:bg-cyan-50 dark:hover:bg-cyan-900/20 px-1 py-1 transition-colors w-[72px]">
                  <Plus className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>

          <DrugLane
            drugChip={drugChipFor}
            label={t("intraop.timetable.drugs")}
            labelWidth={LABEL_W}
            rowLabelClass={rowLabelCls}
            rowCols={rowCols}
            colW={colW}
            drugs={data.drugs}
            displayDrugName={displayDrugName}
            sel={sel}
            drag={drag}
            onDragOver={onDrugDragOver}
            onDragLeave={() => dragActions.dropTargetOver(null)}
            onDrop={onDrugDrop}
            onOpenPicker={(ci, rect) => setDrugPicker({ ci, rect })}
            onEditDose={(idx, dose, unit, rect) => setDoseEditDrug({ idx, dose, unit, rect })}
            onRemove={removeDrug}
          />

          <ClinicalEventsLane
            label={t("intraop.timetable.events")}
            labelWidth={LABEL_W}
            rowLabelClass={rowLabelCls}
            rowCols={rowCols}
            colW={colW}
            events={data.clinicalEvents ?? []}
            displayEventName={label => clinicalEventName(label, eventLibOpts, locale, { "Anaesthesia start": t("intraop.timetable.anaesthesiaStartEvent") })}
            onOpenPicker={(ci, rect) => { setEventPicker({ ci, rect }); setEvSearch("") }}
            onRemove={removeClinicalEvent}
          />

          {/* Under Events, because a draw is a thing that happened at a time
              like an event is -- and above Drugs, so the abnormal summary sits
              near the top of the lanes a clinician scans rather than buried
              under however many infusions this case has. */}
          <TimetableLabsLane
            label={t("intraop.timetable.labs")}
            labelWidth={LABEL_W}
            rowLabelClass={rowLabelCls}
            rowCols={rowCols}
            colW={colW}
            results={labResults}
            draws={labDraws}
            expanded={labsExpanded}
            onToggleExpanded={() => setLabsExpanded(open => !open)}
            onOpenDraw={col => {
              // No trusted start means no grid to place a draw on. The lane
              // still renders, so the arrow and any summary stay readable, but
              // there is no honest instant to stamp a new draw with.
              if (gridStartMs == null) return
              onOpenLabDraw?.(new Date(gridStartMs + col * INTERVAL * 60_000).toISOString())
            }}
            onOpenAll={() => onOpenAllLabs?.()}
            labels={{
              expand: t("intraop.timetable.labs"),
              more: t("intraop.timetable.labsMore"),
              viewAll: t("intraop.timetable.labsViewAll"),
            }}
          />

        </div>
      </div>
    )
  }


  // A death charted here (10.2.0) sets the postop destination to Deceased and
  // offers, as its own prompt, to end the case. One loaded with the case does not.
  // Where a card row's own dosing controls open, in place (10.2.0).
  const [suggestionHost, setSuggestionHost] = useState<{ tag: string; el: HTMLElement } | null>(null)
  const [tourniquetPicker, setTourniquetPicker] = useState<{ col: number; label: string; color: string } | null>(null)
  const [jetPicker, setJetPicker] = useState<{ col: number; seg: import("@lospor/core/intraop-types").JetSegment | null; rect: DOMRect } | null>(null)
  const [deathPrompt, setDeathPrompt] = useDeathPrompt(attention?.log, !!attention?.canAnswer, onDeath)

  // ── Suggestions (10.2.0) ────────────────────────────────────────────────────
  // A card's row opens this chart's own sheet, prefilled, at the now row; the
  // entry it saves carries the suggestion's tag. On an ended case the last row.
  const sheetCol = nowCol ?? Math.max(0, colCount - 1)
  /** A running item as its lane names it. */
  const runningName = (event: { type: string; name?: string }) => event.type === "infusion_start" ? displayInfusionName(event.name ?? "")
    : event.type === "fluid_start" ? displayFluidName(event.name ?? "") : event.type === "agent_start" ? displayAgentName(event.name ?? "") : event.name ?? ""
  const suggestionSheets: SuggestionSheets = {
    nowIso: () => serverNow().toISOString(),
    timeOf: iso => caseClockOf(iso, attention?.timeZone),
    instantOf: hhmm => {
      const clock = clockTimeFromHhmm(hhmm)
      // The case's zone, or the hospital's (or this device's) for an older case that has none (10.9.0).
      const zone = clinicalTimeZone(attention?.timeZone)
      if (!clock || !zone) return null
      return instantWithinCase(clock, { timeZone: zone, startedAt: startedAt ? new Date(startedAt) : null, endedAt: endedAt ? new Date(endedAt) : null, now: serverNow() })?.toISOString() ?? null
    },
    openDrug: ({ name, mode, rect, host, amount, unit, route, suggestion }) => {
      // The same row again folds its controls away; another row replaces them.
      if (host && fp?.suggestion === suggestion && suggestionHost?.el === host) { setFp(null); setSuggestionHost(null); return }
      setSuggestionHost(host ? { tag: suggestion, el: host } : null)
      const next = drugPanel(sheetCol, name, unit ?? "", rect, mode)
      if (!next) return
      setFp(suggestionPrefill(next, { amount, unit, route }, suggestion))
    },
    openFluid: ({ name, category, rect, host, amount, mode, concentration, suggestion }) => {
      const fluid = name ?? suggestionFluidFor(category, data.fluids ?? [], fluidLibOpts)
      if (!fluid) return
      if (host && fp?.suggestion === suggestion && suggestionHost?.el === host) { setFp(null); setSuggestionHost(null); return }
      setSuggestionHost(host ? { tag: suggestion, el: host } : null)
      const next = buildFluidFlyoutState({
        guidanceEnabled: prospectiveGuidanceEnabled, col: sheetCol, name: fluid, category: getFluidCategory(fluid),
        anchor: { top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right, width: rect.width },
        surfaces: doseSurfaces, clinicalMode, ibw, tbw, fluidColor: getFluidColor, preset: flyoutPreset,
      })
      setFp(suggestionFluidPrefill(next, { amount, mode, concentration }, suggestion))
    },
    openShock: suggestion => { setDefibSuggestion(suggestion); setDefibCol(sheetCol) },
    openLab: () => onOpenLabDraw?.(serverNow().toISOString()),
    openGas: (rect, fio2, fgf, air, suggestion) => {
      const running = gasSettings.find(seg => !seg.stopped && seg.startCol <= sheetCol && seg.endCol >= sheetCol)
      if (running) openGasPickerForSeg(sheetCol, running, rect, suggestion)
      else openGasPickerEmpty(sheetCol, rect, suggestion)
      setPickerFio2(fio2)
      setPickerFgf(fgf)
      if (air) setPickerCarrierGas("air")
    },
    deepenTargets: () => [
      ...agents.filter(seg => !seg.stopped && seg.startCol <= sheetCol).map(seg => ({
        key: `agent-${seg.startCol}`, label: displayAgentName(seg.name),
        open: (rect: DOMRect) => openPickerForSeg(seg.startCol, seg, rect, sheetCol),
      })),
      ...(data.infusions ?? []).filter(seg => !seg.stopped && seg.startCol <= sheetCol && DEEPEN_INFUSIONS.has(baseInfusionName(seg.name, seg.concentration))).map(seg => ({
        key: `inf-${seg.id}`, label: displayInfusionName(seg.name),
        open: (rect: DOMRect) => {
          const baseDrugName = baseInfusionName(seg.name, seg.concentration)
          const cfg = INFUSION_CONFIGS[baseDrugName] ?? DEFAULT_INF
          setRateDialog({
            segId: seg.id, name: baseDrugName, rate: Number(seg.rate) || 0, unit: seg.unit,
            route: seg.route, ...rateDialogSurface({ name: baseDrugName, route: seg.route, runningUnit: seg.unit, cfg, guidance: prospectiveGuidanceEnabled, isPediatric, doseSurfaces, weights: { tbw, ibw, basis: INFUSION_WEIGHT_BASIS }, tciModel: seg.tciModel }),
            color: seg.color, rect, step: "rate", timeH: "", timeM: "",
            editFromCol: undefined, concentration: seg.concentration, baseDrugName,
          })
        },
      })),
    ],
    stop: (event, suggestion) => {
      if (!attention) return
      const ts = serverNow().toISOString()
      const base = { id: uid(), ts, recordedAt: ts, suggestion }
      const stopEvent: import("@lospor/core/intraop-types").LogEvent | null = event.type === "infusion_start" && event.infId
        ? { ...base, type: "infusion_stop", infId: event.infId, name: event.name, color: event.color }
        : event.type === "fluid_start" && event.fluidId
          ? { ...base, type: "fluid_end", fluidId: event.fluidId, name: event.name, color: event.color, fluidEntryMode: event.fluidEntryMode }
          : event.type === "agent_start"
            ? { ...base, type: "agent_stop", name: event.name }
            : null
      if (stopEvent) attention.applyOps({ add: [stopEvent], update: [], remove: [] })
    },
    displayName: runningName,
    ...suggestionForm,
  }

  // 10.8.0: what the one menu hands back to a lane: the dialogs that lane already owns.
  const [fullscreen, toggleFullscreen] = useFullscreen(chartRootElement)
  const segAt = <S extends { startCol: number; endCol: number }>(list: S[], col: number) => list.filter(seg => seg.startCol <= col).sort((a, b) => b.startCol - a.startCol)[0]
  const menuDialogs: import("@/components/intraop/TimetableMenuHost").LaneDialogs = {
    changeDose: ({ kind, key, col, rect }) => {
      if (kind === "agent") { const seg = segAt(agents.filter(item => item.name === key), col); if (seg) openPickerForSeg(seg.startCol, seg, rect, col) }
      else if (kind === "gas") { const seg = segAt(gasSettings, col); if (seg) openGasPickerForSeg(col, seg, rect) }
      else if (kind === "jet") setJetPicker({ col, seg: jetSegmentAt(data, col), rect })
      else if (kind === "infusion") { const seg = (data.infusions ?? []).find(item => item.id === key); if (seg) setInfMenu({ segId: seg.id, name: seg.name, color: seg.color, rect, stopped: !!seg.stopped, fromPillCol: col }) }
      else { const seg = (data.fluids ?? []).find(item => item.id === key); if (seg) setFluidRateDialog({ id: seg.id, rate: String(seg.rate ?? ""), rect, col }) }
    },
    changeSyringe: ({ key, col, rect }) => { const seg = (data.infusions ?? []).find(item => item.id === key); if (seg) setInfMenu({ segId: seg.id, name: seg.name, color: seg.color, rect, stopped: !!seg.stopped, fromPillCol: col }) },
    secondAgent: ({ col, rect }) => openPickerEmpty(col, rect),
    switchAgent: ({ key, col, rect }) => { const seg = segAt(agents.filter(item => item.name === key), col); if (seg) openPickerForSeg(seg.startCol, seg, rect, col) },
    stopWithData: ({ kind, key, rect }, finish) => {
      if (kind === "infusion") { const seg = (data.infusions ?? []).find(item => item.id === key); const pump = tciPumpTotal(seg, () => {}); if (!seg || !pump) return false; setTciStop({ name: displayInfusionName(seg.name), amountUnit: pump.amountUnit, finish }); return true }
      if (kind !== "fluid") return false; const seg = (data.fluids ?? []).find(item => item.id === key); if (!seg || seg.fluidEntryMode === "RATE") return false; setDiscFluidState({ id: seg.id, volInput: "0", rect, fullBag: null, finish }); return true
    },
    editPoint: (event, rect) => { if (event.bolus && event.fluidId) { setFluidRateDialog({ id: event.fluidId, rate: String(event.bagVolumeMl ?? event.volume ?? ""), rect }); return true } const idx = data.drugs.findIndex(drug => drug.eventId === event.id); if (idx < 0) return false; setDoseEditDrug({ idx, dose: data.drugs[idx].dose ?? "", unit: data.drugs[idx].unit ?? "", rect }); return true },
    repeatDose: (event, rect) => { if (event.type !== "drug" || !event.name) return false; suggestionSheets.openDrug({ name: event.name, mode: "bolus", rect, amount: Number(event.dose) || null, unit: event.unit, suggestion: "" }); return true }, // 10.8.0: prefilled, at now, as on the PWA
  }
  return (
    <TciPatientContext.Provider value={tciPatient}>
    {/* 10.8.0: one menu for whatever is in a cell; the dialogs a lane owns stay with it. */}
    <TimetableMenuHost onEndDrop={registerEndDrop} displayName={runningName} log={attention?.log ?? []} applyOps={ops => attention?.applyOps(ops)} gridStartMs={gridStartMs} startedAt={startedAt ? new Date(startedAt) : null} endedAt={endedAt ? new Date(endedAt) : null}
      timeZone={clinicalTimeZone(attention?.timeZone) ?? "UTC"} locale={locale === "bg" ? "bg" : "en"} readOnly={!attention?.canAnswer} now={serverNow} dialogs={menuDialogs} facts={{ ibw: ibw ?? null, tbw: tbw ?? null, tciPatient, nowCol, chartChangedAt: histDepth.lastAt }}>
    <div ref={touchDragRoot} data-intraop-chart-root data-touch-drag-ready={touchDragReady ? "true" : "loading"} className="space-y-3 pointer-coarse:select-none pointer-coarse:[-webkit-touch-callout:none] [&:fullscreen]:overflow-auto [&:fullscreen]:p-4 [&:fullscreen]:bg-white dark:[&:fullscreen]:bg-[#111]">
      <TimetableToolbar chartOpen={chartOpen} onToggleChart={() => setChartOpen(o => { void patchWebClinicalPreferences({ vitalsChartExpanded: !o }); return !o })}
        legend={{ bp: t("intraop.timetable.vitalBp"), hr: t("intraop.timetable.vitalHr") }} histDepth={histDepth} onUndo={() => undoRef.current()} onRedo={() => redoRef.current()}
        onShortcuts={() => setShowHotkeys(true)} fullscreen={fullscreen} onToggleFullscreen={toggleFullscreen} labels={{ ...uiCopy.timetable, ...TIMETABLE_MENU_COPY[locale === "bg" ? "bg" : "en"].screen }} />

      <div className="flex gap-3 items-start">
        {/* ── Timetable rows */}
        <div ref={rowsContainerRef} className="flex-1 min-w-0 space-y-2" onClick={() => { setSel(null); setDiscConfirmId(null) }}>
          {layout === "expand"
            ? (
              <div ref={hourStripRef} className="overflow-x-auto" data-testid="timetable-hour-strip">
                <div className="space-y-2" style={{ minWidth: LABEL_W + ROW_COLS * colW }}>
                  {Array.from({ length: Math.ceil(colCount / ROW_COLS) }, (_, ri) => renderRow(ri))}
                </div>
              </div>
            )
            : (
              <div className="overflow-x-auto" onWheel={e => e.stopPropagation()}>
                <div style={{ minWidth: LABEL_W + colCount * colW }}>
                  {renderRow(0, 0, colCount)}
                </div>
              </div>
            )
          }

          {/* Controls */}
          <div className="flex items-center gap-2 flex-wrap">
            {/* 10.8.0: no +1 h / -1 h: the table is always an hour ahead of now. */}
            <span className="text-xs text-slate-400 dark:text-[#666]">
              {uiCopy.timetable.total} <span className={`font-semibold ${endTime ? "text-slate-600 dark:text-[#aaa]" : "text-amber-500 dark:text-amber-400"}`}>
                {/* From the real start, as the stored duration is: the grid's rounded origin overstated it (9.12.1). */}
                {endTime ? calcDuration(startTime || roundedStart, endTime, colCount) : uiCopy.timetable.ongoing}
              </span>
              {endTime && <span className="ml-1 text-xs text-slate-300 dark:text-[#555]">({startTime || roundedStart} {"->"} {toHHMM(endTime)})</span>}
            </span>
            <div className="ml-auto relative">
              {endTime ? (
                <div className="flex items-center gap-2">
                  {(resumeSecsLeft > 0 || autoEnded) && onResumeCase && (
                    <>
                      {!autoEnded && (
                        <span className="text-xs text-amber-600 dark:text-amber-400 whitespace-nowrap">
                          {uiCopy.timetable.resumableUntil} {resumeUntilLabel}
                        </span>
                      )}
                      <button type="button" onClick={() => { clearWindow(); onResumeCase(); offerRemoveEndCaseStops(dataRef, onChangeRef, t) }}
                        className="text-xs font-semibold px-3 py-1.5 rounded-full border-2 border-amber-500 text-amber-600 dark:text-amber-400 hover:bg-amber-500 hover:text-white dark:hover:bg-amber-600 transition-colors">
                        {uiCopy.timetable.resumeCase}
                      </button>
                    </>
                  )}
                  <span className="text-xs font-semibold px-3 py-1.5 rounded-full bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-700">
                    {uiCopy.timetable.caseEnded}
                  </span>
                </div>
              ) : (
                <button type="button" data-testid="chart-end-case" onClick={() => endCase.show()}
                  className="text-xs font-semibold px-4 py-1.5 rounded-full border-2 border-red-400 text-red-500 hover:bg-red-500 hover:text-white dark:border-red-500 dark:text-red-400 dark:hover:bg-red-600 dark:hover:text-white transition-colors">
                  {uiCopy.timetable.endCase}
                </button>
              )}
            </div>
          </div>
        </div>

      </div>
    </div>
    {fluidPicker && (
      <FluidPickerPopover
        anchor={fluidPicker.rect}
        search={fpSearch}
        searchPlaceholder={t("intraop.timetable.searchFluid")}
        categories={QUICK_FLUIDS.map(category => ({
          cat: category.cat,
          displayCat: displayGroupName(category.cat),
          color: category.color,
          fluids: category.fluids.map(fluid => ({
            name: fluid.name,
            displayName: displayFluidName(fluid.name),
          })),
        }))}
        onSearchChange={setFpSearch}
        onPick={(fluid, category) => {
          const { ci, rect } = fluidPicker
          setFluidPicker(null)
          openFluidFP(ci, fluid.name, category.cat, rect)
        }}
        onDismiss={() => setFluidPicker(null)}
      />
    )}
    {/* ── Event picker popover ───────────────────────────────────────────────── */}
    {eventPicker && (
      <EventPickerPopover
        anchor={eventPicker.rect}
        search={evSearch}
        categories={CLINICAL_EVENT_CATS.map(category => ({
          cat: category.cat,
          color: category.color,
          displayCat: displayGroupName(category.cat),
          isComplication: category.isComplication ?? false,
          events: category.events.map(event => category.isComplication ? quickComplicationOption(event, locale) : {
            label: event.label,
            color: event.color,
            displayLabel: displayEventName(event),
          }),
        })).flatMap(category => category.isComplication
          ? [category, ...moreComplicationCategories(category.events, locale)]
          : [category])}
        defibrillation={{ label: t("intraop.defibrillation.button"), onOpen: () => { setDefibSuggestion(null); setDefibCol(eventPicker.ci); setEventPicker(null) } }}
        recordedLabels={new Set((data.clinicalEvents ?? []).filter(e => e.colIdx === eventPicker.ci).map(e => e.label))}
        labels={{
          logClinicalEvent: t("intraop.timetable.logClinicalEvent"),
          searchEvents: t("intraop.timetable.searchEvents"),
        }}
        onSearchChange={setEvSearch}
        onToggleEvent={(event, category, recorded, suggestion) => {
          const ci = eventPicker.ci
          setEventPicker(null)
          if (recorded) removeClinicalEvent(ci, event.label)
          // 10.2.0: a tourniquet asks where on the body first.
          else if (event.label === "Tourniquet on" || event.label === "Tourniquet off") setTourniquetPicker({ col: ci, label: event.label, color: event.color })
          else addClinicalEvent(ci, event.label, event.color, category.isComplication, suggestion)
        }}
        onDismiss={() => setEventPicker(null)}
      />
    )}
    {tourniquetPicker && (() => {
      const ageDays = isPediatric && pediatricAgeValue != null && pediatricAgeUnit
        ? pediatricAgeUnit === "DAYS" ? pediatricAgeValue : pediatricAgeUnit === "MONTHS" ? pediatricAgeValue * 30.44 : pediatricAgeValue * 365.25
        : null
      const at = tsForCol(tourniquetPicker.col) ?? serverNow().toISOString()
      const child = isPediatric
      return (
        <TourniquetPicker
          band={isPediatric ? bodyBandFor({ ageDays: ageDays ?? 6 * 365 }) : bodyBandFor({ ageDays: null, sex: patientSex })}
          mode={tourniquetPicker.label === "Tourniquet on" ? "on" : "off"}
          statuses={tourniquetStatus(attention?.log ?? [], at)}
          warnAtMinutes={(child ? TOURNIQUET_MINUTES.child : TOURNIQUET_MINUTES.adult).warning}
          timeOf={suggestionSheets.timeOf}
          locale={locale}
          onSave={site => {
            const d = data
            onChange({ ...d, clinicalEvents: [...(d.clinicalEvents ?? []), { colIdx: tourniquetPicker.col, label: tourniquetPicker.label, color: tourniquetPicker.color, site }] })
            setTourniquetPicker(null)
          }}
          onCancel={() => setTourniquetPicker(null)}
        />
      )
    })()}
    {defibCol != null && (
      <DefibrillationDialog {...defibrillationDialogProps(data.clinicalEvents ?? [], defibCol, times[defibCol] ?? "", { ageValue: pediatricAgeValue, ageUnit: pediatricAgeUnit, weightKg: tbw })}
        onCancel={() => { setDefibCol(null); setDefibSuggestion(null) }} onSave={(energyJ, synchronized) => { addDefibrillation(defibCol, energyJ, synchronized, defibSuggestion ?? undefined); setDefibCol(null); setDefibSuggestion(null) }} />
    )}
    <MedicationPickerPortals
      drugPicker={drugPicker}
      infusionPicker={infPicker}
      closeDrug={() => setDrugPicker(null)}
      closeInfusion={() => setInfPicker(null)}
      drugBrowse={QUICK_DRUGS.map(c => ({ cat: c.cat, color: c.color, items: c.drugs }))}
      hiddenDrugBrowse={HIDDEN_DRUGS.map(c => ({ cat: c.cat, color: c.color, items: c.drugs }))}
      infusionConfigs={INFUSION_CONFIGS}
      visibleInfusionNames={visibleInfusionNames}
      hiddenInfusionNames={hiddenInfusionNames}
      favouriteDrugs={favouriteDrugs}
      favouriteInfusions={favouriteInfusions}
      displayDrugName={displayDrugName}
      displayInfusionName={displayInfusionName}
      displayScenarioName={displayScenarioName}
      displayGroupName={displayGroupName}
      quick={quickMedication}
      onOpen={(ci, name, unit, rect, mode, manual, entry) => openFP(ci, name, unit, rectAnchor(rect), mode, manual, entry)}
      drugLabels={scenarioPickerLabels(t, "drug")}
      infusionLabels={scenarioPickerLabels(t, "infusion")}
    />
    {/* ── Fluid conflict popover ─────────────────────────────────────────────── */}
    {fluidConflict && (
      <FluidConflictPopover
        conflict={fluidConflict}
        existingEntryMode={(data.fluids ?? []).find(fluid => fluid.id === fluidConflict.existingId)?.fluidEntryMode}
        labels={{
          wasItFinished: t("intraop.timetable.wasItFinished"),
          howMuchInfused: t("intraop.timetable.howMuchInfused"),
        }}
        onDismiss={() => setFluidConflict(null)}
        onRunInParallel={fluidConflictRunInParallel}
        onStopExisting={fluidConflictStopExisting}
        onFinishedAnswer={fluidConflictFinishedAnswer}
        onVolumeInput={value => setFluidConflict(fc => fc && fc.phase === "volume" ? { ...fc, volInput: value } : fc)}
        onConfirmVolume={fluidConflictConfirmVolume}
        onSameBag={fluidConflictSameBag}
      />
    )}
    {/* ── Agent popover ──────────────────────────────────────────────────────── */}
    {agentPicker !== null && agentPickerRect && (() => {
      const editing = agents.find(a => a.startCol === agentPicker) ?? null
      // Opened on a later column of the bar: a change from that time (10.0.0).
      const mode = editing ? agentEditMode(editing, pickerAtCol ?? editing.startCol) : "start"
      const atStamp = pickerAtCol != null ? tsForCol(pickerAtCol) : null
      const atTime = atStamp ? caseClockOf(atStamp, attention?.timeZone) : ""
      return (
        <AgentPopover
          editCaption={editing && mode !== "start"
            ? t(mode === "new" ? "intraop.timetable.agentChangeFrom" : "intraop.timetable.agentEditAt", { name: displayAgentName(editing.name), time: atTime })
            : undefined}
          applyLabel={mode === "new" ? t("intraop.timetable.agentChangeApply", { time: atTime }) : undefined}
          anchor={agentPickerRect}
          editingName={editing?.name ?? null}
          pendingName={pendingAgentName}
          percent={pickerPercent}
          nitrousPercent={pickerN2o}
          prospectiveGuidanceEnabled={prospectiveGuidanceEnabled}
          agentNames={INH_AGENTS}
          agentRule={agentRuleOf}

          textClassFor={agent => AGENT_STYLE[agent]?.text ?? ""}
          displayAgentName={displayAgentName}
          labels={{
            startAgentHere: t("intraop.timetable.startAgentHere"),
            optional: t("intraop.timetable.optional"),
            editLogged: t(mode === "new" ? "intraop.timetable.agentChangeNew" : mode === "change" ? "intraop.timetable.agentChangeEdit" : "intraop.timetable.agentEditLogged"),
          }}
          onSelectAgent={agent => {
            setPendingAgentName(agent)
            setPickerPercent(agentEntry(agent, agentRuleOf(agent)).prefill)
          }}
          onPercentChange={setPickerPercent}
          onNitrousChange={setPickerN2o}
          onStart={agent => startAgent(agentPicker, agent)}
          onApply={() => editing && updateAgentExtras(editing.startCol)}
          onResume={editing?.stopped ? () => { resumeSegment(editing.startCol); closeAgentPicker() } : undefined}
          onDismiss={closeAgentPicker}
        />
      )
    })()}
    {gasPicker !== null && gasPickerRect && (() => {
      const editing = gasSettings.find(g => gasPicker >= g.startCol && gasPicker <= g.endCol) ?? null
      return (
        <GasSettingsPopover
          anchor={gasPickerRect}
          isEditing={!!editing}
          fgf={pickerFgf}
          carrierGas={pickerCarrierGas}
          fio2={pickerFio2}
          carrierGasLabel={(value, fallback) => displayClinicalCode("carrierGas", value ?? "o2", locale, { label: fallback })}
          onFgfChange={setPickerFgf}
          onCarrierGasChange={setPickerCarrierGas}
          onFio2Change={setPickerFio2}
          prospectiveGuidanceEnabled={prospectiveGuidanceEnabled}
          paediatric={isPediatric}
          onDismiss={closeGasPicker}
          onApply={() => editing ? applyGasChange(editing.id) : startGas(gasPicker)}
        />
      )
    })()}
    {attention?.opened && <SuggestionHost attention={attention} sheets={suggestionSheets} />}
    {jetPicker && (() => {
      const running = jetPicker.seg && !jetPicker.seg.stopped ? jetPicker.seg : null
      const last = (data.jetSettings ?? []).at(-1)
      const initial = jetPicker.seg ? jetSettingsAtColumn(jetPicker.seg, jetPicker.col)
        : last ? jetSettingsAtColumn(last, last.endCol) : DEFAULT_JET_SETTINGS
      return (
        <JetPopover
          anchor={{ top: jetPicker.rect.top, bottom: jetPicker.rect.bottom, left: jetPicker.rect.left, right: jetPicker.rect.right, width: jetPicker.rect.width }}
          initial={{ pressureBar: initial.pressureBar, rate: initial.rate, fio2: initial.fio2 }}
          editing={!!running}
          onApply={settings => {
            onChange(running ? changeJet(data, running.id, jetPicker.col, settings) : startJet(data, jetPicker.col, settings, `jet-${jetPicker.col}-${uid()}`))
            setJetPicker(null)
          }}
          onStop={running ? () => { onChange(stopJet(data, running.id, jetPicker.col)); setJetPicker(null) } : undefined}
          onDismiss={() => setJetPicker(null)}
        />
      )
    })()}
    {deathPrompt && !endedAt && (
      <div role="alertdialog" data-testid="death-end-case" className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4">
        <div className="w-full max-w-sm space-y-3 rounded-2xl bg-white p-5 shadow-2xl dark:bg-[#1e1e1e]">
          <p className="text-sm font-semibold">{t("intraop.suggestions.deathEndCase")}</p>
          <div className="flex gap-2">
            <button type="button" onClick={() => setDeathPrompt(false)} className="flex-1 rounded-lg border border-slate-300 px-4 py-2 text-sm dark:border-slate-600">{t("intraop.suggestions.notNow")}</button>
            <button type="button" data-testid="death-end-case-yes"
              onClick={() => { setDeathPrompt(false); endCase.show() }}
              className="flex-1 rounded-lg bg-slate-800 px-4 py-2 text-sm font-semibold text-white dark:bg-slate-200 dark:text-slate-900">{t("intraop.suggestions.endCase")}</button>
          </div>
        </div>
      </div>
    )}
    {/* ── Floating prompt portal ─────────────────────────────────────────────── */}
    <DosingFlyout
      fp={fp}
      setFp={setFp}
      doseSurfaces={doseSurfaces}
      times={times}
      isPediatric={isPediatric}
      isBg={isBg}
      ibw={ibw}
      tbw={tbw}
      displayDrugName={displayDrugName}
      displayInfusionName={displayInfusionName}
      displayFluidName={displayFluidName}
      getFluidCategory={getFluidCategory}
      fpCommitBolus={fpCommitBolus}
      fpCommitInfusion={fpCommitInfusion}
      fpCommitFluid={fpCommitFluid}
      contextWarnings={contextWarnings}
      clinicalMode={clinicalMode}
      laConcentrations={prospectiveGuidanceEnabled ? LA_CONCENTRATIONS : {}}
      infusionWeightBasis={prospectiveGuidanceEnabled ? INFUSION_WEIGHT_BASIS : {}}
      pediatricRulesSource={pediatricRulesSource}
      pediatricRulesCachedAt={pediatricRulesCachedAt}
      pediatricRulesLoading={pediatricRulesLoading}
      pediatricRulesError={pediatricRulesError}
      inlineHost={fp?.suggestion && suggestionHost?.tag === fp.suggestion ? suggestionHost.el : null}
    />
    {doseEditDrug && (
      <DoseEditPopover
        anchor={doseEditDrug.rect}
        dose={doseEditDrug.dose}
        unit={doseEditDrug.unit}
        units={[...DOSE_UNITS]}
        title={t("intraop.timetable.changeDose")}
        notice={(() => {
          const drug = data.drugs[doseEditDrug.idx]
          const range = drug && doseSurfaces.doseRangeFor(drug.name, drug.route)
          return range && doseEntryNotice({ dose: doseEditDrug.dose, unit: doseEditDrug.unit, min: range.min, max: range.max, cautionAbove: range.cautionAbove, rangeUnit: range.unit ?? drug.unit, locale: isBg ? "bg" : "en" })?.text
        })()}
        onDoseChange={dose => setDoseEditDrug(prev => prev ? { ...prev, dose } : null)}
        onUnitChange={unit => setDoseEditDrug(prev => prev ? { ...prev, unit } : null)}
        onApply={() => {
          const next = [...data.drugs]
          next[doseEditDrug.idx] = { ...next[doseEditDrug.idx], dose: doseEditDrug.dose, unit: doseEditDrug.unit }
          onChange({ ...data, drugs: next })
          setDoseEditDrug(null)
        }}
        onDismiss={() => setDoseEditDrug(null)}
      />
    )}
    {/* Infusion context menu */}
    {infMenu && (
      <InfusionMenuPopover
        anchor={infMenu.rect}
        name={displayInfusionName(infMenu.name) + (infMenu.fromPillCol != null && nowCol != null && infMenu.fromPillCol > nowCol ? ` · ${t("intraop.timetable.plannedAt", { time: times[infMenu.fromPillCol] })}` : "")}
        color={infMenu.color}
        stopped={!!infMenu.stopped}
        pumpTotal={tciPumpTotal((data.infusions ?? []).find(i => i.id === infMenu.segId), pump => { setInfusionPumpTotal(infMenu.segId, pump); setInfMenu(null) })}
        onChangeRate={() => {
          const seg = (data.infusions ?? []).find(i => i.id === infMenu.segId)
          if (!seg) { setInfMenu(null); return }
          const baseDrugName = baseInfusionName(seg.name, seg.concentration)
          const cfg = INFUSION_CONFIGS[baseDrugName] ?? DEFAULT_INF
          const pillCol = infMenu.fromPillCol
          // Editing from a rate-change pill edits that change, not the original.
          const cur = pillCol != null && pillCol !== seg.startCol
            ? (seg.rateChanges ?? []).find(rc => rc.col === pillCol)
              ?? { rate: seg.rate, unit: seg.unit, concentration: seg.concentration }
            : { rate: seg.rate, unit: seg.unit, concentration: seg.concentration }
          setRateDialog({
            segId: seg.id, name: baseDrugName, rate: Number(cur.rate) || 0, unit: cur.unit,
            route: seg.route, ...rateDialogSurface({ name: baseDrugName, route: seg.route, runningUnit: cur.unit, cfg, guidance: prospectiveGuidanceEnabled, isPediatric, doseSurfaces, weights: { tbw, ibw, basis: INFUSION_WEIGHT_BASIS }, tciModel: seg.tciModel }),
            color: infMenu.color, rect: infMenu.rect, step: "rate", timeH: "", timeM: "",
            editFromCol: pillCol, concentration: cur.concentration, baseDrugName,
          })
          setInfMenu(null)
        }}
        onDiscontinue={pump => {
          setHoverDiscontinue(null)
          extendInfusion(infMenu.segId, Math.max(nowCol ?? 0, infMenu.fromPillCol ?? 0), pump)
          setInfMenu(null)
        }}
        onRestore={() => { restoreInfusion(infMenu.segId); setInfMenu(null) }}
        onRemove={infMenu.stopped ? undefined : () => { setDeleteInfPrompt(infMenu.segId); setInfMenu(null) }}
        onDiscontinueHover={hovering => setHoverDiscontinue(hovering ? infMenu.segId : null)}
        onDismiss={() => setInfMenu(null)}
      />
    )}
    {rateDialog && (
      <RateChangeDialog
        state={rateDialog}
        displayName={displayInfusionName(rateDialog.name) + (rateDialog.editFromCol != null && nowCol != null && rateDialog.editFromCol > nowCol ? ` · ${t("intraop.timetable.plannedAt", { time: times[rateDialog.editFromCol] })}` : "")}
        concentrations={prospectiveGuidanceEnabled
          ? rateDialog.concentrationOptions ?? LA_CONCENTRATIONS[rateDialog.baseDrugName ?? rateDialog.name]
          : undefined}
        weightBasis={(() => {
          const basis = isPediatric ? "TBW" : INFUSION_WEIGHT_BASIS[rateDialog.name] // children: actual weight
          if (!basis || basis === "none" || !rateDialog.unit?.includes("/kg/")) return null
          return { basis, weightKg: basis === "TBW" ? tbw ?? null : ibw ?? null }
        })()}
        offerSyringes={prospectiveGuidanceEnabled}
        hours={Array.from({ length: 24 }, (_, i) => String(i).padStart(2, "0"))}
        minutes={Array.from(
          { length: 60 / INTERVAL },
          (_, i) => String(i * INTERVAL).padStart(2, "0"),
        )}
        labels={{
          setNewRatePrompt: t("intraop.timetable.setNewRatePrompt"),
          pickRateChangeTime: t("intraop.timetable.pickRateChangeTime"),
          concentration: t("intraop.timetable.concentration"),
        }}
        onPatch={patch => setRateDialog(d => d ? { ...d, ...patch } : d)}
        onApply={() => {
          const col = rateDialog.editFromCol !== undefined ? rateDialog.editFromCol : nowCol ?? 0
          applyInfRateChange(rateDialog.segId, rateDialog.editFromCol ?? null, col, rateDialogChange(rateDialog))
          setRateDialog(null)
        }}
        onConfirmTime={() => {
          const changeCol = columnForWallClock({
            time: `${rateDialog.timeH}:${rateDialog.timeM}`,
            caseStart: startTime,
            intervalMinutes: INTERVAL,
            columnCount: colCount,
          })
          applyInfRateChange(rateDialog.segId, null, changeCol, rateDialogChange(rateDialog))
          setRateDialog(null)
        }}
        onDismiss={() => setRateDialog(null)}
      />
    )}
    {vitalsPopup && (
      <VitalsPopover
        key={`${vitalsPopup.col}-${vitalsPopup.key}`}
        anchor={vitalsPopup.rect}
        label={vitalsPopup.label}
        unit={vitalsPopup.unit}
        color={vitalsPopup.color}
        vitalKey={vitalsPopup.key as IntraopVitalKey}
        // CVP is deliberately not routed through ConvertedStepper, which
        // expects canonical bounds. This popup's min/max/step come from the
        // lane row, which is already in the unit on screen -- handing those to
        // a converter would convert the scale a second time. So CVP arrives
        // here already displayed, and setVital converts it back on the way out.
        converts={vitalsPopup.key === "etco2" ? "etco2" : vitalsPopup.key === "temp" ? "temperature" : null}
        value={(() => {
          const stored = data.vitals[vitalsPopup.col]?.[vitalsPopup.key]
          return stored == null ? stored : vitalToDisplay(vitalsPopup.key, stored)
        })()}
        reading={data.vitals[vitalsPopup.col]}
        inputDraft={vitalDrafts[`${vitalsPopup.col}-${vitalsPopup.key}`]}
        fallbackValue={vitalsPopup.defaultVal}
        min={vitalsPopup.min}
        max={vitalsPopup.max}
        step={vitalsPopup.step}
        onChange={v => setVital(vitalsPopup.col, vitalsPopup.key, v != null ? String(v) : "")}
        onCommit={(cleared?: boolean) => {
          // Never touched: keep what was on screen. Dismissing is how "same as
          // the last reading" is entered without retyping it -- but only when
          // there is a last reading to carry forward.
          if (!cleared && data.vitals[vitalsPopup.col]?.[vitalsPopup.key] === undefined
            && mayCommitVitalDefault(vitalsPopup.key, vitalsPopup.defaultIsPriorReading)) {
            setVital(vitalsPopup.col, vitalsPopup.key, String(vitalsPopup.defaultVal))
          }
          setVitalsPopup(null)
        }}
      />
    )}
    <TimetableEndOverlays
      tciStop={tciStop} onTciStopDone={() => setTciStop(null)}
      agentSwitch={agentSwitch} onAgentSwitchDone={() => setAgentSwitch(null)}
      deleteInfPrompt={deleteInfPrompt}
      onCancelDelete={() => setDeleteInfPrompt(null)}
      onDeleteInfusion={id => { removeInfusion(id); setDeleteInfPrompt(null) }}
      showEndModal={endCase.open}
      agents={agents.filter(a => !a.stopped && !a.planned)}
      infusions={(data.infusions ?? []).filter(i => !i.stopped && !i.planned)}
      fluids={(data.fluids ?? []).filter(f => !f.stopped && !f.planned)}
      fluidTotalsAt={endTs => fluidProductTotals(data, endTs)}
      gasSettings={gasSettings.filter(g => !g.stopped && !g.planned)}
      weightBasis={INFUSION_WEIGHT_BASIS}
      ibw={ibw}
      tbw={tbw}
      afterEnd={attention?.endCaseEntries ?? []}
      onResolveAfterEnd={(key, action) => attention?.answer(key, action, true)}
      endAt={endCase.at} missing={endCaseMissing}
      onDismissEnd={endCase.close}
      onConfirmEnd={handleEndCaseConfirm}
    />
    {showHotkeys && <HotkeysModal onClose={() => setShowHotkeys(false)} />}
    {fluidRateDialog && <FluidRateDialog state={fluidRateDialog} fluid={(data.fluids ?? []).find(item => item.id === fluidRateDialog.id)} displayName={displayFluidName} onChange={rate => setFluidRateDialog(current => current ? { ...current, rate } : current)} onClose={() => setFluidRateDialog(null)} onConfirm={(id, rate) => { if ((data.fluids ?? []).some(item => item.id === id && item.bolus)) setFluidBolusVolume(id, rate); else applyFluidRateChange(id, rate, fluidRateDialog.col); setFluidRateDialog(null) }} />}
    {discFluidState && (() => {
      const fluid = (data.fluids ?? []).find(f => f.id === discFluidState.id)
      return fluid ? <FluidStopDialog fluid={fluid} name={displayFluidName(fluid.name)} state={discFluidState} onChange={patch => setDiscFluidState(s => s ? { ...s, ...patch } : s)} onCancel={() => setDiscFluidState(null)}
        onConfirm={amount => { if (discFluidState.finish) discFluidState.finish({ administeredVolumeMl: Math.max(0, Math.round(amount)) }); else stopFluid(discFluidState.id, amount); setSel(null); setDiscFluidState(null) }} /> : null
    })()}
    </TimetableMenuHost>
    </TciPatientContext.Provider>
  )
}
