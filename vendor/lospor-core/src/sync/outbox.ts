// The offline tray ("outbox"): section patches that could not reach the
// server are persisted locally and replayed later. Ported from
// lospor-mobile/src/lib/offline-case-patches.ts (v4.1.x) with storage
// (KVAdapter) and transport injected so web and mobile share one
// implementation — including all its defenses:
//
//  - data written BEFORE the index (a crash leaves a repairable orphan,
//    never an index entry with no data), with reconcile() at startup
//  - merge-on-queue: re-queueing a section lays newer fields over the queued
//    ones (latest value per field wins), and keeps the ORIGINAL base
//    timestamp so conflict detection still compares against what the user
//    actually saw
//  - flush discards permanently-rejected patches (404/403: case deleted or
//    access revoked) instead of retrying forever, keeps everything else
//
// STORAGE KEYS are identical to the historical mobile keys so devices with
// queued data survive the upgrade without losing their tray.

import {
  blockedSaveValueChanged,
  captureBlockedSaveValues,
  responseRevision,
  type BlockedSaveIssue,
  type CasePatchResponse,
  type CaseSection,
  type KVAdapter,
  type SectionRevision,
} from "./protocol"
import { createCaseWriteQueue } from "./case-write-queue"
import { withCompanionFields } from "./section-merge"
import { createSingleFlightQueue } from "./single-flight-queue"

export type CasePatchResult = "saved" | "queued" | "blocked" | "empty" | "failed" | "conflict"
export type CasePatchOutcome = {
  result: CasePatchResult
  response?: CasePatchResponse
  blocked?: BlockedSaveIssue
  savedPayload?: Record<string, unknown>
  failure?: PatchFailure
  /**
   * Set with result "empty" only when a queued patch was thrown away because
   * the server refused it for good (404/403: case deleted or access lost).
   * A plain "empty" means nothing was queued for that section -- not a loss.
   */
  dropped?: true
  /** Set when result is "conflict": the queued edit and what the server has now, unresolved. */
  conflict?: {
    localPayload: Record<string, unknown>
    serverRevision: SectionRevision
    baseRevision?: SectionRevision
    /** What the screen held in the queued fields before they were changed, as far as known (10.21.1). */
    base?: Record<string, unknown>
  }
}

/** What flushOne needs in order to decide whether a 409 is safe to auto-retry. */
export type ConflictRetryContext = {
  caseId: string
  section: CaseSection
  /** The base this queued patch was written against, or undefined if none was ever established. */
  baseUpdatedAt: SectionRevision | undefined
  /** The server's current revision, read from the 409 response. */
  serverRevision: SectionRevision
}

/**
 * The conflict base may be a concrete timestamp or a thunk. A thunk is
 * resolved INSIDE the queued operation, right before the request goes out —
 * so a save that waited behind another write reads the freshest base instead
 * of the one captured when it was submitted (rapid successive saves would
 * otherwise carry a stale base and 409 against their own predecessor).
 */
export type BaseUpdatedAtInput = SectionRevision | undefined | (() => SectionRevision | undefined)

function resolveBase(base: BaseUpdatedAtInput): SectionRevision | undefined {
  return typeof base === "function" ? base() : base
}

export type OutboxEntry = { caseId: string; section: CaseSection }
export type OutboxSummary = { count: number; entries: OutboxEntry[] }

/** How a failed send should be treated by the outbox. */
export type PatchFailure =
  | { kind: "network" } // no connectivity — queue/keep the patch
  // Server answered with an error status. For a 409 the classifier SHOULD
  // include the server's current timestamp (serverVersion.updatedAt) so the
  // flush can self-heal once instead of replaying the stale base forever.
  | {
      kind: "http"
      status: number
      serverUpdatedAt?: string
      serverRevision?: SectionRevision
      blocked?: BlockedSaveIssue
      message?: string
    }
  | { kind: "other" } // anything else — keep the patch, report failed

export type OutboxDeps = {
  kv: KVAdapter
  /** Perform the actual PATCH. May throw; classifyError maps the throw. */
  sendPatch: (
    caseId: string,
    section: CaseSection,
    payload: unknown,
    baseUpdatedAt: SectionRevision | undefined,
  ) => Promise<CasePatchResponse>
  /** Map a thrown error from sendPatch to outbox semantics. */
  classifyError: (err: unknown) => PatchFailure
  /**
   * Optional write-ordering hook (per-case single-flight queue). Defaults to
   * immediate execution. Historically mobile only ordered intraop patches.
   */
  orderWrite?: <T>(caseId: string, section: CaseSection, run: () => Promise<T>) => Promise<T>
  /**
   * Decide whether a 409 flushing a queued patch is safe to self-heal
   * (adopt the server's revision and resend the exact queued payload) or is
   * a genuine conflict that must be surfaced instead. Undecided (the
   * default) always retries once — mobile's product decision, and the
   * behaviour this module has always had. Web supplies a stricter policy
   * (see conflict-retry.ts's own web/mobile split) so a real edit made by
   * someone else is never silently overwritten by a stale offline payload;
   * a declined retry comes back as CasePatchResult "conflict" with the
   * queued edit and the server's revision, patch left queued, untouched.
   */
  shouldRetryConflict?: (ctx: ConflictRetryContext) => boolean
  /**
   * The base a queued patch is sent on, read when it is sent, not when it was
   * queued: a patch waits its turn behind the case's other writes, and one of
   * them (this device's own event) may have moved the revision on since. The
   * manager answers with the queued base advanced over revisions this device
   * itself created, and never over anyone else's. Undecided keeps the base
   * as queued.
   */
  freshenBase?: (caseId: string, section: CaseSection, base: SectionRevision | undefined) => SectionRevision | undefined
  /**
   * Best-effort notification after any mutation of the tray (queue, clear,
   * successful save/flush) with the fresh summary — lets UI badges track the
   * queued count live instead of polling. Never awaited, errors swallowed.
   */
  onChange?: (summary: OutboxSummary) => void
}

export const OUTBOX_INDEX_KEY = "lospor_pending_case_patches"

/** A queued edit the server permanently refused (case deleted or access revoked) — never resent. */
export type DroppedCasePatch = {
  caseId: string
  section: CaseSection
  payload: Record<string, unknown>
  status: number
  droppedAt: string
}

// Mirrors event-mutation-journal.ts's DROPPED_EVENT_MUTATIONS_KEY exactly: a
// discard is silent-by-construction (there is no server acknowledgement to
// show it happened), so the last word on the data has to live somewhere a
// clinician or support can still find it. Bounded, best-effort, never on the
// path that decides whether the discard itself succeeds.
export const DROPPED_CASE_PATCHES_KEY = "lospor_patchq_dropped_v1"

// v5.1: patches moved to their own key namespace. The historical key
// `lospor_pending_${section}_${caseId}` COLLIDED with the pending-events
// journal for section "intraop" (`lospor_pending_intraop_${caseId}`): a
// queued intraop section patch and queued intraop events for the same case
// silently overwrote each other, and a patch flush could destroy queued
// events. reconcile() migrates legacy entries on startup.
export function outboxPatchKey(caseId: string, section: CaseSection): string {
  return `lospor_patchq_${section}_${caseId}`
}

export function legacyOutboxPatchKey(caseId: string, section: CaseSection): string {
  return `lospor_pending_${section}_${caseId}`
}

const ALL_SECTIONS: readonly CaseSection[] = ["preop", "postop", "intraop"]

type StoredBlockedChange = {
  issue: BlockedSaveIssue
  values: Record<string, unknown>
}

type StoredPatch = {
  payload?: unknown
  /** What the screen held in the payload's fields before they were changed (10.21.1): kept with the patch over a restart. */
  base?: Record<string, unknown>
  baseUpdatedAt?: SectionRevision
  queuedAt?: string
  blocked?: StoredBlockedChange[]
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? { ...(value as Record<string, unknown>) }
    : {}
}

function hasKeys(value: Record<string, unknown>): boolean {
  return Object.keys(value).length > 0
}

function quarantine(
  payload: Record<string, unknown>,
  issue: BlockedSaveIssue,
): { remaining: Record<string, unknown>; blocked: StoredBlockedChange } {
  const remaining = { ...payload }
  const values = captureBlockedSaveValues(issue, payload)
  for (const blockedKey of issue.blockedKeys) {
    delete remaining[blockedKey]
  }
  // A malformed or old response must still stop a permanent retry loop.
  if (Object.keys(values).length === 0) {
    Object.assign(values, payload)
    for (const key of Object.keys(remaining)) delete remaining[key]
  }
  return { remaining, blocked: { issue, values } }
}

export type CaseOutbox = ReturnType<typeof createCaseOutbox>

export function createCaseOutbox(deps: OutboxDeps) {
  const { kv, sendPatch, classifyError } = deps
  const orderWrite = deps.orderWrite ?? (<T,>(_caseId: string, _section: CaseSection, run: () => Promise<T>) => run())

  // All index mutations are serialized through one queue: the historical
  // mobile implementation let parallel flushes read-modify-write the index
  // concurrently, which could silently lose a removal (lost-update race).
  const indexQueue = createSingleFlightQueue()

  // One flush per case section at a time. The live save and the background
  // flusher used to read the same stored patch and both send it: the second
  // copy 409'd, was retried on the newer revision, and wrote the older value
  // over an edit saved in between. Sends still go through orderWrite; this
  // lock only ever wraps it, never the other way round, so it cannot deadlock.
  const flushLocks = createCaseWriteQueue()

  // One read-merge-write of a stored patch at a time. Two queue() calls that
  // both read the old patch and both wrote back lost one of the two fields
  // (mobile writes each intraop tap straight into the queue). Held only around
  // storage, never across a network send, so a tap never waits on a flush.
  const patchLocks = createCaseWriteQueue()
  const withPatchLock = <T,>(caseId: string, section: CaseSection, run: () => Promise<T>): Promise<T> =>
    patchLocks.enqueue(`${caseId}:${section}`, run)

  function notifyChanged(): void {
    if (!deps.onChange) return
    void summary()
      .then((s) => deps.onChange?.(s))
      .catch(() => {})
  }

  async function loadIndex(): Promise<OutboxEntry[]> {
    const raw = await kv.get(OUTBOX_INDEX_KEY)
    if (!raw) return []
    try {
      const parsed = JSON.parse(raw)
      return Array.isArray(parsed) ? parsed : []
    } catch {
      return []
    }
  }

  async function storeIndex(entries: OutboxEntry[]): Promise<void> {
    if (entries.length === 0) {
      await kv.delete(OUTBOX_INDEX_KEY)
      return
    }
    await kv.set(OUTBOX_INDEX_KEY, JSON.stringify(entries))
  }

  function addIndexEntry(caseId: string, section: CaseSection): Promise<void> {
    return indexQueue.enqueue(async () => {
      const entries = await loadIndex()
      if (entries.some((entry) => entry.caseId === caseId && entry.section === section)) return
      await storeIndex([...entries, { caseId, section }])
    })
  }

  function removeIndexEntry(caseId: string, section: CaseSection): Promise<void> {
    return indexQueue.enqueue(async () => {
      const entries = await loadIndex()
      await storeIndex(entries.filter((entry) => entry.caseId !== caseId || entry.section !== section))
    })
  }

  async function summary(): Promise<OutboxSummary> {
    const entries = await loadIndex()
    return { count: entries.length, entries }
  }

  async function queuedCaseIds(): Promise<string[]> {
    const entries = await loadIndex()
    return [...new Set(entries.map((e) => e.caseId))]
  }

  async function clearAll(): Promise<number> {
    const entries = await loadIndex()
    await Promise.all(entries.map((e) => kv.delete(outboxPatchKey(e.caseId, e.section)).catch(() => {})))
    await kv.delete(OUTBOX_INDEX_KEY).catch(() => {})
    // Mirrors event-mutation-journal.ts's clearAll: a full reset (logout,
    // device wipe) takes the diagnostic record with it too. A single case's
    // clearAllForCase does not -- that is not "confirmed case deletion or
    // deliberate user action" over the dropped record itself.
    await kv.delete(DROPPED_CASE_PATCHES_KEY).catch(() => {})
    notifyChanged()
    return entries.length
  }

  async function queue(
    caseId: string,
    section: CaseSection,
    payload: unknown,
    baseUpdatedAtInput?: BaseUpdatedAtInput,
    base?: Record<string, unknown>,
  ): Promise<void> {
    // Stored patches need a concrete base — resolve any thunk at queue time.
    const baseUpdatedAt = resolveBase(baseUpdatedAtInput)
    await withPatchLock(caseId, section, () => mergeIntoStored(caseId, section, payload, baseUpdatedAt, base))
    await addIndexEntry(caseId, section)
    notifyChanged()
  }

  async function mergeIntoStored(
    caseId: string,
    section: CaseSection,
    payload: unknown,
    baseUpdatedAt: SectionRevision | undefined,
    base: Record<string, unknown> = {},
  ): Promise<void> {
    // Write patch data BEFORE updating the index so a crash between the two
    // leaves a repairable orphan rather than an index entry with no data.
    const key = outboxPatchKey(caseId, section)
    const existingRaw = await kv.get(key).catch(() => null)
    let nextPayload = payload
    let nextBaseUpdatedAt = baseUpdatedAt
    let nextBlocked: StoredBlockedChange[] = []
    let nextBase = base
    if (existingRaw) {
      try {
        const existing = JSON.parse(existingRaw) as StoredPatch
        nextBlocked = Array.isArray(existing.blocked) ? existing.blocked : []
        if (payload && typeof payload === "object" && !Array.isArray(payload) && nextBlocked.length > 0) {
          const incoming = { ...(payload as Record<string, unknown>) }
          nextBlocked = nextBlocked.filter((blocked) => {
            const changed = blockedSaveValueChanged(blocked.issue, blocked.values, incoming)
            if (changed) return false
            for (const blockedKey of blocked.issue.blockedKeys) delete incoming[blockedKey]
            return true
          })
          nextPayload = incoming
        }
        if (
          nextPayload &&
          existing.payload &&
          typeof nextPayload === "object" &&
          typeof existing.payload === "object" &&
          !Array.isArray(nextPayload) &&
          !Array.isArray(existing.payload)
        ) {
          nextPayload = {
            ...(existing.payload as Record<string, unknown>),
            ...(nextPayload as Record<string, unknown>),
          }
        }
        nextBaseUpdatedAt = existing.baseUpdatedAt ?? baseUpdatedAt
        // A field queued before keeps what it held before its first change; one queued without that stays unknown.
        const queuedBefore = Object.keys(asRecord(existing.payload))
        nextBase = {
          ...Object.fromEntries(Object.entries(base).filter(([field]) => !queuedBefore.includes(field))),
          ...asRecord(existing.base),
        }
      } catch {
        nextPayload = payload
      }
    }
    await kv.set(key, JSON.stringify({
      payload: nextPayload,
      ...(hasKeys(nextBase) ? { base: nextBase } : {}),
      baseUpdatedAt: nextBaseUpdatedAt,
      queuedAt: new Date().toISOString(),
      ...(nextBlocked.length > 0 ? { blocked: nextBlocked } : {}),
    }))
  }

  /**
   * Puts the outcome of a conflict in place of the queued patch (10.21.1): `resolved` is what is still to be saved of
   * the payload `from` that was looked at, to be sent on the revision read for it. A field changed again meanwhile
   * keeps its newer value.
   */
  async function rebase(
    caseId: string,
    section: CaseSection,
    { from, resolved, server, revision }: {
      from: Record<string, unknown>
      resolved: Record<string, unknown>
      /** The fields of `from` as the server holds them: what the next comparison is made against. */
      server: Record<string, unknown>
      revision: SectionRevision
    },
  ): Promise<void> {
    let left = false
    await withPatchLock(caseId, section, async () => {
      const raw = await kv.get(outboxPatchKey(caseId, section))
      if (!raw) return
      const stored = JSON.parse(raw) as StoredPatch
      const payload = { ...resolved }
      const now = asRecord(stored.payload)
      for (const field of Object.keys(now)) {
        if (!(field in from) || JSON.stringify(now[field]) !== JSON.stringify(from[field])) payload[field] = now[field]
      }
      const base = { ...asRecord(stored.base), ...server }
      left = hasKeys(payload) || !!stored.blocked?.length
      if (!left) await kv.delete(outboxPatchKey(caseId, section))
      else await kv.set(outboxPatchKey(caseId, section), JSON.stringify({
        ...stored,
        payload,
        base: Object.fromEntries(withCompanionFields(section, Object.keys(payload)).filter((field) => field in base).map((field) => [field, base[field]])),
        baseUpdatedAt: revision ?? undefined,
      }))
    })
    if (!left) await removeIndexEntry(caseId, section)
    notifyChanged()
  }

  /**
   * Reconcile the index against actual storage contents. Call once at app
   * startup so a crash mid-write cannot leave the queue permanently
   * inconsistent. See the mobile original for the two repair cases.
   */
  async function reconcile(): Promise<void> {
    await indexQueue.enqueue(reconcileUnlocked)
    notifyChanged()
  }

  /**
   * Move a patch stored under the legacy `lospor_pending_*` key to the new
   * namespace. Shape-checked: an ARRAY under the intraop legacy key is the
   * pending-events journal (the historical collision) and is left alone.
   */
  async function migrateLegacyKey(caseId: string, section: CaseSection): Promise<void> {
    const legacyKey = legacyOutboxPatchKey(caseId, section)
    const legacy = await kv.get(legacyKey).catch(() => null)
    if (!legacy) return
    try {
      const parsed = JSON.parse(legacy)
      if (Array.isArray(parsed)) return // pending-events journal — not ours
      if (!parsed || typeof parsed !== "object" || !("payload" in parsed)) return
    } catch {
      return
    }
    const existing = await kv.get(outboxPatchKey(caseId, section)).catch(() => null)
    if (!existing) await kv.set(outboxPatchKey(caseId, section), legacy)
    await kv.delete(legacyKey).catch(() => {})
  }

  async function reconcileUnlocked(): Promise<void> {
    // Preferred path: enumerate actual storage. This rediscovers patches for
    // caseIds the index has completely lost (e.g. a multi-tab lost-update on
    // the index) — the candidate walk below can only find orphans for
    // caseIds it already knows about. SecureStore can't enumerate, so mobile
    // falls through to the candidate walk.
    if (kv.keys) {
      try {
        // Migrate any legacy-key patches first (shape-checked, see above).
        const legacyKeys = await kv.keys("lospor_pending_")
        for (const key of legacyKeys) {
          for (const section of ALL_SECTIONS) {
            const prefix = `lospor_pending_${section}_`
            if (key.startsWith(prefix)) {
              await migrateLegacyKey(key.slice(prefix.length), section)
              break
            }
          }
        }
        const keys = await kv.keys("lospor_patchq_")
        const found: OutboxEntry[] = []
        for (const key of keys) {
          for (const section of ALL_SECTIONS) {
            const prefix = `lospor_patchq_${section}_`
            if (key.startsWith(prefix)) {
              found.push({ caseId: key.slice(prefix.length), section })
              break
            }
          }
        }
        await storeIndex(found)
        return
      } catch {
        /* enumeration failed — fall through to the candidate walk */
      }
    }

    const entries = await loadIndex()

    const candidates = new Map<string, OutboxEntry>()
    for (const entry of entries) {
      candidates.set(`${entry.caseId}:${entry.section}`, entry)
    }
    // Derive candidate keys across all sections for every known caseId so we
    // catch the "data written, index not written" crash case.
    const caseIds = [...new Set(entries.map((e) => e.caseId))]
    for (const caseId of caseIds) {
      for (const section of ALL_SECTIONS) {
        const key = `${caseId}:${section}`
        if (!candidates.has(key)) candidates.set(key, { caseId, section })
      }
    }

    const candidateList = [...candidates.values()]
    // Migrate any legacy-key patches for known candidates (non-enumerating
    // storage can only migrate what the index remembers).
    for (const entry of candidateList) {
      await migrateLegacyKey(entry.caseId, entry.section)
    }
    const results = await Promise.all(
      candidateList.map((entry) => kv.get(outboxPatchKey(entry.caseId, entry.section)).catch(() => null)),
    )
    await storeIndex(candidateList.filter((_, i) => results[i] !== null))
  }

  async function clearOne(caseId: string, section: CaseSection): Promise<void> {
    await kv.delete(outboxPatchKey(caseId, section))
    await removeIndexEntry(caseId, section)
    notifyChanged()
  }

  /** Record a permanent discard before it is cleared. Diagnostics must never block the discard itself. */
  async function recordDropped(caseId: string, section: CaseSection, payload: Record<string, unknown>, status: number): Promise<void> {
    try {
      const raw = await kv.get(DROPPED_CASE_PATCHES_KEY)
      const parsed = raw ? JSON.parse(raw) : []
      const current: DroppedCasePatch[] = Array.isArray(parsed) ? parsed : []
      current.push({ caseId, section, payload, status, droppedAt: new Date().toISOString() })
      await kv.set(DROPPED_CASE_PATCHES_KEY, JSON.stringify(current.slice(-200)))
    } catch {
      // Best-effort: a diagnostics write must never be why a discard fails.
    }
  }

  /** The bounded record of permanently-discarded patches, most recent last. */
  async function droppedPatches(): Promise<DroppedCasePatch[]> {
    const raw = await kv.get(DROPPED_CASE_PATCHES_KEY).catch(() => null)
    if (!raw) return []
    try {
      const parsed = JSON.parse(raw)
      return Array.isArray(parsed) ? parsed : []
    } catch {
      return []
    }
  }

  async function storePatch(caseId: string, section: CaseSection, patch: StoredPatch): Promise<void> {
    await kv.set(outboxPatchKey(caseId, section), JSON.stringify(patch))
    await addIndexEntry(caseId, section)
    notifyChanged()
  }

  async function storeBlockedOnly(
    caseId: string,
    section: CaseSection,
    blocked: StoredBlockedChange[],
    baseUpdatedAt: SectionRevision | undefined,
  ): Promise<void> {
    await storePatch(caseId, section, {
      payload: {},
      baseUpdatedAt,
      queuedAt: new Date().toISOString(),
      blocked,
    })
  }

  /** Remove all queued patches for a case (call after the case is deleted). */
  async function clearAllForCase(caseId: string): Promise<void> {
    await indexQueue.enqueue(async () => {
      const entries = await loadIndex()
      const forCase = entries.filter((e) => e.caseId === caseId)
      await Promise.all(forCase.map((e) => kv.delete(outboxPatchKey(e.caseId, e.section))))
      await storeIndex(entries.filter((e) => e.caseId !== caseId))
    })
    notifyChanged()
  }

  async function load<T = unknown>(caseId: string, section: CaseSection): Promise<T | null> {
    const raw = await kv.get(outboxPatchKey(caseId, section))
    if (!raw) return null
    try {
      const parsed = JSON.parse(raw) as StoredPatch
      const payload = asRecord(parsed?.payload)
      for (const blocked of parsed?.blocked ?? []) Object.assign(payload, blocked.values)
      return (hasKeys(payload) ? payload : null) as T | null
    } catch {
      return null
    }
  }

  async function blockedIssue(caseId: string): Promise<BlockedSaveIssue | null> {
    for (const section of ALL_SECTIONS) {
      const raw = await kv.get(outboxPatchKey(caseId, section)).catch(() => null)
      if (!raw) continue
      try {
        const parsed = JSON.parse(raw) as StoredPatch
        const issue = parsed.blocked?.[0]?.issue
        if (issue) return issue
      } catch {
        // Reconciliation owns malformed-entry cleanup.
      }
    }
    return null
  }

  function sendInOrder(
    caseId: string,
    section: CaseSection,
    payload: unknown,
    baseUpdatedAt: BaseUpdatedAtInput,
  ): Promise<CasePatchResponse> {
    // The thunk (if any) resolves inside the queued run — freshest base wins.
    return orderWrite(caseId, section, () => sendPatch(caseId, section, payload, resolveBase(baseUpdatedAt)))
  }

  /** Try to save now; on a network failure, queue for later instead of losing the data. */
  async function save(
    caseId: string,
    section: CaseSection,
    payload: unknown,
    baseUpdatedAt?: BaseUpdatedAtInput,
  ): Promise<CasePatchOutcome> {
    try {
      const response = await sendInOrder(caseId, section, payload, baseUpdatedAt)
      await clearOne(caseId, section)
      return { result: "saved", response }
    } catch (err) {
      const failure = classifyError(err)
      if (failure.kind === "network") {
        await queue(caseId, section, payload, baseUpdatedAt)
        return { result: "queued" }
      }
      throw err
    }
  }

  function flushOne(
    caseId: string,
    section: CaseSection,
  ): Promise<CasePatchOutcome> {
    return flushLocks.enqueue(`${caseId}:${section}`, () => flushOneUnlocked(caseId, section))
  }

  /**
   * After a send, the stored patch is what was read before it unless a newer
   * edit was queued (merged in) while the request was out. That newer patch is
   * never cleared or overwritten here: after a successful send it is rebased
   * onto the revision the server just returned (its payload already holds the
   * sent fields plus the newer ones), and after a failure it is left for the
   * next flush exactly as queued.
   */
  async function supersededPatch(caseId: string, section: CaseSection, raw: string): Promise<StoredPatch | null | "unchanged"> {
    const current = await kv.get(outboxPatchKey(caseId, section)).catch(() => raw)
    if (current === raw) return "unchanged"
    if (current == null) return null
    try {
      return JSON.parse(current) as StoredPatch
    } catch {
      return "unchanged"
    }
  }

  async function settleSent(
    caseId: string,
    section: CaseSection,
    raw: string,
    response: CasePatchResponse,
    sent: Record<string, unknown>,
    whenUnchanged: () => Promise<void>,
  ): Promise<void> {
    // Check and act under the patch lock, so a tap queued between the check
    // and the clear is never deleted with the patch that was just sent.
    return withPatchLock(caseId, section, async () => {
      const current = await supersededPatch(caseId, section, raw)
      if (current === "unchanged") return whenUnchanged()
      if (current === null) return
      const revision = responseRevision(section, response)
      await storePatch(caseId, section, {
        ...current,
        // What was sent is now what the server holds: a newer change to the same field is made on that.
        ...(current.base ? { base: { ...current.base, ...sent } } : {}),
        baseUpdatedAt: revision ?? current.baseUpdatedAt,
      })
    })
  }

  async function storeUnlessSuperseded(caseId: string, section: CaseSection, raw: string, patch: StoredPatch): Promise<void> {
    return withPatchLock(caseId, section, async () => {
      if (await supersededPatch(caseId, section, raw) !== "unchanged") return
      await storePatch(caseId, section, patch)
    })
  }

  async function flushOneUnlocked(
    caseId: string,
    section: CaseSection,
  ): Promise<CasePatchOutcome> {
    const raw = await kv.get(outboxPatchKey(caseId, section))
    if (!raw) return { result: "empty" }
    let parsed: StoredPatch
    try {
      parsed = JSON.parse(raw)
    } catch {
      return { result: "empty" }
    }
    const blocked = Array.isArray(parsed.blocked) ? parsed.blocked : []
    let sendable = asRecord(parsed.payload)
    if (!hasKeys(sendable)) {
      return blocked.length > 0
        ? { result: "blocked", blocked: blocked[0].issue }
        : { result: "empty" }
    }

    // Quarantine permanent field failures, then retry only the safe remainder.
    const maxAttempts = Object.keys(sendable).length + 1
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      try {
        // The base is read inside the queued run, after the writes ahead of it have landed.
        const response = await sendInOrder(caseId, section, sendable, () => deps.freshenBase?.(caseId, section, parsed.baseUpdatedAt) ?? parsed.baseUpdatedAt)
        if (blocked.length === 0) {
          await settleSent(caseId, section, raw, response, sendable, () => clearOne(caseId, section))
          return { result: "saved", response }
        }
        await settleSent(caseId, section, raw, response, sendable, () =>
          storeBlockedOnly(caseId, section, blocked, responseRevision(section, response)))
        return {
          result: "blocked",
          response,
          blocked: blocked[0].issue,
          savedPayload: sendable,
        }
      } catch (err) {
        const failure = classifyError(err)
        if (failure.kind === "http" && failure.blocked) {
          const quarantined = quarantine(sendable, failure.blocked)
          blocked.push(quarantined.blocked)
          sendable = quarantined.remaining
          if (!hasKeys(sendable)) {
            await storeUnlessSuperseded(caseId, section, raw, {
              payload: {}, baseUpdatedAt: parsed.baseUpdatedAt, queuedAt: new Date().toISOString(), blocked,
            })
            return { result: "blocked", blocked: blocked[0].issue }
          }
          continue
        }
        if (failure.kind === "http" && (failure.status === 404 || failure.status === 403)) {
          await recordDropped(caseId, section, sendable, failure.status)
          await clearOne(caseId, section)
          return { result: "empty", dropped: true }
        }
        const conflictBase = failure.kind === "http"
          ? (failure.serverRevision ?? failure.serverUpdatedAt)
          : null
        if (failure.kind === "http" && failure.status === 409 && conflictBase != null) {
          // Whether to self-heal (adopt the server's revision and resend this
          // exact payload) or surface a genuine conflict is a per-platform
          // product decision -- see shouldRetryConflict's own doc comment.
          // Undecided callers keep today's behaviour: always retry once.
          const shouldRetry = deps.shouldRetryConflict?.({
            caseId,
            section,
            baseUpdatedAt: parsed.baseUpdatedAt,
            serverRevision: conflictBase,
          }) ?? true
          if (!shouldRetry) {
            // The queued patch is left exactly as stored: not cleared, not
            // resent. A blind retry here would silently overwrite whatever
            // the server now has with this stale offline payload.
            return { result: "conflict", conflict: { localPayload: { ...sendable }, serverRevision: conflictBase, baseRevision: parsed.baseUpdatedAt ?? null, ...(parsed.base ? { base: parsed.base } : {}) } }
          }
          parsed.baseUpdatedAt = conflictBase
          try {
            const response = await sendInOrder(caseId, section, sendable, conflictBase)
            if (blocked.length === 0) {
              await settleSent(caseId, section, raw, response, sendable, () => clearOne(caseId, section))
              return { result: "saved", response }
            }
            await settleSent(caseId, section, raw, response, sendable, () =>
              storeBlockedOnly(caseId, section, blocked, responseRevision(section, response)))
            return {
              result: "blocked",
              response,
              blocked: blocked[0].issue,
              savedPayload: sendable,
            }
          } catch (retryError) {
            const retryFailure = classifyError(retryError)
            if (retryFailure.kind === "http" && retryFailure.blocked) {
              const quarantined = quarantine(sendable, retryFailure.blocked)
              blocked.push(quarantined.blocked)
              sendable = quarantined.remaining
              if (!hasKeys(sendable)) {
                await storeUnlessSuperseded(caseId, section, raw, {
                  payload: {}, baseUpdatedAt: conflictBase, queuedAt: new Date().toISOString(), blocked,
                })
                return { result: "blocked", blocked: blocked[0].issue }
              }
              continue
            }
            await storeUnlessSuperseded(caseId, section, raw, {
              ...parsed,
              payload: sendable,
              baseUpdatedAt: conflictBase,
              blocked,
            })
            return {
              result: "failed",
              ...(retryFailure.kind === "http" && retryFailure.message
                ? { failure: retryFailure }
                : {}),
            }
          }
        }
        await storeUnlessSuperseded(caseId, section, raw, { ...parsed, payload: sendable, blocked })
        return {
          result: "failed",
          ...(failure.kind === "http" && failure.message ? { failure } : {}),
        }
      }
    }
    await storeUnlessSuperseded(caseId, section, raw, { ...parsed, payload: sendable, blocked })
    return { result: blocked.length > 0 ? "blocked" : "failed", blocked: blocked[0]?.issue }
  }

  async function flushAll(): Promise<{ saved: number; failed: number; discarded: number; conflicts: OutboxEntry[] }> {
    const entries = await loadIndex()
    if (entries.length === 0) return { saved: 0, failed: 0, discarded: 0, conflicts: [] }

    const byCaseId = new Map<string, OutboxEntry[]>()
    for (const entry of entries) {
      const arr = byCaseId.get(entry.caseId) ?? []
      arr.push(entry)
      byCaseId.set(entry.caseId, arr)
    }

    let saved = 0
    let failed = 0
    let discarded = 0
    const conflicts: OutboxEntry[] = []
    // Only a patch the server refused for good (404/403) is a discard. An
    // "empty" without `dropped` found nothing left to send -- the inline save
    // got there first -- and is neither a loss nor a failure.
    const tally = ({ result, dropped }: CasePatchOutcome, entry: OutboxEntry) => {
      if (result === "saved") saved += 1
      else if (result === "empty") { if (dropped) discarded += 1 }
      else if (result === "conflict") conflicts.push(entry)
      else failed += 1
    }
    await Promise.all(
      [...byCaseId.values()].map(async (caseEntries) => {
        // Sections of one case flush sequentially to respect ordering; cases
        // flush in parallel.
        for (const entry of caseEntries) {
          const result = await flushOne(entry.caseId, entry.section)
          tally(result, entry)
        }
      }),
    )
    return { saved, failed, discarded, conflicts }
  }

  return {
    summary,
    queuedCaseIds,
    clearAll,
    clearAllForCase,
    clearOne,
    queue,
    load,
    blockedIssue,
    reconcile,
    save,
    flushOne,
    flushAll,
    droppedPatches,
    rebase,
  }
}
