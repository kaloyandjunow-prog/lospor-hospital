# Changelog - LOSPOR Core

## [Unreleased]

## [10.22.0] - 2026-12-30

Released with API 10.22.0, Web 10.22.0 and PWA 10.22.0. No migration.

### Added

- **Adult rule set v6** (`createLosporAdultV6Draft`): the intrathecal volume of the eight local anaesthetics - buttons 1.5 to 3.5 mL,
  a warning above 4 mL (`cautionAbove`), a maximum of 10 mL. v5 is unchanged.
- Warnings for ketorolac with renal failure (`ketorolac_renal`) or an anticoagulant or antiplatelet (`ketorolac_anticoagulant`).
- **Drug groups among the allergens**: penicillins, cephalosporins, NSAIDs, local anaesthetics, opioids and muscle relaxants can be
  picked, and "пеницилин" typed by hand is read as the group. An allergy to local anaesthetics now also warns for the esters.
- Every allergen has a permanent `code`; `allergenNamed` reads it from a name in either language. `namesMedicine` tells whether an
  allergy names a medicine.
- `volumeMassText`, `usualVital`, `medicationInstructionsToSend`, `withUnfinishedInstructions`.

### Fixed

- **No hours are chosen in advance for a medicine to stop**: "24 h before surgery" stood there for every medicine.
- Laboratory tests are found by their Bulgarian names. "2 г" and "2 g" are read for a medicine given in mg.
- The medicines in the suggestion cards are named in English unless Bulgarian names are chosen in the settings.
- **Bulgarian ICD-10 names**: no names in capitals, and a space after a comma (22 963 names; the words are unchanged).
- A beta-blocker alone no longer suggests hypertension in STOP-BANG. Ages in the indicators are in order.
- An ongoing complication reads "продължава", not "записва се".

## [10.21.1] - 2026-12-29

Released with API 10.21.1, Web 10.21.1 and PWA 10.21.1.

### Added

- `mergeSectionEdit`: a section changed on two devices is put together field by field and, in a list, entry by entry. Only a
  field both changed to different values is left to ask about. An age and its unit, a time and its instant go together.
- The outbox keeps, with a queued edit, what the screen held before it (`base`), also over a restart.
- `autosaveManager.queueSection`, `settleConflict`, `acknowledge`, `confirmed`, `changeMark`; `mergeNoteText`; `conflict-value`.

### Fixed

- **A device's own save no longer counts another device's change as read.** The known revision was moved to the server's answer,
  so a change made just before it was never shown, and the next save wrote over it. Now it moves only over the device's own
  consecutive writes, and when the case is read.
- The revision named in a refused save (409) is not taken for one that was read.
- The question about a number changed twice no longer says "another user" when no name is known: it may be the same person on
  another device. "Междувременно от друго устройство е записано: пулс 105. Да остане 105 или да се запише 120?"

## [10.21.0] - 2026-12-29

Released with API 10.21.0, Web 10.21.0 and PWA 10.21.0.

### Added

- **A route typed beside a medicine in the search** ("midaz 8 mg po", "мидаз перо 8мг"): `parseAmountQuery` returns it, only that
  route is offered (`amountProposals`), and `routeRefusal` says when the medicine has no such route.
- `intraopFirstRoute`: during the operation a medicine the library starts by mouth or rectally opens on the vein when it lists it.
- `edit-conflict`: whether two people changed the same number of one entry, the question to ask, and an edit written over the
  entry as it is stored now (`rebaseEdit`).
- `withoutStaleMeans`: a corrected pressure does not keep the mean of the old one.
- `asksFacialHair`: a beard is not asked about under 12 years; a saved answer is still shown.

### Fixed

- "Инцизия" finds "Оперативен разрез".
- The totals of an opened row count up to the end of that row, not to now.
- The pause of the autofill counts from when something was last entered, also when it was entered for an earlier hour.

## [10.20.0] - 2026-12-28

Released with API 10.20.0, Web 10.20.0 and PWA 10.20.0.

### Changed

- The handover item for pain names no scale: "Alert if pain score > 4 at rest". A small child is not scored with the NRS.

### Fixed

- The text of a vital-signs entry can give the CVP in the unit chosen in the settings (`cvpUnit`). Records and exports stay in mmHg.

## [10.19.2] - 2026-12-28

Released with API 10.19.2, Web 10.19.2 and PWA 10.19.2.

### Added

- **The premedication notes for children in Bulgarian** (`premedicationReasonText`): why a drug is not offered, or what is
  missing for a dose; the dose notes themselves with `premedicationHintText`.
- `pediatricPremedRouteView`: dose, range, step, note and arithmetic of a child's premedication for one route.
- `monitorReadingText`: a monitor's last reading in the units chosen in the settings.
- The time a gas, an inhaled agent or jet ventilation was stopped.
- BIS, TOF and CVP for the table of vital signs (`recordOptionalVitals`), and a low systolic pressure by the patient's age
  (`recordSystolicLow`).

### Fixed

- **Paracetamol IV as premedication is 7.5 mg/kg under 10 kg**, as in the intraoperative rules and in its own note; the dose was
  worked out at 15 mg/kg (50 mg for 3.5 kg).
- **Two quick changes to one entry are no longer refused as "a later change on another screen".** A heart rate typed
  digit by digit could stay on screen while an earlier digit was what was saved. A change is now always dated after this
  device's previous change to the same entry.
- **Vital signs filled in automatically no longer replace measured ones** when the automatic entry arrives after them.
- **"No airway intervention" keeps the ventilation chosen with it** ("Spontaneous"); it was dropped on saving.
- **EtCO2 is not filled in automatically after the airway has come out.**
- The glucose reminder stays until a value is entered; an empty glucose row used to end it.
- "TOF 0.4: reversal before extubation?" goes away once a reversal agent is given.
- **With both pressures recorded, the curve is drawn from the arterial one**, and from the cuff where a column has no
  arterial value. The record's table has an "IBP" column when the case has arterial values, and a row is marked low if
  either pressure is low.
- A total no longer shows an average rate while the infusion is still running or goes on after the operation.
- An open complication lists only what was given from its own card, not every drug since it began.
- Long drug names at the left of the record's chart are no longer cut.

## [10.19.1] - 2026-12-28

Released with API 10.19.1, Web 10.19.1 and PWA 10.19.1.

### Changed

- **The premedication "Insulin" is "Regular insulin / Actrapid"**, the name the intraoperative list uses, with its ATC code
  (A10AB01). An entry saved as "Insulin" is read as before, without a code, as it does not say which insulin.

## [10.19.0] - 2026-12-28

Released with API 10.19.0, Web 10.19.0 and PWA 10.19.0.

### Added

- **The notes of the children's infusion profiles in Bulgarian** (`infusion-advisory`). A note written by a hospital is
  shown as written.
- **A fluid can be charted as a bolus**, beside a bag and a rate: its own entry, with its own time and volume. A bolus out
  of a bag that is already running is not counted twice.
- **A total entered by hand for each fluid** (`fluid_total`). It replaces what the chart adds up to for that fluid, and
  what is given after it is added on top. Balance, summary and record follow it, and mark it as entered by hand.
- **One source for what the summary and the printed record say** (`record-facts`): age in the unit it was entered in
  (5 days, 60 days, 24 months), all diagnoses and procedures, preoperative vitals and risk scores.
- **"Are you sure?" for unusual values** (`value-checks`), with limits by age for weight, height, heart rate, systolic
  pressure and breathing rate, and one set for labs, SpO₂, temperature, tube size, fluids, urine and blood loss. It
  replaces `intraopVitalWarning`.
- **Handover alert limits by age** (`handover-limits`): a newborn's sheet no longer asks for a call at a heart rate of 121.

### Changed

- Mannitol, lipid emulsion and other fluids of category "Other" count in the fluid balance.
- A risk score whose questions were not answered shows no risk level, unless it is already high.
- No complication is asked about while the diastolic pressure is not below the systolic: the reading is corrected first.
- **A case's length is counted between the clock times shown**: 12:27 to 12:33 is 6 minutes, whatever the seconds. Case
  summaries for the indicators are computed again (version 6).

### Shared by the apps

- `volumeEntry`: quick volumes for urine and blood loss, by weight for a child. `caseEndCovering`: an end given as a clock
  time takes in what was charted within that minute. `caseDate` and `caseMatchesQuery` for the dashboards.

## [10.18.1] - 2026-12-26

Released with API 10.18.1, Web 10.18.1 and PWA 10.18.1.

### Fixed

- **Editing a vital-signs reading no longer brings back old values.** An edit now names the values it changed
  (`changedVitals`), so a screen that has not yet seen a colleague's correction does not write the old ones over it.
- "камък в жлъчката" finds gallstones (K80), like the plural already did.

## [10.18.0] - 2026-12-26

Released with API 10.18.0, Web 10.18.0 and PWA 10.18.0.

### Added

- **Paediatric rules, edition 6: fentanyl from birth.** 1 mcg/kg IV or IM is suggested at every age, on a slider from
  1 mcg to 3 mcg/kg. Before, the rule began at 1 year, so an infant had no dose, no range and no mcg. Intranasal
  fentanyl still begins at 1 year. A route can now carry a maximum per kilogram (`maxCalc`). The edition also carries
  the starting volume of a child's fluids by weight.
- **One rule for a dose typed by hand** (`dose-entry`), for the keypad, a keyboard and the quick search. The number is
  kept as typed. Outside the range it carries a warning and is still accepted. Only numbers are taken, up to a technical
  maximum (100,000; 100,000,000 for international units), and a refused entry says why. A drug with no unit is no longer
  taken to be in mg.
- **A drug with its dose, or a blood pressure such as 120/70, can be read from one typed line** (`quick-amount`).
- **Every diagnosis has a Bulgarian name.** 592 ICD-10 rows that the NHIS list does not have are named by us.
- **Search in everyday Bulgarian**: thousands of words, abbreviations and spellings for diagnoses, operations, drugs and
  allergies. All of them lead to entries already on the lists.
- **Allergens that are not medicines** (foods, latex and others), and the heparins in the allergy check. Heparin and the
  low-molecular-weight heparins caution for one another.
- **Two warnings that read the patient**: a spinal or epidural in someone who takes an anticoagulant or an antiplatelet
  other than aspirin alone, and methylergometrine with hypertension or pre-eclampsia. Neither blocks anything.
- **Tube depth**, from 0 to 30 cm, with a suggested value, and a suggested depth for an adult's nasal tube.
- **The ASA suggestion reads severe operative diagnoses**, and a hint names high-risk surgery.

### Changed

- **An adult's oral tube depth is suggested as height / 10 + 4 cm**, for both sexes.
- **Copied vital signs keep their mark and follow the reading they came from.** Correcting or removing a reading corrects
  or removes its copies. Copying stops 30 minutes after the last measured reading, and nothing is copied from an arrest
  until a reading is made after it.
- **A pressure from 180/110 up always asks**, whatever the patient's own baseline. A pressure or heart rate turns red at
  the limits for the patient's age, and one above 400 is refused. A hospital's statistics never make a heart-rate limit
  stricter than the fixed one.
- **Mallampati is not required under 5 years**, and a spinal, a block or infiltration alone no longer asks for an airway
  device.
- **Quality indicators hide a figure of one to four cases**, also when it is out of many: "1 of 16" can point at a
  patient. "No complications" written as text no longer counts as a complication, and one entered on the timeline does.
- Local anaesthetics open on the route of the chosen technique. Entries show strength, concentration and dose per
  kilogram.
- Technique names and body systems are written in full, in Bulgarian too.

### Fixed

- **An operation whose Bulgarian names were dropped reads in Bulgarian again.**
- **A save conflict asks only about the fields changed on both sides.**
- **A change by the same person on another device is seen**, and so are End case and Resume.
- What goes on after the case is no longer described as stopped.
- The printed log marks unconfirmed times, and an arrest lists its shocks, CPR and return of circulation.
- An entry in the first column is never stamped before the start of the case.
- Heparin, adrenaline and every other medicine in the catalogue are recognised in an allergy typed in Bulgarian.

## [10.17.2] - 2026-12-24

Released with API 10.17.2, Web 10.17.2 and PWA 10.17.2.

### Fixed

- **A patient's "I don't know" no longer blocks the scanned questionnaire.** It was read as an UNKNOWN answer, which the
  profile does not allow, so the server refused every answer scanned with it. "I don't know" now fills nothing in.
- **A laboratory value confirmed in our unit is no longer marked as unconverted.** Correcting an unrecognised unit to
  ours left the mark on the row, and with it no high or low flag.

### Dependencies

- typescript-eslint 8.77. Development only.

## [10.17.0] - 2026-12-17

Released with API 10.17.0, Web 10.17.0 and PWA 10.17.0.

### Added

- **The patient questionnaire** (`@lospor/core/patient-questionnaire`): the questions the page at questionnaire.lospor.org
  asks, for adults and for children, in the order a printed code depends on; the hospital's ward code (which questions
  each population is asked); and the answer code the patient's phone shows, read into the preoperative form: the
  baseline switches, the profile's questions, allergens, coded illnesses and medications as written. Appending a question
  is fine; reordering one is a new version.
- **A switch for it per population**, `patientQuestionnaire` in the preop section configuration (profile row
  `PATIENT_QUESTIONNAIRE`), off unless the hospital turns it on.
- **ASA suggestion: a congenital heart defect** (ICD-10 Q20–Q26) is an ASA II reason. Rules version 2026.12.1.

### Dependencies

- Vite 8.4.4 in the test tools (GHSA-p4f5-76q4-ffq7, a development-server advisory). Development only.

## [10.16.0] - 2026-12-16

Released with API 10.16.0, Web 10.16.0 and PWA 10.16.0.

### Added

- **Five laboratory tests**: Neutrophils, Lymphocytes, Monocytes and Eosinophils as absolute counts (×10⁹/L), and
  Prothrombin activity (Quick, %). A report prints both the % and the count of a differential, and PT in seconds or as
  Quick %; each now has its own field instead of being refused. LOINC and NHIS CL024 codes and name aliases included.
- **Unit conversions**: HbA1c from IFCC mmol/mol to NGSP % (master equation, with an offset, also applied to reference
  bounds); D-dimer in µg/L, ng/mL or µg/mL **only when FEU is printed**; ALT, AST, ALP, GGT, CK and CK-MB from µkat/L
  (×60). A D-dimer without FEU and urea in mg/dL are still never converted.
- **Entering a value in another unit** (`@lospor/core/lab-unit-conversion`): `labUnitOptions` lists ours first, then
  every unit the table converts from; `withLabEntry` stores our unit and keeps what was typed as the reported value;
  `scannedShown`, `withScannedEntry` and `scannedToResult` do the same for a scan review row.

### Changed

- **The newer intraop layout is the default** for a device that has not chosen one. A device that chose the classic
  layout keeps it.

### Dependencies

- ESLint 10.17 and typescript-eslint 8.76; semver held at 7.8.6 (GHSA-rfgr-cjwv-66j6). Development only.

## [10.15.0] - 2026-12-12

Released with API 10.15.0, Web 10.15.0 and PWA 10.15.0.

### Added

- **Quick login on registered tablets** (`@lospor/core/quick-login`): the policy and its defaults (4- or 6-digit PIN, five wrong
  tries, the full password every 30 days, names of the last 14 days, idle sign-out), the PIN rules (digits only, not one
  digit repeated, not a straight run), the one-time pairing code, the tablet view and the refusal texts in Bulgarian.
  Administrators never use it.
- **Editing cues** (`@lospor/core/case-activity`): who is where in a case, who entered and changed what, the glow time and the
  colours people get, as one set of rules for the web and the tablet. Nothing is shown unless the hospital switches it on.
- **Sync:** `hasUnsavedChanges` on the autosave manager and `differingFieldKeys` (with `undefinedClears`) tell an open form
  whether anything typed there is still unsaved, and which fields a colleague changed or emptied.

### Changed

- Server messages gain the Bulgarian for the quick-login answers and for "Invalid PIN".

## [10.14.0] - 2026-12-11

Released with API 10.14.0, Web 10.14.0 and PWA 10.14.0.

### Added

- **Nil by mouth for adults and emergencies** (`@lospor/core/fasting`). One reading of the fasting section for the form, the
  summary and the intraop record:
  - A planned case gets a fasting order in hours before surgery. Adults follow ASA 2017 · ESAIC 2011 (clear fluids 2 h, milk
    6 h, light meal 6 h, fatty or fried meal 8 h) and children APAGBI 2023, unless the hospital has set its own minimums
    (`fastingPolicyFor`).
  - An emergency, adult or child, records the last intake of each kind, or that it is not known, and the time each intake
    counts as fasted (`fastedFromTimes`, `lastIntakeInstant`). `fastingOverview` also says whether the patient was fasted
    by the start of surgery.
  - **Aspiration risk is read from the record, never ticked** (`aspirationRisksOnRecord`): a GLP-1 agonist or an opioid in
    the home medications, gastroparesis, reflux or hiatal hernia, bowel obstruction or ileus in the diagnoses or comorbidities,
    and a "yes" to the pregnancy question (`pregnancyOnRecord`). Any of them, an emergency or an unknown last intake gives
    the "Full stomach – RSI" warning (`fullStomachReasons`).
  - The ward order in one sentence (`fastingOrderText`), e.g. "Бистри течности 2 h, мляко 6 h, лека храна 6 h, мазна или
    пържена храна 8 h преди операцията".
- **`ADULT_FASTING`**, a preop section the hospital can switch on or off, like `PEDIATRIC_FASTING`. The section config
  carries the hospital's fasting minimums.
- Preop DTO: `adultFasting`, `fastingIntake`, `fastingIntakeUnknown`.
- The consent's fasting list also prints an adult's order.

## [10.13.0] - 2026-12-10

Released with API 10.13.0, Web 10.13.0 and PWA 10.13.0. Nothing here changes a stored column: the new settings are fields of the
account's preferences JSON.

### Added

- **Settings follow the account.** The clinical preferences gain five fields that the apps kept on one device until now: `theme`
  (`dark` | `light`), `uiScale` (text size in percent, 80–150 in steps of 5, `parseUiScalePercent`), `intraopLayout` (the phone
  app's timetable, `classic` | `calm`), `caseReminders` and `vitalsReminderMinutes` (3, 5, 10 or 15). The defaults are what the
  apps showed before (dark, 100 %, classic, off, 5 minutes). Parse, normalize, merge, apply and combine treat them like the other
  fields: the account's value wins, and a device's own earlier choice fills only a field the account has never stored.

### Fixed

- **Deepening the anaesthesia counts as treating the card.** The "deepen" row of the tachycardia and hypertension cards had no use
  rule, so choosing it never marked the card as acted on and "treat now?" kept being offered. A volatile started or turned up, or a
  propofol, remifentanil, sufentanil or dexmedetomidine infusion started or its rate changed after the complication, now counts as
  the row used.
- **Replacing a planned end still ahead is not an end correction.** `isIntraopEndCorrection(before, after, now)` counted any change
  of a saved end as a correction that needs a reason. A planned end set ahead on the time section, then replaced by ending the case
  earlier, was refused as an unexplained correction and the case could not be finalised. An end still ahead of now has not ended
  the case, so replacing it is an ending.

## [10.12.2] - 2026-12-07

Released with API 10.12.2, Web 10.12.2 and PWA 10.12.2. Nothing here changes a stored column.

### Fixed

- **The suggestion statistics count the card of an arrest implied by "CPR started".** A "Not now" or "Done" on that card names the implied arrest
  (`implied-arrest:<id>`), which exists only in the log with the implied arrest added; `suggestionOutcomes` looked it up in the raw log and counted nothing.

## [10.12.0] - 2026-12-06

Released with API 10.12.0, Web 10.12.0 and PWA 10.12.0. Nothing here changes a stored column.

### Changed

- **A card action folds and is offered again.** `resolveCard` returns, for each drug, infusion, fluid, shock, stop, airway, access or event row that was
  done from a card, one folded row per time it was done (key `row:dose:N`, `collapsed`, with its tick and the dose and time) and, below them, a fresh
  row offering the same again (key `row:next`, `repeat`; a drug row stops being offered once its running total has reached its maximum).
  `RowUse` lists every entry in `doses`. Questions, relabels, also-log, open-card, resolve, memory and oxygen rows stay one row each, and a card
  with a used row still stays out of the waiting list.
## [10.11.0] - 2026-12-06

Released with API 10.11.0, Web 10.11.0 and PWA 10.11.0. Nothing here changes a stored column.

### Added

- **Intraosseous access is an access like the others.** The access tree has "Intraosseous" with four places (proximal tibia, distal tibia,
  proximal humerus, distal femur), each with a right and a left side; the side is the last part of the site code, so one string says
  where the needle is. A new kind `INTRAOSSEOUS` (`vascular-smart`) asks for the origin, the place, the side and the needle: 15, 25 or 45 mm
  (the colours of the EZ-IO hubs) or a manual needle. The needle is written as the line's size and unit (`25` and `mm`, or `manual`), so
  every list, print and export that shows a size already shows it. The `IO access` event writes the event and the line together, as
  `CVC in` does. The thirteen new terms are in the reviewed wording.
- **Indicators over all time, with trends.** `aggregateIndicators` over any period, the cases' local day in the summary (summary version
  4), PONV observed against expected, and `indicatorTrends` with the figures both apps draw (`TREND_FIGURES`, `trendValue`,
  `trendHypotension`), by month and by year, with the usual rule that a group of fewer than five cases shows nothing.

### Changed

- Cases are grouped in place when the indicators are worked out (the earlier version copied the list for every group).
- `minimatch` is pinned to 11.0.10 (advisories GHSA-cf2h-pxjq-68xw, GHSA-c859-jr93-m5j4, GHSA-hqmv-qgp3-jx75; build-time only).

## [10.10.0] - 2026-12-01

Released with API 10.10.0, Web 10.10.0 and PWA 10.10.0. No code change: the Core version moves with them (the four are one version),
and the one dependency below is fixed.

### Security

- **`cross-spawn` 7.0.6 to 7.1.2** (a transitive dependency; advisory GHSA-ghv9-86vm-4v8m, CVE-2026-137199, published 2026-12-01). On Windows it could
  be made to run commands through a batch file's arguments. It is not reachable on the Linux appliance; the dependency audit of the Hospital
  appliance refuses a critical advisory all the same, so it is fixed here. The lock file changes in that one entry only.

## [10.9.1] - 2026-11-30

Resuming what was stopped, one rule for everything that continues. Nothing here changes a stored column.

### Added

- **`intraop-resume`**: `intraopResume` (Resume from now: a new start of the same at the clicked cell, with what it started with; the gap
  stays) and `intraopResumeFromStop` (the stop taken away, so it runs on as if it had not stopped), for an agent, the gas, jet
  ventilation, an infusion and a fluid. A fluid on a bag starts again with what was left in it (`intraopBagRemainingMl`: the bag less
  what the stop says was given), not with the full bag; an empty bag is refused. A fluid on a rate starts again at the same rate.
- **The menu of a stopped item** offers `resume_from_stop` after `resume`; **a running agent's menu** offers `second_agent` (start a
  second agent beside it).

### Changed

- Resume's words are "Възобнови" / "Resume": "Resume from now" and "Resume from the stop" (was "Продължи").

### Tests

- `intraop-resume.test.ts` (both ways for every kind, the bag, the rate, the refusals); the menu tests follow the new actions.

## [10.9.0] - 2026-11-29

Rules for times inside a case, for a case charted afterwards, and for what may block leaving intraop. Nothing here changes a
stored column.

### Added

- `@lospor/core/case-team`: `caseTeamLabel(doctor, nurses, locale)`, who is on a case as the dashboard row says it.

- **`instantWithinCase`** (`time-entry`): a time of day typed inside a case is the first such time at or after the case start, and
  not after its end (or, while it runs, not after now plus five minutes). A case that started at 23:50 and a time of 00:05 is the next
  day; 23:55 is five minutes after the start, never a day later; a time before the start belongs to no day of the case and is `null`,
  for the field to say so. Without a start it is the latest such time not after now.
- **A case charted afterwards** (`intraop-commands`): `startAsksForEnd` (a start 12 hours back or more asks whether the case has ended;
  closing the question leaves it running), `intraopClockSpanEnd` (the clock alone stretches the chart of an open case no further
  than 48 hours past its start, an entry charted later still gives it its length) and `formatCaseDuration` ("2 h 15 min", English
  units in every language).
- **Something still running at the case end** is a blocker, `running_at_case_end`: an infusion, agent, fluid or the gas settings that
  ran and were neither stopped nor marked as continuing after the case. Jet ventilation is left out, since End case offers no stop
  for it on either client.
- **`diagnosesFreeText`** in the preop section settings, with its profile row `DIAGNOSES_FREE_TEXT`, `isDiagnosisFreeTextAllowed` and
  `isTypedDiagnosis`: a diagnosis or comorbidity may be typed as written when it is not in the ICD-10 list, where the hospital
  turns it on. Off unless turned on.
- **A CPR started without the arrest logged is an arrest** (`intraop-suggestions/implied-arrest`): the arrest card and its two-minute
  rhythm check and adrenaline timers wait for it, at the CPR's own time, without storing anything in the record. An arrest logged
  after the CPR, before ROSC or death, takes its place: one card and one set of timers, not two.

- **`clinical-zone`**: the zone a case's wall clock is read and written in. `clinicalTimeZone(saved)` is the case's own saved
  zone, else the zone the deployment declares (`setDeploymentClockZone`, read from `clock.zone` in the capabilities by
  `parseClockZone`), else the device's. A case keeps the zone it was started in for good; on Hospital every new case starts in
  the hospital's zone; serverless declares none, so nothing changes there.

### Changed

- Open stops and entries after the case end block leaving intraop, not only finalising.
- **PAED answers** read Не / Леко / Умерено / Силно / Изключително, and the Bulgarian items are asked plainly ("Осъществява зрителен
  контакт", "Целенасочено движение на крайниците").
- **EHR import review:** the hospital system's sex is the first choice over a typed one.

### Fixed

- **Running at the case end** reads agents as the chart and End case do (a switch ends the agent before it, a stop with no
  name stops whatever runs), so an older record is not blocked by an agent that is not running; an item whose stop is charted
  after the end is asked about once, as an entry after the end.
- **Arrest doses:** a dose moved by hand still counts for the next one (a new number, and amiodarone 150 mg after a 300 mg); a
  chart drag makes it exact as the menu does; the doses of a CPR charted without the arrest are spread at ROSC or Death; an
  arrest logged after the CPR is taken into it, so its card, its answers and its doses go on.
- **A time typed at the case's start minute** is taken when the case was started with seconds (Start now).
- **RCRI creatinine** counts a value with a unit or flag beside it ("250 H", "2,6 mg/dL") by its number again.
- **An arrest dose moved by hand is exact**: moving it (`intraopMoveEvent`, Fix start/end) takes away its approximate mark, so a
  later ROSC or Death no longer spreads it over the arrest and the export carries the time the clinician set.
- **RCRI creatinine** reads a comma decimal as printed here: "2,5" mg/dL was read as 2 and lost the RCRI point; a value with text
  beside it ("2.5 (H)") is no longer taken as a number (`parseLabValue`, as everywhere else).

### Tests

- New `intraop-commands.test.ts` (the three past-start functions), `implied-arrest.test.ts`, `time-entry-case.test.ts`; additions to
  `intraop-planned-and-confirm`, `ehr-import-review`, `preop-orders` and `postop-pain` (the PAED words); `case-team.test.ts` (doctor and nurses on a row).

## [10.8.0] - 2026-11-23

The intraop chart's rules move into Core, so the web, the phone and the API edit a case's timeline the same way. Core
is still the only place a rule lives; the screens only draw it.

### Added

- **The senior nurse and who may put nurses on a case**, in `clinical-roles`: a nurse account is a nurse or a senior nurse and
  is never made a doctor; `mayAssignNurses` (the administrator and the head of department on every case, a senior nurse on
  every case of her hospital, a doctor on her own, a nurse never) and `mayTakeCase` (a nurse may put herself on a case that has no nurse).
- **One stop for the chart's menu**, `intraopMenuStopEvent`: the web and the phone stop an item the same way, at the cell's time
  and never before the start of the run the cell belongs to. The drug colours follow ISO 26825 with a shade for a second lane of the same group.
- **"Still running?" is asked only for a start entered at least half an hour late**, measured from when it was written.

- **One menu for what is in a chart cell.** `intraop-menu` answers, for any running item or one-off entry, which
  actions the cell offers (Stop, Change dose, Change syringe, Resume, Fix start, Fix end, Delete here, Delete whole,
  Plan a stop, Plan a change, Remove planned). `intraop-edits` makes each of them as a change to the event log, with the
  same refusals everywhere (a stop before the start, a start inside a run, ...).
- **Undo and redo over many steps**, in `intraop-undo`: a history of entries that put events back as they were, stamped
  as made now so the server's timeline rule accepts them. `intraopOpsBetween` gives the save operations between two logs.
- **One dose-change rule** (`intraopApplyDoseChange`) for infusions, fluids, agents, gas and jet: the start cell edits the
  start dose, a cell that carries a change edits that change.
- **Totals for both charts** (`intraop-run-totals`): an infusion's amount, a fluid's volume with how long and at what
  rate, and a duration for an agent, gas or jet; running items carry their start column.
- **Time and date entry** (`time-entry`): "1024" is 10:24, an hour after midnight is read inside the case, days follow
  the month, and one set of wheels (day 1-31, month, year 2000-2100) for every date and time field.
- **Who has a case open** (`case-presence`): the heartbeat (20 s) and expiry (60 s), and the label "Case open by:
  <names>" with the reader marked.
- **The anaesthesia nurse role** in `clinical-roles`: what she can and cannot do, shared by the API, the web and the phone.
- **ISO 26825 as the default drug colour.** `drug-colors-iso` gives each drug group the colour of its syringe label
  (induction agents yellow, opioids blue, relaxants red, sedatives orange, vasopressors violet, local anaesthetics grey,
  antiemetics salmon) and the anticholinergics (atropine, glycopyrrolate, scopolamine) green, apart from the reversal
  agents. A hospital's own colour, for a drug or a group, always wins. `readableTextColor` says whether a bar of a colour
  takes white or dark text, `shadeForSameGroupIn` and `infusionLaneColor` give a second infusion of one group its own
  shade (lighter on the dark theme, darker on the light one).
- **Agent labels FiSev% / FiDes% / FiIso%**, shared by both charts.

### Changed

- **"Still running?"** is not asked about a start that a later entry of the same item follows, only about entries made
  since the screen opened, and the answer "stopped at" is shared.
- **End case asks about a tourniquet still on**; the answer writes Tourniquet off at the end. Items that were still running
  stop at the end marked as going on after the case (`continuesAfterEnd`, now carried through the chart edit path).
- A reading in the vitals that was corrected offers to remove the event it logged; deleting or moving an airway or vascular
  event keeps its section in step.

## [10.7.0] - 2026-11-19

### Added

- **Inhaled agents are clinical rules.** Two rule kinds, `ADULT_AGENT_PROFILE` and `PEDIATRIC_AGENT_PROFILE`, hold an
  agent's range, step and quick buttons (sevoflurane 0-8, desflurane 0-18, isoflurane 0-5, step 0.1). They arrive
  in baseline v5 (`createLosporAdultV5Draft`, 271 rules; `createLosporPediatricV5Draft`, 369 rules); v2 to v4 are
  unchanged. `pediatricAgentProfilesFromRules` reads them and the runtime bundle carries `pediatricAgentProfiles`.
- **`@lospor/core/agent-entry`: one agent entry for web and phone.** `agentEntry(agent, rule?)` gives the range, the
  step (0.1 for - and + and typing, 0.5 on the slider), the quick buttons and a prefill of 0; the active rule wins and
  the catalogue answers where there is none. `agentRuleFor` picks the rule for an adult or a child.
- **Gas quick buttons.** `gasQuickValues` (fresh gas flow 0.5 / 1 / 2 / 4 / 6, FiO2 30 / 40 / 50 / 80 / 100),
  with `FIO2` beside the fresh gas flow range in `gas-ranges`. Suggested for an adult with guidance on only.

## [10.6.0] - 2026-11-16

### Added

- **Preoperative vitals can be optional.** `PreopSectionConfig.vitals` holds four switches per population: the
  vitals section required, then blood pressure, heart rate and respiratory rate each. `preopVitalsRequirementFor`
  turns them into the rule `evaluatePreopReadiness` and `evaluateCaseFinalization` (through
  `evaluatePreopSectionCompletion`) take, so the form and finalization agree. Nothing configured means all three
  required, as before. With nothing required the examination section reads "optional".
- **A current medication can be typed as written**, where the hospital turns it on (`medicationsFreeText`, off by
  default). `isTypedMedication` tells such an entry (no ATC code, no INN) from one picked from the list.
- `startsWithKnownMedicine`: whether a typed medication starts with a product or INN the list knows, so the
  person-name guess can stand down for a trade name ("Prestarium Neo") and not for a name ("Ivan Petrov").

### Fixed

- **A flaky test.** The offline-operations vocabulary test loaded the 80,000-code module inside the test and ran
  past the 5 s limit on a busy machine. It now loads once before the test, under its own limit.

## [10.5.0] - 2026-11-16

Released with API 10.5.0 (OMOP exchange contract 2.9.0). Core itself carries one label fix.

### Fixed

- **ICD-10 N18.2–N18.5** read "Хронично бъбречно заболяване, стадий N", as the NHIS nomenclature writes it, not
  "стадии".

## [10.4.2] - 2026-11-15

### Fixed

- **EHR import turned an adult into a newborn.** An age row with a unit but no number read as age 0 (`Number(null)`).
  It is now reported unchanged and nothing is applied. Checked against the previous code over 1,974 import, case,
  mode and selection combinations: every import that carries a real age gives the same patch and the same automatic
  adult/paediatric switch.
- **Lab units.** INR and pH accept only a unitless value; values below 0.1 keep two significant figures instead of
  rounding to 0; urea in mg/dL is no longer assumed to be BUN (it is left for manual entry); a comma before three
  digits (`1,234`) is refused as ambiguous.
- **Lost fields when tapping fast.** The outbox's read-merge-write and the settle after a send run under a lock per
  patch, so two quick changes to one record can no longer drop one of them.
- **Dose rounding.** `roundDoseToStep` removes float dust (`0.30000000000000004`); dosing uses it.
- **Local anaesthetic strength** reads a decimal comma, a space before %, and mg/mL syringes.
- **Infusion volume** ignores a rate change timed before the infusion started.
- **End day.** `earliestEndDateKey` agrees with `defaultEndDayOffset` when the end equals the start.
- **Raw event types after the end of a case.** Position, phase, complication, defibrillation and label-less events
  after the end read `position_change` and similar in both languages; they now go through `describeIntraopEvent`.

### Added

- Display domains `pediatricAgeGroup` and `pediatricAgeIssue` (Bulgarian and English), so the apps name the
  paediatric age group the same way instead of each keeping its own list.

## [10.4.0] - 2026-11-14

### Added

- **Procedures in Bulgarian.** A procedure search row can carry the group, its ICD-10-PCS section and the operation
  in Bulgarian (`groupBg`, `domainBg`, `descriptionBg`) and the words a Bulgarian query is matched against
  (`searchBg`, `groupTerms`). `procedureGroupTag`, `exactProcedureTag`, `chooseExactOperation` and
  `parseClinicalSearchResult` take the clinician's language: the label is Bulgarian when chosen in Bulgarian, both
  names are kept (`labelEn`, `labelBg`, `descriptionBg`), and the code and `group` stay English, so the operation
  list, the hospital import and research read the same tag in either language. The planned-procedure line reads in
  the language it was chosen in. A tag from a source without Bulgarian names is exactly what it was.
- **The offline vocabulary has the Bulgarian names**: the 330 groups and sections, and every operation's Bulgarian
  name for the offline operation list (`vocabulary/procedure-codes`, 4.4 to 8.7 MB, loaded only when a group's
  operations are opened with no network).

### Changed

- **Procedure search matches words, in any order, in either language.** "laparoscopic appendectomy" and "резекция
  стомах" now find their group; the whole phrase as one string matched neither. A clinician's approach word reads as
  ICD-10-PCS says it ("laparoscopic" is "percutaneous endoscopic") while still matching as typed, so "лапаротомия"
  does not match every open operation.
- **Ranking favours the operation named.** A word in an operation's own name (before its approach) and in the
  group's name (not in its "(excluding ...)" / "(без ...)" clause) scores; a synonym alone does not, and the everyday
  groups float up only for what they are named by. Before, a synonym match scored nothing and the alphabetically
  first group won: "цистоскопия" put Prostatectomy first. Checked on 100 common paediatric surgical procedures: the
  right group is first for all 100 in Bulgarian (59 before) and in English (27 before).

### Fixed

- **"3 saves were discarded" when nothing was.** The flush asked every section of a case and counted each one with
  nothing queued as a discarded save, so the web showed "... discarded, the case is deleted or you no longer have
  access" while every edit had been saved. Only a patch the server refused for good (404/403) counts now
  (`dropped: true` on the outcome).

### Dependencies

- eslint 10.15, typescript-eslint 8.72.2 (development only). `npm audit`: 0.


## [10.3.0] - 2026-11-09

### Added

- **The planned procedure on the postoperative record is a Status switch.** The postoperative "Procedure done" has
  started as the planned procedure since 10.0.0. It is now one line of the Reminders group in SPS, on by default, that
  a hospital switches off in Status (the whole group, or this line alone) and a clinician for themselves. Off, the field
  starts empty. `procedurePrefillEnabled(settings, user)` answers it for both clients, and a policy that has not loaded
  yet is not read as off: the clients fill the field once it has.

### Notes

- Dependencies: `npm audit` now finds nothing at all. The ten moderate findings that were left were one advisory in
  `minimatch` (GHSA-g3hv-75wg-m249) reached through `eslint` and `typescript-eslint`; `minimatch` is now overridden to
  11.0.5, the patched release. Development tool chain only; nothing that ships to a user changed.

## [10.2.0] - 2026-11-02

### Added

- **Shared account layout contract:** case sidebar, per-stage section/scroll
  layouts, timetable layout, and vitals-chart expansion are normalized in Core
  so web and mobile can read the same account preference safely.

- **Smart intraoperative selection:** shared Smart and Legacy choices for
  airway, vascular access, monitoring, equipment, regional technique, and the
  event selector, with per-clinician preferences and bilingual search words.
- **Fluid status presentation:** added the shared Smart/Legacy preference for
  the aggregation-first Hybrid summary; timetable totals stay read-only while
  urine output and estimated blood loss remain clinician measurements.
- **Event log presentation:** added the shared Smart Timeline stream and Legacy
  event-log preference; the stream keeps the chronological projection and adds
  lightweight filters without changing the underlying clinical record.
- **SPS — Smart Prediction System:** Likely now succession suggestions, reminders,
  treatment cards, reading questions, timed follow-ups, and per-automation
  switches.
- **Context-linked suggestions:** reminder-scoped links now connect local
  anaesthetic routes, induction agents, TCI, volatile agents, airway records,
  technique sides, and missing placement events to exact techniques, clinical
  times, and structured records; the first six induction agents are included.
- **Dismissal and personal defaults:** context/succession prompts have a
  definitive, case-scoped dismissal, while every registered automation has an
  individual account switch and newly enabled context links start off for the
  clinician unless they opt in.
- **Vital-question switches:** hypotension, hypertension, bradycardia and
  tachycardia are registered as four independent automation lines. The
  existing Vital Questions master switch remains the gate; each question now
  carries its line provenance into acceptance statistics.
- **Sedation event:** added the shared `Sedation started` event so a selected
  sedation technique and its clinical time can be recorded and mapped together.
- **Clinical record detail:** invasive-pressure vitals, BIS/TOF monitor-scan
  values, block sides, unilateral spinal, failed lines and airway devices,
  jet ventilation, tourniquet details, and urinary catheter events.

- **The anaesthesia record (summary and print):** the case summary, the printed
  record and the phone's timetable are drawn from one set of pure models.
  `record-labels` holds the record's fixed words in Bulgarian and English;
  `record-log` builds the event log (every charted entry in time order, a
  deleted entry kept at the minute it was charted for with the minute it was
  deleted) and the episodes with what was given during each;
  `record-timetable` builds the whole-case timetable (vitals, one lane per drug
  with its doses, bars for infusions, agents, gas and fluids, episode bands),
  timing its columns from the saved start instant and zone; and
  `record-chart-layout` turns it into drawing instructions that the web and the
  phone each draw.
- **Undated EHR labs:** `applyEhrSelections` can give a laboratory result the
  hospital sent no time for the moment it is added (`undatedLabsAt`), for
  intraoperative labs; the preoperative panel stays undated.
- **Timed complications, shocks and prompts (from the 10.1.0 work, which was not
  released on its own):** `complication` events with an optional episode end,
  `defibrillation` (1–360 J, synchronised or not, with the RCUK 2025 paediatric
  prefill) and a hidden `prompt_answer` for "Not now". Complications and shocks
  are markers in the events lane, so chart edits move and delete the event
  itself.
- **Vital questions (10.1.0 work):** age bands, fixed PALS 2020 rules, limits per
  band and sign from the hospital's own readings, deterministic question ids,
  episodes that close at the first reading back inside both limits, and the
  hypertension baseline taken from a configurable first reading.
- **Treatment cards and checklists:** one definition per agreed complication
  (including cardiac arrest, LAST, malignant hyperthermia, anaphylaxis and
  latex, massive haemorrhage and hyperkalaemia) becomes rows with doses
  prefilled for this patient (adult dose, or weight-based for a child, capped,
  empty without a weight), branch choices, conditional rows, a tick on rows
  charted since the onset, adenosine stepping 6 → 12 → 18 mg and running totals.
- **Reverse questions:** thirteen rules ask whether to log a complication at the
  time of a rescue drug, fluid or shock (lipid, dantrolene, adenosine, shocks,
  a fourth red-cell unit within an hour or blood loss over 1,500 mL, rescue
  sugammadex, 1 mg adrenaline, calcium with insulin, a second uterotonic,
  naloxone/flumazenil, amiodarone, salbutamol). They stay quiet when the
  complication is already logged within 30 minutes.
- **Questions from readings and labs:** SpO₂ under 90 %, EtCO₂ over 60 mmHg,
  temperature under 36.0 °C, an EtCO₂ fall with an airway in, the malignant
  hyperthermia pattern, residual blockade around extubation, and intraoperative
  laboratory results.
- **Warnings and checks:** local anaesthetic given against the maximum by ideal
  weight, a malignant-hyperthermia-history warning before a volatile or
  suxamethonium, a latex banner, PONV (ПОГП) prophylaxis at procedure end, and a
  glucose check after two hours without a result.
- **Timed follow-ups:** cardiac arrest (rhythm check every 2 minutes, adrenaline,
  amiodarone, child doses by weight), LAST, anaphylaxis, malignant hyperthermia
  (dantrolene every 10 minutes with the total in mg, mg/kg and vials) and the
  tourniquet (90/120 minutes, 60/75 for children, per site).
- **One waiting list:** cards, questions, reminders and timers share one list,
  each group gated by Status and switchable by the clinician.
- **Dantrolene vials:** `dantroleneVialPlan` plans the fewest stocked vials for a
  dose (the hospital stocks a mix of sizes).
- **Jet ventilation lane:** `jet_start`, `jet_change` and `jet_stop` with driving
  pressure, rate and FiO₂ project to a running bar; a second start is refused
  while one runs and End case stops it.
- **Tourniquet body picker:** the geometry both apps draw, and the limb carried
  on the event.
- **Defibrillation energy dial:** the mapping all three knob skins draw.
- **Arrest doses charted afterwards:** approximate times, spread inside the
  arrest when ROSC or Death is recorded from any screen.
- **Suggestion acceptance:** what became of each suggestion, read from the saved
  chart.
- **Guide reference pages** for drugs, infusions, fluids, agents and
  premedication (adults and children) are written from Core.

### Fixed

- **Smart airway option parity:** Smart airway selection can now consume the
  current configured device and instrument options instead of silently relying
  on a smaller built-in list.
- **Equipment state semantics:** Smart Equipment now compares suggestions with
  actual airway/monitoring records and keeps preparation markers separate from
  clinical use.

- **Automation conflict safety:** inferred technique and block-side answers now
  reject contradictory automation patches instead of silently merging them;
  linked airway/vascular records carry stable provenance for deduplication.

- **Succession evidence:** structured airway and vascular records are included
  in event succession without double-counting a clinical event they already
  explain.

- **Cards no longer cancel each other:** a dose written from one complication's
  card is not counted as a step of another's (ephedrine from Hypotension no
  longer closes High spinal), reverse questions ignore doses written from a
  card, and applying an addition twice replaces rather than duplicates.
- **Hypertension baseline side:** the baseline from the first reading uses the
  higher of the cuff and the arterial line, the same side hypertension is
  judged on.
- **Dose-unit precision:** `convertDoseAmount` keeps twelve significant digits
  (64.31 mcg no longer comes back as 64 through mg).
- **Dantrolene planner limits:** an infinite dose gives an empty plan and an
  absurd one is not searched for ever.
- **Bulgarian names:** blood pressure reads Сис / Диас / САН; the sugammadex
  rescue question uses 16 mg/kg; duplicate complication names are merged.
- **Fluid rates** in suggestion rows use mL/h, the unit the API accepts.

### Changed

- **The informed-consent text may be up to 100,000 characters** (`CONSENT_TEXT_MAX_LENGTH`, was 40,000). The
  bundled texts are 8,570 and 9,472 characters. Only the limit changes: a longer text prints on more pages, as
  the shorter ones always did.
- **Bulgarian clinical terminology:** interactive timetable language now uses
  «времева линия», vital signs use «жизнени показатели», and complication
  labels use «Хипотенсия»/«Хипертенсия» while retaining common synonyms.
- **Neutral record states:** airway and vascular summaries now say
  «неуспешен опит» and «подмяна» instead of gendered status fragments.
- **Shared clinical projections:** timetable edits and intraoperative events
  continue to use the common event-log and clinical-rule machinery used by the
  web and mobile clients.
- **Clinical baselines:** the new catalogue and dosing changes use the next
  fingerprinted clinical-rule baseline.

- **Faster times:** one cached `Intl.DateTimeFormat` per time zone, and the
  zone check is cached too. Building a formatter for every event time cost
  about 0.17 ms each; a record of 600 events made thousands.
- **Contact address** in the legal text fingerprints is support@lospor.org.

### Removed

- **Entry points replaced by the record modules:** `@lospor/core/print` (the
  stacked half-case panel planner) and `@lospor/core/written-event-list` are
  gone, and `summary-timetable` keeps only `colToHHMM` and the numbered drug
  log. The record's timetable and event log come from `record-timetable` and
  `record-log`. Consumers of the removed entry points must move to those.

## [10.0.2] - 2026-10-29

### Changed

- **Release-train follow-up:** version synchronized with the web score-race
  hardening release; core contracts are unchanged.

## [10.0.1] - 2026-10-29

### Changed

- **Maintenance release:** the development lint toolchain now uses ESLint
  10.13.0.

## [10.0.0] - 2026-10-28

### Added

- **Definition-driven preoperative workflow:** configurable sections and order
  rows, ward orders, medication instructions, consultation specialties and an
  explicitly undetermined planned procedure.
- **Recovery and theatre support:** postoperative pain items, the paediatric
  Steward score and Aldrete suggestions, Broselow guidance, operating theatres,
  unit indicators, drug colours and immutable procedure cancellation.
- **Intraoperative and research contracts:** agent percentage changes,
  undo/time handling, additional preoperative and postoperative export fields,
  NHIS specialties, premedication/order contracts and the related bilingual
  server messages.

### Changed

- Case readiness, validation, display/review terms, procedure codes and
  research mappings now carry the same workflow and cancellation semantics as
  the API and clients.

## [9.15.1] - 2026-10-19

### Added

- **Bulgarian for LOSPOR Hospital's own server messages**: patient links,
  hospital-system imports, Status, the AI model check and the lab-mapping
  codes. The appliance's apps translate them with the same table, and its API
  test now finds none untranslated.

## [9.15.0] - 2026-10-19

### Added

- **Target-controlled infusions** (`tci`, `tci-models`, `tci-simulate`).
  - **Models:** for propofol, Marsh, Schnider, Eleveld, Paedfusor and Kataria.
    For remifentanil, Minto and Eleveld. Gepts for sufentanil and Maitre for
    alfentanil.
  - **Parameters** come from the published equations. They were cross-checked
    against STANPUMP, VitalDB tivatci, simtiva, opentiva, PyTCI, Propofol
    Dreams and the GALENO sheets. Where implementations disagree, the majority
    is followed, and each choice is noted beside the value.
  - **Effect site:** Marsh uses the modified ke0 of 1.2/min. Paedfusor and
    Kataria take Muñoz's ke0. Eleveld propofol is arterial, with an opioid
    switch (on by default).
  - **Simulator:** the model is solved exactly in 10-second steps. It targets
    plasma (Jacobs) or the effect site (Shafer–Gregg), and the pump is limited
    to 1200 mL/h at the syringe strength.
  - **Which models apply:** `tciModelsFor` gives the children's list under 16.
  - **Problems:** `tciModelProblems` reports a model that cannot apply, because
    the James lean body mass turns over (Schnider, Minto) or a volume or rate
    constant comes out at zero or below (Kataria's V2 in an infant). It also
    reports a patient outside the population the model was built on.
  - **Helpers:** the patient comes from the preop record (`tciPatientFrom`).
    `tciTotal` gives the calculated amount, the pump's own total and the volume.
    Also `tciPrediction`, `tciPreview` (first 10 minutes and the hourly rate),
    `tciTargetText` ("Ce 4 mcg/mL · Schnider"), and `tciPointsUpTo`, a
    bisection so an infusion that runs for weeks stays quick.
- **TCI in the intraoperative record.**
  - **Events:** `infusion_start` carries `tciModel`, `tciSite` and
    `tciOpioids`, with the target as its rate. `infusion_stop` may carry
    `pumpTotal` and `pumpTotalUnit` (mL, mg or mcg), and a pump total entered
    after the stop updates the stop event.
  - **Totals:** totals, delivered volume and the fluid balance take the
    patient. The pump's total, when it can be converted, counts instead of the
    calculation. A total in mL with no recorded strength says so
    (`pumpNeedsStrength`).
  - **Timetable:** running rows carry the predicted Cp or Ce.
- **Both rates of an infusion** (`infusion-volume`, `infusion-entry`).
  - **Syringes:** syringe presets for each infusion, and conversion between
    the dose rate and the pump rate.
  - **Entry:** the units a rate may be entered in are the drug's own, with or
    without per kg, and mL/hr. Each unit has its own slider.
  - **What is saved:** the record carries both rates (`volumeRateMlPerHour`
    and the weight).
  - **Volume:** the mL infused counts in the fluid balance
    (`FluidTotals.infusions`).
  - **Other:** a syringe typed with Other gets amount and volume fields
    (`customSyringeFields`).
  - **Why not:** `infusionConfirmProblem` and `doseConfirmProblem` say why a
    start, a rate change or a bolus is held back.
- **Local anaesthetic infusions for children** in mL/kg/hr, limited by dose
  per age band: 0.2 mg/kg/hr under 3 months, 0.3 to 1 year and 0.4 from
  1 year. `volume-dose` turns the strength into the slider's maximum and
  suggestion, the pump rate and the dose.
- **Strength typed with Other** (`strength-entry`). A % or mg/mL gets a
  clinical range for named local anaesthetics and fluids, or a range drawn
  from the drug's own strengths, with pills and a prefill. A number outside
  the range is refused.
- **Gupta MICA** (`gupta`), the published model (Circulation 2011).
  - **Inputs:** age, ASA I–V, functional status in three levels, creatinine
    above 1.5 mg/dL (unknown without a result), and 21 procedure types.
  - **Procedure type:** suggested from the planned procedure groups, the
    riskiest one winning.
  - **Band:** 1 % or more reads "elevated".
  - **Removed:** the invented `calcGupta` in `scores.ts`.
- **ASA suggestion.**
  - **Rules:** 54 WHO ICD-10 rules plus the BMI rules, a rule-table version,
    and Bulgarian names.
  - **Agreement:** `asaAgreementByRule` counts agreement for each rule, hiding
    small groups.
  - **No evidence, no suggestion:** nothing is suggested when nothing is coded
    and the BMI is unremarkable, which used to give ASA I.
  - **Rule changes:**
    - I21 (acute MI) moves from III to IV.
    - Z86.7 moves from III to II.
    - E66.9 and the US-only J45.5 are removed.
    - K25–K27 (ulcers) are added.
- **Paediatric fasting as nil-by-mouth assignments**: hours before surgery for
  each intake. The APAGBI 2023 minimums are 1, 3, 4 and 6 hours, and a shorter
  assignment is flagged. Includes `fastingDeadline` and `fastingClockTimes`.
- **Paediatric intraop reference**: BSA, maintenance fluid and resuscitation
  doses worked out from the record. The shock dose follows RCUK 2025: 4 J/kg,
  rising to 8 J/kg from the 5th shock, never above 360 J.
- **Calendar dates for surgery** (`intraop-time`), all in the case's zone.
  - **Date keys:** `localDateKey`, `instantFromDateKey`, `shiftDateKey` and
    `daysBetweenDateKeys`.
  - **End day:** `defaultEndDayOffset`, `earliestEndDateKey` and
    `endDayOffsetBetween`.
  - **Month and labels:** `monthYearOf`, the day stepper's words, and
    `formatDateKeyLong`.
  - **End instant:** `endInstantForWallClock` takes a day offset.
- **Preop documents** (`preop-documents`).
  - **Consent texts:** two bundled Bulgarian texts (under 14, and 14 to 18 or
    adult), in a plain-text format with headings, lists, bold and case fields.
  - **Signers:** who signs by age, under Закон за здравето чл. 87.
  - **Layouts:** five print layouts, A to E.
  - **Technique tags:** a heading may carry a tag ("## Обща анестезия
    [general]") for layouts C and D.
  - **Fasting:** the consent's fasting list follows the child's assignment.
  - **Questionnaire:** the summary prints the whole questionnaire with every
    answer.
- **Planned anaesthesia** (`preop-plan`), in the intraoperative record's
  menus: techniques, airway devices and instruments, lines, and ventilation
  after the operation. Catalogue questions may carry `minAgeYears`.
- **Research scores shown as raw counts** out of their maximum, with the
  published band at display time. PAED gets bands: under 10 none, 10–12
  possible, over 12 likely. Research cohort filters cover the raw RCRI,
  Apfel, STOP-BANG, POVOC, COLDS and PAED counts.
- **Bulgarian names**:
  - for every premedication, intraoperative drug, infusion and inhalational
    agent, and display names for fluids;
  - one switch per catalogue in the clinical preferences (records keep the
    catalogue name);
  - `server-messages`, a Bulgarian table for the API's messages;
  - the event log, medication warnings, local anaesthetic baricity and the
    vital abbreviations (АН / СЧ / ДЧ / Темп.) in the reader's language;
  - Алдрет in Bulgarian terms.
- **Infusions added**: midazolam, remimazolam, clonidine, thiopental,
  morphine, urapidil, methylene blue, tranexamic acid, potassium chloride,
  calcium gluconate and chloride, sodium bicarbonate, hydrocortisone,
  pantoprazole and somatostatin. Also epidural fentanyl, plain Ringer's
  solution and mannitol 20 %.
- **Clinical rule sets v3** (adult 267 rules, paediatric 367).
  - **Drug groups:** drugs are regrouped by their primary use.
  - **Adjuvants:** own intrathecal, epidural and perineural doses.
  - **Paediatric bands:** a suggestion, a range and pills for every band.
  - **Hidden for children:** some drugs are hidden for children only.
  - **Units:** amiodarone is given in mg/hr.
  - **v2 unchanged:** the fingerprinted v2 baselines are built from the
    catalogues as released (`release-1-2-0`).

### Changed

- **Apfel bands follow the PONV consensus** (Gan 2025): about 10, 20, 40, 60
  and 80 % for 0–4 factors, with 0 low, 1–2 medium and 3+ high. One factor
  read "Low (< 10 %)".
- **Case-summary chart**: each infusion, agent and fluid has its own row, as
  on the printed record. Gas and position keep one row each.

## [9.14.5] - 2026-10-11

## [9.14.5] - 2026-10-11

### Added

- **Adult and paediatric preoperative profiles**: a profile question can carry
  each population's own settings (`byMode`: on, required, order), and
  `preopProfileForMode` gives the profile as one population sees it. Every
  other preop helper works unchanged on the result; a profile from an older
  server (no `byMode`) is returned as it is.

## [9.14.4] - 2026-10-10

### Changed

- Released with the 9.14.4 security set. No change to Core itself.

## [9.14.3] - 2026-10-07

### Changed

- **SpO₂, EtCO₂ and low systolic pressure ask for a second look.** The
  intraoperative warning bands named blood pressure, heart rate and
  temperature only, so an SpO₂ of 70 or an EtCO₂ of 15 was charted without a
  word. They now warn below SpO₂ 80 %, below EtCO₂ 25 mmHg or above 60 mmHg,
  and below a systolic of 60 mmHg (bands set by the clinical lead). EtCO₂ is
  compared in mmHg whatever unit was typed. A warning still never blocks the
  save.

## [9.14.2] - 2026-10-06

### Fixed

- **Bulgarian descriptions for positions and airway grades.** On a Bulgarian
  screen the patient positions and the Mallampati, upper lip bite and
  Cormack-Lehane classes kept their English descriptions ("Flat on back",
  "Soft palate, uvula, fauces"). Each now has a Bulgarian one, served to the
  display layer only; the catalogue rows that seed the database and the option
  API are unchanged. Jackknife is named „Позиция на Краске (jackknife)“.

## [9.14.0] - 2026-10-04

### Added

- **Case readiness** (`@lospor/core/case-readiness`). `caseReadiness` turns
  the finalization rules into a list of items, each with its kind, whether it
  blocks or only warns, and where it is fixed (stage plus preop section or
  intraop/postop area), in the order the rules emit them. `omitPostop` checks
  only what can be fixed before the case ends. `readinessFromRefusal` reads a
  refused finalization's `blockers` into the same items, so a client shows the
  server's answer and its own check the same way.
- **Allergy against drug check** (`@lospor/core/allergy-drug-check`).
  `allergyRecords` reads the preop allergies, typed or accepted from the
  hospital system; `allergyConflicts` matches a drug against them as the same
  substance, the same class or a known cross-reaction, by ATC code first and by
  name (Bulgarian and English) otherwise. Families cover the beta-lactams and
  other antibiotic classes, NSAIDs, coxibs, pyrazolones, local anaesthetics,
  neuromuscular blockers, opioids, benzodiazepines, barbiturates, setrons, and
  fish for protamine. Cross-reactions: penicillins to cephalosporins and
  carbapenems, NSAIDs to pyrazolones and coxibs, between neuromuscular
  blockers, and ceftazidime with aztreonam. `uncheckedAllergies` lists the
  allergies the check cannot recognise, so a client can say they were not
  checked.
- **Acknowledgement on the dose.** Drug and infusion events carry an optional
  `allergyAck` (`{ allergy, level }[]`), kept through parsing, timetable
  edits and the chart projection.
- **A lookup can ask the hospital system and wait** (`ehr-import-transport`).
  `EhrImportLookup` gains `requested` (with the request id): the appliance has
  asked the hospital system over a watched folder and the answer comes later,
  which a client must not show as "the hospital holds nothing".
  `lookupEhrImport` takes `request` to ask and `requestId` to re-check without
  asking again.
- Finalization warns (never blocks) with `unacknowledged_allergy_conflict`
  when a dose on the chart clashes with a recorded allergy and carries no
  acknowledgement.

## [9.13.9] - 2026-10-04

### Changed

- **An imported age switches the clinical mode.** A paediatric age from the
  hospital system arriving at an adult case (or an adult age at a paediatric
  case) was held back until the clinician switched mode, but the review is
  built on the server from the saved mode, so switching in the form never
  released it and the age could not be added. The age is now offered like any
  other value. `applyEhrSelections` writes it in the shape its own mode reads
  and returns `modeChange`; the client runs its usual mode switch first (with
  the clearing it always does) and writes the import after it, so imported
  vitals are not wiped. With `allowModeChange: false` (no paediatric mode) the
  age is refused instead. An accepted `ageYears` is no longer read against a
  paediatric `ageValue` the case still holds.

## [9.13.8] - 2026-10-03

### Fixed

- **Every finalization refusal has its own message.** The shared classifier
  knew only some of the reasons finalization can give. A case not yet ended,
  a missing start time, chart entries after the case end and an unconfirmed
  infusion stop all came out as the generic "check all required fields",
  sending the clinician to the wrong forms. Each now has its own kind. An
  existing preoperative assessment with an unfinished section is
  `incomplete_preop`, no longer reported as a missing assessment.

## [9.13.6] - 2026-10-01

### Added

- **Shared finalization-error classification.** Web and PWA now consume one
  protocol-only classifier for structured finalization refusals, including
  demographics blockers and already-finalized conflicts, with a safe generic
  fallback for unknown server reasons.

## [9.13.5] - 2026-09-30

### Security

- **Refreshed the transitive brace-expansion dependency** to the patched
  release. This is a dependency-only patch; the clinical contract and runtime
  behavior are unchanged.

## [9.13.4] - 2026-09-30

### Fixed

- **Finalization uses the recorded clinical mode.** Shared case-readiness validation now evaluates pediatric preoperative demographics using the authoritative Case clinical mode, even when the persisted preoperative row does not repeat it.

## [9.13.3] - 2026-09-28

### Added

- **One medication list** (`@lospor/core/vocabulary/medications`, generated by
  lospor-api/scripts/generate-medication-catalog.mts): 7,688 products, the
  national NHIS register CL009 (6,901 rows, every pack code kept) plus the 787
  products it lacks from LOSPOR's earlier BDA list. ATC codes are checked
  against WHO ATC (Athena ATC 2026-02-01); 90 that were not WHO codes were
  dropped, and 31 CL009 products without an ATC code take the BDA code for the
  same product. Each row has a stable id (`cl009:<code>`, `bda:<hash>`) and,
  for CL009 rows, the national code a hospital system sends.
- **One search over it** (`@lospor/core/medications`): `searchMedications`
  (name, INN or ATC code; each product once however many packs),
  `medicationsWithAtc`, `medicationByNhisCode`, `medicationById`. The server,
  the phone offline and Status use the same search.

## [9.13.1] - 2026-09-28

### Added

- **A running item in the rows after now.** `runsOnAt` is the one rule: an
  item that has started, has not stopped and has no planned stop at or
  before a later row is still running there. `runningItemsByColumn` and
  `runningItemsAt` take `{ projectRunning: true }` for the live chart of a
  case not yet ended, and mark those rows `projected`, with the rate or
  settings in force by then (planned changes due by that row included).
  Never for a record, a summary or an ended case. A rate change for 15:55
  could otherwise only be entered as a second infusion of the same drug,
  which then counted alongside the first.

### Fixed

- **The import review in the clinician's language.** `describeEhrReviewItem`
  (`@lospor/core/ehr-import-display`) is what one review row says, moved from
  the two apps, which carried it word for word. It translates LOSPOR's own
  codes the hospital sends: sex, age unit, yes/no answers, Rh factor, group O
  as 0 in Bulgarian, and a medication's route. It dates a result by its day
  where it was taken (the device's zone unless given one), in the language's
  format, not by its UTC day, which put a sample drawn at 01:30 on the day
  before. The 1.4.13 appliance showed "MALE", "YEARS", "true" and "TOPICAL"
  under Bulgarian labels.

## [9.13.0] - 2026-09-28

### Added

- **One send order per case.** Every intraoperative change is recorded in
  one per-case order and sent strictly in it; a pass stops at the first
  change that cannot go now, so nothing overtakes anything. A deletion used
  to be sent before the entry it deleted, was refused as "not found", and
  the entry came back. A change to an entry that never left the device is
  made to it there: a deletion cancels it, an edit becomes its content.
- **Save state per item** (`intraop-save-state`): queued, sending or
  refused, for every drawn item from its events; totals are marked
  provisional while part of them is unsaved. Display only.
- **Questions the timeline asks** (`intraop-attention`): stops entered ahead
  of their time whose time came (stopped / still running) and entries after
  the end (happened / did not happen), with the exact operations each answer
  writes and the line to show, in English and Bulgarian. Shared scenarios
  (`intraop-attention-scenarios`) that both apps test against.
- **A server-corrected clock** for "now" (`createServerClock`,
  `X-LOSPOR-Server-Time`). Only "now" is corrected, never an entered time.
- `test:timezones`: the suite under UTC, GMT+1, Sofia and New York.

### Fixed

- Rate and gas setting changes dated after now were dropped from the chart;
  they are drawn as planned and applied to nothing.
- Printed rows were labelled from the unrounded start, up to 4 minutes off;
  doses are printed at their own minute in the case's time zone.
- A planned stop moved to the end was not one Resume offered back.
- An event queued during a slow send could be overwritten.

### Fixed (test coverage review)

- A refused edit or deletion is listed with what it was and why
  (`intraopRefusedEntry`), in the screen's language, for both apps. It
  showed a raw id.
- `sameIntraopSaveState`: the apps re-render only when the save state shown
  changes. Re-rendering on every autosave report stopped the PWA's intraop
  screen on opening a case.
- `intraopResumeWindow`: one resume rule for both apps, read on the
  server-corrected clock, with its closing time in the case's zone.

### Tests

- The web chart's gas, position, phase and clinical-event lanes and bars
  drawn new; stops dated ahead for fluids, agents and gas; the case-bounds
  timeline rules; End case stops for agents and gas.
- The queue's refusals: 412 and 400 dropped and listed, never resent; a 409
  retried once with the server's revision; a 401 stops with everything still
  queued, in order.

### Included from 9.12.3 (never released on its own)

#### Fixed

- **Infusion totals count the time an infusion actually ran.** Totals were
  counted in whole five-minute columns with both ends rounded up, so a
  22-minute remifentanil infusion was totalled as 30 minutes (+36%). Infusion
  bars now carry their real start, stop and rate-change instants and totals use
  them. A chart saved before this release gets its instants back from its event
  log when read (`withInfusionInstants`); nothing stored is rewritten.
- **A per-kg infusion with no weight is no longer totalled on 1 kg.** The total
  is given per kilogram ("2.5 mcg/kg", `weightMissing`) instead.
- **mg and mcg are converted before they are added.** A custom infusion whose
  rate changed from mg/hr to mcg/kg/min added the two numbers unconverted.
  Units that cannot be converted (mL, IU) are totalled apart (`others`,
  `formatInfusionTotal`: "2 mL + 0.5 mg").
- **The default weight basis is the catalogue's.** A hand-kept table disagreed
  with the catalogue for eight per-kg drugs (dexmedetomidine, phenylephrine,
  dopamine, dobutamine, heparin, bivalirudin, argatroban, aminophylline).

#### Added

- **The weight basis is recorded on the infusion.** `infusion_start` carries
  `calculationBasis` (from `infusionCalculationBasis`), the bar keeps it, and
  totals use it before any library: a library edited later does not change
  what an infusion was given on. The weight itself is always the case's
  current one, so a corrected weight still corrects the total.
- **Per-m² infusions** are multiplied by the body surface area
  (`bodySurfaceAreaM2`), or given per m² without one.
- **A total says when the other weight had to be used** (`basisFallback`):
  "540 mg (TBW)" for a drug dosed on ideal weight in a case with no height.

## [9.12.1] - 2026-09-26

### Fixed

- **A case charted retrospectively could end itself as it was opened.** The
  48-hour automatic end counted from the case start only, so a case entered
  days later, with a start typed days back, ended the moment it was read. It
  now also needs 48 hours without anything saved to the record: only an
  abandoned case ends.

## [9.12.0] - 2026-09-26

### Changed

- **One timeline, read the same way everywhere.** The intraoperative chart is
  the saved event log read at "now", or at the case end once the case has
  ended. A running item ends in the row "now" falls in, never one row beyond
  it (which also counted five minutes too many into infusion totals). Items
  continued postoperatively stop growing at the case end, and every total is
  capped there, however late the chart is read.
- **Entries are timed by the row they are made in.** In the row "now" falls in,
  the exact minute; in any other row, the start of that row. A stop entered in
  the 21:30 row records 21:30, not the moment the button was pressed.
- **Several volatile agents may run at once.** Events carry an explicit
  marker; a case saved before 9.12.0 keeps its old one-agent meaning.
- **Premedication doses follow the route.** Every drug has its own dose,
  range and step for each route (steps only 0.1, 1, 10 or 50; every range
  starts at 0). Adult ketamine
  is recorded as the calculated mg; home medicines start empty. Buprenorphine
  SC, promethazine IV and the fentanyl and buprenorphine patches are removed;
  ranitidine is retired everywhere.
- **Children's intranasal dexmedetomidine is capped at 100 µg**, the new adult
  maximum, keeping the rule that a child's cap never exceeds the adult dose.

### Added

- **Timeline rules shared by every app and the server** (`intraop-commands`):
  a stop before its start, a change or stop of something not running, a stop
  placed before a later change, and a vital in the future are refused;
  restarting is allowed and other entries may be planned for a future time.
  Only problems an edit introduces count, so older records stay editable.
  Deleting a start deletes its changes and its stop.
- **Planned entries.** An entry dated after now is drawn as a marker and
  counts for nothing until its time comes; a planned stop marks the running
  bar. Nothing may remain after the case end: finalisation refuses it.
- **Chart edits as events** (`intraop-timetable-edit`): every drawn item names
  the events it came from, and an edit of a chart becomes exactly the event
  additions, updates and removals it means.
- **End case and Resume support**: the running items at the end, the entries
  after it, stops marked as made at End case, and the 48-hour automatic end
  (at the last recorded entry, only for a case no screen has open).
- **Autofill limits**: never the future or past the end, at most 30 minutes
  back, auto-filled vitals marked, and a pause after 60 minutes without a
  manual entry.
- `projectLabDraws` places lab draws in chart rows; `isServingFallback` tells
  a loading option library apart from one serving cached or bundled data.

## [9.11.4] - 2026-09-25

### Fixed

- **A background save could put back a value the clinician had already
  changed.** The save made after an edit and the periodic background sync
  could both pick up the same queued change and send it twice. The second
  copy was refused as out of date, sent again on the newer version, and
  overwrote whatever had been saved in between: the screen showed the new
  value while the server kept the old one. A queued change is now sent by one
  flush at a time, and an edit queued while a save is on its way is kept and
  sent on the version that save produced, never cleared or overwritten by it.
  Released with API, Web and Mobile 9.11.4, whose version Core now shares.

## [9.11.0] - 2026-09-24

### Added

- **Shared rendering rules for the preoperative profile.** A profile question
  now carries its form section, catalogue sub-heading and parent. Pure helpers
  decide what a section draws (operator order, adult or pediatric population,
  follow-ups only under a Yes), whether a baseline control is shown, and
  whether a risk score can be computed when one of its inputs is switched
  off. The baseline question to form field map lives here, so API, Web and
  PWA share one copy.
- **Coded research filters.** `preopAnswers` (a question and the answer
  states), `intraopAtcCodes` (drugs given during the operation) and
  `ehrImported` (cases where the clinician accepted data imported from the
  hospital system). ATC filters match by prefix, so a class such as N02A
  selects every drug under it. `supportedFilters.ehrImported` is advertised
  only on an appliance.

### Changed

- **One preoperative profile, changed in place.** Profile versions, case
  pins and profile adoption are gone from the contract.

## [9.10.4] - 2026-09-23

### Added

- **Shared preoperative assessment contract.** Core now publishes the bundled
  question catalog, answer options, versioned profiles, relational answers,
  deterministic suggestions, and research/OMOP export metadata used by the
  Hospital 1.4.7 preoperative redesign.

## [9.10.1] - 2026-09-16

### Fixed

- **Intraoperative vital safety and continuity.** BIS, TOF ratio and SpO2 keep
  genuine device-scale bounds, while unusual BP, heart rate and temperature
  readings remain chartable with non-blocking warnings. Partial observations
  preserve the latest known value for fields that were not re-measured, and
  event summaries include temperature, BIS, TOF and CVP.

## [9.10.0] - 2026-09-15

### Added

- **Research concepts for intraoperative fluids (`intraopFluidConcept`).** A
  hand-checked table (Athena RxNorm 20260601, RxNorm Extension, SNOMED) gives
  every catalogue fluid its clinical drug at the strength the bag carries --
  saline 0.225% to 20%, HES 6% and 10%, mannitol 10% and 15%, albumin, gelatin,
  Hartmann's, Plasma-Lyte, Ringer's acetate, the dextrose mixes, lipid 20% --
  since their ATC codes are shared (B05BB01) or map wrongly (B05AX01). Blood
  products return a Device-domain product and its transfusion procedure; cell
  salvage the autotransfusion procedure. SNOMED as concept numbers only.
- **Premedication as a coded drug (`@lospor/core/premedication`).** Each
  premedication drug carries its WHO ATC code (`PREMED_ATC_CODES`, checked
  against Athena ATC 2026-02-01; gabapentin and pregabalin under their current
  N02BF codes; "Insulin" and sodium citrate deliberately uncoded).
  `parsePremedicationEntries` reads the entries the pickers write back into drug,
  ATC code, dose, unit and route; the phases are "The day before" (D-1) and
  "Morning before surgery" (D), with `premedicationDate` for dating them and
  `premedicationPhaseOf` reading the "evening" earlier records used.
- **Exact procedures (`@lospor/core/procedure-codes`).** A procedure chosen
  from the search is now its group alone (system `LOSPOR_PROCEDURE_GROUP`,
  code = the group). It used to carry the example code the search matched,
  which was nearly always the group's first: every cholecystectomy was saved
  as 0FB40ZZ, an open partial excision. `exactProcedureTag` records the
  operation a clinician picks inside the group (system `ICD-10-PCS`), and
  `filterProcedureCodes` lists a group's operations, reading "laparoscopic",
  "лапароскопска" and similar as ICD-10-PCS's "percutaneous endoscopic".
  `CanonicalSearchTag` gains `group`, `domain` and `description`.
- **Imported procedures keep their coding when refined.** `EhrTagValue` keeps a
  procedure's `group`, `sourceVocabulary` ("KSMP"), `description` and
  `suggestedCodes` (the ICD-10-PCS operations a crosswalk reached).
  `chooseExactOperation` stores the hospital's code, system and wording under
  `imported` instead of discarding them, `backToProcedureGroup` restores them,
  and `filterProcedureCodes` lists suggested operations first, marked.
- **Exact operations offline (`@lospor/core/vocabulary/procedure-codes`).** All
  82,121 ICD-10-PCS operations, loaded separately from the group search, so a
  clinician can choose the exact operation with no network.
  `procedureCodeRowsForGroup` returns the same rows the online list does.
- **The planned-procedure line names the exact operation.** `plannedProcedureText`
  writes "Cholecystectomy: Resection of Gallbladder, Percutaneous Endoscopic
  Approach [0FT44ZZ]" for a chosen operation and the label otherwise; the
  canonical preop payload and case patch use it, so the record and the printed
  sheet show what is planned.
- **`NOTICE.md`** names the owners of the bundled reference data (LOINC with
  its required copyright notice, ICD-10 and the NHIS Bulgarian titles, PRCCSR,
  ICD-10-PCS, КСМП and the GEM crosswalk, ATC).
- **BUCCAL and ENTERAL administration routes.** "Buccal" was offered for
  premedication but unknown to the route vocabulary, so it was dropped when a
  profile was canonicalized; midazolam premedication now offers it. ENTERAL is
  a drug given down a feeding tube. Both are also targets for NHIS routes on
  EHR import.
- **Bulgarian search words for procedure groups** in the offline vocabulary,
  from the КСМП names that crosswalk to each group.

## [9.9.2] - 2026-09-07

### Added

- **`preopReadyForAllocation`**, the single definition of when a case has
  enough preoperative record to be scheduled. The web and mobile dashboards
  each had their own, and they disagreed in both directions — web required a
  diagnosis and ignored age and sex, mobile did the reverse — so the same case
  read as ready to allocate on one client and not on the other. This is the
  union of the two, which is the only merge that makes neither client more
  permissive than it already was: diagnosis, planned procedure, ASA grade, age
  and sex. A sex of `UNKNOWN` counts as not recorded, since it is a truthy
  string meaning nobody has answered yet rather than an answer.

  It is a product rule rather than a clinical safety one — nothing is blocked
  by it, only a dashboard label and which screen a card opens — so it lives in
  one place where changing the answer is a single edit.

## [9.9.1] - 2026-09-07

### Fixed

- Removed unused imports left over from the 9.9.0 `platform-drafts` split
  (`DRUG_CATALOG`, `clinicalRuleKey`, `ClinicalRuleSeed` in `adult.ts`;
  `clinicalRuleKey`, `ClinicalRulePayload` in `pediatric.ts`), found by
  running `eslint --max-warnings 0` for the first time against this repo.
  No behavioral change.

## [9.9.0] - 2026-09-07

### Added

- **`caseIsWritable`**, moved here from the web app. The case endpoints return
  a `capabilities` object per reader because a case's creator and its current
  assignee stop being the same person once it has been handed off; web
  already read `capabilities.canWrite` correctly, mobile derived edit
  permission from `status !== "COMPLETE"` alone and had the identical gap.
  Shared so both clients fail closed the same way: anything other than an
  explicit `canWrite: true` is read-only, including a missing field.
- **`strictFiniteNumber`** — a value as a finite number only when the entire
  input is numeric text. `parseFloat` stops at the first character that
  breaks the pattern and returns whatever it already read, so `"70kg"`
  silently became `70`; this is the same rule `labs.ts`'s `parseLabValue`
  already documents for lab results, for callers that need a strict number
  rather than labs' further choice to keep non-numeric text as a real result.
- **`dashboard-date-scope`** — one Europe/Sofia calendar-day/month definition
  (`isSameCalendarDay`, `isSameCalendarMonth`, `calendarDayKey`,
  `calendarMonthKey`). Web computed "today"/"this month" in whatever
  timezone the server process happened to be running in and mobile computed
  it in the phone's own local timezone; near local midnight the two
  disagreed about which day a case fell on. There is no per-institution
  timezone setting yet, and this is a Bulgarian register, so this is the one
  zone both the server and every client now resolve the boundary in.
- **`case-close-window`** exports `PENDING_CLOSE_WINDOW_MS` as its own
  30-minute constant, no longer an alias of `intraop-engine`'s
  `INTRAOP_RESUME_WINDOW_MS` — two different policies (finishing a case you
  stepped away from mid-intraop, versus the grace period after review
  begins) that happened to agree on the number. `pendingCloseState` now also
  clamps its result to the window's own length, so a skewed or
  future-looking `awaitingReviewAt` can no longer report a longer countdown
  than the policy actually grants.
- **`CaseDetailDto.awaitingReviewAt`** — the server timestamp the
  pending-close countdown anchors to, now carried on the shared case-detail
  type so every client reads the same field.
- **`clinical-display`** exports `summaryLaneDomain` (renamed from a private
  `summarySegmentDomain`) and a new `resolveIntraopEventLabel`, so
  `PrintTimetable`'s own SVG-drawn labels — it never builds a
  `SummaryTimetableModel` — resolve agent/infusion/fluid/position/event codes
  from the same one place `localizeSummaryTimetableModel` does, instead of a
  second mapping that could drift from it.

### Fixed

- **`clampSelectorPage`** no longer returns `NaN` for a non-finite `page`
  argument (a bad `parseInt`, `Infinity`) — it clamps to a real page instead,
  the same way it already clamped an out-of-range one.

### Changed

- **`platform-clinical-drafts`** split into `platform-drafts/{adult,pediatric,types}`
  — one file mixing every clinical mode's draft shape had stopped being
  reviewable as a whole, the same reasoning behind this cycle's OMOP mapper
  split in `lospor-api`.

## [9.8.1] - 2026-09-06

### Added

- **`clinical-provenance`** — the six fields a recorded dose carries to say
  which clinical rule and which preset produced its number, and the two
  operations on them.

  Both apps write these and both were spelling them out by hand: nine call
  sites across the web and mobile timetables, plus five more inside this
  package. A seventh field added to that arrangement gets carried at eight
  sites and forgotten at the ninth, and the loss is silent — the dose still
  records, it just stops saying where it came from.

  `provenanceFromRule` mints it when the rule engine has just sized a dose,
  dropping a half-recorded preset rather than storing an id with no version:
  a preset reference that cannot be resolved is worse than none, because it
  reads as an answer. `carryProvenance` copies it forward when an entry is
  duplicated or logged, unchanged — the rule that applied *then* is the fact
  being recorded, not whichever rule applies now.

## [9.8.0] - 2026-09-06

### Added

- **A date of birth as an age source.** `ehrAgeProposal` takes `birthDate`
  and resolves it through `ageOn`, so the calendar arithmetic that has always
  served ЕГН now serves a FHIR birth date too. Precedence is ЕГН, then birth
  date, then reported: both exact sources name the day somebody was born and
  stay true whenever they are read, where a reported age was written at a
  moment that has passed.

  The appliance had been converting the date itself, dividing days by 30.4375
  and 365.25 and passing the result in as a *reported* age. Measured against
  calendar arithmetic on ordinary cases, five of six disagreed — a
  two-month-old at one month, and a patient on their eighteenth birthday at
  seventeen, which is the boundary the paediatric mode check sits on. The same
  patient got two different ages depending on which identifier the site used.

- **`unreadSources` on an import offer.** The groups a transport could not
  read, named as a clinician names them — labs, diagnoses, allergies,
  medications, procedures — never as a FHIR resource type. A pull succeeds
  when only part of it failed, which is right; succeeding quietly is what
  turns a refused allergy fetch into a patient who appears to have no
  allergies. An unrecognised group is dropped rather than shown, and an
  appliance older than the field sends nothing, which reads as no warning.

- **`identityUnverified` on an import offer**, for a patient matched on the
  record number alone because the site has not yet said which of its
  numberings a record number belongs to.

## [9.7.1] - 2026-09-03

### Added

- **The seven arterial blood gas LOINC codes.** A blood gas arrives as one
  Observation whose *components* carry pH, PaCO₂, PaO₂, bicarbonate, base
  excess, saturation and lactate. Without these the components resolved to bare
  numbers — `2744-1` and the rest — so every panel landed as unrecognised tests
  for a site to map by hand, at every site. Each code names arterial blood in
  its Athena concept name, which is what makes them safe to ship: a venous pCO₂
  is a different code and a different reading of the same patient.

- **A check that every shipped mapping names a test that exists.** Eight of the
  original twenty-four did not, and nothing noticed, because the table is a
  plain record and a wrong value is still a string. A code resolving to a name
  nothing recognises is worse than a missing one: the result is treated as
  unmappable, and the site is asked to map a code we already shipped.

## [9.7.0] - 2026-09-03

### Added

- **Working out which of our tests a hospital's result is.** A haemoglobin
  arrives as LOINC `718-7`, as a local `HGB`, or as `ХГБ`, and which of those a
  given hospital sends is a property of their laboratory system rather than of
  any specification. Resolution runs site mapping, then a deliberately partial
  shipped LOINC table, then the hospital's own label — and a result nobody can
  place is still imported under that label, because dropping a result we cannot
  name loses clinical data silently, and silently is the part that matters.

  Every shipped LOINC code was checked against the Athena vocabulary. Eight of
  the first twenty-four pointed at field names that do not exist, and one
  labelled `5902-2` as "PT / INR" when it is prothrombin time alone.

- **Conversion into the unit our fields actually use**, wired into the import
  path. `convertLabValue` had no callers at all, so a haemoglobin of 8.9 g/dL
  was written into a g/L field as 8.9 — an emergency transfusion, on a normal
  patient, with nothing marking it wrong.

  The table went from ten tests to forty-odd, from the AMA Manual of Style's SI
  conversion factors, with unit spellings from UCUM because that is what FHIR
  puts in `Quantity.code`: `mm[Hg]`, `10*9/L`, `ug/L`. Three would change a
  decision — a PaCO₂ of 5.3 kPa is a normal 40 mmHg, troponin in ng/mL is a
  thousandfold from ng/L, albumin in g/dL a tenfold from g/L. And mEq/L is
  mmol/L only for a monovalent ion; for calcium and magnesium it is half.

  HbA1c and D-dimer are deliberately left unconvertible, with the reasons
  recorded: NGSP and IFCC are related by an affine expression a factor cannot
  state, and a D-dimer's fibrinogen-equivalent and D-dimer units differ about
  twofold in a way the unit string frequently does not record.

### Changed

- **A lab result is identified by its value as well as its test and draw time.**
  A hospital can call one test by several of its own codes, and both can be
  drawn at the same moment; keyed on test and time alone the two collided, and
  the staging table's uniqueness silently dropped one of them.

- **An import from a long admission is bounded.** A fortnight of six-hourly
  haemoglobins produced three hundred staged rows and three hundred rows on
  screen — "collapses behind a count" described the display and nothing enforced
  it. The current result and three priors are kept per test, and the number
  discarded is reported rather than dropped quietly.

- **Tests we do not record are shown but never written.** An intensive-care
  panel of eighty analytes was pre-ticked, because the case held nothing for
  them and each read as new information. They are now refused: there is nothing
  to read them against and no concept to export them as. That is deliberately
  not the same as an unmapped code, which is one of our tests under a name we
  have not been told about yet.

- **A unit we cannot convert is refused rather than merely unticked**, which is
  where it differs from an undated result: there the value is right and only its
  age is unknown, so a clinician who can vouch for it may take it.

- `EhrLabValue` carries `reportedTest`, `reportedValue` and `reportedUnit`, so a
  screen can show "89 g/L, reported 8.9 g/dL · from ХГБ". A clinician who sees
  both can catch a wrong mapping; one who sees only 89 has to trust it.

## [9.4.0] - 2026-08-29

### Added

- `readBlockedSaveIssue` recognises four age and mode refusals as save blockers:
  `PEDIATRIC_MODE_REQUIRED`, `ADULT_MODE_REQUIRED`, `PEDIATRIC_AGE_REQUIRED`
  and `INVALID_PEDIATRIC_AGE`. Each carries `blockedKeys` derived from its code,
  so the existing per-field quarantine handles them unchanged: a save that also
  altered the weight still saves the weight and blocks only the age/mode
  cluster. Their `reason` is the code itself, because callers switch on it to
  choose their wording and the PII reasons would tell a clinician that the
  patient's age contains identifying information.

  Previously only `PII_BLOCKED` was recognised, so these fell through as
  ordinary failures: the outbox re-stored the patch, a pending record then
  existed, and the autosave manager relabelled the result `queued`. A refusal
  the server would repeat every time was shown to the clinician as a network
  problem and replayed unchanged indefinitely.

  `PEDIATRIC_MODE_DISABLED` and `PEDIATRIC_CLIENT_UPDATE_REQUIRED` are
  deliberately not included. They stop being true without the clinician editing
  anything, so they remain retryable.

### Compatibility

- Additive. Nothing that previously classified as blocked changes behaviour, and
  the four codes were previously unrecognised rather than handled differently.
  A client on an older core continues to work; it simply keeps treating these
  refusals as ordinary failures.

## [9.3.1] - 2026-08-24

### Fixed

- An offline event save (thrown fetch while unreachable) was counted into the
  same failure tally as a genuine server rejection, so a client offline for a
  moment saw "save failed" for an event that was in fact still queued and
  would replay once reconnected. It is now reported as queued.

## [9.3.0] - 2026-08-23

### Added

- Exact identity, count, uniqueness and publication-readiness tests for the
  canonical adult-v2 and pediatric-v2 factories consumed by release
  provisioners. Persistence and release attribution remain API responsibilities.
- `AccountKind` (`CLINICAL | RESEARCH_ONLY`) and Bulgarian-default
  `PreferredLocale` (`bg | en`) contracts, including lossless helpers for the
  canonical `preferences.ui.locale` JSON path.
- Exact deployment-aware Terms and Privacy descriptors, acceptance records,
  bilingual manifest selection, and acceptance validation with deliberately no
  locale fallback.
- Login/registration/session contracts carrying account kind, explicit locale,
  and exact legal evidence.
- `CaseDetailDto.createdById` and explicit case capability flags, separating
  immutable creator from current assignee.
- Research grant flags for aggregate query, case inspection, CSV/JSON export,
  OMOP export, and cohort sharing, plus stable pseudonymous research-case IDs
  and the eight-hour self-authorization contract.
- Exact clinical-ruleset publication evidence containing canonical before and
  after JSON, a complete added/removed/changed diff, hashes, confirmer, reason,
  and timestamp.

### Breaking

- Registration requires an institution and exact Terms plus Privacy acceptance
  and no longer returns a pending-approval state.
- Session user and case-detail contracts gain required identity/authorship
  fields; consumers must upgrade with the API release.

## [9.2.0] - 2026-08-18

### Changed

- **The case contract can say a risk criterion was never asked.** The
  tri-state work in 1.0.0 made twelve clinical question columns nullable, so
  "not asked" stopped being indistinguishable from a recorded "no".
  `CaseDetailDto` did not follow: it still typed every one of them as
  `boolean`. A null therefore arrived through this contract typed as a
  boolean, and every consumer read an unasked criterion as answered.

  Nothing crashed — runtime nulls are still nulls — but the type system
  asserted the opposite of what the database had just been changed to record,
  in the one place both apps trust.

  `emergencySurgery` and `highRiskSurgery` stay binary, deliberately: not
  emergent means elective, and that is a property of the operation rather than
  a question put to anyone.

  **Breaking for consumers** that assumed non-null. That is the point.

- **`FORCE_UPDATE_HEADER` is now `OVERRIDE_CONFLICT_HEADER`**, naming
  `x-lospor-override-conflict` rather than `x-lospor-force-update`. The old
  name read like a retry hint, and the API treated it as one: it skipped the
  conflict response and left no record that a colleague's edits had been
  replaced. The API records every override that actually discards something
  and no longer answers to the old header.

  Nothing imported the constant, so no client changes with it.
## [9.1.1] - 2026-08-17

### Changed

- Version alignment only, no source change. Ships with the API fix for
  clinical questions answered "not asked" being rejected at the API boundary.

## [9.1.0] - 2026-08-16

### Changed

- Version alignment only. No source change: this release exists so core, api,
  web, mobile and docs carry one number again after the OMOP export and
  three-state clinical question work, rather than drifting a patch apart.

  `v9.0.1` could not be reused for that purpose — it was already tagged and
  pushed on web and mobile, and a tag that stops meaning one commit is worse
  than a version that skips a number.

  Consumers on 9.0.1 are unaffected and need not move.

## [9.0.1] - 2026-08-12

### Security

- nanoid moved from 3.3.16 to 3.3.18, clearing GHSA-2v37-7h3g-55p8: a custom
  generator asked for size zero loops forever.

  Test tooling only — it reaches here through postcss, through vitest. core has
  no production dependencies, so no consumer of this package ever installed it:
  npm does not install a dependency's devDependencies. The one place it mattered
  is the hospital appliance, which vendors this repository whole and installs
  the toolchain in order to build and test it.

  No behavioural change. Consumers on 9.0.0 are unaffected and need not move.

## [9.0.0] - 2026-08-11

### Breaking

- `ResearchMetadata` gains a required `supportedBenchmarkMetrics`. Every producer
  must now state which metrics benchmarking can actually plot, rather than
  leaving a client to infer it from `supportedMetrics`.

  Required rather than optional on purpose. The defect this fixes was a client
  building its benchmark picker from the only list it had — all fourteen — and
  offering nine options that return an empty chart. An empty chart is
  indistinguishable from "no patients matched" and from "suppressed for small
  cell size", so a researcher reads a missing feature as a finding about the
  data. An optional field would let a producer omit it and reintroduce exactly
  that, which is why it is not optional.

### Added

- `RESEARCH_BENCHMARK_METRIC_IDS` and `ResearchBenchmarkMetricId` — the five
  metrics benchmarking has evaluators for, constrained at compile time to be a
  subset of `RESEARCH_METRIC_IDS`. Aggregates genuinely support all fourteen;
  the two lists exist to be different, and the difference is now stated.
- `selectApplicablePediatricDrugProfile`, `selectApplicablePediatricFluidProfile`
  and `selectApplicablePediatricInfusionProfile` — "exactly one applicable
  profile, or none" as a rule with one home, returning the count and a conflict
  flag instead of silently taking the first match.
- `visiblePediatricInfusionRoutes` — decides once which routes an infusion may
  be offered by, so a withdrawn default route cannot remove a drug that still
  has a usable one.
- `@lospor/core/option-surface` — one reader for the option library's drug
  metadata, replacing three conventions that disagreed at the edges.
- `columnForWallClock` moved into the timetable module with its tests.
- A guard over the shipped paediatric ruleset: 181 drugs checked for overlapping
  age and weight bands.

### Fixed

- **The option overlays took the first of two overlapping paediatric bands.**
  When two approved bands both claimed a child, the overlays merged whichever
  sorted first and presented its dose as settled. They now report a conflict and
  merge nothing, so the ambiguity reaches the clinician instead of being
  resolved by sort order. Reverting this fails 5 tests, leaking 2,328 fields on
  the drug path and 2,724 on the infusion path.

## [8.5.0] - 2026-08-07

### Fixed

- **Background sync could stop for the rest of a session.** `createSingleFlightPoller`
  re-armed only inside the in-flight poll's `.finally()`, and `trigger()` returned
  the pending promise while one was running. A single request that never settled
  therefore left the poller permanently asleep — queued clinical work sat until
  the clinician pressed sync by hand, and returning to the foreground did not
  help, because that received the same stuck promise.

  Polls now run under a watchdog (three intervals, or 30s, whichever is longer).
  An overrunning poll is abandoned so the loop always re-arms, and a run that
  finishes after being abandoned cannot clear a newer one.

## [8.4.0] - 2026-08-06

### Added

- `@lospor/core/vocabulary` — the offline clinical vocabulary: 16,175 ICD-10
  codes with Bulgarian and English labels, and 330 procedure groups reduced from
  82,121 PCS rows. Generated from the database and `pcs.json`, stamped with a
  version, and expanded lazily so the phone never parses it at startup. Each
  procedure group carries the vocabulary of every code within it, so a group
  stays reachable by the wording of the codes the reduction drops — without that,
  "resection" stopped finding Gastrectomy.
- ICD-10 ranking in `@lospor/core/search`: `searchIcd10`, `selectIcd10Candidates`,
  `mergeIcd10Results`, `formatIcd10Result`, `isIcd10CodeLikeQuery`. Moved from the
  API so the server, the web app and the offline mobile copy cannot disagree
  about which diagnosis a query returns. Parity with the live database is
  verified, not assumed.
- Procedure ranking (`searchProcedures`, `PROCEDURE_COMMON_GROUPS`) for the same
  reason.
- `CanonicalSearchTag.vocabularyVersion`, set only on tags chosen from the
  offline copy. `PreopDiagnosis.code` is a plain string with no foreign key, so a
  code from a stale bundle is stored silently rather than rejected; the stamp is
  what makes such a case findable afterwards.

### Fixed

- Procedure results are ordered by score and then by group name. Ties previously
  fell out of whatever order the rows arrived in, so the full PCS table and the
  reduced offline copy listed the same groups differently — the clinician saw a
  different first suggestion depending on the network.

## [8.3.2] - 2026-08-06

### Added

- Weight-based paediatric premedication dosing (`pediatric-premedication.ts`).
  The premedication catalogue holds fixed adult amounts — midazolam 7.5 mg,
  paracetamol 1 g — with no weight or age term anywhere in the type. Mobile
  handled that by offering a child nothing at all; web offered the adult numbers
  unchanged. This resolves a starting dose from the child's own weight and age
  for 19 drugs, capped at the adult dose and rounded to a giveable increment.
  It never falls back to the adult amount: a drug with no paediatric rule is
  reported as manual entry, and a request with no weight recorded asks for one
  rather than dosing on an assumption.
- Drugs that should not be given to a child are withheld with the reason rather
  than silently dropped — codeine at any paediatric age, aspirin under 16,
  tramadol under 12, ibuprofen under 3 months.
- Intranasal dexmedetomidine, 4 mcg/kg capped at 200 mcg, new to the
  premedication catalogue. Intranasal only; the intravenous product is an
  intraoperative infusion and already lives in that catalogue.
- `pediatric-premedication-library.ts` rebuilds a whole premedication library
  for one child. It lives here rather than in either client because both render
  the same list for the same patient, and two implementations would eventually
  disagree about a dose.

### Fixed

- A haematocrit printed as a fraction is converted to a percentage. Analysers
  commonly report it as `0.41`, sometimes unlabelled and sometimes labelled `%`
  regardless; the latter passed as already-canonical and was offered pre-ticked.
  This is a magnitude test, which this module otherwise refuses to do, so it is
  confined to the one analyte where the two scales cannot overlap — haematocrit
  is 0.10–0.75 as a fraction and 10–75 as a percentage. It is deliberately not
  applied to the other percentage tests: reticulocytes are normal at 0.5–2.5%
  and eosinophils at 1–6%, where scaling a sub-1 result would invent pathology.

### Fixed

- An unassessed Aldrete score is no longer a score of zero. `aldreteTotal`
  counted a missing component as zero, so one recorded subscore produced a total
  as though the other four had been assessed and found absent. That is not a
  cautious default: zero on every component describes a patient who is
  unresponsive, apnoeic and shut down — the labels are "no movement", "apnoeic",
  "BP more than 50% from baseline". A patient nobody had assessed was documented
  with the worst score the scale can express, and it reached the research export
  as fact. A genuine zero is still recorded as zero; "not assessed" and
  "assessed as zero" are different statements and now have different values.
- `canonicalizePostopPatch` did the same from the other side, computing a total
  as soon as any one component appeared. It now waits for all five, and clears a
  stale total when a save leaves the set incomplete.
- Finalisation no longer accepts a preoperative record that merely exists.
  Existence was the only test, so a draft with nothing but an id could be
  finalised through the API while every client refused to. It now runs the
  section-completion validator, which reduces to the five genuinely required
  sections because the optional ones report `"optional"` rather than `"empty"`.
  A partial Aldrete is refused too.

### Added

- `isAldreteComplete`, for asking the question directly rather than inferring it
  from a total.
- `NO_INSTITUTION_ID` and `canHaveHeadOfDepartment` in `account.ts`. Web and
  mobile both need to know which institution means "none" — the settings menus
  must not offer "Leave" to somebody already there, and registration has to be
  able to steer people to it. The API re-exports these rather than keeping its
  own copy, so the string exists once instead of three times.
- The clinical issue code `incomplete_preop`.

### Changed

- **Breaking:** `aldreteTotal` now returns `number | null` rather than `number`.
  Callers that render it must handle the null — showing "—" rather than a total
  the patient does not have.

## [8.2.1] - 2026-08-05

### Fixed

- A weight entered in tenths is now shown in tenths.
  `measurementDisplayValues` returned a precision of 0 from its canonical-unit
  branch whatever step it was given. That is right for an adult weight, which
  moves in whole kilograms, and wrong for a paediatric one, which moves in
  tenths: the mobile weight wheel rendered every value through `Math.round`, so
  1.0 to 1.4 all printed "1" and 1.5 to 2.4 all printed "2". Every value on the
  wheel was distinct and correct — only the labels collapsed, which reads as a
  broken control rather than a display bug. Precision now follows the step, via
  the new `precisionForStep`.
- This was not only paediatric: any adult range with a 0.5 kg step showed
  "5 5 6 6 7 7" for the same reason.

## [8.2.0] - 2026-08-05

Clinical safety fixes to dosing, lab conversion and ideal body weight.

### Fixed

- Paediatric quick-dose buttons are kept to doses the child in front of you
  could plausibly receive. Quick values are authored per drug, not per patient,
  and a band spans a 4 kg neonate and an 80 kg adolescent — so its buttons were
  sized for the largest child it covers. Across the platform ruleset, 78 of 82
  auto-dosing bands offered a one-tap value more than three times the calculated
  dose; a 3.5 kg neonate was offered 800 mg of sugammadex against a calculated
  7 mg. The slider, its maximum and manual entry are unchanged: this decides
  what is worth one tap, not what may be given. Paediatric only — adult ladders
  are authored for adults and several carry a legitimate dose far above the
  routine one, such as sugammadex 16 mg/kg for immediate reversal.
- A tall adolescent gets an ideal body weight again. The CDC growth reference
  ends at the median stature for twenty years — about 163 cm for a girl, 176 cm
  for a boy — and above that every weight-based dose silently stopped being
  suggested. Devine covers that range and the two overlap, so the hand-over
  happens where the growth reference runs out, which is also where the two
  methods agree most closely. A preterm infant, an unrecorded height, age or sex
  keeps its own reason, and the hand-over is gated on Devine's five-foot anchor
  so a small child is never given an adult formula.
- Devine no longer clamps its result at zero. Below five feet the estimate
  degrades with every centimetre and passes through zero around 102 cm, and the
  clamp presented that as an answer — a zero ideal weight, and a zero
  weight-based dose. It now declines below 140 cm, which keeps short adults
  dosing normally (43 kg at 150 cm) while refusing the part of the line that has
  collapsed (25 kg at 130 cm).
- Lab values imported from a report are converted once, from the unit the report
  printed, instead of being converted again downstream.

### Changed

- `PEDIATRIC_DRUG_DOSE` is retired for authoring. It was a second, independent
  way to state a paediatric dose — its own age bands, its own arithmetic — and
  no cover from the authoring scope guard, so a dose written in that format
  bypassed every per-kilogram, ceiling and age-band protection guarding drug
  profiles. No rule of the kind has ever been authored. Reading is unaffected
  and the runtime bundle keeps its `doseProfiles` field, so cached clients keep
  working.
- `resolveDrugSelectionSurface` takes an optional
  `clampQuickValuesToCalculatedDose`. Additive; existing callers are unchanged.

## [8.1.0] - 2026-08-04

Pediatric dosing is cleared for production.

### Changed

- `PEDIATRIC_PRODUCTION_READY` is now `true`. This is a clinical sign-off, not a
  deployment switch: it asserts the pediatric drug profiles have been reviewed
  as fit to calculate a dose for a real child. Production still additionally
  requires `PEDIATRIC_MODE_ENABLED=true`; either alone is not enough.

  Signed off against LOSPOR_PEDIATRICS v2 (335 rules): identical drug coverage to
  the adult ruleset — 181 bolus drugs, 48 infusions, 22 fluids — with three drugs
  withheld from children entirely, nine gated by age or weight, and no
  overlapping bands once age and weight are considered together.

### Fixed

- `PEDIATRIC_RULESET_VERSION` no longer says `draft`. It is stamped onto every
  pediatric dose as `clinicalRulesVersion`, so while it read
  `2026.07.29-draft.1` any dose recorded in production would have carried a
  draft as its permanent provenance. Now `2026.08.04-release.1`. No pediatric
  case existed in production at the time of the change, so no record refers to
  the draft value.

## [8.0.0] - 2026-08-04

First stable release. Adds pediatric clinical mode and the clinical-ruleset
engine that decides what a clinician is offered and how a dose is calculated.

### Added

- Pediatric clinical mode: age and weight bands matched on half-open intervals,
  McLaren/CDC ideal body weight alongside Devine, and a CDC growth reference.
- Clinical rulesets: rule kinds, payload validation, and the PLATFORM /
  INSTITUTION / USER hierarchy resolved into the rules that take effect.
- Drug selection surfaces for adult and pediatric profiles, carrying provenance
  (rule key, version, source ids) through to the recorded administration so a
  dose stays reproducible.
- Practical dose rounding, so a calculated dose lands on an amount that can
  actually be drawn up: 67.5 mg rounds to 70, not to an undosable 68. A rule's
  own `roundTo` is honoured only where it is coarser than the practical step.

### Changed

- `clinical-rules.ts` is now a barrel over focused modules in
  `./clinical-rules/`. The import path and all 75 exports are unchanged.

### Fixed

- Hidden options are marked rather than removed from option lists. Those lists
  are the lookup source for units, routes and concentrations, so deleting an
  entry left a drug already recorded on a case unresolvable and took it out of
  search. Pickers filter through `visibleClinicalOptions` instead.

## [7.3.0] - 2026-07-28

### Added

- Research export records now expose revision-manifest version, artifact expiry,
  and current download availability through the shared API/Browser contract.

### Changed

- Consumer documentation now includes the API and standalone Database Browser.

## [7.2.0] - 2026-07-27

### Added

- Action-specific research scope DTOs, protected cohort-count ranges, valid
  observation denominators, and binary complement suppression.
- Immutable background-export metadata for source cutoffs, definition and
  revision-manifest hashes, matching-case counts, source commits, artifact
  status, checksums, filenames, byte sizes, and legacy records.

### Changed

- Aggregate research queries and permission-authorized case queries now have
  separate response contracts.

## [7.1.0] - 2026-07-27

### Added

- Canonical `@lospor/core/display` registry with 950 clinician-reviewed English
  and Bulgarian labels, aliases, provenance, deterministic fallbacks, and stable
  code identity for every first-party client.
- Provider-independent `@lospor/core/research` contracts for governed cohorts,
  comparisons, quality metrics, benchmarks, pseudonymous case inspection,
  grants, exports, and small-cell suppression.

### Changed

- Clinical catalogs, summaries, event descriptions, case statuses, laboratory
  terms, and complication displays now expose shared presentation metadata
  without changing persisted clinical codes.

## [7.0.1] - 2026-07-25

- Coordinated reliability release tag. Core clinical and synchronization
  behavior is unchanged from v7.0.0.
- The release gate packs this exact Core revision and verifies it against API,
  web, and mobile/PWA before the ecosystem is tagged.

## [7.0.0] - 2026-07-25

### Added

- Framework-free API version, capability, health, error, and session contracts
  for the dedicated LOSPOR API service and all first-party clients.
- Repository boundary checks that keep Core independent of Next.js, Prisma,
  React, Expo, storage, and network implementations.

### Changed

- Core is now the shared contract layer for a five-repository architecture:
  API, web, mobile/PWA, Core, and documentation.
- The release package remains source-only TypeScript and is consumed from the
  immutable `v7.0.0` Git tag.

## [6.0.0] - 2026-07-24

### Added

- The complete authored clinical option catalog now lives in Core, including
  deterministic IDs, aliases, trees, profile metadata, and the bundled offline
  fallback used by every client.
- Shared laboratory search/ranges, ICD-10 body-system classification, ASA and
  risk bands, preoperative section completion, intraoperative blockers and
  warnings, postoperative/Aldrete rules, and handover normalization.
- Shared monitoring and airway decisions, semantic event descriptions,
  timetable/case summary models, lifecycle timing, and measurement display
  metadata.
- Framework-free option-cache, case-lock, polling, revision/conflict, account,
  and typed clinical-search contracts with storage and transport adapters.
- Autosave now quarantines fields rejected by the server as non-retryable PII
  while continuing to save safe sibling fields.
- Rejected values remain in durable local storage, survive reopening, and are
  retried only after the clinician changes the affected field.
- Shared blocked-save metadata carries the field, reason, display message, and
  equivalent wire keys to web, PWA, and mobile.
- Gas settings at a timetable column are resolved by one shared helper,
  including FGF, carrier-gas fractions, FiO2, and the change column.
- Shared intraoperative timing converts exact instants and IANA timezones
  consistently across web, PWA, mobile, overnight cases, and DST boundaries.
- Autosave flushes the intraoperative timing patch before appending or mutating
  timetable events, including after an offline restart.

### Changed

- `GENERAL_BALANCED` is canonical; legacy `GENERAL_COMBINED` values normalize
  on read and write.
- Web and mobile can now consume the same `CaseDetailDto`, clinical catalogs,
  summaries, validation results, and synchronization decisions without Core
  depending on either framework.

## [5.6.1] - 2026-07-24

### Added

- Canonical case-detail DTOs and intraoperative event/timetable wire types are
  shared by web and mobile instead of being declared independently.
- Runtime parsers validate legacy timetable snapshots and queued events before
  either app hydrates them. Invalid rows are dropped while vital-sign column
  alignment is preserved.

### Changed

- Legacy infusion rates accept number-or-text input at the wire boundary; each
  app converts them explicitly where arithmetic is required.

## [5.6.0] - 2026-07-23

### Added

- A single `createAutosaveManager()` now owns durable-first section saves,
  per-case write ordering, revisions, snapshots, event appends, targeted event
  edits/deletes, replay, status, and cleanup for both apps.
- A durable event-mutation journal preserves offline edits and deletions without
  replaying stale whole-timeline snapshots.
- Section revisions may be integer counters or legacy timestamps during the
  migration period. Pending event appends adopt a newer server revision and
  retry once.
- Explicit partial-section saves merge confirmed fields into the manager's
  snapshot instead of replacing the full snapshot with a fragment.
- Per-case discard clears patches, pending events, mutations, revisions, and
  snapshots together.

## [5.5.1] - 2026-07-23

### Added

- Canonical intraoperative vital auto-fill preferences and planning helpers now
  live in core, so web and mobile share the same master-toggle, BP/HR, and
  backfill-on-reopen semantics.

### Fixed

- Auto-fill planning now handles multi-column gaps, skips columns that already
  contain a vital event, and refuses to generate observations before the chart
  start.

## [5.5.0] - 2026-07-23

Version alignment with web, mobile, and docs. No shared core API or runtime code
changes in this release line.
