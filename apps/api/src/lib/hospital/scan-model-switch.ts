import type { Prisma, PrismaClient } from "@/generated/prisma/client"
import { logAuditInTransaction } from "@/lib/audit-evidence"
import { DEFAULT_VISION_MODEL, type VisionModel } from "./external-ai-models"

/** The same actor that switches the clinical rules at an update. */
const UPDATE_ACTOR = "lospor:update"

/** One row under this id means the switch was done here. A later switch needs an id of its own. */
export const SCAN_MODEL_SWITCH_ID = "lospor-update:scan-model:ministral-14b-2512"

export type ScanModelSwitch = {
  outcome: "switched" | "nothing-to-switch" | "done-before"
  previousModel: string | null
  model: VisionModel
}

/**
 * Moves a saved scan model to the release default, once (clinical owner,
 * 2026-12-31). Status saves the advisor and the scan model together, so a
 * hospital that only changed its advisor had also pinned Large 3 for scans.
 *
 * Install and update both run this. The audit row is written even when there
 * is nothing to switch, so a model chosen afterwards is never replaced. The
 * advisor model, the credential and the on/off policy are untouched.
 */
export async function switchScanModelOnce(db: PrismaClient, now = new Date()): Promise<ScanModelSwitch> {
  return db.$transaction(async (tx: Prisma.TransactionClient): Promise<ScanModelSwitch> => {
    const policy = await tx.hospitalExternalAiPolicy.findUnique({ where: { id: "local" }, select: { visionModel: true } })
    const previousModel = policy?.visionModel ?? null
    const done = await tx.auditLog.findUnique({ where: { id: SCAN_MODEL_SWITCH_ID }, select: { id: true } })
    if (done) return { outcome: "done-before", previousModel, model: DEFAULT_VISION_MODEL }
    const switching = previousModel !== null && previousModel !== DEFAULT_VISION_MODEL
    if (switching) {
      // Null is "the release default", as on a hospital that never chose.
      await tx.hospitalExternalAiPolicy.update({ where: { id: "local" }, data: { visionModel: null, modelsChangedAt: now } })
    }
    await logAuditInTransaction(tx, UPDATE_ACTOR, "HOSPITAL_EXTERNAL_AI_POLICY_UPDATE", "local", {
      visionModel: DEFAULT_VISION_MODEL,
      previousVisionModel: previousModel,
      switched: switching,
    }, { id: SCAN_MODEL_SWITCH_ID, createdAt: now })
    return { outcome: switching ? "switched" : "nothing-to-switch", previousModel, model: DEFAULT_VISION_MODEL }
  })
}
