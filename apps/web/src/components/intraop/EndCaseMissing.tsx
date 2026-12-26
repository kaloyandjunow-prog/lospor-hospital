"use client"

import { useState } from "react"
import { askedAtCaseEnd, caseReadiness, type IntraopArea, type ReadinessKind } from "@lospor/core/case-readiness"
import { READINESS_COPY } from "@/components/case-summary/readiness-labels"
import { serverNow } from "@/lib/intraop-clock"

const TEXT = {
  en: { title: "Missing", required: "The case cannot be ended without the ones marked “required”.", optional: "Fill in here, or end without it.", needed: "required", goTo: "Go to", noComplications: "No complications" },
  bg: { title: "Липсва", required: "Без отбелязаното като „задължително“ случаят не може да се приключи.", optional: "Попълнете тук или приключете без него.", needed: "задължително", goTo: "Към", noComplications: "Без усложнения" },
} as const

/**
 * What the window's first part settles: something still running, an entry after the end, a stop entered ahead. They have
 * their own answers there and keep its Confirm locked, so they are not listed a second time.
 */
const SETTLED_IN_END_CASE: ReadonlySet<string> = new Set(["running_at_case_end", "entries_after_case_end", "unconfirmed_stops"])

export type EndCaseMissingItem = { kind: ReadinessKind; area: IntraopArea; required: boolean }
export type EndCaseAnswer = { key: string; label: string; on: boolean; toggle: () => void }
export type EndCaseMissing = {
  locale: "en" | "bg"
  /** What the record lacks, judged as ended at `endAt` (null: now), read at the moment of asking. */
  items: (endAt: string | null) => EndCaseMissingItem[]
  /** The answers that can be given in the window itself; none for a part that needs its own form. */
  answers: (kind: ReadinessKind) => EndCaseAnswer[]
  onGo: (area: IntraopArea) => void
}

/** The intraoperative parts still missing. Preop and postop wait for the summary: recovery has not happened yet. */
export function endCaseMissingItems(record: Record<string, unknown>, endAt: string | null): EndCaseMissingItem[] {
  const check = caseReadiness(
    { clinicalMode: "ADULT", preop: {}, intraop: { ...record, endedAt: endAt ?? serverNow().toISOString() }, postop: null },
    { omitPostop: true },
  )
  return [...check.blockers, ...check.warnings].flatMap(item => item.target.stage === "intraop" && item.target.area && !SETTLED_IN_END_CASE.has(item.kind) && askedAtCaseEnd(item.kind)
    ? [{ kind: item.kind, area: item.target.area, required: item.severity === "blocker" }] : [])
}

/** The check of the record for the End case window, with the one-tap answers written into the form. */
export function endCaseMissing({ record, locale, positions, setField, onGo }: {
  record: () => Record<string, unknown>
  locale: "en" | "bg"
  positions: ReadonlyArray<{ value: string; label: string }>
  setField: (field: "positions" | "complications", value: string[] | string) => void
  onGo: (area: IntraopArea) => void
}): EndCaseMissing {
  return {
    locale, onGo,
    items: endAt => endCaseMissingItems(record(), endAt),
    answers: kind => {
      if (kind === "missing_position") {
        const chosen = (record().positions ?? []) as string[]
        return positions.map(({ value, label }) => {
          const on = chosen.includes(value)
          return { key: value, label, on, toggle: () => setField("positions", on ? chosen.filter(item => item !== value) : [...chosen, value]) }
        })
      }
      if (kind === "missing_complication_documentation") {
        const label = TEXT[locale].noComplications
        const on = record().complications === label
        return [{ key: "none", label, on, toggle: () => setField("complications", on ? "" : label) }]
      }
      return []
    },
  }
}

/** The second part of the End case window: each missing part with its answer, or a way to it. */
export function EndCaseMissingPart({ missing, items, onChanged, onLeave }: {
  missing: EndCaseMissing
  items: EndCaseMissingItem[]
  /** The record changed: the window asks again what is missing. */
  onChanged: () => void
  onLeave: () => void
}) {
  // A part answered here stays listed, so the answer can be seen and changed.
  const [asked, setAsked] = useState(items)
  const fresh = items.filter(item => !asked.some(known => known.kind === item.kind))
  if (fresh.length > 0) setAsked([...asked, ...fresh])
  const shown = asked.filter(item => items.some(open => open.kind === item.kind) || missing.answers(item.kind).some(answer => answer.on))
  if (shown.length === 0) return null
  const text = TEXT[missing.locale]
  return (
    <section data-testid="end-case-missing" className="mt-4 rounded-xl border border-amber-300 bg-amber-50 px-3 py-3 dark:border-amber-600/60 dark:bg-amber-950/30">
      <h3 className="text-sm font-bold text-amber-900 dark:text-amber-200">{text.title}</h3>
      <p className="text-xs text-amber-800 dark:text-amber-300">{items.some(item => item.required) ? text.required : text.optional}</p>
      <ul className="mt-2 space-y-2">
        {shown.map(item => {
          const answers = missing.answers(item.kind)
          return (
            <li key={item.kind} data-testid={`end-case-missing-${item.kind}`} className="space-y-1">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                {READINESS_COPY[missing.locale][item.kind]}{item.required ? <span className="ml-1 text-rose-600 dark:text-rose-300">· {text.needed}</span> : null}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {answers.map(answer => (
                  <button key={answer.key} type="button" aria-pressed={answer.on} onClick={() => { answer.toggle(); onChanged() }}
                    className={`rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors ${answer.on
                      ? "border-emerald-500 bg-emerald-500 text-white"
                      : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-[#444] dark:bg-transparent dark:text-slate-200 dark:hover:bg-[#2a2a2a]"}`}>
                    {answer.on ? "✓ " : ""}{answer.label}
                  </button>
                ))}
                {answers.length === 0 ? (
                  <button type="button" onClick={() => { onLeave(); missing.onGo(item.area) }}
                    className="rounded-full border border-amber-400 bg-white px-2.5 py-1 text-xs font-semibold text-amber-800 hover:bg-amber-100 dark:border-amber-500/50 dark:bg-transparent dark:text-amber-300">
                    {text.goTo} →
                  </button>
                ) : null}
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
