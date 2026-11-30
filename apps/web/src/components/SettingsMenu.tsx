"use client"

import { useState, useEffect, useRef } from "react"
import { downloadPersonalExport, requestRole } from "@/lib/account-actions"
import { Settings, Sun, Moon, X, User, LayoutList, Rows3, PanelRight } from "lucide-react"
import { useCaseLayout } from "@/hooks/useCaseLayout"
import type { ScreenLayout } from "@/lib/case-layout"
import { applyUiScale, parseUiScale, UI_SCALE_COOKIE, UI_SCALE_DEFAULT } from "@/lib/ui-scale"
import { useRouter } from "next/navigation"
import { useTranslations } from "next-intl"
import { caseOutbox } from "@/lib/case-outbox"
import { FavouritesEditor } from "@/components/intraop/FavouritesEditor"
import { displayClinicalCode } from "@/lib/clinical-display"
import { normalizeAutoFillVitalsPreferences } from "@lospor/core/intraop-vitals"
import { NO_INSTITUTION_ID } from "@lospor/core/account"
import { patchWebClinicalPreferences, syncWebClinicalPreferences } from "@/lib/clinical-preferences-web"
import { useAccountLocale } from "@/hooks/useAccountLocale"
import { SettingRow, Toggle } from "@/components/settings/SettingControls"
import { VitalEpisodeSetting } from "@/components/settings/VitalEpisodeSetting"
import { AutomationGroupsSetting } from "@/components/settings/AutomationGroupsSetting"
import { EnergyKnobSkinSetting } from "@/components/settings/EnergyKnobSkinSetting"
import { AirwayScreenSetting } from "@/components/settings/AirwayScreenSetting"
import { VascularScreenSetting } from "@/components/settings/VascularScreenSetting"
import { MonitoringScreenSetting } from "@/components/settings/MonitoringScreenSetting"
import { EquipmentScreenSetting } from "@/components/settings/EquipmentScreenSetting"
import { TechniqueScreenSetting } from "@/components/settings/TechniqueScreenSetting"
import { EventsScreenSetting } from "@/components/settings/EventsScreenSetting"
import { FluidScreenSetting } from "@/components/settings/FluidScreenSetting"
import { EventLogScreenSetting } from "@/components/settings/EventLogScreenSetting"
import { BulgarianNamesSettings } from "@/components/settings/BulgarianNamesSettings"
import { useFavouriteOptions } from "@/components/settings/useFavouriteOptions"
import { useUnitSettings } from "@/components/settings/useUnitSettings"
import { PillGroup } from "@/components/settings/PillGroup"
import { UiScaleSetting } from "@/components/settings/UiScaleSetting"
import { OverflowCueScroll } from "@/components/ui/OverflowCueScroll"

type Category = "account" | "appearance" | "units" | "clinicalDefaults" | "smartFunctions" | "access" | "privacy"

type RoleReq = { id: string; status: string; requestedAt: string; resolvedAt: string | null } | null

export function SettingsMenu({ userName, institutionId, institutionName, currentLocale, role, lastLoginAt }: {
  userName?: string | null
  institutionId?: string | null
  institutionName?: string | null
  currentLocale?: string
  role?: string
  lastLoginAt?: string | null
}) {
  const t = useTranslations()
  const [open, setOpen]                     = useState(false)
  const [modalOpen, setModalOpen]           = useState(false)
  const [category, setCategory]             = useState<Category>("account")
  const [instEdit, setInstEdit]             = useState(false)
  const [instList, setInstList]             = useState<{ id: string; name: string; city: string }[]>([])
  const [instQuery, setInstQuery]           = useState("")
  const [instSaving, setInstSaving]         = useState(false)
  const [currentInstName, setCurrentInstName] = useState(institutionName ?? "")
  // A move is a request now, not an edit, so the menu reports its outcome
  // instead of silently relabelling the institution. Leaving is the exception:
  // it applies at once, so it reports where you landed, not what you asked for.
  const [instRequest, setInstRequest] = useState<{ state: "none" | "pending" | "error" | "left"; name: string }>({ state: "none", name: "" })
  const [confirmLeave, setConfirmLeave] = useState(false)
  // Somebody already in "Без институция" has nothing to leave.
  const canLeave = Boolean(institutionId) && institutionId !== NO_INSTITUTION_ID
  const [dark, setDark]             = useState(false)
  const [caseLayout, setCaseLayout] = useCaseLayout()
  const [uiScale, setUiScale] = useState(UI_SCALE_DEFAULT)
  useEffect(() => {
    const stored = document.cookie.split("; ").find(item => item.startsWith(`${UI_SCALE_COOKIE}=`))?.split("=")[1]
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one read of the stored size on mount
    setUiScale(parseUiScale(stored))
  }, [])
  function changeUiScale(next: number) {
    const value = parseUiScale(next)
    setUiScale(value)
    applyUiScale(value)
  }
  const [ttLayout, setTtLayout]     = useState<"expand" | "scroll">("scroll")
  const [defMon, setDefMon]         = useState<"standard" | "advanced">("standard")
  const [vitalsExp, setVitalsExp]   = useState(true)
  const [autoFill, setAutoFill]     = useState(false)
  const [autoFillBP, setAutoFillBP] = useState(false)
  const [autoFillBg, setAutoFillBg] = useState(false)
  const { locale, switchLocale }    = useAccountLocale(currentLocale)
  const [exporting, setExporting]   = useState(false)
  const [exportError, setExportError] = useState("")

  const { favDrugOptions, favInfusionOptions, setFavDrugs, setFavInfusions, favSaving, selectedFavDrugs, selectedFavInfusions, saveFavourites } = useFavouriteOptions()
  const { heightUnit, weightUnit, temperatureUnit, etco2Unit, cvpUnit, loadStoredUnits, applyServerUnits, applyHeightUnit, applyWeightUnit, applyTemperatureUnit, applyEtco2Unit, applyCvpUnit } = useUnitSettings()
  const [roleReq, setRoleReq]       = useState<RoleReq | undefined>(undefined)
  const [reqLoading, setReqLoading] = useState(false)
  const router   = useRouter()
  const menuRef  = useRef<HTMLDivElement>(null)

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- one-time mount sync
       reading many localStorage preference keys into matching state; none of
       these need cross-tab live updates via useSyncExternalStore, they're
       just the initial-render values (localStorage isn't readable during SSR). */
    const storedTheme = localStorage.getItem("theme")
    const isDark = storedTheme !== "light" // default to dark when nothing stored
    setDark(isDark)
    document.documentElement.classList.toggle("dark", isDark)
    if (!storedTheme) document.cookie = "theme=dark; path=/; max-age=31536000; SameSite=Lax"

    const tt = localStorage.getItem("timetableLayout")
    if (tt === "expand" || tt === "scroll") setTtLayout(tt)

    const dm = localStorage.getItem("defaultMonitoring")
    if (dm === "standard" || dm === "advanced") setDefMon(dm as "standard" | "advanced")

    setVitalsExp(localStorage.getItem("vitalsExpanded") !== "false")
    const autoFillPreferences = normalizeAutoFillVitalsPreferences({
      enabled: localStorage.getItem("autoFillVitals") === "on",
      includeBloodPressure: localStorage.getItem("autoFillBP") === "on",
      backfillOnReopen: localStorage.getItem("autoFillBackground") === "on",
    })
    setAutoFill(autoFillPreferences.enabled)
    setAutoFillBP(autoFillPreferences.includeBloodPressure)
    setAutoFillBg(autoFillPreferences.backfillOnReopen)

    loadStoredUnits()

    void syncWebClinicalPreferences().then(preferences => {
      setDefMon(preferences.defaultMonitoring)
      setTtLayout(preferences.timetableLayout)
      setVitalsExp(preferences.vitalsChartExpanded)
      setAutoFill(preferences.autoFillVitals.enabled)
      setAutoFillBP(preferences.autoFillVitals.includeBloodPressure)
      setAutoFillBg(preferences.autoFillVitals.backfillOnReopen)
      applyServerUnits(preferences.units)
      setFavDrugs(preferences.intraopFavouriteDrugs)
      setFavInfusions(preferences.intraopFavouriteInfusions)
    }).catch(() => {})

    // Fetch role request status for non-admin users
    if (role === "MEMBER" || role === "CLINICIAN" || role === "RESEARCHER" || role === "HEAD_OF_DEPT") {
      fetch("/api/role-request").then(r => r.json()).then(setRoleReq).catch(() => setRoleReq(null))
    }
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [role, loadStoredUnits, applyServerUnits, setFavDrugs, setFavInfusions])

  useEffect(() => {
    if (!open) return
    function onDown(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener("mousedown", onDown)
    return () => document.removeEventListener("mousedown", onDown)
  }, [open])

  function setSetting(key: string, value: string) {
    localStorage.setItem(key, value)
    window.dispatchEvent(new StorageEvent("storage", { key, newValue: value }))
  }

  function applyTheme(next: boolean) {
    setDark(next)
    document.documentElement.classList.toggle("dark", next)
    setSetting("theme", next ? "dark" : "light")
    document.cookie = `theme=${next ? "dark" : "light"}; path=/; max-age=31536000; SameSite=Lax`
  }
  function applyTtLayout(mode: "expand" | "scroll") {
    setTtLayout(mode)
    setSetting("timetableLayout", mode)
    void patchWebClinicalPreferences({ timetableLayout: mode })
  }
  function applyDefMon(mode: "standard" | "advanced") {
    setDefMon(mode)
    void patchWebClinicalPreferences({ defaultMonitoring: mode })
  }
  function applyVitalsExp(val: boolean) {
    setVitalsExp(val)
    setSetting("vitalsExpanded", val ? "true" : "false")
    void patchWebClinicalPreferences({ vitalsChartExpanded: val })
  }
  function applyAutoFill(val: boolean) {
    setAutoFill(val)
    if (!val) {
      setAutoFillBP(false)
      setAutoFillBg(false)
    }
    void patchWebClinicalPreferences({
      autoFillVitals: {
        enabled: val,
        includeBloodPressure: val ? autoFillBP : false,
        backfillOnReopen: val ? autoFillBg : false,
      },
    })
  }
  function applyAutoFillBP(val: boolean) {
    setAutoFillBP(val)
    void patchWebClinicalPreferences({ autoFillVitals: { includeBloodPressure: val } })
  }
  function applyAutoFillBg(val: boolean) {
    setAutoFillBg(val)
    void patchWebClinicalPreferences({ autoFillVitals: { backfillOnReopen: val } })
  }

  const isMember = role === "MEMBER" || role === "CLINICIAN" || role === "RESEARCHER"
  const isHOD    = role === "HEAD_OF_DEPT"

  async function submitRoleRequest() {
    setReqLoading(true)
    const granted = await requestRole<typeof roleReq>()
    if (granted) setRoleReq(granted)
    setReqLoading(false)
  }

  // The request, the filename and the anchor-click dance live in
  // @/lib/personal-export; what stays here is the spinner and the error line.
  async function runPersonalExport() {
    setExporting(true)
    setExportError("")
    try {
      await downloadPersonalExport(t("settings.exportDataError"))
    } catch (error) {
      setExportError(error instanceof Error ? error.message : t("settings.exportDataError"))
    } finally {
      setExporting(false)
    }
  }

  const CATS: { id: Category; label: string }[] = [
    { id: "account", label: t("settings.cats.account") },
    { id: "smartFunctions", label: t("settings.cats.smartFunctions") },
    { id: "clinicalDefaults", label: t("settings.cats.clinicalDefaults") },
    { id: "appearance", label: t("settings.cats.appearance") },
    { id: "units",      label: t("settings.cats.units")        },
    ...(role !== "ADMIN" && role !== "ANAESTHESIA_NURSE" && role !== "ANAESTHESIA_SENIOR_NURSE" ? [{ id: "access" as Category, label: t("settings.cats.access") }] : []),
    { id: "privacy",    label: t("settings.cats.privacy")    },
  ]

  const [deleteConfirm, setDeleteConfirm] = useState("")
  const [deleting, setDeleting]           = useState(false)

  // Offline save tray (IndexedDB) — count shown/cleared from the privacy tab
  const [queuedSaves, setQueuedSaves] = useState<number | null>(null)
  useEffect(() => {
    if (!modalOpen || category !== "privacy") return
    caseOutbox.summary().then(s => setQueuedSaves(s.count)).catch(() => setQueuedSaves(null))
  }, [modalOpen, category])

  return (
    <>
      <div className="relative" ref={menuRef}>
        <button type="button" data-testid="account-settings-trigger" onClick={() => { setOpen(false); setModalOpen(true) }}
          aria-label={t("settings.accountSettings")} aria-haspopup="dialog" aria-expanded={modalOpen}
          title={t("settings.accountSettings")}
          className={`p-2 rounded-lg pointer-coarse:min-h-11 pointer-coarse:min-w-11 pointer-coarse:inline-flex pointer-coarse:items-center pointer-coarse:justify-center transition-colors ${
            open || modalOpen
              ? "bg-slate-100 dark:bg-[#2a2a2a] text-slate-700 dark:text-slate-200"
              : "text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#2a2a2a]"
          }`}>
          <Settings className="h-4 w-4" />
        </button>

        {open && (
          <div className="absolute right-0 top-full mt-2 w-52 rounded-xl border border-slate-200 dark:border-[#2e2e2e] bg-white dark:bg-[#1c1c1c] shadow-xl z-50 overflow-hidden">
            {(userName || currentInstName) && (
              <div className="px-4 py-3 border-b border-slate-100 dark:border-[#2a2a2a] space-y-1">
                {userName && <p className="text-sm font-semibold text-slate-800 dark:text-slate-100 truncate">{userName}</p>}
                {instRequest.state === "pending" ? (
                  <p className="text-xs text-amber-600 dark:text-amber-400">
                    {t("settings.institutionRequestPending", { institution: instRequest.name })}
                  </p>
                ) : instRequest.state === "left" ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {t("settings.institutionLeft", { institution: instRequest.name })}
                  </p>
                ) : instRequest.state === "error" ? (
                  <p className="text-xs text-red-500">{t("settings.institutionRequestFailed")}</p>
                ) : !instEdit ? (
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-1">
                      <p className="text-xs text-slate-400 dark:text-slate-500 truncate">{currentInstName || t("settings.noInstitution")}</p>
                      <button type="button" onClick={async () => {
                        if (!instList.length) {
                          const data = await fetch("/api/institutions").then(r => r.json())
                          setInstList(data)
                        }
                        setInstEdit(true)
                      }} className="text-xs text-blue-500 hover:underline shrink-0">{t("settings.edit")}</button>
                    </div>
                    {/* Leaving is not the same as joining: it grants nobody
                        anything, so it needs nobody's approval and applies at
                        once. Confirmed first because it is still a change to
                        who can see your future cases. Cases already recorded
                        keep the institution they were recorded at. */}
                    {canLeave && (confirmLeave ? (
                      <div className="flex items-center gap-2">
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {t("settings.leaveInstitutionConfirm")}
                        </p>
                        <button type="button" disabled={instSaving} onClick={async () => {
                          setInstSaving(true)
                          const res = await fetch("/api/user/institution-request", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ institutionId: NO_INSTITUTION_ID }),
                          })
                          if (res.ok) {
                            const body = await res.json().catch(() => null)
                            const name = body?.requestedInstitution?.name ?? t("settings.noInstitution")
                            setCurrentInstName(name)
                            setInstRequest({ state: "left", name })
                          } else {
                            setInstRequest({ state: "error", name: "" })
                          }
                          setConfirmLeave(false)
                          setInstSaving(false)
                        }} className="text-xs font-semibold text-red-500 hover:underline shrink-0">
                          {t("settings.leaveInstitution")}
                        </button>
                        <button type="button" onClick={() => setConfirmLeave(false)}
                          className="text-xs text-slate-400 hover:text-slate-600 shrink-0">{t("settings.cancel")}</button>
                      </div>
                    ) : (
                      <button type="button" onClick={() => setConfirmLeave(true)}
                        className="text-xs text-slate-400 hover:text-red-500 hover:underline">
                        {t("settings.leaveInstitution")}
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="space-y-1">
                    <input value={instQuery} onChange={e => setInstQuery(e.target.value)}
                      placeholder={t("settings.searchInstitution")}
                      className="w-full text-xs rounded border border-slate-200 dark:border-[#3a3a3a] bg-white dark:bg-[#1c1c1c] px-2 py-1 focus:outline-none focus:ring-1 focus:ring-blue-500" />
                    <div className="max-h-28 overflow-y-auto rounded border border-slate-100 dark:border-[#2a2a2a]">
                      {(instQuery
                        ? instList.filter(i => i.name.toLowerCase().includes(instQuery.toLowerCase()) || i.city.toLowerCase().includes(instQuery.toLowerCase()))
                        : instList
                      ).slice(0, 20).map(inst => (
                        <button key={inst.id} type="button" disabled={instSaving}
                          onClick={async () => {
                            setInstSaving(true)
                            // This used to PATCH /api/user with institutionId and
                            // then update the label as though it had worked. That
                            // endpoint does not accept the field — institutional
                            // membership is what lets a head of department see
                            // your cases, so moving needs their agreement. The
                            // control now files a request and says so.
                            const res = await fetch("/api/user/institution-request", {
                              method: "POST",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ institutionId: inst.id }),
                            })
                            setInstRequest(res.ok
                              ? { state: "pending", name: `${inst.name} — ${inst.city}` }
                              : { state: "error", name: "" })
                            setInstEdit(false)
                            setInstQuery("")
                            setInstSaving(false)
                          }}
                          className="w-full text-left px-2 py-1 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#242424]">
                          {inst.name} <span className="text-slate-400">{inst.city}</span>
                        </button>
                      ))}
                    </div>
                    <button type="button" onClick={() => { setInstEdit(false); setInstQuery("") }}
                      className="text-xs text-slate-400 hover:text-slate-600">{t("settings.cancel")}</button>
                  </div>
                )}
              </div>
            )}
            <div className="py-1">
              <button type="button" onClick={() => { setOpen(false); router.push("/account") }}
                className="w-full flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#2a2a2a] transition-colors">
                <User className="h-4 w-4" /> {t("settings.viewProfile")}
              </button>
              <button type="button"
                onClick={() => { setOpen(false); setModalOpen(true) }}
                className="w-full flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#2a2a2a] transition-colors">
                <Settings className="h-4 w-4" /> {t("settings.title")}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ── Settings modal ──────────────────────────────────────────── */}
      {modalOpen && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/50 p-4"
          onClick={() => setModalOpen(false)}>
          {/* Proper dialog semantics: screen readers announce it as a modal,
              and the onboarding tour uses the same signal to hold off rather
              than popping up on top of an open dialog. */}
          <div role="dialog" aria-modal="true" aria-label={t("settings.accountSettings")}
            className="bg-white dark:bg-[#1c1c1c] rounded-2xl shadow-2xl w-full max-w-xl h-[min(80vh,40rem)] flex overflow-hidden"
            onClick={e => e.stopPropagation()}>

            {/* Sidebar */}
            <div className="w-40 shrink-0 bg-slate-50 dark:bg-[#161616] border-r border-slate-200 dark:border-[#2a2a2a] py-5">
              <p className="px-4 text-xs font-bold uppercase tracking-widest text-slate-400 dark:text-slate-500 mb-3">{t("settings.title")}</p>
              {CATS.map(cat => (
                <button key={cat.id} type="button" onClick={() => setCategory(cat.id)}
                  className={`w-full text-left px-4 py-2.5 text-sm font-medium transition-colors ${
                    category === cat.id
                      ? "bg-white dark:bg-[#242424] text-slate-900 dark:text-white border-r-2 border-blue-600"
                      : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-white/50 dark:hover:bg-[#1e1e1e]"
                  }`}>
                  {cat.label}
                </button>
              ))}
            </div>

            {/* Content */}
            <div className="flex-1 flex flex-col min-h-0">
              <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-[#2a2a2a] shrink-0">
                <h2 className="text-base font-semibold text-slate-800 dark:text-slate-100">
                  {CATS.find(c => c.id === category)?.label}
                </h2>
                <button type="button" onClick={() => setModalOpen(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#2a2a2a] transition-colors">
                  <X className="h-4 w-4" />
                </button>
              </div>

              <OverflowCueScroll
                className="flex-1"
                contentClassName="h-full px-6"
                testId="settings-content"
                startLabel={t("settings.scrollUp")}
                endLabel={t("settings.scrollDown")}
              >
                {category === "account" && (
                  <div className="py-4 space-y-4">
                    <div className="rounded-xl bg-slate-50 dark:bg-[#1a1a1a] border border-slate-100 dark:border-[#2a2a2a] px-4 py-4">
                      <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">{userName || institutionName || "—"}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{t("settings.profileAccountDesc")}</p>
                    </div>
                    <button type="button" onClick={() => { setModalOpen(false); router.push("/account") }}
                      className="w-full rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-500 transition-colors">
                      {t("settings.viewProfile")}
                    </button>
                    <button type="button" data-testid="account-actions" onClick={() => { setModalOpen(false); setOpen(true) }}
                      className="w-full rounded-lg border border-slate-200 dark:border-[#333] px-4 py-2.5 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-400 transition-colors">
                      {t("settings.accountActions")}
                    </button>
                  </div>
                )}

                {category === "appearance" && (
                  <>
                    <SettingRow label={t("settings.theme")}>
                      <PillGroup value={dark ? "dark" : "light"} onChange={v => applyTheme(v === "dark")}
                        options={[
                          { value: "light", label: t("settings.themeLight"), icon: <Sun className="h-3 w-3" /> },
                          { value: "dark",  label: t("settings.themeDark"),  icon: <Moon className="h-3 w-3" /> },
                        ]} />
                    </SettingRow>

                    <SettingRow label={t("settings.language")}>
                        <PillGroup value={locale} onChange={switchLocale}
                        options={[
                          { value: "bg", label: "Български" },
                          { value: "en", label: "English" },
                        ]} />
                    </SettingRow>

                    <EnergyKnobSkinSetting />

                    {/* Everything on the page larger or smaller, on this device (10.0.0). */}
                    <SettingRow label={t("settings.uiScale")} description={t("settings.uiScaleDesc")}>
                      <UiScaleSetting value={uiScale} onChange={changeUiScale} />
                    </SettingRow>

                    <BulgarianNamesSettings />
                  </>
                )}

                {category === "clinicalDefaults" && (
                  <>
                    <p className="text-xs text-slate-400 dark:text-slate-500 pt-2 pb-1 leading-relaxed">
                      {t("settings.clinicalDefaultsDesc")}
                    </p>
                    <SettingRow label={t("settings.timetableLayout")} description={t("settings.timetableLayoutDesc")}>
                      <PillGroup value={ttLayout} onChange={v => applyTtLayout(v as "expand" | "scroll")}
                        options={[
                          { value: "expand", label: t("settings.layoutStacked")    },
                          { value: "scroll", label: t("settings.layoutScrollable") },
                        ]} />
                    </SettingRow>
                    <SettingRow label={t("settings.defaultMonitoring")} description={t("settings.defaultMonitoringDesc")}>
                      <PillGroup value={defMon} onChange={v => applyDefMon(v as "standard" | "advanced")}
                        options={[
                          { value: "standard", label: t("settings.monitoringStandard") },
                          { value: "advanced", label: t("settings.monitoringAdvanced") },
                        ]} />
                    </SettingRow>
                    <SettingRow label={t("settings.vitalsChart")} description={t("settings.vitalsChartDesc")}>
                      <Toggle label={t("settings.vitalsChart")} value={vitalsExp} onChange={applyVitalsExp} />
                    </SettingRow>
                  </>
                )}

                {category === "units" && (
                  <>
                    <p className="text-xs text-slate-400 dark:text-slate-500 pt-2 pb-1 leading-relaxed">
                      {t("settings.unitsDescription")}
                    </p>
                    <SettingRow label={t("settings.height")}>
                      <PillGroup value={heightUnit} onChange={v => applyHeightUnit(v as "cm" | "in")}
                        options={[
                          { value: "cm", label: "cm" },
                          { value: "in", label: "in" },
                        ]} />
                    </SettingRow>
                    <SettingRow label={t("settings.weight")}>
                      <PillGroup value={weightUnit} onChange={v => applyWeightUnit(v as "kg" | "lb")}
                        options={[
                          { value: "kg", label: "kg" },
                          { value: "lb", label: "lb" },
                        ]} />
                    </SettingRow>
                    <SettingRow label={t("settings.temperature")}>
                      <PillGroup value={temperatureUnit} onChange={v => applyTemperatureUnit(v as "C" | "F")}
                        options={[
                          { value: "C", label: "°C" },
                          { value: "F", label: "°F" },
                        ]} />
                    </SettingRow>
                    <SettingRow label="EtCO₂">
                      <PillGroup value={etco2Unit} onChange={v => applyEtco2Unit(v as "mmHg" | "kPa")}
                        options={[
                          { value: "mmHg", label: "mmHg" },
                          { value: "kPa",  label: "kPa" },
                        ]} />
                    </SettingRow>
                    <SettingRow label="CVP">
                      <PillGroup value={cvpUnit} onChange={v => applyCvpUnit(v as "cmH2O" | "mmHg")}
                        options={[
                          { value: "cmH2O", label: "cmH₂O" },
                          { value: "mmHg",  label: "mmHg" },
                        ]} />
                    </SettingRow>
                  </>
                )}

                {category === "smartFunctions" && (
                  <>
                    <p className="text-xs text-slate-400 dark:text-slate-500 pt-2 pb-1 leading-relaxed">
                      {t("settings.smartFunctionsDesc")}
                    </p>
                    <AirwayScreenSetting />
                    <VascularScreenSetting />
                    <MonitoringScreenSetting />
                    <EquipmentScreenSetting />
                    <TechniqueScreenSetting />
                    <EventsScreenSetting />
                    <FluidScreenSetting />
                    <EventLogScreenSetting />

                    {/* Account-wide case layout choices belong with the section
                        layouts and SPS controls rather than general appearance. */}
                    <SettingRow label={t("settings.caseLayout")} description={t("settings.caseLayoutDesc")}>
                      <PillGroup value={caseLayout.sidebar ? "sidebar" : "none"} onChange={v => setCaseLayout({ sidebar: v === "sidebar" })}
                        options={[
                          { value: "sidebar", label: t("settings.layoutSidebar"), icon: <PanelRight className="h-3 w-3" /> },
                          { value: "none",    label: t("settings.layoutNoSidebar"), icon: <Rows3 className="h-3 w-3" /> },
                        ]} />
                    </SettingRow>

                    {(["preop", "intraop", "postop"] as const).map(screen => (
                      <SettingRow key={screen} label={t(`settings.screenLayout.${screen}`)} description={caseLayout.sidebar ? t("settings.layoutOverridden") : undefined}>
                        <PillGroup disabled={caseLayout.sidebar} value={caseLayout[screen]} onChange={v => setCaseLayout({ [screen]: v as ScreenLayout })}
                          options={[
                            { value: "tabs",   label: t("settings.layoutSectioned"), icon: <LayoutList className="h-3 w-3" /> },
                            { value: "scroll", label: t("settings.layoutScrollable"), icon: <Rows3 className="h-3 w-3" /> },
                          ]} />
                      </SettingRow>
                    ))}

                    <VitalEpisodeSetting />
                    <AutomationGroupsSetting />
                    <SettingRow label={t("settings.autoFillVitals")} description={t("settings.autoFillVitalsDesc")}>
                      <Toggle label={t("settings.autoFillVitals")} value={autoFill} onChange={applyAutoFill} />
                    </SettingRow>
                    {autoFill && (
                      <div className="ml-4 border-l-2 border-slate-200 dark:border-[#2e2e2e] pl-4">
                        <SettingRow label={t("settings.autoFillBP")} description={t("settings.autoFillBPDesc")}>
                          <Toggle label={t("settings.autoFillBP")} value={autoFillBP} onChange={applyAutoFillBP} />
                        </SettingRow>
                        <SettingRow label={t("settings.autoFillBackground")} description={t("settings.autoFillBackgroundDesc")}>
                          <Toggle label={t("settings.autoFillBackground")} value={autoFillBg} onChange={applyAutoFillBg} />
                        </SettingRow>
                      </div>
                    )}

                    {/* Favourite drugs / infusions — the same server-side
                        shortlist the phone edits, so it follows the clinician
                        between devices rather than living on one of them. */}
                    <div className="pt-4 mt-2 border-t border-slate-100 dark:border-[#2a2a2a] space-y-5">
                      <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                        {t("settings.favouritesDesc")}
                      </p>
                      <FavouritesEditor
                        title={t("settings.favouriteDrugs")}
                        options={favDrugOptions}
                        displayOption={name => displayClinicalCode("option:INTRAOP_DRUG", name, locale, { label: name })}
                        selected={selectedFavDrugs}
                        onSave={next => saveFavourites("intraopFavouriteDrugs", next, setFavDrugs)}
                        saving={favSaving}
                        searchPlaceholder={t("settings.favouritesSearch")}
                        emptyLabel={t("settings.favouritesNoMatch")}
                      />
                      <FavouritesEditor
                        title={t("settings.favouriteInfusions")}
                        options={favInfusionOptions}
                        displayOption={name => displayClinicalCode("option:INTRAOP_INFUSION", name, locale, { label: name })}
                        selected={selectedFavInfusions}
                        onSave={next => saveFavourites("intraopFavouriteInfusions", next, setFavInfusions)}
                        saving={favSaving}
                        searchPlaceholder={t("settings.favouritesSearch")}
                        emptyLabel={t("settings.favouritesNoMatch")}
                      />
                    </div>
                  </>
                )}

                {category === "access" && (
                  <div className="py-4 space-y-4">
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false)
                        router.push("/clinical-rules")
                      }}
                      className="w-full rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-left hover:bg-blue-100 dark:border-blue-900 dark:bg-blue-950/20 dark:hover:bg-blue-950/35"
                    >
                      <span className="block text-sm font-semibold text-blue-800 dark:text-blue-200">
                        {t("settings.clinicalRules")}
                      </span>
                      <span className="mt-0.5 block text-xs text-blue-700/80 dark:text-blue-300/80">
                        {t("settings.clinicalRulesDesc")}
                      </span>
                    </button>
                    <div>
                      <p className="text-sm font-semibold text-slate-800 dark:text-slate-100 mb-1">{t("settings.hodAccess")}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                        {t("settings.hodAccessDesc")}
                      </p>
                    </div>

                    {isHOD && (
                      <div className="rounded-lg border border-green-200 dark:border-green-800 bg-green-50 dark:bg-green-900/20 px-4 py-3">
                        <p className="text-sm font-semibold text-green-700 dark:text-green-300">{t("settings.hodApproved")}</p>
                        {roleReq?.resolvedAt && (
                          <p className="text-xs text-green-600 dark:text-green-400 mt-0.5">
                            {t("settings.hodSince")} {new Date(roleReq.resolvedAt).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" })}
                          </p>
                        )}
                      </div>
                    )}

                    {isMember && (() => {
                      const status = roleReq?.status

                      if (status === "PENDING") return (
                        <div className="space-y-2">
                          <button disabled
                            className="w-full py-2 px-4 rounded-lg text-sm font-semibold bg-slate-100 dark:bg-[#2a2a2a] text-slate-400 dark:text-slate-500 border border-slate-200 dark:border-[#3a3a3a] cursor-not-allowed">
                            {t("settings.requestPending")}
                          </button>
                          <p className="text-xs text-slate-400 dark:text-slate-500 text-center">
                            {t("settings.awaitingReview")}
                          </p>
                        </div>
                      )

                      if (status === "REJECTED") return (
                        <div className="space-y-2">
                          <div className="rounded-lg border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-900/20 px-3 py-2 text-xs text-red-600 dark:text-red-400">
                            {t("settings.previousRejected")}
                          </div>
                          <button onClick={submitRoleRequest} disabled={reqLoading}
                            className="w-full py-2 px-4 rounded-lg text-sm font-semibold bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white transition-colors">
                            {reqLoading ? t("settings.submitting") : t("settings.requestHOD")}
                          </button>
                        </div>
                      )

                      return (
                        <button onClick={submitRoleRequest} disabled={reqLoading}
                          className="w-full py-2 px-4 rounded-lg text-sm font-semibold bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white transition-colors">
                          {reqLoading ? t("settings.submitting") : t("settings.requestHOD")}
                        </button>
                      )
                    })()}
                  </div>
                )}

                {category === "privacy" && (
                  <div className="space-y-4 py-2">
                    <div className="rounded-lg bg-slate-50 dark:bg-[#1a1a1a] border border-slate-100 dark:border-[#2a2a2a] px-4 py-3 text-xs text-slate-500 dark:text-slate-400 space-y-1">
                      {lastLoginAt && (
                        <p><span className="font-medium">{t("settings.lastLogin")}</span>{" "}
                          {new Date(lastLoginAt).toLocaleString(locale === "bg" ? "bg-BG" : "en-GB", { dateStyle: "medium", timeStyle: "short" })}
                        </p>
                      )}
                      <p className="text-xs">{t("settings.activeSessions")}</p>
                    </div>

                    <div className="space-y-1">
                      <p className="text-sm font-medium text-slate-700 dark:text-slate-200">{t("settings.exportData")}</p>
                      <p className="text-xs text-slate-400 dark:text-slate-500">
                        {t("settings.exportDataDesc")}
                      </p>
                      <button type="button"
                        onClick={runPersonalExport}
                        disabled={exporting}
                        className="mt-1 text-xs font-semibold px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#3a3a3a] text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#2a2a2a] transition-colors disabled:opacity-60">
                        {exporting ? t("settings.exportingData") : t("settings.downloadData")}
                      </button>
                      {exportError && <p role="alert" className="text-xs text-red-600 dark:text-red-400">{exportError}</p>}
                    </div>

                    <div className="space-y-1 border-t border-slate-100 dark:border-[#2a2a2a] pt-4">
                      <p className="text-sm font-medium text-slate-700 dark:text-slate-200">{t("settings.offlineQueue")}</p>
                      <p className="text-xs text-slate-400 dark:text-slate-500">
                        {t("settings.offlineQueueDesc")}
                      </p>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                          {queuedSaves && queuedSaves > 0
                            ? t("settings.offlineQueueCount", { count: queuedSaves })
                            : t("settings.offlineQueueEmpty")}
                        </span>
                        {queuedSaves !== null && queuedSaves > 0 && (
                          <button type="button"
                            onClick={async () => {
                              await caseOutbox.clearAll().catch(() => {})
                              setQueuedSaves(0)
                            }}
                            className="text-xs font-semibold px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#3a3a3a] text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#2a2a2a] transition-colors">
                            {t("settings.clearOfflineQueue")}
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="space-y-1 border-t border-slate-100 dark:border-[#2a2a2a] pt-4">
                      <p className="text-sm font-medium text-red-600 dark:text-red-400">{t("settings.deleteAccount")}</p>
                      <p className="text-xs text-slate-400 dark:text-slate-500">
                        {t("settings.deleteAccountDesc")}
                      </p>
                      {deleting ? (
                        <p className="text-xs text-slate-400">{t("settings.deleting")}</p>
                      ) : (
                        <div className="space-y-2 mt-2">
                          <input
                            type="text" value={deleteConfirm} onChange={e => setDeleteConfirm(e.target.value)}
                            placeholder={t("settings.typeDeleteToConfirm")}
                            className="w-full text-xs rounded border border-slate-200 dark:border-[#3a3a3a] bg-white dark:bg-[#1c1c1c] px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-red-500 text-slate-700 dark:text-slate-200"
                          />
                          <button type="button"
                             disabled={deleteConfirm !== t("settings.deleteConfirmationWord")}
                            onClick={async () => {
                              setDeleting(true)
                              await fetch("/api/user/delete", { method: "POST" })
                              router.replace("/login"); router.refresh()
                            }}
                            className="w-full text-xs font-semibold px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white transition-colors disabled:opacity-40 disabled:cursor-not-allowed">
                            {t("settings.confirmDeletion")}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </OverflowCueScroll>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
