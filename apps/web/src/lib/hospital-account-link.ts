/**
 * Hospital operator-issued secrets live in the fragment so HTTP servers and
 * access logs never receive them. Query-token support remains for existing
 * email password-reset links.
 */
export function passwordLinkToken(search: string, hash: string): string {
  const fragment = new URLSearchParams(hash.replace(/^#/, ""))
  return fragment.get("hospitalToken")
    ?? new URLSearchParams(search).get("token")
    ?? ""
}

/**
 * Where "Sign in" leads after the password is set (1.24.1). A link scanned on the sign-in screen of the phone app
 * (PWA) carries `from=app` beside the token: a tablet in kiosk mode has no browser to go back to the app with, so the
 * page sends it to the app's own sign-in instead of the web one. Anything else keeps the web sign-in.
 */
export function signInAfterPasswordLink(hash: string): "/login" | "/app/" {
  return new URLSearchParams(hash.replace(/^#/, "")).get("from") === "app" ? "/app/" : "/login"
}
