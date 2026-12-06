import assert from "node:assert/strict"
import test from "node:test"
import { freshnessReport, newerTags, parseImage, parseTag } from "./freshness-watch.mjs"

const today = new Date("2026-12-06T04:00:00Z")
const tag = (name, daysAgo) => ({ name, pushedAt: new Date(today.getTime() - daysAgo * 86_400_000).toISOString() })

test("an image reference and a tag are read apart", () => {
  assert.deepEqual(parseImage("caddy:2.11.7-alpine@sha256:" + "a".repeat(64)), { repo: "library/caddy", tag: "2.11.7-alpine" })
  assert.deepEqual(parseImage("curlimages/curl:8.23.0"), { repo: "curlimages/curl", tag: "8.23.0" })
  assert.deepEqual(parseTag("1.26.11-alpine3.24"), { numbers: [1, 26, 11], suffix: "-alpine3.24" })
  assert.equal(parseTag("latest"), null)
  assert.throws(() => parseImage("caddy"), /no tag/)
})

test("a newer patch of the same line and variant is found; other variants and lines are not mistaken for it", () => {
  const tags = [tag("2.11.7-alpine", 40), tag("2.11.8-alpine", 32), tag("2.11.9-alpine", 31), tag("2.11.9", 31), tag("2.12.0-alpine", 2), tag("2.11.9-builder", 31)]
  const found = newerTags("2.11.7-alpine", tags)
  assert.equal(found.patch.name, "2.11.9-alpine")
  assert.equal(found.line.name, "2.12.0-alpine")
  assert.equal(newerTags("2.11.9-alpine", tags).patch, null)
})

test("a floating tag has no patch to compare, and X.Y counts the minor as the patch", () => {
  assert.equal(newerTags("24-alpine3.24", [tag("24.23.0-alpine3.24", 3)]).floating, true)
  const pg = newerTags("17.12-trixie", [tag("17.12-trixie", 30), tag("17.13-trixie", 20), tag("18.1-trixie", 5), tag("17.13-alpine", 20)])
  assert.equal(pg.patch.name, "17.13-trixie")
  assert.equal(pg.line, null)
})

const inputs = {
  images: { caddyRuntime: "caddy:2.11.7-alpine@sha256:" + "b".repeat(64), node: "node:24-alpine3.24", trivy: "aquasec/trivy:0.77.0" },
  postgresSource: { components: { postgresql: { version: "17.12" }, zlib: { version: "1.4" }, acl: { version: "2.4.0" } } },
}
const registry = async repo => ({
  "library/caddy": [tag("2.11.9-alpine", 31), tag("2.11.7-alpine", 40)],
  "library/node": [tag("24.23.0-alpine3.24", 3)],
  "aquasec/trivy": [tag("0.77.0", 5)],
})[repo] ?? []

test("a patch out longer than the grace is a problem; a newer line, a floating tag and a patch inside the grace are notes", async () => {
  const sources = async () => ({ postgresql: "17.12", zlib: "1.4", acl: "2.4.0" })
  const { problems, notes } = await freshnessReport(inputs, { registry, sources, today })
  assert.equal(problems.length, 1)
  assert.match(problems[0], /caddyRuntime.*2\.11\.9-alpine is out \(31 day/)
  assert.match(notes.join("\n"), /node .*floating tag/)
  const young = await freshnessReport(inputs, { registry: async repo => (repo === "library/caddy" ? [tag("2.11.9-alpine", 3)] : []), sources, today })
  assert.deepEqual(young.problems, [])
  assert.match(young.notes.join("\n"), /inside the 14-day grace/)
})

test("a source component with a newer release is a problem, an unreadable feed is a note", async () => {
  const quiet = async () => []
  const behind = await freshnessReport(inputs, { registry: quiet, sources: async () => ({ postgresql: "17.13", zlib: "1.4" }), today })
  assert.deepEqual(behind.problems, ["source postgresql: 17.13 is out, the pin is 17.12"])
  assert.match(behind.notes.join("\n"), /source acl 2\.4\.0: the newest version could not be read/)
})
