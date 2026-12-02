#!/usr/bin/env node
// The fix the nightly security watch proposes (security-watch.yml): a pull request, never a merge.
//
//   node scripts/security-watch-rebuild.mjs <YYYY-MM-DD> --body <file> <image>.json...
//
// Reads the Trivy reports of the published images. For each image with a HIGH or CRITICAL finding that now has a fix, if its
// Dockerfile upgrades its packages while it builds (`apk upgrade`, `apt-get upgrade`), the next build of that image already
// carries the fix; the release reuses an unchanged image from the previous release by the fingerprint of its Dockerfile, so
// the Dockerfile gets a one-line stamp and the fingerprint changes. A Dockerfile that does not upgrade (the fix needs a newer
// pinned base, or a new package version) is not touched: it is named in the pull request for a person to decide.
//
// It edits Dockerfiles and writes the text of the pull request body. It never commits, pushes or merges: the workflow opens
// the pull request, CI runs on it, and a person merges it. Nothing reaches an appliance until a release is cut from main.

import { existsSync, readFileSync, writeFileSync } from "node:fs"
import { basename, extname, join } from "node:path"
import { pathToFileURL } from "node:url"
import { IMAGES } from "./image-reuse.mjs"

export const STAMP_PREFIX = "# security-watch rebuild:"

/** Findings a rebuild may carry: HIGH or CRITICAL with a fixed version, per image. */
export function fixableByImage(reports) {
  const byImage = new Map()
  for (const { image, report } of reports) {
    for (const result of Array.isArray(report?.Results) ? report.Results : []) {
      for (const finding of Array.isArray(result.Vulnerabilities) ? result.Vulnerabilities : []) {
        const severity = String(finding.Severity ?? "").toUpperCase()
        const fix = typeof finding.FixedVersion === "string" ? finding.FixedVersion.trim() : ""
        if ((severity !== "HIGH" && severity !== "CRITICAL") || !fix) continue
        const row = { id: String(finding.VulnerabilityID ?? ""), pkg: String(finding.PkgName ?? ""), fix, severity }
        const list = byImage.get(image) ?? []
        if (!list.some(item => item.id === row.id && item.pkg === row.pkg)) list.push(row)
        byImage.set(image, list)
      }
    }
  }
  return byImage
}

/** True when the Dockerfile pulls the newest packages while it builds, so a rebuild alone picks a fix up. */
export function upgradesWhileBuilding(dockerfile) {
  return /^\s*(?:RUN\s+.*\b(?:apk\s+upgrade|apt-get\s+(?:-y\s+)?(?:dist-)?upgrade|apt\s+upgrade|dnf\s+upgrade|yum\s+update))/m.test(dockerfile.replace(/\\\r?\n/g, " "))
}

/** The Dockerfile with its one stamp line set (replaced when there is one, else added at the end), keeping its line endings. */
export function stampDockerfile(dockerfile, date, findings) {
  const eol = dockerfile.includes("\r\n") ? "\r\n" : "\n"
  const ids = [...new Set(findings.map(item => item.id))].sort().join(", ")
  const line = `${STAMP_PREFIX} ${date} for ${ids}`
  const lines = dockerfile.split(/\r?\n/)
  const at = lines.findIndex(item => item.startsWith(STAMP_PREFIX))
  // The same fixes already stamped (whatever the date): the file is left as it is, or the watch would open a new pull
  // request every night for a fix that is merged and waiting for the next release.
  if (at >= 0 && lines[at].replace(/^.*? for /, "") === ids) return dockerfile
  if (at >= 0) lines[at] = line
  else {
    while (lines.length > 0 && lines[lines.length - 1] === "") lines.pop()
    lines.push(line)
    lines.push("")
  }
  return lines.join(eol)
}

/** What to change in `root` and what to leave to a person; applies the stamps. */
export function applyRebuild(root, date, reports) {
  const stamped = []
  const manual = []
  const done = new Set()
  for (const [image, findings] of fixableByImage(reports)) {
    const entry = IMAGES[image]
    if (!entry) { manual.push({ image, findings, why: "not one of the ten release images" }); continue }
    const path = join(root, entry.dockerfile)
    const text = existsSync(path) ? readFileSync(path, "utf8") : ""
    if (!upgradesWhileBuilding(text)) {
      manual.push({ image, findings, why: `${entry.dockerfile} does not upgrade packages while it builds: the fix needs a newer pinned base image or package version` })
      continue
    }
    if (!done.has(entry.dockerfile)) {
      // Images that share a Dockerfile (api, migrate, tools) are stamped once, with all their findings.
      const all = [...fixableByImage(reports)].filter(([name]) => IMAGES[name]?.dockerfile === entry.dockerfile).flatMap(([, rows]) => rows)
      writeFileSync(path, stampDockerfile(text, date, all))
      done.add(entry.dockerfile)
    }
    stamped.push({ image, findings, dockerfile: entry.dockerfile })
  }
  return { stamped, manual }
}

export function bodyOf({ stamped, manual }, date) {
  const rows = findings => findings.map(item => `  - ${item.severity} ${item.id} in ${item.pkg}, fixed in ${item.fix}`).join("\n")
  const lines = [`## Security watch ${date}: a fix is available`, "",
    "Proposed by the nightly `security-watch`. **Nothing here ships by itself**: merging only prepares `main`; an appliance gets it with the next release (a patch, if you want it sooner).", ""]
  if (stamped.length) {
    lines.push("### Rebuilt by this pull request", "",
      "The Dockerfile of each image upgrades its packages while it builds, so a rebuild carries the fix. The stamp line changes the Dockerfile's fingerprint, so the next release builds the image again instead of reusing the old one.", "")
    for (const item of stamped) lines.push(`- **${item.image}** (\`${item.dockerfile}\`)`, rows(item.findings))
    lines.push("")
  }
  if (manual.length) {
    lines.push("### Needs a person", "")
    for (const item of manual) lines.push(`- **${item.image}**: ${item.why}`, rows(item.findings))
    lines.push("")
  }
  lines.push("CI runs on this pull request. A fixable HIGH or CRITICAL cannot be accepted as a risk exception, so the next release would fail on it.")
  return `${lines.join("\n")}\n`
}

function main() {
  const [date, ...rest] = process.argv.slice(2)
  const bodyAt = rest.indexOf("--body")
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date ?? "") || bodyAt < 0 || !rest[bodyAt + 1]) {
    console.error("Usage: node scripts/security-watch-rebuild.mjs <YYYY-MM-DD> --body <file> <image>.json...")
    process.exit(2)
  }
  const bodyPath = rest[bodyAt + 1]
  const reportPaths = rest.filter((_, index) => index !== bodyAt && index !== bodyAt + 1)
  const reports = reportPaths.map(path => ({ image: basename(path, extname(path)), report: JSON.parse(readFileSync(path, "utf8")) }))
  const result = applyRebuild(process.cwd(), date, reports)
  writeFileSync(bodyPath, bodyOf(result, date))
  console.log(`${result.stamped.length} image(s) stamped, ${result.manual.length} left to a person.`)
  // Exit 0 when there is something to propose (a stamp), 3 when there is nothing a pull request can change.
  process.exit(result.stamped.length > 0 ? 0 : 3)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main()
