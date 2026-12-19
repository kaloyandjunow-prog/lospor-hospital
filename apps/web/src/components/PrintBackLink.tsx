"use client"

import Link from "next/link"
import type { ReactNode } from "react"

/**
 * The print page's way back. A page the phone app opened (it carries a one-time print token) is a browser tab of its
 * own over the phone app: back closes that tab, so the clinician is in the phone app again rather than in the web
 * app's copy of the case (10.12.4). If the browser will not close the tab, it goes to `href` as before; a page opened
 * from the web goes there directly.
 *
 * Hospital: the appliance's phone app (PWA) opens the print page in its own window, not a new tab, and a kiosk
 * tablet has no address bar or browser back. Closing fails there, so back goes back in the window's history, to
 * the phone app's screen it came from. Only a page with nothing before it falls back to `href`.
 */
export function PrintBackLink({ href, fromPhone, className, children }: { href: string; fromPhone: boolean; className?: string; children: ReactNode }) {
  if (!fromPhone) return <Link href={href} className={className}>{children}</Link>
  return (
    <a
      href={href}
      data-testid="print-back-to-phone"
      className={className}
      onClick={event => {
        // A click asking for a new tab or window opens the case there, as any link does.
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return
        event.preventDefault()
        window.close()
        // Still here: the browser keeps tabs it did not open by script. Go back to where the page was opened from.
        window.setTimeout(() => {
          if (window.closed) return
          if (window.history.length > 1) window.history.back()
          else window.location.assign(href)
        }, 300)
      }}
    >
      {children}
    </a>
  )
}
