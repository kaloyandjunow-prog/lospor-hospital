import { test, expect, type APIRequestContext, type Browser, type Page } from "@playwright/test"
import { contextFor, JSON_HEADERS } from "./roles"
import { E2E_HOD_A_EMAIL } from "./credentials"
import { openPhone, openPhoneIntraop } from "./pwa"

/** One case changed on two devices at once (10.21.1): what each side entered stays, and the same field is asked about. */
test.describe.configure({ timeout: 120_000 })

type Section = "intraop" | "postop"
type Body = Record<Section, (Record<string, unknown> & { syncRevision?: number }) | null> & { notes?: string | null }
const read = async (request: APIRequestContext, id: string) => await (await request.get(`/api/cases/${id}`)).json() as Body
const intraop = async (request: APIRequestContext, id: string) => (await read(request, id)).intraop ?? {}

/** The other device: it saves what it read, as an app does. */
async function elsewhere(request: APIRequestContext, id: string, section: Section, data: Record<string, unknown>) {
  const revision = (await read(request, id))[section]?.syncRevision
  const response = await request.patch(`/api/cases/${id}`, {
    headers: { ...JSON_HEADERS, ...(revision == null ? {} : { [`x-lospor-${section}-revision`]: String(revision) }) }, data: { [section]: data },
  })
  expect(response.status(), await response.text()).toBe(200)
}
const shot = (page: Page, name: string) => process.env.E2E_SHOTS ? page.screenshot({ path: `${process.env.E2E_SHOTS}/${name}.png` }) : undefined

async function runningCase(browser: Browser) {
  const doctor = await contextFor(browser, "hod-a")
  await doctor.request.patch("/api/user", { headers: JSON_HEADERS, data: { preferences: { ui: { locale: "bg" } } } })
  const created = await doctor.request.post("/api/cases", {
    headers: JSON_HEADERS,
    data: {
      clinicalMode: "ADULT",
      preop: { ageYears: 78, ageValue: 78, ageUnit: "YEARS", sex: "MALE", heightCm: 172, weightKg: 94, asaScore: "III", clinicalMode: "ADULT", diagnoses: [{ label: "Colon cancer" }] },
      intraop: { startedAt: new Date(Date.now() - 40 * 60_000).toISOString(), timezone: "Europe/Sofia", techniques: ["GENERAL_TIVA"], nbpMonitor: true, ecg: true },
    },
  })
  expect(created.status(), await created.text()).toBe(201)
  return { doctor, request: doctor.request, id: (await created.json() as { id: string }).id }
}
async function phoneOn(browser: Browser, request: APIRequestContext, id: string, tab: string) {
  const phone = await openPhone(browser, E2E_HOD_A_EMAIL)
  // Opening the phone signs in with English; the screens below are read in Bulgarian.
  await request.patch("/api/user", { headers: JSON_HEADERS, data: { preferences: { ui: { locale: "bg" } } } })
  await openPhoneIntraop(phone.page, id, "bg", "calm")
  await phone.page.getByText(tab, { exact: true }).first().click({ force: true })
  // The screen has read the case; the other device changes it from here on.
  await phone.page.waitForTimeout(1_500)
  return phone
}
/** Opens the box; the value is then one tap, made at once, before this screen has read the other device's. */
async function enterBloodLoss(page: Page, value: string) {
  await page.getByTestId("fluid-losses-toggle").click()
  await page.getByTestId("fluid-edit-blood-loss").click()
  return async () => { await page.getByTestId("fluid-blood-loss-editor").getByText(value, { exact: true }).first().click() }
}

test("the phone keeps the airway notes written elsewhere when it saves the ventilation", async ({ browser }) => {
  const { doctor, request, id } = await runningCase(browser)
  const { context, page } = await phoneOn(browser, request, id, "Дих. пътища")
  await elsewhere(request, id, "intraop", { airwayNotes: "труден достъп до устата", airwayTools: ["VIDEO_LARY"] })
  await page.getByText(/^Спонтанн/).first().click()
  await expect.poll(async () => (await intraop(request, id)).ventilationModes, { timeout: 15_000 }).toHaveLength(1)
  expect(await intraop(request, id)).toMatchObject({ airwayNotes: "труден достъп до устата", airwayTools: ["VIDEO_LARY"] })
  await expect(page.getByTestId("section-conflict")).toHaveCount(0)
  await context.close(); await doctor.close()
})

test("both positions stay, one from each device", async ({ browser }) => {
  const { doctor, request, id } = await runningCase(browser)
  const { context, page } = await phoneOn(browser, request, id, "Позиция")
  await elsewhere(request, id, "intraop", { positions: ["SUPINE"] })
  await page.getByText("Седяща позиция", { exact: true }).first().click()
  await expect.poll(async () => [...(await intraop(request, id)).positions as string[]].sort(), { timeout: 15_000 }).toEqual(["SITTING", "SUPINE"])
  await context.close(); await doctor.close()
})

for (const [button, kept] of [["section-conflict-keep", 300], ["section-conflict-replace", 250]] as const) {
  test(`blood loss changed on both is asked about on the phone: ${button}`, async ({ browser }) => {
    const { doctor, request, id } = await runningCase(browser)
    const { context, page } = await phoneOn(browser, request, id, "Течности")
    const enter = await enterBloodLoss(page, "250")
    await elsewhere(request, id, "intraop", { bloodLossMl: 300, urineMl: 200 })
    await enter()
    await expect(page.getByTestId("section-conflict")).toBeVisible({ timeout: 15_000 })
    await expect(page.getByTestId("section-conflict-message")).toContainText("300")
    await shot(page, `two-devices-${button}`)
    expect((await intraop(request, id)).bloodLossMl).toBe(300)
    await page.getByTestId(button).click()
    await expect.poll(async () => (await intraop(request, id)).bloodLossMl, { timeout: 15_000 }).toBe(kept)
    await page.waitForTimeout(4_000)
    // Asked once; the diuresis of the other device stays, and is taken in here.
    await expect(page.getByTestId("section-conflict")).toHaveCount(0)
    expect(await intraop(request, id)).toMatchObject({ bloodLossMl: kept, urineMl: 200 })
    await expect(page.getByTestId("fluid-blood-loss-editor")).toContainText(String(kept))
    await shot(page, `two-devices-after-${kept}`)
    await context.close(); await doctor.close()
  })
}

test("a change made on the phone without a connection does not undo what came in meanwhile", async ({ browser }) => {
  const { doctor, request, id } = await runningCase(browser)
  const { context, page } = await phoneOn(browser, request, id, "Дих. пътища")
  await context.setOffline(true)
  await page.getByText(/^Спонтанн/).first().click()
  await page.waitForTimeout(2_000)
  await elsewhere(request, id, "intraop", { airwayNotes: "труден достъп до устата", airwayTools: ["VIDEO_LARY"] })
  await context.setOffline(false)
  await expect.poll(async () => (await intraop(request, id)).ventilationModes, { timeout: 60_000 }).toHaveLength(1)
  expect(await intraop(request, id)).toMatchObject({ airwayNotes: "труден достъп до устата", airwayTools: ["VIDEO_LARY"] })
  await context.close(); await doctor.close()
})

test("the web's postop form shows what came in after its own save", async ({ browser }) => {
  const { doctor, request, id } = await runningCase(browser)
  const page = await doctor.newPage()
  await page.addInitScript(() => localStorage.setItem("tourCompleted", "1"))
  await page.goto(`/cases/new?continue=${id}&step=2`)
  const ward = page.getByText("Отделение", { exact: true }).first()
  await ward.waitFor({ timeout: 40_000 })
  await page.waitForTimeout(3_000)
  await elsewhere(request, id, "postop", { recoveryHeartRate: 88 })
  await ward.click()
  await expect.poll(async () => (await read(request, id)).postop, { timeout: 20_000 }).toMatchObject({ disposition: "WARD", recoveryHeartRate: 88 })
  await expect.poll(() => page.evaluate(() => Array.from(document.querySelectorAll("input")).some(input => input.value === "88")), { timeout: 30_000 }).toBe(true)
  await doctor.close()
})

test("the web asks about the field both changed, and saves the answer without asking again", async ({ browser }) => {
  const { doctor, request, id } = await runningCase(browser)
  await elsewhere(request, id, "postop", { recoveryHeartRate: 70 })
  const page = await doctor.newPage()
  await page.addInitScript(() => localStorage.setItem("tourCompleted", "1"))
  await page.goto(`/cases/new?continue=${id}&step=2`)
  const pulse = page.locator("div.space-y-2").filter({ has: page.getByText("Пулс (уд./min)", { exact: true }) }).last().locator("input").first()
  await expect(pulse).toHaveValue("70", { timeout: 40_000 })
  await page.waitForTimeout(3_000)
  await elsewhere(request, id, "postop", { recoveryHeartRate: 88 })
  await pulse.fill("95")
  const dialog = page.getByRole("dialog")
  await expect(dialog).toBeVisible({ timeout: 20_000 })
  await expect(dialog).toContainText("88")
  await shot(page, "two-devices-web")
  await dialog.getByRole("button", { name: /88/ }).click()
  await dialog.getByRole("button", { name: "Запази решената версия" }).click()
  await expect(pulse).toHaveValue("88", { timeout: 15_000 })
  await page.waitForTimeout(5_000)
  await expect(dialog).toHaveCount(0)
  expect((await read(request, id)).postop?.recoveryHeartRate).toBe(88)
  await doctor.close()
})

test("the case's notes keep what was added on both", async ({ browser }) => {
  const { doctor, request, id } = await runningCase(browser)
  const page = await doctor.newPage()
  await page.goto(`/cases/${id}`)
  await page.getByRole("button", { name: /Бележки/ }).first().click({ timeout: 40_000 })
  await page.waitForTimeout(1_500)
  expect((await request.patch(`/api/cases/${id}`, { headers: JSON_HEADERS, data: { notes: "от телефона" } })).ok()).toBe(true)
  await page.locator("textarea:visible").first().fill("от уеба")
  await expect.poll(async () => (await read(request, id)).notes, { timeout: 15_000 }).toBe("от телефона\nот уеба")
  await doctor.close()
})
