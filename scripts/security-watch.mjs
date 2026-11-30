#!/usr/bin/env node
// The nightly security watch (security-watch.yml): early warning, not a gate.
//
// A release fails on a fixable HIGH or any CRITICAL finding, and on a risk
// exception that has expired. Both used to be discovered on release day, after
// an hour of builds (the libzstd finding of the 1.15.0 candidate). This checks
// the same two things every night against what hospitals actually run -- the
// ten images of the latest published release, by digest -- so a failure arrives
// as a GitHub notification days or weeks before the next release needs it.
//
//   node scripts/security-watch.mjs expiry <exceptions.json> [--warn-days N]
//     Fails when an exception has expired or expires within N days (default 21).
//
//   node scripts/security-watch.mjs findings <version> <exceptions.json> <image>.json...
//     Reads Trivy JSON reports named after their image and fails on a CRITICAL,
//     on a HIGH that now has a fix (rebuild or move the pin), and on an unfixed
//     HIGH that no exception for <version> covers.
//
// It never changes anything: the decision to rebuild, move a pin or accept a
// finding stays with the maintainer.

import { readFileSync } from "node:fs"
import { basename, extname } from "node:path"
import { pathToFileURL } from "node:url"
import { exceptionCoversRelease } from "./release-artifacts-lib.mjs"

const DAY_MS = 86_400_000

/** Exceptions that have expired, or expire within `warnDays` of `today`. */
export function expiryProblems(exceptions, today = new Date(), warnDays = 21) {
  const problems = []
  for (const exception of exceptions) {
    const end = Date.parse(`${exception.expiresAt}T23:59:59.999Z`)
    const what = `${exception.image} ${exception.vulnerabilityId} ${exception.package} (${exception.release})`
    if (!Number.isFinite(end)) problems.push(`${what}: expiresAt '${exception.expiresAt}' is not a date`)
    else if (end < today.getTime()) problems.push(`${what}: expired on ${exception.expiresAt}; the next release fails until it is fixed or accepted again`)
    else if (end - today.getTime() < warnDays * DAY_MS) {
      problems.push(`${what}: expires on ${exception.expiresAt}, in ${Math.ceil((end - today.getTime()) / DAY_MS)} day(s)`)
    }
  }
  return problems
}

/** Findings in published images that the next release would fail on. */
export function findingProblems(reports, exceptions, version) {
  const covered = new Set(exceptions
    .filter(exception => exceptionCoversRelease(exception.release, version))
    .map(exception => `${exception.image}\t${exception.vulnerabilityId}\t${exception.package}`))
  const problems = []
  for (const { image, report } of reports) {
    for (const result of Array.isArray(report?.Results) ? report.Results : []) {
      for (const finding of Array.isArray(result.Vulnerabilities) ? result.Vulnerabilities : []) {
        const severity = String(finding.Severity ?? "").toUpperCase()
        const id = String(finding.VulnerabilityID ?? "")
        const pkg = String(finding.PkgName ?? "")
        const fix = typeof finding.FixedVersion === "string" ? finding.FixedVersion.trim() : ""
        if (severity === "CRITICAL") problems.push(`${image}: CRITICAL ${id} in ${pkg}${fix ? ` (fixed in ${fix})` : ""}`)
        else if (severity !== "HIGH") continue
        else if (fix) problems.push(`${image}: HIGH ${id} in ${pkg} now has a fix (${fix}); rebuild the image or move its pin`)
        else if (!covered.has(`${image}\t${id}\t${pkg}`)) problems.push(`${image}: unfixed HIGH ${id} in ${pkg} has no exception covering ${version}`)
      }
    }
  }
  return [...new Set(problems)]
}

function main() {
  const [command, ...args] = process.argv.slice(2)
  let problems
  if (command === "expiry" && args.length >= 1) {
    const at = args.indexOf("--warn-days")
    const warnDays = at === -1 ? 21 : Number(args[at + 1])
    if (!Number.isInteger(warnDays) || warnDays < 0) throw new Error("--warn-days takes a whole number of days")
    problems = expiryProblems(JSON.parse(readFileSync(args[0], "utf8")).exceptions, new Date(), warnDays)
    if (!problems.length) console.log(`Risk exceptions: none expired or expiring within ${warnDays} day(s).`)
  } else if (command === "findings" && args.length >= 3) {
    const [version, exceptionsPath, ...reportPaths] = args
    const reports = reportPaths.map(path => ({ image: basename(path, extname(path)), report: JSON.parse(readFileSync(path, "utf8")) }))
    problems = findingProblems(reports, JSON.parse(readFileSync(exceptionsPath, "utf8")).exceptions, version)
    if (!problems.length) console.log(`Published ${version} images: no finding the next release would fail on (${reports.length} images).`)
  } else {
    console.error("Usage: node scripts/security-watch.mjs expiry <exceptions.json> [--warn-days N]\n       node scripts/security-watch.mjs findings <version> <exceptions.json> <image>.json...")
    process.exit(2)
  }
  for (const problem of problems) console.error(`- ${problem}`)
  if (problems.length) process.exit(1)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main()
