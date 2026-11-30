"use client"

import { useEffect, useRef } from "react"
import { parseTypedTime, type ClockTime } from "@lospor/core/time-entry"
import { Wheel } from "./Wheel"

const HOURS = Array.from({ length: 24 }, (_, i) => i)
const MINUTES = Array.from({ length: 60 }, (_, i) => i)
const two = (value: number) => String(value).padStart(2, "0")
/** Digits typed this long apart begin a new time. */
const TYPING_PAUSE_MS = 1500

/**
 * The one way to enter a time on the web (10.8.0): two looping wheels, hours 00-23 and minutes 00-59. Opens on the value it
 * is given (now, or the item's own time).
 *
 * There is no box to type in (10.9.0): digits typed on a keyboard while the wheels are open turn them -- 2243 sets 22:43 --
 * and Backspace takes the last digit back. A pause starts a new time. A finger turns the wheels.
 */
export function TimeWheel({ value, onChange, labels }: {
  value: ClockTime
  onChange: (value: ClockTime) => void
  labels: { hours: string; minutes: string; typed: string }
}) {
  const root = useRef<HTMLDivElement | null>(null)
  const typed = useRef({ digits: "", at: 0 })
  // The keyboard reaches the wheels at once: they take the focus when they open (a press elsewhere moves it on as usual).
  useEffect(() => { root.current?.focus({ preventScroll: true }) }, [])

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const now = Date.now()
    const fresh = now - typed.current.at > TYPING_PAUSE_MS
    if (/^\d$/.test(event.key)) {
      event.preventDefault()
      typed.current = { digits: ((fresh ? "" : typed.current.digits) + event.key).slice(-4), at: now }
    } else if (event.key === "Backspace" && !fresh && typed.current.digits) {
      event.preventDefault()
      typed.current = { digits: typed.current.digits.slice(0, -1), at: now }
    } else return
    const parsed = typed.current.digits.length >= 3 ? parseTypedTime(typed.current.digits) : null
    if (parsed) onChange(parsed)
  }

  return (
    <div
      ref={root}
      tabIndex={-1}
      role="group"
      aria-label={labels.typed}
      data-testid="time-wheel"
      onKeyDown={onKeyDown}
      className="flex items-center justify-center gap-1 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
    >
      <Wheel values={HOURS} value={value.hour} format={two} label={labels.hours} testId="time-wheel-hours" onChange={hour => onChange({ ...value, hour })} />
      <span className="text-2xl font-bold text-slate-500">:</span>
      <Wheel values={MINUTES} value={value.minute} format={two} label={labels.minutes} testId="time-wheel-minutes" onChange={minute => onChange({ ...value, minute })} />
    </div>
  )
}

