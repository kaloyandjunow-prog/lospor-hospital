import assert from "node:assert/strict"
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import test from "node:test"
import { STAMP_PREFIX, applyRebuild, bodyOf, fixableByImage, stampDockerfile, upgradesWhileBuilding } from "./security-watch-rebuild.mjs"

const finding = (over = {}) => ({ Severity: "HIGH", VulnerabilityID: "CVE-2026-107494", PkgName: "libcrypto3", FixedVersion: "3.5.10-r0", ...over })
const report = (...vulnerabilities) => ({ Results: [{ Vulnerabilities: vulnerabilities }] })

test("only a HIGH or CRITICAL with a fixed version is a fix a rebuild may carry, once per package", () => {
  const found = fixableByImage([
    { image: "caddy", report: report(finding(), finding(), finding({ VulnerabilityID: "CVE-2", Severity: "CRITICAL" }), finding({ VulnerabilityID: "CVE-3", FixedVersion: "" }), finding({ VulnerabilityID: "CVE-4", Severity: "MEDIUM" })) },
    { image: "web", report: report(finding({ FixedVersion: undefined })) },
  ])
  assert.deepEqual([...found.keys()], ["caddy"])
  assert.deepEqual(found.get("caddy").map(item => item.id), ["CVE-2026-107494", "CVE-2"])
})

test("a Dockerfile that upgrades while it builds carries a fix on rebuild; one that does not, does not", () => {
  assert.equal(upgradesWhileBuilding("FROM caddy\nRUN apk upgrade --no-cache\n"), true)
  assert.equal(upgradesWhileBuilding("FROM x\nRUN apk update && \\\n    apk upgrade --no-cache\n"), true)
  assert.equal(upgradesWhileBuilding("FROM debian\nRUN apt-get update && apt-get -y upgrade\n"), true)
  assert.equal(upgradesWhileBuilding("FROM node\nRUN npm ci\n# apk upgrade is not run here\n"), false)
})

test("the stamp is one line: added at the end, then replaced, and the line endings are kept", () => {
  const first = stampDockerfile("FROM a\nRUN apk upgrade\n", "2026-12-02", [{ id: "CVE-2" }, { id: "CVE-1" }])
  assert.equal(first, `FROM a\nRUN apk upgrade\n${STAMP_PREFIX} 2026-12-02 for CVE-1, CVE-2\n`)
  const second = stampDockerfile(first, "2026-12-09", [{ id: "CVE-3" }])
  assert.equal(second, `FROM a\nRUN apk upgrade\n${STAMP_PREFIX} 2026-12-09 for CVE-3\n`)
  // The same CVEs on another night leave the file alone, so no new pull request for a fix already proposed or merged.
  assert.equal(stampDockerfile(first, "2026-12-10", [{ id: "CVE-1" }, { id: "CVE-2" }]), first)
  assert.equal(stampDockerfile("FROM a\r\nRUN apk upgrade\r\n", "2026-12-02", [{ id: "CVE-1" }]), `FROM a\r\nRUN apk upgrade\r\n${STAMP_PREFIX} 2026-12-02 for CVE-1\r\n`)
})

test("a repository: an upgrading image is stamped, a pinned-base one is left to a person, and the body says both", () => {
  const root = mkdtempSync(join(tmpdir(), "sw-"))
  mkdirSync(join(root, "infra", "docker"), { recursive: true })
  writeFileSync(join(root, "infra", "docker", "caddy.Dockerfile"), "FROM caddy\nRUN apk upgrade --no-cache\n")
  writeFileSync(join(root, "infra", "docker", "postgres.Dockerfile"), "FROM postgres:17\nRUN echo no upgrade\n")
  const reports = [
    { image: "caddy", report: report(finding()) },
    { image: "postgres", report: report(finding({ PkgName: "openssl", FixedVersion: "3.5.10-1" })) },
    { image: "elsewhere", report: report(finding()) },
  ]
  const result = applyRebuild(root, "2026-12-02", reports)
  assert.deepEqual(result.stamped.map(item => item.image), ["caddy"])
  assert.deepEqual(result.manual.map(item => item.image), ["postgres", "elsewhere"])
  assert.match(readFileSync(join(root, "infra", "docker", "caddy.Dockerfile"), "utf8"), /# security-watch rebuild: 2026-12-02 for CVE-2026-107494/)
  assert.equal(readFileSync(join(root, "infra", "docker", "postgres.Dockerfile"), "utf8"), "FROM postgres:17\nRUN echo no upgrade\n")
  const body = bodyOf(result, "2026-12-02")
  assert.match(body, /Nothing here ships by itself/)
  assert.match(body, /\*\*caddy\*\*/)
  assert.match(body, /Needs a person[\s\S]*\*\*postgres\*\*: infra\/docker\/postgres\.Dockerfile does not upgrade/)
})
