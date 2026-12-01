import assert from "node:assert/strict"
import test from "node:test"
import { REQUIRED_CHECKS, RollbackProofError, proofSha256 } from "./rollback-proof-lib.mjs"
import { parseArguments, run } from "./rollback-proof-cli.mjs"

const allPass = Object.fromEntries(REQUIRED_CHECKS.map(name => [name, true]))
const buildArguments = overrides => {
  const base = {
    release: "1.17.0", previous: "1.16.0", "previous-lock-sha256": "b".repeat(64),
    migration: "20261201000000_synthetic_proof_column", results: "gates.json", out: "proof.json", ...overrides,
  }
  return ["build", ...Object.entries(base).flatMap(([key, value]) => [`--${key}`, value])]
}
const io = results => {
  const written = {}
  return {
    written,
    read: (path) => path === "gates.json" ? JSON.stringify(results) : (() => { throw new Error("unexpected read " + path) })(),
    write: (path, text) => { written[path] = text },
    now: () => new Date("2026-12-01T18:00:00.123Z"),
  }
}

test("build writes the proof and prints its digest; the time is a whole second in UTC", () => {
  const files = io(allPass)
  const digest = run(buildArguments({}), files)
  assert.equal(JSON.parse(files.written["proof.json"]).testedAt, "2026-12-01T18:00:00Z")
  assert.equal(digest, proofSha256(files.written["proof.json"]))
})

test("a failed gate writes nothing and names the gate", () => {
  const files = io({ ...allPass, "previous-api-ready": false })
  assert.throws(() => run(buildArguments({}), files), error => error instanceof RollbackProofError && /previous-api-ready/.test(error.message))
  assert.deepEqual(files.written, {})
})

test("a missing option or unreadable results is a clear refusal", () => {
  assert.throws(() => run(buildArguments({ release: "" }).filter(value => value !== "--release" && value !== ""), io(allPass)), /--release is required/)
  assert.throws(() => run(buildArguments({}), { ...io(allPass), read: () => "{ not json" }), /not readable JSON/)
  assert.throws(() => run(["publish"], io(allPass)), RollbackProofError)
  assert.throws(() => parseArguments(["build", "--release"]), /needs a value/)
})

test("digest prints the sha256 of the file's exact bytes", () => {
  const files = { read: () => "abc\n" }
  assert.equal(run(["digest", "proof.json"], files), "edeaaff3f1774ad2888673770c6d64097e391bc362d7d6fb34982ddf0efd18cb")
})
