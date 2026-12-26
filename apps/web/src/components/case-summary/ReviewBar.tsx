"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { useLocale, useTranslations } from "next-intl"
import type { DerivedCaseStage } from "@lospor/core/case-status"
import { displayClinicalCode } from "@/lib/clinical-display"
import { FINALIZE_UNDO_WINDOW_MS } from "@/lib/constants"
import { usePendingCloseCountdown } from "@/hooks/usePendingCloseCountdown"
import type { LABELS } from "@/components/case-summary/labels"
import { finalizeErrorMessage } from "@/components/case-summary/finalize-error"
import { caseReadiness, readinessFromRefusal, type CaseReadiness } from "@lospor/core/case-readiness"
import { preopSectionConfigFor, preopVitalsRequirementFor, type PreopSectionConfig } from "@lospor/core/preop-orders"
import { ReadinessPanel } from "@/components/case-summary/ReadinessPanel"
import { serverMessage } from "@/lib/server-message"

type Labels = (typeof LABELS)["en" | "bg"]

/**
 * The status badge and the actions that go with it, above the summary sheet.
 *
 * Split out of CaseSummary so the write affordances sit in one place. The API
 * refuses an edit, a finalize or an unfinalize from anyone who is not the
 * current assignee, and every control the server would refuse has to disappear
 * together or not at all.
 *
 * `canWrite` comes from the `capabilities` object the case endpoint returns. A
 * clinician who hands a case on keeps read and print access inside their
 * institution and loses write, so the print link and the whole read-only sheet
 * below stay exactly as they were.
 */
export function ReviewBar({
  caseId,
  status,
  canWrite,
  isNurse = false,
  awaitingReviewAt,
  finalizedAtMs,
  now,
  labels: L,
  readinessCase,
  onFinalized,
  onUnfinalized,
}: {
  caseId: string
  /** The stage as every list shows it: after the end of the case, "awaiting postop" and not "in theatre" (10.18.0). */
  status: DerivedCaseStage | undefined
  canWrite: boolean
  /** 10.8.0: an anaesthesia nurse edits intraop and postop only, and never closes the case. */
  isNurse?: boolean
  awaitingReviewAt: string | null
  finalizedAtMs: number | null
  now: number
  labels: Labels
  /**
   * The case on screen. What still blocks finalizing is worked out from it by
   * the same rules the server finalizes by (1.5.0), shown before anyone presses
   * the button and counted beside it.
   */
  readinessCase: {
    clinicalMode?: string | null; preop?: unknown; intraop?: unknown; postop?: unknown
    /** The case read's profiles: the hospital's preop vitals rule comes from them (10.6.0). */
    preopProfile?: { sectionConfigs?: Partial<Record<"ADULT" | "PEDIATRIC", PreopSectionConfig>> } | null
  }
  onFinalized: (finalizedAt: string) => void
  onUnfinalized: () => void
}) {
  const locale = useLocale()
  const t = useTranslations()
  const router = useRouter()
  const [finalizing, setFinalizing] = useState(false)
  const [showPrintPrompt, setShowPrintPrompt] = useState(false)
  // The server's own list after a refusal. It is what the server checks, so
  // it replaces the local one until the case changes.
  const [refusal, setRefusal] = useState<CaseReadiness | null>(null)
  const readiness = caseReadiness({
    clinicalMode: readinessCase.clinicalMode === "PEDIATRIC" ? "PEDIATRIC" : "ADULT",
    preop: (readinessCase.preop ?? null) as Record<string, unknown> | null,
    intraop: (readinessCase.intraop ?? null) as Record<string, unknown> | null,
    postop: (readinessCase.postop ?? null) as Record<string, unknown> | null,
    // The rule the server finalizes by, so the list shown is the one it checks.
    preopVitals: preopVitalsRequirementFor(preopSectionConfigFor(
      readinessCase.preopProfile?.sectionConfigs,
      readinessCase.clinicalMode === "PEDIATRIC" ? "PEDIATRIC" : "ADULT",
    )),
  })
  const shown = refusal ?? readiness

  // Passive countdown to the automatic finalize that started when the case
  // reached AWAITING_REVIEW -- same server anchor and same core decision the
  // creation wizard's own summary step reads, so both routes agree.
  const closeSecsLeft = usePendingCloseCountdown(
    status === "AWAITING_REVIEW" ? awaitingReviewAt : null,
    null,
    () => { if (!finalizing) finalize({ automatic: true }) },
  )

  // The undo window closes on its own clock: a summary left open past the
  // deadline must stop offering Unfinalize, since the server refuses it anyway.
  const withinUndoWindow = finalizedAtMs != null && now - finalizedAtMs < FINALIZE_UNDO_WINDOW_MS

  // Labels come from @lospor/core/case-status (shared canonical text with
  // lospor-mobile); only the Tailwind styling
  // stays local to this component.
  const statusLabel = (key: DerivedCaseStage) => displayClinicalCode("caseStatus", key, locale)
  const statusConfig: Record<string, { label: string; cls: string }> = {
    COMPLETE:        { label: statusLabel("COMPLETE"),        cls: "bg-green-50 dark:bg-green-900/20 border-green-300 dark:border-green-700 text-green-700 dark:text-green-400" },
    AWAITING_REVIEW: { label: statusLabel("AWAITING_REVIEW"), cls: "bg-amber-50 dark:bg-amber-900/20 border-amber-300 dark:border-amber-700 text-amber-700 dark:text-amber-400" },
    IN_PROGRESS:     { label: statusLabel("IN_PROGRESS"),     cls: "bg-blue-50 dark:bg-blue-900/20 border-blue-300 dark:border-blue-700 text-blue-700 dark:text-blue-400" },
    AWAITING_POSTOP: { label: statusLabel("AWAITING_POSTOP"), cls: "bg-amber-50 dark:bg-amber-900/20 border-amber-300 dark:border-amber-700 text-amber-700 dark:text-amber-400" },
    AWAITING_ALLOCATION: { label: statusLabel("AWAITING_ALLOCATION"), cls: "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400" },
    IN_CONSULTATION: { label: statusLabel("IN_CONSULTATION"), cls: "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400" },
    DRAFT:           { label: statusLabel("DRAFT"),           cls: "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400" },
    CANCELLED:       { label: statusLabel("CANCELLED"),       cls: "bg-orange-50 dark:bg-orange-900/20 border-orange-300 dark:border-orange-800 text-orange-800 dark:text-orange-300" },
  }
  // A finished case, or a cancelled procedure (10.0.0): read, printed, not edited.
  const closed = status === "COMPLETE" || status === "CANCELLED"
  const sc = statusConfig[status ?? "DRAFT"] ?? statusConfig.DRAFT

  /**
   * `automatic` is the countdown reaching zero rather than a press of Close
   * Now. It stays silent on refusal and offers no print prompt: an incomplete
   * case cannot be closed, and a modal alert appearing unprompted half an hour
   * after the case -- possibly while the clinician is in another one -- is not
   * how to say so. The server sweep closes it once the missing documentation
   * is filled in.
   */
  async function finalize(options: { automatic?: boolean } = {}) {
    setFinalizing(true)
    try {
      const res = await fetch(`/api/cases/${caseId}/finalize`, { method: "POST" })
      if (res.ok) {
        const body = await res.json().catch(() => null)
        onFinalized(body?.finalizedAt ?? new Date().toISOString())
        if (!options.automatic) setShowPrintPrompt(true) // case finished → offer to print it
        return
      }
      if (options.automatic) return
      const body = await res.json().catch(() => ({}))
      // Every blocker at once, with a way to each (1.5.0). A refusal without a
      // list (an older server, a conflict) still says why in one line.
      const listed = readinessFromRefusal(body)
      if (listed) setRefusal(listed)
      else alert(finalizeErrorMessage(body, L))
    } finally {
      setFinalizing(false)
    }
  }

  async function unfinalize() {
    // A refused or unreachable unfinalize used to do nothing at all: the case
    // stayed closed and the button looked broken. Say so, the way finalize does.
    try {
      const res = await fetch(`/api/cases/${caseId}/unfinalize`, { method: "POST" })
      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        alert(typeof body?.error === "string" ? serverMessage(body.error) : L.unfinalizeFailed)
        return
      }
      onUnfinalized()
    } catch {
      alert(L.unfinalizeFailed)
    }
  }

  return (
    <>
      {/* ── "Case finished — print it?" prompt ────────────────────────────── */}
      {showPrintPrompt && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setShowPrintPrompt(false)}>
          <div className="bg-white dark:bg-[#1e1e1e] rounded-2xl shadow-2xl p-6 w-full max-w-md space-y-4"
            onClick={e => e.stopPropagation()}>
            <h2 className="text-base font-bold text-slate-800 dark:text-slate-100">{L.printPromptTitle}</h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{L.printPromptText}</p>
            <div className="flex gap-2 pt-1">
              <button type="button" onClick={() => setShowPrintPrompt(false)}
                className="flex-1 text-sm font-medium px-4 py-2 rounded-lg border border-slate-200 dark:border-[#3a3a3a] text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#2a2a2a] transition-colors">
                {L.notNow}
              </button>
              <button type="button" onClick={() => { setShowPrintPrompt(false); router.push(`/cases/${caseId}/print`) }}
                className="flex-1 text-sm font-semibold px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white transition-colors">
                {L.printCase}
              </button>
            </div>
          </div>
        </div>
      )}

      <div className={`no-print rounded-xl border px-4 py-3 space-y-2 ${sc.cls}`}>
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <span className={`text-xs font-bold uppercase tracking-wide ${sc.cls.split(" ").filter(c => c.startsWith("text-")).join(" ")}`}>
            {sc.label}
          </span>
          <div className="flex items-center gap-2 flex-wrap">
            {canWrite && !closed && (
              <>
                <span className="text-xs text-slate-400">{L.edit}</span>
                {!isNurse && <a href={`/cases/new?continue=${caseId}&step=0`}
                  className="text-xs font-semibold px-2 py-1 rounded border border-current opacity-70 hover:opacity-100 transition-opacity">
                  {L.preopShort}
                </a>}
                <a href={`/cases/new?continue=${caseId}&step=1`}
                  className="text-xs font-semibold px-2 py-1 rounded border border-current opacity-70 hover:opacity-100 transition-opacity">
                  {L.intraopShort}
                </a>
                <a href={`/cases/new?continue=${caseId}&step=2`}
                  className="text-xs font-semibold px-2 py-1 rounded border border-current opacity-70 hover:opacity-100 transition-opacity">
                  {L.postopShort}
                </a>
                {!isNurse && <button
                  disabled={finalizing}
                  onClick={() => finalize()}
                  className="text-xs font-bold px-3 py-1 rounded bg-amber-600 hover:bg-amber-700 text-white disabled:opacity-50 transition-colors">
                  {finalizing ? L.closing : L.closeNow}
                  {!finalizing && shown.blockers.length > 0 ? ` (${shown.blockers.length})` : ""}
                </button>}
              </>
            )}
            {canWrite && !isNurse && status === "COMPLETE" && withinUndoWindow && (
              <button
                onClick={unfinalize}
                className="text-xs font-semibold px-3 py-1 rounded border border-amber-400 text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-900/20 transition-colors">
                {L.unfinalize}
              </button>
            )}
            {closed && (
              <a href={`/cases/${caseId}/print`}
                className="text-xs font-bold px-3 py-1 rounded bg-blue-600 hover:bg-blue-700 text-white transition-colors">
                {L.printCase}
              </a>
            )}
          </div>
        </div>
        {!canWrite && (
          <p className="text-xs text-slate-500 dark:text-slate-400">{t("case.handedOnReadOnly")}</p>
        )}
        {canWrite && !closed ? (
          <ReadinessPanel caseId={caseId} readiness={shown} locale={locale === "bg" ? "bg" : "en"} />
        ) : null}
        {closeSecsLeft !== null && (
          <p className="text-xs text-amber-700 dark:text-amber-400">
            {t("case.pendingClose")}{" "}
            <span className="font-bold tabular-nums">
              {String(Math.floor(closeSecsLeft / 60)).padStart(2, "0")}:{String(closeSecsLeft % 60).padStart(2, "0")}
            </span>
            {" — "}{t("case.pendingCloseHint")}
          </p>
        )}
      </div>
    </>
  )
}
