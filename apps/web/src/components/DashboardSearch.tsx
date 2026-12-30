"use client"

import { caseMatchesQuery } from "@lospor/core/bulgarian-search"
import { caseDate } from "@lospor/core/dashboard-date-scope"
import { caseTeamLabel } from "@lospor/core/case-team"
import { useState } from "react"
import { isNurseAccountRole } from "@lospor/core/clinical-roles"
import { useLocale, useTranslations } from "next-intl"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Search, X, FileText, Printer } from "lucide-react"
import { DeleteDraftButton } from "@/components/DeleteDraftButton"
import { HandoverButton } from "@/components/HandoverButton"
import { TheatreButton } from "@/components/TheatreButton"
import { CaseRowMenu } from "@/components/CaseRowMenu"
import { CancelProcedureButton, UndoCancellationButton } from "@/components/CancelProcedureButton"
import { cancellationAllowed, cancellationReasonLabel } from "@lospor/core/case-cancellation"
import { plannedProcedureLabel } from "@lospor/core/procedure-codes"
import type { CaseTheatreView, OperatingTheatre } from "@lospor/core/operating-theatres"
import { displayClinicalCode } from "@/lib/clinical-display"
import { caseIsWritable } from "@/lib/case-capabilities"
import { displayPediatricAge } from "@lospor/core/pediatric"
import { preopReadyForAllocation } from "@lospor/core/clinical-validation"
import { readPatientDisplay } from "@/lib/hospital-patient-reference"
import { anaesthesiaRunning, dashboardDayLabel, dashboardSections, departmentClock } from "@/lib/dashboard-order"

type CaseRow = {
  id: string
  caseCode: string | null
  /** The full ИЗ № and the first six digits of a known ЕГН, while the site shows them (hospital 1.8.0). */
  patientDisplay?: unknown
  status: string
  createdAt: Date
  userId: string
  preop?: {
    diagnosis?: string | null
    plannedProcedure?: string | null
    ageYears?: number | null
    ageValue?: number | null
    ageUnit?: "DAYS" | "MONTHS" | "YEARS" | null
    sex?: string | null
    asaScore?: string | null
    procedureUndetermined?: boolean | null
    procedureGroups?: string[]
    diagnosisCodes?: string[]
  } | null
  intraop?: { monthYear?: string | null; endTime?: string | null; startTime?: string | null; startedAt?: string | null; endedAt?: string | null } | null
  /** A cancelled procedure (10.0.0). */
  cancellationReason?: string | null
  postop?: { disposition?: string | null } | null
  transfers: { id: string }[]
  capabilities?: { canWrite: boolean; canAssignNurses?: boolean } | null
  /** The anaesthesia nurses on the case, with their names (10.9.0). */
  nurses?: { userId: string; user?: { name?: string | null } | null }[]
  /** The doctor the case belongs to. */
  user?: { name?: string | null } | null
  theatre?: CaseTheatreView
}

/** "34y", or the precise unit for a neonate/infant recorded in days or months. */
function ageLabel(preop: CaseRow["preop"], locale: string): string {
  if (preop?.ageValue != null && preop?.ageUnit) {
    return displayPediatricAge({ value: preop.ageValue, unit: preop.ageUnit }, locale === "bg" ? "bg" : "en")
  }
  // A falsy check here (`ageYears ? ... : ""`) hid every neonate: age 0 is a
  // real, recorded value, not an absent one.
  if (preop?.ageYears != null) return `${preop.ageYears}${locale === "bg" ? " г." : "y"}`
  return ""
}

function asaBadge(asa: string | null) {
  if (!asa) return null
  const map: Record<string, string> = { I: "bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300", II: "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300", III: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300", IV: "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300", V: "bg-red-200 text-red-900 dark:bg-red-900/40 dark:text-red-300", VI: "bg-slate-200 text-slate-700 dark:bg-[#333]" }
  return <span className={`text-xs font-semibold px-1.5 py-0.5 rounded shrink-0 ${map[asa] ?? ""}`}>ASA {asa}</span>
}

function dispositionBadge(d: string | null, locale: string) {
  if (!d) return null
  const map: Record<string, string> = { WARD: "bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300", PACU: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300", ICU: "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300" }
  return <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${map[d] ?? ""}`}>{displayClinicalCode("option:DISPOSITION", d, locale)}</span>
}

type StatusKey = "cancelled" | "finished" | "awaitingReview" | "awaitingPostop" | "inTheatre" | "awaitingAllocation" | "inConsultation" | "draft"
function computeStatus(c: CaseRow): { key: StatusKey; cls: string } {
  // First: a cancelled procedure is cancelled whatever else the case holds (10.0.0).
  if (c.status === "CANCELLED") return { key: "cancelled", cls: "bg-orange-100 text-orange-800 dark:bg-orange-900/40 dark:text-orange-300" }
  if (c.status === "COMPLETE") return { key: "finished", cls: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300" }
  // Before the intraop check, not after. A case in its closure window has a
  // finished intraop and a complete postop, so testing endTime first labelled
  // it "awaiting postop" -- the exact opposite of true, on the one status
  // that is time-critical. A directly-created awaiting-review case has no
  // intraop record at all and fell through to "awaiting allocation".
  if (c.status === "AWAITING_REVIEW") return { key: "awaitingReview", cls: "bg-violet-100 text-violet-700 dark:bg-violet-900/40 dark:text-violet-300" }
  if (c.intraop?.endTime != null) return { key: "awaitingPostop", cls: "bg-orange-100 text-orange-700 dark:bg-orange-900/40 dark:text-orange-300" }
  if (c.status === "IN_PROGRESS") return { key: "inTheatre", cls: "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300" }
  // One definition, shared with mobile -- the two used to disagree in both
  // directions: web demanded a diagnosis and ignored age and sex, mobile did
  // the reverse, so the same case could read as ready to schedule on one
  // client and not the other.
  if (preopReadyForAllocation(c.preop)) return { key: "awaitingAllocation", cls: "bg-teal-100 text-teal-700 dark:bg-teal-900/40 dark:text-teal-300" }
  if (c.preop?.diagnosis) return { key: "inConsultation", cls: "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300" }
  return { key: "draft", cls: "bg-slate-100 text-slate-500 dark:bg-slate-700/50 dark:text-slate-400" }
}

/**
 * Every case but a cancelled one carries a light: green while anaesthesia runs,
 * red on an open case that is not under anaesthesia, grey once the case is
 * closed and locked. Every case that has started shows its anaesthesia time,
 * in the department's clock.
 */
function AnaesthesiaLight({ c, locale }: { c: CaseRow; locale: string }) {
  const bg = locale === "bg"
  const locked = c.status === "COMPLETE"
  const open = !locked && c.status !== "CANCELLED"
  const running = anaesthesiaRunning(c)
  const start = departmentClock(c.intraop?.startedAt)
  const end = departmentClock(c.intraop?.endedAt)
  const label = locked
    ? (bg ? "Случаят е заключен" : "Case locked")
    : running ? (bg ? "Анестезията е в ход" : "Anaesthesia running") : (bg ? "Анестезията не е в ход" : "Anaesthesia not running")
  if (!open && !locked && !start) return null
  return (
    <p className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 mt-0.5">
      {open || locked ? (
        <span
          data-testid="anaesthesia-light"
          data-running={running ? "true" : "false"}
          data-light={locked ? "locked" : running ? "running" : "idle"}
          role="img"
          aria-label={label}
          title={label}
          className={`inline-block h-2.5 w-2.5 shrink-0 rounded-full ${running ? "bg-green-500 shadow-[0_0_0_3px_rgba(34,197,94,0.25)]" : locked ? "bg-slate-400 dark:bg-slate-500" : "bg-red-500"}`}
        />
      ) : null}
      {start ? (
        <span data-testid="anaesthesia-time" className="tabular-nums">
          {bg ? "Анестезия" : "Anaesthesia"} {running ? (bg ? `от ${start}` : `from ${start}`) : end ? `${start}–${end}` : start}
        </span>
      ) : null}
    </p>
  )
}

const STATUS_CODES: Record<StatusKey, string> = {
  cancelled: "CANCELLED", finished: "COMPLETE", awaitingReview: "AWAITING_REVIEW", awaitingPostop: "AWAITING_POSTOP", inTheatre: "IN_PROGRESS",
  awaitingAllocation: "AWAITING_ALLOCATION", inConsultation: "IN_CONSULTATION", draft: "DRAFT",
}

export function DashboardSearch({
  cases,
  userId,
  role,
  theatres = null,
  layout = { byDay: false, theatres: null },
}: {
  cases: CaseRow[]
  userId: string
  role: string
  /** The site's operating theatres (10.0.0); null while it does not use them. */
  theatres?: OperatingTheatre[] | null
  /** Day headings, theatre headings (the site's theatres, or null for none), and whose cases come first. */
  layout?: { byDay: boolean; theatres: OperatingTheatre[] | null; ownerId?: string }
}) {
  const locale = useLocale()
  const t = useTranslations()
  const router = useRouter()
  const [query, setQuery] = useState("")

  const filtered = query.trim()
    ? cases.filter(c => caseMatchesQuery(query, {
        texts: [c.preop?.plannedProcedure, c.preop?.diagnosis, c.caseCode, readPatientDisplay(c.patientDisplay)?.admissionNumber, theatres ? c.theatre?.name : null],
        procedureGroups: c.preop?.procedureGroups, diagnosisCodes: c.preop?.diagnosisCodes,
      }))
    : cases

  return (
    <div className="space-y-4">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
        <input
          type="text"
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder={t("dashboard.searchPlaceholder")}
          className="w-full pl-9 pr-8 py-2 text-sm rounded-xl border border-slate-200 dark:border-[#2e2e2e] bg-white dark:bg-[#1a1a1a] text-slate-700 dark:text-slate-200 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/50"
        />
        {query && (
          <button type="button" aria-label={t("dashboard.clearSearch")} onClick={() => setQuery("")} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors">
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="text-center py-12 text-slate-400">
          <FileText className="h-12 w-12 mx-auto mb-3 opacity-30" />
          <p className="font-medium">{query ? t("dashboard.noSearchMatches") : t("dashboard.noCasesHere")}</p>
        </div>
      ) : (
        <div className="space-y-4">
          {dashboardSections(filtered, { theatres: layout.theatres, ownerId: layout.ownerId, byDay: layout.byDay }).map((section, _index, sections) => (
            <section key={String(section.mine)} data-testid="dashboard-owner-section" data-mine={String(section.mine)} className="space-y-4">
              {/* Named only when there is someone else's work to tell it apart from. */}
              {section.mine !== null && sections.some(other => other.mine === false) ? (
                <h2 className="text-sm font-bold text-slate-700 dark:text-slate-200 px-2">
                  {section.mine ? (locale === "bg" ? "Моите случаи" : "My cases") : (locale === "bg" ? "Случаи на колеги" : "Colleagues' cases")}
                </h2>
              ) : null}
              {section.days.map(day => (
                <section key={day.dayKey} data-testid="dashboard-day" data-day={day.dayKey}>
                  {layout.byDay ? (
                    <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400 px-2 pb-1 border-b border-slate-200 dark:border-[#2e2e2e]">
                      {dashboardDayLabel(day.dayKey, locale === "bg" ? "bg" : "en")}
                    </h3>
                  ) : null}
                  {day.theatres.map(group => (
                    <div key={group.theatreId ?? "none"} data-testid="dashboard-theatre-group">
                      {layout.theatres ? (
                        <h4 className="text-xs font-semibold text-slate-400 dark:text-slate-500 px-2 pt-2">
                          {group.name ?? (locale === "bg" ? "Без зала" : "No theatre")}
                        </h4>
                      ) : null}
                      <div className="divide-y divide-slate-100 dark:divide-[#2a2a2a]">
                        {group.cases.map(c => {
            const { key, cls } = computeStatus(c)
            const isComplete = c.status === "COMPLETE"
            const isCancelled = c.status === "CANCELLED"
            const canWrite = caseIsWritable(c)
            // A non-complete case the reader cannot write to (handed to a
            // colleague, or read-only for their role) opens the read-only
            // summary, the same as a complete one -- never the edit wizard,
            // which the server would refuse to save from anyway.
            const href = isComplete || isCancelled || !canWrite ? `/cases/${c.id}` : `/cases/new?continue=${c.id}`
            return (
              <div key={c.id} data-testid="case-row" data-case-code={c.caseCode ?? undefined} className="flex flex-col xl:flex-row xl:items-center xl:justify-between py-3 px-2 hover:bg-slate-100 dark:hover:bg-[#2a2a2a] rounded-lg transition-colors group">
                {/* Below 1280 px (a tablet, a narrow window) the row's buttons go on a line of their own under the case,
                    so the procedure and diagnosis keep the full width instead of being squeezed beside them. */}
                <Link href={href} className="min-w-0 xl:flex-1">
                  <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p title={plannedProcedureLabel(c.preop, locale) || undefined} className="font-medium text-slate-800 dark:text-slate-100 truncate">
                      {plannedProcedureLabel(c.preop, locale) || t("dashboard.untitled")}
                    </p>
                    <span title={isCancelled ? cancellationReasonLabel(c.cancellationReason, locale) ?? undefined : undefined} data-testid={isCancelled ? "cancelled-badge" : undefined} className={`text-xs font-semibold px-1.5 py-0.5 rounded shrink-0 ${cls}`}>
                      {displayClinicalCode("caseStatus", STATUS_CODES[key], locale)}
                    </span>
                  </div>
                  {/* Age and sex first: a long diagnosis is what gets cut. */}
                  <p title={c.preop?.diagnosis ?? undefined} className="text-sm text-slate-500 truncate mt-0.5">
                    {[ageLabel(c.preop, locale), c.preop?.sex === "MALE" ? (locale === "bg" ? "М" : "M") : c.preop?.sex === "FEMALE" ? (locale === "bg" ? "Ж" : "F") : ""].filter(Boolean).join(" ")} · {c.preop?.diagnosis ?? "—"}
                  </p>
                  <AnaesthesiaLight c={c} locale={locale} />
                  {(() => {
                    const who = readPatientDisplay(c.patientDisplay)
                    return who ? (
                      <p data-testid="patient-display" className="text-xs font-medium text-slate-600 dark:text-slate-300 truncate mt-0.5">
                        {who.admissionNumber ? <span>{t("case.admissionNumberShort")} <span className="font-mono">{who.admissionNumber}</span></span> : null}
                        {who.admissionNumber && who.egnPrefix ? " · " : null}
                        {who.egnPrefix ? <span>{t("case.egnPrefixShort")} <span className="font-mono">{who.egnPrefix}</span></span> : null}
                      </p>
                    ) : null
                  })()}
                  {(() => {
                    // Who is on the case: the doctor, then the anaesthesia nurses (10.9.0).
                    const team = caseTeamLabel(c.user?.name, (c.nurses ?? []).map(nurse => nurse.user?.name), locale === "bg" ? "bg" : "en")
                    return team ? <p className="text-xs text-slate-400 dark:text-slate-500 truncate" data-testid="case-row-team">{team}</p> : null
                  })()}
                  </div>
                </Link>
                <div data-testid="case-row-actions" className="flex flex-wrap items-center gap-2 mt-2 xl:mt-0 xl:ml-4 xl:flex-nowrap xl:shrink-0">
                  {asaBadge(c.preop?.asaScore ?? null)}
                  {dispositionBadge(c.postop?.disposition ?? null, locale)}
                  {c.caseCode && (
                    <span className="min-w-[5.5rem] whitespace-nowrap text-center font-mono text-xs text-slate-400 dark:text-slate-500 bg-slate-100 dark:bg-[#2a2a2a] px-1.5 py-0.5 rounded">
                      {c.caseCode}
                    </span>
                  )}
                  {/* 10.8.0: delete and cancel live in the row's menu, with the planned date and the nurses. */}
                  {canWrite && !isComplete && !isNurseAccountRole(role) && (
                    <CaseRowMenu caseId={c.id} locale={locale} plannedSurgeryDate={(c as { plannedSurgeryDate?: string | null }).plannedSurgeryDate?.slice(0, 10) ?? null} canPlan={!isCancelled} canAssignNurses={!isCancelled && (c.capabilities?.canAssignNurses ?? true)}>
                      {!isCancelled && <DeleteDraftButton caseId={c.id} />}
                      {!isCancelled && <CancelProcedureButton caseId={c.id} inactive={!cancellationAllowed(c)} />}
                      {isCancelled && <UndoCancellationButton caseId={c.id} />}
                    </CaseRowMenu>
                  )}
                  {/* A nurse sees every case of her hospital: she hands on a case she works, puts herself on one that has no nurse,
                      and a senior nurse also places nurses (2026-11-23). */}
                  {!isComplete && !isCancelled && isNurseAccountRole(role) && (() => {
                    const canAssign = c.capabilities?.canAssignNurses === true
                    const canTake = (c.nurses?.length ?? 1) === 0
                    return canWrite || canAssign || canTake
                      ? <CaseRowMenu caseId={c.id} locale={locale} plannedSurgeryDate={null} canPlan={false} canAssignNurses={canAssign} canHandOverToNurse={(c.nurses ?? []).some(n => n.userId === userId)} canTakeCase={canTake} />
                      : null
                  })()}
                  {/* Every row has the menu: a row with nothing to change still shows its anaesthesia team (2026-11-23). */}
                  {(() => {
                    const doctorMenu = canWrite && !isComplete && !isNurseAccountRole(role)
                    const nurseMenu = !isComplete && !isCancelled && isNurseAccountRole(role) && (canWrite || c.capabilities?.canAssignNurses === true || (c.nurses?.length ?? 1) === 0)
                    return doctorMenu || nurseMenu ? null : <CaseRowMenu caseId={c.id} locale={locale} plannedSurgeryDate={null} canPlan={false} canAssignNurses={false} />
                  })()}
                  {isComplete && (
                    <span
                      role="link"
                      tabIndex={0}
                      title={t("dashboard.printCase")}
                      aria-label={t("dashboard.printCase")}
                      onClick={e => { e.preventDefault(); e.stopPropagation(); router.push(`/cases/${c.id}/print`) }}
                      onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); router.push(`/cases/${c.id}/print`) } }}
                      className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wide px-2 py-1 rounded border border-blue-200 dark:border-blue-900 text-blue-700 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors cursor-pointer"
                    >
                      <Printer className="h-3 w-3" /> {t("dashboard.printCase")}
                    </span>
                  )}
                  {theatres && c.theatre && <TheatreButton caseId={c.id} theatre={c.theatre} theatres={theatres} />}
                  <HandoverButton
                    caseId={c.id}
                    caseOwnerId={c.userId}
                    sessionUserId={userId}
                    sessionRole={role}
                    caseStatus={c.status}
                    hasPendingTransfer={c.transfers.length > 0}
                  />
                  <span className="ml-auto xl:ml-0 xl:w-24 whitespace-nowrap text-right text-xs text-slate-400">
                    {c.intraop?.monthYear && !c.intraop.startedAt
                      ? (() => { const [y, m] = c.intraop!.monthYear!.split("-"); return new Intl.DateTimeFormat(locale, { month: "short", year: "numeric" }).format(new Date(Number(y), Number(m) - 1, 1)) })()
                      : new Intl.DateTimeFormat(locale, { day: "2-digit", month: "short", year: "numeric" }).format(caseDate(c))}
                  </span>
                  <FileText className="h-4 w-4 text-slate-300" />
                </div>
              </div>
            )
                        })}
                      </div>
                    </div>
                  ))}
                </section>
              ))}
            </section>
          ))}
        </div>
      )}
    </div>
  )
}
