"use client"
import { portalHost } from "@/lib/portal-host"
import { useState, useEffect, useRef } from "react"
import { createPortal } from "react-dom"
import { Label } from "@/components/ui/label"
import { ChevronLeft, ChevronRight, ClipboardCheck, Pencil, X } from "lucide-react"
import { useLocale } from "next-intl"
import { displayClinicalCode, displayOptionEntry } from "@/lib/clinical-display"
import { DISPLAY_CLINICAL_DOSE_GUIDANCE } from "@/lib/clinical-guidance-policy"
import type { PremedicationDrug } from "@lospor/core/option-library"
import type {
  PediatricPremedAnnotation,
  PediatricPremedCategory,
} from "@lospor/core/pediatric-premedication-library"
import { useDoseBox } from "@/lib/dose-input"
import { doseEntryNotice } from "@lospor/core/dose-entry"
import { premedicationHintText, premedicationReasonText } from "@lospor/core/pediatric-premedication"
import { useIntraopUiCopy } from "./ui-copy"

// Premedication drug categories/doses live in the OptionLibrary table
// (PREMED_DRUG category, grouped by `group`, dosing config in `metadata`) —
// fetched via useOptionLibrary in IntraopForm.tsx, then passed down here.
//
// The shapes come from core, which is what the mobile sheet reads too. This
// app used to re-group the same options into a names-only list and fetch the
// doses back in a second pass, so the list and the dosing were built by two
// different pieces of code over one table. A drug can now only appear here
// carrying its own dose, unit, bounds, step and routes.
export type PremDoseCfg = Omit<PremedicationDrug, "name">
export type PremedCat = PediatricPremedCategory

/** A drug as it applies to one route: that route's dose, unit, range, step and hint. */
export type PremedRouteView = { dose: number | null; unit: string; min: number; max: number; step: number; hint: string; pediatric?: PediatricPremedAnnotation }

/**
 * Paediatric provenance per drug: how the dose was reached, or why there is
 * none. Empty outside paediatric mode, so the adult picker is unchanged.
 */
export type PremedAnnotation = PediatricPremedAnnotation

export function PremedicationPicker({ label, value, onChange, categories, doses, annotations = {}, doseForRoute, prospectiveGuidanceEnabled, showDoseGuidance = DISPLAY_CLINICAL_DOSE_GUIDANCE, allowNotApplicable = true, asOrdered = false, testId }: {
  label: string; value?: string; onChange: (v: string) => void
  /** Off for the preop order: nothing ordered is no order, not "not applicable". */
  allowNotApplicable?: boolean
  /** The record still holds what the preop visit ordered: say so, with an edit button beside it. */
  asOrdered?: boolean
  testId?: string
  categories: PremedCat[]; doses: Record<string, PremDoseCfg>
  annotations?: Record<string, PremedAnnotation>
  /**
   * The drug as it applies to a route; null when there is no rule. A route
   * change replaces the dose with this, even a dose typed by hand (1.4.9).
   */
  doseForRoute?: (drug: string, route: string) => PremedRouteView | null
  /** False unless the selected governed baseline passed the runtime safety gate. */
  prospectiveGuidanceEnabled: boolean
  /** Reserved for a future explicit deployment policy; off in clinical entry. */
  showDoseGuidance?: boolean
}) {
  const locale = useLocale()
  const copy = useIntraopUiCopy()
  const [open, setOpen]           = useState(false)
  const [phase, setPhase]         = useState<"categories" | "drugs" | "dose">("categories")
  const [activeCat, setActiveCat] = useState<string | null>(null)
  const [activeDrug, setActiveDrug] = useState<string | null>(null)
  const [doseVal, setDoseVal]     = useState<number | "">("")
  const [doseUnit, setDoseUnit]   = useState("mg")
  const [route, setRoute]         = useState("PO")
  const [routeView, setRouteView] = useState<PremedRouteView | null>(null)
  const [btnRect, setBtnRect]     = useState<DOMRect | null>(null)
  const btnRef = useRef<HTMLButtonElement>(null)

  const selected = value ? value.split(";").map(s => s.trim()).filter(Boolean) : []

  const displayDrug = (name: string) => displayClinicalCode("option:PREMED_DRUG", name, locale, { label: name })
  const displayCategory = (category: string) => displayClinicalCode("optionGroup", category, locale, { label: category })
  const displayEntry = (entry: string) => displayOptionEntry("PREMED_DRUG", entry, locale)

  const box = useDoseBox({ value: doseVal, unit: doseUnit, item: activeDrug, onAccept: text => setDoseVal(text === "" ? "" : parseFloat(text) || 0) })

  function remove(item: string) { onChange(selected.filter(d => d !== item).join("; ")) }

  function openDosePicker(drugName: string) {
    const cfg = doses[drugName]
    const defaultRoute = cfg?.defaultRoute ?? "PO"
    const view = prospectiveGuidanceEnabled ? doseForRoute?.(drugName, defaultRoute) ?? null : null
    setActiveDrug(drugName)
    setRouteView(view)
    setDoseVal(!prospectiveGuidanceEnabled ? "" : view ? view.dose ?? "" : cfg?.dose ?? 1)
    setDoseUnit(view?.unit ?? cfg?.unit ?? "mg")
    setRoute(defaultRoute)
    setPhase("dose")
  }

  function confirmDose() {
    if (!activeDrug) return
    const label = `${activeDrug} ${doseVal} ${doseUnit} ${route}`
    // Remove any prior entry for same drug before adding new
    const filtered = selected.filter(s => !s.startsWith(activeDrug + " "))
    onChange([...filtered, label].join("; "))
    setPhase("drugs")
  }

  function openPicker() {
    if (btnRef.current) setBtnRect(btnRef.current.getBoundingClientRect())
    setPhase("categories"); setActiveCat(null); setActiveDrug(null); setOpen(true)
  }

  useEffect(() => {
    if (!open) return
    function close() { setOpen(false) }
    function reposition() { if (btnRef.current) setBtnRect(btnRef.current.getBoundingClientRect()) }
    const id = setTimeout(() => document.addEventListener("mousedown", close), 0)
    window.addEventListener("scroll", reposition, true)
    window.addEventListener("resize", reposition)
    return () => {
      clearTimeout(id)
      document.removeEventListener("mousedown", close)
      window.removeEventListener("scroll", reposition, true)
      window.removeEventListener("resize", reposition)
    }
  }, [open])

  const catInfo = categories.find(c => c.category === activeCat)
  const doseCfg = activeDrug && doses[activeDrug] ? { ...doses[activeDrug], ...(routeView ?? {}) } : null
  const annotation = routeView?.pediatric ?? (activeDrug ? annotations[activeDrug] : undefined)

  // Compared only with a range that is this patient's: a child the rules gave no dose has none.
  const doseNotice = prospectiveGuidanceEnabled && showDoseGuidance && doseCfg && (!annotation || annotation.kind === "calculated")
    ? doseEntryNotice({ dose: doseVal, unit: doseUnit, min: doseCfg.min, max: doseCfg.max, rangeUnit: doseCfg.unit, locale })?.text
    : undefined

  function selectRoute(next: string) {
    setRoute(next)
    if (!prospectiveGuidanceEnabled) {
      setDoseVal("")
      return
    }
    // Oral midazolam 7.5 mg is about 1 mg IV. Carrying the previous number
    // across a route change is a tenfold error waiting to be confirmed, so the
    // route's own dose replaces it, typed or not.
    if (!activeDrug || !doseForRoute) return
    const view = doseForRoute(activeDrug, next)
    setRouteView(view)
    setDoseVal(view?.dose ?? "")
    if (view) setDoseUnit(view.unit)
  }

  const dropdown = open && btnRect && createPortal(
    <div className="fixed z-[9999] bg-white dark:bg-[#1e1e1e] border border-slate-200 dark:border-[#3a3a3a] rounded-xl shadow-2xl"
      style={{ top: btnRect.bottom + 4, left: btnRect.left, width: Math.max(btnRect.width, 280), maxHeight: Math.min(420, window.innerHeight - btnRect.bottom - 16), overflowY: "auto" }}
      onMouseDown={e => e.stopPropagation()}>

      {/* ── Phase 1: categories ── */}
      {phase === "categories" && (
        <>
          {allowNotApplicable && <button type="button" onClick={() => { onChange("N/A"); setOpen(false) }}
            className="w-full text-left px-4 py-2.5 text-sm text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-[#2a2a2a] border-b border-slate-100 dark:border-[#2e2e2e] transition-colors italic">
            {copy.premedication.notApplicable}
          </button>}
          {categories.map(cat => (
            <button key={cat.category} type="button"
              onClick={() => { setActiveCat(cat.category); setPhase("drugs") }}
              className="w-full text-left px-4 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#2a2a2a] flex items-center justify-between transition-colors">
              <span>{displayCategory(cat.category)}</span>
              <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
            </button>
          ))}
        </>
      )}

      {/* ── Phase 2: drugs in category ── */}
      {phase === "drugs" && catInfo && (
        <>
          <button type="button" onClick={() => { setPhase("categories"); setActiveCat(null) }}
            className="w-full text-left px-4 py-2.5 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#2a2a2a] border-b border-slate-100 dark:border-[#2e2e2e] flex items-center gap-2 transition-colors sticky top-0 bg-white dark:bg-[#1e1e1e]">
            <ChevronLeft className="h-3.5 w-3.5" /> {displayCategory(catInfo.category)}
          </button>
          {catInfo.drugs.map(({ name }) => {
            const isSel = selected.some(s => s.startsWith(name + " "))
            const note = annotations[name]
            const withheld = note?.kind === "withheld"
            return (
              <button key={name} type="button" disabled={withheld}
                onClick={() => { if (!withheld) openDosePicker(name) }}
                className={`w-full text-left px-4 py-2.5 text-sm flex items-center justify-between gap-2 transition-colors ${
                  withheld
                    ? "opacity-60 cursor-not-allowed"
                    : isSel ? "bg-blue-50 dark:bg-blue-900/20" : "hover:bg-slate-50 dark:hover:bg-[#2a2a2a]"}`}>
                <span className="min-w-0">
                  <span className={`block font-medium ${
                    withheld ? "text-red-600 dark:text-red-400"
                      : isSel ? "text-blue-700 dark:text-blue-300" : "text-slate-700 dark:text-slate-200"}`}>
                    {displayDrug(name)}
                  </span>
                  {/* A withheld drug says why in place of a dose, rather than
                      disappearing from the list without explanation. */}
                  {note && note.kind !== "calculated" && (
                    <span className={`block text-xs ${withheld ? "text-red-500 dark:text-red-400" : "text-amber-600 dark:text-amber-400"}`}>
                      {premedicationReasonText(note.reason, locale)}
                    </span>
                  )}
                </span>
                {!withheld && <ChevronRight className={`h-3.5 w-3.5 shrink-0 ${isSel ? "text-blue-400" : "text-slate-300"}`} />}
              </button>
            )
          })}
        </>
      )}

      {/* ── Phase 3: dose prompt ── */}
      {phase === "dose" && activeDrug && (
        <div className="p-4 space-y-4">
          {/* Header */}
          <button type="button" onClick={() => setPhase("drugs")}
            className="flex items-center gap-1.5 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-800 dark:hover:text-white transition-colors">
            <ChevronLeft className="h-3.5 w-3.5" /> {displayDrug(activeDrug)}
          </button>

          {/* Hint */}
          {prospectiveGuidanceEnabled && showDoseGuidance && doseCfg?.hint && (
            <p className="text-xs text-slate-400 dark:text-slate-500 -mt-1">{premedicationHintText(doseCfg.hint, locale)}</p>
          )}

          {/* Calculation metadata remains available for a later explicit
              guidance policy, but is not presented as a recommendation. */}
          {prospectiveGuidanceEnabled && showDoseGuidance && annotation?.kind === "calculated" && (
            <p className="text-xs text-sky-600 dark:text-sky-400 -mt-1">
              {annotation.perKg} {annotation.unit}/kg × {annotation.weightUsedKg} kg
              {annotation.basis === "IBW" ? locale === "bg" ? " (идеално тегло)" : " (ideal body weight)" : ""}
              {annotation.capped ? ` — ${locale === "bg" ? "най-много" : "capped at"} ${annotation.cap} ${annotation.unit}` : ""}
            </p>
          )}
          {annotation && annotation.kind !== "calculated" && (
            <p className="text-xs text-amber-600 dark:text-amber-400 -mt-1">{premedicationReasonText(annotation.reason, locale)}</p>
          )}

          {/* Dose input + unit */}
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <input type="number"
                value={doseVal}
                min={prospectiveGuidanceEnabled && showDoseGuidance ? doseCfg?.min : undefined}
                max={prospectiveGuidanceEnabled && showDoseGuidance ? doseCfg?.max : undefined}
                step={prospectiveGuidanceEnabled ? doseCfg?.step : "any"}
                onKeyDown={box.onKeyDown}
                onChange={box.onChange}
                onFocus={e => e.target.select()}
                className="flex-1 text-center text-lg font-semibold bg-transparent outline-none border-b-2 border-slate-200 dark:border-[#3a3a3a] focus:border-blue-500 transition-colors [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none text-slate-800 dark:text-slate-100"
              />
              <span className="text-sm text-slate-500 dark:text-slate-400 whitespace-nowrap font-medium">{doseUnit}</span>
            </div>
            {box.refusal && <p role="alert" data-testid="dose-refused" className="text-xs font-semibold text-amber-600 dark:text-amber-400">{box.refusal}</p>}
            {doseNotice && <p role="alert" data-testid="dose-range-notice" className="text-xs font-semibold text-amber-600 dark:text-amber-400">{doseNotice}</p>}
            {prospectiveGuidanceEnabled && showDoseGuidance && doseCfg && doseCfg.min !== doseCfg.max && (
              <input type="range"
                min={doseCfg.min} max={doseCfg.max} step={doseCfg.step}
                value={doseVal}
                onChange={e => setDoseVal(parseFloat(e.target.value))}
                className="w-full cursor-pointer accent-blue-500"
              />
            )}
            {prospectiveGuidanceEnabled && showDoseGuidance && doseCfg && doseCfg.min !== doseCfg.max && (
              <div className="flex justify-between text-xs text-slate-400">
                <span>{doseCfg.min} {doseUnit}</span>
                <span>{doseCfg.max} {doseUnit}</span>
              </div>
            )}
          </div>

          {/* Route pills */}
          {doseCfg && doseCfg.routes.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">{copy.route}</p>
              <div className="flex flex-wrap gap-1.5">
                {doseCfg.routes.map(r => (
                  <button key={r} type="button" onClick={() => selectRoute(r)}
                    className={`text-xs font-semibold px-2.5 py-1 rounded-full border transition-all ${route === r ? "bg-blue-500 border-blue-500 text-white" : "border-slate-200 dark:border-[#3a3a3a] text-slate-600 dark:text-slate-300 hover:border-blue-300 dark:hover:border-blue-700"}`}>
                    {r}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Add button */}
          <button type="button" onClick={confirmDose} disabled={doseVal === ""}
            className="w-full text-sm font-semibold bg-blue-500 hover:bg-blue-600 text-white rounded-lg py-2 transition-colors">
            {copy.premedication.add} {displayDrug(activeDrug)} {doseVal} {doseUnit} {route}
          </button>
        </div>
      )}
    </div>,
    portalHost()
  )

  return (
    <div className="space-y-1" data-testid={testId}>
      <Label className="text-sm font-medium text-slate-700 dark:text-slate-300">{label}</Label>
      <div className="flex items-center gap-1.5">
      <button ref={btnRef} type="button" onClick={openPicker}
        className={`min-w-0 flex-1 flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-sm transition-colors ${open ? "border-blue-400 ring-1 ring-blue-300" : "border-slate-200 dark:border-[#3a3a3a] hover:border-slate-300 dark:hover:border-[#555]"} bg-white dark:bg-[#2a2a2a]`}>
        <span className={`truncate ${selected.length ? "text-slate-700 dark:text-slate-200" : "text-slate-400 dark:text-[#666]"}`}>
          {selected.length ? selected.map(displayEntry).join(" · ") : copy.premedication.notSet}
        </span>
        <ChevronRight className={`h-3.5 w-3.5 shrink-0 text-slate-400 transition-transform ${open ? "rotate-90" : ""}`} />
      </button>
      {asOrdered && (
        <button type="button" onClick={openPicker} data-testid="premedication-edit-ordered"
          className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-[#3a3a3a] px-2.5 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:border-blue-300 dark:hover:border-blue-700">
          <Pencil className="h-3 w-3" /> {copy.premedication.edit}
        </button>
      )}
      </div>
      {asOrdered && (
        <p className="flex items-center gap-1 text-xs text-emerald-700 dark:text-emerald-400" data-testid="premedication-as-ordered">
          <ClipboardCheck className="h-3 w-3" /> {copy.premedication.asOrdered}
        </p>
      )}
      {dropdown}

      {selected.length > 0 && (
        <div className="flex flex-wrap gap-1.5 pt-0.5">
          {selected.map(drug => (
            <span key={drug} className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-700">
              {displayEntry(drug)}
              <button type="button" aria-label={copy.removeAria(displayEntry(drug))} onClick={() => remove(drug)} className="text-blue-400 hover:text-blue-600 transition-colors">
                <X className="h-2.5 w-2.5" />
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  )
}
