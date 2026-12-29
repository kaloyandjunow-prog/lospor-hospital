"use client"

import { useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { useLocale, useTranslations } from "next-intl"
import { caseActivityInitials } from "@lospor/core/case-activity"
import { casePresenceLabel } from "@lospor/core/case-presence"
import { ACTIVITY_YOU_COLOUR, useCaseActivitySectionLabel, useCaseActivityView } from "@/hooks/useCaseActivity"
import { useCaseActivityStore } from "@/lib/case-activity-store"

/** The place kept for it in the page's header (app layout). */
export const CASE_PRESENCE_SLOT = "case-presence-slot"
const SHOWN = 3

/**
 * Who else has the case open (10.8.0): a circle with initials per person in the page's header, as on the PWA. Nothing on the
 * page moves when somebody comes or goes. A click names them and, while the hospital has editing cues on (10.15.0),
 * says where in the case each one is. Not a lock: only a notice.
 */
export function CasePresenceBanner({ caseId, enabled = true }: { caseId: string | null; enabled?: boolean }) {
  const locale = useLocale()
  const t = useTranslations("caseActivity")
  const snapshot = useCaseActivityStore(caseId, enabled)
  const view = useCaseActivityView(snapshot)
  const sectionLabel = useCaseActivitySectionLabel()
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    if (!open) return
    const outside = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false) }
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false) }
    document.addEventListener("pointerdown", outside)
    document.addEventListener("keydown", escape)
    return () => { document.removeEventListener("pointerdown", outside); document.removeEventListener("keydown", escape) }
  }, [open])

  const label = view.enabled ? "" : casePresenceLabel(snapshot.presence, locale === "bg" ? "bg" : "en")
  const present = snapshot.presence?.people ?? []
  const others = present.filter(person => !person.you)
  const people = view.enabled
    ? view.others.map(person => ({ key: person.userId, name: person.name, colour: view.colourOf(person.userId), section: person.section }))
    // Without cues: the others, or the reader's own second screen.
    : label ? (others.length > 0 ? others : present).map((person, index) => ({ key: `${index}`, name: person.name, colour: ACTIVITY_YOU_COLOUR, section: null })) : []
  if (people.length === 0) return null

  const title = view.enabled ? t("inCaseNow") : label
  const lines = people.map(person => person.section ? `${person.name} — ${sectionLabel(person.section)}` : person.name)
  const said = view.enabled ? `${title}: ${lines.join(", ")}` : title
  return createPortal(
    <span ref={root} className="no-print relative inline-flex shrink-0">
      <button type="button" data-testid="case-presence" aria-label={said} title={said} aria-expanded={open} onClick={() => setOpen(shown => !shown)}
        className="inline-flex min-h-11 min-w-11 items-center justify-center">
        {people.slice(0, SHOWN).map((person, index) => (
          <span key={person.key} data-testid={`case-presence-person-${person.key}`} style={{ backgroundColor: person.colour }}
            className={`inline-flex h-8 w-8 items-center justify-center rounded-full border-2 border-white text-xs font-black text-slate-950 dark:border-[#1c1c1c] ${index ? "-ml-2" : ""}`}>
            {caseActivityInitials(person.name)}
          </span>
        ))}
        {people.length > SHOWN ? <span className="ml-0.5 text-xs font-extrabold text-slate-600 dark:text-slate-300">{`+${people.length - SHOWN}`}</span> : null}
      </button>
      {open ? (
        <span role="status" data-testid="case-presence-list"
          className="absolute right-0 top-full z-10 w-max max-w-[80vw] space-y-1 rounded-lg border border-slate-200 bg-white p-3 text-sm text-slate-800 shadow-xl dark:border-[#3a3a3a] dark:bg-[#1f1f1f] dark:text-slate-100">
          <span className="block font-semibold">{title}</span>
          {view.enabled ? lines.map((line, index) => <span key={people[index].key} className="block">{line}</span>) : null}
        </span>
      ) : null}
    </span>,
    document.getElementById(CASE_PRESENCE_SLOT) ?? document.body,
  )
}
