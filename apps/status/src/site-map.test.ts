import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { AuthService } from "./auth.js"
import { createStatusApp } from "./app.js"
import type { StatusConfig } from "./config.js"
import type { ControlPlanePort, ControlPlaneView } from "./control-plane.js"
import { VIEW } from "./control-plane-view.fixture.js"
import { StatusDatabase } from "./db.js"
import { drugColorsFixture } from "./drug-colors.fixture.js"
import { indicatorsFixture } from "./indicators.fixture.js"
import { intraopFixture } from "./intraop.fixture.js"
import { readingsFixture } from "./readings.fixture.js"
import { acceptanceFixture } from "./acceptance.fixture.js"
import { historyFixture } from "./history.fixture.js"
import { cardPreviewFixture } from "./card-preview.fixture.js"
import { preopSectionsFixture } from "./preop-sections.fixture.js"
import { totpCode } from "./mfa.js"
import { labelTarget, searchPages, visibleText } from "./site-search.js"
import { EXTRA_PAGES, NAV_GROUPS, registeredTarget } from "./ui-shell.js"

/**
 * The release check for Status's site map (Hospital 1.23.0).
 *
 * The list of pages, tabs and sections in ui-shell.ts is the one place the
 * site is described. These tests open every page of an appliance with every
 * part reporting, follow every link and send every form, and fail when the
 * pages and the list disagree: a page the list does not know, a section
 * missing from it, a button that opens another page than the one it names, or
 * a form that answers on a page other than its own.
 */

const NOW = Date.parse("2026-09-13T09:00:00Z")
const PASSWORD = "Initial password phrase1!"
const sha = (character: string) => character.repeat(64)

const RICH_VIEW = {
  ...VIEW,
  drugColors: drugColorsFixture(),
  intraopAutomation: intraopFixture(),
  indicators: indicatorsFixture(),
  operatingTheatres: { enabled: true, theatres: [{ id: "t1", name: "Theatre 1", active: true, sortOrder: 0, caseCount: 3 }] },
  preoperative: {
    ...VIEW.preoperative,
    administration: { ...VIEW.preoperative.administration!, sections: preopSectionsFixture() },
    documents: {
      summaryEnabled: true, consentEnabled: true, layout: "B", updatedAt: "2026-09-01T08:00:00.000Z",
      templates: {
        ADULT: { version: 1, title: "Consent for adults", body: "Text.", sha256: sha("a") },
        PEDIATRIC: { version: 0, title: "Consent for children", body: "Text.", sha256: sha("b") },
      },
      bundled: { ADULT: { title: "Bundled", body: "Text." }, PEDIATRIC: { title: "Bundled", body: "Text." } },
      history: { ADULT: [{ version: 1, title: "Consent for adults", sha256: sha("a"), createdAt: "2026-09-01T08:00:00.000Z", changeReason: null }], PEDIATRIC: [] },
    },
  },
} as unknown as ControlPlaneView

function controlPlane(): ControlPlanePort {
  const answers: Record<string, () => Promise<unknown>> = {
    get: async () => RICH_VIEW,
    intraopReadings: async () => readingsFixture(),
    intraopAcceptance: async () => acceptanceFixture(),
    auditHistory: async () => historyFixture(),
    cardPreview: async () => cardPreviewFixture(),
    searchMedications: async () => [],
  }
  return new Proxy({}, { get: (_target, name) => answers[String(name)] ?? (async () => undefined) }) as ControlPlanePort
}

/** Every part of the host reporting, so every maintenance section has something to show. */
function writeHostState(stateDir: string) {
  const write = (name: string, value: unknown) => writeFileSync(join(stateDir, name), JSON.stringify(value))
  write("update-agent-installation.v1.json", { schemaVersion: 1, signalType: "update-agent-installation", observedAt: new Date(NOW - 30_000).toISOString(), mode: "agent" })
  write("update-agent.v2.json", { schemaVersion: 2, signalType: "update-agent", observedAt: new Date(NOW - 30_000).toISOString(), phase: "idle", resultCode: "UPDATE_AGENT_READY" })
  write("maintenance-agent.v1.json", { schemaVersion: 1, signalType: "maintenance-agent", observedAt: new Date(NOW - 60_000).toISOString(), phase: "idle", resultCode: "MAINTENANCE_AGENT_READY", drills: [] })
  write("site-config.v1.json", {
    schemaVersion: 1,
    signalType: "site-config",
    settings: {
      LOSPOR_DEFAULT_LOCALE: { value: "bg", editable: true },
      HOSPITAL_CLINICAL_DOMAIN: { value: "clinical.example.org", editable: false },
      HOSPITAL_STATUS_ALLOWED_CIDRS: { value: "10.20.40.0/24", editable: true },
      HOSPITAL_RESEARCH_ALLOWED_CIDRS: { value: "127.0.0.1/32", editable: true },
      HOSPITAL_SUPPORT_URL: { value: "", editable: true },
      HOSPITAL_UPDATE_SUPPLY_MODE: { value: "online", editable: true },
      HOSPITAL_UPDATE_WINDOW_START: { value: "20:00", editable: true },
      HOSPITAL_UPDATE_WINDOW_END: { value: "06:00", editable: true },
      HOSPITAL_HOST_REBOOT_POLICY: { value: "window", editable: true },
      HOSPITAL_UPDATE_TIMEZONE: { value: "Europe/Sofia", editable: true },
    },
    advanced: {
      HOSPITAL_BACKUP_INTERVAL_SECONDS: { value: 14400, minimum: 3600, maximum: 14400, default: 14400, overridden: false },
      HOSPITAL_BACKUP_DAILY_POINTS: { value: 21, minimum: 14, maximum: 90, default: 14, overridden: true },
    },
  })
  write("host-os.v1.json", {
    schemaVersion: 1, signalType: "host-os", observedAt: new Date(NOW - 30_000).toISOString(),
    release: "24.04", standardSupportEnds: "2029-04-30", securityUpdates: 3, otherUpdates: 12, dockerUpdates: false,
    updatesCheckedAt: "2026-09-13T06:00:00Z", automaticUpdates: "enabled", lastAutomaticRunAt: "2026-09-13T06:10:00Z",
    lastAutomaticResult: "success", rebootRequired: true, rebootRequiredSince: "2026-09-12T06:10:00Z", bootedAt: "2026-09-01T10:00:00Z",
    rebootPolicy: "manual",
  })
}

type Appliance = { app: ReturnType<typeof createStatusApp>; cookie: string; close: () => void }

async function appliance(): Promise<Appliance> {
  const workspace = mkdtempSync(join(tmpdir(), "lospor-status-site-map-"))
  const [stateDir, signalsDir, requestsDir] = ["state", "signals", "requests"].map(name => join(workspace, name)) as [string, string, string]
  for (const directory of [stateDir, signalsDir, requestsDir]) mkdirSync(directory, { recursive: true })
  writeHostState(stateDir)
  const db = new StatusDatabase(":memory:")
  const auth = new AuthService(db, Buffer.alloc(32, 9), 4, () => NOW)
  const config = {
    defaultLocale: "en", basePath: "/status", eventTokens: new Map(), rateLimitKey: Buffer.alloc(32, 3),
    snapshotToken: "s".repeat(32), probeTimeoutMs: 1_000,
    updateStateDir: stateDir, signalsDir, updateRequestsDir: requestsDir,
  } as unknown as StatusConfig
  const app = createStatusApp({ db, auth, config, controlPlane: controlPlane(), now: () => NOW })
  await auth.initialize("admin@hospital.test", PASSWORD)
  const challenge = await auth.beginPasswordLogin({ email: "admin@hospital.test", password: PASSWORD, clientAddress: "127.0.0.1" })
  const session = auth.completeMfaLogin({ challengeToken: challenge.challengeToken, code: totpCode(challenge.manualKey!, NOW), clientAddress: "127.0.0.1" })
  return {
    app,
    cookie: `lospor_status_session=${session.sessionToken}; lospor_status_locale=en`,
    close: () => { db.close(); rmSync(workspace, { recursive: true, force: true }) },
  }
}

const decode = (text: string) => text.replace(/&quot;/g, "\"").replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&")

/** What a browser would send for a form left as shown. */
function formValues(form: string): [string, string][] {
  const values: [string, string][] = []
  for (const [tag] of form.matchAll(/<input\b[^>]*>/g)) {
    const name = /\bname="([^"]*)"/.exec(tag)?.[1]
    const type = /\btype="([^"]*)"/.exec(tag)?.[1] ?? "text"
    if (!name || type === "submit" || type === "file" || ((type === "checkbox" || type === "radio") && !/\bchecked\b/.test(tag))) continue
    values.push([name, decode(/\bvalue="([^"]*)"/.exec(tag)?.[1] ?? (type === "checkbox" ? "on" : ""))])
  }
  for (const [, attributes, options] of form.matchAll(/<select\b([^>]*)>([\s\S]*?)<\/select>/g)) {
    const name = /\bname="([^"]*)"/.exec(attributes!)?.[1]
    const chosen = /<option\b[^>]*\bselected\b[^>]*>/.exec(options!)?.[0] ?? /<option\b[^>]*>/.exec(options!)?.[0] ?? ""
    if (name) values.push([name, decode(/\bvalue="([^"]*)"/.exec(chosen)?.[1] ?? "")])
  }
  for (const [, attributes, text] of form.matchAll(/<textarea\b([^>]*)>([\s\S]*?)<\/textarea>/g)) {
    const name = /\bname="([^"]*)"/.exec(attributes!)?.[1]
    if (name) values.push([name, decode(text!)])
  }
  return values
}

const SITE = { origin: "https://hospital.test", host: "hospital.test", "x-forwarded-proto": "https" }

/** The page's own content, without the menus around it. */
const mainOf = (html: string) => html.slice(Math.max(0, html.indexOf("<main")), html.lastIndexOf("</main>") + 7)
const h1Of = (html: string) => visibleText(/<h1\b[^>]*>([\s\S]*?)<\/h1>/.exec(html)?.[1] ?? "")

/** Every page and tab in the list, and the extra pages, by address. */
const LISTED = [
  ...searchPages("password").map(page => ({ path: page.path, sections: page.sections })),
  ...EXTRA_PAGES.filter(item => item.id === "search").map(item => ({ path: item.path, sections: item.sections ?? [] })),
]

let site: Appliance
const pages = new Map<string, string>()

beforeAll(async () => {
  site = await appliance()
  for (const { path } of LISTED) {
    const response = await site.app.request(path, { headers: { ...SITE, cookie: site.cookie } })
    pages.set(path, response.status === 200 ? await response.text() : `HTTP ${response.status}`)
  }
}, 120_000)

afterAll(() => site?.close())

describe("the site's list", () => {
  it("names every page, tab, older address and section once", () => {
    const addresses: string[] = []
    for (const item of [...NAV_GROUPS.flatMap(group => group.items), ...EXTRA_PAGES]) {
      addresses.push(item.path, ...(item.also ?? []), ...(item.tabs ?? []).map(tab => tab.path).filter(path => path !== item.path))
      for (const sections of [item.sections ?? [], ...(item.tabs ?? []).map(tab => tab.sections ?? [])]) {
        const ids = sections.map(section => section.id)
        expect(new Set(ids).size, `${item.id}: a section listed twice`).toBe(ids.length)
      }
    }
    expect(addresses.filter((path, index) => addresses.indexOf(path) !== index), "an address listed twice").toEqual([])
  })

  it("lists every address Status serves a page on", () => {
    const app = readFileSync(join(import.meta.dirname, "app.ts"), "utf8")
    // Files, downloads, sign-in steps and the machine-readable state are not pages.
    const notPages = /^\/status(\/(brand\/.*|.*\.js|login|admin-activate|admin-recover|hospital-logo|maintenance\/support-bundle|maintenance\/escrow\/download|api\/state))?$/
    const routes = [...app.matchAll(/app\.get\("(\/status[^"]*)"/g)].map(match => match[1]!).filter(path => !notPages.test(path))
    expect(routes.filter(path => !registeredTarget(path)), "pages missing from the list in ui-shell.ts").toEqual([])
  })
})

describe("every page in the list", () => {
  it("opens", () => {
    expect([...pages].filter(([, html]) => html.startsWith("HTTP ")).map(([path, html]) => `${path}: ${html}`)).toEqual([])
  })

  it("shows the sections the list gives it", () => {
    const missing: string[] = []
    for (const { path, sections } of LISTED) {
      for (const section of sections) {
        if (section.sometimes) continue
        if (!pages.get(path)?.includes(`id="${section.id}"`)) missing.push(`${path}#${section.id}`)
      }
    }
    expect(missing, "listed sections the page does not show (or mark them `sometimes`)").toEqual([])
  })

  it("has no section heading the list leaves out", () => {
    const unlisted: string[] = []
    for (const { path, sections } of LISTED) {
      const main = mainOf(pages.get(path) ?? "")
      const ids = new Set(sections.map(section => section.id))
      for (const match of main.matchAll(/<(h[23])\b([^>]*)>([\s\S]*?)<\/\1>/g)) {
        const attributes = match[2]!
        if (/class="[^"]*\b(skin-dup|sub|minor)\b/.test(attributes)) continue
        const own = /\bid="([^"]+)"/.exec(attributes)?.[1]
        // A heading is listed by its own anchor, or by the anchor of the element it opens.
        const before = main.slice(0, match.index)
        const opener = /<[a-z]+\b[^>]*\bid="([^"]+)"[^>]*>\s*$/.exec(before)?.[1]
        if ((own && ids.has(own)) || (opener && ids.has(opener))) continue
        unlisted.push(`${path}: ${visibleText(match[3]!)}${own ? ` (#${own})` : ""}`)
      }
    }
    expect(unlisted, "section headings missing from the list in ui-shell.ts").toEqual([])
  })
})

describe("every field", () => {
  it("has its own address on its page, so search can open the page right at it", () => {
    const missing: string[] = []
    for (const [path, html] of pages) {
      const main = mainOf(html)
      for (const match of main.matchAll(/<label\b[^>]*>([\s\S]*?)<\/label>/g)) {
        const text = visibleText(match[1]!)
        if (text.length < 2) continue
        const target = labelTarget(match[0])
        const count = target ? main.split(`id="${target}"`).length - 1 : 0
        if (count !== 1) missing.push(`${path}: "${text.slice(0, 60)}" ${target ? `#${target} is on the page ${count} times` : "names no box"}`)
      }
    }
    expect([...new Set(missing)]).toEqual([])
  })
})

describe("every link", () => {
  it("opens a listed page at its own address, and the section it names", async () => {
    const wrong: string[] = []
    for (const [from, html] of pages) {
      for (const match of html.matchAll(/<a\b[^>]*\bhref="([^"]+)"/g)) {
        const href = match[1]!.replace(/&amp;/g, "&")
        if (href.startsWith("#")) {
          if (!html.includes(`id="${href.slice(1)}"`)) wrong.push(`${from}: ${href} is not on the page`)
          continue
        }
        if (!href.startsWith("/status") || /\.(js|png)$|\/download|support-bundle|hospital-logo/.test(href)) continue
        const target = registeredTarget(href)
        if (!target) { wrong.push(`${from}: ${href} is not in the list`); continue }
        if (target.item.path !== target.path && target.tab?.path !== target.path) wrong.push(`${from}: ${href} is an older address of ${target.item.path}`)
        if (!target.anchor) continue
        // A link with a query (?edit=…) opens a state of the page; look there.
        const shown = href.includes("?")
          ? await (await site.app.request(href.split("#")[0]!, { headers: { ...SITE, cookie: site.cookie } })).text()
          : pages.get(target.tab?.path ?? target.item.path) ?? ""
        if (!shown.includes(`id="${target.anchor}"`)) wrong.push(`${from}: ${href} names a section its page does not show`)
      }
    }
    expect([...new Set(wrong)]).toEqual([])
  })

  it("written in the code opens a listed page, and a section that page has", () => {
    // Buttons that appear only in some states (a to-do item, a go-live step)
    // are not on the example pages above, so their addresses are read from
    // the code itself.
    const sources = readdirSync(import.meta.dirname).filter(name => name.endsWith(".ts") && !name.endsWith(".test.ts") && !name.includes("fixture"))
    const wrong: string[] = []
    for (const name of sources) {
      const code = readFileSync(join(import.meta.dirname, name), "utf8")
      const literal = name === "attention.ts" || name === "go-live.ts"
        ? /"(\/status[^"$]*)"/g
        : /href(?:=\\?"|: ")(\/status[^"\\$]*)/g
      for (const match of code.matchAll(literal)) {
        const href = match[1]!
        if (/\.(js|png)$|\/download|support-bundle|hospital-logo|\?$|^\/status\/(login|logout)$/.test(href)) continue
        const target = registeredTarget(href)
        if (!target) wrong.push(`${name}: ${href} is not in the list`)
        else if (target.anchor && !target.section) wrong.push(`${name}: ${href} names a section ${target.path} does not list`)
        else if (name === "attention.ts" && target.item.id === "overview") wrong.push(`${name}: ${href} sends a dashboard button to the dashboard`)
      }
    }
    expect(wrong).toEqual([])
  })
})

describe("every form", () => {
  it("answers on the page it was sent from", async () => {
    const wrong: string[] = []
    let address = 1
    for (const [from, html] of pages) {
      for (const match of mainOf(html).matchAll(/<form\b([^>]*)>([\s\S]*?)<\/form>/g)) {
        const attributes = match[1]!
        if (/method="get"/i.test(attributes)) continue
        const action = /action="([^"]+)"/.exec(attributes)?.[1]
        if (!action || /logout|preferences|language/.test(action)) continue
        // The form as shown, unchanged, with a wrong password: every form must
        // refuse it, or find nothing to change, on its own page.
        const body = new URLSearchParams(formValues(match[2]!))
        for (const name of ["password", "currentPassword"]) if (body.has(name)) body.set(name, "wrong password 1!")
        const response = await site.app.request(action.replace(/&amp;/g, "&"), {
          method: "POST",
          headers: { ...SITE, cookie: site.cookie, "content-type": "application/x-www-form-urlencoded", "x-forwarded-for": `10.20.${Math.floor(address / 250)}.${(address++ % 250) + 1}` },
          body: body.toString(),
        })
        const location = response.headers.get("location")
        const answered = location
          ? await (await site.app.request(location, { headers: { ...SITE, cookie: site.cookie } })).text()
          : await response.text()
        // A preview may lead on to its confirmation, the next step of the same change.
        const confirmation = action.endsWith("/preview") && answered.includes(`action="${action.replace(/\/preview.*$/, "/apply")}`)
        if (!confirmation && h1Of(answered) !== h1Of(html)) wrong.push(`${from}: ${action} answered with "${h1Of(answered)}"`)
      }
    }
    expect(wrong).toEqual([])
  }, 120_000)
})

describe("search", () => {
  const search = async (query: string, locale = "en") => {
    const cookie = site.cookie.replace("lospor_status_locale=en", `lospor_status_locale=${locale}`)
    const html = await (await site.app.request(`/status/search?q=${encodeURIComponent(query)}`, { headers: { ...SITE, cookie } })).text()
    return [...html.matchAll(/<li><a href="([^"]+)"><span class="search-kind">([^<]+)<\/span><b>([^<]+)<\/b>/g)]
      .map(match => ({ href: decode(match[1]!), kind: match[2]!, title: decode(match[3]!) }))
  }

  it("finds a page by its name or by the words people use for it", async () => {
    expect((await search("backups"))[0]).toMatchObject({ href: "/status/maintenance/backups", kind: "Page" })
    expect((await search("PIN")).map(hit => hit.href)).toContain("/status/control/quick-login")
  })

  it("finds a section, and opens the page at it", async () => {
    expect((await search("dantrolene")).map(hit => hit.href)).toContain("/status/control/intraop#sps-dantrolene")
  })

  it("finds a setting by its label, in the reader's language, and opens the page at its box", async () => {
    const english = await search("hospital time zone")
    expect(english.find(hit => hit.kind === "Setting")).toMatchObject({ href: "/status/maintenance/clock#setting-HOSPITAL_UPDATE_TIMEZONE", title: "Hospital time zone" })
    const bulgarian = await search("часова зона", "bg")
    expect(bulgarian.find(hit => hit.kind === "Настройка")).toMatchObject({ href: "/status/maintenance/clock#setting-HOSPITAL_UPDATE_TIMEZONE" })
  })

  it("opens a tick box at its own label, which the page marks", async () => {
    const hit = (await search("use SPS")).find(entry => entry.kind === "Setting")
    expect(hit?.href).toMatch(/^\/status\/control\/intraop#f-[0-9a-z]+$/)
    const html = await (await site.app.request(hit!.href.split("#")[0]!, { headers: { ...SITE, cookie: site.cookie } })).text()
    expect(html).toMatch(new RegExp(`<label id="${hit!.href.split("#")[1]}"[^>]*>[\\s\\S]*?Use SPS`))
  })

  it("leaves out labels every form has", async () => {
    expect((await search("administrator password")).filter(hit => hit.kind === "Setting")).toEqual([])
  })

  it("says so when nothing matches, and shows what was typed as text", async () => {
    const html = await (await site.app.request(`/status/search?q=${encodeURIComponent("<b>zzz</b>")}`, { headers: { ...SITE, cookie: site.cookie } })).text()
    expect(html).toContain("Nothing in Status matches")
    expect(html).not.toContain("<b>zzz</b>")
  })

  it("has a box in the header of every skin but the index, which searches its own list", async () => {
    for (const skin of ["maphub", "sidebar", "inbox", "console"]) {
      const html = await (await site.app.request("/status/", { headers: { ...SITE, cookie: `${site.cookie}; lospor_status_skin=${skin}` } })).text()
      expect(html, skin).toContain('action="/status/search"')
    }
  })
})
