import { test, expect } from "@playwright/test"
import { contextFor, JSON_HEADERS } from "./roles"

// The scrolling layout's strip of jump links (10.18.0): the link pressed is the one lit, in the middle of the
// strip, with the section's heading in view, on a low window too. And going on to the chart keeps the operation.

const PREOP = {
  ageYears: 52, sex: "FEMALE" as const, heightCm: 168, weightKg: 70,
  bpSystolic: 132, bpDiastolic: 78, heartRate: 72, respiratoryRate: 14, mallampati: "II" as const, asaScore: "II" as const,
  diagnoses: [{ label: "Cholelithiasis" }], procedures: [{ label: "Cholecystectomy" }],
}

test("a pressed section is lit, centred and has its heading in view, and the operation stays", async ({ browser }) => {
  test.setTimeout(150_000)
  const context = await contextFor(browser, "member-a")
  const page = await context.newPage()
  const api = context.request
  const setLayout = async (sidebar: boolean) => {
    const caseLayout = { sidebar, preop: "scroll", intraop: "scroll", postop: "scroll" }
    const patched = await api.patch("/api/user", { headers: JSON_HEADERS, data: { preferences: { ui: { locale: "en" }, caseLayout } } })
    expect(patched.ok(), await patched.text()).toBe(true)
  }
  await page.addInitScript(() => window.localStorage.setItem("tourCompleted", "1"))
  await setLayout(false)
  const created = await api.post("/api/cases", { headers: JSON_HEADERS, data: { patientNumber: `STRIP-E2E-${Date.now()}`, preop: PREOP } })
  expect(created.status(), await created.text()).toBe(201)
  const { id } = await created.json()
  try {
    for (const height of [640, 900]) {
      await page.setViewportSize({ width: 1000, height })
      await page.goto(`/cases/new?continue=${id}`)
      const strip = page.getByTestId("preop-scroll-strip")
      await expect(strip).toBeVisible({ timeout: 30_000 })
      await page.waitForLoadState("networkidle").catch(() => {})
      const chips = strip.locator("button[data-activity-anchor]")
      const count = await chips.count()
      expect(count).toBeGreaterThan(5)
      for (let index = 0; index < count; index++) {
        const chip = chips.nth(index)
        const anchor = await chip.getAttribute("data-activity-anchor")
        await chip.evaluate(node => (node as HTMLElement).click())
        await expect(async () => {
          const place = await page.evaluate(async ({ anchor }) => {
            const strip = document.querySelector('[data-testid="preop-scroll-strip"]')!
            const chip = strip.querySelector<HTMLElement>(`[data-activity-anchor="${anchor}"]`)!
            const rail = chip.parentElement!
            const before = window.scrollY + rail.scrollLeft
            await new Promise(resolve => setTimeout(resolve, 150))
            const box = chip.getBoundingClientRect(), row = rail.getBoundingClientRect()
            const max = rail.scrollWidth - rail.clientWidth
            const wanted = Math.min(max, Math.max(0, rail.scrollLeft + box.left - row.left - (row.width - box.width) / 2))
            return {
              still: before === window.scrollY + rail.scrollLeft,
              lit: [...strip.querySelectorAll('[aria-current="true"]')].map(node => node.getAttribute("data-activity-anchor")),
              hidden: strip.getBoundingClientRect().bottom - document.getElementById(anchor!)!.getBoundingClientRect().top,
              offCentre: Math.abs(rail.scrollLeft - wanted),
            }
          }, { anchor })
          expect(place.still).toBe(true)
          expect(place.lit, `${anchor} at ${height}`).toEqual([anchor])
          expect(place.hidden, `${anchor} at ${height}`).toBeLessThanOrEqual(0)
          expect(place.offCentre, `${anchor} at ${height}`).toBeLessThan(3)
        }).toPass({ timeout: 8_000 })
      }
      // For a person to look at: STRIP_SHOTS_DIR=<dir>.
      if (process.env.STRIP_SHOTS_DIR) {
        await chips.nth(4).evaluate(node => (node as HTMLElement).click())
        await page.waitForTimeout(1200)
        await page.screenshot({ path: `${process.env.STRIP_SHOTS_DIR}/strip-${height}.png` })
      }
    }
    // Moved by hand, the strip follows the page again.
    await page.mouse.move(500, 600)
    await page.mouse.wheel(0, -20_000)
    await expect(page.getByTestId("preop-scroll-strip").locator('[aria-current="true"]')).toHaveAttribute("data-activity-anchor", "preop-sec-demographics")

    await page.locator("main button[type=submit], form button[type=submit]").last().click()
    // With the preoperative summary switched on, it comes between the form and the chart.
    const start = page.getByText("Start intraop", { exact: true })
    await expect(page.locator("#intraop-sec-chart").or(start).first()).toBeVisible({ timeout: 30_000 })
    if (await start.isVisible()) await start.click()
    await expect(page.locator("#intraop-sec-chart")).toBeVisible({ timeout: 30_000 })
    const saved = await (await api.get(`/api/cases/${id}`)).json()
    expect(JSON.stringify(saved.preop ?? saved.case?.preop)).toContain("Cholecystectomy")
  } finally {
    await setLayout(true).catch(() => {})
    await api.delete(`/api/cases/${id}`, { headers: JSON_HEADERS })
    await context.close()
  }
})
