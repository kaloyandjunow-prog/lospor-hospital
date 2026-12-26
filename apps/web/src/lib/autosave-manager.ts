"use client"

import { observedFetch } from "@/lib/intraop-clock"
import {
  createAutosaveManager,
  eventIdempotencyKey,
  IDEMPOTENCY_HEADER,
  OPERATION_ID_HEADER,
  MADE_AT_HEADER,
  SOURCE_HEADER,
  buildSectionRevisionHeaders,
  isTransientNetworkError,
  readBlockedSaveIssue,
  responseRevision,
  serverVersionRevision,
  type BlockedSaveIssue,
  type CaseSection,
  type ConflictInfo,
  type EventMutation,
  type OutboxSummary,
  type PatchFailure,
  type SectionRevision,
} from "@lospor/core/sync"

import { idbKV } from "./kv-idb"
import { readPreopAnswerRefusal } from "./preop-answer-refusal"

export class AutosaveHttpError extends Error {
  constructor(
    public status: number,
    public serverRevision?: SectionRevision,
    public blocked?: BlockedSaveIssue,
    message = `Save failed (HTTP ${status})`,
  ) {
    super(message)
  }
}

/**
 * Exported for testing: this is where a failed save is decided to be retryable
 * (network), a conflict carrying the server's revision, or unrecoverable. Get
 * the 409 branch wrong and stale-write detection silently stops working.
 *
 * Whether an error is a network hiccup at all is core's `isTransientNetworkError`,
 * shared with mobile. This app previously checked only `TypeError` and treated
 * an aborted request as unrecoverable, which `outbox.save()` does not queue --
 * it rethrows instead. Mobile queued the same failure. A save that merely took
 * too long on a slow connection was retried on the phone and lost here.
 */
export function classifyError(error: unknown): PatchFailure {
  if (isTransientNetworkError(error)) return { kind: "network" }
  if (error instanceof AutosaveHttpError) {
    return {
      kind: "http",
      status: error.status,
      blocked: error.blocked,
      message: error.message,
      ...(typeof error.serverRevision === "number"
        ? { serverRevision: error.serverRevision }
        : typeof error.serverRevision === "string"
          ? { serverUpdatedAt: error.serverRevision }
          : {}),
    }
  }
  return { kind: "other" }
}

const patchListeners = new Set<(summary: OutboxSummary) => void>()
const eventListeners = new Set<(count: number) => void>()
const conflictListeners = new Set<(info: ConflictInfo) => void>()

/**
 * A chart write the server refused for good, which the journal then drops:
 * a timeline rule (400), or a later change made on another screen (412, 9.13.0).
 */
export type EventRefusal = { caseId: string; eventId: string; code: string | null }
const refusalListeners = new Set<(refusal: EventRefusal) => void>()

function noteRefusal(caseId: string, eventId: string, status: number, body: unknown): void {
  if (status !== 400 && status !== 412) return
  const code = body && typeof body === "object" && typeof (body as { code?: unknown }).code === "string"
    ? (body as { code: string }).code
    : null
  for (const listener of refusalListeners) {
    try { listener({ caseId, eventId, code }) } catch { /* status UI cannot break saving */ }
  }
}

/**
 * Tells the chart when the server refused an entry (9.12.1). The client checks
 * the same timeline rules first, so this is rare; without it the entry stayed
 * on screen, unsaved and unexplained, until the case was reloaded.
 */
export function onEventRefused(listener: (refusal: EventRefusal) => void): () => void {
  refusalListeners.add(listener)
  return () => { refusalListeners.delete(listener) }
}
let pendingEventCount = 0
let pendingMutationCount = 0

function emitEventCount(): void {
  const count = pendingEventCount + pendingMutationCount
  for (const listener of eventListeners) {
    try { listener(count) } catch { /* status UI cannot break saving */ }
  }
}

async function sendMutation(operation: EventMutation, revision: SectionRevision) {
  const batch = operation.kind === "event.batch"
  const response = await observedFetch(
    batch
      ? `/api/cases/${operation.caseId}/events/batch`
      : `/api/cases/${operation.caseId}/events/${encodeURIComponent(operation.eventId)}`,
    {
      method: batch ? "POST" : operation.kind === "event.delete" ? "DELETE" : "PUT",
      headers: {
        "Content-Type": "application/json",
        [SOURCE_HEADER]: "web",
        [OPERATION_ID_HEADER]: operation.operationId,
        // When the change was made, so the last one made wins across devices (9.13.0).
        [MADE_AT_HEADER]: operation.queuedAt,
        ...buildSectionRevisionHeaders("intraop", revision),
      },
      body: batch
        ? JSON.stringify(operation.ops)
        : operation.kind === "event.upsert" ? JSON.stringify(operation.event) : undefined,
    },
  )
  const body = await response.json().catch(() => ({})) as {
    intraopRevision?: unknown
    intraopUpdatedAt?: unknown
  }
  noteRefusal(operation.caseId, operation.eventId, response.status, body)
  return {
    ok: response.ok,
    status: response.status,
    revision:
      typeof body.intraopRevision === "number" ? body.intraopRevision :
      typeof body.intraopUpdatedAt === "string" ? body.intraopUpdatedAt :
      undefined,
    serverRevision: serverVersionRevision(body) ?? undefined,
  }
}

export const autosaveManager = createAutosaveManager({
  outbox: {
    kv: idbKV,
    sendPatch: async (caseId, section, payload, revision) => {
      const payloadRecord = payload && typeof payload === "object"
        ? payload as Record<string, unknown>
        : {}
      const response = await observedFetch(`/api/cases/${caseId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...buildSectionRevisionHeaders(section, revision),
        },
        body: JSON.stringify({
          ...(section === "preop" && payloadRecord.clinicalMode
            ? { clinicalMode: payloadRecord.clinicalMode }
            : {}),
          [section]: payload,
        }),
      })
      const body = await response.json().catch(() => ({}))
      if (!response.ok) {
        const message = body && typeof body === "object" && typeof (body as { error?: unknown }).error === "string"
          ? (body as { error: string }).error
          : `Save failed (HTTP ${response.status})`
        throw new AutosaveHttpError(
          response.status,
          serverVersionRevision(body) ?? undefined,
          readBlockedSaveIssue(body) ?? readPreopAnswerRefusal(body) ?? undefined,
          message,
        )
      }
      return body
    },
    classifyError,
    // Web's half of the mobile/web split conflict-retry.ts already documents:
    // self-heal only when this queued patch never had a known prior state to
    // protect (nothing to silently overwrite); otherwise surface it — never
    // blind-retry a stale offline payload over an edit made in between.
    shouldRetryConflict: (ctx) => ctx.baseUpdatedAt == null,
    onChange: (summary) => {
      for (const listener of patchListeners) {
        try { listener(summary) } catch { /* status UI cannot break saving */ }
      }
    },
  },
  pendingEvents: {
    kv: idbKV,
    postEvent: async (caseId, event, revision) => {
      const response = await observedFetch(`/api/cases/${caseId}/events`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(event.id ? { [IDEMPOTENCY_HEADER]: eventIdempotencyKey(caseId, String(event.id)) } : {}),
          ...(typeof event.recordedAt === "string" ? { [MADE_AT_HEADER]: event.recordedAt } : {}),
          [SOURCE_HEADER]: "web",
          ...buildSectionRevisionHeaders("intraop", revision),
        },
        body: JSON.stringify(event),
      })
      const body = await response.json().catch(() => ({})) as {
        intraopRevision?: unknown
        intraopUpdatedAt?: unknown
        serverVersion?: { revision?: unknown; updatedAt?: unknown }
      }
      noteRefusal(caseId, String(event.id ?? ""), response.status, body)
      return {
        ok: response.ok,
        status: response.status,
        revision:
          typeof body.intraopRevision === "number" ? body.intraopRevision :
          typeof body.intraopUpdatedAt === "string" ? body.intraopUpdatedAt :
          null,
        serverRevision:
          typeof body.serverVersion?.revision === "number" ? body.serverVersion.revision :
          typeof body.serverVersion?.updatedAt === "string" ? body.serverVersion.updatedAt :
          undefined,
      }
    },
    isNetworkError: isTransientNetworkError,
    onChange: (count) => {
      pendingEventCount = count
      emitEventCount()
    },
  },
  eventMutations: {
    kv: idbKV,
    send: sendMutation,
    isNetworkError: isTransientNetworkError,
    onChange: (count) => {
      pendingMutationCount = count
      emitEventCount()
    },
  },
  onConflict: (info) => {
    for (const listener of conflictListeners) {
      try { listener(info) } catch { /* status UI cannot break saving */ }
    }
  },
})

export function onPatchOutboxChange(listener: (summary: OutboxSummary) => void): () => void {
  patchListeners.add(listener)
  return () => { patchListeners.delete(listener) }
}

/** Fires the moment any case's queued edit comes back a declined 409 — from a live save or a background flush, whichever case, wherever the user currently is. */
export function onConflictDetected(listener: (info: ConflictInfo) => void): () => void {
  conflictListeners.add(listener)
  return () => { conflictListeners.delete(listener) }
}

/**
 * Send what the clinician keeps of a conflicted edit, bypassing the
 * normal stale-write guard: the resolution modal already showed both sides
 * and the clinician chose, field by field, so the server's own
 * overrideConflict escape hatch (already there for exactly this) is correct
 * here, not a second silent overwrite. On success the outbox's now-obsolete
 * queued patch is cleared and the tracked revision moves to what the server
 * echoes back, so a later same-page save does not immediately re-conflict.
 *
 * Only the fields changed here are sent (10.18.0), less those where the other
 * version was chosen (`theirs`): the section used to go back whole, in the
 * shape the server reads out rather than the one it takes in. An open form is
 * told of the values chosen from the other side, or it would save its own again.
 */
export async function resolveConflict(
  { caseId, section, localPayload, serverRevision }: Pick<ConflictInfo, "caseId" | "section" | "localPayload" | "serverRevision">,
  theirs: Record<string, unknown>,
): Promise<void> {
  const mine = Object.fromEntries(Object.entries(localPayload).filter(([key]) => !Object.hasOwn(theirs, key)))
  const settle = (revision: ReturnType<typeof responseRevision>) => {
    autosaveManager.setRevision(caseId, section, revision)
    autosaveManager.confirmFields(caseId, section, { ...mine, ...theirs })
    if (Object.keys(theirs).length > 0) sectionValuesFromServer({ caseId, section, values: theirs })
  }
  if (Object.keys(mine).length === 0) {
    await autosaveManager.outbox.clearOne(caseId, section)
    settle(serverRevision)
    return
  }
  const response = await observedFetch(`/api/cases/${caseId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      ...(section === "preop" && mine.clinicalMode ? { clinicalMode: mine.clinicalMode } : {}),
      [section]: mine,
      overrideConflict: true,
    }),
  })
  const body = await response.json().catch(() => ({}))
  if (!response.ok) {
    const message = body && typeof body === "object" && typeof (body as { error?: unknown }).error === "string"
      ? (body as { error: string }).error
      : `Save failed (HTTP ${response.status})`
    throw new AutosaveHttpError(response.status, undefined, undefined, message)
  }
  await autosaveManager.outbox.clearOne(caseId, section)
  settle(responseRevision(section, body))
}

/** Values taken from the server's copy (chosen in the conflict window, or the case ended on another device), for the form that has the case open. */
export const SECTION_VALUES_EVENT = "lospor:section-values"
export type SectionValues = { caseId: string; section: CaseSection; values: Record<string, unknown> }
export function sectionValuesFromServer(detail: SectionValues): void {
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent(SECTION_VALUES_EVENT, { detail }))
}

export function onEventJournalChange(listener: (count: number) => void): () => void {
  eventListeners.add(listener)
  return () => { eventListeners.delete(listener) }
}

export function isNetworkSaveError(error: unknown): boolean {
  return isTransientNetworkError(error)
}
