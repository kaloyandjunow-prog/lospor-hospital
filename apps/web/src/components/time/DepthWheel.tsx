"use client"

import { useEffect, useRef } from "react"
import { tubeDepthFromDigits } from "@lospor/core/airway-smart"
import { Wheel } from "./Wheel"

/** Digits typed this long apart begin a new depth, as on the time wheels. */
const TYPING_PAUSE_MS = 1500

/** A tube's depth in cm (10.18.0), on the same wheel as the time: turned by a finger, the mouse wheel, the arrows or typed digits. */
export function DepthWheel({ values, value, onChange, label, testId = "depth-wheel" }: {
  values: number[]
  value: number
  onChange: (value: number) => void
  label: string
  testId?: string
}) {
  const root = useRef<HTMLDivElement | null>(null)
  const typed = useRef({ digits: "", at: 0 })
  useEffect(() => { root.current?.focus({ preventScroll: true }) }, [])

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const now = Date.now()
    const kept = now - typed.current.at > TYPING_PAUSE_MS ? "" : typed.current.digits
    if (/^\d$/.test(event.key)) typed.current = { digits: (kept + event.key).slice(-4), at: now }
    else if (event.key === "Backspace" && kept) typed.current = { digits: kept.slice(0, -1), at: now }
    else return
    event.preventDefault()
    const depth = tubeDepthFromDigits(typed.current.digits, values)
    if (depth != null) onChange(depth)
  }

  return (
    <div ref={root} tabIndex={-1} role="group" aria-label={label} data-testid={testId} onKeyDown={onKeyDown}
      className="flex w-fit items-center gap-1 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-blue-500">
      <Wheel values={values} value={value} label={label} testId={`${testId}-column`} onChange={onChange} />
      <span className="text-lg font-bold text-slate-500">cm</span>
    </div>
  )
}
