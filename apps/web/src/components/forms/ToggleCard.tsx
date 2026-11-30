"use client"

import { useEffect, useRef, useState, type ReactNode } from "react"

/**
 * A yes/no that is the whole card, not a tick beside it (10.9.0). Pressing anywhere on it switches it; on, it glows. What it
 * explains is not written under it: the hint shows on mouse over or keyboard focus, and on a touch screen for a few seconds
 * after the first press (there is no hover there), so the card stays one line.
 */
export function ToggleCard({ checked, onChange, label, hint, testId, id, disabled = false, className = "" }: {
  checked: boolean
  onChange: (next: boolean) => void
  label: ReactNode
  hint?: string
  testId?: string
  id?: string
  disabled?: boolean
  className?: string
}) {
  const [touched, setTouched] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current) }, [])
  const tone = checked
    ? "border-blue-500 bg-blue-50 text-blue-900 shadow-[0_0_14px_rgba(59,130,246,0.45)] dark:border-blue-400 dark:bg-blue-950/40 dark:text-blue-100 dark:shadow-[0_0_14px_rgba(96,165,250,0.4)]"
    : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 dark:border-[#2e2e2e] dark:bg-[#1c1c1c] dark:text-slate-200 dark:hover:border-[#444]"
  return (
    <div className={`group relative ${className}`}>
      <button
        type="button"
        role="switch"
        id={id}
        aria-checked={checked}
        disabled={disabled}
        data-testid={testId}
        title={hint}
        onClick={event => {
          onChange(!checked)
          // A touch press has no hover: show the hint for a moment.
          if ((event.nativeEvent as PointerEvent).pointerType === "touch" || (event.nativeEvent as PointerEvent).pointerType === "pen") {
            setTouched(true)
            if (timer.current) clearTimeout(timer.current)
            timer.current = setTimeout(() => setTouched(false), 4000)
          }
        }}
        className={`min-h-11 w-full rounded-xl border-2 px-4 py-3 text-left text-sm font-semibold transition-all disabled:opacity-50 ${tone}`}
      >
        {label}
      </button>
      {hint ? (
        <span
          role="tooltip"
          data-testid={testId ? `${testId}-hint` : undefined}
          className={`pointer-events-none absolute left-2 right-2 top-full z-20 mt-1 rounded-lg bg-slate-900 px-3 py-2 text-xs font-normal text-white shadow-lg transition-opacity dark:bg-slate-700 ${touched ? "opacity-100" : "opacity-0 group-hover:opacity-100 group-has-[:focus-visible]:opacity-100"}`}
        >
          {hint}
        </span>
      ) : null}
    </div>
  )
}
