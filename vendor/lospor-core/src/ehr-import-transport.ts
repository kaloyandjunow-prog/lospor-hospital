import type { EhrReviewPlan } from "./ehr-import-review"

/**
 * Talking to the import route, for whichever front end is asking.
 *
 * Named transport rather than client because "client" already means the web,
 * mobile and PWA apps in this codebase, and this is the HTTP layer beneath all
 * three of them.
 *
 * Every other decision in this feature is already made once and shared — what
 * a hospital may propose, which items are pre-selected, how an accepted value
 * is applied. The two clients were the exception: each had its own copy of the
 * request, the response reading and the ordering, differing only in which
 * fetch function it passed. That is how the two ends of a clinical feature
 * drift, and the drift is invisible until one client reads a refusal the other
 * treats as an empty answer.
 *
 * So the fetcher is a parameter and everything above it lives here. The web app
 * passes `fetch`; the mobile and PWA build passes their authenticated wrapper.
 * Neither decides what a 409 means.
 */

/**
 * A group of clinical information the hospital system holds.
 *
 * Named as a clinician names it, not as a transport does: FHIR calls one of
 * these AllergyIntolerance, a folder drop calls it something else, and
 * neither belongs on a review screen.
 */
export type EhrSourceGroup = "labs" | "diagnoses" | "allergies" | "medications" | "procedures"

const SOURCE_GROUPS: readonly EhrSourceGroup[] =
  ["labs", "diagnoses", "allergies", "medications", "procedures"]

/** A group that could not be read, and the transport's own reason. */
export type EhrUnreadSource = { group: EhrSourceGroup; errorCode: string }

export type EhrImportOffer = {
  importId: string
  maskedIdentifier: string
  receivedAt: string
  /**
   * The patient behind this import was matched on the record number alone.
   *
   * The appliance searches for whoever holds that value, without being able
   * to say which of the hospital's numberings it belongs to until the site
   * has configured one. A single clean match can therefore be somebody else
   * entirely -- which is why it is carried to the review screen rather than
   * left in the server's own reasoning.
   */
  identityUnverified?: boolean
  /**
   * Groups the hospital system could not be read for.
   *
   * The import is offered anyway, because the half that arrived is worth
   * having. This is what stops the other half from reading as an absence: a
   * failed allergy fetch and a patient with no known allergies produce the
   * same empty list, and only one of them is reassuring.
   */
  unreadSources: EhrUnreadSource[]
  plan: EhrReviewPlan
  /**
   * The national number the hospital system holds for this patient, offered to link to the admission (Hospital 1.15): its
   * review key and the number masked. Only the masked form ever reaches a client. Absent when none is offered.
   */
  nationalId?: { itemKey: string; masked: string } | null
}

export type EhrImportLookup =
  /** The hospital holds something, and none of it is in the record yet. */
  | { status: "offer"; offer: EhrImportOffer }
  /** The server answered, and there is nothing for this patient. */
  | { status: "none" }
  /**
   * Nothing has arrived yet, and the appliance has asked the hospital system
   * for it (a watched-folder site with requests switched on). The answer comes
   * later, as an ordinary import; until then the clinician is told it was asked
   * for, not that the hospital holds nothing.
   */
  | { status: "requested"; requestId: string }
  /**
   * The record number matched more than one patient.
   *
   * Its own state rather than a flavour of "unavailable", because it is the one
   * outcome the clinician can act on: the number is wrong, or it needs the
   * other identifier. Collapsing it into a generic failure would send somebody
   * to check the network when they should be checking the number.
   */
  | { status: "ambiguous" }
  /** Offline, unreachable, or refused. Manual entry is unaffected. */
  | { status: "unavailable"; code?: string }

/**
 * Whatever each client uses to reach its own API.
 *
 * Typed structurally rather than as the DOM `fetch`: Core carries no DOM
 * assumptions, and the two shapes below are all this module actually touches.
 * A real `fetch`, and each client wrapper around one, satisfies them.
 */
export type EhrResponse = { status: number; json: () => Promise<unknown> }
export type EhrRequestInit = { method?: string; headers?: Record<string, string>; body?: string }
export type EhrFetcher = (path: string, init?: EhrRequestInit) => Promise<EhrResponse>

export function ehrImportPath(caseId: string, query?: Record<string, string>): string {
  const base = `/api/cases/${encodeURIComponent(caseId)}/ehr-import`
  if (!query) return base
  // Built by hand rather than with URLSearchParams, which Core cannot assume
  // exists any more than it can assume `fetch`.
  const search = Object.entries(query)
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
    .join("&")
  return `${base}?${search}`
}

/**
 * Turn a response into the one shape both clients render from.
 *
 * Separated from the request so it can be tested without a network, and so the
 * status classification is stated once: 409 with PATIENT_AMBIGUOUS is a
 * clinical answer, every other non-2xx is a failure, and a 200 carrying
 * `pending: false` is the hospital saying it has nothing.
 */
/**
 * What the server said could not be read, if it said anything this build
 * understands.
 *
 * An appliance older than this field sends nothing, which reads as "no
 * warning" -- the same thing it meant before the field existed. A group name
 * this build does not recognise is dropped rather than shown: a warning a
 * clinician cannot act on is worse than none.
 */
function readUnreadSources(value: unknown): EhrUnreadSource[] {
  if (!Array.isArray(value)) return []
  const seen = new Set<string>()
  const out: EhrUnreadSource[] = []
  for (const entry of value) {
    if (!entry || typeof entry !== "object") continue
    const candidate = entry as { group?: unknown; errorCode?: unknown }
    const group = String(candidate.group ?? "")
    if (!SOURCE_GROUPS.includes(group as EhrSourceGroup)) continue
    if (seen.has(group)) continue
    seen.add(group)
    out.push({
      group: group as EhrSourceGroup,
      errorCode: String(candidate.errorCode ?? "UNKNOWN"),
    })
  }
  return out
}

/** The offered national number, only in its exact shape: a review key and a masked number (never more than its last digits). */
function readNationalIdOffer(value: unknown): { itemKey: string; masked: string } | null {
  if (!value || typeof value !== "object") return null
  const { itemKey, masked } = value as { itemKey?: unknown; masked?: unknown }
  if (typeof itemKey !== "string" || !itemKey || itemKey.length > 100) return null
  if (typeof masked !== "string" || !masked || masked.length > 20 || /\d{5,}/.test(masked)) return null
  return { itemKey, masked }
}

export function readEhrImportResponse(
  status: number,
  body: Record<string, unknown> | null,
): EhrImportLookup {
  const code = typeof body?.code === "string" ? body.code : undefined

  if (status === 409) {
    return code === "PATIENT_AMBIGUOUS" ? { status: "ambiguous" } : { status: "unavailable", code }
  }
  if (status < 200 || status >= 300) return { status: "unavailable", code }
  if (!body?.pending) {
    return body?.requested === true && typeof body.requestId === "string" && body.requestId
      ? { status: "requested", requestId: body.requestId }
      : { status: "none" }
  }

  return {
    status: "offer",
    offer: {
      importId: String(body.importId ?? ""),
      maskedIdentifier: String(body.maskedIdentifier ?? ""),
      receivedAt: String(body.receivedAt ?? ""),
      identityUnverified: body.identityUnverified === true,
      unreadSources: readUnreadSources(body.unreadSources),
      plan: body.plan as EhrReviewPlan,
      nationalId: readNationalIdOffer(body.nationalId),
    },
  }
}

/**
 * Ask the hospital system what it holds for this patient.
 *
 * The record number goes into the query of one request and is gone. It never
 * reaches local storage, a draft, an error message or a log — which is why it
 * is a parameter here rather than something this module reads from a form.
 */
export async function lookupEhrImport(
  fetcher: EhrFetcher,
  input: {
    caseId: string
    identifier: string
    identifierType?: "IZ" | "EGN"
    /**
     * Ask the hospital system when nothing has arrived, where the site does
     * that over its watched folder. Off for a repeat check while waiting, so
     * checking never sends a second request.
     */
    request?: boolean
    /** The request a repeat check is waiting on, so a check across midnight still finds it. */
    requestId?: string
  },
): Promise<EhrImportLookup> {
  const identifier = input.identifier.trim()
  if (!input.caseId || !identifier) return { status: "none" }

  let response: EhrResponse
  try {
    response = await fetcher(ehrImportPath(input.caseId, {
      identifier,
      identifierType: input.identifierType ?? "IZ",
      ...(input.request ? { request: "1" } : {}),
      ...(input.requestId ? { requestId: input.requestId } : {}),
    }))
  } catch {
    // Offline, or the appliance is unreachable. Not an error worth a dialog:
    // manual entry is the path that always works and is already on screen.
    return { status: "unavailable" }
  }

  const body = await response.json().catch(() => null) as Record<string, unknown> | null
  return readEhrImportResponse(response.status, body)
}

/**
 * Record what the clinician decided.
 *
 * Called **after** the accepted values have been written through the ordinary
 * case save, never before. A failure between the two leaves the import pending
 * and self-corrects, because a value already in the case comes back
 * `unchanged`; recording first would mark an item decided that never reached
 * the record.
 *
 * That ordering is the reason this function lives here rather than in each
 * client: it is a rule about clinical safety, not about rendering, and a client
 * that got it backwards would silently lose a proposal.
 */
export async function recordEhrDecisions(
  fetcher: EhrFetcher,
  input: {
    caseId: string
    importId: string
    acceptedKeys?: string[]
    declinedKeys?: string[]
  },
): Promise<EhrDecisionOutcome> {
  const response = await fetcher(ehrImportPath(input.caseId), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      importId: input.importId,
      acceptedKeys: input.acceptedKeys ?? [],
      declinedKeys: input.declinedKeys ?? [],
    }),
  }).catch(() => undefined)
  if (!response || response.status < 200 || response.status >= 300) return { saved: false, personLink: null }
  const body = await response.json().catch(() => null) as { personLink?: unknown } | null
  return { saved: true, personLink: readPersonLink(body?.personLink) }
}

/**
 * What a decision answered (Hospital 1.15): whether it was saved, and, when the national number was accepted, whether it was
 * linked to the admission -- its masked form -- or why not. A client says so instead of letting the offer vanish either way.
 */
export type EhrDecisionOutcome = {
  saved: boolean
  personLink: { linked: true; masked: string } | { linked: false; reason: string } | null
}

function readPersonLink(value: unknown): EhrDecisionOutcome["personLink"] {
  if (!value || typeof value !== "object") return null
  const link = value as { linked?: unknown; masked?: unknown; reason?: unknown }
  if (link.linked === true && typeof link.masked === "string" && link.masked.length <= 20 && !/\d{5,}/.test(link.masked)) return { linked: true, masked: link.masked }
  if (link.linked === false && typeof link.reason === "string" && link.reason.length <= 40) return { linked: false, reason: link.reason }
  return null
}
