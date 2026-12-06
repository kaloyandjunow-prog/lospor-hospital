// The conflict rules vendoring applies on every upstream import (1.5.0).
//
// The same few files collide on every import, for reasons that never change:
// the appliance renames its packages and links Core from vendor/, keeps its
// own changelog entries between upstream ones, owns its lockfiles, and
// regenerates the OpenAPI it serves. These were resolved by hand, the same way,
// every release. Each rule below says what it keeps and why; a conflict no rule
// covers -- or a rule that meets a case it does not understand -- returns null,
// and vendoring stops for a human. Nothing clinical is ever merged by rule.
//
// Rules work from the three versions of a file (upstream base, appliance,
// upstream target), never from conflict markers, so a rule cannot be fooled by
// how git happened to cut the hunks.

const DEPENDENCY_SECTIONS = new Set(["dependencies", "devDependencies", "peerDependencies", "optionalDependencies", "overrides"])
const CORE_PACKAGE = "@lospor/core"

export class RuleRefusal extends Error {}

function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value)
}
function same(left, right) {
  return JSON.stringify(left) === JSON.stringify(right)
}

/** What a package.json conflict at `path` resolves to, or a refusal. */
function packageJsonPolicy(path, ours, theirs) {
  const where = path.join(".")
  // The appliance's own package identity: @lospor/hospital-web at 1.0.0, not
  // upstream's name and version.
  if (path.length === 1 && (path[0] === "name" || path[0] === "version")) return { value: ours, why: `${where}: appliance identity kept` }
  if (path.length === 2 && DEPENDENCY_SECTIONS.has(path[0])) {
    // Core is linked from vendor/lospor-core, never from upstream's git tag.
    if (path[1] === CORE_PACKAGE) return { value: ours, why: `${where}: vendored Core link kept` }
    // A package the appliance removed stays removed, whatever upstream did to it.
    if (ours === undefined) return { value: undefined, why: `${where}: removed by the appliance, stays removed` }
    if (typeof theirs === "string" || theirs === undefined) return { value: theirs, why: `${where}: upstream version taken` }
  }
  throw new RuleRefusal(`package.json: both sides changed ${where}, and no rule covers it`)
}

function mergeJson(base, ours, theirs, path, notes) {
  if (same(ours, theirs)) return ours
  if (same(base, ours)) return theirs
  if (same(base, theirs)) return ours
  if (isObject(ours) && isObject(theirs) && (base === undefined || isObject(base))) {
    const out = {}
    const keys = [...Object.keys(ours), ...Object.keys(theirs).filter(key => !(key in ours))]
    // A key both sides deleted is absent from both; nothing to do for it.
    for (const key of keys) {
      const value = mergeJson(base?.[key], ours[key], theirs[key], [...path, key], notes)
      if (value !== undefined) out[key] = value
    }
    return out
  }
  const decision = packageJsonPolicy(path, ours, theirs)
  notes.push(decision.why)
  return decision.value
}

export function mergePackageJson(base, ours, theirs) {
  const notes = []
  const oursValue = JSON.parse(ours)
  const merged = mergeJson(JSON.parse(base), oursValue, JSON.parse(theirs), [], notes)
  // The appliance's package identity holds even where it happens to equal
  // upstream's old value, which a plain three-way merge would hand to upstream.
  for (const key of ["name", "version"]) {
    if (key in oursValue && merged[key] !== oursValue[key]) {
      merged[key] = oursValue[key]
      notes.push(`${key}: appliance identity kept`)
    }
  }
  return { text: `${JSON.stringify(merged, null, 2)}\n`, notes }
}

/** The Expo identity of the appliance's phone app: LOSPOR Hospital, never upstream's LOSPOR (10.3.0). */
const APP_IDENTITY = new Set(["name", "slug", "version", "scheme"])
/**
 * Identity inside a nested block (expo.android, expo.ios): the appliance's own package name, bundle identifier and
 * its own build counter. Upstream bumps its versionCode every release; the appliance's is its own and is never
 * taken from upstream.
 */
const APP_IDENTITY_NESTED = new Set(["package", "versionCode", "bundleIdentifier", "buildNumber"])

function mergeNestedBlock(before, mine, theirsValue, path, notes) {
  const merged = JSON.parse(JSON.stringify(mine))
  const [b, o, t] = [before ?? {}, mine, theirsValue]
  for (const key of new Set([...Object.keys(o), ...Object.keys(t)])) {
    if (APP_IDENTITY_NESTED.has(key)) {
      if (key in o) notes.push(`${path}.${key}: appliance identity kept`)
      continue
    }
    if (same(o[key], t[key]) || same(b[key], t[key])) continue
    if (same(b[key], o[key])) {
      if (t[key] === undefined) delete merged[key]
      else merged[key] = t[key]
      notes.push(`${path}.${key}: upstream taken`)
      continue
    }
    throw new RuleRefusal(`app.json: both sides changed ${path}.${key}, and no rule covers it`)
  }
  return merged
}

/**
 * `apps/pwa/app.json`: the appliance keeps its own name, slug, version and scheme, and takes whatever else upstream
 * changed that the appliance had left alone. Both sides changing the same other field is for a human.
 */
export function mergeAppJson(base, ours, theirs) {
  const [b, o, t] = [base, ours, theirs].map(text => JSON.parse(text))
  const merged = JSON.parse(JSON.stringify(o))
  const notes = []
  for (const key of new Set([...Object.keys(o.expo ?? {}), ...Object.keys(t.expo ?? {})])) {
    if (APP_IDENTITY.has(key)) {
      if (key in o.expo) notes.push(`expo.${key}: appliance identity kept`)
      continue
    }
    const [before, mine, theirsValue] = [b.expo?.[key], o.expo?.[key], t.expo?.[key]]
    if (same(mine, theirsValue) || same(before, theirsValue)) continue
    if (same(before, mine)) {
      if (theirsValue === undefined) delete merged.expo[key]
      else merged.expo[key] = theirsValue
      notes.push(`expo.${key}: upstream taken`)
      continue
    }
    if (isObject(mine) && isObject(theirsValue) && (before === undefined || isObject(before))) {
      merged.expo[key] = mergeNestedBlock(before, mine, theirsValue, `expo.${key}`, notes)
      continue
    }
    throw new RuleRefusal(`app.json: both sides changed expo.${key}, and no rule covers it`)
  }
  return { text: `${JSON.stringify(merged, null, 2)}\n`, notes }
}

const SECTION = /^## \[([^\]]+)\][^\n]*$/gm

const DICTIONARY_TAIL = "]\n"

/**
 * `apps/api/src/lib/data-dictionary.ts`: the dictionary is one list. The appliance adds entries at its end and
 * upstream adds entries at its end, so every release collides there. When the appliance only appended (its file is
 * the base plus extra entries), the result is upstream's file with the appliance's entries added before the list's
 * closing bracket. Anything else the appliance changed in the file stops for a human.
 */
export function mergeDataDictionary(base, ours, theirs) {
  for (const [label, text] of [["base", base], ["appliance", ours], ["upstream", theirs]]) {
    if (!text.endsWith(DICTIONARY_TAIL)) throw new RuleRefusal(`data-dictionary.ts: the ${label} file does not end with the list's closing bracket`)
  }
  const body = text => text.slice(0, text.length - DICTIONARY_TAIL.length)
  if (!body(ours).startsWith(body(base))) throw new RuleRefusal("data-dictionary.ts: the appliance changed more than the end of the list")
  const added = body(ours).slice(body(base).length)
  if (added.trim() === "") return { text: theirs, notes: [] }
  if (!body(theirs).endsWith("},\n")) throw new RuleRefusal("data-dictionary.ts: upstream's list does not end with an entry")
  const entries = (added.match(/^ {4}name: "/gm) ?? []).length
  return { text: body(theirs) + added + DICTIONARY_TAIL, notes: [`data-dictionary.ts: ${entries} appliance entr${entries === 1 ? "y" : "ies"} kept after upstream's`] }
}

/** Files the appliance deliberately does not ship, that upstream still changes: they stay removed. */
const APPLIANCE_REMOVED = new Set([
  "scripts/crossapp-ci-contract.test.mjs",
  // Upstream API 10.11.1 checks its release-manifest.json against its own package version and Core pin; the appliance renames the package
  // (1.0.0) and links Core from vendor/, and does not use the manifest.
  "src/__tests__/release-manifest.test.ts",
])

function sections(text) {
  const marks = [...text.matchAll(SECTION)]
  return marks.map((mark, index) => ({
    version: mark[1],
    text: text.slice(mark.index, marks[index + 1]?.index ?? text.length),
  }))
}

/**
 * Upstream's new changelog sections go on top of the appliance's, in
 * upstream's order. The appliance's own sections (its overlay notes between
 * upstream versions) stay where they are, and no existing section is edited.
 */
export function mergeChangelog(base, ours, theirs) {
  const crlf = ours.includes("\r\n")
  const [b, o, t] = [base, ours, theirs].map(text => text.replace(/\r\n/g, "\n"))
  const known = new Set(sections(b).map(section => section.version))
  const present = new Set(sections(o).map(section => section.version))
  const added = sections(t).filter(section => !known.has(section.version) && !present.has(section.version))
  for (const section of sections(t)) {
    if (!known.has(section.version)) continue
    const before = sections(b).find(entry => entry.version === section.version)
    if (before && before.text !== section.text) throw new RuleRefusal(`CHANGELOG.md: upstream edited its existing ${section.version} section`)
  }
  const first = o.search(SECTION)
  if (first === -1) throw new RuleRefusal("CHANGELOG.md: the appliance changelog has no version sections")
  const insert = added.map(section => section.text.endsWith("\n\n") ? section.text : `${section.text.trimEnd()}\n\n`).join("")
  const text = o.slice(0, first) + insert + o.slice(first)
  return {
    text: crlf ? text.replace(/\n/g, "\r\n") : text,
    notes: [`CHANGELOG.md: ${added.length} upstream section(s) added above the appliance's (${added.map(section => section.version).join(", ") || "none"})`],
  }
}

/**
 * scripts/component-size-budget.json: line budgets per file, a flat map. The
 * appliance raises some budgets for its own overlays and upstream tightens
 * others when it splits a file, so the two sides almost always change
 * different keys that git sees as one hunk. Merged key by key: a key only one
 * side changed takes that side; a key both changed differently takes the
 * appliance value moved by upstream's change (an estimate: each side added or
 * removed its own lines), and the size check then says what the file really is.
 */
export function mergeSizeBudget(base, ours, theirs) {
  const parse = (name, text) => {
    const value = JSON.parse(text)
    if (!isObject(value) || Object.values(value).some(entry => typeof entry !== "number")) {
      throw new RuleRefusal(`component-size-budget.json: ${name} is not a flat map of line counts`)
    }
    return value
  }
  const [b, o, t] = [parse("base", base), parse("ours", ours), parse("theirs", theirs)]
  const merged = {}
  const notes = []
  const keys = [...new Set([...Object.keys(o), ...Object.keys(t), ...Object.keys(b)])]
  for (const key of keys) {
    const [bv, ov, tv] = [b[key], o[key], t[key]]
    let value
    if (tv === bv) value = ov
    else if (ov === bv || ov === tv) { value = tv; notes.push(`component-size-budget.json: ${key}: upstream ${tv ?? "removal"} taken`) }
    else if (bv !== undefined && ov !== undefined && tv !== undefined) {
      value = ov + (tv - bv)
      notes.push(`component-size-budget.json: ${key}: both sides changed (${ov} and ${tv}); estimated ${value}, the size check states the real count`)
    } else throw new RuleRefusal(`component-size-budget.json: both sides added or removed ${key} differently`)
    if (value !== undefined) merged[key] = value
  }
  return { text: `${JSON.stringify(merged, null, 2)}
`, notes }
}

/**
 * Resolve one conflicted file of a vendored source, or return null for a human.
 * `followUp` names what must run after apply for the result to be true.
 */
export function resolveConflict(relativePath, { base, ours, theirs }) {
  try {
    if (relativePath === "package.json") {
      if (base === null || ours === null || theirs === null) return null
      return { ...mergePackageJson(base, ours, theirs), rule: "package-json" }
    }
    if (relativePath === "app.json") {
      if (base === null || ours === null || theirs === null) return null
      return { ...mergeAppJson(base, ours, theirs), rule: "app-json" }
    }
    if (relativePath === "src/lib/data-dictionary.ts") {
      if (base === null || ours === null || theirs === null) return null
      return { ...mergeDataDictionary(base, ours, theirs), rule: "data-dictionary-append" }
    }
    if (APPLIANCE_REMOVED.has(relativePath)) {
      if (ours !== null) return null
      return { text: null, remove: true, rule: "appliance-removed", notes: [`${relativePath}: the appliance does not ship it; stays removed`] }
    }
    if (relativePath === "scripts/component-size-budget.json") {
      if (base === null || ours === null || theirs === null) return null
      return { ...mergeSizeBudget(base, ours, theirs), rule: "size-budget" }
    }
    if (relativePath === "CHANGELOG.md") {
      if (base === null || ours === null || theirs === null) return null
      return { ...mergeChangelog(base, ours, theirs), rule: "changelog" }
    }
    // The appliance's lockfile describes the appliance's dependency tree; it is
    // kept, then npm install brings it in line with the merged package.json.
    if (relativePath === "package-lock.json") {
      if (ours === null) return null
      return { text: ours, rule: "lockfile", notes: ["package-lock.json: appliance lockfile kept, refreshed by npm install"], followUp: "npm-install" }
    }
    // Generated from the API's routes; regenerated from the merged source.
    if (/^src\/generated\/openapi[\w-]*\.json$/.test(relativePath)) {
      if (theirs === null) return null
      return { text: theirs, rule: "generated", notes: [`${relativePath}: upstream taken, regenerated after apply`], followUp: "openapi-generate" }
    }
    return null
  } catch (error) {
    if (error instanceof RuleRefusal || error instanceof SyntaxError) return null
    throw error
  }
}
