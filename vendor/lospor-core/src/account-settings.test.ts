import { describe, expect, it } from "vitest"
import {
  applyClinicalPreferencesPatch,
  combineClinicalPreferencesPatches,
  DEFAULT_CLINICAL_PREFERENCES,
  mergeClinicalPreferences,
  normalizeClinicalPreferences,
  parseClinicalPreferencesPatch,
  parseUiScalePercent,
} from "./clinical-preferences"

/** Settings that used to stay on one device follow the account (10.13.0). */
describe("account-wide display and reminder settings", () => {
  it("start as the apps did: dark, 100 %, the classic timetable, no reminders, every 5 minutes", () => {
    expect(DEFAULT_CLINICAL_PREFERENCES).toMatchObject({ theme: "dark", uiScale: 100, intraopLayout: "classic", caseReminders: false, vitalsReminderMinutes: 5 })
    expect(normalizeClinicalPreferences({})).toMatchObject({ theme: "dark", uiScale: 100, intraopLayout: "classic", caseReminders: false, vitalsReminderMinutes: 5 })
  })

  it("keep only values the apps can show", () => {
    expect(parseClinicalPreferencesPatch({ theme: "sepia", uiScale: "big", intraopLayout: "x", caseReminders: "yes", vitalsReminderMinutes: 7 })).toEqual({})
    expect(parseClinicalPreferencesPatch({ theme: "light", uiScale: 132, intraopLayout: "calm", caseReminders: true, vitalsReminderMinutes: 10 }))
      .toEqual({ theme: "light", uiScale: 130, intraopLayout: "calm", caseReminders: true, vitalsReminderMinutes: 10 })
    expect(parseUiScalePercent(400)).toBe(150)
    expect(parseUiScalePercent(10)).toBe(80)
  })

  it("take the account's choice over the device's, and a device's own choice where the account has none", () => {
    const merged = mergeClinicalPreferences({ theme: "light" }, { theme: "dark", uiScale: 120, intraopLayout: "calm" })
    expect(merged).toMatchObject({ theme: "light", uiScale: 120, intraopLayout: "calm" })
  })

  it("are saved by a patch and combine with later patches", () => {
    const saved = applyClinicalPreferencesPatch({ units: { height: "cm" } }, { theme: "light", caseReminders: true })
    expect(saved).toMatchObject({ theme: "light", caseReminders: true })
    expect(combineClinicalPreferencesPatches({ uiScale: 110 }, { uiScale: 120, vitalsReminderMinutes: 15 })).toEqual({ uiScale: 120, vitalsReminderMinutes: 15 })
  })
})
