// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest"
import type { LogEvent } from "@/types/timetable"

vi.mock("@/lib/autosave-manager", () => ({ autosaveManager: { runExclusive: (_id: string, work: () => unknown) => Promise.resolve(work()), refreshPending: async () => pending } }))
let pending = 0

import { setPullPending } from "@/lib/chart-live-pull"
import { resolveRemoteEdits, setEditAsker } from "./remote-edit-conflict"

const event = (fields: object) => ({ id: "v", type: "vital", ts: "2026-12-29T10:00:00.000Z", heartRate: 96, spO2: 98, ...fields }) as unknown as LogEvent
const opened = new Map([["v", event({})]])
const save = (edited: object) => resolveRemoteEdits({ caseId: "c", opened, updates: [event(edited)], language: "bg" })
function serverHas(fields: object) {
  const read = vi.fn(async () => ({ ok: true, json: async () => ({ intraop: { keyEvents: { log: [event(fields)] } } }) }))
  vi.stubGlobal("fetch", read)
  return read
}

describe("an edit made while a colleague changed the same entry", () => {
  afterEach(() => { setPullPending("c", false); setEditAsker(null); pending = 0; vi.unstubAllGlobals() })

  it("reads nothing and asks nothing while nobody else changed the case", async () => {
    const read = serverHas({ heartRate: 105 })
    expect(await save({ heartRate: 120 })).toMatchObject([{ heartRate: 120 }])
    expect(read).not.toHaveBeenCalled()
  })

  it("keeps both changes when they are to different numbers", async () => {
    serverHas({ spO2: 91 })
    setPullPending("c", true)
    const ask = vi.fn(async () => "keep" as const)
    setEditAsker(ask)
    expect(await save({ heartRate: 120 })).toMatchObject([{ heartRate: 120, spO2: 91 }])
    expect(ask).not.toHaveBeenCalled()
  })

  it.each([["keep", 105], ["replace", 120]] as const)("asks about the same number: %s", async (answer, heartRate) => {
    serverHas({ heartRate: 105 })
    setPullPending("c", true)
    const ask = vi.fn(async (_question: { message: string }) => answer)
    setEditAsker(ask)
    expect(await save({ heartRate: 120 })).toMatchObject([{ heartRate }])
    expect(ask.mock.calls[0][0].message).toContain("Да остане 105 или да се запише 120?")
  })

  it("saves as before when the server cannot be read, or an own change is still on its way", async () => {
    setPullPending("c", true)
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("offline") }))
    expect(await save({ heartRate: 120 })).toMatchObject([{ heartRate: 120 }])
    const read = serverHas({ heartRate: 105 })
    pending = 1
    expect(await save({ heartRate: 120 })).toMatchObject([{ heartRate: 120 }])
    expect(read).not.toHaveBeenCalled()
  })
})
