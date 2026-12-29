"use client"

import { useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { portalHost } from "@/lib/portal-host"
import { setEditAsker, type EditQuestion } from "@/lib/remote-edit-conflict"

type Asked = EditQuestion & { answer: (choice: "keep" | "replace") => void }

/**
 * "Meanwhile Dr Ivanova recorded heart rate 105. Keep 105 or record 120?" -- asked of the person who saves second, when both
 * changed the same number. Escape keeps what is recorded.
 */
export function EditConflictDialog() {
  const [queue, setQueue] = useState<Asked[]>([])
  const keepButton = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    setEditAsker(question => new Promise(resolve => {
      setQueue(waiting => [...waiting, { ...question, answer: resolve }])
    }))
    return () => setEditAsker(null)
  }, [])
  const asked = queue[0]
  useEffect(() => {
    if (!asked) return
    keepButton.current?.focus()
    // Before the chart's own keys: Escape answers the question, not the popover behind it.
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return
      event.stopPropagation()
      asked.answer("keep")
      setQueue(waiting => waiting.slice(1))
    }
    window.addEventListener("keydown", onKey, true)
    return () => window.removeEventListener("keydown", onKey, true)
  }, [asked])
  if (!asked) return null
  const answer = (choice: "keep" | "replace") => { asked.answer(choice); setQueue(waiting => waiting.slice(1)) }
  const button = "min-h-11 w-full rounded-lg px-4 text-sm font-semibold"
  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4">
      <div role="alertdialog" aria-modal="true" aria-describedby="edit-conflict-message" data-testid="edit-conflict"
        className="w-full max-w-sm space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xl dark:border-[#3a3a3a] dark:bg-[#1f1f1f]">
        <p id="edit-conflict-message" className="text-sm font-medium text-slate-800 dark:text-slate-100">{asked.message}</p>
        <button ref={keepButton} type="button" data-testid="edit-conflict-keep" onClick={() => answer("keep")}
          className={`${button} bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900`}>{asked.keep}</button>
        <button type="button" data-testid="edit-conflict-replace" onClick={() => answer("replace")}
          className={`${button} border border-slate-300 text-slate-800 dark:border-[#4a4a4a] dark:text-slate-100`}>{asked.replace}</button>
      </div>
    </div>,
    portalHost(),
  )
}
