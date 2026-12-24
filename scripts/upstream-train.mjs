#!/usr/bin/env node
// Release the upstream train in one approved run (1.5.0).
//
//   node scripts/upstream-train.mjs core=10.17.3 api=10.17.3 web=10.17.4 pwa=10.17.3 [docs=X.Y.Z]
//                              print the plan, change nothing; add --yes to run it
//
// Only the repositories named are released, each with its own version, one step
// from its own last release: X.Y.Z+1, X.Y+1.0 or X+1.0.0. A skipped number is
// refused, so no repository jumps to match another. Without core=, each app keeps
// the Core version it pins.
//
// Order: Core first, then Web and PWA, then docs, then API (whose tag starts
// the cross-repository gate, so every other tag must already exist). Every PR that
// can be open is opened first, so their CI runs at the same time; Web, PWA and API
// pin Core's tag, so their PRs open as soon as Core is merged and tagged. Merges and
// tags then follow in that order. For each repo, on its current release branch:
//
//   1. refuse a dirty tree, a branch that is main, a version that is not one step
//      from the last release or not the package's, a CHANGELOG without its [X.Y.Z]
//      entry, or an API release-manifest.json that names another version;
//   2. (Web, PWA, API) pin @lospor/core to Core's version at the exact merged commit,
//      in package.json and package-lock.json, and commit that;
//   3. push the branch and open its PR (or reuse the open one);
//   4. wait until every check is green AND every check branch protection requires
//      has appeared and passed, then squash-merge; where main is protected (API,
//      docs) ask for the merge in the browser and wait for it;
//   5. tag the squash commit on main as vX.Y.Z and push the tag. Tags are made
//      after merging, never on the branch: squash creates a new commit.
//
// Reads LOSPOR_UPSTREAM_ROOT (default ../LOSPOR). Every step re-reads GitHub,
// so a run stopped halfway resumes: a merged PR is not merged again, an
// existing tag on the right commit is kept, and a tag on another commit stops.

import { execFileSync } from "node:child_process"
import { existsSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { setTimeout as sleep } from "node:timers/promises"
import { fileURLToPath, pathToFileURL } from "node:url"

export const OWNER = "kaloyandjunow-prog"
export const TRAIN = Object.freeze([
  { repo: "lospor-core", pinsCore: false, protectedMain: false },
  { repo: "lospor-app", pinsCore: true, protectedMain: false },
  { repo: "lospor-mobile", pinsCore: true, protectedMain: false },
  // Docs before API: pushing the API tag starts its cross-repository release
  // gate, which checks out all five repositories at the tag. With docs last,
  // its tag did not exist yet and the 9.14.0 gate failed.
  { repo: "lospor-docs", pinsCore: false, protectedMain: true },
  // The API's PR is squash-merged by the train like the others (the maintainer's call, 2026-12-01, and
  // `gh pr merge` does merge it): it comes last, and its tag starts the cross-repository gate.
  { repo: "lospor-api", pinsCore: true, protectedMain: false },
])
/** The name of each repository on the command line; release:vendor uses the same ones. */
export const KEY = Object.freeze({ "lospor-core": "core", "lospor-api": "api", "lospor-app": "web", "lospor-mobile": "pwa", "lospor-docs": "docs" })
/** The entry of each repository in the API's release-manifest.json. */
const MANIFEST_KEY = Object.freeze({ "lospor-core": "core", "lospor-api": "api", "lospor-app": "web", "lospor-mobile": "mobile", "lospor-docs": "docs" })

/** `core=10.17.3 web=10.17.4` as { "lospor-core": "10.17.3", "lospor-app": "10.17.4" }. */
export function parseVersions(args) {
  const versions = {}
  for (const arg of args) {
    const [, key, version] = /^([a-z]+)=(.+)$/.exec(arg) ?? refuse(`'${arg}' is not name=X.Y.Z (names: ${Object.values(KEY).join(", ")})`)
    const repo = Object.keys(KEY).find(name => KEY[name] === key) ?? refuse(`Unknown name '${key}' (names: ${Object.values(KEY).join(", ")})`)
    if (versions[repo]) refuse(`${key} is named twice`)
    versions[repo] = version
  }
  return versions
}
/** The repositories `versions` names, in the train's order. */
export function selectTrain(versions) {
  const known = TRAIN.map(entry => entry.repo)
  const named = Object.keys(versions)
  const unknown = named.filter(repo => !known.includes(repo))
  if (unknown.length > 0) refuse(`Unknown repository: ${unknown.join(", ")} (known: ${known.join(", ")})`)
  if (named.length === 0) refuse("Name at least one repository")
  for (const repo of named) if (!VERSION.test(versions[repo])) refuse(`${repo}: '${versions[repo]}' is not X.Y.Z`)
  return TRAIN.filter(entry => named.includes(entry.repo))
}
/** The three versions that may follow `last`: patch, minor, major. */
export function nextVersions(last) {
  const [major, minor, patch] = last.split(".").map(Number)
  return [`${major}.${minor}.${patch + 1}`, `${major}.${minor + 1}.0`, `${major + 1}.0.0`]
}
/** The highest vX.Y.Z in the output of `git ls-remote --tags`, or null. */
export function lastRelease(lsRemote) {
  const found = [...lsRemote.matchAll(/refs\/tags\/v(\d+)\.(\d+)\.(\d+)(?:\^\{\})?$/gm)].map(match => match.slice(1).map(Number))
  if (found.length === 0) return null
  return found.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]).at(-1).join(".")
}
const VERSION = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/
/** What GitHub says when the fault is its own and a repeat is likely to work. */
const TRANSIENT_GITHUB = /Something went wrong|GraphQL: .*(?:timeout|try again)|\b50[0-4]\b|bad gateway|service unavailable|ETIMEDOUT|ECONNRESET|EAI_AGAIN|secondary rate limit/i
const TRANSIENT_ATTEMPTS = 5
const pauseSync = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms)
/** One word per check: a status context's state, or a check run's conclusion once complete. */
const CHECK_STATES = '.statusCheckRollup | map(if .__typename == "StatusContext" then .state elif .status == "COMPLETED" then .conclusion else "PENDING" end) | join(",")'
const CHECK_NAMES = '.statusCheckRollup | map((if .__typename == "StatusContext" then .context else .name end) + "=" + (if .__typename == "StatusContext" then .state elif .status == "COMPLETED" then .conclusion else "PENDING" end)) | join(",")'
const PASSED_CHECK = new Set(["SUCCESS", "SKIPPED", "NEUTRAL"])
const FAILED_CHECK = new Set(["FAILURE", "ERROR", "CANCELLED", "TIMED_OUT", "ACTION_REQUIRED", "STARTUP_FAILURE", "STALE"])

export class TrainError extends Error {}
const refuse = message => { throw new TrainError(message) }

/** Move the Core pin in package.json and package-lock.json to `to` at `commit`. */
export function pinCore(packageText, lockText, to, commit) {
  if (!/^[a-f0-9]{40}$/.test(commit)) refuse(`'${commit}' is not a full commit`)
  const pin = /(lospor-core(?:\.git)?#v)(\d+\.\d+\.\d+)/g
  if (!pin.test(packageText)) refuse("package.json has no @lospor/core tag pin")
  const pkg = packageText.replace(pin, `$1${to}`)
  const entry = /("node_modules\/@lospor\/core": \{\s*"version": )"[^"]+"(,\s*"resolved": "git\+ssh:\/\/git@github\.com\/kaloyandjunow-prog\/lospor-core\.git#)[0-9a-f]{40}"/
  if (!entry.test(lockText)) refuse("package-lock.json has no resolved @lospor/core entry")
  const lock = lockText.replace(pin, `$1${to}`).replace(entry, `$1"${to}"$2${commit}"`)
  return { pkg, lock }
}

/** The plan, as the steps a maintainer reads before approving it. */
export function plan(versions) {
  const train = selectTrain(versions)
  const core = versions["lospor-core"]
  return train.flatMap(({ repo, pinsCore, protectedMain }) => [
    `${repo}: check that ${versions[repo]} is one step from its last release, its changelog entry and a clean release branch`,
    ...(pinsCore && core ? [`${repo}: pin @lospor/core to v${core} at Core's merged commit, and commit`] : []),
    `${repo}: push the branch and open (or reuse) its PR${pinsCore && core ? " once Core is tagged" : ", together with the others, so CI runs at the same time"}`,
    `${repo}: wait for CI, then ${protectedMain ? "wait for you to merge it in the browser (protected main)" : "squash-merge"}`,
    `${repo}: tag the merged commit on main as v${versions[repo]} and push the tag`,
  ])
}

export async function runTrain({ versions, root, exec, say, poll = 30_000, maxWait = 6 * 3_600_000, read = readFileSync, write = writeFileSync, exists = existsSync }) {
  const train = selectTrain(versions)
  const git = (repo, ...args) => exec("git", args, join(root, repo)).trim()
  // GitHub now and then answers a read with a server-side error ("GraphQL: Something went wrong"); a
  // train runs for hours across many calls, so one such answer must not end it. Only those answers are
  // retried, a few times and with a growing pause; anything else (a refused merge, bad credentials) is
  // raised at once.
  const gh = (repo, ...args) => {
    for (let attempt = 1; ; attempt++) {
      try {
        return exec("gh", [...args, "--repo", `${OWNER}/${repo}`], join(root, repo)).trim()
      } catch (error) {
        const text = `${error?.message ?? ""}\n${error?.stderr ?? ""}`
        if (attempt >= TRANSIENT_ATTEMPTS || !TRANSIENT_GITHUB.test(text)) throw error
        say(`${repo}: GitHub answered with a temporary error (attempt ${attempt} of ${TRANSIENT_ATTEMPTS}); trying again.`)
        pauseSync(poll * attempt)
      }
    }
  }
  /** The checks branch protection requires on main; none if it cannot be read (no protection, no rights). */
  const requiredChecks = repo => {
    try {
      const out = exec("gh", ["api", `repos/${OWNER}/${repo}/branches/main/protection/required_status_checks`, "--jq", "[.contexts[]?, .checks[]?.context] | unique | .[]"], join(root, repo)).trim()
      return out ? out.split(/\r?\n/).filter(Boolean) : []
    } catch {
      return []
    }
  }
  let coreCommit = null
  const coreVersion = versions["lospor-core"]
  // A train that leaves Core out keeps each app's existing Core pin.
  const needsPin = entry => entry.pinsCore && Boolean(coreVersion)
  /** repo -> { released } or { number, pushed } once its PR is open. */
  const jobs = new Map()

  // 1. What is already released, and whether every other repository is ready.
  //    Nothing is pushed until all of them are: one unready repository stops the train
  //    before any PR exists.
  for (const { repo } of train) {
    const version = versions[repo]
    const tag = `v${version}`
    if (!exists(join(root, repo))) refuse(`${repo} is not cloned under ${root}`)
    const existingTag = git(repo, "ls-remote", "--tags", "origin", `refs/tags/${tag}`)
    if (existingTag) {
      say(`${repo}: ${tag} is already released; skipping.`)
      if (repo === "lospor-core") coreCommit = git(repo, "ls-remote", "origin", `refs/tags/${tag}^{}`).split(/\s/)[0] || existingTag.split(/\s/)[0]
      jobs.set(repo, { released: true })
      continue
    }
    const last = lastRelease(git(repo, "ls-remote", "--tags", "origin", "refs/tags/v*"))
    if (last && !nextVersions(last).includes(version)) refuse(`${repo}: ${version} does not follow ${last}. The next version is ${nextVersions(last).join(", ")}.`)
    const dir = join(root, repo)
    const branch = git(repo, "branch", "--show-current")
    if (!branch || branch === "main") refuse(`${repo} must be on its release branch, not '${branch || "detached"}'`)
    if (git(repo, "status", "--porcelain", "--untracked-files=no")) refuse(`${repo} has uncommitted changes`)
    const pkg = JSON.parse(read(join(dir, "package.json"), "utf8"))
    if (pkg.version !== version) refuse(`${repo} package.json is ${pkg.version}, not ${version}`)
    if (!read(join(dir, "CHANGELOG.md"), "utf8").includes(`## [${version}]`)) refuse(`${repo} CHANGELOG.md has no [${version}] entry`)
    // The API's tag starts the cross-repository gate, which checks out what this file names.
    if (repo === "lospor-api") {
      const manifest = JSON.parse(read(join(dir, "release-manifest.json"), "utf8"))
      for (const [name, named] of Object.entries(versions)) {
        if (manifest[MANIFEST_KEY[name]] !== `v${named}`) refuse(`lospor-api release-manifest.json names ${MANIFEST_KEY[name]} ${manifest[MANIFEST_KEY[name]]}, not v${named}`)
      }
    }
  }

  // 2. Open a PR for every repository that can have one now, so their CI runs at the
  //    same time. An app that pins Core has to wait until Core's tag exists.
  const open = entry => {
    const { repo } = entry
    const version = versions[repo]
    const dir = join(root, repo)
    if (needsPin(entry)) {
      const pinned = pinCore(read(join(dir, "package.json"), "utf8"), read(join(dir, "package-lock.json"), "utf8"), coreVersion, coreCommit)
      write(join(dir, "package.json"), pinned.pkg)
      write(join(dir, "package-lock.json"), pinned.lock)
      if (git(repo, "status", "--porcelain", "--untracked-files=no")) {
        git(repo, "add", "package.json", "package-lock.json")
        git(repo, "commit", "--quiet", "-m", `Core dependency moved to ${coreVersion}`)
        say(`${repo}: pinned Core v${coreVersion} at ${coreCommit}.`)
      }
    }
    const branch = git(repo, "branch", "--show-current")
    git(repo, "push", "--quiet", "-u", "origin", branch)
    let number = gh(repo, "pr", "list", "--head", branch, "--state", "all", "--json", "number,state", "--jq", "map(select(.state != \"CLOSED\")) | .[0].number // empty")
    if (!number) {
      gh(repo, "pr", "create", "--base", "main", "--head", branch, "--title", `${version}`, "--body", `Release ${version}. See CHANGELOG.md.`)
      number = gh(repo, "pr", "list", "--head", branch, "--json", "number", "--jq", ".[0].number")
    }
    jobs.set(repo, { number, pushed: git(repo, "rev-parse", "HEAD") })
    say(`${repo}: PR #${number}.`)
  }
  const openReady = () => {
    for (const entry of train) {
      if (jobs.has(entry.repo)) continue
      if (needsPin(entry) && !coreCommit) continue
      open(entry)
    }
  }
  openReady()

  // 3. Finish in order: wait until the PR's required checks are green, merge, tag.
  for (const entry of train) {
    const { repo, protectedMain } = entry
    const version = versions[repo]
    const tag = `v${version}`
    const job = jobs.get(repo)
    if (job?.released) continue
    if (!job) refuse(`${repo} needs Core v${coreVersion}, which is not released yet`)
    const { number, pushed } = job

    let state = gh(repo, "pr", "view", number, "--json", "state", "--jq", ".state")
    if (state !== "MERGED") {
      say(`${repo}: waiting for CI on #${number}...`)
      const required = requiredChecks(repo)
      // Polled rather than `gh pr checks --watch`, which exits with an error
      // when it runs before GitHub has registered any check on a new PR.
      const ciDeadline = Date.now() + maxWait
      // Right after a push GitHub can still report the previous head's checks;
      // results count only once the PR's head is the commit just pushed.
      for (;;) {
        const head = gh(repo, "pr", "view", number, "--json", "headRefOid", "--jq", ".headRefOid")
        if (head !== pushed) {
          if (Date.now() > ciDeadline) refuse(`${repo} #${number} does not show the pushed commit ${pushed}`)
          await sleep(poll)
          continue
        }
        const states = gh(repo, "pr", "view", number, "--json", "statusCheckRollup", "--jq", CHECK_STATES).split(",").filter(Boolean)
        const failed = states.filter(state => FAILED_CHECK.has(state))
        if (failed.length > 0) refuse(`${repo} #${number}: CI did not pass (${failed.join(", ")}). Fix it, push, and run the train again.`)
        // Every check seen so far has passed. That is not enough: a required check may
        // not have been registered yet (only Vercel had reported when a merge was once
        // tried and refused). Wait until each required check is there and has passed.
        let waitingFor = []
        if (required.length > 0) {
          const named = new Map(gh(repo, "pr", "view", number, "--json", "statusCheckRollup", "--jq", CHECK_NAMES).split(",").filter(Boolean).map(pair => pair.split(/=(?=[^=]*$)/)))
          waitingFor = required.filter(name => !PASSED_CHECK.has(named.get(name)))
        }
        if (states.length > 0 && states.every(state => PASSED_CHECK.has(state)) && waitingFor.length === 0) break
        if (Date.now() > ciDeadline) refuse(`${repo} #${number}: CI did not finish within ${Math.round(maxWait / 60_000)} minutes${waitingFor.length > 0 ? ` (still missing: ${waitingFor.join(", ")})` : ""}; run again to resume`)
        await sleep(poll)
      }
      if (protectedMain) {
        say(`${repo}: main is protected. Merge #${number} in the browser (squash): https://github.com/${OWNER}/${repo}/pull/${number}`)
      } else {
        gh(repo, "pr", "merge", number, "--squash", "--delete-branch=false")
      }
      const deadline = Date.now() + maxWait
      for (;;) {
        state = gh(repo, "pr", "view", number, "--json", "state", "--jq", ".state")
        if (state === "MERGED") break
        if (state === "CLOSED") refuse(`${repo} #${number} was closed without merging`)
        if (Date.now() > deadline) refuse(`${repo} #${number} was not merged within ${Math.round(maxWait / 60_000)} minutes; run again to resume`)
        await sleep(poll)
      }
    }

    const merged = gh(repo, "pr", "view", number, "--json", "mergeCommit", "--jq", ".mergeCommit.oid")
    if (!/^[a-f0-9]{40}$/.test(merged)) refuse(`${repo} #${number} has no merge commit`)
    // Only main: fetching every tag fails on an old local tag that differs from
    // the remote one, which has nothing to do with this release.
    git(repo, "fetch", "--quiet", "origin", "main")
    git(repo, "tag", "-a", tag, merged, "-m", `${repo} ${version}`)
    git(repo, "push", "--quiet", "origin", `refs/tags/${tag}`)
    say(`${repo}: released ${tag} at ${merged}.`)
    if (repo === "lospor-core") {
      coreCommit = merged
      openReady()
    }
  }
  return { coreCommit }
}

function realExec(command, args, cwd) {
  // stderr is captured, not inherited: the retry above has to read what GitHub said. It is still shown.
  try {
    return execFileSync(command, args, { cwd, encoding: "utf8", maxBuffer: 1 << 26, stdio: ["ignore", "pipe", "pipe"] })
  } catch (error) {
    if (error?.stderr) process.stderr.write(String(error.stderr))
    throw error
  }
}

async function main() {
  const args = process.argv.slice(2)
  const flags = args.filter(arg => arg.startsWith("--"))
  const named = args.filter(arg => !arg.startsWith("--"))
  const root = process.env.LOSPOR_UPSTREAM_ROOT ?? join(fileURLToPath(new URL("..", import.meta.url)), "..", "LOSPOR")
  if (named.length === 0 || flags.some(flag => flag !== "--yes")) {
    console.error("Usage: node scripts/upstream-train.mjs core=X.Y.Z api=X.Y.Z web=X.Y.Z pwa=X.Y.Z docs=X.Y.Z [--yes]   (name only what is released)")
    process.exit(2)
  }
  try {
    const versions = parseVersions(named)
    if (!flags.includes("--yes")) {
      const steps = plan(versions)
      console.log("The train (nothing is changed without --yes):")
      for (const step of steps) console.log(`  ${step}`)
      return
    }
    await runTrain({ versions, root, exec: realExec, say: line => console.log(line) })
    const vendored = Object.keys(versions).filter(repo => repo !== "lospor-docs")
    console.log(`Released. Next: npm run release:vendor -- ${vendored.map(repo => `${KEY[repo]}=${versions[repo]}`).join(" ")}`)
  } catch (error) {
    if (!(error instanceof TrainError)) throw error
    console.error(error.message)
    process.exit(1)
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main()
