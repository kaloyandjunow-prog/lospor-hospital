"use client"

import { useEffect } from "react"
import { createSingleFlightPoller } from "@lospor/core/sync"
import { useLatestRef } from "@/hooks/useLatestRef"

/** What `/api/cases/:id/version` answers: a few stamps, never the case itself. */
export type CaseVersion = {
  updatedAt?: string | null; status?: string | null
  eventRevision?: number | string | null
  preopRevision?: number | string | null; intraopRevision?: number | string | null; postopRevision?: number | string | null
  preopUpdatedAt?: string | null; intraopUpdatedAt?: string | null; postopUpdatedAt?: string | null
}

export const CASE_VERSION_POLL_MS = 10_000

const listeners = new Set<(caseId: string, version: CaseVersion) => void>()

/** An open form hears each look at its case, whether or not the hospital shows editing cues. */
export function onCaseVersion(listener: (caseId: string, version: CaseVersion) => void): () => void {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

/** Looks at an open case every 10 s while its tab is shown, and at once when the tab comes back. */
export function useCaseVersionWatch(caseId: string | null | undefined, onVersion?: (version: CaseVersion) => void) {
  const onVersionRef = useLatestRef(onVersion)
  useEffect(() => {
    if (!caseId) return
    let stopped = false
    const poller = createSingleFlightPoller({
      intervalMs: CASE_VERSION_POLL_MS,
      poll: async () => {
        if (document.hidden) return
        try {
          const response = await fetch(`/api/cases/${caseId}/version`, { cache: "no-store" })
          if (!response.ok || stopped) return
          const version = await response.json() as CaseVersion
          if (stopped) return
          onVersionRef.current?.(version)
          for (const listener of [...listeners]) listener(caseId, version)
        } catch {
          // Offline or a blip: the next look tries again.
        }
      },
      isActive: () => !document.hidden,
      scheduler: {
        schedule: (callback, delayMs) => window.setTimeout(callback, delayMs),
        cancel: handle => window.clearTimeout(handle as number),
      },
    })
    const onVisible = () => { if (!document.hidden) void poller.trigger() }
    document.addEventListener("visibilitychange", onVisible)
    poller.start()
    void poller.trigger()
    return () => {
      stopped = true
      poller.stop()
      document.removeEventListener("visibilitychange", onVisible)
    }
  }, [caseId, onVersionRef])
}
