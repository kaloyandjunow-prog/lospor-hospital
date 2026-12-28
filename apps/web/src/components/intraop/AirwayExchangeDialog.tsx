"use client"

import { useMemo, useState } from "react"
import { useTranslations } from "next-intl"
import { X } from "lucide-react"
import { airwayAsks } from "@lospor/core/airway-smart"
import {
  airwayDevicesInUse,
  replaceAirwayDevice,
  type AirwayDeviceEntry,
  type AirwayExchangeReason,
} from "@lospor/core/airway-device-entries"
import { clinicalRecordId } from "@lospor/core/clinical-record-id"

/**
 * The airway picker, embedded (10.2.0): opened by Reintubation, Airway
 * exchange, unplanned extubation's "Reintubate?" and the rescues. The new
 * device goes on the airway list as its own entry; the one it replaces stays,
 * marked replaced after a planned exchange and failed otherwise (Core's
 * replaceAirwayDevice), so a reintubation counts two tubes.
 */

const REASONS: readonly Exclude<AirwayExchangeReason, "reintubation">[] = ["planned", "failed_device", "unplanned_extubation"]

type Details = Record<string, string | number | boolean>

export function AirwayExchangeDialog({ entries, deviceOptions, deviceLabel, reason: fixedReason, at, onSave, onCancel }: {
  entries: readonly AirwayDeviceEntry[]
  deviceOptions: readonly { value: string; label: string }[]
  /** A device's name in the screen's language. */
  deviceLabel: (code: string) => string
  /** Set when the entry that opened the picker already says why (Reintubation). */
  reason?: AirwayExchangeReason | null
  /** When the new device went in: the event's time, or now. */
  at: string
  onSave: (next: AirwayDeviceEntry[]) => void
  onCancel: () => void
}) {
  const t = useTranslations("intraop.airwayExchange")
  const ta = useTranslations("intraop.airway")
  const ts = useTranslations("intraop.airwaySmart")
  const inUse = useMemo(() => airwayDevicesInUse(entries), [entries])
  const [reason, setReason] = useState<AirwayExchangeReason | null>(fixedReason ?? null)
  const [outId, setOutId] = useState<string | null>(inUse.length > 0 ? inUse[inUse.length - 1]!.id : null)
  const [device, setDevice] = useState<string | null>(inUse.length > 0 ? inUse[inUse.length - 1]!.device : null)
  const [details, setDetails] = useState<Details>(() => ({ ...(inUse[inUse.length - 1]?.details as Details | undefined) }))
  // The same questions the add-a-device panel asks, answered with buttons: sizes, cuff, and the double-lumen type and side.
  const asks = device ? airwayAsks(device) : []
  const fields = asks.map(ask => ask.field as string)

  function save() {
    if (!device || !reason) return
    const id = clinicalRecordId("airway", at)
    const kept = Object.fromEntries(fields.filter(field => details[field] !== undefined && details[field] !== "").map(field => [field, details[field]]))
    onSave(replaceAirwayDevice(entries, outId, { id, device, details: kept, insertedAt: at }, reason))
  }

  const pill = (active: boolean) => `text-xs px-2.5 py-1 rounded-full border ${active
    ? "border-sky-500 bg-sky-50 text-sky-700 dark:bg-sky-900/30 dark:text-sky-200"
    : "border-slate-300 dark:border-slate-600"}`

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/30 p-4" onClick={onCancel}>
      <div role="dialog" aria-label={t("title")} data-testid="airway-exchange"
        className="w-full max-w-md rounded-xl bg-white dark:bg-[#161616] border border-slate-200 dark:border-[#333] shadow-2xl p-4 space-y-3"
        onClick={event => event.stopPropagation()}>
        <div className="flex items-center">
          <p className="flex-1 text-sm font-semibold">{t("title")}</p>
          <button type="button" onClick={onCancel} aria-label={t("cancel")} className="p-1"><X className="w-4 h-4" /></button>
        </div>
        {!fixedReason && (
          <div>
            <p className="text-xs text-slate-500 mb-1">{t("why")}</p>
            <div className="flex flex-wrap gap-1.5">
              {REASONS.map(option => (
                <button key={option} type="button" data-testid={`airway-reason-${option}`} className={pill(reason === option)} onClick={() => setReason(option)}>
                  {t(`reason.${option}`)}
                </button>
              ))}
            </div>
          </div>
        )}
        {inUse.length > 1 && (
          <div>
            <p className="text-xs text-slate-500 mb-1">{t("which")}</p>
            <div className="flex flex-wrap gap-1.5">
              {inUse.map(entry => (
                <button key={entry.id} type="button" className={pill(outId === entry.id)} onClick={() => setOutId(entry.id)}>
                  {deviceLabel(entry.device)}
                </button>
              ))}
            </div>
          </div>
        )}
        <div>
          <p className="text-xs text-slate-500 mb-1">{t("newDevice")}</p>
          <div className="flex flex-wrap gap-1.5">
            {deviceOptions.map(option => (
              <button key={option.value} type="button" data-testid={`airway-device-${option.value}`} className={pill(device === option.value)}
                onClick={() => { setDevice(option.value); if (option.value !== device) setDetails({}) }}>
                {option.label}
              </button>
            ))}
          </div>
        </div>
        {asks.map(ask => (
          <div key={ask.field} className="space-y-1.5">
            <p className="text-xs text-slate-500">{ask.kind === "cuff" ? ts("cuff") : ask.kind === "size" ? ts("size") : ask.field === "dltType" ? ta("dltType") : ta("dltSide")}</p>
            <div className="flex flex-wrap gap-1.5">
              {ask.kind === "cuff" && (
                <>
                  <button type="button" data-testid="airway-exchange-cuffed" className={pill(details[ask.field] === true)} onClick={() => setDetails(prev => ({ ...prev, [ask.field]: true }))}>{ts("cuffed")}</button>
                  <button type="button" data-testid="airway-exchange-uncuffed" className={pill(details[ask.field] === false)} onClick={() => setDetails(prev => ({ ...prev, [ask.field]: false }))}>{ts("uncuffed")}</button>
                </>
              )}
              {ask.kind !== "cuff" && ask.values.map(value => (
                <button key={String(value)} type="button" data-testid={`airway-exchange-${ask.field}-${value}`} className={pill(details[ask.field] === value)}
                  onClick={() => setDetails(prev => ({ ...prev, [ask.field]: value }))}>{String(value)}</button>
              ))}
            </div>
          </div>
        ))}
        {(!device || !reason) && <p data-testid="airway-exchange-needs" className="text-right text-xs text-amber-600 dark:text-amber-400">{t("needs")}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onCancel} className="text-xs px-3 py-1.5 rounded-full border border-slate-300 dark:border-slate-600">{t("cancel")}</button>
          <button type="button" data-testid="airway-exchange-save" disabled={!device || !reason} onClick={save}
            className="text-xs px-3 py-1.5 rounded-full border border-emerald-400 text-emerald-600 disabled:opacity-50">{t("save")}</button>
        </div>
      </div>
    </div>
  )
}
