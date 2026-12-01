import assert from "node:assert/strict"
import { join } from "node:path"
import test from "node:test"
import { TRAIN, TrainError, pinCore, plan, runTrain } from "./upstream-train.mjs"

const VERSION = "9.14.0"
const ROOT = "/up"
const CORE_MERGE = "c".repeat(40)
const lockFor = from => `{
  "packages": {
    "node_modules/@lospor/core": {
      "version": "${from}",
      "resolved": "git+ssh://git@github.com/kaloyandjunow-prog/lospor-core.git#${"0".repeat(40)}",
      "dependencies": {}
    }
  },
  "dependencies": { "@lospor/core": "github:kaloyandjunow-prog/lospor-core#v${from}" }
}
`

/** A fake GitHub and five clones. `protectedMerge` simulates the browser merge. */
function world({ released = [], prState = "OPEN", version = VERSION } = {}) {
  const files = new Map()
  const repos = new Map()
  for (const { repo, pinsCore } of TRAIN) {
    const dir = join(ROOT, repo)
    files.set(join(dir, "package.json"), `{\n  "name": "${repo}",\n  "version": "${version}",\n  "dependencies": {${pinsCore ? `\n    "@lospor/core": "github:kaloyandjunow-prog/lospor-core#v9.13.9"\n  ` : ""}}\n}\n`)
    files.set(join(dir, "CHANGELOG.md"), `# ${repo}\n\n## [${version}] - 2026-10-04\n`)
    if (pinsCore) files.set(join(dir, "package-lock.json"), lockFor("9.13.9"))
    repos.set(repo, { branch: "feat/9.14.0", dirty: false, tags: new Set(released.includes(repo) ? [`v${VERSION}`] : []), pr: null, prState, merges: 0, commits: [] })
  }
  const calls = []
  const exec = (command, args, cwd) => {
    const repo = cwd.split(/[\\/]/).at(-1)
    const state = repos.get(repo)
    calls.push([repo, command, ...args].join(" "))
    if (command === "git") {
      if (args[0] === "ls-remote") return state.tags.has(`v${VERSION}`) ? `${CORE_MERGE}\trefs/tags/v${VERSION}` : ""
      if (args[0] === "branch") return state.branch
      if (args[0] === "rev-parse") return "h".repeat(40)
      if (args[0] === "status") { const dirty = state.dirty; return dirty ? " M package.json" : "" }
      if (args[0] === "add") { state.dirty = false; return "" }
      if (args[0] === "commit") { state.commits.push(args.at(-1)); return "" }
      if (args[0] === "tag") { state.tags.add(args[2]); state.taggedAt = args[3]; return "" }
      return ""
    }
    if (args[0] === "api") return state.required ?? ""
    if (args.includes("list")) return state.pr ?? ""
    if (args[1] === "create") { state.pr = "7"; return "" }
    if (args[1] === "view" && args.includes("state")) return state.prState
    if (args[1] === "view" && args.includes("mergeCommit")) return repo === "lospor-core" ? CORE_MERGE : "d".repeat(40)
    if (args[1] === "merge") { state.merges++; state.prState = "MERGED"; return "" }
    if (args[1] === "view" && args.includes("headRefOid")) return state.prHead ?? "h".repeat(40)
    if (args[1] === "view" && args.includes("statusCheckRollup")) return state.checks ?? "SUCCESS,SKIPPED"
    throw new Error(`unexpected ${command} ${args.join(" ")}`)
  }
  const write = (path, text) => {
    if (files.get(path) !== text) repos.get(path.split(/[\\/]/).at(-2)).dirty = true
    files.set(path, text)
  }
  return { files, repos, calls, exec, read: path => files.get(path) ?? (() => { throw new Error(`no ${path}`) })(), write, exists: () => true }
}

test("pinCore moves the tag in package.json and both the tag and the resolved commit in the lock", () => {
  const { pkg, lock } = pinCore('"@lospor/core": "github:kaloyandjunow-prog/lospor-core#v9.13.9"', lockFor("9.13.9"), VERSION, CORE_MERGE)
  assert.equal(pkg, `"@lospor/core": "github:kaloyandjunow-prog/lospor-core#v${VERSION}"`)
  assert.match(lock, new RegExp(`"version": "${VERSION}",\\s*"resolved": "git\\+ssh://git@github\\.com/kaloyandjunow-prog/lospor-core\\.git#${CORE_MERGE}"`))
  assert.match(lock, /lospor-core#v9\.14\.0"/)
  assert.throws(() => pinCore("{}", lockFor("9.13.9"), VERSION, CORE_MERGE), /no @lospor\/core tag pin/)
  assert.throws(() => pinCore('"lospor-core#v1.0.0"', "{}", VERSION, CORE_MERGE), /no resolved/)
  assert.throws(() => pinCore('"lospor-core#v1.0.0"', lockFor("1.0.0"), VERSION, "abc"), /full commit/)
})

test("runs the train in order, pins Core's merged commit, merges, waits on protected mains and tags after merging", async () => {
  const w = world()
  const lines = []
  // The browser merge of a protected main: the PR turns MERGED while the driver waits.
  const exec = (command, args, cwd) => {
    const repo = cwd.split(/[\\/]/).at(-1)
    if (args.includes("statusCheckRollup") && ["lospor-docs"].includes(repo)) setTimeout(() => { w.repos.get(repo).prState = "MERGED" }, 5)
    return w.exec(command, args, cwd)
  }
  await runTrain({ version: VERSION, root: ROOT, exec, say: line => lines.push(line), poll: 1, maxWait: 2000, read: w.read, write: w.write, exists: w.exists })

  const merges = Object.fromEntries([...w.repos].map(([repo, state]) => [repo, state.merges]))
  assert.deepEqual(merges, { "lospor-core": 1, "lospor-app": 1, "lospor-mobile": 1, "lospor-api": 1, "lospor-docs": 0 })
  for (const [, state] of w.repos) assert.ok(state.tags.has(`v${VERSION}`))
  assert.equal(w.repos.get("lospor-core").taggedAt, CORE_MERGE)
  for (const repo of ["lospor-app", "lospor-mobile", "lospor-api"]) {
    assert.match(w.files.get(join(ROOT, repo, "package-lock.json")), new RegExp(`lospor-core\\.git#${CORE_MERGE}`))
    assert.deepEqual(w.repos.get(repo).commits, [`Core dependency moved to ${VERSION}`])
  }
  assert.deepEqual(w.repos.get("lospor-docs").commits, [])
  assert.ok(lines.some(line => line.includes("Merge #7 in the browser") && line.includes("lospor-docs")))
  // Core is tagged before anything pins it, and the repositories that do not pin Core
  // (here Docs) have their PR open at the same time as Core's, so their CI runs together.
  const order = w.calls.filter(call => / tag -a | push --quiet -u /.test(call)).map(call => call.split(" ").slice(0, 3).join(" "))
  assert.deepEqual(order.slice(0, 5), ["lospor-core git push", "lospor-docs git push", "lospor-core git tag", "lospor-app git push", "lospor-mobile git push"])
  assert.ok(order.indexOf("lospor-api git push") > order.indexOf("lospor-core git tag"))
  // The API tag starts the cross-repository gate, so every other repository is tagged first.
  const tagged = w.calls.filter(call => call.includes(" git tag -a ")).map(call => call.split(" ")[0])
  assert.deepEqual(tagged, ["lospor-core", "lospor-app", "lospor-mobile", "lospor-docs", "lospor-api"])
})

test("resumes: a released repo is skipped and its tag still feeds the pins", async () => {
  const w = world({ released: ["lospor-core", "lospor-app"] })
  await runTrain({ version: VERSION, root: ROOT, exec: (c, a, d) => { if (a.includes("statusCheckRollup")) { const r = d.split(/[\\/]/).at(-1); if (["lospor-docs"].includes(r)) w.repos.get(r).prState = "MERGED" } return w.exec(c, a, d) }, say: () => {}, poll: 1, maxWait: 2000, read: w.read, write: w.write, exists: w.exists })
  assert.equal(w.repos.get("lospor-core").merges, 0)
  assert.equal(w.repos.get("lospor-app").merges, 0)
  assert.ok(!w.calls.some(call => call.startsWith("lospor-core git push")))
  assert.match(w.files.get(join(ROOT, "lospor-mobile", "package-lock.json")), new RegExp(`#${CORE_MERGE}`))
})

test("refuses a repo that is not ready, before pushing it", async () => {
  for (const [break_, message] of [
    [w => { w.repos.get("lospor-core").branch = "main" }, /release branch/],
    [w => { w.repos.get("lospor-core").dirty = true }, /uncommitted changes/],
    [w => { w.files.set(join(ROOT, "lospor-core", "CHANGELOG.md"), "# core\n") }, /no \[9\.14\.0\] entry/],
  ]) {
    const w = world()
    break_(w)
    await assert.rejects(runTrain({ version: VERSION, root: ROOT, exec: w.exec, say: () => {}, poll: 1, maxWait: 2000, read: w.read, write: w.write, exists: w.exists }), error => error instanceof TrainError && message.test(error.message))
    assert.ok(!w.calls.some(call => call.includes(" push ")))
  }
  const wrongVersion = world({ version: "9.13.9" })
  await assert.rejects(runTrain({ version: VERSION, root: ROOT, exec: wrongVersion.exec, say: () => {}, read: wrongVersion.read, write: wrongVersion.write, exists: wrongVersion.exists }), /is 9\.13\.9, not 9\.14\.0/)
})

test("stops when a PR is closed instead of merged", async () => {
  const w = world()
  const exec = (command, args, cwd) => {
    if (args[1] === "merge") { w.repos.get("lospor-core").prState = "CLOSED"; return "" }
    return w.exec(command, args, cwd)
  }
  await assert.rejects(runTrain({ version: VERSION, root: ROOT, exec, say: () => {}, poll: 1, maxWait: 2000, read: w.read, write: w.write, exists: w.exists }), /closed without merging/)
  assert.equal(w.repos.get("lospor-core").tags.size, 0)
})

test("stops waiting for a merge that never comes, so a rerun can resume", async () => {
  const w = world()
  const exec = (command, args, cwd) => args[1] === "merge" ? "" : w.exec(command, args, cwd)
  await assert.rejects(runTrain({ version: VERSION, root: ROOT, exec, say: () => {}, poll: 1, maxWait: 20, read: w.read, write: w.write, exists: w.exists }), /not merged within/)
  assert.equal(w.repos.get("lospor-core").tags.size, 0)
})

test("waits through no checks yet, and stops on a failed one", async () => {
  const w = world()
  const seen = []
  const answers = ["", "PENDING,SUCCESS", "FAILURE,SUCCESS"]
  const exec = (command, args, cwd) => {
    if (args.includes("statusCheckRollup")) { const next = answers.shift(); seen.push(next); return next }
    return w.exec(command, args, cwd)
  }
  await assert.rejects(runTrain({ version: VERSION, root: ROOT, exec, say: () => {}, poll: 1, maxWait: 2000, read: w.read, write: w.write, exists: w.exists }), /CI did not pass \(FAILURE\)/)
  assert.deepEqual(seen, ["", "PENDING,SUCCESS", "FAILURE,SUCCESS"])
  assert.equal(w.repos.get("lospor-core").merges, 0)
})

test("ignores checks until the PR shows the commit just pushed", async () => {
  const w = world()
  const heads = ["o".repeat(40), "o".repeat(40), "h".repeat(40)]
  const seen = []
  const exec = (command, args, cwd) => {
    if (args.includes("headRefOid")) return heads.length > 1 ? heads.shift() : heads[0]
    if (args.includes("statusCheckRollup")) { seen.push(heads.length); return heads.length > 1 ? "FAILURE" : "SUCCESS" }
    return w.exec(command, args, cwd)
  }
  w.repos.get("lospor-api").prState = "MERGED"; w.repos.get("lospor-docs").prState = "MERGED"
  await runTrain({ version: VERSION, root: ROOT, exec, say: () => {}, poll: 1, maxWait: 2000, read: w.read, write: w.write, exists: w.exists })
  assert.ok(seen.length > 0 && seen.every(left => left === 1), "no check was read while the old head showed")
})

test("the plan names every step, and the browser merge where main is protected", () => {
  const steps = plan(VERSION)
  assert.equal(steps.filter(step => step.includes("pin @lospor/core")).length, 3)
  assert.ok(steps.some(step => step.startsWith("lospor-docs: wait for CI, then wait for you to merge it in the browser")))
  assert.ok(steps.some(step => step.startsWith("lospor-core: wait for CI, then squash-merge")))
})

test("a narrowed train releases only the named repository and leaves Core's pin alone", async () => {
  const w = world()
  const lines = []
  await runTrain({ version: VERSION, only: ["lospor-mobile"], root: ROOT, exec: w.exec, say: line => lines.push(line), poll: 1, maxWait: 2000, read: w.read, write: w.write, exists: w.exists })
  for (const [repo, state] of w.repos) assert.equal(state.tags.has(`v${VERSION}`), repo === "lospor-mobile", repo)
  assert.equal(w.repos.get("lospor-mobile").merges, 1)
  assert.deepEqual(w.repos.get("lospor-mobile").commits, [])
  assert.match(w.files.get(join(ROOT, "lospor-mobile", "package-lock.json")), /"version": "9\.13\.9"/)
  assert.ok(w.calls.every(call => call.startsWith("lospor-mobile ")), w.calls.join("\n"))
})

test("a narrowed train that includes Core still pins it", async () => {
  const w = world()
  await runTrain({ version: VERSION, only: ["lospor-core", "lospor-app"], root: ROOT, exec: w.exec, say: () => {}, poll: 1, maxWait: 2000, read: w.read, write: w.write, exists: w.exists })
  assert.deepEqual(w.repos.get("lospor-app").commits, [`Core dependency moved to ${VERSION}`])
  assert.equal(w.repos.get("lospor-mobile").tags.size, 0)
})

test("a narrowed train opens every PR before it waits for any of them, so their CI runs together", async () => {
  const w = world()
  await runTrain({ version: VERSION, only: ["lospor-app", "lospor-mobile"], root: ROOT, exec: w.exec, say: () => {}, poll: 1, maxWait: 2000, read: w.read, write: w.write, exists: w.exists })
  const steps = w.calls.filter(call => / push --quiet -u | pr merge /.test(call)).map(call => call.split(" ").slice(0, 3).join(" "))
  assert.deepEqual(steps.slice(0, 3), ["lospor-app git push", "lospor-mobile git push", "lospor-app gh pr"])
  assert.equal(w.repos.get("lospor-app").merges, 1)
  assert.equal(w.repos.get("lospor-mobile").merges, 1)
})

test("does not merge while a required check has not appeared yet, even if every check seen has passed", async () => {
  const w = world()
  w.repos.get("lospor-mobile").required = "checks\ne2e-pwa"
  // Vercel reports first; the required checks register later, one after the other.
  const named = ["Vercel=SUCCESS", "Vercel=SUCCESS,checks=SUCCESS", "Vercel=SUCCESS,checks=SUCCESS,e2e-pwa=PENDING", "Vercel=SUCCESS,checks=SUCCESS,e2e-pwa=SUCCESS"]
  let asked = 0
  let mergedAt = null
  const exec = (command, args, cwd) => {
    if (cwd.endsWith("lospor-mobile")) {
      const jq = args[args.indexOf("--jq") + 1] ?? ""
      if (args.includes("statusCheckRollup") && jq.includes('+ "="')) { asked++; return named.shift() ?? "Vercel=SUCCESS,checks=SUCCESS,e2e-pwa=SUCCESS" }
      if (args[1] === "merge") mergedAt = asked
    }
    return w.exec(command, args, cwd)
  }
  await runTrain({ version: VERSION, only: ["lospor-mobile"], root: ROOT, exec, say: () => {}, poll: 1, maxWait: 2000, read: w.read, write: w.write, exists: w.exists })
  assert.equal(mergedAt, 4, "merged only after the last required check passed")
})

test("stops, naming what is missing, when a required check never appears", async () => {
  const w = world()
  w.repos.get("lospor-mobile").required = "checks"
  const exec = (command, args, cwd) => {
    const jq = args[args.indexOf("--jq") + 1] ?? ""
    if (cwd.endsWith("lospor-mobile") && args.includes("statusCheckRollup") && jq.includes('+ "="')) return "Vercel=SUCCESS"
    return w.exec(command, args, cwd)
  }
  await assert.rejects(runTrain({ version: VERSION, only: ["lospor-mobile"], root: ROOT, exec, say: () => {}, poll: 1, maxWait: 30, read: w.read, write: w.write, exists: w.exists }), /still missing: checks/)
  assert.equal(w.repos.get("lospor-mobile").merges, 0)
})

test("a temporary GitHub error is tried again, and a refusal is not", async () => {
  const w = world()
  let failures = 0
  const lines = []
  const exec = (command, args, cwd) => {
    if (command === "gh" && args.includes("headRefOid") && failures < 2) { failures++; throw Object.assign(new Error("Command failed: gh pr view"), { stderr: "GraphQL: Something went wrong while executing your query." }) }
    return w.exec(command, args, cwd)
  }
  await runTrain({ version: VERSION, only: ["lospor-mobile"], root: ROOT, exec, say: line => lines.push(line), poll: 1, maxWait: 2000, read: w.read, write: w.write, exists: w.exists })
  assert.equal(failures, 2)
  assert.equal(w.repos.get("lospor-mobile").merges, 1)
  assert.ok(lines.some(line => line.includes("temporary error")))
  const refused = world()
  const refuse = (command, args, cwd) => {
    if (command === "gh" && args[1] === "merge") throw Object.assign(new Error("Command failed: gh pr merge"), { stderr: "Pull request is not mergeable: the base branch policy prohibits the merge." })
    return refused.exec(command, args, cwd)
  }
  await assert.rejects(runTrain({ version: VERSION, only: ["lospor-mobile"], root: ROOT, exec: refuse, say: () => {}, poll: 1, maxWait: 2000, read: refused.read, write: refused.write, exists: refused.exists }), /Command failed: gh pr merge/)
})

test("--only refuses an unknown or empty repository list, and the plan follows it", () => {
  assert.throws(() => plan(VERSION, ["lospor-nothing"]), TrainError)
  assert.throws(() => plan(VERSION, []), TrainError)
  const steps = plan(VERSION, ["lospor-mobile"])
  assert.ok(steps.every(step => step.startsWith("lospor-mobile:")))
  assert.ok(!steps.some(step => step.includes("pin @lospor/core")))
})
