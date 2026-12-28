# Changelog - LOSPOR Database

## [0.11.6] - 2026-12-28

### Changed

- `@lospor/core` is pinned to v10.19.0 (was v10.11.0), so this browser names what Hospital 1.28 records: a fluid total entered by
  hand, the absolute neutrophil, lymphocyte, monocyte and eosinophil counts, prothrombin activity (Quick), and "Infusions and
  other" in the fluid balance.

## [0.11.5] - 2026-12-24

No code change.

### Security

- es-toolkit (GHSA-mc5p-3gj7-h877, high; it comes with the charts) and, in the development tools, parse5
  (GHSA-wp8c-jm64-5g84), Vite (GHSA-p4f5-76q4-ffq7) and semver (GHSA-rfgr-cjwv-66j6) updated to fixed versions.
- Next.js 16.5.3. `npm audit` finds nothing.

## [0.11.4] - 2026-12-06

Released with Hospital 1.17.0. No code change.

### Changed

- `@lospor/core` is pinned to v10.11.0 (was v10.3.0), so the browser reads the same descriptions and keys as the API.
- `minimatch` is pinned to 11.0.10 (advisories GHSA-cf2h-pxjq-68xw, GHSA-c859-jr93-m5j4, GHSA-hqmv-qgp3-jx75, GHSA-3924-r96c-gp9w); Next 16.5.0 and the minor
  updates of the other packages. `npm audit` finds nothing.

## [0.11.3] - 2026-12-01

### Security

- **`cross-spawn` 7.0.6 to 7.1.2** (a development-tool dependency; advisory GHSA-ghv9-86vm-4v8m, CVE-2026-137199, published 2026-12-01). On Windows it could
  be made to run commands through a batch file's arguments. It is not part of what runs on the appliance, and the Hospital appliance's dependency
  audit refuses a critical advisory all the same, so it is fixed here. The lock file changes in that one entry only. No code changed.

## [0.11.2] - 2026-11-12

### Dependencies

- Next 16.4.6, lucide-react 1.72, and the `@lospor/core` pin moves from v10.2.0 to v10.3.0 (the version the
  appliance ships). `npm audit` finds nothing. No code changed.


## [0.11.1] - 2026-11-09

### Dependencies

- `minimatch` is overridden to the patched 11.0.5 (GHSA-g3hv-75wg-m249), which clears the thirteen moderate findings
  that came through `eslint`, `typescript-eslint` and `eslint-config-next`. `npm audit` now finds nothing. No code
  changed; typecheck, lint and the tests pass.

## [0.11.0] - 2026-11-03

### Changed

- **Research exports carry three more tables** without a change here: the export screen takes its tables from the
  API, which now writes `care_site`, `device_exposure` (airway devices and blood units) and `death` (a death in
  theatre) as well, and the case view shows an arterial line pressure as IBP. The Browser itself needed no code
  change for 10.2.0: its typecheck, lint and 65 tests pass against Core 10.2.0.
- **Shared Core pin:** advanced to v10.2.0 for the coordinated upstream
  release train. The Browser remains a separate product with its own 0.11.0
  version.
- **Research-contract compatibility:** the Browser continues to consume the
  versioned `/v1/research/*` API and the Core 10.2 clinical vocabulary for
  techniques, airway devices, monitoring, events, and OMOP labels. No clinical
  editing or automation UI is duplicated in this read-only product.
- **Release documentation:** corrected the release pairing in the README so
  deployment instructions no longer refer to the old 1.2.0 line.

## [0.10.0] - 2026-10-29

### Fixed

- **Dependency security:** Next.js is upgraded to 16.4.3, closing the current
  image-optimization and Server Actions advisories; Vitest, Playwright, and
  their vulnerable transitive toolchain dependencies are refreshed.

### Changed

- **Shared Core pin:** advanced to v10.0.2 for the coordinated upstream
  contract release.
- **Lint toolchain:** upgraded to ESLint 10.13.0 with the official compatibility
  adapter for Next's legacy React rules.

## [0.9.1] - 2026-10-19

### Added

- **Risk score filters on Compare.** Each side filters on the raw RCRI,
  Apfel, STOP-BANG, POVOC, COLDS and PAED counts, as the cohort builder does.

## [0.9.0] - 2026-10-19

### Added

- **Cohort filters on the risk scores.** The cohort builder filters on the
  raw RCRI, Apfel, STOP-BANG, POVOC, COLDS and PAED counts, each with its
  scale beside it.
- **Gupta MICA risk and the PAED band** on a case: "1.8% · Elevated", and
  PAED with its emergence-delirium band.
- **ASA suggestion agreement for each rule**, on the overview. For each rule
  that decided an ASA suggestion it shows the cases, how often anaesthetists
  chose the suggested class, and how often a lower or higher one. Groups under
  five are shown as <5, and each rule is named in the reader's language.

### Changed

- **Scores read as their raw count out of their maximum**, with the
  guideline's band and risk where the score has one ("3 / 4 · High
  (~ 60%)", "2 / 4 · 30%"). Mean Aldrete and pain read out of 10.
- **Shared Core pin advanced to 9.15.1**, for the research contract of API
  9.15.0. Research dates and times now arrive on the theatre's clock.

## [0.8.3] - 2026-10-10

### Security

- **Next.js 16.3.8**, for six high advisories (GHSA-3w37-wq28-93x7,
  GHSA-4jqv-mc3x-m676, GHSA-39w2-rjm5-chcv, GHSA-f87g-xv8r-7p7x,
  GHSA-mcj8-r9mp-w47p, GHSA-cjq9-62q9-8jv4): cache poisoning of static pages,
  information disclosure and server-side request forgery in image optimization.
- **sharp 0.35.5** (GHSA-wq5f-xc86-pv6w) and **source-map-js** patched
  (GHSA-68fv-2mgg-jv7q), as in the web app.

### Changed

- **Shared Core pin advanced to 9.14.3.** The research contract is unchanged;
  Core adds Bulgarian descriptions to catalogue values.

## [0.8.2] - 2026-10-01

### Changed

- **Shared Core pin advanced to 9.13.6.** The Browser now follows the Core
  release promoted first in the coordinated application release train.

## [0.8.1] - 2026-09-30

### Security

- **Refreshed the high-severity transitive dependencies** `brace-expansion`
  and `undici` to their patched releases, and advanced the shared Core pin to
  9.13.5. Browser behavior is unchanged.

## [0.8.0] - 2026-09-24

### Changed

- **Coded pickers instead of free text.** ASA, procedure group, monitoring,
  drug (ATC) and mapping status are pickers on the cohort builder and the
  compare page; the "contains" text boxes are gone (saved cohorts keep
  theirs). Every metric and distribution the API computes is requested.

### Added

- **New filters:** a preoperative answer, drugs given during the operation,
  and, on an appliance, data accepted from the hospital system.
- **Case page:** medications, the preoperative answers with their source and
  OMOP concept, and the quality warnings as text.

### Fixed

- A curated mapping is shown as good rather than as a warning, the client
  version comes from package.json instead of a stale 0.2.1, "of" is
  localised, and disabled Previous/Next no longer navigate.

## [0.7.5] - 2026-09-23

### Changed

- **Shared Core pin advanced to 9.10.4.** The Database Browser follows the
  Core baseline used by the Hospital 1.4.7 release.

## [0.7.4] - 2026-09-23

### Security

- **Resolved the Browser dependency gate findings.** Next.js is pinned to
  16.3.6, Sharp to 0.35.4, and the affected transitive js-yaml dependency is
  refreshed. A clean install now reports zero vulnerabilities.

### Changed

- **Shared Core pin advanced to 9.10.3.** The Database Browser now consumes the
  same EHR import vocabulary baseline used by the coordinated Hospital 1.4.6
  release.

## [0.7.3] - 2026-09-20

### Fixed

- **The PeriOp Laboratories badge on the legal documents was the old mark, and
  unreadable.** It was a 2724x2448 PNG of 161 KB rendered 22 pixels tall, in
  the stacked lockup, so the wordmark occupied 22 pixels of width and read as
  a smudge. The replacement is the current horizontal mark at 288x96 and 8 KB:
  95% smaller, four times the rendered height so it stays sharp, and wide
  enough at that height to actually read. The badge was already sized by
  height with an auto width, so nothing else changed.

## [0.7.2] - 2026-09-15

### Fixed

- **A newly saved cohort never appeared in the saved-cohorts list.** Editing
  an existing cohort already refreshed the list on completion; saving a
  brand-new one produced the same record but never told the list to refresh,
  so it saved successfully and then was invisible until the next full page
  load.

## [0.7.1] - 2026-09-07

### Fixed

- **Blood loss reads as "Blood loss ml" on every case, in both languages.**
  The case detail labels whatever fields the API returns through core's
  display terms, and core had no term for `bloodLossMl` at the pinned 9.0.0,
  so it fell back to humanising the field name — which also meant the
  Bulgarian label was the English one. Core 9.9.1 has the term, and it now
  reads "Blood loss" / "Кръвозагуба".

  Nothing else about the register's last nine minor versions reaches this
  app: the research contract (statuses, metrics, benchmark metrics, the case
  summary shape) is unchanged, the clinical catalogue holds the same 181
  drugs, 22 fluids and 48 infusions, and the OMOP export is passed through as
  an opaque download, so its new `device_exposure` table and visit datetimes
  arrive without this app needing to know about them.

### Added

- The PeriOp Laboratories mark on the Terms and Privacy pages, beside the
  LOSPOR wordmark, with a translated "A PeriOp Laboratories product" line.
  The brand name itself is allowlisted in the i18n check for the same reason
  LOSPOR already was: it is the same in both locales.

### Changed

- **Depends on Core 9.9.1** (was 9.0.0).

## [0.6.0] - 2026-08-24 - 1.2.0 Browser wave

### Added

- Bulgarian-first Browser UI with retained English, a prominent pre-auth
  selector, appliance-default discovery, and account-locale authority after
  login. Automated parity tests cover every shipped message key.
- Eight-hour aggregate-only self-authorization for clinical accounts, limited
  to one activation per rolling 24 hours and explicitly excluding inspection,
  export, OMOP, and sharing.

### Changed

- The login research-context panel and browser metadata now follow the same
  live BG/EN locale as the form and legal links. Switching to English no longer
  leaves Bulgarian promotional copy or a Bulgarian tab title on the screen;
  component and catalog tests cover both states.
- Authentication redirects now retain only a validated, same-origin research
  workspace path and return there after sign-in. Absolute, scheme-relative,
  control-character, unknown, and authentication-loop destinations fall back
  to `/overview`. Sign-out remains on the authenticated screen if server-side
  revocation fails instead of pretending the HttpOnly session is gone.
- Browser no longer grants or revokes research access. Hospital Status is the
  authority for granular, time-bounded grants; Browser displays the effective
  query, inspect, CSV/JSON, OMOP, and sharing capabilities read from the API.
- Case links and labels use stable research pseudonyms. Operational case IDs,
  case codes, patient-link IDs, identifier hashes, and patient numbers are not
  rendered.
- Aggregate and inspect-capable views preserve `<5` small-cell and
  complementary suppression instead of treating inspection authority as a
  privacy bypass.
- Saved-cohort metadata and complete filter definitions can now be edited in
  the Browser. Every filter in the current shared research contract is
  reachable, multi-value fields and exact dates round-trip, and unknown future
  filters are preserved. Updates use the last observed revision and show a
  conflict instead of overwriting a newer change. Edit and delete
  controls require both the exact cohort owner and the save capability; a
  shared cohort no longer appears mutable merely because it has an owner ID.
  Visibility is not silently rewritten when sharing permission changes, while
  the owner can still deliberately make the cohort private.

### Changed

- Migrated Vitest config to ESM (`vitest.config.mts`) and declared trusted
  install scripts under npm 11's `allowScripts`.

## [0.5.0] - 2026-08-11

### Fixed

- **Three different answers were rendered as the same blank chart.** The
  benchmark picker hard-coded seven metrics, two of which — paediatric rate and
  mean age in days — benchmarking has no evaluator for, so choosing either drew
  an empty chart. An empty chart also meant "no matching cases" and "withheld
  because too few cases to report". A researcher had no way to tell a missing
  feature, or a privacy rule, from a finding about the data.

  The picker now comes from the server's `supportedBenchmarkMetrics`, so a
  metric that cannot be plotted is not offered at all. The remaining two states
  say which they are, in both languages. Partial suppression keeps the chart and
  names how many periods were withheld, because withholding some periods is not
  the same as having nothing to show.

### Changed

- `@lospor/core` moved from v8.3.2 to v9.0.0. The browser had been a version
  behind the API, which is how it came to be reading a list of metrics the API
  had already stopped meaning.

## [0.4.4] - 2026-08-06

### Changed

- Repinned to `@lospor/core` v8.3.2. No behaviour change; the pin would
  otherwise name a core version no other repo is running.

## [0.4.3] - 2026-08-05

### Changed

- Repinned to `@lospor/core` v8.3.0.

### Fixed

- The first sign-in of an end-to-end run is given room to compile the page it
  lands on. The first test of every run failed and every repeat of the same test
  passed: the first sign-in is also the first request for `/overview`, which the
  dev server compiles on demand, and a five-second assertion expired while the
  build was still finishing. It read as a broken login.

## [0.4.2] - 2026-08-05

### Changed

- Repinned to `@lospor/core` v8.2.1.

## [0.4.0] - 2026-08-04

Released alongside LOSPOR v8.0.0.

Requires `@lospor/core` v8.0.0.

### Added

- Pediatric mode is surfaced in cohort building and case views.
- Clinical display terms are shared with the other apps, so a cohort reads the
  same way as the record it came from.

## [0.3.0] - 2026-07-28

- Export history shows each artifact retention deadline and clearly marks expired
  or unavailable files while retaining checksums and generation history.
- Download controls now follow the API artifact-availability contract and also
  reject an expired timestamp in a stale Browser session.

## [0.2.1] - 2026-07-27

- Updated Next.js and its PostCSS/Sharp runtime chain to patched versions.
- Cleared the Database dependency audit and moved CI to Node.js 24 actions.
- Research permissions, disclosure controls, and persisted data are unchanged.

## [0.2.0] - 2026-07-27

- Case and export navigation now follows each action's individual grant and
  institution scope. Direct URLs are server-guarded.
- Aggregate-only researchers receive protected totals and metrics without any
  case-row request or case table.
- Research export creation queues immutable jobs, polls their status, and
  downloads completed artifacts directly without buffering the file in the
  Browser process.
- OMOP CSV is identified as a multi-table ZIP and remains hidden without the
  dedicated OMOP export permission.
- Browser/API tests cover full-access and aggregate-only accounts, disclosure
  ranges, navigation visibility, export polling, and legacy artifact blocking.
- Action-specific scope labels show clinicians exactly which institutions each
- Finalized-date filters now use whole calendar months, matching the
  month-level dates exposed by pseudonymous research records.
- Diagnosis, comorbidity, procedure, and medication filters now reuse the
  existing API searches and Core canonical result parser instead of accepting
  unassisted code text.
  surface can use.

## [0.1.0] - 2026-07-27

- First standalone release for governed cohort building, comparison,
  pseudonymous case review, quality reporting, benchmarking, saved cohorts,
  exports, and research access administration.
- Uses the versioned LOSPOR API exclusively and never receives PostgreSQL
  credentials.
- Uses Core v7.1.0 research contracts and the canonical clinician-reviewed
  English/Bulgarian display registry.
