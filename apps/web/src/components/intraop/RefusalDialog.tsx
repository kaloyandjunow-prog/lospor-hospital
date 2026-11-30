"use client"

import { useEffect, useRef } from "react"

/**
 * The server refused an entry (10.9.0): said in a dialog that waits for the clinician, not a toast that goes by. The entry
 * has already been taken off the chart; the dialog says why, in the timeline rule's own words.
 */
export function RefusalDialog({ message, title, okLabel, onClose }: {
  message: string | null
  title: string
  okLabel: string
  onClose: () => void
}) {
  const ok = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!message) return
    ok.current?.focus()
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose() }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [message, onClose])
  if (!message) return null
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4" data-testid="refusal-dialog-backdrop">
      <div role="alertdialog" aria-modal="true" aria-labelledby="refusal-dialog-title" aria-describedby="refusal-dialog-message" data-testid="refusal-dialog"
        className="w-full max-w-sm space-y-3 rounded-xl border border-red-200 bg-white p-4 shadow-xl dark:border-red-900 dark:bg-[#1f1f1f]">
        <h2 id="refusal-dialog-title" className="text-base font-bold text-red-700 dark:text-red-400">{title}</h2>
        <p id="refusal-dialog-message" className="text-sm text-slate-700 dark:text-slate-200">{message}</p>
        <button ref={ok} type="button" data-testid="refusal-dialog-ok" onClick={onClose}
          className="min-h-11 w-full rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white dark:bg-slate-100 dark:text-slate-900">{okLabel}</button>
      </div>
    </div>
  )
}
