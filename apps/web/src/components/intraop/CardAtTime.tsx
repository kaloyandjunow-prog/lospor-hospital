"use client"

import { useState } from "react"
import { CaseTimeWheel } from "@/components/time/CaseTimeWheel"

/**
 * "At a time" on a card row (ROSC, ROSB, Death, resolved): the one time entry of the app, the 24-hour wheels, never a box to
 * type in. The button opens the wheels on the time it is now in the case; Done writes the entry at the chosen time. A time
 * that belongs to no day of the case is said so and cannot be taken.
 */
export function CardAtTime({ label, done, nowHhmm, resolves, onPick, readOnly, testId }: {
  label: string
  done: string
  /** The time it is now in the case, "14:05": where the wheels open. */
  nowHhmm: string
  /** The instant a "14:05" means in the case, or null when it belongs to no day of it. */
  resolves: (hhmm: string) => boolean
  onPick: (hhmm: string) => void
  readOnly: boolean
  testId: string
}) {
  const [open, setOpen] = useState(false)
  const [hhmm, setHhmm] = useState(nowHhmm)
  const valid = resolves(hhmm)
  return (
    <>
      <button type="button" style={{ pointerEvents: "auto" }} disabled={readOnly} data-testid={testId} aria-expanded={open}
        onClick={() => { if (!open) setHhmm(nowHhmm); setOpen(!open) }}
        className="text-xs px-2.5 py-1 rounded-full border border-slate-300 dark:border-slate-600 disabled:opacity-50">
        {label}
      </button>
      {open ? (
        <div style={{ pointerEvents: "auto" }} className="basis-full flex flex-col items-center gap-2 py-1">
          <CaseTimeWheel value={hhmm} onChange={setHhmm} outside={!valid} testId={`${testId}-wheel`} />
          <button type="button" disabled={readOnly || !valid} data-testid={`${testId}-ok`}
            onClick={() => { onPick(hhmm); setOpen(false) }}
            className="text-xs px-3 py-1 rounded-full border border-emerald-400 text-emerald-600 disabled:opacity-50">
            {done}
          </button>
        </div>
      ) : null}
    </>
  )
}
