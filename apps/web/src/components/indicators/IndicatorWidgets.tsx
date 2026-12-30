"use client"

import { useTranslations } from "next-intl"
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import type { ReactNode } from "react"
import { SUPPRESS_BELOW } from "@lospor/core/indicators"
import type { IndicatorConfig, IndicatorsReport, IndicatorTrends, Share, Spread, Tally } from "@lospor/core/indicators"
import { calendarDayKey } from "@lospor/core/dashboard-date-scope"

export type IndicatorResponse = {
  period: { from: string; to: string }
  pending: number
  config: IndicatorConfig
  filters: { theatres: { id: string; name: string }[]; anaesthesiologists: { id: string; name: string }[]; procedures: string[]; procedureNamesBg?: Record<string, string> }
  report: IndicatorsReport
  /** With all time only (10.10). */
  trends?: IndicatorTrends
}
/** `period` "all" (10.10) is every case ever recorded; empty, the from–to days apply. */
export type IndicatorFilters = { period: "" | "all"; from: string; to: string; theatre: string; assignee: string; mode: string; asa: string; procedure: string }

const DAY = 86_400_000
/** The quick periods, as on the PWA (10.10): the last 30 days, 90 days, a year, or all time. */
export const PERIOD_DAYS = [30, 90, 365] as const
export function lastDays(days: number, now = new Date()): Pick<IndicatorFilters, "period" | "from" | "to"> {
  return { period: "", from: calendarDayKey(new Date(now.getTime() - (days - 1) * DAY)), to: calendarDayKey(now) }
}
type Translate = ReturnType<typeof useTranslations<"indicators">>

/** How many cases a figure rests on: one to four are not told. */
export function caseCount(n: number, t: Translate): string { return n > 0 && n < SUPPRESS_BELOW ? t("fewer") : String(n) }
/** An operation in the reader's language; the group's English name is what is stored and filtered by. */
export function procedureName(name: string, data: IndicatorResponse | null | undefined, locale: string): string {
  return locale === "bg" ? data?.filters.procedureNamesBg?.[name] ?? name : name
}
export function percent(value: number): string { return `${Math.round(value * 100)} %` }
/** A share or a median that is withheld says why; one with no cases at all is a dash. */
export function share(value: Share, t: Translate): string { return value.of === 0 ? "—" : value.share == null ? t("tooFew") : `${percent(value.share)} (${value.count}/${value.of})` }
export function spread(value: Spread, unit: string, t: Translate): string { return value.n === 0 ? "—" : value.median == null ? t("tooFew") : `${value.median}${unit ? ` ${unit}` : ""} (${value.q1}–${value.q3})` }

const AGENT_BG: Record<string, string> = { sevoflurane: "Севофлуран", desflurane: "Десфлуран", isoflurane: "Изофлуран" }
export function agentName(key: string, lang: "en" | "bg"): string { return lang === "bg" ? AGENT_BG[key] ?? key : key.charAt(0).toUpperCase() + key.slice(1) }

export function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return <section id={`indicators-${id}`} data-testid={`indicators-${id}`} className="space-y-3"><h2 className="text-lg font-bold text-slate-800 dark:text-slate-100 border-b border-slate-200 dark:border-[#2e2e2e] pb-1">{title}</h2>{children}</section>
}
export function Panel({ title, children }: { title: string; children: ReactNode }) {
  return <div className="rounded-xl border border-slate-200 dark:border-[#2e2e2e] bg-white dark:bg-[#1a1a1a] p-3 min-w-0"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-2">{title}</p>{children}</div>
}
export function Figure({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return <div className="rounded-xl border border-slate-200 dark:border-[#2e2e2e] bg-white dark:bg-[#1a1a1a] p-3 min-w-0"><p className="text-xs text-slate-500 dark:text-slate-400">{label}</p><p className="text-lg font-bold text-slate-800 dark:text-slate-100 tabular-nums mt-0.5">{value}</p>{sub && <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{sub}</p>}</div>
}
export function TallyList({ rows, label }: { rows: Tally[]; label: (key: string) => string }) {
  const t = useTranslations("indicators")
  if (!rows.length) return <p className="text-sm text-slate-400">—</p>
  const max = Math.max(1, ...rows.map(row => row.count ?? 0))
  return <ul className="space-y-1">{rows.map(row => <li key={row.key} className="text-sm"><div className="flex justify-between gap-2"><span className="truncate">{label(row.key)}</span><span className="tabular-nums text-slate-500">{row.count ?? t("fewer")}</span></div>{row.count != null && <div className="h-1 rounded bg-blue-500/70 dark:bg-blue-400/60" style={{ width: `${(row.count / max) * 100}%` }} />}</li>)}</ul>
}
export function SpreadList({ rows, unit, t }: { rows: { key: string; label: string; spread: Spread }[]; unit: string; t: Translate }) {
  if (!rows.length) return <p className="text-sm text-slate-400">—</p>
  return <ul className="space-y-1 text-sm">{rows.map(row => <li key={row.key} className="flex justify-between gap-2"><span className="truncate">{row.label} <span className="text-slate-400">n={caseCount(row.spread.n, t)}</span></span><span className="tabular-nums text-slate-500 shrink-0">{spread(row.spread, unit, t)}</span></li>)}</ul>
}
export function TallyChart({ rows }: { rows: Tally[] }) {
  const t = useTranslations("indicators")
  // One to four cases: a small grey bar that says "<5". Drawn as nothing, such a week read as one without work.
  const data = rows.map(row => ({ key: row.key.replace(/^\d{4}-/, ""), count: row.count ?? undefined, few: row.count == null ? 1 : undefined }))
  return <div className="h-48"><ResponsiveContainer width="100%" height="100%"><BarChart data={data} margin={{ top: 4, right: 4, bottom: 0, left: -24 }}><CartesianGrid strokeDasharray="3 3" stroke="currentColor" strokeOpacity={0.12} /><XAxis dataKey="key" tick={{ fontSize: 12 }} interval="preserveStartEnd" /><YAxis allowDecimals={false} tick={{ fontSize: 12 }} /><Tooltip cursor={{ fillOpacity: 0.08 }} formatter={(value, _name, item) => [item.dataKey === "few" ? t("fewer") : value, t("bandCases")]} /><Bar dataKey="count" stackId="cases" fill="#3b82f6" radius={[3, 3, 0, 0]} /><Bar dataKey="few" stackId="cases" fill="#94a3b8" radius={[3, 3, 0, 0]} /></BarChart></ResponsiveContainer></div>
}
function HeatmapRow({ label, values, max }: { label: string; values: (number | null)[]; max: number }) {
  return <><span className="pr-1 text-right leading-4">{label}</span>{values.map((value, hour) => <span key={hour} title={value == null ? "<5" : String(value)} className="h-4 rounded-sm" style={{ background: value ? `rgba(59,130,246,${0.15 + 0.85 * (value / max)})` : value === null ? "rgba(148,163,184,0.25)" : "rgba(148,163,184,0.08)" }} />)}</>
}
export function Heatmap({ cells, locale }: { cells: (number | null)[][]; locale: string }) {
  const order = [1, 2, 3, 4, 5, 6, 0]
  const days = order.map(day => new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: "UTC" }).format(new Date(Date.UTC(2026, 0, 4 + day))))
  const max = Math.max(1, ...cells.flat().map(value => value ?? 0))
  return <div className="overflow-x-auto"><div className="grid gap-px text-xs text-slate-400" style={{ gridTemplateColumns: "2.5rem repeat(24, minmax(0.9rem, 1fr))" }}><span />{Array.from({ length: 24 }, (_, hour) => <span key={hour} className="text-center">{hour % 3 === 0 ? hour : ""}</span>)}{order.map((day, row) => <HeatmapRow key={day} label={days[row]} values={cells[day]} max={max} />)}</div></div>
}
export function FilterBar({ filters, set, setPeriod, data, onClear, locale }: { filters: IndicatorFilters; set: (key: keyof IndicatorFilters) => (value: string) => void; setPeriod: (period: Pick<IndicatorFilters, "period" | "from" | "to">) => void; data: IndicatorResponse | null; onClear: () => void; locale: string }) {
  const t = useTranslations("indicators")
  const input = "rounded-lg border border-slate-200 dark:border-[#3a3a3a] bg-white dark:bg-[#1a1a1a] px-2.5 py-1.5 text-sm text-slate-700 dark:text-slate-200"
  const changed = filters.theatre || filters.assignee || filters.mode || filters.asa || filters.procedure
  const today = calendarDayKey(new Date())
  const activeDays = filters.period === "all" ? null : PERIOD_DAYS.find(days => filters.to === today && filters.from === lastDays(days).from) ?? null
  const chip = (active: boolean) => `rounded-lg border px-2.5 py-1.5 text-sm font-semibold ${active ? "border-blue-500 bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300" : "border-slate-200 dark:border-[#3a3a3a] text-slate-600 dark:text-slate-300 hover:border-blue-400"}`
  return <div className="flex flex-wrap items-end gap-2" data-testid="indicators-filters"><div role="group" className="flex flex-wrap gap-1.5" data-testid="indicators-periods">{PERIOD_DAYS.map(days => <button key={days} type="button" aria-pressed={activeDays === days} onClick={() => setPeriod(lastDays(days))} className={chip(activeDays === days)}>{t(days === 30 ? "period30" : days === 90 ? "period90" : "period365")}</button>)}<button type="button" data-testid="indicators-period-all" aria-pressed={filters.period === "all"} onClick={() => setPeriod({ period: "all", from: filters.from, to: filters.to })} className={chip(filters.period === "all")}>{t("periodAll")}</button></div>{filters.period !== "all" && <><label className="text-xs text-slate-500">{t("from")}<input type="date" value={filters.from} max={filters.to} onChange={event => set("from")(event.target.value)} className={`block ${input}`} /></label><label className="text-xs text-slate-500">{t("to")}<input type="date" value={filters.to} min={filters.from} onChange={event => set("to")(event.target.value)} className={`block ${input}`} /></label></>}{(data?.filters.theatres.length ?? 0) > 0 && <select aria-label={t("theatre")} value={filters.theatre} onChange={event => set("theatre")(event.target.value)} className={input}><option value="">{t("allTheatres")}</option>{data!.filters.theatres.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}<option value="none">{t("noTheatre")}</option></select>}<select aria-label={t("clinician")} data-testid="indicators-filter-assignee" value={filters.assignee} onChange={event => set("assignee")(event.target.value)} className={input}><option value="">{t("allAnaesthesiologists")}</option>{data?.filters.anaesthesiologists.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select><select aria-label={t("byMode")} value={filters.mode} onChange={event => set("mode")(event.target.value)} className={input}><option value="">{t("allModes")}</option><option value="ADULT">{t("adults")}</option><option value="PEDIATRIC">{t("pediatric")}</option></select><select aria-label={t("asa")} value={filters.asa} onChange={event => set("asa")(event.target.value)} className={input}><option value="">{t("allAsa")}</option>{["I", "II", "III", "IV", "V", "VI"].map(value => <option key={value} value={value}>ASA {value}</option>)}</select>{(data?.filters.procedures.length ?? 0) > 0 && <select aria-label={t("durationByProcedure")} value={filters.procedure} onChange={event => set("procedure")(event.target.value)} className={`${input} max-w-[14rem]`}><option value="">{t("allProcedures")}</option>{data!.filters.procedures.map(item => <option key={item} value={item}>{procedureName(item, data, locale)}</option>)}</select>}{changed && <button type="button" onClick={onClear} className="text-sm font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 px-2 py-1.5">{t("clear")}</button>}</div>
}
