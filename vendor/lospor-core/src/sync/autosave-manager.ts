import {
  createCaseOutbox,
  type BaseUpdatedAtInput,
  type CaseOutbox,
  type CasePatchOutcome,
  type CasePatchResult,
  type OutboxDeps,
} from "./outbox"
import {
  createPendingEventStore,
  prependPendingEvent,
  type PendingEvent,
  type PendingEventStore,
  type PendingEventStoreDeps,
} from "./pending-events"
import {
  createEventMutationJournal,
  type EventMutation,
  type EventMutationJournalDeps,
} from "./event-mutation-journal"
import { mergeChangedVitals } from "../intraop-vitals"
import { createCaseWriteQueue } from "./case-write-queue"
import { createSendOrder, sameSendOrderEntry, type SendOrderEntry } from "./send-order"
import { createSectionSnapshotStore, differingFieldKeys } from "./field-diff"
import { withCompanionFields } from "./section-merge"
import {
  responseRevision,
  type BlockedSaveIssue,
  type CaseSection,
  type SectionRevision,
  type SyncStatus,
} from "./protocol"

/** A queued edit the server rejected as stale, with self-heal declined — needs a clinician's resolution. */
export type ConflictInfo = {
  caseId: string
  section: CaseSection
  localPayload: Record<string, unknown>
  serverRevision: SectionRevision
  /** The revision the queued edit was made on (10.18.0). */
  baseRevision?: SectionRevision
  /** What the screen held in the queued fields before they were changed, as far as known (10.21.1). */
  base?: Record<string, unknown>
}

/** Something the server refused for good; kept in view until dismissed (9.13.0). */
export type RefusedChange = {
  eventId: string
  status: number
  at: string
  /** What was refused: a new entry, an edit to one, or its deletion. */
  change?: "add" | "edit" | "delete"
  /** The event as it was sent: a new entry, or an entry as edited. */
  event?: Record<string, unknown>
}

export type AutosaveManagerState = {
  caseId: string
  status: SyncStatus
  pending: number
  /** Events with a change not yet on the server: new, edited or deleted (9.13.0). */
  queuedEventIds: string[]
  /** The event being sent right now, if any. */
  sendingEventId: string | null
  /** Case sections with field changes not yet on the server. */
  queuedSections: CaseSection[]
  /** Changes the server refused for good, until dismissed. */
  refused: RefusedChange[]
  lastSavedAt: string | null
  error: string | null
  blocked: BlockedSaveIssue | null
  conflict: ConflictInfo | null
}

export type AutosaveManagerDeps = {
  outbox: Omit<OutboxDeps, "orderWrite">
  pendingEvents: Omit<PendingEventStoreDeps, "orderWrite">
  eventMutations: Omit<EventMutationJournalDeps, "orderWrite">
  now?: () => Date
  /**
   * Fired the moment a queued patch comes back "conflict" (outbox's
   * shouldRetryConflict declined to self-heal a 409) from either a live
   * saveSection or a background flush. The manager also mirrors this into
   * AutosaveManagerState.conflict, but a background flush can surface a
   * conflict for a case nobody currently has open, which is what this
   * callback is for — a caller mounted once, app-wide, that shows a
   * resolution UI regardless of which page is active.
   */
  onConflict?: (info: ConflictInfo) => void
}

export type SaveSectionOptions = {
  fullPayload?: Record<string, unknown>
  force?: boolean
  partial?: boolean
}

const EMPTY_STATE = (caseId: string): AutosaveManagerState => ({
  caseId,
  status: "idle",
  pending: 0,
  queuedEventIds: [],
  sendingEventId: null,
  queuedSections: [],
  refused: [],
  lastSavedAt: null,
  error: null,
  blocked: null,
  conflict: null,
})

/**
 * One save coordinator per app runtime. Screens submit clinical intent; this
 * manager owns durable-first storage, per-case ordering, revisions, replay,
 * snapshots, and status notifications.
 */
export function createAutosaveManager(deps: AutosaveManagerDeps) {
  const now = deps.now ?? (() => new Date())
  const queue = createCaseWriteQueue()
  const snapshots = createSectionSnapshotStore()
  const revisions = new Map<string, SectionRevision>()
  const states = new Map<string, AutosaveManagerState>()
  const listeners = new Set<(state: AutosaveManagerState) => void>()

  const key = (caseId: string, section: CaseSection) => `${caseId}:${section}`
  const revisionFor = (caseId: string, section: CaseSection) => revisions.get(key(caseId, section)) ?? null

  function emit(caseId: string, patch: Partial<AutosaveManagerState>): void {
    const next = { ...(states.get(caseId) ?? EMPTY_STATE(caseId)), ...patch, caseId }
    states.set(caseId, next)
    for (const listener of listeners) {
      try { listener(next) } catch { /* a bad UI subscriber cannot break saving */ }
    }
  }

  function setRevision(caseId: string, section: CaseSection, revision: SectionRevision): void {
    if (revision == null) return
    const current = revisions.get(key(caseId, section))
    // Once a v5.6 integer revision is known, a legacy timestamp ref held by an
    // older screen adapter must not downgrade it.
    if (typeof current === "number" && typeof revision === "string") return
    revisions.set(key(caseId, section), revision)
  }

  // The revisions this device's own writes created. A queued patch may move its
  // base over these (a write of ours that landed while it waited its turn) and
  // over nothing else: a revision someone else made in between stays a conflict.
  const ownRevisions = new Map<string, Set<number>>()
  function noteOwnRevision(caseId: string, section: CaseSection, revision: SectionRevision): void {
    if (typeof revision !== "number") return
    const seen = ownRevisions.get(key(caseId, section)) ?? new Set<number>()
    seen.add(revision)
    ownRevisions.set(key(caseId, section), seen)
  }
  function freshenBase(caseId: string, section: CaseSection, base: SectionRevision | undefined): SectionRevision | undefined {
    if (typeof base !== "number") return base
    const seen = ownRevisions.get(key(caseId, section))
    if (!seen) return base
    let next = base
    while (seen.has(next + 1)) next += 1
    return next
  }

  /**
   * A write of this device landed. The known revision is the one this screen has READ, so it moves over this device's own
   * writes only (10.21.1): it used to jump to whatever the reply said, past another person's change made just before, which
   * the open screen then never read and the next save wrote over.
   */
  function acknowledge(caseId: string, section: CaseSection, revision: SectionRevision): void {
    noteOwnRevision(caseId, section, revision)
    const known = revisionFor(caseId, section)
    if (typeof revision !== "number" || typeof known === "string") setRevision(caseId, section, revision)
    // No record had been read: this write made it only when it is the first.
    else if (known === null) { if (revision === 1) setRevision(caseId, section, revision) }
    else setRevision(caseId, section, freshenBase(caseId, section, known) ?? null)
  }
  const acknowledgeEvent = (caseId: string, revision: SectionRevision) => acknowledge(caseId, "intraop", revision)

  function acknowledgePatch(caseId: string, section: CaseSection, response: Parameters<typeof responseRevision>[1]): void {
    acknowledge(caseId, section, responseRevision(section, response))
  }

  /** What the screen holds in the fields of an edit, as far as the server ever confirmed it. */
  function heldBefore(caseId: string, section: CaseSection, edit: Record<string, unknown>): Record<string, unknown> | undefined {
    const held = snapshots.get(caseId, section)
    // The fields said together with them too, where this copy has them: a unit changed elsewhere matters to a new number.
    const fields = held ? withCompanionFields(section, Object.keys(edit)).filter((field) => field in edit || field in held) : []
    return held ? Object.fromEntries(fields.map((field) => [field, held[field] ?? null])) : undefined
  }

  /** Durable at once, before any send: a tap waiting to be sent with the ones after it (10.21.1: with what it changed). */
  function queueSection(caseId: string, section: CaseSection, payload: Record<string, unknown>): Promise<void> {
    return outbox.queue(caseId, section, payload, revisionFor(caseId, section) as BaseUpdatedAtInput, heldBefore(caseId, section, payload))
  }

  /**
   * Saves what is left of a conflicted edit once it was looked at against the server's copy (10.21.1). Sent on the revision
   * that copy was read at, so a third change made meanwhile is a conflict again, never written over.
   */
  async function settleConflict(
    { caseId, section, localPayload }: Pick<ConflictInfo, "caseId" | "section" | "localPayload">,
    { resolved, server, revision }: { resolved: Record<string, unknown>; server: Record<string, unknown>; revision: SectionRevision },
  ): Promise<CasePatchOutcome> {
    await outbox.rebase(caseId, section, { from: localPayload, resolved, server, revision })
    const result = await outbox.flushOne(caseId, section)
    if (result.response) acknowledgePatch(caseId, section, result.response)
    const settled = result.result === "saved" || result.result === "empty"
    // Only what the screen really shows is confirmed: a field that ends with another value is confirmed by the screen once
    // it has taken it in. Counted as known before that, its old value would pass for a new edit on the next save.
    if (settled) {
      const saved = { ...server, ...resolved }
      const shown = Object.keys(localPayload).filter((field) => !differingFieldKeys({ v: localPayload[field] }, { v: saved[field] }, { undefinedClears: true }).length)
      snapshots.merge(caseId, section, Object.fromEntries(shown.map((field) => [field, localPayload[field]])))
    }
    const pending = await refreshPending(caseId)
    emit(caseId, settled
      ? { status: pending > 0 ? "queued" : "saved", lastSavedAt: now().toISOString(), error: null, conflict: null }
      : { status: result.result === "blocked" ? "blocked" : result.result === "conflict" ? "conflict" : "queued", blocked: result.blocked ?? null })
    return result.result === "empty" && !result.dropped ? { ...result, result: "saved" } : result
  }

  const outbox: CaseOutbox = createCaseOutbox({
    ...deps.outbox,
    freshenBase,
    orderWrite: (caseId, _section, run) => queue.enqueue(caseId, run),
  })
  const pendingEvents: PendingEventStore = createPendingEventStore({
    ...deps.pendingEvents,
    getRevision: (caseId) => revisionFor(caseId, "intraop"),
    orderWrite: (caseId, run) => queue.enqueue(caseId, run),
    onAcknowledged: acknowledgeEvent,
  })
  const eventMutations = createEventMutationJournal({
    ...deps.eventMutations,
    orderWrite: (caseId, run) => queue.enqueue(caseId, run),
    onAcknowledged: acknowledgeEvent,
  })
  const sendOrder = createSendOrder(deps.pendingEvents.kv)

  /**
   * Sends a case's queued events and changes in the one order they were made
   * (9.13.0), under the case's write lock. Anything queued before the send
   * order existed goes first: it is the oldest. A pass stops at the first
   * change that cannot go now (offline, a server error, expired sign-in), so
   * nothing is ever sent ahead of something made before it.
   */
  function flushEventsInOrder(caseId: string): Promise<{ saved: number; failed: number }> {
    return queue.enqueue(caseId, async () => {
      const pending = (await pendingEvents.loadPending(caseId)).slice().reverse()
      const mutations = await eventMutations.load(caseId)
      const order = await sendOrder.load(caseId)
      const listed = (entry: SendOrderEntry) => order.some((item) => sameSendOrderEntry(item, entry))
      const sequence: SendOrderEntry[] = [
        ...pending.map((event): SendOrderEntry => ({ kind: "event", id: event.id })).filter((entry) => !listed(entry)),
        ...mutations.map((item): SendOrderEntry => ({ kind: "mutation", id: item.operationId })).filter((entry) => !listed(entry)),
        ...order,
      ]
      let saved = 0
      let failed = 0
      for (const entry of sequence) {
        const eventId = entry.kind === "event" ? entry.id : mutations.find((item) => item.operationId === entry.id)?.eventId ?? null
        emit(caseId, { sendingEventId: eventId })
        const outcome = entry.kind === "event"
          ? await pendingEvents.sendOne(caseId, entry.id)
          : await eventMutations.sendOne(caseId, entry.id)
        emit(caseId, { sendingEventId: null })
        if (outcome === "saved" || outcome === "dropped" || outcome === "missing") {
          if (outcome === "saved") saved += 1
          if (outcome === "dropped") failed += 1
          await sendOrder.remove(caseId, (item) => sameSendOrderEntry(item, entry))
          continue
        }
        if (outcome !== "offline") failed += 1
        break
      }
      return { saved, failed }
    })
  }

  function hydrateSection(
    caseId: string,
    section: CaseSection,
    payload: Record<string, unknown>,
    revision: SectionRevision,
  ): void {
    snapshots.confirm(caseId, section, payload)
    setRevision(caseId, section, revision)
  }

  const refusedSeenKey = (caseId: string) => `lospor_refused_seen_v1_${caseId}`

  /** Refused changes for a case since the clinician last dismissed them. */
  async function refusedFor(caseId: string): Promise<RefusedChange[]> {
    const seen = await deps.pendingEvents.kv.get(refusedSeenKey(caseId)).catch(() => null)
    const after = seen ? Date.parse(seen) : -Infinity
    const events = (await pendingEvents.droppedEvents().catch(() => []))
      .filter((item) => item.caseId === caseId)
      .map((item): RefusedChange => ({
        eventId: String(item.event.id), status: item.status, at: item.droppedAt, change: "add", event: item.event as Record<string, unknown>,
      }))
    const raw = await deps.eventMutations.kv.get("lospor_autosave_event_mutation_dropped_v1").catch(() => null)
    let changes: RefusedChange[] = []
    try {
      const parsed = raw ? JSON.parse(raw) : []
      changes = (Array.isArray(parsed) ? parsed : [])
        .filter((item: { caseId?: string }) => item.caseId === caseId)
        .map((item: { eventId: string; status: number; droppedAt: string; kind?: string; event?: Record<string, unknown> }): RefusedChange => ({
          eventId: item.eventId,
          status: item.status,
          at: item.droppedAt,
          // The journal keeps the edited event, so the list can say what it was.
          change: item.kind === "event.delete" ? "delete" : "edit",
          ...(item.kind === "event.upsert" && item.event ? { event: item.event } : {}),
        }))
    } catch { /* a broken diagnostics log never blocks charting */ }
    return [...events, ...changes].filter((item) => Date.parse(item.at) > after).sort((a, b) => a.at.localeCompare(b.at))
  }

  async function refreshPending(caseId: string): Promise<number> {
    const patches = (await outbox.summary()).entries.filter((entry) => entry.caseId === caseId)
    const events = await pendingEvents.loadPending(caseId)
    const mutations = await eventMutations.load(caseId)
    const pending = patches.length + events.length + mutations.length
    emit(caseId, {
      pending,
      queuedEventIds: [...new Set([...events.map((event) => event.id), ...mutations.map((item) => item.eventId)])],
      queuedSections: [...new Set(patches.map((entry) => entry.section))],
      refused: await refusedFor(caseId),
    })
    return pending
  }

  /** The clinician has seen the refusals listed for this case. */
  async function dismissRefused(caseId: string): Promise<void> {
    await deps.pendingEvents.kv.set(refusedSeenKey(caseId), now().toISOString())
    await refreshPending(caseId)
  }

  async function saveSection(
    caseId: string,
    section: CaseSection,
    payload: Record<string, unknown>,
    options: SaveSectionOptions = {},
  ): Promise<CasePatchOutcome> {
    const fullPayload = options.fullPayload ?? payload
    const body = options.partial || options.force ? payload : snapshots.diff(caseId, section, fullPayload)
    if (!body) {
      const existingBlock = await outbox.blockedIssue(caseId)
      emit(caseId, {
        status: existingBlock ? "blocked" : "saved",
        error: existingBlock?.message ?? null,
        blocked: existingBlock,
        lastSavedAt: existingBlock ? states.get(caseId)?.lastSavedAt ?? null : now().toISOString(),
      })
      if (existingBlock) return { result: "blocked", blocked: existingBlock }
      return { result: "saved" }
    }

    // Durable first: the operation is recoverable before any network request.
    await queueSection(caseId, section, body)
    emit(caseId, { status: "queued", pending: await refreshPending(caseId), error: null, blocked: null })

    const result = await outbox.flushOne(caseId, section)
    if (result.result === "saved") {
      if (result.response) acknowledgePatch(caseId, section, result.response)
      if (options.partial) snapshots.merge(caseId, section, payload)
      else snapshots.confirm(caseId, section, fullPayload)
      const remainingBlock = await outbox.blockedIssue(caseId)
      const pending = await refreshPending(caseId)
      emit(caseId, {
        status: remainingBlock ? "blocked" : pending > 0 ? "queued" : "saved",
        pending,
        lastSavedAt: now().toISOString(),
        error: remainingBlock?.message ?? null,
        blocked: remainingBlock,
      })
    } else if (result.result === "blocked" && result.blocked) {
      if (result.response) acknowledgePatch(caseId, section, result.response)
      if (result.savedPayload) snapshots.merge(caseId, section, result.savedPayload)
      emit(caseId, {
        status: "blocked",
        pending: await refreshPending(caseId),
        lastSavedAt: result.response ? now().toISOString() : states.get(caseId)?.lastSavedAt ?? null,
        error: result.blocked.message,
        blocked: result.blocked,
      })
    } else if (result.result === "conflict" && result.conflict) {
      const conflict: ConflictInfo = { caseId, section, ...result.conflict }
      deps.onConflict?.(conflict)
      emit(caseId, {
        status: "conflict",
        pending: await refreshPending(caseId),
        error: "A newer version exists on the server",
        conflict,
      })
    } else {
      const pending = await refreshPending(caseId)
      const remainingBlock = await outbox.blockedIssue(caseId)
      const effectiveResult: CasePatchResult =
        result.result === "failed" && pending > 0 ? "queued" : result.result
      const failureMessage = result.failure?.kind === "http"
        ? result.failure.message ?? `Save failed (HTTP ${result.failure.status})`
        : result.failure?.kind === "other"
          ? "Save failed"
          : null
      emit(caseId, {
        status: remainingBlock ? "blocked" : effectiveResult === "queued" ? "queued" : "failed",
        pending,
        error: remainingBlock?.message ?? failureMessage ?? (effectiveResult === "failed" ? "Save failed" : null),
        blocked: remainingBlock,
      })
      if (effectiveResult !== result.result) return { ...result, result: effectiveResult }
    }
    return result
  }

  async function flushIntraopBeforeEvents(caseId: string): Promise<boolean> {
    const result = await outbox.flushOne(caseId, "intraop")
    if (result.response) acknowledgePatch(caseId, "intraop", result.response)
    if (result.result === "blocked") {
      if (result.savedPayload) snapshots.merge(caseId, "intraop", result.savedPayload)
    }
    // A field to be asked about does not hold back the chart: its entries are saved on their own.
    return ["empty", "saved", "blocked", "conflict"].includes(result.result)
  }

  /**
   * When this device last changed each entry. Every reply corrects the device's clock, by a few milliseconds or by
   * minutes, also backwards: the second of two quick changes was then stamped before the first, and the server refused it
   * as older than "a later change on another screen" (10.19.2).
   */
  const lastMade = new Map<string, number>()
  function madeAfterOwnChanges(caseId: string, eventIds: string[], madeAt: unknown): string | null {
    const at = typeof madeAt === "string" ? Date.parse(madeAt) : NaN
    if (!Number.isFinite(at)) return null
    const keys = eventIds.map((id) => `${caseId}:${id}`)
    const made = Math.max(at, ...keys.map((key) => (lastMade.get(key) ?? -Infinity) + 1))
    for (const key of keys) lastMade.set(key, made)
    return new Date(made).toISOString()
  }

  async function appendEvent<T extends PendingEvent>(caseId: string, added: T): Promise<void> {
    const recordedAt = madeAfterOwnChanges(caseId, [String(added.id)], (added as { recordedAt?: unknown }).recordedAt)
    // Sent as the time the entry was made: one put back after its deletion must not be dated before it either.
    const event = recordedAt ? { ...added, recordedAt } : added
    await pendingEvents.updatePending<T>(caseId, (current) => prependPendingEvent(current, event))
    await sendOrder.record(caseId, { kind: "event", id: event.id })
    emit(caseId, { status: "queued", pending: await refreshPending(caseId), error: null })
    if (!await flushIntraopBeforeEvents(caseId)) {
      emit(caseId, {
        status: "queued",
        pending: await refreshPending(caseId),
        error: null,
      })
      return
    }
    const result = await flushEventsInOrder(caseId)
    const pending = await refreshPending(caseId)
    const existingBlock = await outbox.blockedIssue(caseId)
    emit(caseId, {
      status: existingBlock ? "blocked" : result.failed > 0 ? "failed" : pending > 0 ? "queued" : "saved",
      pending,
      lastSavedAt: result.saved > 0 ? now().toISOString() : states.get(caseId)?.lastSavedAt ?? null,
      error: existingBlock?.message ?? (result.failed > 0 ? "Event save failed" : null),
    })
  }

  /**
   * A change to an event that has not left the device yet is made to the
   * queued event itself (9.13.0): a deletion cancels it and nothing is ever
   * sent; an edit becomes its content. Decided under the case's write lock,
   * so it cannot race a send already on its way -- once sent, the change goes
   * through the queue like any other.
   */
  function applyToUnsentEvent(operation: EventMutation): Promise<boolean> {
    return queue.enqueue(operation.caseId, async () => {
      const unsent = (await pendingEvents.loadPending(operation.caseId)).some((event) => event.id === operation.eventId)
      if (!unsent) return false
      if (operation.kind === "event.delete") {
        await pendingEvents.updatePending(operation.caseId, (events) => events.filter((event) => event.id !== operation.eventId))
        await eventMutations.removeForEvent(operation.caseId, operation.eventId)
        await sendOrder.remove(operation.caseId, (entry) => entry.kind === "event" && entry.id === operation.eventId)
      } else if (operation.kind === "event.upsert") {
        await pendingEvents.updatePending(operation.caseId, (events) => events.map((event) =>
          event.id === operation.eventId ? {
            ...event, ...mergeChangedVitals(event, operation.event), id: event.id,
            // It is sent dated as this change is, so that the next one can be dated after it.
            ...("recordedAt" in event ? { recordedAt: operation.queuedAt } : {}),
          } : event))
      }
      return true
    })
  }

  async function stageEventMutation(asked: EventMutation): Promise<void> {
    const changed = asked.kind === "event.batch"
      ? [...asked.ops.add, ...asked.ops.update].map((event) => String(event.id)).concat(asked.ops.remove)
      : [asked.eventId]
    const operation = { ...asked, queuedAt: madeAfterOwnChanges(asked.caseId, changed, asked.queuedAt) ?? asked.queuedAt }
    if (!await applyToUnsentEvent(operation)) {
      await eventMutations.stage({
        ...operation,
        baseRevision: revisionFor(operation.caseId, "intraop") ?? operation.baseRevision,
      })
      await sendOrder.record(operation.caseId, { kind: "mutation", id: operation.operationId })
    }
    emit(operation.caseId, { status: "queued", pending: await refreshPending(operation.caseId), error: null })
    if (!await flushIntraopBeforeEvents(operation.caseId)) {
      emit(operation.caseId, {
        status: "queued",
        pending: await refreshPending(operation.caseId),
        error: null,
      })
      return
    }
    const result = await flushEventsInOrder(operation.caseId)
    const pending = await refreshPending(operation.caseId)
    const existingBlock = await outbox.blockedIssue(operation.caseId)
    emit(operation.caseId, {
      status: existingBlock ? "blocked" : result.failed > 0 ? "failed" : pending > 0 ? "queued" : "saved",
      pending,
      lastSavedAt: result.saved > 0 ? now().toISOString() : states.get(operation.caseId)?.lastSavedAt ?? null,
      error: existingBlock?.message ?? (result.failed > 0 ? "Event change failed" : null),
    })
  }

  async function flushCase(caseId: string): Promise<{ saved: number; failed: number; discarded: number; conflicts: ConflictInfo[] }> {
    emit(caseId, { status: "saving", error: null, blocked: null, conflict: null })
    let blocked: BlockedSaveIssue | null = null
    let conflict: ConflictInfo | null = null
    let eventsReady = true
    let saved = 0
    let discarded = 0
    let sectionFailed = 0
    const conflicts: ConflictInfo[] = []
    for (const section of ["preop", "intraop", "postop"] as const) {
      const result = await outbox.flushOne(caseId, section)
      if (result.result === "saved") {
        saved += 1
        if (result.response) acknowledgePatch(caseId, section, result.response)
      } else if (result.result === "empty") {
        // Every section is asked, queued or not. Only a patch the server
        // refused for good is a discard; counting the sections that simply had
        // nothing queued told clinicians "3 saves were discarded" while every
        // edit had in fact been saved (found on the appliance, 2026-11-14).
        if (result.dropped) discarded += 1
      } else if (result.result === "blocked" && result.blocked) {
        sectionFailed += 1
        blocked ??= result.blocked
        if (result.response) acknowledgePatch(caseId, section, result.response)
        if (result.savedPayload) snapshots.merge(caseId, section, result.savedPayload)
      } else if (result.result === "conflict" && result.conflict) {
        // First conflict in the case wins the displayed state; every one
        // still reaches both the tally and the caller through onConflict —
        // a background flush may find more than one section stale at once.
        const info: ConflictInfo = { caseId, section, ...result.conflict }
        conflict ??= info
        conflicts.push(info)
        deps.onConflict?.(info)
      } else {
        sectionFailed += 1
      }
      if (
        section === "intraop" &&
        result.result !== "empty" &&
        result.result !== "saved" &&
        result.result !== "blocked" &&
        result.result !== "conflict"
      ) {
        eventsReady = false
      }
    }
    const events = eventsReady
      ? await flushEventsInOrder(caseId)
      : { saved: 0, failed: 0 }
    const mutations = { saved: 0, failed: 0 }
    const pending = await refreshPending(caseId)
    const failed = sectionFailed + events.failed + mutations.failed
    emit(caseId, {
      status: blocked ? "blocked" : conflict ? "conflict" : failed > 0 ? "failed" : pending > 0 ? "queued" : "saved",
      pending,
      lastSavedAt: failed === 0 && !blocked && !conflict && pending === 0 ? now().toISOString() : states.get(caseId)?.lastSavedAt ?? null,
      error: blocked?.message ?? (conflict ? "A newer version exists on the server" : (failed > 0 ? "Some changes are still waiting" : null)),
      blocked,
      conflict,
    })
    return { saved: saved + events.saved + mutations.saved, failed, discarded, conflicts }
  }

  async function flushAll(): Promise<{ saved: number; failed: number; discarded: number; conflicts: ConflictInfo[] }> {
    await outbox.reconcile()
    const caseIds = new Set<string>((await outbox.summary()).entries.map((entry) => entry.caseId))
    for (const id of await deps.pendingEvents.kv.get("lospor_pending_intraop_index").then((raw) => {
      if (!raw) return [] as string[]
      try { const value = JSON.parse(raw); return Array.isArray(value) ? value : [] } catch { return [] as string[] }
    }).catch(() => [])) caseIds.add(id)
    for (const id of await deps.eventMutations.kv.get("lospor_autosave_event_mutation_index_v1").then((raw) => {
      if (!raw) return [] as string[]
      try { const value = JSON.parse(raw); return Array.isArray(value) ? value : [] } catch { return [] as string[] }
    }).catch(() => [])) caseIds.add(id)
    let saved = 0
    let failed = 0
    let discarded = 0
    const conflicts: ConflictInfo[] = []
    for (const caseId of caseIds) {
      const result = await flushCase(caseId)
      saved += result.saved
      failed += result.failed
      discarded += result.discarded
      conflicts.push(...result.conflicts)
    }
    return { saved, failed, discarded, conflicts }
  }

  return {
    hydrateSection,
    setRevision,
    getRevision: revisionFor,
    /** The section as the server last confirmed it to this screen, if that is the copy `revision` names (10.18.0). */
    confirmedAt(caseId: string, section: CaseSection, revision: SectionRevision | undefined): Record<string, unknown> | null {
      return revision != null && revisionFor(caseId, section) === revision ? snapshots.get(caseId, section) : null
    },
    /** Record some fields as the server now holds them, the rest of the known copy left alone (10.18.0). */
    confirmFields(caseId: string, section: CaseSection, fields: Record<string, unknown>): void {
      if (snapshots.get(caseId, section)) snapshots.merge(caseId, section, fields)
    },
    getState: (caseId: string) => states.get(caseId) ?? EMPTY_STATE(caseId),
    subscribe(listener: (state: AutosaveManagerState) => void) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    saveSection,
    queueSection,
    settleConflict,
    /** A write this device made outside the queue landed at this revision. */
    acknowledge,
    /** Changes whenever this device reads the section or writes it: a read that began before is older than the screen. */
    changeMark: (caseId: string, section: CaseSection): string =>
      `${revisionFor(caseId, section) ?? ""}|${Math.max(0, ...(ownRevisions.get(key(caseId, section)) ?? []))}`,
    /** The section as last confirmed to this screen, and the revision it was read at. */
    confirmed(caseId: string, section: CaseSection): { payload: Record<string, unknown>; revision: SectionRevision } | null {
      const payload = snapshots.get(caseId, section)
      return payload ? { payload, revision: revisionFor(caseId, section) } : null
    },
    /**
     * Whether a section's form holds anything the server has not confirmed: typed and waiting for its save,
     * being sent, or queued offline. Editing cues (10.15.0) take in another person's change only when not.
     */
    hasUnsavedChanges(caseId: string, section: CaseSection, fullPayload: Record<string, unknown>): boolean {
      if ((states.get(caseId)?.queuedSections ?? []).includes(section)) return true
      return snapshots.unsaved(caseId, section, fullPayload).length > 0
    },
    appendEvent,
    stageEventMutation,
    dismissRefused,
    refreshPending,
    flushCase,
    flushAll,
    waitForCase: (caseId: string) => queue.idle(caseId),
    runExclusive: <T>(caseId: string, operation: () => Promise<T>) => queue.enqueue(caseId, operation),
    clearQueues: () => queue.clear(),
    clearCase(caseId: string) {
      snapshots.clear(caseId)
      for (const section of ["preop", "intraop", "postop"] as const) revisions.delete(key(caseId, section))
      states.delete(caseId)
    },
    async discardCase(caseId: string): Promise<void> {
      snapshots.clear(caseId)
      for (const section of ["preop", "intraop", "postop"] as const) revisions.delete(key(caseId, section))
      states.delete(caseId)
      await Promise.all([
        outbox.clearAllForCase(caseId),
        pendingEvents.storePending(caseId, []),
        eventMutations.clearCase(caseId),
        sendOrder.clearCase(caseId),
      ])
    },
    outbox,
    pendingEvents,
    eventMutations,
  }
}
