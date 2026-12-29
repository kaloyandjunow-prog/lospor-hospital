import { conflictFieldName, editConflicts, editConflictText, ENTRY_CONFLICT_FIELDS, rebaseEdit } from "@lospor/core/edit-conflict"
import { localTimeOf } from "@lospor/core/intraop-time"
import { INTRAOP_VITAL_KEYS } from "@lospor/core/intraop-vitals"
import { cvpToDisplay } from "@lospor/core/monitoring-values"
import { measurementDisplayValues } from "@lospor/core/units"
import type { LogEvent } from "@/types/timetable"
import { getUnitPreferences } from "@/hooks/useUnitPreferences"
import { autosaveManager } from "@/lib/autosave-manager"
import { caseEntryChanger } from "@/lib/case-activity-store"
import { isPullPending } from "@/lib/chart-live-pull"

/**
 * Two people on one entry (the PWA's rule, Core's words). The chart takes in no colleague's entry while a popover is open or
 * a cell is typed in, so an edit made there is compared, as it is saved, with what the server holds by then: only what
 * this edit changed is written, and where the other person changed the same number, the one saving is asked.
 */
export type EditQuestion = { message: string; keep: string; replace: string }
type Asker = (question: EditQuestion) => Promise<"keep" | "replace">

let asker: Asker | null = null
/** The dialog of the open case page; without one nothing is asked and the last change wins. */
export function setEditAsker(next: Asker | null): void { asker = next }

/** A slow or missing server never holds an entry back for long. */
const READ_TIMEOUT_MS = 4_000

async function storedLog(caseId: string): Promise<LogEvent[] | null> {
  // Inside the case's write queue: while an own change is still to be sent, the server's copy is not what to compare with.
  return autosaveManager.runExclusive(caseId, async () => {
    if (await autosaveManager.refreshPending(caseId) > 0) return null
    const response = await fetch(`/api/cases/${caseId}`, { cache: "no-store", signal: AbortSignal.timeout(READ_TIMEOUT_MS) })
    const log = response.ok ? (await response.json())?.intraop?.keyEvents?.log : null
    return Array.isArray(log) ? log as LogEvent[] : null
  }).catch(() => null)
}

function shownValue(field: string, value: unknown, language: "bg" | "en"): string {
  if (value == null || value === "") return language === "bg" ? "без стойност" : "no value"
  if (field === "ts") return localTimeOf(new Date(String(value)), Intl.DateTimeFormat().resolvedOptions().timeZone) ?? String(value)
  const units = getUnitPreferences()
  if (field === "cvp") return String(cvpToDisplay(Number(value), units.cvpUnit))
  if (field === "etco2" || field === "temp") return String(measurementDisplayValues(field === "temp" ? "temperature" : "etco2", units, Number(value), 0, 100, 0.1).value)
  return String(value)
}

/** The updates as they are to be saved. The same array when nobody else changed anything meanwhile. */
export async function resolveRemoteEdits({ caseId, opened, updates, language }: {
  caseId: string
  /** The entries as this screen showed them when they were edited. */
  opened: ReadonlyMap<string, LogEvent>
  updates: LogEvent[]
  language: "bg" | "en"
}): Promise<LogEvent[]> {
  if (updates.length === 0 || !isPullPending(caseId)) return updates
  const log = await storedLog(caseId)
  if (!log) return updates
  const stored = new Map(log.map(event => [event.id, event]))
  const resolved: LogEvent[] = []
  for (const event of updates) {
    const fields = event.type === "vital" ? INTRAOP_VITAL_KEYS : ENTRY_CONFLICT_FIELDS
    const id = event.id ?? ""
    const [was, now] = [opened.get(id), stored.get(id)]
    const mine = rebaseEdit(was, now, event, fields)
    const conflicts = editConflicts(was, now, mine, fields)
    let keep = false
    if (conflicts.length > 0) {
      // A copied reading follows the one it was copied from: nobody typed it here, so nothing is asked about it.
      keep = event.autoFilled === true || (asker !== null && await asker(editConflictText({
        who: caseEntryChanger(caseId, id), language,
        items: conflicts.map(({ field, theirs, mine: own }) => ({
          name: conflictFieldName(field, language), theirs: shownValue(field, theirs, language), mine: shownValue(field, own, language),
        })),
      })) === "keep")
    }
    resolved.push(keep ? { ...mine, ...Object.fromEntries(conflicts.map(({ field, theirs }) => [field, theirs])) } : mine)
  }
  return resolved
}
