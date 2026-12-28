import { describe, expect, it } from "vitest"
import { projectIntraopEvents, rebuildIntraopActiveState, reverseProjectIntraop } from "./intraop-engine"
import { intraopItemRef, validateIntraopTimeline } from "./intraop-commands"
import { fluidBolusVolumes, hangingBagOf } from "./intraop-fluids"
import { FLUID_CATALOG } from "./catalog/intraop-fluids"
import { intraopPointMenu } from "./intraop-menu"
import { intraopMoveEvent } from "./intraop-edits"
import { calculateDeliveredFluidTotals, calculateFluidTotals, fluidProductTotals, fluidStampAfterTotal, setFluidTotal, totalFluidsInMl } from "./intraop-totals"
import { timetableEditToEventOps } from "./intraop-timetable-edit"
import { parseLegacyKeyEvents, parseLogEvents, type LogEvent } from "./intraop-types"

const start = new Date("2026-12-27T08:00:00.000Z")
const at = (minutes: number) => new Date(start.getTime() + minutes * 60_000).toISOString()
const ringerRate: LogEvent = { id: "r", ts: at(0), type: "fluid_start", fluidId: "fr", name: "Ringer", category: "Crystalloids", fluidEntryMode: "RATE", rate: "100", unit: "mL/h" }
const bolus = (id: string, minutes: number, ml: number, extra: Partial<LogEvent> = {}): LogEvent => ({
  id, ts: at(minutes), type: "fluid_start", fluidId: `f-${id}`, name: "Ringer", category: "Crystalloids", fluidEntryMode: "VOLUME", bagVolumeMl: ml, volume: String(ml), bolus: true, ...extra,
})
const bag = (id: string, minutes: number, name: string, category: string, ml: number): LogEvent => ({
  id, ts: at(minutes), type: "fluid_start", fluidId: `f-${id}`, name, category, fluidEntryMode: "VOLUME", bagVolumeMl: ml, volume: String(ml),
})
const chart = (log: LogEvent[], minutes: number) => projectIntraopEvents(log, { start, openThrough: at(minutes) })
const live = (log: LogEvent[], minutes: number) => {
  const timetable = chart(log, minutes)
  const delivered = calculateDeliveredFluidTotals(timetable.fluids, at(minutes), [], null, timetable.fluidTotals)
  // What the server stores and what the screens show are the same number.
  expect(calculateFluidTotals(timetable.fluids as never, [], at(minutes), null, timetable.fluidTotals)).toEqual(delivered)
  return delivered
}
const byHand = (log: LogEvent[], name: string, category: string, ml: number | null, minutes: number, id = `t-${name}`) =>
  setFluidTotal(log, { name, category }, ml, at(minutes), at(minutes), () => id)

describe("a fluid bolus", () => {
  it("adds to a fluid running at a rate and leaves the rate as it is", () => {
    const log = [ringerRate, bolus("b", 30, 250)]
    expect(live(log, 60).crystalloids).toBe(350)
    expect(live(log, 120).crystalloids).toBe(450)
    expect(rebuildIntraopActiveState(log).fluids.map(item => item.fluidId)).toEqual(["fr"])
  })

  it("is an entry of its own: nothing to stop, and it can be moved", () => {
    const log = [bolus("b", 30, 100)]
    expect(intraopItemRef(log[0]!)).toBeNull()
    expect(intraopPointMenu(log[0]!, {})).toEqual(["edit", "move", "delete"])
    expect(validateIntraopTimeline(log, { now: at(60), startedAt: start })).toEqual([])
    const moved = intraopMoveEvent(log, "b", at(10), { now: at(60), startedAt: start })
    expect(moved.ok && moved.events[0]!.ts).toBe(at(10))
    expect(chart(log, 60).fluids[0]).toMatchObject({ bolus: true, stopped: true, startCol: 6, endCol: 6, volume: "100" })
  })

  it("from the bag already hanging is shown and not counted twice", () => {
    const log = [bag("bag", 0, "Ringer", "Crystalloids", 500), bolus("b", 30, 100, { fromRunningBag: true })]
    expect(live(log, 60).crystalloids).toBe(500)
    expect(live([log[0]!, bolus("b", 30, 100)], 60).crystalloids).toBe(600)
  })

  it("counts for nothing while it is planned", () => {
    expect(live([bolus("b", 90, 100)], 60).crystalloids).toBe(0)
  })

  it("survives storing, reading back and the chart editor", () => {
    const log = parseLogEvents([bolus("b", 30, 100, { fromRunningBag: true }), ...byHand([], "Ringer", "Crystalloids", 750, 40)])
    expect(log).toHaveLength(2)
    const before = chart(log, 60)
    expect(parseLegacyKeyEvents(JSON.parse(JSON.stringify(before)))).toMatchObject({ fluids: [{ bolus: true, fromRunningBag: true }], fluidTotals: [{ volumeMl: 750 }] })
    const rebuilt = reverseProjectIntraop(before, start)
    expect(rebuilt.map(event => event.type)).toEqual(["fluid_start", "fluid_total"])
    let n = 0
    const edit = (after: typeof before) => timetableEditToEventOps({ log, before, after, chartStart: start, now: at(60), newId: () => `n${++n}` })
    expect(edit(before)).toEqual({ add: [], update: [], remove: [] })
    const resized = edit({ ...before, fluids: before.fluids.map(item => ({ ...item, bagVolumeMl: 200, volume: "200", startCol: 2, endCol: 2 })) })
    expect(resized.add).toEqual([])
    expect(resized.update).toMatchObject([{ id: "b", bagVolumeMl: 200, ts: at(10), bolus: true }])
    expect(edit({ ...before, fluidTotals: [] }).remove).toEqual([log[1]!.id])
  })
})

describe("a total entered by hand", () => {
  // The example agreed with the clinician: 750 + 500 + 300 + 100 = 1650 mL.
  const four = [bag("a", 0, "Ringer", "Crystalloids", 500), bag("g", 5, "Gelatin", "Colloids", 500), bag("p", 10, "PRBC", "Blood products", 280), bag("m", 15, "Mannitol 20%", "Other", 100)]

  it("corrects each fluid on its own and recalculates the balance", () => {
    expect(totalFluidsInMl(live(four, 60))).toBe(1380)
    const log = byHand(byHand(four, "Ringer", "Crystalloids", 750, 50), "PRBC", "Blood products", 300, 50)
    expect(live(log, 60)).toEqual({ crystalloids: 750, colloids: 500, blood: 300, infusions: 100 })
    expect(totalFluidsInMl(live(log, 60))).toBe(1650)
  })

  it("replaces boluses already charted and adds what comes after", () => {
    const log = byHand([ringerRate, bolus("b", 30, 250)], "Ringer", "Crystalloids", 500, 60)
    expect(live(log, 60).crystalloids).toBe(500)
    expect(live(log, 120).crystalloids).toBe(600)
    expect(live([...log, bolus("c", 90, 100)], 120).crystalloids).toBe(700)
  })

  it("is one row for two bags of the same fluid", () => {
    const log = byHand([bag("a", 0, "Ringer", "Crystalloids", 500), bag("b", 30, "Ringer", "Crystalloids", 500)], "Ringer", "Crystalloids", 800, 60)
    const rows = fluidProductTotals(chart(log, 60), at(60))
    expect(rows).toMatchObject([{ name: "Ringer", calculatedMl: 1000, manualMl: 800, countedMl: 800 }])
  })

  it("a bag stopped short after the total takes nothing from it", () => {
    const log = [...byHand([bag("a", 0, "Ringer", "Crystalloids", 500)], "Ringer", "Crystalloids", 750, 30),
      { id: "e", ts: at(60), type: "fluid_end", fluidId: "f-a", administeredVolumeMl: 300 } as LogEvent]
    expect(live(log, 60).crystalloids).toBe(750)
  })

  it("entered again replaces the first, and cleared goes back to the calculation", () => {
    const once = byHand(four, "Ringer", "Crystalloids", 750, 50, "t1")
    const twice = byHand(once, "Ringer", "Crystalloids", 650, 50, "t2")
    expect(twice.filter(event => event.type === "fluid_total").map(event => event.id)).toEqual(["t2"])
    expect(live(twice, 60).crystalloids).toBe(650)
    expect(live(byHand(twice, "Ringer", "Crystalloids", null, 50), 60).crystalloids).toBe(500)
    expect(live(byHand(four, "Ringer", "Crystalloids", 0, 50), 60).crystalloids).toBe(0)
  })
})

describe("a fluid charted in the minute of a total by hand", () => {
  it("counts on top of it, on the web as on the phone", () => {
    const log: LogEvent[] = [...byHand([ringerRate], "Ringer", "Crystalloids", 500, 60).map(event => event.type === "fluid_total" ? { ...event, ts: "2026-12-27T09:00:40.000Z" } : event)]
    const before = chart(log, 61)
    const given = { id: "new", name: "Ringer", category: "Crystalloids", color: "#06b6d4", volume: "100", bagVolumeMl: 100, fluidEntryMode: "VOLUME" as const, startCol: 12, endCol: 12, bolus: true as const, stopped: true as const }
    const ops = timetableEditToEventOps({ log, before, after: { ...before, fluids: [...before.fluids, given] }, chartStart: start, now: "2026-12-27T09:00:50.000Z", newId: () => "n1" })
    expect(ops.add).toMatchObject([{ bolus: true, ts: "2026-12-27T09:00:40.001Z" }])
    expect(fluidStampAfterTotal(log, { name: "Gelatin" }, at(60))).toBe(at(60))
    expect(fluidStampAfterTotal(log, { name: "Ringer" }, at(59))).toBe(at(59))
  })
})

describe("the quick volumes of a bolus", () => {
  const ringer = { name: "Ringer", category: "Crystalloids" }
  it("are 50, 100 and 250 mL for an adult and by weight for a child", () => {
    expect(fluidBolusVolumes({ ...ringer, clinicalMode: "ADULT" }).map(item => item.volumeMl)).toEqual([50, 100, 250])
    expect(fluidBolusVolumes({ ...ringer, clinicalMode: "PEDIATRIC", weightKg: 14 })).toEqual([{ volumeMl: 70, mlPerKg: 5 }, { volumeMl: 140, mlPerKg: 10 }, { volumeMl: 280, mlPerKg: 20 }])
    expect(fluidBolusVolumes({ ...ringer, clinicalMode: "PEDIATRIC", weightKg: 3.2 }).map(item => item.volumeMl)).toEqual([16, 32, 64])
    expect(fluidBolusVolumes({ ...ringer, clinicalMode: "PEDIATRIC", weightKg: 80 }).map(item => item.volumeMl)).toEqual([400, 800, 1000])
    expect(fluidBolusVolumes({ ...ringer, clinicalMode: "PEDIATRIC" })).toEqual([])
  })

  it("are not offered for a fluid they would be a mistake for", () => {
    const offered = FLUID_CATALOG.filter(fluid => fluidBolusVolumes({ name: fluid.name, category: fluid.category, clinicalMode: "ADULT" }).length > 0).map(fluid => fluid.name)
    for (const name of offered) expect(name).not.toMatch(/mannitol|lipid|glucose|dextrose|albumin (20|25)/i)
    expect(fluidBolusVolumes({ name: "Saline", concentration: "3%", category: "Crystalloids", clinicalMode: "PEDIATRIC", weightKg: 14 })).toEqual([])
    expect(offered).toMatchInlineSnapshot(`
      [
        "HES",
        "Gelatin 4%",
        "Albumin 5%",
        "Saline",
        "Lactated Ringer's / Hartmann's",
        "Plasma-Lyte",
        "Ringer's acetate",
        "Ringer's solution",
        "Packed red blood cells (PRBC)",
        "Fresh frozen plasma (FFP)",
        "Platelets",
        "Cryoprecipitate",
        "Whole blood",
        "Cell salvage / autologous blood",
      ]
    `)
  })

  it("the same bag is asked about only while that fluid hangs as a bag", () => {
    const hanging = [{ name: "Ringer", fluidEntryMode: "VOLUME", startTs: at(0) }]
    expect(hangingBagOf(hanging, { name: "Ringer" }, at(10))).toBe(hanging[0])
    expect(hangingBagOf(hanging, { name: "Ringer" }, at(-10))).toBeUndefined()
    expect(hangingBagOf(hanging, { name: "Gelatin 4%" }, at(10))).toBeUndefined()
    expect(hangingBagOf([{ ...hanging[0]!, fluidEntryMode: "RATE" }], { name: "Ringer" }, at(10))).toBeUndefined()
  })
})
