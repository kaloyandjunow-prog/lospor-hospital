import { afterEach, describe, expect, it, vi } from "vitest"

const store = vi.hoisted(() => new Map<string, string>())
vi.mock("@/lib/kv-idb", () => ({ idbKV: { get: async (key: string) => store.get(key) ?? null, set: async (key: string, value: string) => { store.set(key, value) }, delete: async (key: string) => { store.delete(key) } } }))

import { autosaveManager } from "@/lib/autosave-manager"
import { intraopFormDefaults } from "@/lib/intraop-form-defaults"
import { hydrateEmptySections } from "./case-finalization"

describe("a case with no intraop or postop record yet", () => {
  afterEach(() => vi.unstubAllGlobals())

  it("sends what was entered here, not the empty lists of an untouched form over another device's", async () => {
    const sent = vi.fn(async (_url: string, _init: RequestInit) => new Response(JSON.stringify({ intraopRevision: 1 })))
    vi.stubGlobal("fetch", sent)
    hydrateEmptySections("c1")
    const form = { ...intraopFormDefaults(), airwayNotes: "", bloodLossMl: 200 }
    await autosaveManager.saveSection("c1", "intraop", form, { fullPayload: form })
    const { intraop } = JSON.parse(String(sent.mock.calls[0][1].body)) as { intraop: Record<string, unknown> }
    expect(intraop).toMatchObject({ bloodLossMl: 200, ecg: true })
    for (const key of ["techniques", "positions", "airwayDevices", "labResults", "airwayNotes"]) expect(intraop).not.toHaveProperty(key)
  })
})
