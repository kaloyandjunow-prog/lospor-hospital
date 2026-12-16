import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, describe, expect, it } from "vitest"
import { createStatusApp } from "./app.js"
import { AuthService } from "./auth.js"
import type { StatusConfig } from "./config.js"
import { StatusDatabase } from "./db.js"
import { totpCode } from "./mfa.js"
import { parseHostClockSignal } from "./signals.js"

// The Clock section (Hospital 1.15): the hospital's one time zone, and how the server keeps its time.
const NOW = Date.parse("2026-11-29T09:00:00Z")
const PASSWORD = "Initial password phrase1!"
const databases: StatusDatabase[] = []
const directories: string[] = []
afterEach(() => {
  while (databases.length) databases.pop()?.close()
  while (directories.length) rmSync(directories.pop()!, { recursive: true, force: true })
})

const clockSignal = (extra: Record<string, unknown> = {}) => ({
  schemaVersion: 1, signalType: "host-clock", observedAt: new Date(NOW - 30_000).toISOString(),
  source: "hyperv-host", synchronized: "yes", offsetMs: 3, lastSyncAt: "2026-11-29T08:59:00Z", ...extra,
})

function setup(clock: Record<string, unknown> | null = clockSignal()) {
  const workspace = mkdtempSync(join(tmpdir(), "lospor-status-clock-"))
  directories.push(workspace)
  const requestsDir = join(workspace, "requests")
  const stateDir = join(workspace, "state")
  const signalsDir = join(workspace, "signals")
  for (const directory of [requestsDir, stateDir, signalsDir]) mkdirSync(directory, { recursive: true })
  writeFileSync(join(stateDir, "update-agent-installation.v1.json"), JSON.stringify({
    schemaVersion: 1, signalType: "update-agent-installation", observedAt: new Date(NOW - 30_000).toISOString(), mode: "agent",
  }))
  writeFileSync(join(stateDir, "update-agent.v2.json"), JSON.stringify({
    schemaVersion: 2, signalType: "update-agent", observedAt: new Date(NOW - 30_000).toISOString(), phase: "idle", resultCode: "UPDATE_AGENT_READY",
  }))
  writeFileSync(join(stateDir, "maintenance-agent.v1.json"), JSON.stringify({
    schemaVersion: 1, signalType: "maintenance-agent", observedAt: new Date(NOW - 60_000).toISOString(),
    phase: "idle", resultCode: "MAINTENANCE_AGENT_READY", drills: [],
  }))
  writeFileSync(join(stateDir, "site-config.v1.json"), JSON.stringify({
    schemaVersion: 1,
    signalType: "site-config",
    settings: {
      LOSPOR_DEFAULT_LOCALE: { value: "en", editable: true },
      HOSPITAL_STATUS_ALLOWED_CIDRS: { value: "10.20.40.0/24", editable: true },
      HOSPITAL_UPDATE_TIMEZONE: { value: "Europe/Sofia", editable: true },
      HOSPITAL_UPDATE_WINDOW_START: { value: "02:00", editable: true },
    },
  }))
  if (clock) writeFileSync(join(stateDir, "host-clock.v1.json"), JSON.stringify(clock))
  const db = new StatusDatabase(":memory:")
  databases.push(db)
  const auth = new AuthService(db, Buffer.alloc(32, 7), 4, () => NOW)
  const config = {
    defaultLocale: "en", basePath: "/status", eventTokens: new Map(), signalsDir,
    updateRequestsDir: requestsDir, updateStateDir: stateDir, rateLimitKey: Buffer.alloc(32, 7),
  } as unknown as StatusConfig
  return { app: createStatusApp({ db, auth, config, now: () => NOW }), auth, stateDir }
}

const headers = (extra: Record<string, string> = {}) => ({
  origin: "https://hospital.test", host: "hospital.test", "x-forwarded-proto": "https", "x-forwarded-for": "10.20.40.7", ...extra,
})

async function signIn(auth: AuthService) {
  await auth.initialize("admin+status@hospital.test", PASSWORD)
  const challenge = await auth.beginPasswordLogin({ email: "admin+status@hospital.test", password: PASSWORD, clientAddress: "127.0.0.1" })
  const result = auth.completeMfaLogin({ challengeToken: challenge.challengeToken, code: totpCode(challenge.manualKey!, NOW), clientAddress: "127.0.0.1" })
  return `lospor_status_session=${result.sessionToken}`
}

describe("the Clock section", () => {
  it("has its own page with the hospital's time zone and how the server keeps its time", async () => {
    const { app, auth } = setup()
    const cookie = await signIn(auth)
    const body = await (await app.request("/status/maintenance/clock", { headers: headers({ cookie }) })).text()
    expect(body).toContain("Hospital time zone")
    expect(body).toContain('name="HOSPITAL_UPDATE_TIMEZONE"')
    expect(body).toContain('value="Europe/Sofia"')
    expect(body).toContain("The Hyper-V host&#039;s clock")
    expect(body).toContain("Synchronized")
    expect(body).toContain("3 ms")
    expect(body).toContain(`data-server-ms="${NOW}"`)
    expect(body).toContain('src="/status/clock.js"')
  })

  it("takes the zone off the site settings page, which keeps its other fields", async () => {
    const { app, auth } = setup()
    const cookie = await signIn(auth)
    const settings = await (await app.request("/status/maintenance/settings", { headers: headers({ cookie }) })).text()
    expect(settings).not.toContain('name="HOSPITAL_UPDATE_TIMEZONE"')
    expect(settings).toContain('name="HOSPITAL_UPDATE_WINDOW_START"')
  })

  it("changes the zone through the same review as every site setting, and nothing else", async () => {
    const { app, auth } = setup()
    const cookie = await signIn(auth)
    const response = await app.request("/status/maintenance/settings/preview", {
      method: "POST",
      headers: headers({ cookie, "content-type": "application/x-www-form-urlencoded" }),
      body: new URLSearchParams({ HOSPITAL_UPDATE_TIMEZONE: "Europe/Athens" }).toString(),
    })
    const body = await response.text()
    expect(response.status).toBe(200)
    expect(body).toContain("Europe/Athens")
    expect(body).toContain('name="HOSPITAL_UPDATE_TIMEZONE"')
    expect(body).not.toContain('name="HOSPITAL_UPDATE_WINDOW_START"')
  })

  it("says what to check when the server is not synchronized, and stays usable without a clock report", async () => {
    const off = setup(clockSignal({ source: "none", synchronized: "no", offsetMs: null, lastSyncAt: null }))
    const cookie = await signIn(off.auth)
    const body = await (await off.app.request("/status/maintenance/clock", { headers: headers({ cookie }) })).text()
    expect(body).toContain("Not synchronized")
    expect(body).toContain("w32tm /query /status")
    const none = setup(null)
    const again = await signIn(none.auth)
    const empty = await (await none.app.request("/status/maintenance/clock", { headers: headers({ cookie: again }) })).text()
    expect(empty).toContain("Not reported yet")
  })

  it("serves its script from the same origin", async () => {
    const { app } = setup()
    const response = await app.request("/status/clock.js")
    expect(response.headers.get("content-type")).toContain("javascript")
    expect(await response.text()).toContain("performance.timeOrigin")
  })
})

describe("the host clock signal", () => {
  it("is read only in its exact shape, and only while fresh", () => {
    expect(parseHostClockSignal(clockSignal(), NOW)).toMatchObject({ source: "hyperv-host", synchronized: "yes", offsetMs: 3 })
    expect(parseHostClockSignal({ ...clockSignal(), extra: 1 }, NOW)).toBeNull()
    expect(parseHostClockSignal(clockSignal({ source: "satellite" }), NOW)).toBeNull()
    expect(parseHostClockSignal(clockSignal({ offsetMs: -1 }), NOW)).toBeNull()
    expect(parseHostClockSignal(clockSignal({ lastSyncAt: "yesterday" }), NOW)).toBeNull()
    expect(parseHostClockSignal(clockSignal({ observedAt: new Date(NOW - 11 * 60_000).toISOString() }), NOW)).toBeNull()
    expect(parseHostClockSignal(clockSignal({ offsetMs: null, lastSyncAt: null }), NOW)).toMatchObject({ offsetMs: null, lastSyncAt: null })
  })
})


describe("the time zone drop-down", () => {
  const preview = (app: ReturnType<typeof setup>["app"], cookie: string, zone: string) => app.request("/status/maintenance/settings/preview", {
    method: "POST",
    headers: headers({ cookie, "content-type": "application/x-www-form-urlencoded" }),
    body: new URLSearchParams({ HOSPITAL_UPDATE_TIMEZONE: zone }).toString(),
  })
  const holding = (stateDir: string, zone: string) => writeFileSync(join(stateDir, "site-config.v1.json"), JSON.stringify({
    schemaVersion: 1, signalType: "site-config",
    settings: { HOSPITAL_UPDATE_TIMEZONE: { value: zone, editable: true }, HOSPITAL_UPDATE_WINDOW_START: { value: "02:00", editable: true } },
  }))

  it("is a select with the zone held selected and blank meaning Europe/Sofia", async () => {
    const { app, auth } = setup()
    const cookie = await signIn(auth)
    const body = await (await app.request("/status/maintenance/clock", { headers: headers({ cookie }) })).text()
    expect(body).toContain('<select id="setting-HOSPITAL_UPDATE_TIMEZONE" name="HOSPITAL_UPDATE_TIMEZONE">')
    expect(body).toContain('<option value="Europe/Sofia" selected>Europe/Sofia</option>')
    expect(body).toContain('<option value="">Not set (Europe/Sofia)</option>')
    expect(body).not.toContain("<datalist")
  })

  it("leaves a hospital with no zone set on 'not set', as before", async () => {
    const { app, auth, stateDir } = setup()
    holding(stateDir, "")
    const cookie = await signIn(auth)
    const body = await (await app.request("/status/maintenance/clock", { headers: headers({ cookie }) })).text()
    expect(body).toContain('<option value="" selected>Not set (Europe/Sofia)</option>')
    expect(body).not.toMatch(/<option value="Europe\/Sofia" selected>/)
  })

  it("keeps a held zone the list does not offer, selected, and accepts it on save", async () => {
    const { app, auth, stateDir } = setup()
    holding(stateDir, "Etc/GMT-2")
    const cookie = await signIn(auth)
    const body = await (await app.request("/status/maintenance/clock", { headers: headers({ cookie }) })).text()
    expect(body).toContain('<option value="Etc/GMT-2" selected>Etc/GMT-2 (current)</option>')
    expect((await preview(app, cookie, "Etc/GMT-2")).status).toBe(200)
  })

  it("refuses a zone that is not in the list, and requests nothing", async () => {
    const { app, auth } = setup()
    const cookie = await signIn(auth)
    const body = await (await preview(app, cookie, "Europe/Sofa")).text()
    expect(body).toContain("This time zone is not in the list. Nothing was requested.")
  })
})
