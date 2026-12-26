import { type Browser, type BrowserContext, type Page } from "@playwright/test"
import { E2E_PASSWORD } from "./credentials"
import { EMAIL_FOR, USERNAME_FOR, type Role } from "./roles"

/** The hospital signs in by username; the shared specs name the account by its address. */
export const usernameOf = (account: string) => {
  const role = (Object.keys(EMAIL_FOR) as Role[]).find(key => EMAIL_FOR[key] === account)
  return role ? USERNAME_FOR[role] : account
}

// Opening the phone app from the web app's suite.
//
// The two apps do not share a cookie because the development harness serves
// them on different ports. Both now use HttpOnly sessions, so the phone-sized
// context signs in through the PWA's own same-origin /v1 proxy. No bearer
// credential is ever written into browser storage.

export const PWA_BASE = process.env.PWA_E2E_BASE_URL ?? "http://localhost:3001"

/** Navigates the exported PWA home screen after its client has hydrated. */
export async function gotoPhoneHome(page: Page): Promise<void> {
  await page.goto("/", { waitUntil: "domcontentloaded" })
  await page.waitForLoadState("networkidle")
}
/**
 * A phone-sized context with the hospital `username` already signed in.
 *
 * The request context and page share one cookie jar. Signing in before the page
 * opens therefore exercises the real browser session while avoiding a login
 * flash that looks like a broken clinical route.
 */
export async function openPhone(
  browser: Browser,
  username: string,
): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext({
    baseURL: PWA_BASE,
    viewport: { width: 412, height: 915 },
    // The PWA is served from a generated static export. A registered service
    // worker can retain an older export across a rerun and intercept both the
    // case load and the offline replay, so cross-app tests must exercise the
    // bundle currently served by the test server.
    serviceWorkers: "block",
  })
  const session = await context.request.post("/v1/auth/session", {
    headers: {
      "Content-Type": "application/json",
      Origin: PWA_BASE,
      "X-LOSPOR-Client": "pwa",
      "X-LOSPOR-Client-Version": "9.3.0-e2e",
    },
    data: {
      username: usernameOf(username),
      password: E2E_PASSWORD,
    },
  })
  if (session.status() !== 200) {
    const detail = await session.text()
    await context.close()
    throw new Error(`could not create a PWA browser session for ${username}: ${session.status()} ${detail}`)
  }
  const page = await context.newPage()
  return { context, page }
}

/**
 * The phone app's own route into a case's preoperative form.
 *
 * Taken from what the app navigates to itself rather than assembled here: the
 * Expo router drops the `(app)` group from the URL, so a hand-built path that
 * includes it silently renders nothing.
 */
export const phonePreopPath = (caseId: string) => `/cases/new?continue=${caseId}`
export const phoneIntraopPath = (caseId: string) => `/cases/intraop/${caseId}`

/**
 * Opens a case's preoperative form on the phone, with the fields actually
 * mounted.
 *
 * The phone app opens on a section index — "Tap a section to fill or review
 * it" — and none of the fields exist in the page until a section is chosen.
 * Waiting only for the heading gives a screen that looks loaded and contains no
 * inputs at all, which reads as a sync failure rather than a form that has not
 * been opened yet.
 *
 * `section` decides which one is tapped; the whole form mounts either way, so
 * it only sets where the view starts.
 */
export async function openPhonePreop(
  page: Page,
  caseId: string,
  section = "Demographics",
): Promise<void> {
  await page.goto(phonePreopPath(caseId))
  await page.getByText("Preoperative assessment").first().waitFor({ state: "visible" })
  await page.getByText(section, { exact: true }).first().waitFor({ state: "visible" })
  await page.getByText(section, { exact: true }).first().click()
  // The fields, rather than the heading above them.
  await page.locator("input, textarea").first().waitFor({ state: "attached" })
  await settle(page)
}

const INTRAOP_LABELS = {
  en: { title: "Intraoperative", timetable: "Timetable" },
  bg: { title: "Интраоперативно", timetable: "Времева линия" },
}

/**
 * Opens the real PWA intraoperative surface and waits for case hydration.
 *
 * `layout` is the chart drawn. The newer layout is the default from 10.16.0; these specs tap the classic chart's rows
 * (an empty past row such as 09:00 folds away in the newer one), so they ask for it as Settings would. The choice
 * follows the account, and the phone puts the account's choice on the device when it starts, so it is saved there.
 */
export async function openPhoneIntraop(page: Page, caseId: string, locale: "en" | "bg" = "en", layout: "classic" | "calm" = "classic"): Promise<void> {
  const saved = await page.context().request.patch("/v1/user", {
    headers: { "Content-Type": "application/json", Origin: PWA_BASE, "X-LOSPOR-Client": "pwa", "X-LOSPOR-Client-Version": "9.3.0-e2e" },
    data: { preferences: { intraopLayout: layout } },
  })
  if (!saved.ok()) throw new Error(`could not set the intraop layout: ${saved.status()} ${await saved.text()}`)
  await page.goto(phoneIntraopPath(caseId))
  await page.locator('[data-testid="intraop-case-ready"]').waitFor({ state: "visible" })
  await page.getByText(INTRAOP_LABELS[locale].title, { exact: true }).first().waitFor({ state: "visible" })
  await page.getByText(INTRAOP_LABELS[locale].timetable, { exact: true }).first().waitFor({ state: "visible" })
  await page.waitForTimeout(1_200)
}

/**
 * Waits until the form stops rewriting itself.
 *
 * The case is fetched after the form mounts and then hydrated into it, so for a
 * short window the fields are still being assigned. Typing into that window
 * loses whatever was typed before the hydration landed — measurably: at a 300ms
 * keystroke delay, "Consented on the ward" arrived as "sented on the ward".
 *
 * A test that typed immediately would be measuring that race rather than
 * whatever it meant to assert, and would fail differently on a faster or slower
 * machine. Specs that are *about* the race should drive it deliberately instead.
 */
export async function settle(page: Page, quietMs = 1_200): Promise<void> {
  const field = page.locator("input, textarea").first()
  let previous = await field.inputValue().catch(() => "")
  const deadline = Date.now() + 15_000
  for (;;) {
    await page.waitForTimeout(quietMs)
    const current = await field.inputValue().catch(() => "")
    if (current === previous || Date.now() > deadline) return
    previous = current
  }
}
