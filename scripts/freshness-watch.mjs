#!/usr/bin/env node
// The nightly freshness watch (security-watch.yml): which pinned image or source is behind its newest release.
//
// security-watch.mjs sees only what a scanner knows: a CVE with a fix, on the images of the last published release.
// A newer Caddy that closes advisories nobody scored, or a new Alpine base, never reaches it. This reads the pins of
// release-inputs.json and compares each with the registry, so the gap shows up in the nightly summary before a
// release asks for it.
//
//   node scripts/freshness-watch.mjs release-inputs.json [--grace-days N]
//     Fails when a pinned image has a newer patch of the SAME line (same MAJOR.MINOR and variant) that has been out
//     for more than N days (default 14), or a source component (PostgreSQL, zlib, ACL) has a newer release. A newer
//     minor line, or a floating tag such as node:24-alpine3.24, is printed as a note and does not fail.
//
// It never changes anything: moving a pin stays the maintainer's decision.

import { readFileSync } from "node:fs"
import { pathToFileURL } from "node:url"

const DAY_MS = 86_400_000

/** "caddy:2.11.7-alpine@sha256:..." -> { repo: "library/caddy", tag: "2.11.7-alpine" }. */
export function parseImage(reference) {
  const [name, tag] = String(reference).replace(/@sha256:[a-f0-9]+$/, "").split(":")
  if (!name || !tag) throw new Error(`Image '${reference}' has no tag`)
  return { repo: name.includes("/") ? name : `library/${name}`, tag }
}

/** "1.26.11-alpine3.24" -> { numbers: [1, 26, 11], suffix: "-alpine3.24" }, or null when it does not start with a version. */
export function parseTag(tag) {
  const match = /^(\d+(?:\.\d+)*)(.*)$/.exec(tag)
  return match ? { numbers: match[1].split(".").map(Number), suffix: match[2] } : null
}

const compare = (a, b) => {
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const delta = (a[i] ?? 0) - (b[i] ?? 0)
    if (delta !== 0) return delta
  }
  return 0
}

/**
 * What is newer than a pinned tag, from the registry's tags ({ name, pushedAt }). Same variant (suffix) only.
 * `patch`: the newest of the same MAJOR.MINOR; `line`: the newest minor of the same major; both null if none.
 */
export function newerTags(currentTag, tags) {
  const current = parseTag(currentTag)
  if (!current || current.numbers.length < 2) return { floating: true, patch: null, line: null }
  // X.Y.Z: the line is X.Y. X.Y (PostgreSQL): the line is X and the minor is the patch.
  const lineLength = current.numbers.length - 1
  const same = tags
    .map(tag => ({ ...tag, parsed: parseTag(tag.name) }))
    .filter(tag => tag.parsed && tag.parsed.suffix === current.suffix && tag.parsed.numbers.length === current.numbers.length)
  const newest = list => list.sort((a, b) => compare(b.parsed.numbers, a.parsed.numbers))[0] ?? null
  const patch = newest(same.filter(tag => compare(tag.parsed.numbers.slice(0, lineLength), current.numbers.slice(0, lineLength)) === 0
    && compare(tag.parsed.numbers, current.numbers) > 0))
  const line = lineLength < 2 ? null : newest(same.filter(tag => tag.parsed.numbers[0] === current.numbers[0]
    && compare(tag.parsed.numbers.slice(0, lineLength), current.numbers.slice(0, lineLength)) > 0))
  const view = tag => (tag ? { name: tag.name, pushedAt: tag.pushedAt } : null)
  return { floating: false, patch: view(patch), line: view(line) }
}

/**
 * The findings for the pins of release-inputs.json. `registry(repo)` returns the repository's tags; `sources` returns the
 * newest known version of each source component. Both are passed in so the rules can be tested without a network.
 */
export async function freshnessReport(inputs, { registry, sources, today = new Date(), graceDays = 14 }) {
  const problems = []
  const notes = []
  for (const [key, reference] of Object.entries(inputs.images ?? {})) {
    const { repo, tag } = parseImage(reference)
    const found = newerTags(tag, await registry(repo))
    const label = `${key} (${repo.replace(/^library\//, "")}:${tag})`
    if (found.floating) { notes.push(`${label}: a floating tag; only its digest pins it, so its age is not checked here`); continue }
    if (found.patch) {
      const age = Math.floor((today.getTime() - Date.parse(found.patch.pushedAt)) / DAY_MS)
      const text = `${label}: ${found.patch.name} is out (${Number.isFinite(age) ? `${age} day(s)` : "date unknown"})`
      if (!Number.isFinite(age) || age > graceDays) problems.push(`${text}, a newer patch of the same line`)
      else notes.push(`${text}, inside the ${graceDays}-day grace`)
    }
    if (found.line) notes.push(`${label}: a newer line exists (${found.line.name}); a move to it is a decision, not a patch`)
  }
  const pinned = inputs.postgresSource?.components ?? {}
  const latest = await sources()
  for (const [name, component] of Object.entries(pinned)) {
    const newest = latest[name]
    if (!newest) { notes.push(`source ${name} ${component.version}: the newest version could not be read tonight`); continue }
    if (compare(parseTag(newest)?.numbers ?? [], parseTag(component.version)?.numbers ?? []) > 0) {
      problems.push(`source ${name}: ${newest} is out, the pin is ${component.version}`)
    }
  }
  return { problems, notes }
}

/* ---------- the real registry and release feeds ---------- */

const json = async url => {
  const response = await fetch(url, { headers: { "user-agent": "lospor-freshness-watch" } })
  if (!response.ok) throw new Error(`${url}: ${response.status}`)
  return response.json()
}
const text = async url => {
  const response = await fetch(url, { headers: { "user-agent": "lospor-freshness-watch" } })
  if (!response.ok) throw new Error(`${url}: ${response.status}`)
  return response.text()
}

async function dockerHubTags(repo) {
  const tags = []
  for (let page = 1; page <= 3; page++) {
    const body = await json(`https://hub.docker.com/v2/repositories/${repo}/tags?page_size=100&ordering=last_updated&page=${page}`)
    for (const item of body.results ?? []) tags.push({ name: item.name, pushedAt: item.tag_last_pushed ?? item.last_updated })
    if (!body.next) break
  }
  return tags
}

async function newestSources(inputs) {
  const out = {}
  const major = String(inputs.postgresSource?.components?.postgresql?.version ?? "").split(".")[0]
  const settle = async (name, read) => { try { out[name] = await read() } catch { /* reported as unreadable */ } }
  await settle("postgresql", async () => {
    const listing = await text("https://ftp.postgresql.org/pub/source/")
    const versions = [...listing.matchAll(new RegExp(`v(${major}\\.\\d+)`, "g"))].map(match => match[1])
    return versions.sort((a, b) => compare(a.split(".").map(Number), b.split(".").map(Number))).at(-1)
  })
  await settle("zlib", async () => String((await json("https://api.github.com/repos/madler/zlib/releases/latest")).tag_name).replace(/^v/, ""))
  await settle("acl", async () => {
    const listing = await text("https://download.savannah.gnu.org/releases/acl/")
    const versions = [...listing.matchAll(/acl-(\d+\.\d+\.\d+)\.tar\.gz/g)].map(match => match[1])
    return versions.sort((a, b) => compare(a.split(".").map(Number), b.split(".").map(Number))).at(-1)
  })
  return out
}

async function main() {
  const [path, ...rest] = process.argv.slice(2)
  if (!path) { console.error("Usage: node scripts/freshness-watch.mjs release-inputs.json [--grace-days N]"); process.exit(2) }
  const at = rest.indexOf("--grace-days")
  const graceDays = at === -1 ? 14 : Number(rest[at + 1])
  if (!Number.isInteger(graceDays) || graceDays < 0) throw new Error("--grace-days takes a whole number of days")
  const inputs = JSON.parse(readFileSync(path, "utf8"))
  const cache = new Map()
  const registry = repo => { if (!cache.has(repo)) cache.set(repo, dockerHubTags(repo)); return cache.get(repo) }
  const { problems, notes } = await freshnessReport(inputs, { registry, sources: () => newestSources(inputs), graceDays })
  for (const note of notes) console.log(`note: ${note}`)
  if (!problems.length) console.log("Pinned images and sources: none behind beyond the grace.")
  for (const problem of problems) console.error(`- ${problem}`)
  if (problems.length) process.exit(1)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main()
