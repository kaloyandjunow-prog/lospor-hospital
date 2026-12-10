"use client"

import {
  parseClinicalPreferencesPatch,
  type ClinicalPreferences,
  type ClinicalPreferencesPatch,
} from "@lospor/core/clinical-preferences"
import { applyUiScale, UI_SCALE_COOKIE } from "./ui-scale"

/**
 * Theme and text size follow the account (10.13.0): the same on every browser and phone the clinician signs in on.
 * The browser keeps its own copy (localStorage and cookies, so the server draws the first frame right); when the
 * account answers, its values replace it. A browser's own earlier choice fills only what the account has never stored.
 */
function cookie(name: string): string | undefined {
  return document.cookie.split("; ").find(item => item.startsWith(`${name}=`))?.split("=")[1]
}

/** What this browser chose before, as a preferences patch: only the settings it has a stored value for. */
export function readBrowserDisplay(): ClinicalPreferencesPatch {
  if (typeof window === "undefined" || typeof document === "undefined") return {}
  const scale = cookie(UI_SCALE_COOKIE)
  return parseClinicalPreferencesPatch({
    theme: localStorage.getItem("theme"),
    uiScale: scale == null ? undefined : Number(scale),
  })
}

/** Of the browser's choices, only those the account has never stored. */
export function browserDisplayTheServerLacks(browser: ClinicalPreferencesPatch, server: unknown): ClinicalPreferencesPatch {
  const stored = parseClinicalPreferencesPatch(server)
  return {
    ...(browser.theme && stored.theme === undefined ? { theme: browser.theme } : {}),
    ...(browser.uiScale !== undefined && stored.uiScale === undefined ? { uiScale: browser.uiScale } : {}),
  }
}

/** Shows the account's theme and size on this page and keeps them for the next page load. */
export function applyAccountDisplayWeb(preferences: Pick<ClinicalPreferences, "theme" | "uiScale">): void {
  if (typeof window === "undefined" || typeof document === "undefined") return
  const theme = preferences.theme
  document.documentElement.classList.toggle("dark", theme === "dark")
  document.cookie = `theme=${theme}; path=/; max-age=31536000; SameSite=Lax`
  if (localStorage.getItem("theme") !== theme) {
    localStorage.setItem("theme", theme)
    window.dispatchEvent(new StorageEvent("storage", { key: "theme", newValue: theme }))
  }
  if (cookie(UI_SCALE_COOKIE) !== String(preferences.uiScale)) applyUiScale(preferences.uiScale)
}
