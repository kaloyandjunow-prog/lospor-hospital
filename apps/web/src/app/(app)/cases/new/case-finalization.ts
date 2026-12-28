import { classifyFinalizationError } from "@lospor/core"
import { autosaveManager } from "@/lib/autosave-manager"
import type { CaseDetailPostop } from "@/types/case-detail"
import { dbPostopToForm, sectionPayload } from "./case-record-mapping"

/**
 * A case with no postop section yet: the empty form is what the server holds, so the first save sends only what was
 * entered here. Without it the whole form went, and its empty PONV and handover list wiped what a colleague had just
 * entered on another screen (10.19.2).
 */
export function hydrateEmptyPostop(caseId: string) {
  autosaveManager.hydrateSection(caseId, "postop", sectionPayload("postop", dbPostopToForm({} as CaseDetailPostop)), null)
}

/**
 * Asks the server to close the case; throws when it refuses. Closed meanwhile by its timer or on another screen is what
 * was asked, so it is reported as done, not as a refusal (10.19.2). `at` is the server's time, or now without one.
 */
export async function requestFinalization(caseId: string): Promise<{ already: true } | { already: false; at: number }> {
  const res = await fetch(`/api/cases/${caseId}/finalize`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
  })
  const body = await res.json().catch(() => null)
  if (!res.ok) {
    if (classifyFinalizationError(body) !== "already_finalized") throw new Error()
    return { already: true }
  }
  return { already: false, at: body?.finalizedAt ? new Date(body.finalizedAt).getTime() : Date.now() }
}
