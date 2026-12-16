import { mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, describe, expect, it } from "vitest"
import { AUTO_UPDATE_STATES, parseAutoUpdateSignal, readAutoUpdateSignal } from "./signals.js"
import { autoUpdateMessage } from "./ui.js"

const directories: string[] = []
afterEach(() => {
  for (const directory of directories.splice(0)) rmSync(directory, { recursive: true, force: true })
})

const now = Date.parse("2026-12-16T12:00:00.000Z")
const signal = (extra: Record<string, unknown> = {}) => ({
  schemaVersion: 1,
  signalType: "auto-update",
  observedAt: "2026-12-16T11:58:00Z",
  policy: "automatic",
  state: "waiting-for-case",
  version: "1.23.1",
  ...extra,
})

describe("the automatic-update signal (1.23.0, scripts/auto-update-lib.sh)", () => {
  it("reads what the agent writes", () => {
    expect(parseAutoUpdateSignal(signal(), now)).toEqual({
      observedAt: "2026-12-16T11:58:00Z", policy: "automatic", state: "waiting-for-case", version: "1.23.1",
    })
    expect(parseAutoUpdateSignal(signal({ version: undefined, state: "off", policy: "manual" }), now)?.state).toBe("off")
  })

  it("refuses anything it does not know rather than guess", () => {
    expect(parseAutoUpdateSignal(signal({ state: "installing-now" }), now)).toBeNull()
    expect(parseAutoUpdateSignal(signal({ policy: "sometimes" }), now)).toBeNull()
    expect(parseAutoUpdateSignal(signal({ version: "../1" }), now)).toBeNull()
    expect(parseAutoUpdateSignal(signal({ extra: true }), now)).toBeNull()
    expect(parseAutoUpdateSignal(signal({ signalType: "update-agent" }), now)).toBeNull()
  })

  it("is not shown once the agent stops writing it", async () => {
    const directory = mkdtempSync(join(tmpdir(), "lospor-auto-update-"))
    directories.push(directory)
    writeFileSync(join(directory, "auto-update.v1.json"), JSON.stringify(signal()))
    expect((await readAutoUpdateSignal(directory, now))?.state).toBe("waiting-for-case")
    expect(await readAutoUpdateSignal(directory, now + 11 * 60_000)).toBeNull()
    expect(await readAutoUpdateSignal(join(directory, "missing"), now)).toBeNull()
  })

  it("has one sentence for every state, in both languages, naming the release", () => {
    for (const state of AUTO_UPDATE_STATES) {
      for (const locale of ["en", "bg"] as const) {
        const text = autoUpdateMessage({ observedAt: "x", policy: "automatic", state, version: "1.23.1" }, locale)
        expect(text.length).toBeGreaterThan(10)
        if (["waiting-for-person", "already-tried", "download", "install", "waiting-for-window", "waiting-for-case", "case-check-failed"].includes(state)) {
          expect(text).toContain("1.23.1")
        }
      }
    }
    expect(autoUpdateMessage({ observedAt: "x", policy: "automatic", state: "waiting-for-case", version: "1.23.1" }, "bg"))
      .toBe("Включено. Версия 1.23.1 изчаква: има случай в ход. Инсталира се в прозореца за обновявания, когато няма случай в ход.")
    expect(autoUpdateMessage({ observedAt: "x", policy: "manual", state: "off" }, "en"))
      .toBe("Off. Each new release is downloaded and applied from this page.")
  })
})
