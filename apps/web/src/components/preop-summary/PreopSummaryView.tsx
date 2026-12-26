"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ArrowLeft, ArrowRight, FileText, Pencil } from "lucide-react"
import { Button } from "@/components/ui/button"
import { HandoverButton } from "@/components/HandoverButton"
import { TheatreButton } from "@/components/TheatreButton"
import type { CaseTheatreView, OperatingTheatre } from "@lospor/core/operating-theatres"
import { CaseRowMenu } from "@/components/CaseRowMenu"
import { CancelProcedureButton, UndoCancellationButton } from "@/components/CancelProcedureButton"
import { cancellationAllowed } from "@lospor/core/case-cancellation"
import { isNurseAccountRole } from "@lospor/core/clinical-roles"
import { PreopSummaryFirstPage } from "./PreopDocumentPages"
import { CaseSidebar, sidebarPatientOf } from "@/components/forms/CaseSidebar"
import { useCaseLayout } from "@/hooks/useCaseLayout"
import type { PreopSummaryData } from "./facts"

const TXT = {
  en: {
    title: "Preoperative summary",
    hint: "Keep the case or hand it over for the intraoperative stage, print the summary, then start intraop.",
    dashboard: "Dashboard",
    editPreop: "Edit preop",
    print: "Print summary",
    printWithConsent: "Print summary and consent",
    startIntraop: "Start intraop",
    sidebarTitle: "This case",
    handedOn: "This case is now with a colleague. You can still read and print it.",
    actions: "Case actions",
  },
  bg: {
    title: "Предоперативно обобщение",
    hint: "Задръжте случая или го предайте за интраоперативния етап, отпечатайте обобщението и започнете интраоперативния етап.",
    dashboard: "Табло",
    editPreop: "Редактирай предоперативния преглед",
    print: "Отпечатай обобщението",
    printWithConsent: "Отпечатай обобщението и съгласието",
    startIntraop: "Започни интраоперативния етап",
    sidebarTitle: "Този случай",
    handedOn: "Случаят вече е при колега. Можете да го четете и отпечатвате.",
    actions: "Действия със случая",
  },
}

/**
 * The summary page around the sheet: the actions of this stage on top, the
 * sheet itself below, exactly as it prints. Write actions (edit, start
 * intraop) show only while the case is the reader's to write.
 */
export function PreopSummaryView({ caseId, data, locale, sessionUserId, sessionRole, capabilities = null, theatre = null, theatres = null }: {
  caseId: string
  data: PreopSummaryData & { userId: string; status: string; plannedSurgeryDate?: string | null }
  /** What the reader may do with the case, from the case read; null when it could not be read. */
  capabilities?: { canWrite?: boolean; canAssignNurses?: boolean } | null
  /** The case's operating theatre and the site's theatres; null while the site does not use them. */
  theatre?: CaseTheatreView | null
  theatres?: OperatingTheatre[] | null
  locale: string
  sessionUserId: string
  sessionRole: string
}) {
  const T = locale === "bg" ? TXT.bg : TXT.en
  const router = useRouter()
  const [printedAt] = useState(() => new Date())
  const cancelled = data.status === "CANCELLED"
  const canWrite = data.userId === sessionUserId && data.status !== "COMPLETE" && !cancelled
  const consent = data.preopDocuments?.consentEnabled === true
  // Every action of the case is in one menu (2026-12-11), "Start intraop" alone beside it: editing the preop, printing,
  // handing over, the theatre, the planned date, the nurses, the team and cancelling the procedure, by the dashboard's
  // rules. A nurse account places nurses only.
  const nurse = isNurseAccountRole(sessionRole)
  const writes = data.status !== "COMPLETE" && (capabilities?.canWrite ?? data.userId === sessionUserId)
  const canPlan = writes && !nurse && !cancelled
  const canAssignNurses = !cancelled && data.status !== "COMPLETE" && capabilities?.canAssignNurses === true
  const item = "flex w-full min-h-11 items-center gap-2 rounded-lg px-3 text-left text-sm font-semibold hover:bg-slate-100 dark:hover:bg-[#2a2a2a]"
  const caseMenu = (
    <CaseRowMenu caseId={caseId} locale={locale} label={T.actions} plannedSurgeryDate={data.plannedSurgeryDate?.slice(0, 10) ?? null} canPlan={canPlan} canAssignNurses={canAssignNurses}
      leading={<>
        {canWrite ? <Link role="menuitem" className={item} href={`/cases/new?continue=${encodeURIComponent(caseId)}&step=0`} data-testid="preop-summary-edit"><Pencil className="h-4 w-4" /> {T.editPreop}</Link> : null}
        <Link role="menuitem" className={item} href={`/cases/${encodeURIComponent(caseId)}/preop-summary/print`} data-testid="preop-summary-open-print"><FileText className="h-4 w-4" /> {consent ? T.printWithConsent : T.print}</Link>
        <HandoverButton caseId={caseId} caseOwnerId={data.userId} sessionUserId={sessionUserId} sessionRole={sessionRole} caseStatus={data.status} onTransferred={() => router.refresh()} />
        {theatres && theatre && !cancelled ? <TheatreButton caseId={caseId} theatre={theatre} theatres={theatres} /> : null}
      </>}>
      {writes && !nurse && !cancelled ? <CancelProcedureButton caseId={caseId} inactive={!cancellationAllowed(data)} /> : null}
      {writes && !nurse && cancelled ? <UndoCancellationButton caseId={caseId} /> : null}
    </CaseRowMenu>
  )
  // With the case panel on (the account's layout, as on preop, intraop and postop) the summary has it too (10.9.0): where the case
  // is, the patient's key facts with the allergy warning, and the way on, instead of a page with no navigation.
  const [caseLayout] = useCaseLayout()
  const sidebar = caseLayout.sidebar
  const preop = (data as { preop?: Parameters<typeof sidebarPatientOf>[0] & { asaScore?: string | null } }).preop ?? null

  return (
    <div className={sidebar ? "mx-auto max-w-6xl space-y-4 lg:grid lg:grid-cols-[minmax(0,1fr)_16rem] lg:gap-x-6" : "max-w-4xl mx-auto space-y-4"} data-testid="preop-summary-page">
      {sidebar ? (
        <CaseSidebar
          stages={{ current: 0 }}
          sections={[]}
          anchorPrefix="preop-summary-sec-"
          patient={sidebarPatientOf(preop, locale)}
          broselow={null}
          factsTitle={T.sidebarTitle}
          facts={preop?.asaScore ? [{ label: "ASA", value: preop.asaScore }] : []}
          action={canWrite ? (
            <Link href={`/cases/new?continue=${encodeURIComponent(caseId)}&step=1`}>
              <Button className="h-auto min-h-11 w-full gap-2 whitespace-normal bg-blue-600 py-2 text-white hover:bg-blue-700" data-testid="preop-summary-sidebar-start">
                <span className="min-w-0 text-center leading-tight">{T.startIntraop}</span><ArrowRight className="h-4 w-4 shrink-0" />
              </Button>
            </Link>
          ) : undefined}
          testId="preop-summary-sidebar"
          stripTestId="preop-summary-strip"
        />
      ) : null}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href="/dashboard">
            <Button variant="ghost" size="sm" className="gap-1 mb-1 -ml-2 text-slate-500"><ArrowLeft className="h-4 w-4" /> {T.dashboard}</Button>
          </Link>
          <h1 className="text-xl font-bold text-slate-800 dark:text-slate-100">{T.title}</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5 max-w-xl">{canWrite ? T.hint : T.handedOn}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {caseMenu}
          {canWrite ? (
            <Link href={`/cases/new?continue=${encodeURIComponent(caseId)}&step=1`}>
              <Button size="sm" className="gap-1.5 bg-blue-600 hover:bg-blue-700 text-white" data-testid="preop-summary-start-intraop">{T.startIntraop} <ArrowRight className="h-4 w-4" /></Button>
            </Link>
          ) : null}
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-[#2a2a2a] case-sheet bg-white p-5 sm:p-8 shadow-sm overflow-x-auto">
        <div className="min-w-[640px]">
          <PreopSummaryFirstPage data={data} locale={locale} printedAt={printedAt} />
        </div>
      </div>
    </div>
  )
}
