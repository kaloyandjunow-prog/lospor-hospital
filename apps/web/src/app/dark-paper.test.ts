import { readFileSync, readdirSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"

/**
 * The record and the preop summary are drawn in paper colours; on a dark screen each needs its dark counterpart in
 * globals.css (.case-sheet), and in print none may apply (10.18.0). A new paper colour without one is a light patch.
 */
const css = readFileSync("src/app/globals.css", "utf8")
const dirs = ["src/components/record", "src/components/preop-summary"]
const files = [
  ...dirs.flatMap(dir => readdirSync(dir).filter(name => name.endsWith(".tsx") && !name.includes(".test.") && !/PrintClient|SummaryView/.test(name)).map(name => join(dir, name))),
  ...["HistoryAndAllergiesBox", "InvestigationsBox", "PostopRecoverySection", "SummaryPrimitives"].map(name => `src/components/case-summary/${name}.tsx`),
]

describe("the case sheets in the dark theme", () => {
  it("have a dark colour for every light one they use", () => {
    const used = new Set(files.flatMap(file => readFileSync(file, "utf8").match(/(?<![:\w-])(?:bg-[a-z]+-(?:50|100)|bg-white|text-[a-z]+-[6789]00)(?![\w/])/g) ?? []))
    expect(used.size).toBeGreaterThan(8)
    expect([...used].filter(name => !new RegExp(`\\.dark [^{]*\\.${name}[\\s,){]`).test(css))).toEqual([])
  })

  it("leave print on light paper", () => {
    expect(css).toMatch(/@custom-variant dark \{\s*@media not print/)
    expect(css.indexOf("@media not print {", css.indexOf("Dark mode: neutral"))).toBeLessThan(css.indexOf(".dark .bg-white"))
  })
})
