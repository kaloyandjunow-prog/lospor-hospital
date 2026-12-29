"use client"

import { cvpToDisplay } from "@lospor/core/monitoring-values"
import { meanArterialPressure } from "@lospor/core/vital-questions"
import type { IntraopVitalKey } from "@lospor/core/intraop-vitals"
import { intraopVitalCheck } from "@lospor/core/value-checks"
import { useValueCheckPatient } from "@/components/ValueCheck"
import { useLocale, useTranslations } from "next-intl"
import { useEffect, useRef, useSyncExternalStore } from "react"
import { SaveMark } from "./SaveMark"

import { nextVitalsField } from "./vitals-navigation"
import type { VITAL_ROW_DEFS } from "./TimetableVitalsChart"
import type { VitalsEntry } from "@/types/timetable"
import type { RefusedVital } from "@/hooks/useVitalDraftEntry"
import {
  evaluateVitalInput,
  evaluateVitalValue,
  vitalFeedbackMessageKey,
} from "@/lib/intraop-vital-entry"

/**
 * What a cell shows, given what is stored.
 *
 * Only CVP differs: it is always stored in mmHg and may be displayed in cmH2O.
 * The row's own unit label is what decides, so the number and the unit beside
 * it cannot disagree -- if the label says cmH₂O the value has been converted,
 * and if it says mmHg it has not.
 */
function displayVital(
  row: (typeof VITAL_ROW_DEFS)[number],
  stored: number | undefined,
): number | string {
  if (stored == null) return ""
  if (row.key === "cvp" && row.unit === "cmH₂O") return cvpToDisplay(stored, "cmH2O")
  return stored
}

/**
 * The numbers themselves: one row per monitored vital, one cell per five
 * minutes.
 *
 * Which rows appear is decided by what is being monitored, so a case without
 * invasive pressure has no arterial line to leave blank. When nothing is
 * monitored at all the grid says so rather than rendering as an empty band,
 * which would read as a chart that failed to load.
 *
 * Tab walks down a column and then jumps to the top of the next one, because
 * observations are read out as a set for one time rather than as one number
 * across the case. A typed number is saved on leaving the cell or on Enter;
 * with nothing typed, Enter opens the stepper for the cell, pre-filled with the
 * last value recorded for that vital — most entries are a small change from the
 * previous one, not a fresh number.
 *
 * Presentational: every change goes back through the callbacks.
 */

export type VitalRowDef = (typeof VITAL_ROW_DEFS)[number]

// Rows whose names are words rather than international abbreviations, said in
// the screen's language (АН сис / АН диас); HR, SpO₂ and the rest stay as read.
// Bulgarian screens name these АН / СЧ / Темп. (2026-10-18); SpO₂ and EtCO₂ read the same.
const TRANSLATED_ROW_LABELS: Partial<Record<string, string>> = { systolic: "vitalBpSys", diastolic: "vitalBpDia", nibpMap: "vitalNibpMap", ibpSystolic: "vitalIbpSys", ibpDiastolic: "vitalIbpDia", ibpMap: "vitalIbpMap", heartRate: "vitalHr", temp: "vitalTemp" }

export type VitalsPopupRequest = {
  col: number
  key: VitalRowDef["key"]
  min: number
  max: number
  step: number
  defaultVal: number
  /**
   * Whether defaultVal is the previous reading in this case or a population
   * figure nobody has observed.
   *
   * Dismissing the stepper commits defaultVal, which is deliberate when it
   * carries the last reading forward -- that is how "unchanged" is charted
   * without retyping. It is not defensible when there is no previous reading,
   * because then the committed value was never measured.
   */
  defaultIsPriorReading: boolean
  label: string
  unit: string
  color: string
  rect: DOMRect
}

export type TimetableVitalsRowsProps = {
  rows: VitalRowDef[]
  vitals: VitalsEntry[]
  /** Absolute column indices this chart row covers. */
  rowCols: number[]
  colCount: number
  colW: number
  labelWidth: number
  rowLabelClass: string
  cellClass: string
  /** Shown in place of the grid when nothing is being monitored. */
  emptyLabel: string
  isFirstRow: boolean
  inputRefs: React.RefObject<Map<string, HTMLInputElement>>
  drafts: Readonly<Record<string, string>>
  activeCell: string | null
  onFocusCell: (cell: string) => void
  onBlurCell: (cell: string) => void
  /** Typing shows in the cell; it is saved when the cell is left or Enter is pressed. Esc gives it up. */
  typeVital: (col: number, key: VitalRowDef["key"], raw: string) => void
  dropVital: (col: number, key: VitalRowDef["key"]) => void
  commitVital: (col: number, key: VitalRowDef["key"], unreadable?: boolean) => void
  /** The cell whose last typed number was not taken, with why. */
  refused?: RefusedVital | null
  /** Last value recorded for this vital before this column, if any. */
  lastVitalBefore: (col: number, key: VitalRowDef["key"]) => number | null | undefined
  onOpenStepper: (request: VitalsPopupRequest) => void
}

/** The mean of the pressure in this column, shown faintly in its own empty box: nobody measured it, it is worked out. */
function workedOutMean(key: string, reading: VitalsEntry | undefined): string | null {
  const [high, low] = key === "nibpMap" ? [reading?.systolic, reading?.diastolic] : key === "ibpMap" ? [reading?.ibpSystolic, reading?.ibpDiastolic] : []
  return high != null && low != null && high >= low ? `(${meanArterialPressure(high, low)})` : null
}

export function TimetableVitalsRows({
  rows,
  vitals,
  rowCols,
  colCount,
  colW,
  labelWidth,
  rowLabelClass,
  cellClass,
  emptyLabel,
  isFirstRow,
  inputRefs,
  drafts,
  activeCell,
  onFocusCell,
  onBlurCell,
  typeVital,
  dropVital,
  commitVital,
  refused = null,
  lastVitalBefore,
  onOpenStepper,
}: TimetableVitalsRowsProps) {
  // A finger's tap on a cell opens the stepper (10.0.0); on a touch screen the
  // on-screen keyboard stays down, while a real keyboard still types.
  const lastPointer = useRef("mouse")
  // The number in the cell is selected until something is typed, so typing replaces it: 130 over 100 became 100130.
  // Also after Enter and Esc, which leave the cursor in the cell.
  const idleCell = activeCell && drafts[activeCell] === undefined ? activeCell : null
  useEffect(() => {
    const input = idleCell ? inputRefs.current.get(idleCell) : null
    if (input && input === document.activeElement && lastPointer.current === "mouse") input.select()
  }, [idleCell, inputRefs])
  const touchScreen = useSyncExternalStore(
    () => () => {},
    () => typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(any-pointer: coarse)").matches,
    () => false,
  )
  const t = useTranslations("intraop.timetable")
  const locale = useLocale()
  const { ageDays } = useValueCheckPatient()
  if (rows.length === 0) {
    return isFirstRow ? (
      <div className="flex items-center border-b border-slate-50 dark:border-[#222] py-2">
        <div data-tt-label style={{ width: labelWidth, minWidth: labelWidth }} className={rowLabelClass + " py-2"} />
        <span className="text-xs text-slate-300 dark:text-[#555] italic px-3">{emptyLabel}</span>
      </div>
    ) : null
  }

  return (
    <>
      {rows.map((row, ri) => {
        const stepperFor = (col: number, rect: DOMRect): VitalsPopupRequest => ({
          col,
          key: row.key,
          min: row.min,
          max: row.max,
          step: row.step,
          // Most entries are a small change from the last one, so the stepper
          // opens there rather than at a population default.
          defaultVal: lastVitalBefore(col, row.key) ?? row.defaultVal,
          defaultIsPriorReading: lastVitalBefore(col, row.key) != null,
          label: TRANSLATED_ROW_LABELS[row.key] ? t(TRANSLATED_ROW_LABELS[row.key]!) : row.label,
          unit: row.unit,
          color: row.color,
          rect,
        })

        return (
          <div
            key={row.key}
            className={`flex items-center border-b border-slate-50 dark:border-[#222] ${ri % 2 === 1 ? "bg-slate-50/40 dark:bg-[#1a1a1a]/60" : ""}`}
          >
            <div
              data-tt-label
              style={{ width: labelWidth, minWidth: labelWidth, borderLeft: `3px solid ${row.color}` }}
              className="flex flex-col items-end justify-center pr-2 py-1.5 gap-0 select-none bg-white dark:bg-[#1c1c1c]"
            >
              <span className="text-xs font-semibold uppercase tracking-wide leading-tight" style={{ color: row.color }}>
                {TRANSLATED_ROW_LABELS[row.key] ? t(TRANSLATED_ROW_LABELS[row.key]!) : row.label}
              </span>
              <span className="text-xs text-slate-300 dark:text-[#555] leading-tight">({row.unit})</span>
            </div>
            {rowCols.map(ci => {
              const cellKey = `${ci}-${row.key}`
              const draft = drafts[cellKey]
              const stored = vitals[ci]?.[row.key]
              const key = row.key as IntraopVitalKey
              const feedback = draft === undefined
                ? evaluateVitalValue(key, stored)
                : evaluateVitalInput(key, draft, row.key === "cvp" && row.unit === "cmH₂O" ? "cmH2O" : "mmHg")
              const wasRefused = refused?.cell === cellKey && draft === undefined
              const errorKey = vitalFeedbackMessageKey(key, wasRefused ? refused.feedback : feedback)
              // A diastolic is read against the systolic as it stands now, typed or saved.
              const systolicRow = key === "diastolic" ? "systolic" : key === "ibpDiastolic" ? "ibpSystolic" : null
              const systolicDraft = systolicRow ? drafts[`${ci}-${systolicRow}`] : undefined
              const reading = systolicRow && systolicDraft !== undefined
                ? { [systolicRow]: evaluateVitalInput(systolicRow, systolicDraft).value }
                : vitals[ci]
              const check = errorKey ? null : intraopVitalCheck(key, feedback.value, ageDays, locale, reading)
              const message = wasRefused || activeCell === cellKey ? (errorKey ? t(errorKey) : check) : null
              // Copied from the reading before, not measured: italic and faded, and said on hover (10.18.0).
              const copied = stored != null && draft === undefined && !!vitals[ci]?.autoFilled
              const feedbackId = message ? `vital-feedback-${ci}-${row.key}` : undefined
              return (
              <div
                key={ci}
                style={{ width: colW, minWidth: colW, borderLeft: `1px solid ${row.color}20` }}
                className="relative px-1 py-1.5"
              >
                {stored != null && <SaveMark eventIds={[vitals[ci]?.eventId]} className="absolute top-0 right-0" />}
                <input
                  type="number"
                  inputMode={touchScreen ? "none" : undefined}
                  tabIndex={-1}
                  min={row.min}
                  max={row.max}
                  placeholder={workedOutMean(row.key, vitals[ci]) ?? "."}
                  // CVP is stored in mmHg and may be shown in cmH2O. The row's
                  // own unit label decides, so what is displayed and what it
                  // claims to be cannot drift apart. Every other vital is
                  // stored in the unit it is shown in.
                  value={draft ?? displayVital(row, stored)}
                  onChange={e => typeVital(ci, row.key, e.target.value)}
                  onFocus={() => onFocusCell(cellKey)}
                  onBlur={e => { commitVital(ci, row.key, !!e.currentTarget.validity?.badInput); onBlurCell(cellKey) }}
                  aria-invalid={feedback.error ? true : undefined}
                  aria-describedby={feedbackId}
                  title={copied ? t("vitalCopied") : undefined}
                  data-copied={copied || undefined}
                  data-idle-cell={draft === undefined || undefined}
                  ref={el => {
                    const k = `${ci}-${row.key}`
                    if (el) inputRefs.current.set(k, el)
                    else inputRefs.current.delete(k)
                  }}
                  onDoubleClick={e => { e.stopPropagation(); onOpenStepper(stepperFor(ci, e.currentTarget.getBoundingClientRect())) }}
                  onPointerDown={e => { lastPointer.current = e.pointerType }}
                  onClick={e => {
                    // A finger gets the stepper on its tap (10.0.0); double-tap is unreliable.
                    // On the tap, not on touch-down: the tap's click would land on the
                    // stepper's own backdrop and close it at once.
                    if (lastPointer.current !== "touch" && lastPointer.current !== "pen") {
                      if (draft === undefined) e.currentTarget.select()
                      return
                    }
                    e.stopPropagation()
                    onOpenStepper(stepperFor(ci, e.currentTarget.getBoundingClientRect()))
                  }}
                  onKeyDown={e => {
                    if (e.key === "Enter") {
                      e.preventDefault()
                      // Something typed: Enter saves it. Otherwise it opens the stepper.
                      if (draft !== undefined) { commitVital(ci, row.key, !!e.currentTarget.validity?.badInput); return }
                      onOpenStepper(stepperFor(ci, e.currentTarget.getBoundingClientRect()))
                      return
                    }
                    if (e.key === "Escape" && draft !== undefined) { e.stopPropagation(); dropVital(ci, row.key); return }
                    if (e.key === "Escape") { e.currentTarget.blur(); return }
                    if (e.key !== "Tab") return
                    e.preventDefault()
                    const next = nextVitalsField({
                      rowKeys: rows.map(r => r.key),
                      currentKey: row.key,
                      col: ci,
                      colCount,
                    })
                    if (next) inputRefs.current.get(`${next.col}-${next.key}`)?.focus()
                  }}
                  className={`${cellClass} ${copied ? "italic opacity-50" : ""} ${feedback.error ? "ring-1 ring-red-500" : check ? "ring-1 ring-amber-400" : ""}`}
                />
                {message ? (
                  <p id={feedbackId} role={feedback.error || wasRefused ? "alert" : undefined}
                    className={`mt-1 text-xs leading-tight ${feedback.error || wasRefused ? "text-red-600 dark:text-red-400" : "text-amber-600 dark:text-amber-400"}`}>
                    {message}{wasRefused ? ` ${t("vitalNotSaved")}` : ""}
                  </p>
                ) : null}
              </div>
              )
            })}
          </div>
        )
      })}
    </>
  )
}
