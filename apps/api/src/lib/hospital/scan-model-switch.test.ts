import { describe, expect, it } from "vitest"
import { DEFAULT_VISION_MODEL } from "./external-ai-models"
import { SCAN_MODEL_SWITCH_ID, switchScanModelOnce } from "./scan-model-switch"

type Policy = { visionModel: string | null; advisorModel: string | null; modelsChangedAt: Date | null }

function database(policy: Policy | null, failAudit = false) {
  const state = { policy, audits: [] as Array<Record<string, unknown>> }
  const db = {
    async $transaction(run: (tx: unknown) => Promise<unknown>) {
      const before = structuredClone(state)
      try {
        return await run({
          hospitalExternalAiPolicy: {
            findUnique: async () => state.policy,
            update: async ({ data }: { data: Partial<Policy> }) => { state.policy = { ...state.policy!, ...data } },
          },
          auditLog: {
            findUnique: async ({ where }: { where: { id: string } }) => state.audits.find(row => row.id === where.id) ?? null,
            create: async ({ data }: { data: Record<string, unknown> }) => {
              if (failAudit) throw new Error("audit unavailable")
              state.audits.push(data)
            },
          },
        })
      } catch (error) {
        Object.assign(state, before)
        throw error
      }
    },
  }
  return { state, db: db as never }
}

const saved = (visionModel: string | null): Policy => ({ visionModel, advisorModel: "mistral-large-2512", modelsChangedAt: null })
const now = new Date("2027-01-05T08:00:00.000Z")

describe("switchScanModelOnce", () => {
  it.each(["mistral-large-2512", "mistral-large-4-0", "mistral-small-2506"])("moves a saved %s to the default and leaves the advisor", async model => {
    const { db, state } = database(saved(model))
    expect(await switchScanModelOnce(db, now)).toEqual({ outcome: "switched", previousModel: model, model: DEFAULT_VISION_MODEL })
    expect(state.policy).toEqual({ visionModel: null, advisorModel: "mistral-large-2512", modelsChangedAt: now })
    expect(state.audits).toEqual([expect.objectContaining({
      id: SCAN_MODEL_SWITCH_ID,
      userId: "lospor:update",
      action: "HOSPITAL_EXTERNAL_AI_POLICY_UPDATE",
      detail: { visionModel: DEFAULT_VISION_MODEL, previousVisionModel: model, switched: true },
    })])
  })

  it("keeps a model chosen after the switch at every later update", async () => {
    const { db, state } = database(saved("mistral-large-2512"))
    await switchScanModelOnce(db, now)
    state.policy!.visionModel = "mistral-large-4-0"
    expect((await switchScanModelOnce(db)).outcome).toBe("done-before")
    expect(state.policy!.visionModel).toBe("mistral-large-4-0")
    expect(state.audits).toHaveLength(1)
  })

  it.each([["a new installation", null], ["no choice", saved(null)], ["the default itself", saved(DEFAULT_VISION_MODEL)]])(
    "changes nothing with %s, and keeps what is chosen later", async (_, policy) => {
      const { db, state } = database(policy)
      expect((await switchScanModelOnce(db, now)).outcome).toBe("nothing-to-switch")
      expect(state.policy).toEqual(policy)
      state.policy = saved("mistral-large-4-0")
      await switchScanModelOnce(db)
      expect(state.policy.visionModel).toBe("mistral-large-4-0")
    })

  it("keeps the saved model when the audit row cannot be written", async () => {
    const { db, state } = database(saved("mistral-large-2512"), true)
    await expect(switchScanModelOnce(db, now)).rejects.toThrow("audit unavailable")
    expect(state.policy!.visionModel).toBe("mistral-large-2512")
  })
})
