"use client"

import { useLocale } from "next-intl"
import { clockTimeFromHhmm, formatClockTime } from "@lospor/core/time-entry"
import { TIMETABLE_MENU_COPY } from "@/components/intraop/timetable-menu-copy"
import { TimeWheel } from "./TimeWheel"

/**
 * A time of day for something logged in a case (10.9.0): the 24-hour wheels, never the browser's own time field (which shows
 * AM/PM in an English browser). It carries no date: the case has a start, and \`instantWithinCase\` turns the hours and minutes
 * into the first such time at or after it. \`outside\` says that no such time exists inside the case.
 */
export function CaseTimeWheel({ value, onChange, outside, testId = "case-time-wheel" }: {
  /** HH:MM */
  value: string
  onChange: (hhmm: string) => void
  outside: boolean
  testId?: string
}) {
  const locale = useLocale() === "bg" ? "bg" : "en"
  const copy = TIMETABLE_MENU_COPY[locale]
  const clock = clockTimeFromHhmm(value) ?? { hour: 0, minute: 0 }
  return (
    <div data-testid={testId} className="flex flex-col items-center gap-1">
      <TimeWheel value={clock} onChange={next => onChange(formatClockTime(next))} labels={copy.wheel} />
      {outside ? <p role="status" data-testid={`${testId}-outside`} className="text-xs font-semibold text-amber-700 dark:text-amber-400">{copy.outsideCase}</p> : null}
    </div>
  )
}
