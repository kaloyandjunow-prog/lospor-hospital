import { test, expect, type Page } from "@playwright/test"
import { contextFor, JSON_HEADERS, BASE_URL } from "./roles"
import { withPreopSummary } from "./theatres-setup"

/**
 * The case record and the preop summary are written as paper. On a dark screen they are dark like every other page;
 * printed they are light, from whichever page and theme they are printed (10.18.0).
 */
const PREOP = {
  ageYears: 66, sex: "FEMALE" as const, heightCm: 160, weightKg: 74,
  allergies: true, allergyDetails: [{ label: "Penicillin" }],
  diagnoses: [{ label: "Inguinal hernia" }], procedures: [{ label: "Open hernia repair" }], asaScore: "II" as const,
}

/** Perceived lightness, 0 to 1, of an element's own background and words. */
const lightness = (page: Page, selector: string) => page.locator(selector).first().evaluate(element => {
  const of = (colour: string) => {
    const context = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d")!
    context.fillStyle = colour
    context.fillRect(0, 0, 1, 1)
    const [r, g, b] = context.getImageData(0, 0, 1, 1).data
    return (0.2126 * r! + 0.7152 * g! + 0.0722 * b!) / 255
  }
  const style = getComputedStyle(element)
  return { ground: of(style.backgroundColor), words: of(style.color) }
})

/** Every box of the sheet that is still light. */
const lightPatches = (page: Page, root: string) => page.locator(root).first().evaluate(element =>
  [element, ...element.querySelectorAll("*")].filter(node => {
    const colour = getComputedStyle(node).backgroundColor.match(/[\d.]+/g)?.map(Number)
    return getComputedStyle(node).backgroundColor.startsWith("rgb") && colour && (colour[3] ?? 1) > 0.5 && Math.min(colour[0]!, colour[1]!, colour[2]!) > 190
  }).map(node => node.className.toString()))

test("the case sheets are dark on a dark screen and light on paper", async ({ browser }) => {
  test.setTimeout(120_000)
  const context = await contextFor(browser, "member-a")
  await context.addCookies([{ name: "theme", value: "dark", url: BASE_URL }])
  const page = await context.newPage()
  const restore = await withPreopSummary()
  const now = Date.now()
  const created = await context.request.post("/api/cases", { headers: JSON_HEADERS, data: { patientNumber: `SHEET-E2E-${Date.now()}`, preop: PREOP } })
  expect(created.status(), await created.text()).toBe(201)
  const { id } = await created.json()
  try {
    const at = (minutes: number) => new Date(now - minutes * 60_000).toISOString()
    for (const event of [
      { id: `ev-a-${now}`, type: "vital", ts: at(30), systolic: 120, diastolic: 75, heartRate: 70 },
      { id: `ev-b-${now}`, type: "vital", ts: at(20), systolic: 112, diastolic: 70, heartRate: 66 },
      { id: `ev-c-${now}`, type: "drug", ts: at(25), name: "Bupivacaine", dose: "2", unit: "mL", concentration: "0.5%", drugRoute: "IT" },
    ]) {
      const posted = await context.request.post(`/api/cases/${id}/events`, { headers: JSON_HEADERS, data: event })
      expect(posted.ok(), await posted.text()).toBe(true)
    }

    for (const [name, path, root] of [["record", `/cases/${id}`, ".record-root"], ["preop", `/cases/${id}/preop-summary`, ".case-sheet"]] as const) {
      await page.emulateMedia({ media: "screen" })
      await page.goto(path)
      await expect(page.locator(root).first()).toBeVisible({ timeout: 30_000 })
      const sheet = name === "record" ? ".rec-sheet" : ".case-sheet"
      expect((await lightness(page, sheet)).ground).toBeLessThan(0.2)
      expect((await lightness(page, sheet)).words).toBeGreaterThan(0.7)
      expect(await lightPatches(page, root)).toEqual([])
      if (process.env.SHEET_SHOTS) await page.screenshot({ path: `${process.env.SHEET_SHOTS}/${name}-screen.png`, fullPage: true })
      if (name === "record") expect(await page.locator("[data-testid=record-timetable], [data-testid=record-page-timetable]").first().textContent()).toContain("2 mL 0.5%")

      await page.emulateMedia({ media: "print" })
      expect((await lightness(page, sheet)).ground).toBeGreaterThan(0.95)
      expect((await lightness(page, sheet)).words).toBeLessThan(0.2)
      if (process.env.SHEET_SHOTS) await page.screenshot({ path: `${process.env.SHEET_SHOTS}/${name}-print.png`, fullPage: true })
    }
  } finally {
    await context.request.delete(`/api/cases/${id}`, { headers: JSON_HEADERS }).catch(() => {})
    await context.close()
    await restore()
  }
})
