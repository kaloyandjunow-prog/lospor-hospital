import { test, expect, type APIRequestContext, type Page } from "@playwright/test"
import { createRequire } from "node:module"
import { join } from "node:path"
import { contextFor, JSON_HEADERS } from "./roles"
import { E2E_EMAIL, E2E_HOD_A_EMAIL } from "./credentials"
import { openPhone, openPhonePreop } from "./pwa"

/**
 * Editing cues and the live web chart (10.15.0): with the hospital's switch on, an entry another person makes
 * comes into the open web chart without a reload, glows, names its author when tapped, and the person at the
 * chart can go on charting over it. With the switch off (the cloud) the chart is as before: no live pull.
 */
test.describe.configure({ timeout: 240_000 })

type PgClient = { connect(): Promise<void>; query(sql: string, values?: unknown[]): Promise<unknown>; end(): Promise<void> }
const databaseUrl = process.env.E2E_DATABASE_URL ?? "postgresql://lospor:lospor-e2e@127.0.0.1:55433/lospor_e2e"

async function setCues(enabled: boolean | null) {
  const fromApi = createRequire(join(__dirname, "..", "..", "api", "package.json"))
  const { Client } = fromApi("pg") as { Client: new (options: { connectionString: string }) => PgClient }
  const db = new Client({ connectionString: databaseUrl })
  await db.connect()
  if (enabled === null) await db.query(`DELETE FROM "CaseActivityPolicy" WHERE id = 'local'`)
  else await db.query(`INSERT INTO "CaseActivityPolicy" (id, enabled, "updatedAt") VALUES ('local', $1, now())
    ON CONFLICT (id) DO UPDATE SET enabled = $1, "updatedAt" = now()`, [enabled])
  await db.end()
}

const minutesAgo = (minutes: number) => new Date(Math.floor((Date.now() - minutes * 60_000) / 60_000) * 60_000).toISOString()

async function revision(request: APIRequestContext, id: string) {
  const body = await (await request.get(`/api/cases/${id}`)).json() as { intraop?: { syncRevision?: number } }
  return body.intraop?.syncRevision ?? 0
}

async function addDrug(request: APIRequestContext, id: string, eventId: string, name: string, minutes: number) {
  const response = await request.post(`/api/cases/${id}/events`, {
    headers: { ...JSON_HEADERS, "x-lospor-intraop-revision": String(await revision(request, id)) },
    data: { id: eventId, type: "drug", ts: minutesAgo(minutes), name, dose: "4", unit: "mg" },
  })
  expect(response.status(), await response.text()).toBe(200)
}

async function logIds(request: APIRequestContext, id: string) {
  const body = await (await request.get(`/api/cases/${id}`)).json() as { intraop?: { keyEvents?: { log?: { id: string }[] } } }
  return (body.intraop?.keyEvents?.log ?? []).map(event => event.id)
}

async function openChart(page: Page, id: string) {
  await page.addInitScript(() => window.localStorage.setItem("tourCompleted", "1"))
  await page.goto(`/cases/new?continue=${id}&step=1`, { waitUntil: "domcontentloaded" })
  await page.locator('[data-tour="intraop-timetable"]').waitFor({ state: "visible", timeout: 60_000 })
}

for (const on of [true, false]) {
  test(`a colleague's chart entry ${on ? "comes into the open web chart" : "comes in with editing cues off too, with no colour or name"}`, async ({ browser }) => {
    await setCues(on ? true : null)
    const doctorContext = await contextFor(browser, "hod-a")
    const colleagueContext = await contextFor(browser, "admin")
    const doctor = await doctorContext.newPage()
    const colleague = colleagueContext.request
    let caseId: string | null = null
    try {
      const created = await doctorContext.request.post("/api/cases", {
        headers: JSON_HEADERS,
        data: {
          preop: { ageYears: 58, sex: "FEMALE", heightCm: 165, weightKg: 70, clinicalMode: "ADULT", diagnoses: [{ label: "Cholelithiasis" }] },
          intraop: { startedAt: minutesAgo(40), timezone: "Europe/Sofia", techniques: ["GENERAL_TIVA"], nbpMonitor: true, ecg: true, spO2Monitor: true },
        },
      })
      expect(created.status(), await created.text()).toBe(201)
      caseId = (await created.json() as { id: string }).id
      await addDrug(doctorContext.request, caseId, `own-${caseId}`, "Propofol", 35)

      await openChart(doctor, caseId)
      await colleague.post(`/api/cases/${caseId}/presence`, { headers: JSON_HEADERS, data: { deviceId: "colleague", section: "intraop:drugs" } })
      // Quiet for the pull: nothing tapped while the colleague charts.
      await doctor.waitForTimeout(4_000)
      const theirs = `theirs-${caseId}`
      await addDrug(colleague, caseId, theirs, "Ondansetron", 5)
      const entry = doctor.locator(`[data-tt-point="${theirs}"]`)

      if (!on) {
        // Open screens keep up by themselves whatever the setting; the cues only add who did it.
        await expect(entry, "off: the entry still arrives without a reload").toBeVisible({ timeout: 45_000 })
        await expect(doctor.locator(`[data-tt-point="${theirs}"][data-activity-glow]`)).toHaveCount(0)
        return
      }

      await expect(entry, "on: the colleague's entry arrives without a reload").toBeVisible({ timeout: 20_000 })
      await expect(doctor.locator(`[data-tt-point="${theirs}"][data-activity-glow]`)).toBeVisible()
      // Glows after the doctor's own entry is still there: nothing of theirs was lost in the pull.
      await expect(doctor.locator(`[data-tt-point="own-${caseId}"]`)).toBeVisible()

      // Tapped, it names who entered it; the doctor then deletes it, on a chart whose revision moved under them.
      await entry.click()
      await expect(doctor.getByTestId("cell-menu-authors")).toContainText("entered")
      await doctor.getByRole("menuitem", { name: /^(Delete|Изтрий)$/ }).click()
      await expect.poll(() => logIds(doctorContext.request, caseId!), { timeout: 30_000 }).not.toContain(theirs)
      expect(await logIds(doctorContext.request, caseId)).toContain(`own-${caseId}`)
    } finally {
      await doctor.goto("about:blank").catch(() => {})
      if (caseId) await doctorContext.request.delete(`/api/cases/${caseId}`, { headers: JSON_HEADERS }).catch(() => {})
      await doctorContext.close()
      await colleagueContext.close()
      await setCues(null)
    }
  })
}

// A colleague's saved preop or postop change comes into the open form, web and tablet, without a reload; and the
// person at the form can go on editing on top of it (their next save is not refused as stale, nor does it undo it).
async function patchSection(request: APIRequestContext, id: string, part: "preop" | "postop", data: Record<string, unknown>) {
  const body = await (await request.get(`/api/cases/${id}`)).json() as Record<string, { syncRevision?: number } | null>
  const revision = body[part]?.syncRevision
  const response = await request.patch(`/api/cases/${id}`, {
    headers: { ...JSON_HEADERS, ...(revision != null ? { [`x-lospor-${part}-revision`]: String(revision) } : {}) },
    data: { [part]: data },
  })
  expect(response.status(), await response.text()).toBe(200)
}

async function saved(request: APIRequestContext, id: string, part: "preop" | "postop", field: string) {
  const body = await (await request.get(`/api/cases/${id}`)).json() as Record<string, Record<string, unknown> | null>
  return body[part]?.[field] ?? null
}

const SECTION_CASE = {
  preop: { ageYears: 58, sex: "FEMALE", heightCm: 165, weightKg: 70, clinicalMode: "ADULT", diagnoses: [{ label: "Cholelithiasis" }] },
}

test.describe("a colleague's preop and postop changes", () => {
  test.beforeAll(async () => { await setCues(true) })
  test.afterAll(async () => { await setCues(null) })

  test("come into the web preop form, and the doctor edits on top", async ({ browser }) => {
    const doctorContext = await contextFor(browser, "hod-a")
    const colleagueContext = await contextFor(browser, "admin")
    const doctor = await doctorContext.newPage()
    let caseId: string | null = null
    try {
      const created = await doctorContext.request.post("/api/cases", { headers: JSON_HEADERS, data: SECTION_CASE })
      expect(created.status(), await created.text()).toBe(201)
      caseId = (await created.json() as { id: string }).id
      await doctor.addInitScript(() => window.localStorage.setItem("tourCompleted", "1"))
      await doctor.goto(`/cases/new?continue=${caseId}&step=0`, { waitUntil: "domcontentloaded" })
      const notes = doctor.locator('textarea[name="teamNotes"]')
      await notes.waitFor({ state: "visible", timeout: 60_000 })
      // At once, before the cues' first answer: a change made in that moment must not be missed.
      await doctor.waitForTimeout(1_000)

      await patchSection(colleagueContext.request, caseId, "preop", { teamNotes: "Theatre 4" })
      await expect(notes, "the colleague's notes arrive without a reload").toHaveValue("Theatre 4", { timeout: 25_000 })

      await notes.click()
      await notes.press("End")
      await notes.pressSequentially(", list at 08:30", { delay: 20 })
      await notes.blur()
      await expect.poll(() => saved(doctorContext.request, caseId!, "preop", "teamNotes"), { timeout: 20_000 }).toBe("Theatre 4, list at 08:30")
    } finally {
      if (caseId) await doctorContext.request.delete(`/api/cases/${caseId}`, { headers: JSON_HEADERS }).catch(() => {})
      await doctorContext.close()
      await colleagueContext.close()
    }
  })

  test("come into the web postop form", async ({ browser }) => {
    const doctorContext = await contextFor(browser, "hod-a")
    const colleagueContext = await contextFor(browser, "admin")
    const doctor = await doctorContext.newPage()
    let caseId: string | null = null
    try {
      const created = await doctorContext.request.post("/api/cases", { headers: JSON_HEADERS, data: SECTION_CASE })
      expect(created.status(), await created.text()).toBe(201)
      caseId = (await created.json() as { id: string }).id
      await patchSection(doctorContext.request, caseId, "postop", { disposition: "WARD" })
      await doctor.addInitScript(() => window.localStorage.setItem("tourCompleted", "1"))
      await doctor.goto(`/cases/new?continue=${caseId}&step=2`, { waitUntil: "domcontentloaded" })
      const notes = doctor.locator('textarea[name="dispositionNotes"]')
      await notes.waitFor({ state: "visible", timeout: 60_000 })
      await doctor.waitForTimeout(4_000)

      await patchSection(colleagueContext.request, caseId, "postop", { dispositionNotes: "Oxygen 2 L/min overnight" })
      await expect(notes, "the colleague's handover note arrives without a reload").toHaveValue("Oxygen 2 L/min overnight", { timeout: 25_000 })
    } finally {
      if (caseId) await doctorContext.request.delete(`/api/cases/${caseId}`, { headers: JSON_HEADERS }).catch(() => {})
      await doctorContext.close()
      await colleagueContext.close()
    }
  })

  test("come into the tablet preop form", async ({ browser }) => {
    const colleagueContext = await contextFor(browser, "admin")
    const ownerContext = await contextFor(browser, "hod-a")
    let caseId: string | null = null
    const { context: phoneContext, page: phone } = await openPhone(browser, E2E_HOD_A_EMAIL)
    try {
      const created = await ownerContext.request.post("/api/cases", { headers: JSON_HEADERS, data: SECTION_CASE })
      expect(created.status(), await created.text()).toBe(201)
      caseId = (await created.json() as { id: string }).id
      await openPhonePreop(phone, caseId)
      const notes = phone.getByPlaceholder("Roles, theatre number, any reminders — do not include names")
      await notes.waitFor({ state: "visible", timeout: 30_000 })
      await phone.waitForTimeout(4_000)

      await patchSection(colleagueContext.request, caseId, "preop", { teamNotes: "Theatre 2" })
      await expect(notes, "the colleague's notes arrive without a reload").toHaveValue("Theatre 2", { timeout: 25_000 })
    } finally {
      await phoneContext.close()
      if (caseId) await ownerContext.request.delete(`/api/cases/${caseId}`, { headers: JSON_HEADERS }).catch(() => {})
      await ownerContext.close()
      await colleagueContext.close()
    }
  })

  test("come into the tablet postop form", async ({ browser }) => {
    const colleagueContext = await contextFor(browser, "admin")
    const ownerContext = await contextFor(browser, "hod-a")
    let caseId: string | null = null
    const { context: phoneContext, page: phone } = await openPhone(browser, E2E_HOD_A_EMAIL)
    try {
      const created = await ownerContext.request.post("/api/cases", { headers: JSON_HEADERS, data: SECTION_CASE })
      expect(created.status(), await created.text()).toBe(201)
      caseId = (await created.json() as { id: string }).id
      await patchSection(ownerContext.request, caseId, "postop", { disposition: "WARD" })
      await phone.goto(`/cases/postop/${caseId}`)
      await phone.getByTestId("postop-pill-discharge").click()
      const notes = phone.getByPlaceholder("Any relevant handover notes…")
      await notes.waitFor({ state: "visible", timeout: 30_000 })
      await phone.waitForTimeout(4_000)

      await patchSection(colleagueContext.request, caseId, "postop", { dispositionNotes: "Oxygen 2 L/min overnight" })
      await expect(notes, "the colleague's handover note arrives without a reload").toHaveValue("Oxygen 2 L/min overnight", { timeout: 25_000 })
      // Taking it in is not a change of this screen's: nothing is sent back.
      await phone.waitForTimeout(3_000)
      expect(await saved(ownerContext.request, caseId, "postop", "dispositionNotes")).toBe("Oxygen 2 L/min overnight")
    } finally {
      await phoneContext.close()
      if (caseId) await ownerContext.request.delete(`/api/cases/${caseId}`, { headers: JSON_HEADERS }).catch(() => {})
      await ownerContext.close()
      await colleagueContext.close()
    }
  })
})

// Who is in the case (presence, with or without editing cues): a tablet that sleeps or goes to the background is not
// "here". Shown hidden, it leaves at once; silent without a word (a sleeping iPad, Wi-Fi gone), it drops out when its
// heartbeat stops arriving.
test.describe("a tablet that sleeps", () => {
  for (const how of ["goes to the background", "goes silent (asleep or offline)"] as const) {
    test(`drops off the others' screen when it ${how}`, async ({ browser }) => {
      const doctorContext = await contextFor(browser, "hod-a")
      const doctor = await doctorContext.newPage()
      const { context: phoneContext, page: phone } = await openPhone(browser, E2E_EMAIL)
      let caseId: string | null = null
      try {
        const created = await doctorContext.request.post("/api/cases", { headers: JSON_HEADERS, data: SECTION_CASE })
        expect(created.status(), await created.text()).toBe(201)
        caseId = (await created.json() as { id: string }).id
        await doctor.addInitScript(() => window.localStorage.setItem("tourCompleted", "1"))
        await doctor.goto(`/cases/new?continue=${caseId}&step=0`, { waitUntil: "domcontentloaded" })
        await openPhonePreop(phone, caseId)
        const banner = doctor.getByTestId("case-presence")
        await expect(banner, "the tablet is listed while open").toHaveAttribute("aria-label", /E2E Tester/, { timeout: 45_000 })

        const asleepAt = Date.now()
        if (how === "goes to the background") {
          await phone.evaluate(() => {
            Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" })
            document.dispatchEvent(new Event("visibilitychange"))
          })
        } else {
          await phoneContext.setOffline(true)
        }
        // Alone again, the doctor sees no banner at all.
        await expect(doctor.locator('[data-testid="case-presence"][aria-label*="E2E Tester"]'), "the sleeping tablet is no longer listed").toHaveCount(0, { timeout: how === "goes to the background" ? 30_000 : 100_000 })
        console.log(`[presence] tablet that ${how}: gone after ${Math.round((Date.now() - asleepAt) / 1000)} s`)

        if (how === "goes to the background") {
          await phone.evaluate(() => {
            Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "visible" })
            document.dispatchEvent(new Event("visibilitychange"))
          })
          await expect(banner, "woken, it is listed again").toHaveAttribute("aria-label", /E2E Tester/, { timeout: 30_000 })
        }
      } finally {
        await phoneContext.close()
        if (caseId) await doctorContext.request.delete(`/api/cases/${caseId}`, { headers: JSON_HEADERS }).catch(() => {})
        await doctorContext.close()
      }
    })
  }
})
