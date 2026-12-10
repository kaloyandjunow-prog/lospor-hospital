import { beforeEach, describe, expect, it, vi } from "vitest"

/** Theme and text size follow the account (10.13.0). */
describe("account theme and text size on the web", () => {
  const values = new Map<string, string>()
  const classes = new Set<string>()
  let cookies: string[] = []

  beforeEach(() => {
    vi.resetModules()
    values.clear()
    classes.clear()
    cookies = []
    Object.assign(globalThis, {
      localStorage: {
        getItem: (key: string) => values.get(key) ?? null,
        setItem: (key: string, value: string) => { values.set(key, value) },
        removeItem: (key: string) => { values.delete(key) },
      },
      window: { dispatchEvent: vi.fn() },
      StorageEvent: class { constructor(public type: string, public init?: Record<string, unknown>) {} },
      document: {
        documentElement: { classList: { toggle: (name: string, on: boolean) => { if (on) classes.add(name); else classes.delete(name) } }, style: { fontSize: "" } },
        get cookie() { return cookies.join("; ") },
        set cookie(value: string) {
          const pair = value.split(";")[0]!
          cookies = [...cookies.filter(item => item.split("=")[0] !== pair.split("=")[0]), pair]
        },
      },
      fetch: vi.fn(),
    })
  })

  it("shows the account's light theme and size on a browser that was dark", async () => {
    values.set("theme", "dark")
    const { applyAccountDisplayWeb } = await import("./account-display-web")
    applyAccountDisplayWeb({ theme: "light", uiScale: 120 })
    expect(classes.has("dark")).toBe(false)
    expect(values.get("theme")).toBe("light")
    expect(document.cookie).toContain("theme=light")
    expect(document.cookie).toContain("uiScale=120")
  })

  it("gives the account this browser's choices only where the account has none", async () => {
    values.set("theme", "light")
    document.cookie = "uiScale=130"
    const { browserDisplayTheServerLacks, readBrowserDisplay } = await import("./account-display-web")
    expect(readBrowserDisplay()).toEqual({ theme: "light", uiScale: 130 })
    expect(browserDisplayTheServerLacks(readBrowserDisplay(), { theme: "dark" })).toEqual({ uiScale: 130 })
  })

  it("puts the account's theme on the page when the preferences sync", async () => {
    values.set("theme", "dark")
    vi.mocked(fetch).mockResolvedValue({
      ok: true, status: 200,
      json: async () => ({ id: "user-1", preferences: { theme: "light", uiScale: 110 } }),
    } as Response)
    const { syncWebClinicalPreferences } = await import("./clinical-preferences-web")
    const synced = await syncWebClinicalPreferences()
    expect(synced).toMatchObject({ theme: "light", uiScale: 110 })
    expect(values.get("theme")).toBe("light")
    expect(classes.has("dark")).toBe(false)
  })
})
