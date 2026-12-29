import { useState } from "react"

/**
 * A new key each time the page leaves a saved case, for "New case" or for another case, so it starts from an empty screen.
 *
 * "New case" only takes `?continue=` off the address of the same page: the patient on screen stayed, and what was typed
 * next was saved into that patient's case (2026-12-29). A new case that has just been saved gets its id in the address;
 * that is the same case, and its form stays.
 */
export function useCaseScreenKey(continueId: string | null): number {
  const [screen, setScreen] = useState({ continueId, key: 0 })
  if (screen.continueId === continueId) return screen.key
  const next = { continueId, key: screen.continueId ? screen.key + 1 : screen.key }
  setScreen(next)
  return next.key
}
