"use client"
import { clinicalTimeZone } from "@lospor/core/clinical-zone"
import { useCallback, useEffect, useState } from "react"
import { useLocale } from "next-intl"
import { Controller, type Control, type UseFormWatch, type UseFormSetValue, type UseFormGetValues } from "react-hook-form"
import { SectionCard } from "@/components/forms/shared/SectionCard"
import { TimeWheel } from "@/components/time/TimeWheel"
import { TIMETABLE_MENU_COPY } from "@/components/intraop/timetable-menu-copy"
import { clockTimeFromHhmm, formatClockTime, type ClockTime } from "@lospor/core/time-entry"
import { formatCaseDuration, startAsksForEnd } from "@lospor/core/intraop-commands"
import { CasePopover } from "./CasePopover"
import { DayStepper } from "@/components/forms/shared/DayStepper"
import { EndCorrectionReasons } from "./EndCorrectionReasons"
import type { IntraopFormFields, IntraopData } from "@/components/forms/IntraopForm"
import {
  buildIntraopEndTiming,
  buildIntraopStartTiming,
  daysBetweenDateKeys,
  defaultEndDayOffset,
  durationMinutesBetween,
  earliestEndDateKey,
  endInstantForWallClock,
  formatDateKeyShort,
  instantFromDateKey,
  localDateKey,
  localTimeOf,
  monthYearOf,
  shiftDateKey,
  startInstantForWallClock,
} from "@/lib/intraop-time"
import { TEMPLATES, type Template } from "./timeline-templates"
import { AIRWAY_DEVICES_WITH_SUBOPTIONS } from "@lospor/core/intraop"
import { serverNow } from "@/lib/intraop-clock"

/** Now on the server clock, in the case zone (10.9.0): never the clock or the zone of this computer. */
function nowHHMM(zone: string | null) {
  const now = serverNow()
  return (zone ? localTimeOf(now, zone) : null) ?? `${String(now.getHours()).padStart(2,"0")}:${String(now.getMinutes()).padStart(2,"0")}`
}

export function TimelineSection({
  t, control, watch, setValue, getValues, onAutoSave,
  timeErrors, setTimeErrors, monDefaultsAppliedRef, setAdvancedMonOpen, setAirwayExpandedDevice, onEndCorrectionOpen,
}: {
  t: (key: string, values?: Record<string, string | number>) => string
  control: Control<IntraopFormFields>
  watch: UseFormWatch<IntraopFormFields>
  setValue: UseFormSetValue<IntraopFormFields>
  getValues: UseFormGetValues<IntraopFormFields>
  onAutoSave?: (data: IntraopData) => void
  timeErrors: { startTime?: boolean; endTime?: boolean }
  setTimeErrors: (updater: (e: { startTime?: boolean; endTime?: boolean }) => { startTime?: boolean; endTime?: boolean }) => void
  monDefaultsAppliedRef: { current: boolean }
  setAdvancedMonOpen: (value: boolean) => void
  setAirwayExpandedDevice: (v: string | null) => void
  /** The reasons box for a changed end is open (10.1.0): the floating questions step aside meanwhile. */
  onEndCorrectionOpen?: (open: boolean) => void
}) {
  const locale = useLocale()
  const [showTemplates, setShowTemplates]   = useState(false)
  // The start and the end are each set from one floating card with the 24-hour wheel (10.9.0), not beside the button and again
  // in a prompt under it: one place to choose a time, and it takes no room in the page.
  const [popover, setPopover] = useState<"start" | "end" | null>(null)
  const [wheel, setWheel] = useState<ClockTime>({ hour: 0, minute: 0 })
  // The end card opened by itself because the start was 12 hours back or more: it asks whether the case has ended.
  const [askedForEnd, setAskedForEnd] = useState(false)
  const closePopover = useCallback(() => { setPopover(null); setAskedForEnd(false) }, [])
  const wheelCopy = TIMETABLE_MENU_COPY[locale === "bg" ? "bg" : "en"].wheel
  const openPopover = (which: "start" | "end", initial: string) => {
    if (popover === which) { closePopover(); return }
    setWheel(clockTimeFromHhmm(initial) ?? { hour: 0, minute: 0 })
    setPopover(which)
  }
  // The start and end dates. Left at "Today", a typed start time keeps the
  // long-standing rule (a time ahead of now means yesterday); a stepped date
  // places the time on that date. The end date follows the start, the next
  // day when the end clock time is earlier, until the clinician steps it.
  const [startDayKey, setStartDayKey] = useState<string | null>(null)
  const [endDayTouched, setEndDayTouched] = useState(false)
  // Changing the end of a case that has ended asks why first (10.1.0).
  const [pendingEnd, setPendingEnd] = useState<{ hhmm: string; dayOffset?: number } | null>(null)
  // The floating "Waiting for your answer" panel would cover the reasons:
  // it steps aside while they are open, and comes back if this section goes.
  const endCorrectionOpen = pendingEnd != null
  useEffect(() => {
    onEndCorrectionOpen?.(endCorrectionOpen)
    return () => onEndCorrectionOpen?.(false)
  }, [endCorrectionOpen, onEndCorrectionOpen])
  const dateLocale = locale === "bg" ? "bg" : "en"
  const formatDay = (key: string) => formatDateKeyShort(key, dateLocale) ?? key

  function caseZone(): string | null {
    const saved = getValues("timezone")
    // The case's own zone; a new case is started in the hospital's zone where the deployment declares one (10.9.0).
    return clinicalTimeZone(saved)
  }

  function saveFormNow(overrides: Partial<IntraopFormFields>) {
    onAutoSave?.({ ...getValues(), ...overrides })
  }

  const zoneNow = caseZone()
  const todayKey = (zoneNow && localDateKey(serverNow(), zoneNow)) ?? serverNow().toISOString().slice(0, 10)
  // Watched, not read once: the dates beside the times redraw when either changes.
  const watchedStart = watch("startedAt")
  const watchedEnd = watch("endedAt")
  const savedStart = watchedStart ? new Date(watchedStart) : null
  const savedStartKey = savedStart && zoneNow ? localDateKey(savedStart, zoneNow) : null
  const savedEnd = watchedEnd ? new Date(watchedEnd) : null
  const savedEndKey = savedEnd && zoneNow ? localDateKey(savedEnd, zoneNow) : null
  const chosenStartKey = startDayKey ?? todayKey
  // The length the wheel's end time would give: shown in the end card, where the end is chosen.
  const endPreview = (() => {
    if (!savedStart || !zoneNow || Number.isNaN(savedStart.getTime())) return null
    const hhmm = formatClockTime(wheel)
    // The same day the end would be saved on: a saved end keeps its day (an end two days after the start stays there), a first
    // end follows the start (the next day when its clock time is earlier).
    const offset = savedStartKey && savedEndKey ? daysBetweenDateKeys(savedStartKey, savedEndKey) ?? 0 : defaultEndDayOffset(savedStart, hhmm, zoneNow)
    return endInstantForWallClock(savedStart, hhmm, zoneNow, offset)
  })()
  const endDurationLabel = endPreview && savedStart ? formatCaseDuration(endPreview.getTime() - savedStart.getTime()) : null
  // An end at the start itself is no end (10.9.0): the card opened on the start's own time must be moved before it can be set.
  const endAtStart = !!endPreview && !!savedStart && endPreview.getTime() <= savedStart.getTime()

  function applyStartInstant(instant: Date) {
    const zone = caseZone()
    const timing = zone ? buildIntraopStartTiming(instant, zone) : null
    if (!timing || !zone) return
    // The case month is the start's month, no longer entered on its own.
    const monthYear = monthYearOf(instant, zone) ?? undefined
    setValue("startTime", timing.startTime)
    setValue("startedAt", timing.startedAt)
    setValue("timezone", timing.timezone)
    if (monthYear) setValue("monthYear", monthYear)
    setTimeErrors(e => ({ ...e, startTime: false }))
    saveFormNow({ ...timing, ...(monthYear ? { monthYear } : {}) })
    // A case started 12 hours back or more is being charted afterwards: ask for its end at once, in the end card. This is a
    // question and not an assumption: closing the card leaves the case running.
    if (startAsksForEnd(instant, serverNow()) && !getValues("endTime")) {
      setWheel(clockTimeFromHhmm(timing.startTime) ?? { hour: 0, minute: 0 })
      setAskedForEnd(true)
      setPopover("end")
    }
  }

  function applyStartWallClock(hhmm: string) {
    const zone = caseZone()
    if (!zone) return
    const instant = chosenStartKey === todayKey
      ? startInstantForWallClock(serverNow(), hhmm, zone)
      : instantFromDateKey(chosenStartKey, hhmm, zone)
    if (instant) applyStartInstant(instant)
  }

  function requestEndWallClock(hhmm: string, dayOffset?: number) {
    const zone = caseZone()
    const startedAt = getValues("startedAt")
    const start = startedAt ? new Date(startedAt) : null
    if (savedEnd && zone && start && !Number.isNaN(start.getTime())) {
      const offset = dayOffset ?? (savedStartKey && savedEndKey ? daysBetweenDateKeys(savedStartKey, savedEndKey) ?? 0 : defaultEndDayOffset(start, hhmm, zone))
      const next = endInstantForWallClock(start, hhmm, zone, offset)
      if (next && next.getTime() !== savedEnd.getTime()) { setPendingEnd({ hhmm, dayOffset }); return }
    }
    applyEndWallClock(hhmm, dayOffset)
  }

  function applyEndWallClock(hhmm: string, dayOffset?: number) {
    const zone = caseZone()
    const startedAt = getValues("startedAt")
    const start = startedAt ? new Date(startedAt) : null
    const validStart = zone && start && !Number.isNaN(start.getTime()) ? start : null
    const offset = dayOffset
      ?? (endDayTouched && savedStartKey && savedEndKey ? daysBetweenDateKeys(savedStartKey, savedEndKey) ?? 0 : null)
      ?? (validStart && zone ? defaultEndDayOffset(validStart, hhmm, zone) : 0)
    const instant = validStart && zone ? endInstantForWallClock(validStart, hhmm, zone, offset) : null
    const timing = instant && zone ? buildIntraopEndTiming(instant, zone) : null
    setValue("endTime", hhmm)
    setValue("endTimeNextDay", offset > 0)
    if (timing) {
      setValue("endedAt", timing.endedAt)
      setValue("timezone", timing.timezone)
    }
    setTimeErrors(e => ({ ...e, endTime: false }))
    saveFormNow({ ...(timing ?? { endTime: hhmm }), endTimeNextDay: offset > 0 })
  }

  function stepEndDay(key: string) {
    if (!savedStartKey) return
    const offset = daysBetweenDateKeys(savedStartKey, key)
    if (offset == null || offset < 0) return
    setEndDayTouched(true)
    const endTime = getValues("endTime")
    if (endTime) requestEndWallClock(endTime, offset)
  }

  function applyTemplate(tpl: Template) {
    const currentDevs: string[] = watch("airwayDevices") ?? []
    const currentTech: string[] = watch("techniques") ?? []
    if (currentDevs.length || currentTech.length) {
      if (!window.confirm(t("intraop.timeline.confirmTemplate", { label: t(tpl.labelKey) }))) return
    }
    setValue("techniques", tpl.techniques)
    setValue("airwayDevices", tpl.airwayDevices)
    if (tpl.airwayTools) setValue("airwayTools", tpl.airwayTools)
    const MON_FIELDS = ["ecg","spO2Monitor","nbpMonitor","etco2Monitor","tempMonitor","invasiveBP","cvpMonitor","paCatheter","tee","bis","entropyMonitor","nirsMonitor","evokedPotentials","tofMonitor","urinaryCatheter","stomachTube"] as const satisfies readonly (keyof IntraopFormFields)[]
    MON_FIELDS.forEach(f => setValue(f, tpl.monitoring[f] ?? false))
    monDefaultsAppliedRef.current = true
    const ADVANCED = ["etco2Monitor","tempMonitor","invasiveBP","cvpMonitor","paCatheter","tee","bis","entropyMonitor","nirsMonitor","evokedPotentials","tofMonitor","urinaryCatheter","stomachTube"] as const
    if (ADVANCED.some(f => tpl.monitoring[f])) setAdvancedMonOpen(true)
    const suboptions: readonly string[] = AIRWAY_DEVICES_WITH_SUBOPTIONS
    const firstSub = tpl.airwayDevices.find(device => suboptions.includes(device))
    if (firstSub) setAirwayExpandedDevice(firstSub)
    setShowTemplates(false)
  }

  return (
    <SectionCard title={t("intraop.timeline.title")}>
      {/* Quick Setup */}
      <div>
        <button type="button"
          onClick={() => setShowTemplates(v => !v)}
          className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors border border-slate-200 dark:border-[#333] rounded-lg px-3 py-1.5 hover:bg-slate-50 dark:hover:bg-[#1e1e1e]">
          <span className={`transition-transform text-xs ${showTemplates ? "rotate-90" : ""}`}>▶</span>
          {t("intraop.timeline.quickSetup")}
        </button>
        {showTemplates && (
          <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {TEMPLATES.map(tpl => (
              <button key={tpl.id} type="button"
                onClick={() => applyTemplate(tpl)}
                className="text-left rounded-lg border-2 border-slate-200 dark:border-[#333] px-3 py-2.5 hover:border-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/10 dark:hover:border-blue-600 transition-all group">
                <p className="text-sm font-semibold text-slate-700 dark:text-slate-200 group-hover:text-blue-700 dark:group-hover:text-blue-300">{t(tpl.labelKey)}</p>
                <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">{t(tpl.descKey)}</p>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* START CASE: one button; the time is chosen in the floating card it opens */}
        <div className="relative space-y-1">
          <div className={`flex items-center gap-2 ${timeErrors.startTime ? "ring-2 ring-red-400 rounded-lg p-0.5" : ""}`}>
            <Controller name="startTime" control={control} render={({ field }) => (
              field.value
                // Once start time is set the field is locked — show as read-only badge
                ? <span data-testid="intraop-start-locked" className="text-xs font-semibold px-3 py-1.5 rounded-full border-2 border-blue-500 bg-blue-500 text-white whitespace-nowrap font-mono">{t("intraop.timeline.startCase")} · {savedStartKey ? `${formatDay(savedStartKey)} · ` : ""}{field.value} <span className="text-xs font-normal opacity-70 ml-1">{t("intraop.timeline.locked")}</span></span>
                : <></>
            )} />
            {!watch("startTime") && !watch("endTime") && (
              <button type="button" data-popover-opener
                onClick={() => openPopover("start", nowHHMM(caseZone()))}
                className="text-xs font-semibold px-3 py-1.5 rounded-full border-2 border-blue-400 text-blue-500 hover:bg-blue-500 hover:text-white transition-colors whitespace-nowrap">
                {t("intraop.timeline.startCase")}
              </button>
            )}
          </div>
          {timeErrors.startTime && <p className="text-xs font-semibold text-red-600 dark:text-red-400">{t("intraop.timeline.required")}</p>}
          {!watch("startTime") && popover === "start" && (
            <CasePopover onClose={closePopover} closeLabel={t("common.close")} testId="intraop-start-popover" tone="start">
              <button type="button" data-testid="intraop-start-now"
                onClick={() => { applyStartInstant(serverNow()); closePopover() }}
                className="w-full min-h-11 text-sm font-semibold px-3 py-2 rounded-lg bg-blue-500 hover:bg-blue-600 text-white transition-colors">
                {t("intraop.timeline.startNow")}
              </button>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-500">{t("intraop.timeline.startAt")}</span>
                <DayStepper value={chosenStartKey} onChange={setStartDayKey} todayKey={todayKey} min={shiftDateKey(todayKey, -14)} max={todayKey} locale={dateLocale} label={t("intraop.timeline.startDate")} testId="intraop-start-day" />
              </div>
              <TimeWheel value={wheel} onChange={setWheel} labels={wheelCopy} />
              <button type="button" data-testid="intraop-start-confirm"
                onClick={() => { closePopover(); applyStartWallClock(formatClockTime(wheel)) }}
                className="w-full min-h-11 text-sm font-semibold px-4 py-2 rounded-lg bg-indigo-500 hover:bg-indigo-600 text-white transition-colors">
                {t("intraop.timeline.confirm")}
              </button>
            </CasePopover>
          )}
        </div>

        {/* END CASE: the same card; once ended, the end day and a time chip that opens it to change the end */}
        <div className="relative space-y-1">
          <div className={`flex items-center gap-2 flex-wrap ${timeErrors.endTime ? "ring-2 ring-red-400 rounded-lg p-0.5" : ""}`}>
            {/* The end date: the start's, the next day when the end time is earlier. */}
            {watch("endTime") ? <DayStepper
              value={savedEndKey ?? savedStartKey ?? todayKey}
              onChange={stepEndDay}
              todayKey={todayKey}
              min={savedStart && zoneNow && watch("endTime") ? earliestEndDateKey(savedStart, watch("endTime")!, zoneNow) : savedStartKey}
              max={savedStartKey ? shiftDateKey(savedStartKey, 2) : null}
              locale={dateLocale}
              label={t("intraop.timeline.endDate")}
              disabled={!savedStartKey || !watch("endTime")}
              testId="intraop-end-day"
            /> : null}
            {watch("endTime") ? (
              <button type="button" data-popover-opener data-testid="intraop-end-time" onClick={() => openPopover("end", watch("endTime") ?? nowHHMM(caseZone()))}
                className="text-xs font-semibold px-3 py-1.5 rounded-full border-2 border-red-500 bg-red-500 text-white hover:bg-red-600 whitespace-nowrap font-mono transition-colors">
                {t("intraop.timeline.endCase")} · {watch("endTime")}
              </button>
            ) : null}
            {!watch("endTime") && (
              <button type="button" data-popover-opener
                onClick={() => openPopover("end", nowHHMM(caseZone()))}
                className="text-xs font-semibold px-3 py-1.5 rounded-full border-2 border-red-400 text-red-500 hover:bg-red-500 hover:text-white transition-colors whitespace-nowrap">
                {t("intraop.timeline.endCase")}
              </button>
            )}
          </div>
          {timeErrors.endTime && <p className="text-xs font-semibold text-red-600 dark:text-red-400">{t("intraop.timeline.required")}</p>}
          {pendingEnd && (
            <EndCorrectionReasons
              t={t}
              onChoose={reason => { setValue("endCorrectionReason", reason); applyEndWallClock(pendingEnd.hhmm, pendingEnd.dayOffset); setPendingEnd(null) }}
              onCancel={() => setPendingEnd(null)}
            />
          )}
          {(durationMinutesBetween(savedStart, savedEnd) ?? 0) > 24 * 60 && (
            <p className="text-xs font-semibold text-amber-600 dark:text-amber-400" data-testid="intraop-longer-than-day">{t("intraop.timeline.longerThanDay")}</p>
          )}
          {popover === "end" && (
            <CasePopover onClose={closePopover} closeLabel={t("common.close")} testId="intraop-end-popover" tone="end">
              {!watch("endTime") ? (
                <Controller name="endTime" control={control} render={({ field }) => (
                  <button type="button" data-testid="intraop-end-now"
                    onClick={() => {
                      const now = serverNow()
                      const zone = caseZone()
                      const timing = zone ? buildIntraopEndTiming(now, zone) : null
                      const endTime = timing?.endTime ?? nowHHMM(caseZone())
                      const endKey = zone ? localDateKey(now, zone) : null
                      const nextDay = !!savedStartKey && !!endKey && (daysBetweenDateKeys(savedStartKey, endKey) ?? 0) > 0
                      field.onChange(endTime)
                      setValue("endTimeNextDay", nextDay)
                      if (timing) {
                        setValue("endedAt", timing.endedAt)
                        setValue("timezone", timing.timezone)
                      }
                      setTimeErrors(e => ({ ...e, endTime: false }))
                      saveFormNow(timing ?? { endTime })
                      closePopover()
                    }}
                    className="w-full min-h-11 text-sm font-semibold px-3 py-2 rounded-lg bg-red-500 hover:bg-red-600 text-white transition-colors">
                    {t("intraop.timeline.endNow")}
                  </button>
                )} />
              ) : null}
              {askedForEnd ? <p data-testid="intraop-end-asked" className="text-xs font-semibold text-amber-700 dark:text-amber-400">{t("intraop.timeline.pastCaseAsk")}</p> : null}
              <TimeWheel value={wheel} onChange={setWheel} labels={wheelCopy} />
              {endDurationLabel ? <p data-testid="intraop-end-duration" className="text-center text-xs font-semibold text-slate-500 dark:text-slate-400">{t("intraop.timeline.duration")}: {endDurationLabel}</p> : null}
              <button type="button" data-testid="intraop-end-confirm" disabled={endAtStart}
                onClick={() => { requestEndWallClock(formatClockTime(wheel)); closePopover() }}
                className="w-full min-h-11 text-sm font-semibold px-4 py-2 rounded-lg bg-indigo-500 hover:bg-indigo-600 text-white transition-colors disabled:cursor-not-allowed disabled:opacity-40">
                {t("intraop.timeline.confirm")}
              </button>
            </CasePopover>
          )}
        </div>
      </div>
    </SectionCard>
  )
}
