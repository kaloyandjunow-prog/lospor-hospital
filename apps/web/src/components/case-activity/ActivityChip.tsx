"use client"

import { caseActivityInitials, caseActivityShortName } from "@lospor/core/case-activity"

/** A person in the case, in their colour (10.15.0): initials in a dot, then the name, or the initials alone. */
export function ActivityChip({ name, label, colour, small = false, short = false, initialsOnly = false, testId }: {
  name: string
  label?: string
  colour: string
  small?: boolean
  short?: boolean
  initialsOnly?: boolean
  testId?: string
}) {
  const initials = caseActivityInitials(name)
  if (initialsOnly) {
    return <span data-testid={testId} title={name} className="inline-flex rounded px-1 text-xs font-black leading-4 text-slate-950" style={{ backgroundColor: colour }}>{initials}</span>
  }
  return (
    <span data-testid={testId} title={name} className={`inline-flex max-w-full items-center gap-1 rounded-full font-extrabold text-slate-950 ${small ? "py-px pl-px pr-1.5 text-xs" : "py-0.5 pl-0.5 pr-2 text-xs"}`} style={{ backgroundColor: colour }}>
      <span className={`inline-flex shrink-0 items-center justify-center rounded-full bg-black/20 text-xs font-black ${small ? "h-4 w-4" : "h-5 w-5"}`}>{initials}</span>
      <span className="truncate">{label ?? (short ? caseActivityShortName(name) : name)}</span>
    </span>
  )
}
