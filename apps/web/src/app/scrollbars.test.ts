import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"

const css = readFileSync(join(process.cwd(), "src/app/globals.css"), "utf8")

describe("our own scrollbars", () => {
  it("are one thin style for every element, in both themes", () => {
    expect(css).toMatch(/\*\s*\{[^}]*scrollbar-width:\s*thin;[^}]*scrollbar-color:\s*var\(--scroll-thumb\) transparent;/)
    expect(css).toMatch(/:root\s*\{[^}]*--scroll-thumb:/)
    expect(css).toMatch(/\.dark\s*\{[^}]*--scroll-thumb:/)
  })
})
