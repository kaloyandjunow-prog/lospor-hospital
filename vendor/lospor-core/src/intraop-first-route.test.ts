import { describe, expect, it } from "vitest"
import { asksFacialHair } from "./preop-orders"
import { eventSearchScore } from "./event-synonyms"
import { autoFillPauseAtMs } from "./intraop-vitals"
import { intraopFirstRoute } from "./technique-routes"

describe("the route a medicine opens on during the operation", () => {
  it("is the vein where the library starts by mouth or rectally but lists it", () => {
    expect(intraopFirstRoute(["PO", "PR", "IV"], "PO")).toBe("IV")
    expect(intraopFirstRoute(["PO", "PR"], "PO")).not.toBe("IV")
    expect(intraopFirstRoute(["IM", "IV"], "IM")).not.toBe("IV")
  })
})

describe("small rules of the entry screens", () => {
  it("finds the surgical incision by its clinical name", () => {
    expect(eventSearchScore("инцизия", "Incision")).not.toBeNull()
  })

  it("asks about a beard from 12 years, and shows an answer already saved", () => {
    expect(asksFacialHair(9)).toBe(false)
    expect(asksFacialHair(12)).toBe(true)
    expect(asksFacialHair(null)).toBe(true)
    expect(asksFacialHair(9, true)).toBe(true)
  })

  it("counts the autofill pause from when something was entered, also for an earlier hour", () => {
    const drug = { id: "d", type: "drug", ts: "2026-12-29T09:00:00.000Z" } as never
    const late = { id: "e", type: "drug", ts: "2026-12-29T08:30:00.000Z", recordedAt: "2026-12-29T09:50:00.000Z" } as never
    const chartStart = new Date("2026-12-29T08:00:00.000Z")
    const now = new Date("2026-12-29T10:20:00.000Z")
    const planned = { id: "p", type: "drug", ts: "2026-12-29T11:00:00.000Z", recordedAt: "2026-12-29T09:55:00.000Z" } as never
    expect(autoFillPauseAtMs({ log: [drug], chartStart, now })).toBe(Date.parse("2026-12-29T10:00:00.000Z"))
    expect(autoFillPauseAtMs({ log: [drug, late], chartStart, now })).toBe(Date.parse("2026-12-29T10:50:00.000Z"))
    expect(autoFillPauseAtMs({ log: [drug, planned], chartStart, now })).toBe(Date.parse("2026-12-29T10:55:00.000Z"))
  })
})
