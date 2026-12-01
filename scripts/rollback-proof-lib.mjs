// The rollback-compatibility proof (rollback-compatibility-proof.json) as the release tooling builds it.
//
// A release that changes the database schema may declare "service-compatible" only with signed, hash-bound
// evidence that the exact previous application has run against the exact new schema (see
// scripts/rollback-compatibility-evidence.py, which verifies a proof on the appliance). This module is the other
// half: it builds the file, and only from results that all passed. A failed gate never yields a proof.
//
// It builds nothing from a run that did not happen: the harness (scripts/prove-rollback-compatibility.sh)
// reports one boolean per gate, and this module refuses anything but the exact seven.

import { createHash } from "node:crypto"

/** The gates the verifier on the appliance requires, exactly (rollback-compatibility-evidence.py REQUIRED_CHECKS). */
export const REQUIRED_CHECKS = Object.freeze([
  "previous-api-live",
  "previous-api-ready",
  "previous-web-smoke",
  "previous-pwa-smoke",
  "clinical-read",
  "clinical-write",
  "doctor",
])

const VERSION = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/
const SHA256 = /^[a-f0-9]{64}$/
const MIGRATION = /^\d{14}_[a-z0-9_]{1,80}$/
const TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/
/** The appliance refuses a proof larger than this (rollback-compatibility-evidence.py). */
export const MAX_PROOF_BYTES = 32_768

export class RollbackProofError extends Error {}
const refuse = message => { throw new RollbackProofError(message) }

/**
 * The checks that passed, from one boolean per gate. Every required gate must be reported, none unknown,
 * and every one must be true: a proof is a statement that all of them passed.
 */
export function passedChecks(results) {
  if (!results || typeof results !== "object" || Array.isArray(results)) refuse("The gate results must be an object of gate name to true or false.")
  const unknown = Object.keys(results).filter(name => !REQUIRED_CHECKS.includes(name))
  if (unknown.length > 0) refuse(`Unknown gate(s): ${unknown.join(", ")}.`)
  const unreported = REQUIRED_CHECKS.filter(name => typeof results[name] !== "boolean")
  if (unreported.length > 0) refuse(`Gate(s) not reported as true or false: ${unreported.join(", ")}.`)
  const failed = REQUIRED_CHECKS.filter(name => results[name] === false)
  if (failed.length > 0) refuse(`Gate(s) failed, so there is no proof: ${failed.join(", ")}.`)
  return [...REQUIRED_CHECKS]
}

/** The proof, as the exact JSON text to commit (a trailing newline, two-space indent). */
export function buildRollbackProof({ releaseVersion, previousVersion, previousLockSha256, newSchemaMigration, testedAt, results }) {
  if (!VERSION.test(String(releaseVersion))) refuse("releaseVersion must be X.Y.Z.")
  if (!VERSION.test(String(previousVersion))) refuse("previousVersion must be X.Y.Z.")
  if (!SHA256.test(String(previousLockSha256))) refuse("previousLockSha256 must be 64 lowercase hex characters.")
  if (!MIGRATION.test(String(newSchemaMigration))) refuse("newSchemaMigration must be a migration name such as 20261125100000_name.")
  if (!TIMESTAMP.test(String(testedAt))) refuse("testedAt must be a UTC time such as 2026-12-01T16:47:17Z.")
  const proof = {
    schemaVersion: 1,
    releaseVersion,
    previousVersion,
    previousLockSha256,
    newSchemaMigration,
    testedAt,
    checks: passedChecks(results),
  }
  const text = `${JSON.stringify(proof, null, 2)}\n`
  if (Buffer.byteLength(text) > MAX_PROOF_BYTES) refuse("The proof is larger than the appliance accepts.")
  return text
}

/** The digest release-compatibility.tsv records for the proof: sha256 of the file's exact bytes. */
export function proofSha256(text) {
  return createHash("sha256").update(text).digest("hex")
}
