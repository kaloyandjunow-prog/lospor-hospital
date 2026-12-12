"use client"

import { useEffect, useState } from "react"
import { createPortal } from "react-dom"
import {
  caseActivityInitials,
  caseActivitySection,
  type CaseActivityPart,
} from "@lospor/core/case-activity"
import { reportCaseSection, useCaseActivityStore } from "@/lib/case-activity-store"
import { useCaseActivityView, type CaseActivityView } from "@/hooks/useCaseActivity"
import { ActivityChip } from "@/components/case-activity/ActivityChip"

/**
 * Editing cues on the web case page (10.15.0), drawn onto what the page already marks rather than threaded
 * through every form: the section anchors (`preop-sec-airway`), the jump links that point at them
 * (`data-activity-anchor`), and the chart's entries and lanes (`data-tt-point`, `data-tt-lane`).
 *
 * It says which section is on screen, puts the people on a section on its
 * link, the people entering into a lane on its name, and glows what another person changed a moment ago.
 * Off (the cloud, or a hospital that has not switched it on), it draws nothing and changes nothing.
 */

/** The web's anchor names, by the section keys the apps share. */
const PREOP_ANCHOR_KEY: Record<string, string> = {
  demographics: "patient", ai: "ai", case: "case", history: "history", medications: "meds", anamnesis: "anamnesis",
  vitals: "exam", airway: "airway", labs: "labs", risk: "risk", planned: "planned", premedication: "premedication",
  fasting: "fasting", "ward-orders": "wardOrders", "medication-instructions": "medInstructions", notes: "case",
}

/** The chart's lanes, by the lanes the apps share. The infusion, fluid and agent lanes are named after what they hold. */
const LANE_KEY: Record<string, string> = { drugs: "drugs", events: "events", gas: "agents" }
const LANE_PREFIX: Record<string, string> = { "infusion:": "infusions", "fluid:": "fluids", "agent:": "agents" }
export function activityLaneOf(name: string): string | undefined {
  if (LANE_KEY[name]) return LANE_KEY[name]
  for (const [prefix, lane] of Object.entries(LANE_PREFIX)) if (name.startsWith(prefix)) return lane
  return undefined
}

export function activitySectionOfAnchor(part: CaseActivityPart, anchorId: string): string | null {
  const prefix = `${part}-sec-`
  if (!anchorId.startsWith(prefix)) return null
  const id = anchorId.slice(prefix.length)
  if (part === "preop") return PREOP_ANCHOR_KEY[id] ? caseActivitySection("preop", PREOP_ANCHOR_KEY[id]) : null
  if (part === "postop") return caseActivitySection("postop", id)
  // Intraop is one place for the cues: the chart. Its other tabs carry no one.
  return id === "chart" ? caseActivitySection("intraop") : null
}

const NOTHING_FOUND: Found = { anchors: [], links: [], lanes: [], points: [] }

type Spot = { el: HTMLElement; key: string }
type Found = { anchors: Spot[]; links: Spot[]; lanes: Spot[]; /** The chart entries that glow now, by event id. */ points: Spot[] }

function scan(part: CaseActivityPart, glowingEntries: string[]): Found {
  const anchors: Found["anchors"] = []
  for (const el of document.querySelectorAll<HTMLElement>(`[id^="${part}-sec-"]`)) {
    const key = activitySectionOfAnchor(part, el.id)
    if (key && part !== "intraop") anchors.push({ el, key })
  }
  const links: Found["links"] = []
  for (const el of document.querySelectorAll<HTMLElement>(`[data-activity-anchor^="${part}-sec-"]`)) {
    const key = activitySectionOfAnchor(part, el.dataset.activityAnchor ?? "")
    if (key) links.push({ el, key })
  }
  const lanes: Found["lanes"] = []
  if (part === "intraop") {
    for (const el of document.querySelectorAll<HTMLElement>("[data-tt-lane] [data-tt-label]")) {
      const lane = activityLaneOf(el.closest<HTMLElement>("[data-tt-lane]")?.dataset.ttLane ?? "")
      if (lane) lanes.push({ el, key: caseActivitySection("intraop", lane) })
    }
  }
  const points: Found["points"] = []
  for (const eventId of glowingEntries) {
    for (const el of document.querySelectorAll<HTMLElement>(`[data-tt-point="${CSS.escape(eventId)}"]`)) points.push({ el, key: eventId })
  }
  return { anchors, links, lanes, points }
}

const sameElements = (a: { el: HTMLElement; key: string }[], b: { el: HTMLElement; key: string }[]) =>
  a.length === b.length && a.every((item, index) => item.el === b[index].el && item.key === b[index].key)

/** The same page elements as before: a look that finds nothing new changes nothing, so nothing is redrawn. */
const sameFound = (a: Found, b: Found) =>
  sameElements(a.anchors, b.anchors) && sameElements(a.links, b.links) && sameElements(a.lanes, b.lanes) && sameElements(a.points, b.points)

/** Take one of our containers out of the page again, and the positioning it needed. */
function removeSlot(slot: HTMLElement) {
  const host = slot.parentElement
  slot.remove()
  if (host && host.dataset.activityPositioned !== undefined && !host.querySelector(":scope > [data-activity-slot]")) {
    delete host.dataset.activityPositioned
    host.style.removeProperty("position")
  }
}

/** The section's card: the anchor itself, or the card it wraps. */
function cardOf(el: HTMLElement): HTMLElement {
  if (el.dataset.slot === "card") return el
  return el.querySelector<HTMLElement>("[data-slot=card]") ?? (el.firstElementChild as HTMLElement | null) ?? el
}

/**
 * A container of our own inside a page element, so React never has to reconcile a node it did not make. Called
 * while drawing, but it only ever finds the container it made before or makes it once, so drawing twice is the same
 * as drawing once (state cannot be set from an effect here: the lint rule forbids it, and the portal needs it now).
 */
function slotIn(host: HTMLElement, name: string, style: Partial<CSSStyleDeclaration>): HTMLElement {
  let slot = host.querySelector<HTMLElement>(`:scope > [data-activity-slot="${name}"]`)
  if (!slot) {
    slot = document.createElement("span")
    slot.dataset.activitySlot = name
    Object.assign(slot.style, style)
    if (getComputedStyle(host).position === "static") { host.style.position = "relative"; host.dataset.activityPositioned = "" }
    host.appendChild(slot)
  }
  return slot
}

function setGlow(el: HTMLElement, colour: string | null) {
  if (colour) {
    el.dataset.activityGlow = ""
    el.style.setProperty("outline", `2px solid ${colour}`)
    el.style.setProperty("outline-offset", "2px")
    el.style.setProperty("box-shadow", `0 0 16px ${colour}88`)
  } else if (el.dataset.activityGlow !== undefined) {
    delete el.dataset.activityGlow
    el.style.removeProperty("outline")
    el.style.removeProperty("outline-offset")
    el.style.removeProperty("box-shadow")
  }
}

export function CaseActivityLayer({ caseId, part, enabled = true }: { caseId: string | null; part: CaseActivityPart | null; enabled?: boolean }) {
  const snapshot = useCaseActivityStore(caseId, enabled && !!part)
  const view = useCaseActivityView(snapshot)
  const [scanned, setFound] = useState<Found>(NOTHING_FOUND)
  // The entries glowing now, as one stable text: the look below starts again when they change, and finds their elements.
  const glowKey = Object.keys(view.glow.entries).sort().join("\u0001")
  const on = view.enabled && !!part && !!caseId
  const found = on ? scanned : NOTHING_FOUND

  // What the page shows changes as it loads and as tabs switch: look again now and then (cheap selectors).
  useEffect(() => {
    if (!on || !part) return
    const ids = glowKey ? glowKey.split("\u0001") : []
    const look = () => setFound(previous => { const next = scan(part, ids); return sameFound(previous, next) ? previous : next })
    const first = setTimeout(look, 0)
    const timer = setInterval(look, 2_000)
    return () => { clearTimeout(first); clearInterval(timer) }
  }, [on, part, glowKey])

  // Our containers are taken out again when nobody is in them (a person left a section), and when the layer closes.
  useEffect(() => {
    if (!on) return
    for (const slot of document.querySelectorAll<HTMLElement>("[data-activity-slot]")) if (!slot.firstChild) removeSlot(slot)
  })
  useEffect(() => () => {
    for (const slot of document.querySelectorAll<HTMLElement>("[data-activity-slot]")) removeSlot(slot)
  }, [])

  // Which section is on screen: the first anchor in the upper part of the window.
  useEffect(() => {
    if (!on || !part || !caseId) return
    if (part === "intraop") { reportCaseSection(caseId, caseActivitySection("intraop")); return }
    if (typeof IntersectionObserver === "undefined" || found.anchors.length === 0) return
    const visible = new Set<HTMLElement>()
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) visible.add(entry.target as HTMLElement)
        else visible.delete(entry.target as HTMLElement)
      }
      const first = found.anchors.find(anchor => visible.has(anchor.el))
      if (first) reportCaseSection(caseId, first.key as never)
    }, { rootMargin: "-10% 0px -60% 0px" })
    found.anchors.forEach(anchor => observer.observe(anchor.el))
    return () => observer.disconnect()
  }, [caseId, found.anchors, on, part])

  // The glow on sections and chart entries, set on the page's own elements and taken off again.
  useEffect(() => {
    if (!on) return
    const lit: HTMLElement[] = []
    for (const anchor of found.anchors) {
      const by = view.glow.sections[anchor.key]
      const target = cardOf(anchor.el)
      if (by) { setGlow(target, view.colourOf(by)); lit.push(target) }
    }
    for (const point of found.points) {
      const by = view.glow.entries[point.key]
      if (!by) continue
      setGlow(point.el, view.colourOf(by))
      lit.push(point.el)
    }
    return () => { for (const el of lit) setGlow(el, null) }
  }, [found.anchors, found.points, on, view])

  if (!on) return null
  // The entries glowing now, each with its tag of initials.
  const glowing = found.points.flatMap(point => (view.glow.entries[point.key] ? [{ el: point.el, by: view.glow.entries[point.key], eventId: point.key }] : []))
  return (
    <>
      {glowing.map(item => <GlowTagSlot key={`g-${item.eventId}`} host={item.el} name={view.nameOf(item.by)} colour={view.colourOf(item.by)} />)}
      {found.links.map((link, index) => <PeopleSlot key={`l-${index}-${link.key}`} host={link.el} people={view.peopleAt(link.key)} view={view} inline={link.el.dataset.activityInline !== undefined} />)}
      {found.lanes.map((lane, index) => <PeopleSlot key={`n-${index}-${lane.key}`} host={lane.el} people={view.peopleAt(lane.key)} view={view} inline initialsOnly />)}
    </>
  )
}

function PeopleSlot({ host, people, view, inline = false, initialsOnly = false }: { host: HTMLElement; people: ReturnType<CaseActivityView["peopleAt"]>; view: CaseActivityView; inline?: boolean; initialsOnly?: boolean }) {
  if (people.length === 0) return null
  const slot = slotIn(host, "people", initialsOnly
    ? { position: "absolute", bottom: "4px", left: "6px", display: "flex", gap: "2px", pointerEvents: "none", zIndex: "5" }
    : inline
    ? { display: "inline-flex", gap: "2px", marginLeft: "4px", verticalAlign: "middle" }
    : { position: "absolute", top: "-9px", right: "-6px", display: "flex", gap: "2px", pointerEvents: "none", zIndex: "5" })
  return createPortal(
    <>{people.slice(0, 2).map(person => <ActivityChip key={person.userId} name={person.name} colour={view.colourOf(person.userId)} small short initialsOnly={initialsOnly} />)}</>,
    slot,
  )
}

function GlowTagSlot({ host, name, colour }: { host: HTMLElement; name: string; colour: string }) {
  const slot = slotIn(host, "glow-tag", { position: "absolute", top: "-8px", right: "-4px", zIndex: "6", pointerEvents: "none" })
  return createPortal(<ActivityChip name={name} colour={colour} initialsOnly testId={`entry-glow-${caseActivityInitials(name)}`} />, slot)
}
