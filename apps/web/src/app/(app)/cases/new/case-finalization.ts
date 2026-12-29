import { classifyFinalizationError } from "@lospor/core"
import { autosaveManager } from "@/lib/autosave-manager"
import { intraopFormDefaults } from "@/lib/intraop-form-defaults"
import type { IntraopData } from "@/components/forms/IntraopForm"
import type { CaseDetailIntraop, CaseDetailPostop } from "@/types/case-detail"
import { dbIntraopToForm, dbPostopToForm, sectionPayload } from "./case-record-mapping"

/**
 * A case with no postop section yet: the empty form is what the server holds, so the first save sends only what was
 * entered here. Without it the whole form went, and its empty PONV and handover list wiped what a colleague had just
 * entered on another screen (10.19.2).
 */
export function hydrateEmptyPostop(caseId: string) {
  autosaveManager.hydrateSection(caseId, "postop", sectionPayload("postop", dbPostopToForm({} as CaseDetailPostop)), null)
}

/** The same for a case with no intraop record: the first save here sent an empty technique and position over the phone's. */
export function hydrateEmptyIntraop(caseId: string) {
  const { nbpMonitor, spO2Monitor, ecg, monthYear, ...untouched } = intraopFormDefaults()
  void nbpMonitor; void spO2Monitor; void ecg; void monthYear // Ticked before anything is entered: these are still to be saved.
  const empty = { ...dbIntraopToForm({} as CaseDetailIntraop), ...untouched, airwayNotes: "" }
  autosaveManager.hydrateSection(caseId, "intraop", sectionPayload("intraop", empty as unknown as IntraopData), null)
}

/** A case just made here has neither. */
export function hydrateEmptySections(caseId: string) {
  hydrateEmptyIntraop(caseId)
  hydrateEmptyPostop(caseId)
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
