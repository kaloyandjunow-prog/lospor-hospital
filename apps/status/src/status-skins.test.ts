import { mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, describe, expect, it } from "vitest"
import { createStatusApp } from "./app.js"
import { AuthService } from "./auth.js"
import type { StatusConfig } from "./config.js"
import { StatusDatabase } from "./db.js"
import { totpCode } from "./mfa.js"
import { renderTerminology, type TerminologyView } from "./ui.js"
import { NAV_GROUPS, NAV_PATHS, attentionHref, currentItem, nameInitials, withUi } from "./ui-shell.js"
import { STATUS_PALETTES, contrast, paletteStyle, paletteTokens } from "./palettes.js"

// A save answers on the form's own address, which is not a page; the menus
// take the nearest page above it (1.11.0).
describe("the page a form's own address belongs to", () => {
  it("is the nearest page above it", () => {
    expect(currentItem("/status/accounts/abc123/role")?.item.id).toBe("accounts")
    expect(currentItem("/status/terminology/actions")?.item.id).toBe("terminology")
    expect(currentItem("/status/maintenance/settings/apply")?.item.id).toBe("support")
    expect(currentItem("/status/nowhere/at/all")).toBeNull()
  })
})

// Status has one layout, the side menu (1.23; 1.5.4 to 1.22 offered six),
// light and dark, and Display settings. The layout is only a frame; these
// tests hold it to that.

const NOW = Date.parse("2026-10-10T12:00:00Z")
const PASSWORD = "Initial password phrase1!"
const databases: StatusDatabase[] = []
const directories: string[] = []
afterEach(() => {
  while (databases.length) databases.pop()?.close()
  while (directories.length) rmSync(directories.pop()!, { recursive: true, force: true })
})

function setup(clock: () => number = () => NOW) {
  const workspace = mkdtempSync(join(tmpdir(), "lospor-status-skins-"))
  directories.push(workspace)
  const dirs = ["state", "signals", "requests"].map(name => join(workspace, name))
  for (const directory of dirs) mkdirSync(directory, { recursive: true })
  const db = new StatusDatabase(":memory:")
  databases.push(db)
  const auth = new AuthService(db, Buffer.alloc(32, 7), 4, clock)
  const config = {
    defaultLocale: "en", basePath: "/status", eventTokens: new Map(),
    updateStateDir: dirs[0], signalsDir: dirs[1], updateRequestsDir: dirs[2], rateLimitKey: Buffer.alloc(32, 7),
  } as unknown as StatusConfig
  return { app: createStatusApp({ db, auth, config, now: clock }), auth, db }
}

const headers = (extra: Record<string, string> = {}) => ({ origin: "https://hospital.test", host: "hospital.test", "x-forwarded-proto": "https", ...extra })

async function signIn(auth: AuthService, recovery = false) {
  await auth.initialize("admin+status@hospital.test", PASSWORD)
  if (recovery) {
    const result = await auth.loginWithRecoveryToken({ recoveryToken: auth.createRecoveryToken().token, clientAddress: "127.0.0.1" })
    return `lospor_status_session=${result.sessionToken}`
  }
  const challenge = await auth.beginPasswordLogin({ email: "admin+status@hospital.test", password: PASSWORD, clientAddress: "127.0.0.1" })
  const result = auth.completeMfaLogin({ challengeToken: challenge.challengeToken, code: totpCode(challenge.manualKey!, NOW), clientAddress: "127.0.0.1" })
  return `lospor_status_session=${result.sessionToken}`
}

const terminology: TerminologyView = { state: null, agentMode: "unconfigured", mayManage: false, recoverySession: false }
const render = (audience: "password" | "recovery" = "password", locale: "en" | "bg" = "en") =>
  withUi({ skin: "sidebar", theme: "system", path: "/status/terminology" }, () => renderTerminology(terminology, locale, audience))
const links = (html: string) => new Set([...html.matchAll(/href="(\/status\/[^"#?]*)"/g)].map(match => match[1]))

describe("the side menu reaches every page", () => {
  const passwordPaths = NAV_GROUPS.flatMap(group => group.items.filter(item => item.audiences.includes("password")).map(item => item.path))

  it("lists every page a password session may open", () => {
    const found = links(render())
    for (const path of passwordPaths) expect(found, path).toContain(path)
  })

  // Named, not read from NAV_GROUPS: dropping the menu entry must fail here.
  it("links the preoperative form and calculated guidance, in the menu and on Configure", async () => {
    expect(links(render())).toContain("/status/control/preop")
    expect(links(render())).toContain("/status/control/clinical")
    const { app, auth } = setup()
    const cookie = await signIn(auth)
    const configure = await (await app.request("/status/configure", { headers: headers({ cookie }) })).text()
    expect(configure).toContain('href="/status/control/preop"')
    expect(configure).toContain("Preoperative form")
    for (const path of passwordPaths.filter(path => !["/status/", "/status/services"].includes(path))) expect(links(configure)).toContain(path)
  })

  it("marks the current page for assistive technology", () => {
    expect(render()).toMatch(/href="\/status\/terminology" aria-current="page"/)
  })

  it("never offers a recovery session the accounts or hospital-control pages", () => {
    const found = links(render("recovery"))
    expect(found).not.toContain("/status/accounts")
    for (const path of found) expect(path.startsWith("/status/control"), path).toBe(false)
  })

  it("has a route for every page in the navigation", () => {
    const source = readFileSync(new URL("./app.ts", import.meta.url), "utf8")
    const routes = new Set([...source.matchAll(/app\.get\("(\/status\/[^"]*)"/g)].map(match => match[1]))
    for (const path of NAV_PATHS) expect(routes.has(path), path).toBe(true)
  })
})

// The hospital appliance was installed while six layouts were offered: a
// browser that chose another one still sends that choice.
describe("a layout chosen before 1.23", () => {
  it("is ignored: every old choice gets the side menu", async () => {
    const { app, auth } = setup()
    const cookie = await signIn(auth)
    for (const old of ["maphub", "inbox", "index", "console", "legacy", "neon"]) {
      const html = await (await app.request("/status/terminology", { headers: headers({ cookie: `${cookie}; lospor_status_skin=${old}` }) })).text()
      expect(html, old).toContain('data-skin="sidebar"')
      expect(html, old).toContain('class="side-nav"')
      expect(html, old).not.toContain('<nav class="statusnav"')
    }
  })
})

describe("language and theme", () => {
  it("names the navigation in Bulgarian", () => {
    const html = render("password", "bg")
    for (const name of ["Табло за управление", "Системна комуникация", "Състояние", "Клинични настройки", "Настройки на институцията", "Настройки за достъп", "Изследвания", "Поддръжка", "Номенклатури"]) expect(html).toContain(name)
  })

  it("follows the computer by default and marks an explicit choice on <html>", () => {
    expect(render()).toMatch(/<html lang="en" data-skin="sidebar">/)
    const dark = withUi({ skin: "sidebar", theme: "dark", path: "/status/" }, () => renderTerminology(terminology, "en", "password"))
    expect(dark).toMatch(/<html lang="en" data-skin="sidebar" data-theme="dark">/)
    expect(dark).toContain("prefers-color-scheme:dark")
  })
})

describe("the profile badge", () => {
  it("shows up to two initials of the administrator's name, and IT without one", () => {
    expect(nameInitials("Иван Петров")).toBe("ИП")
    expect(nameInitials("maria  del  carmen lopez")).toBe("ML")
    expect(nameInitials("Kaloyan")).toBe("K")
    expect(nameInitials("Initial chief IT administrator")).toBe("IT")
    expect(nameInitials("  ")).toBe("IT")
    expect(nameInitials(undefined)).toBe("IT")
  })
})

describe("Display settings", () => {
  it("requires a signed-in session", async () => {
    const { app } = setup()
    expect(await (await app.request("/status/preferences")).text()).toContain("Sign in")
    const refused = await app.request("/status/preferences", { method: "POST", headers: headers({ "content-type": "application/x-www-form-urlencoded" }), body: "theme=dark&locale=bg" })
    expect(await refused.text()).toContain("Sign in")
    expect(refused.headers.get("set-cookie")).toBeNull()
  })

  it("saves theme and language in this browser, from this site only, and clears an old layout choice", async () => {
    const { app, auth } = setup()
    const cookie = await signIn(auth)
    const foreign = await app.request("/status/preferences", { method: "POST", headers: { ...headers({ cookie, "content-type": "application/x-www-form-urlencoded" }), origin: "https://elsewhere.test" }, body: "theme=dark&locale=bg" })
    expect(foreign.status).toBe(403)
    const saved = await app.request("/status/preferences", { method: "POST", headers: headers({ cookie, "content-type": "application/x-www-form-urlencoded" }), body: "theme=dark&locale=bg" })
    expect(saved.status).toBe(303)
    const set = saved.headers.get("set-cookie") ?? ""
    expect(set).toMatch(/lospor_status_skin=;[^,]*Max-Age=0/)
    expect(set).toContain("lospor_status_theme=dark")
    expect(set).toContain("lospor_status_locale=bg")
    expect(set).toContain("HttpOnly")
    const invalid = await app.request("/status/preferences", { method: "POST", headers: headers({ cookie, "content-type": "application/x-www-form-urlencoded" }), body: "theme=neon&locale=bg" })
    expect(invalid.status).toBe(400)
  })

  it("lets the signed-in administrator change their own name, starting from the one given at installation (1.23)", async () => {
    const { app, auth, db } = setup()
    const cookie = await signIn(auth)
    const form = (body: string, extra: Record<string, string> = {}) => app.request("/status/preferences/name", { method: "POST", headers: { ...headers({ cookie, "content-type": "application/x-www-form-urlencoded" }), ...extra }, body })
    const page = async (query = "") => (await app.request(`/status/preferences${query}`, { headers: headers({ cookie }) })).text()
    expect(await page()).toContain('value="Initial chief IT administrator"')
    expect(await page()).toContain('<span class="avatar" aria-hidden="true">IT</span>')
    expect((await form("displayName=Mallory", { origin: "https://elsewhere.test" })).status).toBe(403)
    const saved = await form(`displayName=${encodeURIComponent("  Иван   Петров ")}`)
    expect(saved.status).toBe(303)
    expect(saved.headers.get("location")).toBe("/status/preferences?name=saved")
    expect(await page("?name=saved")).toContain('value="Иван Петров"')
    expect(await page("?name=saved")).toContain("Name saved.")
    expect(db.listStatusAdmins(NOW).find(admin => admin.id === "initial-chief")?.displayName).toBe("Иван Петров")
    // The profile menu shows the name and its initials instead of the fixed "IT".
    expect(await page()).toContain('<span class="avatar" aria-hidden="true">ИП</span>')
    expect(await page()).toContain('<div class="who">Иван Петров</div>')
    // Nothing, or a control character: not saved, and said so.
    expect((await form("displayName=%20%20")).headers.get("location")).toBe("/status/preferences?name=invalid")
    expect((await form("displayName=a%00b")).headers.get("location")).toBe("/status/preferences?name=invalid")
    expect(await page("?name=invalid")).toContain('role="alert"')
    expect(db.listStatusAdmins(NOW).find(admin => admin.id === "initial-chief")?.displayName).toBe("Иван Петров")
    // Signed out: the sign-in page, nothing changed.
    const anonymous = await app.request("/status/preferences/name", { method: "POST", headers: headers({ "content-type": "application/x-www-form-urlencoded" }), body: "displayName=Mallory" })
    expect(await anonymous.text()).toContain("Sign in")
    expect(db.listStatusAdmins(NOW).find(admin => admin.id === "initial-chief")?.displayName).toBe("Иван Петров")
  })

  it("offers no layout choice, in either language", async () => {
    const { app, auth } = setup()
    const cookie = await signIn(auth)
    const english = await (await app.request("/status/preferences", { headers: headers({ cookie }) })).text()
    expect(english).not.toContain('name="skin"')
    expect(english).not.toContain("Legacy")
    expect(english).toMatch(/value="system" checked/)
    const bulgarian = await (await app.request("/status/preferences", { headers: headers({ cookie: `${cookie}; lospor_status_locale=bg; lospor_status_skin=legacy` }) })).text()
    expect(bulgarian).not.toContain("Класически вид")
    expect(bulgarian).not.toContain("Вид на менюто")
    expect(bulgarian).toContain(".choices{")
  })
})

describe("the overview and services pages", () => {
  it("shows the map overview, also to a browser that chose the legacy layout", async () => {
    const { app, auth } = setup()
    const cookie = await signIn(auth)
    const overview = await (await app.request("/status/", { headers: headers({ cookie }) })).text()
    expect(overview).toContain('class="map"')
    expect(overview).toContain("To do")
    expect(overview).toContain('href="/status/control/ehr"')
    const legacy = await (await app.request("/status/", { headers: headers({ cookie: `${cookie}; lospor_status_skin=legacy` }) })).text()
    expect(legacy).toContain('class="map"')
    expect(legacy).not.toContain("Needs attention today")
  })

  it("does not repeat a page's heading in a line under it, but still describes pages in lists", async () => {
    const { app, auth } = setup()
    const cookie = await signIn(auth)
    const page = async (path: string, extra = "") => (await app.request(path, { headers: headers({ cookie: `${cookie}${extra}` }) })).text()
    const subtitle = (html: string) => /<div class="skin-title">.*?<\/h1>(<p>.*?<\/p>)?<\/div>/s.exec(html)?.[1]
    expect(subtitle(await page("/status/"))).toBeUndefined()
    expect(subtitle(await page("/status/", "; lospor_status_locale=bg"))).toBeUndefined()
    expect(subtitle(await page("/status/accounts"))).toBeUndefined()
    expect(subtitle(await page("/status/preferences"))).toContain("Light or dark and colours follow the profile; the language applies in this browser.")
    expect(await page("/status/configure")).toContain("Everyone who signs in to LOSPOR, and the Status administrators.")
  })

  it("keeps the profile button on the brand's row", () => {
    const html = render()
    expect(html).toContain("@media (max-width:1100px){.skin-head .profile{order:2}}")
    expect(html).toContain(".skin-head .brand{white-space:nowrap}")
  })

  it("shows availability over 24 hours, 7 days or 90 days", async () => {
    const { app, auth, db } = setup()
    db.recordObservation({ component: "web", label: "Clinical web", group: "clinical", status: "outage", code: "WEB_DOWN", checkedAt: NOW - 30 * 60_000 })
    const cookie = await signIn(auth)
    const day = await (await app.request("/status/services", { headers: headers({ cookie }) })).text()
    expect(day).toContain('style="--n:96"')
    expect(day).toMatch(/<i class="bad"><\/i>/)
    const week = await (await app.request("/status/services?range=7d", { headers: headers({ cookie }) })).text()
    expect(week).toContain('style="--n:168"')
    const quarter = await (await app.request("/status/services?range=90d", { headers: headers({ cookie }) })).text()
    expect(quarter).toContain('style="--n:90"')
  })

  it("links each to-do item to its own maintenance page", () => {
    expect(attentionHref("/status/maintenance#maintenance-offhost")).toBe("/status/maintenance/offhost")
    expect(attentionHref("/status/release")).toBe("/status/release")
  })
})

describe("pages the layout regroups", () => {
  it("puts related maintenance sections on one page, and the agent where it matters", async () => {
    const { app, auth } = setup()
    const cookie = await signIn(auth)
    const backups = await (await app.request("/status/maintenance/backups", { headers: headers({ cookie }) })).text()
    expect(backups).toContain('id="maintenance-backups"')
    expect(backups).toContain("Copies kept elsewhere")
    const security = await (await app.request("/status/maintenance/rotation", { headers: headers({ cookie }) })).text()
    expect(security).toContain("Secrets escrow")
    expect(security).toContain("Credential rotation")
  })
})

describe("the PeriOp Laboratories logo", () => {
  it("is served by Status itself and shown at the foot of every page and in About", async () => {
    const { app, auth } = setup()
    const logo = await app.request("/status/brand/periop-laboratories.png")
    expect(logo.headers.get("content-type")).toBe("image/png")
    expect(new Uint8Array(await logo.arrayBuffer()).slice(1, 4)).toEqual(new Uint8Array([0x50, 0x4e, 0x47]))
    expect(logo.headers.get("content-security-policy")).toContain("img-src 'self'")
    const login = await (await app.request("/status/")).text()
    expect(login).toContain('src="/status/brand/periop-laboratories.png"')
    const cookie = await signIn(auth)
    const settings = await (await app.request("/status/preferences", { headers: headers({ cookie }) })).text()
    expect(settings).toContain('class="maker"')
    expect(settings).toContain('class="lospor-logo"')
    const bulgarian = await (await app.request("/status/preferences", { headers: headers({ cookie: `${cookie}; lospor_status_locale=bg` }) })).text()
    expect(bulgarian).toContain("Разработено от")
    expect(bulgarian).toContain("За системата")
  })
})

describe("the page script", () => {
  it("is served from Status itself, as the content policy requires", async () => {
    const { app } = setup()
    const response = await app.request("/status/ui.js")
    expect(response.headers.get("content-type")).toContain("text/javascript")
    const script = await response.text()
    expect(script).toContain("site-search")
    expect(script).not.toContain("status-index-search")
  })
})

describe("colour palettes (1.23)", () => {
  it("keeps every palette readable, light and dark", () => {
    const status = { light: ["#13875a", "#b86e00", "#cd2f3c"], dark: ["#3ddc97", "#ffb547", "#ff6b78"] }
    for (const id of STATUS_PALETTES) {
      const tokens = paletteTokens(id)
      for (const mode of ["light", "dark"] as const) {
        const t = tokens[mode]
        const where = `${id} ${mode}`
        expect(contrast(t["--accent"]!, t["--card"]!), `${where}: accent text`).toBeGreaterThanOrEqual(4.5)
        expect(contrast(t["--accent"]!, t["--glow"]!), `${where}: open menu item`).toBeGreaterThanOrEqual(4.5)
        expect(contrast(t["--btn-fg"]!, t["--btn-bg"]!), `${where}: button`).toBeGreaterThanOrEqual(4.5)
        expect(contrast(t["--ink"]!, t["--paper"]!), `${where}: text`).toBeGreaterThanOrEqual(7)
        expect(contrast(t["--muted"]!, t["--card"]!), `${where}: grey text`).toBeGreaterThanOrEqual(4.5)
        // The clinical colours are the same in every palette and must stay readable on its cards.
        for (const colour of status[mode]) expect(contrast(colour, t["--card"]!), `${where}: ${colour}`).toBeGreaterThanOrEqual(3)
      }
    }
  })

  it("adds no rules for Blue, the palette Status always had", () => {
    expect(paletteStyle("blue")).toBe("")
    expect(render()).not.toContain("data-palette")
  })

  it("offers all sixteen, saves the choice in this browser and draws it", async () => {
    const { app, auth } = setup()
    const cookie = await signIn(auth)
    const settings = await (await app.request("/status/preferences", { headers: headers({ cookie }) })).text()
    for (const id of STATUS_PALETTES) expect(settings).toContain(`name="palette" value="${id}"`)
    expect(settings).toMatch(/value="blue" checked/)
    const saved = await app.request("/status/preferences", { method: "POST", headers: headers({ cookie, "content-type": "application/x-www-form-urlencoded" }), body: "theme=system&palette=teal&locale=en" })
    expect(saved.status).toBe(303)
    expect(saved.headers.get("set-cookie")).toContain("lospor_status_palette=teal")
    const page = await (await app.request("/status/terminology", { headers: headers({ cookie: `${cookie}; lospor_status_palette=teal` }) })).text()
    expect(page).toContain('data-palette="teal"')
    expect(page).toContain(':root[data-skin][data-palette="teal"]{')
    expect(page).toMatch(/value="teal" checked|data-palette="teal"/)
  })

  it("treats a missing palette as Blue and refuses an unknown one", async () => {
    const { app, auth } = setup()
    const cookie = await signIn(auth)
    const post = (body: string) => app.request("/status/preferences", { method: "POST", headers: headers({ cookie, "content-type": "application/x-www-form-urlencoded" }), body })
    const old = await post("theme=dark&locale=bg")
    expect(old.status).toBe(303)
    expect(old.headers.get("set-cookie")).toContain("lospor_status_palette=blue")
    expect((await post("theme=dark&palette=crimson&locale=bg")).status).toBe(400)
    const unknown = await (await app.request("/status/terminology", { headers: headers({ cookie: `${cookie}; lospor_status_palette=crimson` }) })).text()
    expect(unknown).not.toContain("data-palette")
  })
})

describe("light or dark and colours follow the profile (1.23)", () => {
  const save = (app: ReturnType<typeof setup>["app"], cookie: string, body: string) =>
    app.request("/status/preferences", { method: "POST", headers: headers({ cookie, "content-type": "application/x-www-form-urlencoded" }), body })
  const open = async (app: ReturnType<typeof setup>["app"], cookie: string) =>
    (await app.request("/status/terminology", { headers: headers({ cookie }) })).text()

  it("draws the profile's choice in a browser that holds none, or another", async () => {
    const { app, auth } = setup()
    const first = await signIn(auth)
    expect((await save(app, first, "theme=dark&palette=plum&locale=en")).status).toBe(303)
    // Another computer: a new session of the same administrator (a console
    // recovery sign-in here), with no display cookies.
    const recovery = await auth.loginWithRecoveryToken({ recoveryToken: auth.createRecoveryToken().token, clientAddress: "127.0.0.2" })
    const second = `lospor_status_session=${recovery.sessionToken}`
    const elsewhere = await open(app, second)
    expect(elsewhere).toContain('data-palette="plum"')
    expect(elsewhere).toContain('data-theme="dark"')
    // The profile outranks whatever that browser last held.
    const stale = await open(app, `${second}; lospor_status_palette=teal; lospor_status_theme=light`)
    expect(stale).toContain('data-palette="plum"')
    expect(stale).toContain('data-theme="dark"')
  })

  it("keeps the browser's choice for an administrator who never saved one, and on the sign-in page", async () => {
    const { app, auth } = setup()
    const cookie = await signIn(auth)
    expect(await open(app, `${cookie}; lospor_status_palette=teal`)).toContain('data-palette="teal"')
    const login = await (await app.request("/status/", { headers: headers({ cookie: "lospor_status_palette=ocean" }) })).text()
    expect(login).toContain('data-palette="ocean"')
  })

  it("does not keep a session alive by reading the profile", async () => {
    let now = NOW
    const { app, auth } = setup(() => now)
    const cookie = await signIn(auth)
    await save(app, cookie, "theme=dark&palette=plum&locale=en")
    // The clock script and other assets ask for the profile's colours; that is
    // not activity, so 35 quiet minutes still end the session.
    for (const minutes of [10, 20, 30]) {
      now = NOW + minutes * 60_000
      await app.request("/status/clock.js", { headers: headers({ cookie }) })
    }
    now = NOW + 35 * 60_000
    const page = await open(app, cookie)
    expect(page).toContain("Sign in")
    expect(page).not.toContain('data-palette="plum"')
  })
})
