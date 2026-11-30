import { test, expect, type Page } from "@playwright/test"

/**
 * 10.9.0, through a browser: a time is typed on the wheels with the keyboard (no box above them), and a case that has ended can
 * still be charted. The rules are
 * tested in Core and in the components; this fails when the screen goes dead.
 */

const ORIGIN = "http://localhost:3000"
test.describe.configure({ timeout: 60_000 })

const created: string[] = []
test.afterEach(async ({ page }) => {
  await page.goto("about:blank")
  for (const id of created.splice(0)) await page.request.delete(`/api/cases/${id}`, { headers: { Origin: ORIGIN } })
})

/** A case that began 40 minutes ago, with Sevoflurane given and stopped 25 minutes ago. */
async function seedCase(page: Page, opts: { ended?: boolean } = {}) {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone
  const now = Date.now()
  const at = (min: number) => new Date(now + min * 60_000).toISOString()
  const startedAt = new Date(now - 40 * 60_000)
  const local = new Intl.DateTimeFormat("en-GB", { timeZone: zone, hour: "2-digit", minute: "2-digit", hour12: false }).format(startedAt)
  const headers = { Origin: ORIGIN, "Content-Type": "application/json" }
  const create = await page.request.post("/api/cases", { headers, data: {
    // The Hospital opens a case with the hospital's own patient number.
    patientNumber: `WHEEL-LANE-E2E-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
    preop: { ageYears: 41, sex: "MALE", heightCm: 178, weightKg: 82, clinicalMode: "ADULT" },
    intraop: { startTime: local, startedAt: startedAt.toISOString(), timezone: zone, techniques: ["GENERAL_INHALATION"], },
  } })
  expect(create.ok(), `create failed: ${create.status()}`).toBeTruthy()
  const { id } = await create.json() as { id: string }
  created.push(id)
  const post = async (data: Record<string, unknown>) => {
    const response = await page.request.post(`/api/cases/${id}/events`, { headers, data })
    expect(response.ok(), `event failed: ${response.status()} ${await response.text()}`).toBeTruthy()
  }
  await post({ type: "agent_start", ts: at(-35), name: "Sevoflurane", value: "2", agentMode: "concurrent" })
  await post({ type: "agent_stop", ts: at(-25), name: "Sevoflurane" })
  // A case that has ended, as the End button leaves it.
  if (opts.ended) {
    const endLocal = new Intl.DateTimeFormat("en-GB", { timeZone: zone, hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(at(-5)))
    const ended = await page.request.patch(`/api/cases/${id}`, { headers, data: { intraop: { endedAt: at(-5), endTime: endLocal } } })
    expect(ended.ok(), `end failed: ${ended.status()}`).toBeTruthy()
  }
  return { id, post, at }
}

async function openChart(page: Page, id: string) {
  await page.goto(`/cases/new?continue=${id}&step=1`, { waitUntil: "domcontentloaded" })
  await expect(page).not.toHaveURL(/\/login/)
  const tab = page.getByRole("tab", { name: "Chart" })
  if (await tab.waitFor({ state: "visible", timeout: 5_000 }).then(() => true, () => false)) await tab.click()
  const chart = page.locator('[data-tour="intraop-timetable"]')
  await expect(chart).toBeVisible({ timeout: 30_000 })
  return chart
}

test.describe("a time typed on the wheels", () => {
  test("has no box to type in; digits on the keyboard turn the wheels, 2243 to 22:43", async ({ page }) => {
    // The end chip is there once the case has an end.
    const { id } = await seedCase(page, { ended: true })
    await page.goto(`/cases/new?continue=${id}&step=1`, { waitUntil: "domcontentloaded" })
    const chip = page.getByTestId("intraop-end-time")
    await chip.waitFor({ state: "visible", timeout: 30_000 })
    await chip.click()
    const wheel = page.getByTestId("time-wheel")
    await expect(wheel).toBeVisible()
    await expect(page.getByTestId("time-wheel-typed")).toHaveCount(0)
    await expect(wheel).toBeFocused()
    await page.keyboard.type("2243")
    const selected = (testId: string) => page.getByTestId(testId).locator('[role="option"][aria-selected="true"]')
    await expect(selected("time-wheel-hours")).toHaveText("22")
    await expect(selected("time-wheel-minutes")).toHaveText("43")
    // Backspace takes the last digit back (224), and the next digit completes a time again (2245).
    await page.keyboard.press("Backspace")
    await page.keyboard.type("5")
    await expect(selected("time-wheel-minutes")).toHaveText("45")
  })
})

test.describe("a case that has ended", () => {
  test("can still be charted: an entry between its start and its end is accepted", async ({ page }) => {
    const { id, post, at } = await seedCase(page, { ended: true })
    await post({ type: "agent_start", ts: at(-20), name: "Desflurane", value: "5", agentMode: "concurrent" })
    const chart = await openChart(page, id)
    await expect(chart).toBeVisible()
    // The chart is not locked: the lane still takes a click.
    await expect(chart.locator("[data-agent-cell]").first()).toBeVisible()
  })

  test("refuses an entry before the case began, with its reason, rather than moving it", async ({ page }) => {
    const { id, at } = await seedCase(page, { ended: true })
    const response = await page.request.post(`/api/cases/${id}/events`, {
      headers: { Origin: ORIGIN, "Content-Type": "application/json" },
      data: { type: "agent_start", ts: at(-120), name: "Desflurane", value: "5", agentMode: "concurrent" },
    })
    expect(response.status()).toBe(400)
    expect(await response.text()).toContain("BEFORE_CASE_START")
  })
})
