import type { VitalKey } from "@/types/timetable"
import { useCallback, useRef, useState } from "react"
import { type IntraopVitalKey } from "@lospor/core/intraop-vitals"
import { evaluateVitalInput, type WebVitalFeedback } from "@/lib/intraop-vital-entry"

/** A number a cell did not take: the cell went back to what is saved, and says why. */
export type RefusedVital = { cell: string; feedback: WebVitalFeedback }

/**
 * Vital text on its way into the chart, keyed "${col}-${key}".
 *
 * Typed in a cell it waits there until the cell is left or Enter is pressed
 * (10.18.0): saving each keystroke stored 18 on the way from 98 to 184, which
 * the cell then refused. A number that cannot be one is not stored; the cell
 * shows the saved value again with the reason under it. The entry popover
 * commits as before, and keeps an impossible value on screen.
 */
export function useVitalDraftEntry({
  setVitalCell,
  cvpUnit,
}: {
  setVitalCell: (col: number, key: VitalKey, raw: string) => void
  cvpUnit: "mmHg" | "cmH2O"
}) {
  const [vitalDrafts, setVitalDrafts] = useState<Record<string, string>>({})
  const draftsRef = useRef<Record<string, string>>({})
  const [refusedVital, setRefusedVital] = useState<RefusedVital | null>(null)
  const [activeVitalCell, setActiveVitalCell] = useState<string | null>(null)

  const writeDraft = useCallback((cellKey: string, raw: string | undefined) => {
    if (draftsRef.current[cellKey] === raw) return
    const next = { ...draftsRef.current }
    if (raw === undefined) delete next[cellKey]
    else next[cellKey] = raw
    draftsRef.current = next
    setVitalDrafts(next)
  }, [])

  /** Typing in a cell: shown there, not saved yet. */
  const typeVital = useCallback((col: number, key: VitalKey, raw: string) => {
    setRefusedVital(null)
    writeDraft(`${col}-${key}`, raw)
  }, [writeDraft])

  /** Typing given up: the saved value again. */
  const dropVital = useCallback((col: number, key: VitalKey) => writeDraft(`${col}-${key}`, undefined), [writeDraft])

  /** The cell was left, or Enter pressed. `unreadable`: the box holds something the browser cannot read as a number. */
  const commitVital = useCallback((col: number, key: VitalKey, unreadable = false) => {
    const cellKey = `${col}-${key}`
    const raw = draftsRef.current[cellKey]
    if (raw === undefined && !unreadable) return
    const feedback = evaluateVitalInput(key as IntraopVitalKey, unreadable ? "?" : raw!, key === "cvp" ? cvpUnit : "mmHg")
    writeDraft(cellKey, undefined)
    if (feedback.error) { setRefusedVital({ cell: cellKey, feedback }); return }
    setVitalCell(col, key, feedback.value == null ? "" : String(feedback.value))
  }, [setVitalCell, cvpUnit, writeDraft])

  const setVital = useCallback((col: number, key: VitalKey, raw: string) => {
    const cellKey = `${col}-${key}`
    const feedback = evaluateVitalInput(
      key as IntraopVitalKey,
      raw,
      key === "cvp" ? cvpUnit : "mmHg",
    )
    if (feedback.error) {
      writeDraft(cellKey, raw)
      return
    }
    writeDraft(cellKey, undefined)
    setRefusedVital(null)
    setVitalCell(col, key, feedback.value == null ? "" : String(feedback.value))
  }, [setVitalCell, cvpUnit, writeDraft])

  /** True when the cell's own draft (not yet committed) still fails validation. */
  const hasBlockingDraft = useCallback((col: number, key: VitalKey) => {
    const draft = vitalDrafts[`${col}-${key}`]
    return draft !== undefined && evaluateVitalInput(
      key as IntraopVitalKey,
      draft,
      key === "cvp" ? cvpUnit : "mmHg",
    ).error
  }, [vitalDrafts, cvpUnit])

  return { vitalDrafts, activeVitalCell, setActiveVitalCell, setVital, typeVital, dropVital, commitVital, refusedVital, hasBlockingDraft }
}
