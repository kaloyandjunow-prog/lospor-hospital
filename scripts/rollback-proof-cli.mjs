#!/usr/bin/env node
// Builds rollback-compatibility-proof.json from the gate results the harness collected.
//
//   node scripts/rollback-proof-cli.mjs build --release X.Y.Z --previous X.Y.Z --previous-lock-sha256 <hex>
//        --migration <name> --results <gates.json> --out <proof.json> [--tested-at <UTC>]
//   node scripts/rollback-proof-cli.mjs digest <proof.json>
//
// `results` is a JSON object of gate name to true or false. A failed gate prints which one and exits non-zero:
// no file is written. See rollback-proof-lib.mjs.

import { readFileSync, writeFileSync } from "node:fs"
import { pathToFileURL } from "node:url"
import { RollbackProofError, buildRollbackProof, proofSha256 } from "./rollback-proof-lib.mjs"

export function parseArguments(argv) {
  const [command, ...rest] = argv
  const options = new Map()
  const positional = []
  for (let index = 0; index < rest.length; index++) {
    const value = rest[index]
    if (value.startsWith("--")) {
      const next = rest[index + 1]
      if (next === undefined || next.startsWith("--")) throw new RollbackProofError(`${value} needs a value.`)
      options.set(value.slice(2), next)
      index++
    } else positional.push(value)
  }
  return { command, options, positional }
}

export function run(argv, { read = readFileSync, write = writeFileSync, now = () => new Date() } = {}) {
  const { command, options, positional } = parseArguments(argv)
  if (command === "digest") {
    if (positional.length !== 1) throw new RollbackProofError("Usage: digest <proof.json>")
    return proofSha256(read(positional[0], "utf8"))
  }
  if (command !== "build") throw new RollbackProofError("Usage: build --release --previous --previous-lock-sha256 --migration --results --out | digest <proof.json>")
  const need = name => options.get(name) ?? (() => { throw new RollbackProofError(`--${name} is required.`) })()
  let results
  try {
    results = JSON.parse(read(need("results"), "utf8"))
  } catch (error) {
    if (error instanceof RollbackProofError) throw error
    throw new RollbackProofError("The results file is not readable JSON.")
  }
  const testedAt = options.get("tested-at") ?? now().toISOString().replace(/\.\d{3}Z$/, "Z")
  const text = buildRollbackProof({
    releaseVersion: need("release"),
    previousVersion: need("previous"),
    previousLockSha256: need("previous-lock-sha256"),
    newSchemaMigration: need("migration"),
    testedAt,
    results,
  })
  write(need("out"), text)
  return proofSha256(text)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    console.log(run(process.argv.slice(2)))
  } catch (error) {
    if (!(error instanceof RollbackProofError)) throw error
    console.error(error.message)
    process.exit(1)
  }
}
