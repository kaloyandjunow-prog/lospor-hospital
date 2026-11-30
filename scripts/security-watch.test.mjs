import assert from "node:assert/strict"
import test from "node:test"
import { expiryProblems, findingProblems } from "./security-watch.mjs"

const exception = (over = {}) => ({
  release: "1.15.0", expiresAt: "2026-12-31", image: "postgres", vulnerabilityId: "CVE-2026-107494", package: "openssl",
  justification: "No fixed package exists in Debian trixie.", ...over,
})
const report = (...vulnerabilities) => ({ Results: [{ Vulnerabilities: vulnerabilities }] })
const high = (over = {}) => ({ Severity: "HIGH", VulnerabilityID: "CVE-2026-107494", PkgName: "openssl", ...over })

test("expiry warns ahead of the date, and says when one has already expired", () => {
  const today = new Date("2026-11-30T04:00:00Z")
  assert.deepEqual(expiryProblems([exception({ expiresAt: "2027-01-31" })], today, 21), [])
  assert.match(expiryProblems([exception()], today, 35)[0], /expires on 2026-12-31, in 32 day/)
  assert.deepEqual(expiryProblems([exception()], today, 21), [])
  assert.match(expiryProblems([exception({ expiresAt: "2026-11-29" })], today, 21)[0], /expired on 2026-11-29/)
  assert.match(expiryProblems([exception({ expiresAt: "soon" })], today, 21)[0], /not a date/)
})

test("findings: an accepted unfixed HIGH is quiet; a new fix, a CRITICAL or an uncovered HIGH is reported", () => {
  const exceptions = [exception()]
  assert.deepEqual(findingProblems([{ image: "postgres", report: report(high()) }], exceptions, "1.15.0"), [])
  assert.match(findingProblems([{ image: "postgres", report: report(high({ FixedVersion: "3.5.10" })) }], exceptions, "1.15.0")[0], /now has a fix \(3\.5\.10\)/)
  assert.match(findingProblems([{ image: "api", report: report({ Severity: "CRITICAL", VulnerabilityID: "CVE-1", PkgName: "x" }) }], exceptions, "1.15.0")[0], /CRITICAL CVE-1/)
  assert.match(findingProblems([{ image: "caddy", report: report(high({ VulnerabilityID: "CVE-2" })) }], exceptions, "1.15.0")[0], /no exception covering 1\.15\.0/)
  // A line exception covers the line; medium findings are not this watch's business.
  assert.deepEqual(findingProblems([{ image: "postgres", report: report(high(), { Severity: "MEDIUM", VulnerabilityID: "CVE-3", PkgName: "y" }) }], [exception({ release: "1.15.x" })], "1.15.2"), [])
})
