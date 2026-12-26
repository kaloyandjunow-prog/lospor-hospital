import { test, expect, type Page } from "@playwright/test"
import { contextFor, JSON_HEADERS } from "./roles"
import { E2E_MEMBER_A_EMAIL } from "./credentials"
import { openPhone, phonePreopPath } from "./pwa"

// In Bulgarian, a chosen operation stays Bulgarian after "Continue" on the phone, and in a case saved
// before 10.18.0, when "Continue" dropped its names. The diagnosis search needs the ICD-10 table filled
// (lospor-api/scripts/seed-icd10-from-bundle.ts) and is checked on the web when it is.
test.describe.configure({ timeout: 240_000 })

const GROUP = "Артропластика на тазобедрената става"
const OPERATION = "Замяна на лява тазобедрена става"
const DROPPED = {
  label: GROUP, code: "0SRS019", system: "ICD-10-PCS", group: "Hip arthroplasty", domain: "Medical and Surgical",
  description: "Replacement of Left Hip Joint", sub: `0SRS019 · ${OPERATION}`,
}
const CHOSEN = { ...DROPPED, labelEn: "Hip arthroplasty", labelBg: GROUP, descriptionBg: OPERATION }
const PREOP = {
  ageYears: 71, sex: "MALE", heightCm: 175, weightKg: 80, clinicalMode: "ADULT",
  bpSystolic: 132, bpDiastolic: 78, heartRate: 72, respiratoryRate: 14, mallampati: "II", asaScore: "II",
  diagnoses: [{ label: "Счупване на бедрената шийка", code: "S72.0" }],
}
const shot = (page: Page, name: string) => process.env.E2E_SHOTS ? page.screenshot({ path: `${process.env.E2E_SHOTS}/${name}.png` }) : undefined

test("an operation chosen in Bulgarian stays Bulgarian on both apps", async ({ browser }) => {
  const web = await contextFor(browser, "member-a")
  const { context, page: phone } = await openPhone(browser, E2E_MEMBER_A_EMAIL)
  await web.request.patch("/api/user", { headers: JSON_HEADERS, data: { preferences: { ui: { locale: "bg" } } } })
  const ids: string[] = []
  const create = async (procedure: object) => {
    const response = await web.request.post("/api/cases", { headers: JSON_HEADERS, data: { preop: { ...PREOP, procedures: [procedure] } } })
    expect(response.status(), await response.text()).toBe(201)
    const { id } = await response.json() as { id: string }
    ids.push(id)
    return id
  }
  const preop = async (id: string) => (await (await web.request.get(`/api/cases/${id}`)).json() as { preop: { plannedProcedure: string; proceduresJson: Record<string, unknown>[] } }).preop
  const line = `${GROUP}: ${OPERATION} [0SRS019]`
  try {
    phone.on("dialog", dialog => void dialog.accept())
    const id = await create(CHOSEN)
    await phone.goto(phonePreopPath(id))
    await phone.getByText("Детайли на случая", { exact: true }).first().click({ timeout: 40_000 })
    await expect(phone.getByText(`0SRS019 · ${OPERATION}`).first()).toBeVisible({ timeout: 40_000 })
    const saved = phone.waitForResponse(response => response.request().method() === "PATCH" && response.url().includes(`/cases/${id}`))
    await phone.getByText("Продължи към интраоперативно", { exact: true }).click()
    expect((await saved).ok()).toBe(true)
    await phone.waitForURL(/\/cases\/intraop\//)
    expect((await preop(id)).proceduresJson[0]).toMatchObject(CHOSEN)
    expect((await preop(id)).plannedProcedure).toBe(line)
    await shot(phone, "phone-intraop")

    const older = await create(DROPPED)
    expect((await preop(older)).plannedProcedure).toBe(line)
    for (const [name, caseId] of [["new", id], ["older", older]]) {
      await phone.goto(`/cases/postop/${caseId}`)
      await expect(phone.getByText(`0SRS019 · ${OPERATION}`).first()).toBeVisible({ timeout: 40_000 })
      await expect(phone.locator("body")).not.toContainText("Hip arthroplasty")
      await phone.getByText(`0SRS019 · ${OPERATION}`).first().scrollIntoViewIfNeeded()
      await shot(phone, `phone-postop-${name}`)
    }
    const page = await web.newPage()
    await page.addInitScript(() => window.localStorage.setItem("tourCompleted", "1"))
    await page.goto("/dashboard", { waitUntil: "domcontentloaded" })
    await expect(page.getByText(line).first()).toBeVisible({ timeout: 60_000 })
    await expect(page.locator("body")).not.toContainText("Hip arthroplasty")
    await shot(page, "web-dashboard")

    const found = async (q: string) => await (await web.request.get(`/api/search/icd10?locale=bg&q=${encodeURIComponent(q)}`)).json() as { code: string; display: string }[]
    if ((await found("R57.0")).length > 0) {
      expect((await found("септичен шок"))[0]).toMatchObject({ display: "R57.2 - Септичен шок" })
      const glaucoma = await found("глаукома")
      expect(glaucoma.length).toBeGreaterThan(3)
      expect(glaucoma.filter(row => row.code.includes("-"))).toEqual([])
      await page.goto(`/cases/new?continue=${older}&step=0`, { waitUntil: "domcontentloaded" })
      const box = page.locator("#preop-sec-case input[type=text], #preop-sec-case input:not([type])").first()
      await box.click({ timeout: 60_000 })
      await box.pressSequentially("септичен")
      await expect(page.getByText(/Септичен шок/).first()).toBeVisible({ timeout: 20_000 })
      await shot(page, "web-diagnosis")
    }
  } finally {
    await web.request.patch("/api/user", { headers: JSON_HEADERS, data: { preferences: { ui: { locale: "en" } } } })
    for (const id of ids) await web.request.delete(`/api/cases/${id}`, { headers: JSON_HEADERS }).catch(() => {})
    await context.close()
    await web.close()
  }
})
