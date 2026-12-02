import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import test from "node:test"
import { REQUIRED_CHECKS, RollbackProofError, buildRollbackProof, passedChecks, proofSha256 } from "./rollback-proof-lib.mjs"

const allPass = Object.fromEntries(REQUIRED_CHECKS.map(name => [name, true]))
const input = overrides => ({
  releaseVersion: "1.17.0",
  previousVersion: "1.16.0",
  previousLockSha256: "a".repeat(64),
  newSchemaMigration: "20261201000000_synthetic_proof_column",
  testedAt: "2026-12-01T18:00:00Z",
  results: allPass,
  ...overrides,
})

test("the gates are exactly the seven the appliance's verifier requires", () => {
  assert.deepEqual([...REQUIRED_CHECKS].sort(), [
    "clinical-read", "clinical-write", "doctor", "previous-api-live", "previous-api-ready", "previous-pwa-smoke", "previous-web-smoke",
  ])
})

test("a proof is built only when every gate passed, and says so in the order the verifier lists them", () => {
  const proof = JSON.parse(buildRollbackProof(input()))
  assert.deepEqual(Object.keys(proof).sort(), ["checks", "newSchemaMigration", "previousLockSha256", "previousVersion", "releaseVersion", "schemaVersion", "testedAt"])
  assert.deepEqual(proof.checks, [...REQUIRED_CHECKS])
  assert.equal(proof.schemaVersion, 1)
  assert.ok(buildRollbackProof(input()).endsWith("}\n"))
})

test("one failed gate means no proof, naming the gate", () => {
  assert.throws(() => buildRollbackProof(input({ results: { ...allPass, "clinical-write": false } })), error =>
    error instanceof RollbackProofError && /no proof: clinical-write/.test(error.message))
  assert.throws(() => passedChecks({ ...allPass, doctor: false, "clinical-read": false }), /clinical-read, doctor/)
})

test("an unreported or unknown gate is refused, not read as a pass", () => {
  const { doctor, ...missing } = allPass
  assert.throws(() => passedChecks(missing), /not reported as true or false: doctor/)
  assert.throws(() => passedChecks({ ...allPass, doctor: "yes" }), /not reported as true or false: doctor/)
  assert.throws(() => passedChecks({ ...allPass, "made-up-gate": true }), /Unknown gate\(s\): made-up-gate/)
  assert.throws(() => passedChecks(null), RollbackProofError)
  assert.throws(() => passedChecks([]), RollbackProofError)
})

test("every identity field is checked in the form the verifier expects", () => {
  for (const bad of [
    { releaseVersion: "1.17" }, { previousVersion: "v1.16.0" }, { previousLockSha256: "A".repeat(64) }, { previousLockSha256: "a".repeat(63) },
    { newSchemaMigration: "synthetic" }, { newSchemaMigration: "2026120100000_short" }, { testedAt: "2026-12-01 18:00:00" }, { testedAt: "2026-12-01T18:00:00.000Z" },
  ]) assert.throws(() => buildRollbackProof(input(bad)), RollbackProofError, JSON.stringify(bad))
})

test("the digest recorded in the compatibility row is the file's sha256", () => {
  assert.equal(proofSha256("abc\n"), "edeaaff3f1774ad2888673770c6d64097e391bc362d7d6fb34982ddf0efd18cb")
})

// The appliance's own verifier, run on a built proof, when python3 is usable (a Windows host has only a stub).
const python = spawnSync("python3", ["-c", "import sys; print(sys.version_info[0])"], { encoding: "utf8" })
test("the appliance's verifier accepts a built proof and refuses an altered one", { skip: python.status !== 0 || python.stdout.trim() !== "3" }, () => {
  const directory = mkdtempSync(join(tmpdir(), "rollback-proof-"))
  try {
    const verify = (text, version, schema) => {
      const path = join(directory, "proof.json")
      writeFileSync(path, text)
      return spawnSync("python3", ["-I", join(import.meta.dirname, "rollback-compatibility-evidence.py"), path, version, schema], { encoding: "utf8" })
    }
    const good = buildRollbackProof(input())
    assert.equal(verify(good, "1.17.0", "20261201000000_synthetic_proof_column").status, 0)
    assert.notEqual(verify(good, "1.18.0", "20261201000000_synthetic_proof_column").status, 0, "a different release")
    assert.notEqual(verify(good, "1.17.0", "20261202000000_other").status, 0, "a different schema")
    const fewer = JSON.parse(good)
    fewer.checks = fewer.checks.slice(1)
    assert.notEqual(verify(JSON.stringify(fewer), "1.17.0", "20261201000000_synthetic_proof_column").status, 0, "a missing gate")
  } finally {
    rmSync(directory, { recursive: true, force: true })
  }
})
