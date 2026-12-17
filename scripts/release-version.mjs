#!/usr/bin/env node
// Release metadata for a Hospital version, in one command (1.5.0).
//
//   node scripts/release-version.mjs apply <X.Y.Z> --justification "<one sentence>"
//        [--policy backup-required|service-compatible] [--date YYYY-MM-DD]
//     After vendoring: writes the version into package.json and the appliance
//     manifest versions (hospital, plus api and core from UPSTREAM_VERSIONS.json),
//     the compatibility row (schema_max = the newest migration), the rollback
//     justification, the client-pin sentence in the release-validation docs
//     (en, bg), and a CHANGELOG draft drawn from the vendored upstream
//     changelogs. The draft is marked; `check` refuses it until it is edited.
//
//   node scripts/release-version.mjs check <X.Y.Z>
//     Everything above agrees with <X.Y.Z> and the vendored versions, and the
//     changelog entry is written, not a draft. Runs in release.yml's metadata
//     job, so a forgotten step fails in seconds instead of after the build.
//
//   node scripts/release-version.mjs check <X.Y.Z> --lane patch [--previous <X.Y.Z>]
//     As `check`, and the release is provably a patch of the last published one:
//     same release lines, same newest migration, same API contract, same exchange
//     contract. A fix to one app can then ship without the full release ceremony.
//
// Replaces the one-off metadata script written by hand for each release.

import { execFileSync } from "node:child_process"
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs"
import { dirname, join, resolve } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"

export const DRAFT_MARKER = "<!-- release:version draft: rewrite for operators, then delete this line -->"
const VERSION = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/
const POLICIES = new Set(["backup-required", "service-compatible"])
const PATHS = {
  package: "package.json",
  pwaAppJson: "apps/pwa/app.json",
  pwaPackage: "apps/pwa/package.json",
  pwaLock: "apps/pwa/package-lock.json",
  upstream: "UPSTREAM_VERSIONS.json",
  manifestVersions: "apps/api/src/lib/hospital/appliance-versions.ts",
  compatibility: "release-compatibility.tsv",
  rollback: "release-rollback-justification.json",
  migrations: "apps/api/prisma/migrations",
  openapi: "apps/api/src/generated/openapi.json",
  changelog: "CHANGELOG.md",
  validationEn: "docs/release-validation.md",
  validationBg: "docs/release-validation.bg.md",
}
/** Vendored changelogs a draft is drawn from, in the order the notes name them. */
const UPSTREAM_CHANGELOGS = [
  ["Core", "core", "vendor/lospor-core/CHANGELOG.md"],
  ["API", "api", "apps/api/CHANGELOG.md"],
  ["Web", "web", "apps/web/CHANGELOG.md"],
  ["PWA", "pwa", "apps/pwa/CHANGELOG.md"],
  ["Browser", "browser", "apps/browser/CHANGELOG.md"],
]

export class ReleaseVersionError extends Error {}
const refuse = message => { throw new ReleaseVersionError(message) }

export function compareVersions(left, right) {
  const a = VERSION.exec(left) ?? refuse(`'${left}' is not X.Y.Z`)
  const b = VERSION.exec(right) ?? refuse(`'${right}' is not X.Y.Z`)
  for (let i = 1; i <= 3; i++) if (Number(a[i]) !== Number(b[i])) return Number(a[i]) - Number(b[i])
  return 0
}

// ── Text helpers that keep each file's line endings ──────────────────────────
function readText(root, path) {
  const raw = readFileSync(join(root, path), "utf8")
  return { text: raw.replace(/\r\n/g, "\n"), crlf: raw.includes("\r\n") }
}
function writeText(root, path, { text, crlf }) {
  writeFileSync(join(root, path), crlf ? text.replace(/\n/g, "\r\n") : text)
}
function readJson(root, path) {
  return JSON.parse(readFileSync(join(root, path), "utf8"))
}

/** Core, API, Web and PWA grouped by version, the way the notes have always said it. */
export function pinGroups(sources) {
  const groups = []
  for (const [name, key] of [["Core", "core"], ["API", "api"], ["Web", "web"], ["PWA", "pwa"]]) {
    const version = sources[key]?.version ?? refuse(`UPSTREAM_VERSIONS.json has no ${key} version`)
    const group = groups.find(entry => entry.version === version)
    if (group) group.names.push(name)
    else groups.push({ version, names: [name] })
  }
  return groups
}
const list = (names, and) => names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} ${and} ${names.at(-1)}`

export function pinSentence(release, sources, locale) {
  const groups = pinGroups(sources)
  const browser = sources.browser?.version ?? refuse("UPSTREAM_VERSIONS.json has no browser version")
  if (locale === "bg") {
    const pins = groups.map(group => `${list(group.names, "и")} ${group.version}`).join(", а ")
    return `За клиничния кандидат ${release} координираният набор е ${pins}; Browser е ${browser}.`
  }
  const pins = groups.map(group => `${list(group.names, "and")} ${group.version}`).join(" and ")
  return `For the ${release} clinical candidate, the coordinated client pins are ${pins}; Browser is ${browser}.`
}

// Any whitespace between words: the paragraph is rewrapped, so a line can
// break anywhere in the sentence.
const PIN_SENTENCE = {
  en: /For\s+the\s+\d+\.\d+\.\d+\s+clinical\s+candidate,\s+the\s+coordinated\s+client\s+pins\s+are[\s\S]*?;\s+Browser\s+is\s+\d+\.\d+\.\d+\./,
  bg: /За\s+клиничния\s+кандидат\s+\d+\.\d+\.\d+\s+координираният\s+набор\s+е[\s\S]*?;\s+Browser\s+е\s+\d+\.\d+\.\d+\./,
}

/** Rewrap one paragraph to 80 columns; markdown renders it the same. */
function rewrapParagraphAround(text, index) {
  const start = text.lastIndexOf("\n\n", index) + 2
  const endAt = text.indexOf("\n\n", index)
  const end = endAt === -1 ? text.length : endAt
  const words = text.slice(start, end).split(/\s+/).filter(Boolean)
  const lines = []
  let line = ""
  for (const word of words) {
    if (line && `${line} ${word}`.length > 80) { lines.push(line); line = word } else line = line ? `${line} ${word}` : word
  }
  if (line) lines.push(line)
  return text.slice(0, start) + lines.join("\n") + text.slice(end)
}

export function replacePinSentence(text, sentence, locale) {
  const match = PIN_SENTENCE[locale].exec(text) ?? refuse(`The release-validation docs (${locale}) no longer contain the client-pin sentence.`)
  const replaced = text.slice(0, match.index) + sentence + text.slice(match.index + match[0].length)
  return rewrapParagraphAround(replaced, match.index)
}

/** Changelog sections strictly after `from` up to and including `to`. */
export function changelogSections(text, from, to) {
  const sections = []
  const heading = /^## \[(\d+\.\d+\.\d+)\][^\n]*\n/gm
  const marks = [...text.matchAll(heading)]
  marks.forEach((mark, index) => {
    const version = mark[1]
    if (compareVersions(version, from) <= 0 || compareVersions(version, to) > 0) return
    const body = text.slice(mark.index + mark[0].length, marks[index + 1]?.index ?? text.length)
    sections.push({ version, body })
  })
  return sections
}

/** The bold lead of each bullet: what changed, without the explanation. */
export function changelogHighlights(body) {
  return [...body.matchAll(/^- \*\*(.+?)\*\*/gm)].map(match => match[1].replace(/\s+/g, " ").trim())
}

export function changelogDraft({ release, date, previousSources, sources, readChangelog }) {
  const lines = [`## [${release}] - ${date}`, "", DRAFT_MARKER, ""]
  const pins = pinGroups(sources).map(group => `${list(group.names, "and")} ${group.version}`).join(" and ")
  const browserFrom = previousSources?.browser?.version
  const browser = sources.browser.version
  lines.push(`Vendors ${pins}; Browser ${browserFrom === browser ? "stays" : "is"} ${browser}.`, "")
  const notes = []
  for (const [label, key, path] of UPSTREAM_CHANGELOGS) {
    const from = previousSources?.[key]?.version
    const to = sources[key]?.version
    if (!from || !to || compareVersions(to, from) <= 0) continue
    for (const section of changelogSections(readChangelog(path), from, to)) {
      for (const highlight of changelogHighlights(section.body)) notes.push(`- ${label} ${section.version}: ${highlight}`)
    }
  }
  if (notes.length > 0) lines.push("### Upstream", "", ...notes, "")
  return `${lines.join("\n")}\n`
}

function newestMigration(root) {
  const names = readdirSync(join(root, PATHS.migrations)).filter(name => /^\d{14}_/.test(name)).sort()
  return names.at(-1) ?? refuse("No migrations found.")
}

function previousSources(root, previousRelease) {
  try {
    const text = execFileSync("git", ["show", `hospital-${previousRelease}:${PATHS.upstream}`], { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] })
    return JSON.parse(text).sources
  } catch {
    return null
  }
}

function setManifestVersions(text, { hospital, api, core }) {
  let out = text
  for (const [key, value] of Object.entries({ hospital, api, core })) {
    const pattern = new RegExp(`^(  ${key}: )"[^"]*",$`, "m")
    if (!pattern.test(out)) refuse(`appliance-versions.ts has no ${key} line to set.`)
    out = out.replace(pattern, `$1"${value}",`)
  }
  return out
}

export function apply(root, release, { justification, policy, date, previousPins }) {
  if (!VERSION.test(release)) refuse(`'${release}' is not X.Y.Z`)
  if (!justification || justification.trim().split(/\s+/).length < 4) {
    refuse("Give the rollback justification: --justification \"<one sentence on why this release's rollback policy is what it is>\".")
  }
  const pkg = readJson(root, PATHS.package)
  const previous = pkg.version
  if (previous !== release && compareVersions(release, previous) <= 0) refuse(`${release} is not after the current ${previous}.`)
  const { sources } = readJson(root, PATHS.upstream)

  // package.json: only the version line, so nothing else is reformatted.
  const pkgText = readText(root, PATHS.package)
  pkgText.text = pkgText.text.replace(/^(  "version": )"[^"]*",$/m, `$1"${release}",`)
  writeText(root, PATHS.package, pkgText)

  const manifest = readText(root, PATHS.manifestVersions)
  manifest.text = setManifestVersions(manifest.text, { hospital: release, api: sources.api.version, core: sources.core.version })
  writeText(root, PATHS.manifestVersions, manifest)

  // The phone app's "About", help page and support report read expo.version,
  // which vendoring keeps as appliance identity -- so it said 1.0.0 in every
  // release. It is the appliance's version, and moves with it.
  const appJson = readText(root, PATHS.pwaAppJson)
  appJson.text = appJson.text.replace(/^(    "version": )"[^"]*",$/m, `$1"${release}",`)
  writeText(root, PATHS.pwaAppJson, appJson)
  // Its package.json and lockfile state the same number; the PWA's own test
  // (client-version.test.ts) holds app.json and package.json together.
  for (const path of [PATHS.pwaPackage, PATHS.pwaLock]) {
    const file = readText(root, path)
    file.text = file.text.replace(/("name": "@lospor\/hospital-pwa",\r?\n\s+"version": )"[^"]*"/g, `$1"${release}"`)
    writeText(root, path, file)
  }

  const [header, , schemaMin, , previousPolicy, ...rest] = readText(root, PATHS.compatibility).text.trim().split("\t")
  const chosenPolicy = policy ?? previousPolicy
  if (!POLICIES.has(chosenPolicy)) refuse(`Rollback policy must be one of ${[...POLICIES].join(", ")}.`)
  writeFileSync(join(root, PATHS.compatibility), `${[header, release, schemaMin, newestMigration(root), chosenPolicy, ...rest].join("\t")}\n`)

  const rollback = readJson(root, PATHS.rollback)
  Object.assign(rollback, { release, policy: chosenPolicy, justification: justification.trim(), assessedAt: date })
  writeFileSync(join(root, PATHS.rollback), `${JSON.stringify(rollback, null, 2)}\n`)

  for (const [path, locale] of [[PATHS.validationEn, "en"], [PATHS.validationBg, "bg"]]) {
    const doc = readText(root, path)
    doc.text = replacePinSentence(doc.text, pinSentence(release, sources, locale), locale)
    writeText(root, path, doc)
  }

  const changelog = readText(root, PATHS.changelog)
  if (!changelog.text.includes(`## [${release}]`)) {
    const draft = changelogDraft({
      release, date, sources,
      previousSources: previousPins ?? previousSources(root, previous),
      readChangelog: path => existsSync(join(root, path)) ? readText(root, path).text : "",
    })
    const first = changelog.text.indexOf("\n## [")
    changelog.text = first === -1 ? `${changelog.text.trimEnd()}\n\n${draft}` : `${changelog.text.slice(0, first + 1)}${draft}${changelog.text.slice(first + 1)}`
    writeText(root, PATHS.changelog, changelog)
  }
  return { previous, policy: chosenPolicy }
}

/** Every disagreement between <release> and the metadata, as plain sentences. */
export function check(root, release) {
  const problems = []
  const expect = (ok, message) => { if (!ok) problems.push(message) }
  const { sources } = readJson(root, PATHS.upstream)
  expect(readJson(root, PATHS.package).version === release, `package.json is not ${release}.`)
  expect(readJson(root, PATHS.pwaAppJson).expo?.version === release, `apps/pwa/app.json (the phone app's "About") is not ${release}.`)
  expect(readJson(root, PATHS.pwaPackage).version === release, `apps/pwa/package.json is not ${release}.`)

  const manifest = readText(root, PATHS.manifestVersions).text
  for (const [key, value] of Object.entries({ hospital: release, api: sources.api.version, core: sources.core.version })) {
    expect(manifest.includes(`  ${key}: "${value}",`), `appliance-versions.ts does not declare ${key} ${value}.`)
  }

  const row = readText(root, PATHS.compatibility).text.trim().split("\t")
  expect(row[1] === release, `release-compatibility.tsv describes ${row[1]}, not ${release}.`)
  expect(row[3] === newestMigration(root), `release-compatibility.tsv names schema_max ${row[3]}, not the newest migration.`)
  const rollback = readJson(root, PATHS.rollback)
  expect(rollback.release === release, `release-rollback-justification.json describes ${rollback.release}, not ${release}.`)
  expect(rollback.policy === row[4], `The rollback justification says ${rollback.policy} but the compatibility row says ${row[4]}.`)

  for (const [path, locale] of [[PATHS.validationEn, "en"], [PATHS.validationBg, "bg"]]) {
    const match = PIN_SENTENCE[locale].exec(readText(root, path).text)
    expect(match && match[0].replace(/\s+/g, " ") === pinSentence(release, sources, locale), `${path} does not name the ${release} client pins.`)
  }

  const changelog = readText(root, PATHS.changelog).text
  const top = /^## \[(\d+\.\d+\.\d+)\]/m.exec(changelog)
  expect(top?.[1] === release, `CHANGELOG.md does not open with ${release}.`)
  expect(!changelog.includes(DRAFT_MARKER), "CHANGELOG.md still holds the release:version draft marker: rewrite the entry for operators and delete the marker.")
  return problems
}

const releaseLine = version => /^(\d+)\.(\d+)\.\d+/.exec(version ?? "")?.slice(1, 3).join(".") ?? null

/**
 * The patch lane: a Hospital release that may skip the full release ceremony
 * because it changes nothing a client or the database depends on.
 *
 * `current` and `previous` are { sources, newestMigration, openapiOid }, the
 * first read from this tree and the second from the last published release's
 * tag. A patch release keeps every app on its release line (same MAJOR.MINOR),
 * the schema at the same newest migration, the API's request/response contract
 * byte-identical, and the exchange contract at the same version. Anything else
 * needs the full release, so the refusal says what moved.
 */
export function patchLaneProblems({ current, previous }) {
  const problems = []
  for (const key of ["api", "web", "pwa", "core"]) {
    const was = previous.sources?.[key]?.version
    const now = current.sources?.[key]?.version
    if (releaseLine(was) === null || releaseLine(now) === null) { problems.push(`${key} has no comparable version (${was} -> ${now}).`); continue }
    if (releaseLine(was) !== releaseLine(now)) problems.push(`${key} moved release line (${was} -> ${now}); a patch release keeps the line.`)
  }
  if (current.sources?.exchangeContract?.version !== previous.sources?.exchangeContract?.version) {
    problems.push(`The exchange contract moved (${previous.sources?.exchangeContract?.version} -> ${current.sources?.exchangeContract?.version}).`)
  }
  if (current.newestMigration !== previous.newestMigration) {
    problems.push(`The schema moved (${previous.newestMigration} -> ${current.newestMigration}); a migration needs the full release.`)
  }
  if (current.openapiOid !== previous.openapiOid) {
    problems.push("The API request/response contract (apps/api/src/generated/openapi.json) changed; a contract change needs the full release.")
  }
  return problems
}

/**
 * A new migration that sorts before the previous release's newest (1.24.0).
 *
 * The newest migration is what tells an appliance whether a release touches
 * the database: automatic updates install a release whose newest migration is
 * the installed one's, and activation rolls one back without a restore. A
 * migration written on a branch before the last release, and merged after it,
 * would ship without moving that mark. Its name is a timestamp, so the fix is
 * to regenerate it with a current one.
 */
export function backdatedMigrationProblems({ current, previous }) {
  const before = new Set(previous)
  const newest = [...previous].sort().at(-1)
  if (!newest) return []
  return current.filter(name => !before.has(name) && name <= newest)
    .map(name => `Migration ${name} is new in this release but sorts before the previous release's newest, ${newest}; rename it with a current timestamp so the release's newest migration moves.`)
}

function migrationNames(root, tag) {
  if (tag === null) return readdirSync(join(root, PATHS.migrations)).filter(name => /^\d{14}_/.test(name)).sort()
  return gitOut(root, "ls-tree", "--name-only", tag, `${PATHS.migrations}/`).split("\n")
    .map(line => line.split("/").at(-1)).filter(name => /^\d{14}_/.test(name)).sort()
}

/** backdatedMigrationProblems against the published release before `release`. */
export function checkMigrationOrder(root, release, previousRelease) {
  const tag = `hospital-${previousRelease ?? previousReleaseTag(root, release)}`
  return { tag, problems: backdatedMigrationProblems({ current: migrationNames(root, null), previous: migrationNames(root, tag) }) }
}

function gitOut(root, ...args) {
  return execFileSync("git", args, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim()
}

/** The highest published hospital-X.Y.Z tag below `release`. */
export function previousReleaseTag(root, release) {
  const higher = (a, b) => a.split(".").map(Number).reduce((r, n, i) => r || n - Number(b.split(".")[i]), 0)
  const tags = gitOut(root, "tag", "--list", "hospital-*").split("\n")
    .map(tag => /^hospital-(\d+\.\d+\.\d+)$/.exec(tag)?.[1]).filter(Boolean)
    .filter(version => higher(version, release) < 0).sort(higher)
  return tags.at(-1) ?? refuse(`No earlier hospital-* tag than ${release} to compare the patch lane with.`)
}

function laneSnapshot(root, tag) {
  const at = path => `${tag}:${path}`
  if (tag === null) {
    return {
      sources: readJson(root, PATHS.upstream).sources,
      newestMigration: newestMigration(root),
      openapiOid: gitOut(root, "hash-object", "--path", PATHS.openapi, join(root, PATHS.openapi)),
    }
  }
  const migrations = gitOut(root, "ls-tree", "--name-only", tag, `${PATHS.migrations}/`).split("\n")
    .map(line => line.split("/").at(-1)).filter(name => /^\d{14}_/.test(name)).sort()
  return {
    sources: JSON.parse(gitOut(root, "show", at(PATHS.upstream))).sources,
    newestMigration: migrations.at(-1) ?? refuse(`${tag} lists no migrations.`),
    openapiOid: gitOut(root, "rev-parse", at(PATHS.openapi)),
  }
}

export function checkPatchLane(root, release, previousRelease) {
  const tag = `hospital-${previousRelease ?? previousReleaseTag(root, release)}`
  return { tag, problems: patchLaneProblems({ current: laneSnapshot(root, null), previous: laneSnapshot(root, tag) }) }
}

function main() {
  const [command, release, ...rest] = process.argv.slice(2)
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "..")
  const option = name => {
    const index = rest.indexOf(`--${name}`)
    return index === -1 ? undefined : rest[index + 1]
  }
  try {
    if (command === "apply") {
      const date = option("date") ?? new Date().toISOString().slice(0, 10)
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) refuse("--date must be YYYY-MM-DD.")
      const result = apply(root, release, { justification: option("justification"), policy: option("policy"), date })
      console.log(`Release metadata set to ${release} (from ${result.previous}); rollback policy ${result.policy}.`)
      console.log("Next: rewrite the CHANGELOG draft for operators, delete its marker, then run:")
      console.log(`  node scripts/release-version.mjs check ${release}`)
      console.log("apps/api/src/lib/hospital/appliance-versions.ts moved the API tree: commit, then restamp with node scripts/stamp-upstream.mjs and commit UPSTREAM_VERSIONS.json.")
    } else if (command === "check") {
      if (!VERSION.test(release ?? "")) refuse("Usage: node scripts/release-version.mjs check <X.Y.Z>")
      const problems = check(root, release)
      // Every release, not only patches: needs the tags (release.yml fetches
      // them). Only the very first release has nothing to compare with.
      let order = null
      try { order = checkMigrationOrder(root, release, option("previous")) } catch (error) {
        if (!(error instanceof ReleaseVersionError)) throw error
        console.log(`Migration order not checked: ${error.message}`)
      }
      if (order) problems.push(...order.problems)
      if (rest.includes("--lane")) {
        const mode = option("lane")
        if (mode !== "patch" && mode !== "auto") refuse("--lane takes the value patch or auto.")
        const previous = option("previous") ?? previousReleaseTag(root, release)
        // auto: a release on the previous release's line (1.15.0 -> 1.15.1) must
        // be a patch; a new line (1.16.0) is a full release and is not checked.
        if (mode === "patch" || releaseLine(previous) === releaseLine(release)) {
          const lane = checkPatchLane(root, release, previous)
          for (const problem of lane.problems) problems.push(`Not a patch release against ${lane.tag}: ${problem} Release it as a new minor version instead.`)
          if (lane.problems.length === 0) console.log(`Patch release: ${release} changes no schema or contract since ${lane.tag}.`)
        } else {
          console.log(`Full release: ${release} starts a new line after hospital-${previous}.`)
        }
      }
      if (problems.length > 0) {
        for (const problem of problems) console.error(problem)
        process.exit(1)
      }
      console.log(`Release metadata agrees with ${release}.`)
    } else {
      console.error("Usage: node scripts/release-version.mjs apply <X.Y.Z> --justification \"...\" [--policy p] [--date d]\n       node scripts/release-version.mjs check <X.Y.Z>")
      process.exit(2)
    }
  } catch (error) {
    if (!(error instanceof ReleaseVersionError)) throw error
    console.error(error.message)
    process.exit(1)
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main()
