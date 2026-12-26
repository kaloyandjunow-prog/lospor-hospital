import { test, expect, type APIRequestContext, type Locator, type Page } from "@playwright/test"
import { createRequire } from "node:module"
import { join } from "node:path"
import { contextFor, JSON_HEADERS } from "./roles"
import { E2E_HOD_A_EMAIL } from "./credentials"
import { openPhone, openPhoneIntraop, openPhonePreop } from "./pwa"

/** What the test run on the hospital installation found, and its fixes (10.18.0), on both apps against one server. */
test.describe.configure({ timeout: 240_000 })

type PgClient = { connect(): Promise<void>; query(sql: string, values?: unknown[]): Promise<{ rows: Record<string, unknown>[] }>; end(): Promise<void> }
const databaseUrl = process.env.E2E_DATABASE_URL ?? "postgresql://lospor:lospor-e2e@127.0.0.1:55433/lospor_e2e"
async function sql(text: string, values: unknown[] = []) {
  const fromApi = createRequire(join(__dirname, "..", "..", "lospor-api", "package.json"))
  const { Client } = fromApi("pg") as { Client: new (options: { connectionString: string }) => PgClient }
  const db = new Client({ connectionString: databaseUrl })
  await db.connect()
  try { return (await db.query(text, values)).rows } finally { await db.end() }
}
const setCues = (on: boolean) => on
  ? sql(`INSERT INTO "CaseActivityPolicy" (id, enabled, "updatedAt") VALUES ('local', true, now()) ON CONFLICT (id) DO UPDATE SET enabled = true, "updatedAt" = now()`)
  : sql(`DELETE FROM "CaseActivityPolicy" WHERE id = 'local'`)

const minutesAgo = (minutes: number) => new Date(Math.floor((Date.now() - minutes * 60_000) / 60_000) * 60_000).toISOString()
type Body = { status: string; awaitingReviewAt: string | null; intraop: { endedAt: string | null; syncRevision: number; airwayNotes?: string | null; keyEvents?: { log?: Record<string, unknown>[] } } | null; preop: Record<string, unknown> }
const read = async (request: APIRequestContext, id: string) => await (await request.get(`/api/cases/${id}`)).json() as Body

const PREOP = {
  ageYears: 71, sex: "MALE", heightCm: 175, weightKg: 80, clinicalMode: "ADULT",
  diagnoses: [{ label: "Dissection of aorta", code: "I71.0" }], procedures: [{ label: "Colectomy", group: "Colectomy", code: "Colectomy" }],
  comorbidities: [{ label: "Asthma", code: "J45.9" }], rcriIschemicHeart: true,
  allergies: true, allergyDetails: [{ label: "Heparin", atcCode: "B01AB01" }],
}
async function create(request: APIRequestContext, startedMinutesAgo: number | null) {
  const response = await request.post("/api/cases", {
    headers: JSON_HEADERS,
    data: { preop: PREOP, ...(startedMinutesAgo == null ? {} : { intraop: { startedAt: minutesAgo(startedMinutesAgo), timezone: "Europe/Sofia", techniques: ["GENERAL_TIVA"], nbpMonitor: true, ecg: true, spO2Monitor: true } }) },
  })
  expect(response.status(), await response.text()).toBe(201)
  return (await response.json() as { id: string }).id
}
async function add(request: APIRequestContext, id: string, event: Record<string, unknown>) {
  const response = await request.post(`/api/cases/${id}/events`, {
    headers: { ...JSON_HEADERS, "x-lospor-intraop-revision": String((await read(request, id)).intraop?.syncRevision ?? 0) }, data: event,
  })
  expect(response.status(), await response.text()).toBe(200)
}
async function openWeb(page: Page, id: string, step: number) {
  await page.addInitScript(() => window.localStorage.setItem("tourCompleted", "1"))
  await page.goto(`/cases/new?continue=${id}&step=${step}`, { waitUntil: "domcontentloaded" })
  if (step === 1) await page.locator('[data-tour="intraop-timetable"]').waitFor({ state: "visible", timeout: 90_000 })
}
const shot = (page: Page | Locator, name: string) => process.env.E2E_SHOTS ? page.screenshot({ path: `${process.env.E2E_SHOTS}/${name}.png` }) : undefined

test("severe diagnosis, high-risk surgery and allergies on both preop forms", async ({ browser }) => {
  const web = await contextFor(browser, "hod-a")
  const id = await create(web.request, null)
  const { context: phoneContext, page: phone } = await openPhone(browser, E2E_HOD_A_EMAIL)
  try {
    const page = await web.newPage()
    await openWeb(page, id, 0)
    await expect(page.getByTestId("high-risk-hint")).toBeVisible({ timeout: 90_000 })
    await expect.soft(page.getByText("ASA IV", { exact: true }).first()).toBeVisible()
    await expect.soft(page.locator("body")).toContainText("consider V")
    await shot(page, "web-preop")
    await openPhonePreop(phone, id)
    await expect.soft(phone.getByTestId("high-risk-hint").first()).toBeAttached()
    await expect.soft(phone.locator("body")).toContainText("(consider V)")
    await phone.getByTestId("high-risk-hint").first().scrollIntoViewIfNeeded().catch(() => {})
    await shot(phone, "phone-preop")
    // Never chosen for them.
    const preop = (await read(web.request, id)).preop
    expect(preop.asaScore ?? null).toBeNull()
    expect(preop.asaSuggestedScore).toBe("IV")
  } finally {
    await phoneContext.close()
    await web.request.delete(`/api/cases/${id}`, { headers: JSON_HEADERS }).catch(() => {})
    await web.close()
  }
})

test("End case and Resume, and the reader's own entries, reach the other device", async ({ browser }) => {
  await setCues(true)
  const web = await contextFor(browser, "hod-a")
  const id = await create(web.request, 40)
  const { context: phoneContext, page: phone } = await openPhone(browser, E2E_HOD_A_EMAIL)
  try {
    const page = await web.newPage()
    await openWeb(page, id, 1)
    await openPhoneIntraop(phone, id)
    await phone.getByText("Timetable", { exact: true }).first().click()
    await phone.waitForTimeout(5_000)

    // The same person's dose, from neither screen: both take it in.
    await add(web.request, id, { id: `own-${id}`, type: "drug", ts: minutesAgo(5), name: "Ondansetron", dose: "4", unit: "mg" })
    await expect(page.locator(`[data-tt-point="own-${id}"]`)).toBeVisible({ timeout: 30_000 })
    await expect(phone.getByText(/Ondansetron/).first()).toBeAttached({ timeout: 30_000 })

    // Ended on the phone. Sections left incomplete are a warning to continue past, not the subject here.
    phone.on("dialog", dialog => { console.log(`End case dialog: ${dialog.message()}`); void dialog.accept() })
    await phone.getByTestId("timetable-end-case").click()
    await phone.waitForTimeout(1_500); await shot(phone, "phone-end-tapped")
    await phone.getByTestId("end-case-finalize").click()
    await expect(phone.getByText(/^Resume/).first()).toBeVisible({ timeout: 20_000 })
    await expect(phone.getByTestId("timetable-end-case"), "an ended case is not offered for ending").toHaveCount(0)
    await expect.poll(async () => (await read(web.request, id)).intraop?.endedAt ?? null, { timeout: 20_000 }).not.toBeNull()
    const resume = page.getByRole("button", { name: "Resume Case" })
    await expect(resume, "the web shows the case ended").toBeVisible({ timeout: 40_000 })
    await shot(page, "web-ended")

    // Resumed on the web, with the case already waiting for review.
    await sql(`UPDATE "Case" SET status = 'AWAITING_REVIEW', "awaitingReviewAt" = now() - interval '10 minutes' WHERE id = $1`, [id])
    await resume.click()
    await expect.poll(async () => { const body = await read(web.request, id); return [body.status, body.awaitingReviewAt ?? null, body.intraop?.endedAt ?? null] }, { timeout: 30_000 }).toEqual(["IN_PROGRESS", null, null])
    await expect(phone.getByText(/^Resume/), "the phone shows the case running").toHaveCount(0, { timeout: 40_000 })
    await expect(phone.getByTestId("timetable-end-case")).toBeVisible()
    await expect(page.getByRole("button", { name: "End Case" }).first()).toBeVisible()
    await page.waitForTimeout(8_000)
    await expect(page.getByRole("button", { name: "Resume Case" }), "and stays running").toHaveCount(0)
    await shot(phone, "phone-resumed")
  } finally {
    await phoneContext.close()
    await web.request.delete(`/api/cases/${id}`, { headers: JSON_HEADERS }).catch(() => {})
    await web.close()
    await setCues(false)
  }
})

test("a typed vital is saved on leaving the cell, and an impossible one is not", async ({ browser }) => {
  const web = await contextFor(browser, "hod-a")
  const id = await create(web.request, 20)
  try {
    await add(web.request, id, { id: `v-${id}`, type: "vital", ts: minutesAgo(20), spO2: 98 })
    const page = await web.newPage()
    await openWeb(page, id, 1)
    const cell = page.locator('input[type="number"][max="100"]').first()
    await cell.scrollIntoViewIfNeeded()
    await expect(cell).toHaveValue("98", { timeout: 20_000 })
    await cell.click()
    await cell.press("Control+a")
    await cell.pressSequentially("184", { delay: 250 })
    await page.waitForTimeout(3_000)
    const values = async () => ((await read(web.request, id)).intraop?.keyEvents?.log ?? []).filter(e => e.type === "vital" && e.spO2 != null).map(e => e.spO2)
    expect(await values()).toEqual([98])
    await cell.press("Tab")
    await expect(page.getByText(/Not saved\./)).toBeVisible()
    await expect(cell).toHaveValue("98")
    await shot(page, "web-vital-refused")
    await cell.click()
    await cell.press("Control+a")
    await cell.pressSequentially("94", { delay: 150 })
    await cell.press("Enter")
    await expect.poll(async () => (await values()).at(-1), { timeout: 20_000 }).toBe(94)
  } finally {
    await web.request.delete(`/api/cases/${id}`, { headers: JSON_HEADERS }).catch(() => {})
    await web.close()
  }
})

test("a conflict asks only about what both sides changed", async ({ browser }) => {
  const web = await contextFor(browser, "hod-a")
  const other = await contextFor(browser, "admin")
  const id = await create(web.request, null)
  const patch = async (data: Record<string, unknown>) => {
    const revision = (await read(other.request, id)).preop.syncRevision
    const response = await other.request.patch(`/api/cases/${id}`, { headers: { ...JSON_HEADERS, "x-lospor-preop-revision": String(revision) }, data: { preop: data } })
    expect(response.status(), await response.text()).toBe(200)
  }
  try {
    const page = await web.newPage()
    await openWeb(page, id, 0)
    const notes = page.locator('textarea[name="teamNotes"]')
    await notes.waitFor({ state: "visible", timeout: 90_000 })
    await page.waitForTimeout(4_000)
    // Elsewhere another field changed: no question, both kept.
    await patch({ weightKg: 82 })
    await notes.fill("Theatre 4")
    await notes.blur()
    await expect.poll(async () => { const p = (await read(web.request, id)).preop; return [p.teamNotes, p.weightKg] }, { timeout: 30_000 }).toEqual(["Theatre 4", 82])
    await expect(page.getByText(/conflicting field/)).toHaveCount(0)
    // The same field on both sides: asked about it alone.
    await patch({ teamNotes: "Theatre 9" })
    await notes.fill("Theatre 5")
    await notes.blur()
    const badge = page.getByText(/conflict/i).first()
    await expect(badge).toBeVisible({ timeout: 30_000 })
    if (!await page.getByText("Theatre 9").isVisible().catch(() => false)) await badge.click()
    await expect(page.getByText("Theatre 9")).toBeVisible({ timeout: 10_000 })
    await shot(page, "web-conflict")
    await expect(page.getByText(/^1 conflicting field/)).toBeVisible()
  } finally {
    await web.request.delete(`/api/cases/${id}`, { headers: JSON_HEADERS }).catch(() => {})
    await web.close()
    await other.close()
  }
})

test("no vitals are copied through an arrest, and copied ones are marked in print", async ({ browser }) => {
  const web = await contextFor(browser, "hod-a")
  const id = await create(web.request, 60)
  try {
    await add(web.request, id, { id: `m-${id}`, type: "vital", ts: minutesAgo(60), systolic: 120, diastolic: 70, heartRate: 72, spO2: 98 })
    await add(web.request, id, { id: `c-${id}`, type: "vital", ts: minutesAgo(55), systolic: 120, diastolic: 70, heartRate: 72, spO2: 98, autoFilled: true })
    await add(web.request, id, { id: `a-${id}`, type: "complication", ts: minutesAgo(50), label: "Cardiac arrest" })
    const page = await web.newPage()
    await openWeb(page, id, 1)
    await page.waitForTimeout(8_000)
    const vitals = ((await read(web.request, id)).intraop?.keyEvents?.log ?? []).filter(e => e.type === "vital")
    expect(vitals.map(e => e.id).sort(), "nothing was filled in after the arrest").toEqual([`c-${id}`, `m-${id}`].sort())
    await shot(page, "web-arrest")
    await page.goto(`/cases/${id}/print`, { waitUntil: "domcontentloaded" })
    await expect(page.getByTestId("record-vitals-copied")).toBeAttached({ timeout: 60_000 })
    await expect(page.locator('[data-testid="record-vitals"] [data-copied]')).toHaveCount(1)
    await expect(page.getByTestId("record-page-1")).toContainText("Ischaemic heart disease")
    await shot(page, "web-print")
  } finally {
    await web.request.delete(`/api/cases/${id}`, { headers: JSON_HEADERS }).catch(() => {})
    await web.close()
  }
})
