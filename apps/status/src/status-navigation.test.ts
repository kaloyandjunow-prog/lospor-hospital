import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { HOSPITAL_CONTROL_SECTIONS, MAINTENANCE_SECTIONS, SKIN_CONTROL_SECTIONS, STATUS_NAV } from "./ui.js"
import { NAV_PATHS } from "./ui-shell.js"

// The side menu itself is tested in status-skins.test.ts.

describe("the navigation registry", () => {
  it("names every destination exactly once", () => {
    const paths = STATUS_NAV.map(entry => entry.path)
    expect(new Set(paths).size).toBe(paths.length)
  })

  it("gives every destination both languages", () => {
    for (const entry of STATUS_NAV) {
      expect(entry.en.trim()).not.toBe("")
      expect(entry.bg.trim()).not.toBe("")
      expect(entry.audiences.length).toBeGreaterThan(0)
    }
  })

  // A new authenticated top-level page must be an explicit decision: either it
  // appears in the header, or it is listed below as deliberately outside it.
  // Without this, the next page added is simply unreachable, which is the
  // defect this navigation was built to end.
  it("accounts for every authenticated top-level page", () => {
    const source = readFileSync(new URL("./app.ts", import.meta.url), "utf8")
    const routes = [...source.matchAll(/app\.get\("(\/status\/[^"]*)"/g)]
      .map(match => match[1])
      .filter(path => !path.includes("/api/"))

    // Deliberately outside the authenticated shell. The first three are
    // reached before a normal session exists and must not show navigation that
    // implies one; the rest are a script asset and file downloads, not pages.
    const outsideTheShell = new Set([
      "/status/login",
      "/status/admin-activate",
      "/status/admin-recover",
      "/status/admin-link.js",
      "/status/ui.js",
      "/status/unusual-readings.js",
      "/status/intraop-search.js",
      "/status/hospital-logo",
      "/status/brand/periop-laboratories.png",
      "/status/preop-order.js",
      "/status/clock.js",
      "/status/questionnaire-print.js",
      // The site settings' value rules, run while a value is typed (1.24.1).
      "/status/site-settings.js",
      // The patient questionnaire's sheet (1.24.0): a page to print, with no navigation on it.
      "/status/control/preop/questionnaire-poster",
      "/status/maintenance/support-bundle",
      "/status/maintenance/escrow/download",
    ])
    const navigational = new Set<string>([...STATUS_NAV.map(entry => entry.path), ...NAV_PATHS])

    // Sections of a page that is already in the header. They carry that page's
    // navigation and its sub-navigation, so they are accounted for by their
    // parent rather than each becoming a header tab. This is what lets a long
    // page be split without the header growing: /status/maintenance/settings is
    // Maintenance, shown under Maintenance, reached from Maintenance.
    const sections = new Set([
      ...MAINTENANCE_SECTIONS.map(slug => `/status/maintenance/${slug}`),
      ...HOSPITAL_CONTROL_SECTIONS.map(slug => `/status/control/${slug}`),
      ...SKIN_CONTROL_SECTIONS.map(slug => `/status/control/${slug}`),
    ])

    const unaccounted = routes.filter(path =>
      !navigational.has(path) && !outsideTheShell.has(path) && !sections.has(path))
    expect(unaccounted).toEqual([])

    // And the other way round: every section the page offers must have a route,
    // or a tab in the sub-navigation leads nowhere.
    const registered = new Set(routes)
    expect([...sections].filter(path => !registered.has(path))).toEqual([])
  })
})
