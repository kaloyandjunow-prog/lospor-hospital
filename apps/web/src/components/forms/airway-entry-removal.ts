import { toast } from "sonner"
import type { AirwayDeviceEntry } from "@lospor/core/airway-device-entries"
import { airwayRecordFields } from "@lospor/core/airway-smart"
import type { LogEvent } from "@lospor/core/intraop-types"

/** Takes an airway device and its timeline entry off the record, after a question, with an Undo for both. */
export function removeAirwayEntryWithUndo({ entry, next, before, log, name, t, apply, removeEvent, addEvents }: {
  entry: AirwayDeviceEntry
  next: AirwayDeviceEntry[]
  before: AirwayDeviceEntry[]
  /** The events that can be changed; empty on a case that is only watched. */
  log: readonly LogEvent[]
  name: string
  t: (key: string, values?: Record<string, string>) => string
  apply: (entries: AirwayDeviceEntry[]) => void
  removeEvent: (id: string) => void
  addEvents: (events: LogEvent[]) => void
}): void {
  if (!window.confirm(t("intraop.airwaySmart.removeQuestion", { device: name }))) return
  const linked = entry.sourceEventId ? log.find(event => event.id === entry.sourceEventId) : undefined
  apply(next)
  if (linked) removeEvent(linked.id)
  // Undo brings the device and its entry back, as one: the entry under a new id, which the device then points at.
  toast(t("intraop.airwaySmart.removed", { device: name }), { action: { label: t("intraop.airwaySmart.undo"), onClick: () => {
    const id = crypto.randomUUID()
    const back = linked ? before.map(item => item.sourceEventId === linked.id ? { ...item, sourceEventId: id } : item) : before
    apply(back)
    if (linked) addEvents([{ ...linked, id, ...(linked.intraopPatch?.airwayDeviceEntries ? { intraopPatch: { ...linked.intraopPatch, ...airwayRecordFields(back) } } : {}) }])
  } } })
}
