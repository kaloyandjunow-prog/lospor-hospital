import { apiServerFetch, apiServerJson, getLiveSessionResult } from "@/lib/live-session"
import { LiveCaseUpdater } from "@/components/LiveCaseUpdater"
import { ServerUnreachable } from "@/components/ServerUnreachable"
import { OPERATING_THEATRES_OFF, parseOperatingTheatreConfig, type CaseTheatreView } from "@lospor/core/operating-theatres"
import { notFound, redirect } from "next/navigation"
import { getLocale } from "next-intl/server"
import { loginUrlForCallback } from "@/lib/safe-navigation"
import type { PreopSummaryData } from "@/components/preop-summary/PreopSummarySheet"
import { PreopSummaryView } from "@/components/preop-summary/PreopSummaryView"

/**
 * The preop summary: the stage between the preop assessment and intraop.
 * From here the anaesthetist keeps the case or hands it on, prints the
 * summary (with the consent, when the hospital uses it) and starts intraop.
 * Off unless the hospital has switched it on; then this page is not used.
 */
export default async function PreopSummaryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const { session, unavailable } = await getLiveSessionResult()
  if (unavailable) return <ServerUnreachable />
  if (!session?.user?.id) redirect(loginUrlForCallback(`/cases/${encodeURIComponent(id)}/preop-summary`))

  // The case read only for what the reader may do (the case menu); the summary works without it.
  const [response, detail, theatreConfig] = await Promise.all([
    apiServerFetch(`/v1/cases/${encodeURIComponent(id)}/print-data`),
    apiServerFetch(`/v1/cases/${encodeURIComponent(id)}`).catch(() => null),
    apiServerJson<unknown>("/v1/operating-theatres").then(parseOperatingTheatreConfig, () => OPERATING_THEATRES_OFF),
  ])
  if (response.status === 404 || response.status === 403) notFound()
  if (!response.ok) throw new Error(`Unable to load the preop summary (${response.status})`)
  const data = await response.json() as PreopSummaryData & { userId: string; status: string; plannedSurgeryDate?: string | null }
  const caseRead = detail?.ok
    ? (await detail.json().catch(() => null)) as { capabilities?: { canWrite?: boolean; canAssignNurses?: boolean }; theatre?: CaseTheatreView | null } | null
    : null
  if (!data.preopDocuments?.summaryEnabled) redirect(`/cases/new?continue=${encodeURIComponent(id)}&step=1`)

  return (<>
    <LiveCaseUpdater caseId={id} />
    <PreopSummaryView
      caseId={id}
      data={data}
      locale={await getLocale()}
      sessionUserId={session.user.id}
      sessionRole={session.user.role}
      capabilities={caseRead?.capabilities ?? null}
      theatre={caseRead?.theatre ?? null}
      theatres={theatreConfig.enabled ? theatreConfig.theatres : null}
    />
  </>)
}
