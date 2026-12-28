"use client"

import { useEffect, useRef, useState } from "react"
import { useLocale } from "next-intl"
import { Minus, Plus } from "lucide-react"
import { HoldRepeatButton } from "@/components/HoldRepeatButton"

interface Props {
  // null as well as undefined: a cleared clinical field is stored as null so
  // that the clear reaches the server, and every read below already treats it
  // the same way through `?? min` / `?? ""`. Widened here rather than coalesced
  // at each call site, where it would be easy to coalesce the stored value by
  // mistake and silently turn a clear back into a number.
  value: number | null | undefined
  // Emptying the field emits `null`, never `undefined`. A patch carries
  // `undefined` as "the client did not mention this field", so the server keeps
  // what it has — meaning a cleared measurement silently stayed on the record
  // and the form showed it as empty. `null` is the clear, and it survives.
  onChange: (v: number | null) => void
  min: number
  max: number
  step?: number
  stepFn?: (value: number) => number
  unit?: string
  placeholder?: string
  showSlider?: boolean
  /** Where the slider ends when that is before `max`; a larger number is still typed or stepped to. */
  sliderMax?: number
  /**
   * False: a typed number outside the range is passed on as it is, for a host that judges it itself (the chart's vitals).
   * Otherwise it stays in the box with the range beside it and nothing is recorded for it (null): it is never replaced
   * by the nearest limit, which made 170 into 250 while it was still being typed.
   */
  clampManualInput?: boolean
  /** Told when the box starts or stops holding a number outside the range, for a host whose Confirm must wait for it. */
  onInvalid?: (invalid: boolean) => void
  /** The field's name for a screen reader, when no visible label names it. */
  ariaLabel?: string
}

export function NumberStepper({ value, onChange, min, max, step = 1, stepFn, unit, placeholder = "—", showSlider = false, sliderMax = max, clampManualInput = true, onInvalid, ariaLabel }: Props) {
  const bg = useLocale() === "bg"
  // What is being typed, exactly as typed. It leaves with the field, unless it is outside the range: that stays to be corrected.
  const [draft, setDraft] = useState<string | null>(null)
  const [editing, setEditing] = useState(false)
  const [seenValue, setSeenValue] = useState(value)
  if (value !== seenValue) {
    setSeenValue(value)
    // Changed from outside the box (a unit, another field, another device): the box shows that.
    if (!editing) setDraft(null)
  }
  const typed = draft == null || draft === "" ? null : parseFloat(draft)
  const outOfRange = clampManualInput && typed != null && (typed < min || typed > max)
  // Too low may be a number still being typed (1 of 170); too high can only get higher.
  const warn = outOfRange && (!editing || typed > max)
  const valueRef    = useRef(value)
  const onChangeRef = useRef(onChange)
  useEffect(() => { valueRef.current = value }, [value])
  useEffect(() => { onChangeRef.current = onChange }, [onChange])
  const onInvalidRef = useRef(onInvalid)
  useEffect(() => { onInvalidRef.current = onInvalid }, [onInvalid])
  const toldRef = useRef(false)
  useEffect(() => {
    if (toldRef.current === outOfRange) return
    toldRef.current = outOfRange
    onInvalidRef.current?.(outOfRange)
  }, [outOfRange])
  // A box taken off the screen holds nothing back.
  useEffect(() => () => { if (toldRef.current) onInvalidRef.current?.(false) }, [])

  function clamp(v: number, s = step) {
    const rounded = Math.round(v / s) * s
    const fixed = parseFloat(rounded.toFixed(10))
    return Math.min(max, Math.max(min, fixed))
  }

  /** A typed number is kept as typed, to the decimals the step has: the step is for + and -, not for 120 mL typed in a box that steps by 50. */
  function asTyped(v: number) {
    return parseFloat(v.toFixed(String(step).split(".")[1]?.length ?? 0))
  }

  function increment() {
    setDraft(null)
    const cur = valueRef.current ?? min
    const s = stepFn ? stepFn(cur) : step
    onChangeRef.current(clamp(cur + s, s))
  }
  function decrement() {
    setDraft(null)
    const cur = valueRef.current ?? min
    const s = stepFn ? stepFn(cur) : step
    onChangeRef.current(clamp(cur - s, s))
  }

  function handleInput(e: React.ChangeEvent<HTMLInputElement>) {
    const raw = e.target.value
    setEditing(true)
    setDraft(raw)
    const n = parseFloat(raw)
    if (isNaN(n)) { onChangeRef.current(null); return }
    if (!clampManualInput) { onChangeRef.current(n); return }
    onChangeRef.current(n < min || n > max ? null : asTyped(n))
  }

  function leave() {
    setEditing(false)
    if (!outOfRange) setDraft(null)
  }

  function handleSlider(e: React.ChangeEvent<HTMLInputElement>) {
    setDraft(null)
    onChangeRef.current(clamp(parseFloat(e.target.value)))
  }

  const btnClass = "flex items-center justify-center w-9 h-9 rounded-lg border border-slate-200 dark:border-[#3a3a3a] bg-white dark:bg-[#2a2a2a] text-slate-600 dark:text-[#c0c0c0] hover:bg-slate-50 dark:hover:bg-[#333] hover:border-slate-300 active:bg-slate-100 dark:active:bg-[#3a3a3a] transition-colors"

  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-2">
        <HoldRepeatButton tabIndex={-1} className={btnClass} onStep={decrement}>
          <Minus className="h-3.5 w-3.5" />
        </HoldRepeatButton>

        <div className="flex items-center gap-1 flex-1">
          <input
            type="number"
            aria-label={ariaLabel}
            aria-invalid={warn || undefined}
            value={draft ?? value ?? ""}
            onChange={handleInput}
            onFocus={e => { setEditing(true); e.target.select() }}
            onBlur={leave}
            onKeyDown={e => { if (e.key === "Enter") setEditing(false) }}
            placeholder={placeholder}
            min={min}
            max={max}
            step={step}
            className="w-full text-center text-lg font-semibold text-slate-800 bg-transparent outline-none border-b-2 border-slate-200 focus:border-blue-500 transition-colors pb-0.5 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
          />
          {unit && <span className="text-sm text-slate-400 whitespace-nowrap">{unit}</span>}
        </div>

        <HoldRepeatButton tabIndex={-1} className={btnClass} onStep={increment}>
          <Plus className="h-3.5 w-3.5" />
        </HoldRepeatButton>
      </div>

      {warn && (
        <p role="alert" className="text-center text-xs text-amber-600 dark:text-amber-400">
          {bg ? `Допустимо: ${min}–${max}${unit ? ` ${unit}` : ""}. Не е записано.` : `Allowed: ${min}–${max}${unit ? ` ${unit}` : ""}. Not recorded.`}
        </p>
      )}

      {showSlider && (
        <input
          type="range"
          tabIndex={-1}
          min={min}
          max={Math.min(sliderMax, max)}
          step={step}
          value={value ?? min}
          onChange={handleSlider}
          className="w-full cursor-pointer appearance-none bg-transparent
            [&::-webkit-slider-runnable-track]:h-[2px] [&::-webkit-slider-runnable-track]:rounded-full [&::-webkit-slider-runnable-track]:bg-slate-200 dark:[&::-webkit-slider-runnable-track]:bg-[#3a3a3a]
            [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:mt-[-7px] [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:w-[6px] [&::-webkit-slider-thumb]:rounded-[2px] [&::-webkit-slider-thumb]:bg-slate-400 dark:[&::-webkit-slider-thumb]:bg-[#888] [&::-webkit-slider-thumb]:border-0 [&::-webkit-slider-thumb]:shadow-none
            [&::-moz-range-track]:h-[2px] [&::-moz-range-track]:rounded-full [&::-moz-range-track]:bg-slate-200 dark:[&::-moz-range-track]:bg-[#3a3a3a]
            [&::-moz-range-thumb]:h-4 [&::-moz-range-thumb]:w-[6px] [&::-moz-range-thumb]:rounded-[2px] [&::-moz-range-thumb]:bg-slate-400 dark:[&::-moz-range-thumb]:bg-[#888] [&::-moz-range-thumb]:border-0"
        />
      )}
    </div>
  )
}
