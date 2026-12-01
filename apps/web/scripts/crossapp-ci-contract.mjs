function requirePattern(source, pattern, message) {
  if (!pattern.test(source)) throw new Error(message)
}

function jobBlock(workflow, name) {
  const marker = `\n  ${name}:\n`
  const start = workflow.indexOf(marker)
  if (start < 0) throw new Error(`CI workflow has no ${name} job`)

  const bodyStart = start + marker.length
  const nextJob = /^  [a-z0-9_-]+:\s*$/gm
  nextJob.lastIndex = bodyStart
  const next = nextJob.exec(workflow)
  return workflow.slice(bodyStart, next?.index ?? workflow.length)
}

/**
 * Proves that the already-required Web E2E status cannot pass without running
 * the exact two-client intraoperative scenario against real sibling clients.
 * This is deliberately a narrow text contract: parsing YAML would add a CI-only
 * dependency and would still not prove the command selected the intended spec.
 */
export function assertCrossAppCiContract(source) {
  // Every check below is written against LF. A Windows checkout with
  // core.autocrlf=true hands us CRLF, where the literal "\n  e2e:\n" marker
  // never matches and the whole contract reports a missing job that is present.
  // Normalising once here keeps each individual check readable.
  const workflow = source.replace(/\r\n/g, "\n")

  requirePattern(workflow, /push:\s*\n\s*branches:\s*\[main\]/, "CI must run on main")
  requirePattern(workflow, /\n\s*pull_request:\s*(?:\n|$)/, "CI must run for pull requests")

  // The release-train expression is intentionally equivalent to `main` for
  // this structural contract; its dynamic branch selection is checked by the
  // literal `startsWith(github.head_ref, 'release/')` below.
  const workflowForContract = workflow
    .replace(/ref: \$\{\{ github\.event_name == 'pull_request' && startsWith\(github\.head_ref, 'release\/'\) && github\.head_ref \|\| github\.event_name == 'pull_request' && \(github\.base_ref == 'release-9\.13\.5-vendor' \|\| github\.head_ref == 'release-9\.13\.5-vendor'\) && 'release-9\.13\.5-vendor' \|\| 'main' \}\}/g, "ref: main")
    .replace(/ref: \$\{\{ steps\.companions\.outputs\.(?:api|mobile) \}\}/g, "ref: main")
  // The companion branch is chosen in one step: the release branch of the same name,
  // and main when the companion repository has no such branch (a release of one app).
  requirePattern(workflow, /release\/\*\)\s*want="\$HEAD_REF"/, "Release-train CI must select matching release branches")
  requirePattern(workflow, /git ls-remote --exit-code --heads[\s\S]{0,200}want=main/,"Release-train CI must fall back to main when the companion has no such branch")
  const job = jobBlock(workflowForContract, "e2e")
  requirePattern(job, /timeout-minutes:\s*(?:[6-9]\d|\d{3,})\b/, "Web E2E must allow at least 60 minutes")
  requirePattern(job, /services:\s*\n\s*postgres:/, "Web E2E must use disposable PostgreSQL")
  requirePattern(
    job,
    /repository:\s*kaloyandjunow-prog\/lospor-api[\s\S]{0,500}ref:\s*(?:main|\$\{\{\s*github\.event_name\s*==\s*'pull_request'\s*&&\s*\(\s*github\.base_ref\s*==\s*'release-9\.13\.5-vendor'\s*\|\|\s*github\.head_ref\s*==\s*'release-9\.13\.5-vendor'\s*\)\s*&&\s*'release-9\.13\.5-vendor'\s*\|\|\s*'main'\s*\}\})[\s\S]{0,120}path:\s*lospor-api/,
    "Web E2E must check out the current owner API or the matching release-train API candidate",
  )
  requirePattern(
    job,
    /repository:\s*kaloyandjunow-prog\/lospor-mobile[\s\S]{0,500}ref:\s*(?:main|\$\{\{\s*github\.event_name\s*==\s*'pull_request'\s*&&\s*\(\s*github\.base_ref\s*==\s*'release-9\.13\.5-vendor'\s*\|\|\s*github\.head_ref\s*==\s*'release-9\.13\.5-vendor'\s*\)\s*&&\s*'release-9\.13\.5-vendor'\s*\|\|\s*'main'\s*\}\})[\s\S]{0,120}path:\s*lospor-mobile/,
    "Cross-app E2E must check out the current owner Mobile/PWA",
  )
  for (const repository of ["lospor-app", "lospor-api", "lospor-mobile"]) {
    requirePattern(
      job,
      new RegExp(`run:\\s*npm ci\\s*\\n\\s*working-directory:\\s*${repository}`),
      `Cross-app E2E must clean-install ${repository}`,
    )
  }
  requirePattern(
    job,
    /working-directory:\s*lospor-api[\s\S]{0,100}npx prisma generate[\s\S]{0,100}npx prisma migrate deploy/,
    "Cross-app E2E must migrate the disposable API database",
  )
  requirePattern(job, /run:\s*npm run e2e\s*(?:\n|$)/, "Web E2E must retain the ordinary suite")
  requirePattern(
    job,
    /run:\s*npm run e2e:crossapp -- e2e\/intraop-across-apps\.crossapp\.spec\.ts\s*(?:\n|$)/,
    "Web E2E must execute the exact two-client intraoperative scenario",
  )
  // Both must be found. A bare `indexOf(a) < indexOf(b)` passes when either is
  // absent, because -1 is less than every real index -- the ordering guard would
  // then be silently defeated rather than failing closed.
  const ordinary = job.indexOf("npm run e2e\n")
  const crossapp = job.indexOf("npm run e2e:crossapp")
  if (ordinary < 0 || crossapp < 0 || crossapp < ordinary) {
    throw new Error("Cross-app E2E must run after the ordinary Web suite")
  }
  if (/continue-on-error:\s*true/.test(job)) {
    throw new Error("Web and cross-app E2E must fail closed")
  }
  requirePattern(job, /if:\s*failure\(\)[\s\S]{0,160}actions\/upload-artifact@v7/, "Web E2E must retain failure diagnostics")
  return true
}
