"use client"

import { portalHost } from "@/lib/portal-host"

/**
 * When the web chart may take in a colleague's entries (10.15.0, with editing cues on): only while the person at
 * this screen is not in the middle of something. Replacing the log under a drag, an open dose popup or a menu
 * could close it or point it at another entry, so the pull waits until the screen is quiet.
 */

/** Dispatched on window after the chart took in entries made on another screen. */
export const INTRAOP_REMOTE_LOG_EVENT = "lospor:intraop-remote-log"

/** The cases with another screen's change known of and not yet read, because this screen is busy. */
const pendingPulls = new Set<string>()
export const isPullPending = (caseId: string) => pendingPulls.has(caseId)
export function setPullPending(caseId: string, pending: boolean): void {
  if (pending) pendingPulls.add(caseId)
  else pendingPulls.delete(caseId)
}

/** Edits being compared with what the server holds: the chart takes nothing in until they are on their way. */
let heldEdits = 0
export async function whileEditIsHeld<T>(work: () => Promise<T>): Promise<T> {
  heldEdits += 1
  try { return await work() } finally { heldEdits -= 1 }
}

/** How long after the last tap, click or key the screen still counts as in use. */
export const CHART_QUIET_MS = 3_000

let installed = false
let pressed = false
let dragging = false
let lastActive = 0
/** When the press or drag began: a release outside the window may never be heard, so a hold is believed only so long. */
let heldSince = 0
const MAX_HOLD_MS = 15_000

function install() {
  if (installed || typeof window === "undefined") return
  installed = true
  const touch = () => { lastActive = Date.now() }
  window.addEventListener("pointerdown", () => { pressed = true; heldSince = Date.now(); touch() }, true)
  window.addEventListener("pointerup", () => { pressed = false; touch() }, true)
  window.addEventListener("pointercancel", () => { pressed = false; touch() }, true)
  window.addEventListener("keydown", touch, true)
  window.addEventListener("dragstart", () => { dragging = true; heldSince = Date.now(); touch() }, true)
  window.addEventListener("dragend", () => { dragging = false; touch() }, true)
  window.addEventListener("drop", () => { dragging = false; touch() }, true)
  // The window lost focus mid-press (released elsewhere): nothing is held any more.
  window.addEventListener("blur", () => { pressed = false; dragging = false }, true)
}
install()

const NOT_AN_OVERLAY = new Set(["SCRIPT", "STYLE", "LINK", "TEMPLATE", "NOSCRIPT", "SECTION"])

/**
 * Whether a popup, menu or dialog is open: each of them is drawn straight into the page's body (or the
 * full-screen element) with a fixed position, usually a full-screen layer that closes it. Notices (a section)
 * and the browser's own elements (custom tags) are not popups. Only a layer that covers the window (the dismiss
 * layer every popup and dialog here puts behind itself), or is a dialog or menu by its role, counts: a standing
 * header, footer, banner, toast or corner widget would otherwise hold every colleague's change back for as long as
 * it stayed on screen. A layer that never takes a tap (pointer-events none), or is marked data-not-an-overlay, does not.
 */
const POPUP_ROLES = "[role=dialog], [role=alertdialog], [role=menu], [role=listbox]"

export function chartOverlayOpen(host: HTMLElement = portalHost()): boolean {
  for (const el of Array.from(host.children)) {
    if (NOT_AN_OVERLAY.has(el.tagName) || el.tagName.includes("-") || !(el instanceof HTMLElement)) continue
    if (el.dataset.activitySlot !== undefined || el.dataset.notAnOverlay !== undefined) continue
    const style = getComputedStyle(el)
    if (style.position !== "fixed" || style.pointerEvents === "none") continue
    if (el.matches(POPUP_ROLES) || el.querySelector(POPUP_ROLES)) return true
    const box = el.getBoundingClientRect()
    if (box.width >= window.innerWidth * 0.9 && box.height >= window.innerHeight * 0.9) return true
  }
  return false
}

/**
 * Typing into the chart (an inline dose, a value) or into a popup. A vital-sign cell with nothing typed in it says so
 * (data-idle-cell): the cursor always rests in one after Tab, and used to hold a colleague's entries back for good.
 */
function editingInChart(): boolean {
  const active = document.activeElement
  if (!active || !active.matches("input, textarea, select, [contenteditable=''], [contenteditable='true']")) return false
  if (active.matches("[data-idle-cell]")) return false
  return !!active.closest("[data-intraop-chart-root]") || active.closest("main") === null
}

/** A press or drag counts while it lasts, but not for ever: its release may have happened where we could not hear it. */
function holding(now: number): boolean {
  return (pressed || dragging) && now - heldSince < MAX_HOLD_MS
}

export function chartLooksBusy(now = Date.now()): boolean {
  if (typeof document === "undefined") return true
  return heldEdits > 0 || holding(now) || now - lastActive < CHART_QUIET_MS || editingInChart() || chartOverlayOpen()
}

/** Typing anywhere in the page, or a box left with the cursor in it. */
function editingText(): boolean {
  const active = document.activeElement
  if (!active || !active.matches("textarea, select, [contenteditable=''], [contenteditable='true'], input")) return false
  return !(active instanceof HTMLInputElement) || !["checkbox", "radio", "button", "submit", "range"].includes(active.type)
}

/**
 * When a preop or postop form may take in a colleague's change (10.15.0): as for the chart, and also not while
 * the cursor is in any box -- a value replaced under it would jump the cursor or swallow what is typed next.
 */
export function formLooksBusy(now = Date.now()): boolean {
  if (typeof document === "undefined") return true
  return holding(now) || now - lastActive < CHART_QUIET_MS || editingText() || chartOverlayOpen()
}

/** For tests: forget what was tapped. */
export function resetChartActivityForTests() {
  pressed = false
  dragging = false
  heldSince = 0
  lastActive = 0
}
