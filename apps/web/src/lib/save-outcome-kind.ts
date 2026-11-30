import type { SaveOutcomeKind } from "@lospor/core/save-progression"

/** `saveSection`'s own ad hoc result shape, read as what the shared decision expects. */
export function saveOutcomeKind(saved: boolean | "queued" | "blocked" | null | undefined): SaveOutcomeKind {
  if (saved === true) return "saved"
  if (saved === "queued" || saved === "blocked") return saved
  return "failed"
}
