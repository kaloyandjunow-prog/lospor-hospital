"use client"

import { useEffect } from "react"
import { usePathname } from "next/navigation"
import { installFieldCentring } from "@/lib/centre-field"
import { allowsContextMenu } from "@/lib/context-menu"
import { installDecimalComma } from "@/lib/decimal-comma"
import { initClockZone } from "@/lib/clock-zone"

/**
 * Three rules for the whole web app (10.8.0).
 *
 * - No browser context menu (right click, or a long press on a tablet), except inside a field that takes text,
 *   on the sign-in screen (a password manager or paste may be needed there),
 *   and inside anything marked `data-allow-context-menu`. The two-factor code
 *   field is marked `data-no-context-menu` and never has one, sign-in or not.
 * - The field being typed in goes to the middle of what is visible above the
 *   on-screen keyboard as soon as it is touched, not once typing starts.
 * - A decimal comma counts in every number box (10.19.2).
 */
const CONTEXT_MENU_PATHS = ["/login"]

export function GlobalInteractionGuards() {
  const pathname = usePathname()

  useEffect(() => {
    const onContextMenu = (event: MouseEvent) => {
      if ((event.target as Element | null)?.closest?.("[data-no-context-menu]")) { event.preventDefault(); return }
      if (CONTEXT_MENU_PATHS.some(path => pathname?.startsWith(path))) return
      if ((event.target as Element | null)?.closest?.("[data-allow-context-menu]")) return
      // Inside a field that takes text the menu is how a number is pasted (an ИЗ № or ЕГН from the hospital system).
      if (allowsContextMenu(event.target)) return
      event.preventDefault()
    }
    document.addEventListener("contextmenu", onContextMenu)
    return () => document.removeEventListener("contextmenu", onContextMenu)
  }, [pathname])

  useEffect(() => installFieldCentring(), [])
  useEffect(() => installDecimalComma(), [])
  // The deployment's clinical time zone, read once at start (10.9.0): a new case is started in the hospital's zone.
  useEffect(() => { void initClockZone() }, [])

  return null
}
