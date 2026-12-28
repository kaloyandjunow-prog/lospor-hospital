import { toast } from "sonner"

/** Accepts or rejects an answer proposed from the record. A failure is said; it used to pass in silence. */
export async function reviewPreopSuggestion(caseId: string, suggestionId: string, status: "ACCEPTED" | "REJECTED", failed: string): Promise<boolean> {
  const response = await fetch(`/api/cases/${encodeURIComponent(caseId)}/preop-suggestions/${encodeURIComponent(suggestionId)}`, {
    method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }),
  }).catch(() => null)
  if (!response?.ok) toast.error(failed)
  return !!response?.ok
}
