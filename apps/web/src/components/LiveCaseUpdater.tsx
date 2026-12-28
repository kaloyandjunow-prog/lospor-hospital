"use client"
import { useRef } from "react"
import { useRouter } from "next/navigation"
import { useCaseVersionWatch } from "@/lib/case-version-watch"

/**
 * Keeps an open case in step with edits made elsewhere (a colleague, or your
 * own phone).
 *
 * This previously held an SSE stream open. On serverless that can never work:
 * the request that writes the change and the request holding the stream open
 * are handled by different instances, and the in-process emitter they shared
 * existed in only one of them — so the stream stayed silent and the page never
 * updated. Polling a few timestamps is less elegant but actually delivers the
 * update, on any deployment.
 *
 * Refreshes only when something really changed, so a case left open does not
 * re-render on a timer.
 */
export function LiveCaseUpdater({ caseId }: { caseId: string }) {
  const router = useRouter()
  const lastSeen = useRef<string | null>(null)

  useCaseVersionWatch(caseId, v => {
    const stamp = [v.updatedAt, v.preopUpdatedAt, v.intraopUpdatedAt, v.postopUpdatedAt, v.status].join("|")
    const before = lastSeen.current
    lastSeen.current = stamp
    if (before === null || before === stamp) return   // the first read is the baseline, not a change
    window.dispatchEvent(new CustomEvent("case-live-update", { detail: v }))
    router.refresh()
  })

  return null
}
