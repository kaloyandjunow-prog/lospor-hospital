import { describe, expect, it, vi } from "vitest"
import { createAutosaveManager, type ConflictInfo } from "./autosave-manager"
import { outboxPatchKey, type PatchFailure } from "./outbox"
import type { KVAdapter } from "./protocol"

/** One case on a server that counts its revisions, and a device on it (10.21.1). */
class Refused extends Error { constructor(readonly revision: number) { super("stale") } }

function setup({ online = true, kv = memoryKV() } = {}) {
  const server = { revision: 4, record: { urineMl: null, bloodLossMl: null } as Record<string, unknown> }
  const network = { online }
  const write = (revision: unknown, change: Record<string, unknown>) => {
    if (!network.online) throw new TypeError("offline")
    if (revision != null && revision !== server.revision) throw new Refused(server.revision)
    server.revision += 1
    Object.assign(server.record, change)
    return server.revision
  }
  const onConflict = vi.fn<(info: ConflictInfo) => void>()
  const sent = vi.fn()
  const device = createAutosaveManager({
    outbox: {
      kv,
      sendPatch: async (_id, _section, payload, revision) => { sent(payload, revision); return { intraopRevision: write(revision, payload as Record<string, unknown>) } },
      classifyError: (error): PatchFailure => error instanceof TypeError ? { kind: "network" } : error instanceof Refused ? { kind: "http", status: 409, serverRevision: error.revision } : { kind: "other" },
      shouldRetryConflict: () => false,
    },
    pendingEvents: {
      kv,
      postEvent: async (_id, _event, revision) => {
        try { return { ok: true, status: 200, revision: write(revision, {}) } }
        catch (error) { if (error instanceof Refused) return { ok: false, status: 409, serverRevision: error.revision }; throw error }
      },
      isNetworkError: error => error instanceof TypeError,
    },
    eventMutations: { kv, send: async () => ({ ok: true, status: 200, revision: write(null, {}) }), isNetworkError: error => error instanceof TypeError },
    onConflict,
  })
  return { server, network, device, onConflict, sent, kv, theOther: (change: Record<string, unknown>) => { server.revision += 1; Object.assign(server.record, change) } }
}

function memoryKV(): KVAdapter & { data: Map<string, string> } {
  const data = new Map<string, string>()
  return { data, async get(key) { return data.get(key) ?? null }, async set(key, value) { data.set(key, value) }, async delete(key) { data.delete(key) } }
}

const event = (id: string) => ({ id, ts: "2026-12-29T10:00:00.000Z", type: "vital" })

describe("a case open on two devices", () => {
  it("does not count another person's change as read because an own entry was saved after it", async () => {
    const { device, server, theOther } = setup()
    device.hydrateSection("c", "intraop", { ...server.record }, 4)
    await device.appendEvent("c", event("mine"))
    expect(device.getRevision("c", "intraop")).toBe(5)

    theOther({ urineMl: 300 })
    await device.appendEvent("c", event("mine-2"))
    // Saved, but the screen has not read revision 6: the next look at the case must read it.
    expect(server.revision).toBe(7)
    expect(device.getRevision("c", "intraop")).toBe(5)
  })

  it("then reports a conflict on the next save instead of writing over it", async () => {
    const { device, server, theOther, onConflict } = setup()
    device.hydrateSection("c", "intraop", { ...server.record }, 4)
    theOther({ urineMl: 300 })
    await device.appendEvent("c", event("mine"))
    const outcome = await device.saveSection("c", "intraop", { urineMl: null, bloodLossMl: 150 }, { partial: true })
    expect(outcome.result).toBe("conflict")
    expect(server.record.urineMl).toBe(300)
    expect(onConflict).toHaveBeenCalledWith(expect.objectContaining({ base: { urineMl: null, bloodLossMl: null } }))
  })

  it("saves the rest of a conflicted edit on the revision looked at, and still reads the other change later", async () => {
    const { device, server, theOther, onConflict } = setup()
    device.hydrateSection("c", "intraop", { ...server.record }, 4)
    theOther({ urineMl: 300 })
    await device.saveSection("c", "intraop", { urineMl: null, bloodLossMl: 150 }, { partial: true })
    const outcome = await device.settleConflict(onConflict.mock.calls[0][0], { resolved: { bloodLossMl: 150 }, server: { urineMl: 300, bloodLossMl: null }, revision: 5 })
    expect(outcome.result).toBe("saved")
    expect(server.record).toEqual({ urineMl: 300, bloodLossMl: 150 })
    expect(device.getState("c")).toMatchObject({ status: "saved", pending: 0, conflict: null })
    expect(device.getRevision("c", "intraop")).toBe(4)
    // The screen still shows no urine: until it has read the 300, that is not an edit of its own.
    expect(device.confirmed("c", "intraop")?.payload).toEqual({ urineMl: null, bloodLossMl: 150 })
  })

  it("reports a third change made while the question was open", async () => {
    const { device, server, theOther, onConflict } = setup()
    device.hydrateSection("c", "intraop", { ...server.record }, 4)
    theOther({ bloodLossMl: 300 })
    await device.saveSection("c", "intraop", { bloodLossMl: 150 }, { partial: true })
    theOther({ bloodLossMl: 400 })
    const again = await device.settleConflict(onConflict.mock.calls[0][0], { resolved: { bloodLossMl: 150 }, server: { bloodLossMl: 300 }, revision: 5 })
    expect(again).toMatchObject({ result: "conflict", conflict: { localPayload: { bloodLossMl: 150 }, base: { bloodLossMl: 300 } } })
    expect(server.record.bloodLossMl).toBe(400)
  })

  it("sends nothing when the other value is kept, and keeps a field typed meanwhile", async () => {
    const { device, server, theOther, onConflict, kv } = setup()
    device.hydrateSection("c", "intraop", { ...server.record }, 4)
    theOther({ bloodLossMl: 300 })
    await device.saveSection("c", "intraop", { bloodLossMl: 150 }, { partial: true })
    const info = onConflict.mock.calls[0][0]
    await device.queueSection("c", "intraop", { urineMl: 50 })
    await device.settleConflict(info, { resolved: {}, server: { bloodLossMl: 300 }, revision: 5 })
    expect(server.record).toEqual({ urineMl: 50, bloodLossMl: 300 })
    expect(kv.data.has(outboxPatchKey("c", "intraop"))).toBe(false)
  })

  it("remembers over a restart what the field held before an offline change", async () => {
    const first = setup({ online: false })
    first.device.hydrateSection("c", "intraop", { ...first.server.record }, 4)
    await first.device.saveSection("c", "intraop", { bloodLossMl: 100 }, { partial: true })
    await first.device.saveSection("c", "intraop", { bloodLossMl: 150 }, { partial: true })
    const later = setup({ kv: first.kv })
    later.theOther({ urineMl: 300 })
    await later.device.flushCase("c")
    expect(later.onConflict).toHaveBeenCalledWith(expect.objectContaining({ localPayload: { bloodLossMl: 150 }, base: { bloodLossMl: null } }))
  })

  it("sends the chart's entries while a field waits for an answer", async () => {
    const { device, server, theOther } = setup()
    device.hydrateSection("c", "intraop", { ...server.record }, 4)
    theOther({ bloodLossMl: 300 })
    await device.saveSection("c", "intraop", { bloodLossMl: 150 }, { partial: true })
    const before = server.revision
    await device.appendEvent("c", event("vital"))
    expect(server.revision).toBe(before + 1)
    expect(server.record.bloodLossMl).toBe(300)
  })

  it("does not take a record another device started as read", async () => {
    const { device, server } = setup()
    await device.saveSection("c", "intraop", { bloodLossMl: 150 }, { partial: true })
    expect(server.revision).toBe(5)
    expect(device.getRevision("c", "intraop")).toBeNull()
  })
})
