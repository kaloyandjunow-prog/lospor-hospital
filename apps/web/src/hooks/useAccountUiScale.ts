"use client"

import { useCallback, useEffect, useState } from "react"
import { patchWebClinicalPreferences, syncWebClinicalPreferences } from "@/lib/clinical-preferences-web"
import { applyUiScale, parseUiScale, UI_SCALE_COOKIE, UI_SCALE_DEFAULT } from "@/lib/ui-scale"

/**
 * The text size for the settings slider (10.13.0): this browser's copy at once, then the account's, and a change is shown
 * at once and saved to the account, so the same size shows on every device.
 */
export function useAccountUiScale(): [number, (next: number) => void] {
  const [uiScale, setUiScale] = useState(UI_SCALE_DEFAULT)
  useEffect(() => {
    let live = true
    const stored = document.cookie.split("; ").find(item => item.startsWith(`${UI_SCALE_COOKIE}=`))?.split("=")[1]
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one read of the stored size on mount
    setUiScale(parseUiScale(stored))
    void syncWebClinicalPreferences().then(preferences => { if (live) setUiScale(preferences.uiScale) }).catch(() => {})
    return () => { live = false }
  }, [])
  const change = useCallback((next: number) => {
    const value = parseUiScale(next)
    setUiScale(value)
    applyUiScale(value)
    void patchWebClinicalPreferences({ uiScale: value })
  }, [])
  return [uiScale, change]
}
