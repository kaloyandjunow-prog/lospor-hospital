import { useEffect, type Dispatch, type SetStateAction } from "react"
import { onOutboxChange } from "@/lib/case-outbox"
import type { CaseSaveStatus } from "./CaseEditorHeader"

/**
 * The app-wide flusher lives in OutboxBadge (header). The page only listens:
 * when the tray drains to zero while the pill shows "queued", it says "saved".
 */
export function useOutboxDrained(setSaveStatus: Dispatch<SetStateAction<CaseSaveStatus>>) {
  useEffect(() => {
    return onOutboxChange(({ count }) => {
      if (count === 0) {
        setSaveStatus(s => s === "queued" ? "saved" : s)
        setTimeout(() => setSaveStatus(s => s === "saved" ? "idle" : s), 2000)
      }
    })
  }, [setSaveStatus])
}
