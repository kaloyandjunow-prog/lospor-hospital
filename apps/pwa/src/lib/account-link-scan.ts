/**
 * The one-time account link an administrator issues in Status (1.24.1), read from its QR code on the sign-in screen.
 *
 * A tablet in kiosk mode runs the app alone: there is no camera app or browser to open the link with, so the person
 * the account is for could not set their password on it. The app reads the code itself and opens the page that sets
 * the password, on this same appliance.
 *
 * Only that exact page on this exact address is accepted. A QR code is something anyone can print, and the app must
 * not be sent from its own sign-in screen to a page somewhere else that looks like it. The token stays in the fragment,
 * which no server and no log receives.
 */

export type AccountLinkScan =
  | { ok: true; url: string }
  | { ok: false; reason: "not-a-link" | "other-address" | "not-an-account-link" }

/** base64url of 32 random bytes is 43 characters; a little room either way, nothing else. */
const TOKEN = /^[A-Za-z0-9_-]{32,128}$/

export function readAccountLinkQr(text: string, origin: string): AccountLinkScan {
  let url: URL
  try {
    url = new URL(text.trim())
  } catch {
    return { ok: false, reason: "not-a-link" }
  }
  // "LOSPORQ1D:..." (a patient's answers) parses as a URL too, with its own scheme.
  if (url.protocol !== "https:" && url.protocol !== "http:") return { ok: false, reason: "not-a-link" }
  if (url.origin !== origin || url.username || url.password) return { ok: false, reason: "other-address" }
  const fragment = new URLSearchParams(url.hash.replace(/^#/, ""))
  const token = fragment.get("hospitalToken")
  if (url.pathname !== "/reset-password" || url.search !== "" || !token || !TOKEN.test(token)
    || [...fragment.keys()].length !== 1) {
    return { ok: false, reason: "not-an-account-link" }
  }
  // from=app: the page sends the person back to this app's sign-in when the password is set.
  const next = new URLSearchParams({ hospitalToken: token, from: "app" })
  return { ok: true, url: `${origin}/reset-password#${next.toString()}` }
}
