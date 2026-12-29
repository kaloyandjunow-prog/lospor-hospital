import { test, expect, type APIRequestContext, type Browser, type Page } from "@playwright/test"
import { createRequire } from "node:module"
import { join } from "node:path"
import { contextFor, JSON_HEADERS } from "./roles"
import { E2E_HOD_A_EMAIL } from "./credentials"
import { openPhone, openPhoneIntraop } from "./pwa"

/** What a live child's case charted on two devices at once found, and its fixes, on both apps against one server. */
test.describe.configure({ timeout: 240_000 })

type PgClient = { connect(): Promise<void>; query(sql: string): Promise<unknown>; end(): Promise<void> }
const databaseUrl = process.env.E2E_DATABASE_URL ?? "postgresql://lospor:lospor-e2e@127.0.0.1:55433/lospor_e2e"
async function setCues(on: boolean) {
  const fromApi = createRequire(join(__dirname, "..", "..", "lospor-api", "package.json"))
  const { Client } = fromApi("pg") as { Client: new (options: { connectionString: string }) => PgClient }
  const db = new Client({ connectionString: databaseUrl })
  await db.connect()
  await db.query(on
    ? `INSERT INTO "CaseActivityPolicy" (id, enabled, "updatedAt") VALUES ('local', true, now()) ON CONFLICT (id) DO UPDATE SET enabled = true, "updatedAt" = now()`
    : `DELETE FROM "CaseActivityPolicy" WHERE id = 'local'`)
  await db.end()
}

type Entry = Record<string, unknown> & { id: string }
type Body = { intraop: { syncRevision: number; keyEvents?: { log?: Entry[] } } | null }
const read = async (request: APIRequestContext, id: string) => await (await request.get(`/api/cases/${id}`)).json() as Body
const entry = async (request: APIRequestContext, id: string, eventId: string) => (await read(request, id)).intraop?.keyEvents?.log?.find(event => event.id === eventId)
async function put(request: APIRequestContext, id: string, event: Entry) {
  const response = await request.post(`/api/cases/${id}/events`, {
    headers: { ...JSON_HEADERS, "x-lospor-intraop-revision": String((await read(request, id)).intraop?.syncRevision ?? 0) }, data: event,
  })
  expect(response.status(), await response.text()).toBe(200)
}
const shot = (page: Page, name: string) => process.env.E2E_SHOTS ? page.screenshot({ path: `${process.env.E2E_SHOTS}/${name}.png` }) : undefined

const ROW_MS = 5 * 60_000
/** A child's case running for 70 minutes, a reading 40 minutes in the past, and a colleague who has the case open too. */
async function childCase(browser: Browser) {
  const [doctor, colleague] = [await contextFor(browser, "hod-a"), await contextFor(browser, "admin")]
  await doctor.request.patch("/api/user", { headers: JSON_HEADERS, data: { preferences: { ui: { locale: "bg" } } } })
  const startedAt = new Date(Math.floor(Date.now() / 60_000) * 60_000 - 70 * 60_000)
  const created = await doctor.request.post("/api/cases", {
    headers: JSON_HEADERS,
    data: {
      clinicalMode: "PEDIATRIC",
      preop: { ageYears: 9, ageValue: 9, ageUnit: "YEARS", sex: "MALE", heightCm: 132, weightKg: 27, clinicalMode: "PEDIATRIC", diagnoses: [{ label: "Appendicitis" }] },
      intraop: { startedAt: startedAt.toISOString(), timezone: "Europe/Sofia", techniques: ["GENERAL_TIVA"], nbpMonitor: true, ecg: true, spO2Monitor: true },
    },
  })
  expect(created.status(), await created.text()).toBe(201)
  const id = (await created.json() as { id: string }).id
  const at = new Date(startedAt.getTime() + 30 * 60_000)
  const reading: Entry = { id: `v-${id}`, type: "vital", ts: at.toISOString(), systolic: 97, diastolic: 57, nibpMap: 71, heartRate: 96, spO2: 99 }
  await put(doctor.request, id, reading)
  const report = () => colleague.request.post(`/api/cases/${id}/presence`, { headers: JSON_HEADERS, data: { deviceId: "colleague", section: "intraop:drugs" } })
  await report()
  const beat = setInterval(() => { void report().catch(() => {}) }, 15_000)
  return {
    id, doctor, colleague, reading,
    col: Math.floor(at.getTime() / ROW_MS) - Math.floor(startedAt.getTime() / ROW_MS),
    clock: new Date(Math.floor(at.getTime() / ROW_MS) * ROW_MS).toLocaleTimeString("bg-BG", { timeZone: "Europe/Sofia", hour: "2-digit", minute: "2-digit" }),
    async close() {
      clearInterval(beat)
      await doctor.request.delete(`/api/cases/${id}`, { headers: JSON_HEADERS }).catch(() => {})
      await doctor.request.patch("/api/user", { headers: JSON_HEADERS, data: { preferences: { ui: { locale: "en" } } } }).catch(() => {})
      await doctor.close()
      await colleague.close()
    },
  }
}

async function phoneOn(browser: Browser, doctor: APIRequestContext, id: string) {
  const phone = await openPhone(browser, E2E_HOD_A_EMAIL)
  await doctor.patch("/api/user", { headers: JSON_HEADERS, data: { preferences: { ui: { locale: "bg" } } } })
  await openPhoneIntraop(phone.page, id, "bg", "calm")
  await phone.page.getByText("Времева линия", { exact: true }).first().click()
  await phone.page.waitForTimeout(1_000)
  return phone
}
/** The first tap opens a row with entries wide, the next one its panel. */
async function openRow(page: Page, testId: string) {
  const row = page.getByTestId(testId)
  await row.scrollIntoViewIfNeeded()
  await row.click({ force: true })
  await page.waitForTimeout(700)
  if (await page.getByTestId("calm-row-panel").count() === 0) await row.click({ force: true })
}
async function openRowVitals(page: Page, col: number) {
  await openRow(page, `timetable-row-${col}`)
  await page.getByTestId("timetable-quick-add-vital").click()
  await expect(page.getByTestId("vitals-nibp-map")).toBeVisible()
}

test.beforeAll(() => setCues(true))
test.afterAll(() => setCues(false))

test("the phone: a corrected pressure, the same number changed by two, the route, who is here", async ({ browser }) => {
  const c = await childCase(browser)
  const { context, page } = await phoneOn(browser, c.doctor.request, c.id)
  try {
    // Drawn in the full header and in the folded one; only one of them shows.
    const circle = page.getByTestId("case-presence").first()
    await expect(circle).toBeVisible({ timeout: 45_000 })
    await circle.click()
    await expect(page.getByText(/— Медикаменти/)).toBeVisible()
    await shot(page, "phone-presence")
    await page.getByText("Затвори", { exact: true }).last().click()

    await openRowVitals(page, c.col)
    await expect(page.getByTestId("sheet-header")).toContainText(`· ${c.clock}`)
    const mean = page.getByTestId("vitals-nibp-map")
    await expect(mean).toHaveValue("71")
    await page.getByPlaceholder("Сис").first().fill("120")
    await expect(mean, "the old pressure's mean goes").toHaveValue("")
    await expect(mean).toHaveAttribute("placeholder", "(78)")
    await page.locator('input[value="96"]').first().fill("120")
    await shot(page, "phone-vitals")
    // Meanwhile the colleague corrects the same pulse, and the saturation nobody here touched.
    await put(c.colleague.request, c.id, { ...c.reading, heartRate: 105, spO2: 97 })
    await page.waitForTimeout(12_000)
    await page.getByText("Запази жизнените показатели", { exact: true }).click()
    await expect(page.getByText(/Да остане 105 или да се запише 120\?/)).toBeVisible()
    await page.waitForTimeout(600)
    await shot(page, "phone-conflict")
    await page.getByText("Запиши 120", { exact: true }).click()
    await expect.poll(() => entry(c.doctor.request, c.id, c.reading.id), { timeout: 30_000 }).toMatchObject({ systolic: 120, diastolic: 57, heartRate: 120, spO2: 97 })
    expect((await entry(c.doctor.request, c.id, c.reading.id))?.nibpMap ?? null).toBeNull()

    await openRow(page, "timetable-row-now")
    await page.getByTestId("calm-master-search").fill("парацетамол")
    await page.getByTestId(/^calm-master-hit-drug-Paracetamol/).first().click()
    await expect(page.getByTestId("sheet-header")).toBeVisible()
    await page.waitForTimeout(600)
    await shot(page, "phone-paracetamol")
    await page.keyboard.press("Escape")
  } finally {
    await context.close()
    await c.close()
  }
})

test("the phone: a route typed in the search opens the dose on it", async ({ browser }) => {
  const c = await childCase(browser)
  const { context, page } = await phoneOn(browser, c.doctor.request, c.id)
  try {
    await openRow(page, "timetable-row-now")
    await page.getByTestId("calm-master-search").fill("мидаз перо 8мг")
    const result = page.getByTestId(/^calm-master-dose-drug-Midazolam/).first()
    await expect(result).toBeVisible()
    await shot(page, "phone-search-po")
    await result.click()
    await expect(page.getByTestId("sheet-header")).toBeVisible()
    await page.waitForTimeout(600)
    await shot(page, "phone-midazolam-po")
  } finally {
    await context.close()
    await c.close()
  }
})

test("the web: New case inside a case opens empty, and the case left behind keeps what was typed last", async ({ browser }) => {
  const c = await childCase(browser)
  const page = await c.doctor.newPage()
  try {
    await page.addInitScript(() => window.localStorage.setItem("tourCompleted", "1"))
    await page.goto(`/cases/new?continue=${c.id}&step=0`, { waitUntil: "domcontentloaded" })
    const weight = page.locator('input[type="number"][value="27"], input[value="27"]').first()
    await expect(weight).toBeVisible({ timeout: 90_000 })
    await page.waitForTimeout(3_000)
    await weight.fill("28")
    await page.locator('[data-tour="nav-new-case"]').click()
    await page.waitForURL(url => !url.searchParams.has("continue"))
    const boxes = () => page.locator("input:visible").evaluateAll(all => all.map(box => (box as HTMLInputElement).value))
    await expect.poll(async () => (await boxes()).filter(value => ["9", "28", "27", "132"].includes(value))).toEqual([])
    const weightOf = async () => ((await (await c.doctor.request.get(`/api/cases/${c.id}`)).json()) as { preop: { weightKg: number; ageYears: number } }).preop
    await expect.poll(async () => (await weightOf()).weightKg, { timeout: 30_000 }).toBe(28)
    await shot(page, "web-new-case")

    // What is typed now makes a case of its own.
    await page.locator('input[type="number"]:visible').first().fill("47")
    await page.waitForURL(url => url.searchParams.has("continue"), { timeout: 30_000 })
    const madeId = new URL(page.url()).searchParams.get("continue")!
    expect(madeId).not.toBe(c.id)
    expect((await weightOf()).ageYears).toBe(9)
    await expect.poll(boxes).toContain("47")
    await c.doctor.request.delete(`/api/cases/${madeId}`, { headers: JSON_HEADERS })
  } finally {
    await page.goto("about:blank").catch(() => {})
    await c.close()
  }
})

test("the web: opened before the case has an intraop record, it takes in the start and the technique from the phone", async ({ browser }) => {
  const doctor = await contextFor(browser, "hod-a")
  const page = await doctor.newPage()
  let id = ""
  try {
    const created = await doctor.request.post("/api/cases", {
      headers: JSON_HEADERS,
      data: { clinicalMode: "ADULT", preop: { ageYears: 40, ageValue: 40, ageUnit: "YEARS", sex: "MALE", heightCm: 180, weightKg: 80, clinicalMode: "ADULT", diagnoses: [{ label: "Appendicitis" }] } },
    })
    expect(created.status(), await created.text()).toBe(201)
    id = (await created.json() as { id: string }).id
    expect((await read(doctor.request, id)).intraop).toBeNull()
    await page.addInitScript(() => window.localStorage.setItem("tourCompleted", "1"))
    await page.goto(`/cases/new?continue=${id}&step=1`, { waitUntil: "domcontentloaded" })
    // This screen's first save reaches the server only after the phone has started the case: it must not take that back.
    let phoneStarted = () => {}
    const afterPhone = new Promise<void>(resolve => { phoneStarted = resolve })
    await page.route(`**/api/cases/${id}`, async route => {
      if (route.request().method() === "PATCH") await afterPhone
      await route.continue()
    })
    const start = page.getByRole("button", { name: /^(Start case|Започни случая)/i })
    await expect(start.first()).toBeVisible({ timeout: 90_000 })
    // Its first look at the case's version is over, and nobody is touching the page.
    await page.waitForTimeout(8_000)
    await shot(page, "web-before-start")

    const startedAt = new Date(Math.floor(Date.now() / 60_000) * 60_000 - 20 * 60_000)
    const started = await doctor.request.patch(`/api/cases/${id}`, {
      headers: JSON_HEADERS, data: { intraop: { startedAt: startedAt.toISOString(), timezone: "Europe/Sofia", techniques: ["GENERAL_TIVA"] } },
    })
    expect(started.status(), await started.text()).toBe(200)
    await put(doctor.request, id, { id: `v-${id}`, type: "vital", ts: new Date(startedAt.getTime() + 5 * 60_000).toISOString(), systolic: 118, diastolic: 70, heartRate: 71 })
    phoneStarted()
    await expect(start).toHaveCount(0, { timeout: 40_000 })
    await shot(page, "web-after-start")
    // What the web saves next does not take the start or the technique back.
    await page.waitForTimeout(5_000)
    expect((await read(doctor.request, id)).intraop).toMatchObject({ startedAt: startedAt.toISOString(), techniques: ["GENERAL_TIVA"] })
  } finally {
    await page.goto("about:blank").catch(() => {})
    if (id) await doctor.request.delete(`/api/cases/${id}`, { headers: JSON_HEADERS }).catch(() => {})
    await doctor.close()
  }
})

test("the web: a corrected pressure, the same number changed by two, who is here", async ({ browser }) => {
  const c = await childCase(browser)
  const page = await c.doctor.newPage()
  try {
    await page.addInitScript(() => window.localStorage.setItem("tourCompleted", "1"))
    await page.goto(`/cases/new?continue=${c.id}&step=1`, { waitUntil: "domcontentloaded" })
    await page.locator('[data-tour="intraop-timetable"]').waitFor({ state: "visible", timeout: 90_000 })
    const circle = page.getByTestId("case-presence")
    await expect(circle).toBeVisible({ timeout: 45_000 })
    await circle.click()
    await expect(page.getByTestId("case-presence-list")).toContainText("— Медикаменти")
    await shot(page, "web-presence")
    await page.keyboard.press("Escape")
    // The colleague's reports come every 15 s; let the page's first read settle before typing.
    await page.waitForTimeout(4_000)

    const cell = async (value: string) => {
      const boxes = page.locator('[data-intraop-chart-root] input[type="number"]')
      const index = await boxes.evaluateAll((all, wanted) => all.findIndex(box => (box as HTMLInputElement).value === wanted), value)
      expect(index, `a cell with ${value}`).toBeGreaterThanOrEqual(0)
      return boxes.nth(index)
    }
    const systolic = await cell("97")
    // A click and the new number: it replaces the one there, and does not follow it (97120).
    await systolic.click()
    await page.keyboard.type("120")
    await systolic.press("Enter")
    await expect.poll(async () => (await entry(c.doctor.request, c.id, c.reading.id))?.systolic, { timeout: 30_000 }).toBe(120)
    expect((await entry(c.doctor.request, c.id, c.reading.id))?.nibpMap ?? null).toBeNull()

    const pulse = await cell("96")
    await pulse.fill("120")
    const now = (await entry(c.doctor.request, c.id, c.reading.id))!
    await put(c.colleague.request, c.id, { ...now, heartRate: 105, spO2: 97 })
    await page.waitForTimeout(13_000)
    await pulse.press("Enter")
    await expect(page.getByTestId("edit-conflict")).toContainText("Да остане 105 или да се запише 120?")
    await shot(page, "web-conflict")
    await page.getByTestId("edit-conflict-keep").click()
    await expect.poll(() => entry(c.doctor.request, c.id, c.reading.id), { timeout: 30_000 }).toMatchObject({ systolic: 120, heartRate: 105, spO2: 97 })
    await expect(page.getByTestId("edit-conflict")).toHaveCount(0)
  } finally {
    await page.goto("about:blank").catch(() => {})
    await c.close()
  }
})
