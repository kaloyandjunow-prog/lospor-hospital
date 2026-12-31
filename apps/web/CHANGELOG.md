# Changelog - LOSPOR Web App

## [Unreleased]

## [10.23.0] - 2026-12-31

Released with API 10.23.0 and PWA 10.23.0. Core stays 10.22.0. No migration.

### Added

- **A photo of a lab report is framed before it is sent.** Only what is inside the frame leaves the device, so the patient's name and
  number can be left out. When the reading fails the photo stays open and can be sent again. The monitor scan has no frame.

### Fixed

- **A long lab report is no longer cut off after 30 seconds** with "no connection to the server": the app waits up to 65.

## [10.22.0] - 2026-12-30

Released with Core 10.22.0, API 10.22.0 and PWA 10.22.0. No migration.

### Added

- **Spinal anaesthesia in adults** (rule set v6): buttons 1.5, 2, 2.5, 3 and 3.5 mL for the local anaesthetic, a warning above 4 mL
  and a slider to 10 mL. It had buttons to 10 mL and a slider to 60 mL.
- **A warning for ketorolac** when renal failure is recorded or the patient takes an anticoagulant or antiplatelet. It blocks nothing.
- **Drug groups in the allergy field**: penicillins, cephalosporins, NSAIDs, local anaesthetics, opioids and muscle relaxants, for a
  patient who does not know the product. "пеницилин" typed by hand is read as the group. Each allergen has a code in the research export.

### Fixed

- **A new row in the instructions for home medicines no longer disappears** while its medicine is not chosen, and "24 h before
  surgery" is not chosen in advance: the hours are asked for.
- **A dose entered in mL shows how many mg it is** (local anaesthetics).
- Cancelled operations are not counted as ongoing.
- Laboratory tests are found by their Bulgarian names, and "2 г" or "2 g" is read as a dose.
- The suggestion cards name medicines in English, as the rest of the screen, unless Bulgarian names are chosen.
- Bulgarian names of diagnoses are not in capitals and have a space after a comma.
- Comorbidities are listed once, by system. Dates are in the language of the app. "ЦВН" in place of "CVP" in Bulgarian.
- A beta-blocker alone no longer suggests hypertension in STOP-BANG.
- Indicators say "под 5 случая" when a figure is withheld, and "—" when there is nothing to count; ages are in order.
- Weeks with one to four cases show as a small grey bar, not as empty, and the vital limits no longer show counts under five.
- A long diagnosis no longer hides the age and sex in the list of cases.

## [10.21.1] - 2026-12-29

Released with Core 10.21.1, API 10.21.1 and PWA 10.21.1.

### Fixed

- **A form left open shows what another device saved just before its own save.** It counted that change as seen and never showed
  it: a pulse of 88 from the phone in the postoperative form, an airway note in the intraoperative one.
- **Positions, tools and other lists changed on two devices are put together.** The question is asked only when both changed the
  same thing. An age is asked about whole, with its unit.
- A change made elsewhere while the question is open is looked at again; the answer wrote over it.
- **The case's notes no longer write over a colleague's.** What both added stays; the same text changed on both is asked about.
  The box shows the notes as they are when it is opened.
- **An intraoperative form opened before the case was started takes in what the phone enters**: start, technique, monitoring,
  airway. It took in the chart's entries only, until the page was loaded again.
- **The first save of that form no longer empties what the phone entered meanwhile.** It sent the whole form, with an empty
  technique, position and airway; now only what was entered here goes.
- **A number typed in a filled cell of the vital signs replaces the one there.** Typing 130 over 100 made 100130, which was
  refused. Arrow keys still place the cursor inside the number.
- A pressure or a pulse over 400 is refused with the right reason ("Въведете цяло число от 0 до 400.").
- The question about a number changed twice says "от друго устройство" when no name is known, not "друг потребител".
- The list before closing a case says "Няма течности в картата", not "Няма инфузии", when no fluids are charted.

## [10.21.0] - 2026-12-29

Released with Core 10.21.0, API 10.21.0 and PWA 10.21.0.

### Changed

- **Two people on one number are asked which stays**: "Meanwhile Dr Ivanova recorded heart rate 105. Keep 105 or record 120?"
  Only where both changed the same number of the same entry while the entry was open; anything else is kept from both.
- **A route typed in the search wins** ("midaz 8 mg po", "мидаз перо 8мг"): the dose opens on it.
- **During the operation a child's paracetamol, metamizole and clonidine open on the vein**; by mouth stays in the list.
  Clonidine has no intravenous dose in the library, so its box is empty. Premedication is as it was.
- **Who else has the case open is a circle with initials at the top**: nothing on the screen moves; a tap says who and where.
- A beard is not asked about under 12 years. An answer already saved is still shown.
- "Инцизия" finds "Оперативен разрез".

### Fixed

- **"New case" pressed inside a case opens an empty form.** The earlier patient stayed on screen, and what was typed next was
  saved into that patient's case.
- The postoperative form sends its last change when it is left at once.
- **A corrected blood pressure no longer keeps the mean of the old one**, cuff and arterial line alike. A mean typed by hand stays.
  Until one is typed, the empty box shows the worked-out mean faintly.
- "Is the case still running?" waits 60 minutes from when something was last entered, also for an earlier hour, and is not asked
  again after Cancel until the next entry.
- "Still running?" names a fluid, an infusion or an agent as the table does, by the setting for Bulgarian names.

## [10.20.0] - 2026-12-28

Released with Core 10.20.0, API 10.20.0 and PWA 10.20.0.

### Fixed

- **A child without an approved profile for a drug no longer gets an adult's quick doses.** The dose is typed by hand.
- **Entries made on another device appear while a cell of the vital-signs table is only selected**, with nothing typed in it.
  They were held back until the cell was left. Escape now leaves such a cell.
- The event log gives the CVP in the unit chosen in the settings.

## [10.19.2] - 2026-12-28

Released with Core 10.19.2, API 10.19.2 and PWA 10.19.2.

### Changed

- **"Are you sure?" under a fluid's volume is asked for a bolus only.** The size of a bag is not what is given: 500 mL hung for a
  6 kg child was asked about each time.

### Fixed

- **Paracetamol IV as premedication for a child under 10 kg is 7.5 mg/kg.** The note said so, but the dose offered was worked
  out at 15 mg/kg: 50 mg for 3.5 kg.
- **A decimal comma counts in every number box**: doses, rates, weight, temperature, labs. In a browser set to English the
  comma was dropped without a word, so that 1,5 mg became 15 mg and 0,05 became 5.
- **A vital sign typed quickly is saved as typed.** The second digit could be refused as "a later change on another
  screen", with the whole number still on screen and only the first digit saved.
- The premedication notes for children are in Bulgarian on a Bulgarian screen. The note, the arithmetic and the range now follow
  the route chosen; midazolam IV was still compared with the oral ceiling. The dose itself did follow it.
- **Monitoring shows the last reading in the units chosen in the settings**: a CVP of 10.9 cmH2O stood there as 8.
- The words on a stopped bar are readable, and the record's tables of vital signs stand side by side only where they fit.
- **Opening the postop form no longer empties PONV and the handover list** entered shortly before on another device.
- **Vital signs filled in automatically no longer replace measured ones** when the automatic entry arrives after them.
- **BIS, TOF and CVP have their rows on the web timeline** when their monitor is ticked.
- **A narrow window shows the whole hour**: the last columns of each hour were cut off; the chart now scrolls sideways and
  keeps "now" in view.
- The page no longer jumps to the timeline every five minutes.
- One bag after another leaves no gap between them; the first used to end up to ten minutes early.
- **BIS, TOF and CVP are in the record's table of vital signs** when the case has them, and a low pressure is marked by the
  patient's age: a newborn's normal pressures were all marked.
- **An EtCO2 nobody measured is no longer recorded after extubation.** It was copied along with the vital signs entered there.
- The glucose reminder stays until a value is entered, and "TOF 0.4: reversal before extubation?" goes once a reversal agent is
  given.
- **With both pressures recorded, the curve is drawn from the arterial one**, and from the cuff where a column has no
  arterial value. The record's table has an "IBP" column when the case has arterial values, and a row is marked low if
  either pressure is low.
- **The web timeline shows whole words**: names of drugs and events take up to three lines, bars show the words that fit, and
  the names on the left no longer cover the buttons. Diagnoses and operations are shown in full.
- The web app waits before asking for a tube or line whose entry is on its way from the phone.
- A value filled in automatically after a measured one was entered elsewhere is left out quietly; "Not saved" stood in red
  over a row that was saved.
- "1 entry waiting" goes away within seconds of the entry being sent.
- Ending a case that was already ended on another device counts as done, not as an error.
- A total no longer shows an average rate while the infusion is still running or goes on after the operation.
- An open complication lists only what was given from its own card, not every drug since it began.
- Long drug names at the left of the record's chart are no longer cut.

## [10.19.1] - 2026-12-28

Released with Core 10.19.1, API 10.19.1 and PWA 10.19.1.

### Changed

- **The premedication "Insulin" is "Regular insulin / Actrapid"**, as in the intraoperative list. Saved entries stay as written.

## [10.19.0] - 2026-12-28

Released with Core 10.19.0, API 10.19.0 and PWA 10.19.0.

### Added

- The notes of the children's infusions are in Bulgarian on a Bulgarian screen.
- **Bolus** beside Bag and Rate when adding a fluid, with quick volumes (a child's by weight). Boluses have their own row
  on the chart and can be moved, changed and deleted.
- **Total given (by hand)**: one row for each fluid, in Fluids and at the end of the case, with the calculated amount
  beside it and a way back to it.
- **Open screens keep up by themselves.** The preop, intraop and postop forms, the summaries and the dashboard take in
  what changes on another device, without a reload and never over something being typed.
- The printed record also shows preoperative vitals, arrhythmia, premedication, notes for the team, the Cormack-Lehane
  grade seen at intubation, the upper lip bite test, smoking and teeth.
- **"Are you sure?" under an unusual value**, by the patient's age: height, weight, vital signs, labs, tube size, a single
  bolus or bag, urine and blood loss, and a diastolic pressure that is not below the systolic. It never stops saving.

### Fixed

- **A stop always says why.** "Continue" after postop lists what is missing, or the server's own reason, instead of "try again
  when online"; a value out of range, an end at or before the start, a missing reason for a new airway device and an
  impossible fluid total are named beside the button.
- **A form no longer moves on as saved when the same field was changed on another screen.** It asks which value stays.
- "Неизмеримо" instead of "Неизмерено", as on the phone.
- The record shows when a case began while it is still running, not only once it has ended.
- **A step left and opened again shows the values it was left with.** It showed those the case was loaded with, and the
  next edit could save them over the newer ones.
- The preoperative summary shows no risk level while unanswered questions could still change it, like the record.
- A newborn's age is shown in days, and an age entered in months in months.
- A total typed at the end of the case and not confirmed with Done is recorded.
- A case summary already on the screen stays there when the connection drops.
- The handover instructions name a child's own limits for heart and breathing rate, in the form and in the record.
- Urine output above 5000 mL can be entered, as on the phone.
- **A child's urine and blood loss** have quick buttons by weight ("2 mL/kg · 20 mL"), smaller steps and a slider that ends
  at the child's blood volume. A larger number can still be typed.
- "Приблизителна кръвозагуба" instead of "Очаквана".
- Indicators name the operations in Bulgarian, and a count of one to four cases is shown as "<5" everywhere.
- **"Today" goes by the start of anaesthesia**, the dashboard shows the day of each started case, and its search knows
  everyday names ("сливици").
- Signing in returns to Indicators, Account and Central delivery, also after an expired session.
- The title is no longer written twice in the handover list.
- A fluid started in the minute the case ends is no longer asked about as later than the end, and 12:27 to 12:33 is 6
  minutes.

## [10.18.1] - 2026-12-26

Released with Core 10.18.1, API 10.18.1 and PWA 10.18.1.

### Fixed

- **End case no longer misses a fluid or an infusion started a moment ago.**
- **Editing a vital-signs reading no longer brings back values corrected on another screen.**
- The dosing panel stays on the screen and scrolls inside itself when there is little room.
- The End case buttons wrap instead of being cut off, and long questionnaire answers no longer overlap.

## [10.18.0] - 2026-12-26

Released with Core 10.18.0, API 10.18.0 and PWA 10.18.0.

### Added

- **A dose typed by hand is kept exactly as typed**, with a warning when it is outside the range. Only numbers are taken,
  a refused entry says why, and a missing unit is asked for instead of assumed to be mg.
- **A drug and its dose can be typed in one line** in the drug picker.
- **Fentanyl for infants** (paediatric rules, edition 6): 1 mcg/kg from birth, up to 3 mcg/kg on the slider.
- **Allergens that are not medicines are suggested**, and what was typed is offered as an entry.
- **Tube depth on a wheel**, filled in with the suggested depth, and the suggested tube size with one tap.
- **Warnings that read the patient**: a spinal or epidural with an anticoagulant, methylergometrine with hypertension,
  the patient's own medicines in the planned anaesthesia, and a score that is not complete.
- **Copied vital signs are marked**, on the chart and in print, and removing an airway device can be undone.

### Changed

- **The app waits for the server instead of asking for a sign-in.** When the server does not answer, a waiting screen
  tries again every few seconds and goes on by itself. A session that is over still leads to the login screen.
- **One end-case window** shows what still runs and what is missing. A case with something running cannot be ended.
  Fluids are no longer asked about.
- **An out-of-range vital sign stays visible with a warning and is not recorded.**
- **The case sheets are dark on a dark screen** and stay light in print.
- The pressed section is centred in the strip, and its heading is in view.
- A child's fluid starts at a volume for the weight. A local anaesthetic opens on the route of the chosen technique.

### Fixed

- **A preoperative change waiting to be saved is no longer dropped** by a page refresh or by leaving the page. A box left
  empty here does not overwrite what a colleague wrote in it.
- **A typed vital sign is saved on leaving the cell or on Enter.** A refused number brings the old value back and says
  why.
- **The conflict window asks only about the fields changed on both sides**, by name.
- **Resume clears the review countdown**, so it cannot close a running case.
- **The case panel no longer breaks on allergies stored as text.**
- **In a hospital, the case header no longer says that the record number and national ID are never stored there.** They
  are kept encrypted.
- End case, Resume and entries made on another device appear here.
- The operation picker shows the Bulgarian name of older cases. Stages, end-case items and PONV are in Bulgarian.
- The save button beside the postoperative form shows its whole Bulgarian label.

## [10.17.2] - 2026-12-24

Released with Core 10.17.2, API 10.17.2 and PWA 10.17.2.

### Fixed

- **A laboratory value confirmed in our unit is no longer marked as unconverted** and shows its high or low flag again
  (Core 10.17.2).
- Centring a field above the keyboard no longer reports an error when its timer fires after the page has closed.

### Dependencies

- es-toolkit (GHSA-mc5p-3gj7-h877, high) and postcss-selector-parser (GHSA-67xj-gfww-g738, moderate) updated to fixed
  versions.
- next-intl 4.17.5, Sentry 11.29.0, lucide-react 1.96.0.

## [10.17.1] - 2026-12-19

Released with PWA 10.17.1. Core and API stay 10.17.0.

### Fixed

- **Choosing a technique for an airway charted without one now saves it.** With no anaesthesia start recorded, the
  intraoperative prompt for the exact technique (and every prompt like it, such as a block's side) needs its clinical
  time confirmed. Choosing the technique did nothing and said nothing. The choice is now held and "Confirm the time and
  save" appears under it, with the time it will be saved at.

### Dependencies

- Next.js 16.5.3, next-intl 4.17.4, Base UI 1.10.0, Sentry 11.28.0, lucide-react 1.94.0, react-hook-form 7.94.0,
  Playwright 1.66.1.

## [10.17.0] - 2026-12-17

Released with Core 10.17.0, API 10.17.0 and PWA 10.17.0.

### Changed

- **A congenital heart defect (Q20–Q26) is suggested as an ASA II reason** (Core rules 2026.12.1).
- **Tobacco, alcohol and substances are not asked of a child under 12** (API catalogue).

### Dependencies

- Vite 8.4.4 in the test tools (GHSA-p4f5-76q4-ffq7, development only). glob inside next-pwa's workbox stays: its only
  fix is a major next-pwa upgrade; build time only.

## [10.16.0] - 2026-12-16

Released with Core 10.16.0, API 10.16.0 and PWA 10.16.0.

### Changed

- **Lab units are chosen on a scroll wheel, never typed.** Manual entry (preop and intraop) and the scan review offer only
  the units the conversion table knows for the test, ours first. A value typed in another unit is stored in ours, with
  "= 89 g/L" shown beside what was typed; a scanned unit nobody recognised shows in amber until one is chosen, and the
  row is ticked once it converts. A test with one unit keeps a fixed label.

### Fixed

- **On a phone or tablet, the field being typed in stays above the on-screen keyboard**, and so do the search results
  under it. Moving to the next field with the keyboard's Next no longer makes the screen jump.

### Dependencies

- Next 16.5.2, next-intl 4.17.3, lucide-react 1.93, tw-animate-css 1.5.
- semver held at 6.3.2 and 7.8.6 (GHSA-rfgr-cjwv-66j6, build tools only). glob inside next-pwa's workbox stays: its only
  fix is a major next-pwa upgrade; build time only.

## [10.15.2] - 2026-12-13

Released with Mobile 10.15.2 and API 10.15.2; Core stays at 10.15.0.

### Added

- **A head of department or an administrator can assign a case to themselves**: "Assign to me" at the top of the Assign menu, on the
  dashboard and the preop summary. The case moves at once.

### Fixed

- **Case times in the hospital's time zone.** A case without a time zone of its own was shown on the browser's clock. It now
  follows the zone the hospital declares, then the browser. The suggestion sheets and the labs dialog follow the same clock.

### Changed

- The amount of a stopped fluid, in End case and on the chart, is set with the +/- stepper instead of a bare number box.

## [10.15.0] - 2026-12-12

Released with Core 10.15.0, API 10.15.0 and PWA 10.15.0.

### Added

- **Editing cues** (only where the hospital switches them on): the case page shows who else is in the case and in which
  section, glows what a colleague just entered or changed, and the open chart and the preop and postop forms take in a
  colleague's change without a reload. Nothing is overwritten while you type, press or have a popup open; a field a
  colleague cleared is cleared for you too.
- **A PIN on the set-password page** where the hospital uses quick login on its tablets.

### Changed

- The editing cues ask for changes by revision, so a colleague's late-visible change is not missed, and show people on the
  infusion, fluid and agent lanes of the chart.
- **Case layouts** moved to Settings, under Appearance.
- A hidden tab, a minimised window or a sleeping computer leaves the case at once and comes back when shown.
- A saved case opens straight into loading, with no empty form first.

## [10.14.0] - 2026-12-11

Released with Core 10.14.0, API 10.14.0 and PWA 10.14.0.

### Added

- **Nil by mouth for adults and emergencies.** The fasting section now works for adults too, behind its own switch:
  - A planned case gets a fasting order in hours before surgery. The button fills the guideline hours (ASA/ESAIC for adults,
    APAGBI for children) or the hospital's own.
  - An emergency, adult or child, records the time of the last intake of each kind, or "Неизвестно", and shows from when the
    patient counts as fasted.
  - **"Фактори с повишен риск за аспирация"** is a list read from the record, with nothing to tick: GLP-1 agonists and opioids
    from the home medications, reflux or hiatal hernia, gastroparesis and bowel obstruction from the diagnoses and comorbidities,
    and the pregnancy answer. With none it says "Без данни за повишен риск от аспирация на стомашно съдържимо". Any factor, an
    emergency or an unknown last intake shows **"Пълен стомах – RSI"**.
- **The intraop record shows it:** the full-stomach warning, an emergency's last intakes (red when the patient was not yet
  fasted at the start of surgery) and an adult's order as clock times.
- **The preop summary is a report.** Layouts B to E print a grey side column (allergy, patient, ASA, airway, fasting, scores,
  vital signs) and numbered sections: diagnosis and operation, the questionnaire, conditions and medications, the physical
  examination, every laboratory result flagged against its range, the ward instructions in a frame, and the conclusion.
  Fields the summary left out before now print (examination text, preop notes, family anaesthesia history, more airway
  findings, every lab instead of the first 16). An empty or switched-off section prints no heading. Type is larger (12 px).
  Layout A (Document No. 2) keeps its official form.
- **The ward instructions lead with the fasting order**, in words. Patient copy, Document 2 and the consent take an adult's
  hours.
- **"Действия със случая" on the preop summary:** edit, print, hand over, operating theatre, planned date, nurses, team and
  cancelling the procedure (or undoing it), by the same rules as on the dashboard. Start intraop stays beside it.

## [10.13.0] - 2026-12-10

Released with Core 10.13.0, API 10.13.0 and PWA 10.13.0.

### Added

- **Theme and text size follow the account.** They were kept in one browser only. They are now saved with the account's other settings, so the same setup
  shows on every browser and phone you sign in on. A browser's own earlier choice is kept only where the account has never stored one. The login page keeps
  its own theme switch.

### Fixed

- **End case from the time section.** End now, or an end time that has passed, saved a bare end and left everything running, so the stops written later fell
  after the end and the case could not be finalised. On a running case they now open the chart's End case window, which stops or continues each running
  item at that end. The stops fall in the chosen end's column, never before an item's own start, and entries after the end are asked about. An end still
  ahead stays a planned end; a time picked on a running case ends it at the most recent moment with that clock time.
- **End case shows only once the case is started.** Ending first hid Start case and the case could never be finalised. A case saved with an end and no start
  can still be started.
- **The check before End case** no longer counts what the End case window itself settles (something still running, entries after the end), which kept it
  from opening on any case with an infusion or fluid running, and it judges the chart at the chosen end, not now.
- **Tablets.** Dashboard rows stack on two lines below 1280 px; the Assign menu stays on screen and scrolls; print pages opened from the phone app return to
  it on "back"; the context link suggests its time in the case's zone, not UTC.

### Changed

- Dependencies: Next 16.5.1, Sentry 11.26, next-intl 4.17.2, lucide-react 1.89, Playwright 1.66.

## [10.12.3] - 2026-12-08

Released with Core 10.12.2, API 10.12.3 and PWA 10.12.3.

### Fixed

- **A case note that could not be saved is now shown.** The note autosave checks the answer and shows a red message ("Бележката не можа да бъде запазена…")
  instead of failing silently. Text typed but not yet saved is sent when you leave the screen or close the tab.

## [10.12.2] - 2026-12-07

Released with Core 10.12.2, API 10.12.2 and PWA 10.12.2.

### Fixed

- **"Next steps" for cardiac arrest no longer opens an empty window.** When CPR was started but no arrest was logged, the waiting list shows the arrest card
  built from the implied arrest; opening it looked the arrest up in the log as saved, found nothing and showed the empty follow-up panel. The card is now
  found where the list found it. The follow-ups of an arrest (rhythm check, adrenaline, amiodarone) open the same card.

## [10.12.1] - 2026-12-06

Released with Core 10.12.0, API 10.12.0 and PWA 10.12.0. Tests only: nothing a user sees changes.

### Changed

- The end-to-end tests that press the suggestion buttons follow 10.12.0: Dismiss (Откажи) instead of Not now, and the dose a card folds is
  `card-used-<row>:dose:0`.
## [10.12.0] - 2026-12-06

Released with Core 10.12.0, API 10.12.0 and PWA 10.12.0. No change to the API contract.

### Changed

- **A card action folds and is offered again.** What is done from a suggestion card (a drug, an infusion, a fluid, a shock, a stop, an airway, a line, an event)
  folds into a greyed row with its tick, the dose and the time, and the same is offered again in a fresh row below it. The dose controls close once a dose
  is charted.
- **Dismiss and Complication managed.** The card button reads Dismiss (Откажи), not Not now, and so do the suggestion lines and follow-up panels.
  Complication managed (Усложнението е овладяно) appears next to it once any suggestion on the card was used and closes the card as done.

### Fixed

- **Airway exchange asks the size with buttons.** Reintubation and Airway exchange showed typed text fields for the tube size, the double-lumen type and side, and the LMA size; they now ask exactly what the add-a-device panel asks (sizes, cuffed or not, type, side) with buttons.

## [10.11.0] - 2026-12-06

Released with Core 10.11.0, API 10.11.0 and PWA 10.11.0. **Ship it with the API 10.11.0**: it asks for `period=all` and the trends.

### Added

- **Intraosseous access** in the Vascular access tab and from the `IO access` event: the place, the side, the needle (15, 25, 45 mm or
  manual) and when, as the other lines; a needle that fails stays on the list, marked failed.
- **Indicators for all time**, next to 30 days, 90 days and 1 year, with a section of trends by month and by year (the figures are
  Core's, the charts Recharts). A figure never recorded says so. Names as set by the clinician: "За всички времена", "По година",
  "Дейност и профил на случаите", "Възстановяване от анестезия", "Медикаменти и техника на анестезия", "Време и документация".

### Changed

- The context menu (copy, paste) stays inside text fields.

### Removed

- **Quick setup** in the intraop timing and **the guided tour** (with its example case); `driver.js` is gone.

## [10.10.1] - 2026-12-01

A patch of the Web alone; Core and API stay 10.10.0.

### Fixed

- **An auto-filled row of vitals could be written twice.** After switching to another app and coming back, two runs could plan
  the same empty 5-minute row from a log that did not yet show the first run's entry, and each saved a record of its own: two
  records for one row, one of the pair put away a little later. Each row now has one id, so a second fill is another version of
  the same entry and never a second entry. Found on the hospital test appliance.
- **A card's "at a time" is turned on the wheels.** ROSC, ROSB, Death and the resolve row of a card (and the time of a
  context question) asked for the time in a box to type in. They now open the 24-hour wheels, the one time entry of the app, and
  say when the time belongs to no day of the case.
- **An oxygen row on a card could be pressed again and again.** "100 % oxygen" stayed open after it was given, and each press
  wrote another gas start at the same setting. A row already at its target (the gas as last set after the complication) is not
  pressed again; it opens again if the oxygen is turned down below the target.
- **A search field keeps its results above the keyboard.** The shared field-centring places a box marked as a search field
  (the field and its list of results) as a whole, centred while it fits and at the top of what is visible when it does not.
  The tag search (diagnoses, procedures, medications, allergens), whose list is drawn in a portal, and the exact-operation filter
  use it; the list counts as part of the box, and the box is placed again when the results arrive. As before, only with a finger
  or an on-screen keyboard, never with a mouse.

### Security

- `minimatch` 11.0.10 (GHSA-cf2h-pxjq-68xw, high; GHSA-c859-jr93-m5j4 and GHSA-hqmv-qgp3-jx75 and GHSA-3924-r96c-gp9w, medium). `terser` 5.51.4 (GHSA-6jpm-p5cq-9q44, medium; build tooling only). Development tooling only; nothing in what runs for a user changes.

## [10.10.0] - 2026-12-01

Released with Core, API and PWA 10.10.0. No change to what the Web does. The CI of this repository now tests against the main branch of a companion repository when
that repository has no branch of the same name, so a release of one app alone needs no matching branches.

### Security

- **`cross-spawn` 7.0.6 to 7.1.2** (a transitive dependency; advisory GHSA-ghv9-86vm-4v8m, CVE-2026-137199, published 2026-12-01). On Windows it could
  be made to run commands through a batch file's arguments. It is not reachable on the Linux appliance; the dependency audit of the Hospital
  appliance refuses a critical advisory all the same, so it is fixed here. The lock file changes in that one entry only.

## [10.9.2] - 2026-11-30

A patch, released with the PWA 10.9.2; Core and API stay 10.9.1.

### Changed

- **COLDS is answered with pills**, as in the planned anaesthesia: one tap chooses, a tap on the chosen pill clears it. The drop-downs are
  gone.
- **Ventilation after the operation**, in the planned anaesthesia, is a pill like the rest of the plan; the small print under the plan
  ("Optional. Prints on the summary...") is gone.

### Fixed

- **Continue to intraop works after a COLDS answer is cleared.** The card stored an empty text the form does not accept, so Continue
  failed on an error that was shown nowhere and scrolled to the risk scores with nothing marked.
- **An error with no place of its own is named.** The box under the form that lists the required fields now also lists any field the
  form refused that is not marked where it is ("Check these fields"), and Continue scrolls to that box when it is the only error.

## [10.9.1] - 2026-11-30

Released with Core and API 10.9.1. Core and the PWA were published as 10.9.0; the web app ships the 10.9.0 work (below) for the first time
here. New in 10.9.1: resuming what was stopped, one agent row, and the agent's new name.

### Added in 10.9.1

- **Resume, for everything that continues** (agents, gas, jet, infusions, fluids): the menu of a stopped item has "Resume from now" (a new
  start at the clicked cell) and "Resume from the stop" (the stop taken away, so it runs on as if it had not stopped). A bag starts again
  with what was left in it; a rate at the same rate. A click in an empty cell after a stopped infusion opens its menu, as it does for a
  bag and an agent.
- **One row per agent**: the empty agent row is there only while no agent is started. A running agent's menu has "Start a second
  agent", which opens the agent picker at that cell. A stopped agent keeps its row, with its cells empty.
- **The agent is called "Инхалационен анестетик"** ("Инх. анестетик" where it is tight) in Bulgarian; "Inhalational Agent" in English.

### Changed in 10.9.1

- Resume's words: "Възобнови от сега" / "Възобнови от момента на спиране" (was "Продължи").

### Tests in 10.9.1

- The menu host for every kind (resume, resume from the stop, the bag, the rate, a second agent), the agent lanes, the infusion lane's
  click after a stop; browser specs for both resumes and for a second agent.

### 10.9.0 (first published here)

### Added

- **Who is on a case, on the dashboard row**: the doctor the case belongs to, then its anaesthesia nurses ("сестра"/"сестри"
  and their names), under the diagnosis. The names come with the case list the API already sends.
- **A time typed on the wheels**: the box above the time wheel is gone. With the wheel open, digits typed on a keyboard turn
  it (2243 sets 22:43), Backspace takes the last digit back, and a pause starts a new time. A finger or the mouse turns it as
  before.
- **Start and end of the case are two chips, with no labels and no time picker beside them.** A chip opens one floating card with the
  24-hour wheel (it takes no room in the page and does not clip at the section's edge); the end card also shows the case's duration.
  The card closes with Escape, a press outside, and now a × for a touch screen.
- **A case started 12 hours back or more asks whether it has ended**, in the end card: a question, not an assumption; closing it leaves
  the case running. The chart's clock stops stretching it 48 hours past the start, so a case charted from days back does not draw
  hundreds of empty cells. An end planned after now is allowed. The duration in the end card counts on the saved end's own day
  (an end two days after the start is not shown as a few minutes).
- **The wheel chooses while it scrolls** (no tap on the number), with a small buzz where a browser allows it. The mouse wheel speeds up
  on a quick run of notches, up to eight steps at a time.
- **A time typed on a suggestion card, a context link, an event edit and in the airway and vascular panels** is the first such time at
  or after the case start (nothing in the future, nothing before the start), so a case that crosses midnight keeps its order.
- **A field being typed in goes to the middle above the on-screen keyboard** (touch screens): the nearest scrolling container moves
  first, including sheets and dialogs, with room added below a field near the end and taken away again when it is left.
- **Diagnoses and comorbidities can be typed as written** where the hospital allows it, and typed or pasted text with commas becomes
  several pills.
- **Something still running at the end of the case** is worded in the intraop dialog, the case summary and the finalisation message;
  unconfirmed stops are named.
- **Fasting hours** on a scrolling wheel in a floating card; **FLACC answers** coloured green, yellow and red.
- **Whole-card switches** for the AI consent, the ward orders and the COLDS "applicable" choice; the hint shows on hover or a first touch.

### Changed

- The history of a difficult airway and of difficult venous access is asked in the Anamnesis section. The history cards are named
  Comorbidities and Anamnesis, share a height, and keep their columns when an answer changes an item's height.
- The preoperative summary page has the case panel when the sidebar layout is on; the sheet buttons read Intraoperative sheet and
  Postoperative sheet and wrap instead of clipping.
- A field marked red goes back to normal as soon as it is filled. One thin scrollbar everywhere, in both themes. The settings dialog
  keeps one size across its tabs; the screen choice has no tick. The login has no username subtitles, the password reset shows a live
  checklist, and the event log has its heading.
- A planned stop's handle sits on the dashed line and the end of the drag shows at once; empty cells after a running agent open its
  menu; the event list scrolls.
- The autofill prompts (case still running, fill missed vitals) go away when the intraop screen is left.

### Fixed

- The end card opened by a start 12 hours back cannot set an end at the start itself (a 0-minute case): it must be moved first.
- **Review fixes:** a click after a running agent opens its menu even when an earlier agent on the lane was stopped; a field
  marked red for an invalid value stays red until the next submit (only a missing one clears as it is filled); the two
  anamnesis columns open grouped questions one by one; a typed time on a context or complication card of an older case with no
  saved zone is taken; the button that opened a floating card closes it; a toggle card's hint shows on keyboard focus only; the
  planned-stop grip is wider for a finger, and a bar keeps its own grip when the planned stop is beyond the drawn columns;
  refusal dialogs queue; the hospital's zone is asked for again after a missed first answer; a fasting value off the half
  hours opens the wheel on the nearest half hour, not 0; a decimal comma ("0,5 g") no longer cuts a typed entry in two; a
  field in a fixed sheet never scrolls the page behind it; a tapped value on the wheel is one change and one tick; the airway and
  vascular panels know the case end.
- **An entry the server refuses by a timeline rule** (before the case start, after its end, ...) is said in a dialog that waits
  for the clinician, not a toast that goes by; the entry leaves the chart as before. A later change made on another screen stays
  a toast.
- **A new case starts in the hospital's time zone** where the deployment declares one (Hospital), read once at start and kept in
  the browser for a start without a network; a case keeps the zone it was started in; serverless is unchanged.
- **Now comes from the server clock, in the case zone**, not this computer's: Start now, End now, the time the start and end cards
  open on, a 12-hour-back start, fluid starts and ends, the totals and the pending-close countdown. A computer with a wrong clock
  no longer moves the case.
- **Times in the event log and the complications list, and in the agent card,** are shown in the case zone.
- **End case's next-day flag** compares the end's wall clock in the case zone with the start, not this computer's clock.

### Tests

- Start/end card (chips, wheel, close ×, past-start question and duration, planned end), the wheel (live choice, accelerating notches),
  the keyboard centring, the COLDS switch, the screen choice, the section card's overflow, midnight times on suggestion cards, the
  timetable clock bound, the names of the two history cards; the keyboard typed on the wheels (`TimeWheel.keyboard.test.tsx`); the doctor and nurses on the dashboard row. Browser test `intraop-wheel-and-lane.authed.spec.ts` (2243 on the wheels, a case that has ended is still charted, an entry before the start is refused): written, not yet run, because it needs the e2e database.

## [10.8.0] - 2026-11-23

Released with Core and API 10.8.0. The intraop chart is rebuilt around one menu and one cursor, and the whole app is
usable by a finger.

### Added

- **Anaesthesia team** in each row's menu on the dashboard: who was on the case and when, doctors and nurses, kept for good. Every
  row has the menu now, so a finished case or one you cannot change still shows its team.
- **Senior nurse** account role in the administration; nurses see every case of their hospital, edit the ones they are on, and
  "Put me on this case" puts a nurse on a case that has no nurse.
- Refusals say why: the case menu's dialogs, the nurses by theatre and the account changes show the reason, in Bulgarian too.
- The allergy button says "Give despite allergy to ...". "Still running?" is asked only for a start entered at least half an hour late.

- **One menu for every lane.** A click, or a tap on a cell that is already highlighted, opens the menu of what is in it:
  Stop, Change dose, Change syringe, Resume, Fix start or end, Delete, and for the part after now Plan a stop, Plan a
  change, Remove planned. Nothing asks "are you sure": the action is done and an Undo bar takes it back, many steps
  back, with Ctrl+Z and Ctrl+Y. A ✕ closes every menu and popover.
- **One cursor for mouse, finger and keyboard.** Pointing at a cell lights the cell and the bar in it; a finger's first
  tap highlights, the second opens the menu; the arrows, Enter, Delete and Esc walk the chart. The right click is the
  chart's own, and the full text of a cut-off bar label shows above its row.
- **Dragging the end of a bar** stops it (before now), plans the stop (after now) or fixes the end, with no question.
  Starting an agent beside a running one asks whether to switch or run both.
- **Stopping asks only what it must:** an ordinary infusion and a fluid by rate stop at once; a TCI infusion offers the
  pump's total; a fluid entered as a bag asks how much of it ran (and keeps the time of the cell).
- **A new look for the bars.** Solid bars with a bright live edge, a dark notch where something stopped, slanted stripes
  after now, a flag for a planned stop, a bar that lifts under the pointer, and quiet empty cells (the hint only at now,
  the "+" only where the pointer is). One row for each infusion and fluid line, two syringes of one drug never share
  a row; Resume keeps the row.
- **Colours by ISO 26825 by default**, with a lighter shade for a second infusion of the same group and dark text on a
  light bar; a hospital's own colour wins.
- **Full screen** for the chart, with its menus and dialogs drawn inside it; a reminder bar under the header; the
  names of the rows stay in view; totals after each run (an infusion's amount, a fluid's volume with time and rate).
- **Anaesthesia nurses.** A nurse sees only her cases and does only intraop and postop. Nurses are assigned to a case or a
  theatre for a day, hand a case to another nurse from the row menu, and the dashboard row menu holds the planned
  operation date (on the shared wheels), the nurses, Delete and Cancel.
- **"Case open by: <names>"** while another screen is in the case; several people can work in one case, the last edit wins.
- **Touch on every screen:** every control is 44 px and no text is under 12 px (a coarse-pointer layer, with a guard on a
  tablet and a phone), no browser menu on a right click or a long press (except at sign-in), a focused field is brought to
  the middle, the date and time wheels turn with a mouse wheel as well.

### Changed

- The header navigation is centred and fits a tablet; the dashboard row's columns line up.
- The old keyboard of the chart (Tab, Delete on a whole item, arrows to stretch) and the dose strip are gone; Shortcuts
  and gestures says what the chart does now. "Edit" on an airway or vascular event opens its own tab.
- A device of the airway record is removed with the ✕ beside it, no longer with a right click.
- Dependencies: `next-intl`, `tailwind-merge`, `@sentry/nextjs`, `lucide-react` to their latest minor.

### Fixed

- "FISEVOFLURANE" in the agent window, Ringer on an "UNKNOWN" fluid lane, a gas label and a drug's dose cut off in their cells.

## [10.7.0] - 2026-11-19

Released with Core and API 10.7.0.

### Added

- **Inhaled agents are rules, entered the same way as on the phone.** The agent popover takes its range, step and
  quick buttons from the active clinical rule (the catalogue answers where there is none): sevoflurane 0-8,
  desflurane 0-18, isoflurane 0-5, step 0.1 for - and + and typing, 0.5 on the slider, prefill 0, in every mode
  including children, where the yellow "manual" note is gone. A running agent can be re-dosed from its cell.
- **Quick buttons for fresh gas flow and FiO2** in the gas settings (0.5 / 1 / 2 / 4 / 6 L/min; 30 / 40 / 50 / 80 / 100 %),
  for an adult with guidance on.
- **Clinical rules page:** the agent rules are listed with their range, step and quick buttons, and have a small
  editor for those four numbers.

## [10.6.0] - 2026-11-16

Released with Core and API 10.6.0.

### Added

- **Preoperative vitals the hospital has made optional.** The form follows the rule set in Status for the
  patient's population: a reading that is optional loses its red asterisk, is not reported missing and does not
  stop Continue. The review bar's list of what blocks finalising follows the same rule, as the server does.
- **A current medication typed as written**, where the hospital has turned it on: the search ends with
  "Добави „…“ както е написано", and the chip is marked "въведено ръчно". A drug from the list stays the first
  choice, so Enter still picks it.

### Changed

- With the switch off (the default), the medication field offers the list only. Enter used to add the typed text
  whenever the search found nothing.

## [10.5.0] - 2026-11-16

Released with API 10.5.0 (OMOP exchange contract 2.9.0, ICD-10 mapping, security fixes); no client change.

### Changed

- Core 10.5.0: ICD-10 N18.2–N18.5 read "стадий".

## [10.4.2] - 2026-11-15

### Fixed

- **Unit indicators missed the first hours of the day.** The period was sent as UTC days, so a case started between
  midnight and 02:00/03:00 in Sofia counted on the day before. The screen now asks for department calendar days
  (API 10.4.2).
- **Blank preop page.** Switching AI off while the AI section was open left an empty page; it now falls back to the
  patient section.
- **Paediatric age group labels** come from Core 10.4.2 instead of the app's own copies.

### Changed

- Core 10.4.2.

### Dependencies

- No minor or patch updates since 10.4.1. `npm audit --omit=dev`: 7 low, all from `deepmerge` in build tools
  (next-pwa, shadcn), no fix available.

## [10.4.1] - 2026-11-14

### Fixed

- **Lab report scans read photos sideways.** A phone photo is now sent upright: the browser applies the photo's
  EXIF turn while drawing it into a canvas, and the JPEG sent has upright pixels, at most 3000 px, and no EXIF (no
  location). Sent as stored, the AI provider read the report at 90 degrees and put values on the wrong rows (API
  10.4.1 has the numbers).
- **No browser arrows in number boxes.** Chrome and Edge drew their own small up/down arrows inside every number
  field (a white square in dark mode); the existing rule only reached Firefox. Hidden everywhere.

### Changed

- **AI assistance is a section of its own**, right after the demographics, instead of sitting under the notes at
  the end of the preop: the consent and the adult advisor, with its own tab and its own entry in the section strip
  and sidebar. With every AI feature off in Status the section is not shown at all (it used to show a "not enabled"
  note).
- **The infusion rate and TCI target change has − and + beside the number**, like the start sheet: hold to repeat,
  kept in the drug's range.

### Dependencies

- No minor or patch updates since 10.4.0. `npm audit --omit=dev` still shows the seven known low findings
  (next-pwa/workbox chain, deepmerge) with no patched release; they are accepted.

## [10.4.0] - 2026-11-14

### Added

- **Procedures in Bulgarian.** With the web app in Bulgarian, the procedure search (preop planned procedure, postop
  procedure done) shows each group and its section in Bulgarian, and the exact-operation list shows and filters the
  operations by their Bulgarian names. The tag is stored like a diagnosis: labelled in the language it was chosen in,
  both names kept, the code and group unchanged.

### Changed

- Searching for a procedure matches words in any order, in either language (Core 10.4.0).

### Fixed

- **No more false "saves were discarded" warning** when adding a comorbidity or another field: the warning appeared
  2-3 times although everything had been saved (Core 10.4.0).

### Dependencies

- next-intl 4.15.1, lucide-react 1.73, driver.js 1.14, @playwright/test 1.65.1, eslint 10.15 (minor and patch only).
  `npm audit --omit=dev` still shows the seven known low findings (next-pwa/workbox chain, deepmerge) with no
  patched release; they are accepted.


## [10.3.2] - 2026-11-12

### Fixed

- **An answer to a suggestion reaches the form at once.** "Which technique?" or "which technique and which airway?"
  is saved on the event, and the server applies it to the record. The form did not, so the sidebar kept saying
  "Technique -", the readiness check called it missing, and the next suggestion (Propofol: "which exact
  technique?") asked again for what had just been answered. The form now takes the technique, its sides and the
  airway fields the answer names (`src/lib/event-patch-form.ts`, `useApplyEventPatches`), with a contract test
  against Core's answers.
- **The events lane is easier to hit.** Chips are at least 20 px tall, the lane has a clear "add" strip and a "+N"
  strip for events beyond the eighth, and the row is taller. Before, only two events could be reliably tapped.

### Dependencies

- Next 16.4.6, @sentry/nextjs 11.12, next-intl 4.15, react-hook-form 7.92, lucide-react 1.72 (minor and patch only).
  `npm audit --omit=dev` still shows the seven known low findings (next-pwa/workbox chain, deepmerge) with no
  patched release; they are accepted.


## [10.3.1] - 2026-11-09

### Fixed

- **The infusion-strips end-to-end test presses the bar's body**, not its middle, which on a narrow bar can be a
  rate-change marker or a grip and moved only the start. A test-only fix; no product code changes here. The version
  moves with the phone app and the API (10.3.1), which carry this release's product changes.

## [10.3.0] - 2026-11-09

### Added

- **The planned procedure on the postoperative record follows a Status switch.** "Procedure done" still starts as
  the planned procedure, but it is now one line of the SPS Reminders group: a hospital switches it off in Status (or the
  whole group), a clinician for themselves. Off, the field starts empty. The form waits for the policy to load before
  filling the field in, so a switched-off line is never overtaken by the fill.

### Fixed

- The record sheet's timetable is memoised, so the tables built from it no longer recompute on every render
  (`react-hooks/exhaustive-deps`); the postoperative form no longer imports a hook it does not use.

### Dependencies

- `npm audit fix` (typescript-eslint 8.72, glob, and their tool-chain dependants) and the driver.js minor update.
  `npm audit --omit=dev --audit-level=high` finds nothing. What is left are advisories with no patched release or
  reached only through the development tool chain (`@ducanh2912/next-pwa` and `workbox-build`, `shadcn`'s `deepmerge`);
  none is an error under the repo's gate.

## [10.2.0] - 2026-11-02

### Added

- **Shared settings IA:** profile/account, Smart Functions, clinical defaults,
  appearance, units, access, and privacy are grouped consistently; account-wide
  case and timetable layout choices are synchronized through the API.

- **Smart intraoperative screens:** Smart and Legacy selection for airway,
  vascular access, monitoring, equipment, technique, and events, including
  block sides and the unilateral spinal.
- **Fluid status summary:** added the Hybrid summary for web, keeping timetable
  aggregates read-only and limiting editing to urine output and blood loss;
  Legacy remains selectable in Settings.
- **Event log timeline:** added the filterable Smart Timeline stream for web;
  today’s chronological event list remains available as Legacy in Settings.
- **SPS — Smart Prediction System:** Likely now, reminders, event search, and
  suggestion cards are available in the web chart and settings.
- **Context links:** reminder-scoped suggestions now connect local anaesthetic,
  induction, TCI, volatile, airway, technique-side, and placement records to
  exact techniques and clinical times. Induction flows ask Sedation or General
  anaesthesia, then the exact technique and airway-device choice where needed.
- **Per-suggestion settings:** every Status-enabled automation has its own
  account-wide switch; new context links are opt-in for the clinician, while
  prebundled lines keep their enabled default.
- **Vital-question settings:** the Vital Questions group now exposes separate
  account-wide switches for hypotension, hypertension, bradycardia and
  tachycardia, without removing the group switch.
- **Clinical display:** invasive-pressure lanes, BIS/TOF scan values, urinary
  catheter and equipment actions, failed devices and lines, and the updated
  event record are shown in the chart and summaries.

- **One anaesthesia record for the summary and the print:** a portrait first
  page (patient, risk, airway assessment, history and allergies, airway,
  vascular access, technique, then the event log and the vitals every five
  minutes), one landscape page with the whole timetable (a lane for every drug
  with its doses, bars for infusions, agents, gas and fluids, episode bands),
  and a closing page (episodes with what was given, drug totals, fluid balance,
  laboratory results, recovery, then the patient's name and ID with room to
  write, and the signatures). It is titled with the hospital's name, grows with
  the case instead of cutting pages off, and keeps deleted entries in the log,
  struck through, with the minute they were deleted. Bulgarian and English
  labels come from Core.
- **Treatment cards and the SPS in the chart:** cards and checklists with doses
  prefilled for the patient, opened in place on the row; an arrest card with an
  instant Give and approximate times; reverse questions, readings, reminders
  and timed follow-ups in one waiting list; a clickable reading chip that opens
  the timetable entry; and the unilateral-spinal baricity pre-set.
- **Warnings:** a malignant-hyperthermia-history warning, the local anaesthetic
  maximum and a latex banner, each with its own switch; a death in theatre sets
  the destination to Deceased and offers End case; dantrolene vials on the MH
  card.
- **Settings:** Automation lists the suggestion groups and vitals questions the
  hospital turned on in Status, each on until the clinician turns it off; three
  defibrillator energy-knob skins under UI.
- **Chart entries:** a jet-ventilation lane, a tourniquet body picker, fresh gas
  flow 0–20 L/min on the slider (typed to 100), and gas changes and shocks
  opened from a card carry the card's tag.
- **Rule editor:** a fixed dose from a weight, and a per-kg fluid rate.

### Fixed

- **Airway selection consistency:** selecting «Без намеса в дихателния път»
  clears selected airway devices and instruments, while recording a device
  clears that state; Smart airway uses the same configured option list as
  Legacy.
- **Equipment reset and ambiguity:** Smart Equipment no longer uses a
  misleading transient checklist; recorded devices/flags are compared with
  suggestions, and preparation markers persist through the API.
- **Airway autosave:** an explicit empty Smart airway list clears the legacy
  compatibility fields as well, preventing removed devices from reappearing
  after reload.
- **Airway events:** the device details panel now opens inline beneath the
  selected card row, and airway additions from both Smart and Legacy record
  the corresponding intubation, reintubation, LMA, or DLT event.
- **Vascular access events:** confirming a line placed by the anaesthesia team
  now records IV line, arterial line, CVC, or PICC events; clicking the selected
  access type again collapses its panel.
- **Suggestion dismissal:** succession and context-link prompts use a
  definitive, persisted case-scoped **Dismiss** action; ordinary clinical
  questions retain **Not now**.

- **Automation collision handling:** linked airway/vascular writes are sent
  atomically with their clinical events, and rapid suggestion answers are
  serialized against the latest local event log so one answer cannot erase
  another.

- **The intraop screen no longer re-renders itself while nobody touches it.** The
  autosave effects listed the page's inline `onAutoSave` arrow among their
  dependencies, so each render of the page restarted the save timer, which saved
  a second later, which changed the page's state, which rendered the page again
  (about five times a second, whatever the case length). The timer now reads the
  newest callback from a ref. Measured on a production build: from 4.9 commits
  a second and 8–12 % of the main thread to 0.1 and about 1 %.
- **Smaller feeds of the same churn:** the live fluid totals keep their object
  when nothing changed, simultaneous preference syncs share one request, and
  unchanged preference keys send no storage event.
- **Text selection:** pressed, held and dragged controls never select text.
- **Bulgarian names:** blood pressure reads Сис / Диас / САН; complication
  picker headings and one name each.

### Changed

- **Bulgarian UI copy:** the interactive chart is labelled «Времева линия»,
  vital signs use «жизнени показатели», and Smart/Legacy labels and clinical
  suggestions use the reviewed Bulgarian wording.
- **Neutral clinical statuses:** airway and vascular summaries use
  «неуспешен опит» and «подмяна» consistently.
- **Cross-app contract:** web edits use the shared Core event projection and
  remain compatible with the mobile app and canonical API field names.

- **Dependencies:** Next 16.4.5, React 19.3.1, `@sentry/nextjs` 11.11.
- **Contact address** is support@lospor.org.
- **Oversize components split** to meet the size budgets, with no change in
  behaviour.

### Removed

- **The two-sheet print:** the fixed A4 landscape sheets that clipped, the
  half-case panel chart with numbered pins, the drug-log and event-list
  continuation sheets and the cap on printed laboratory results. The record
  above replaces them.

## [10.0.2] - 2026-10-29

### Fixed

- **Postoperative score totals:** recovery and item pain totals now project
  the latest click synchronously, preventing stale totals during rapid input.
- **Regression coverage:** added component tests for rapid Steward and FLACC
  scoring.
- **Case-lock cleanup:** repeated release requests and leases removed during
  case cleanup no longer produce false 404/unhandled-rejection noise.
- **Postoperative score rendering:** rapid FLACC/Aldrete/Steward item taps now
  render from the synchronous score projection, eliminating stale aggregate
  totals during interaction bursts, including the recovery score component.
- **Recovery score stability:** recovery score taps now commit the complete
  immediate projection before React Hook Form publishes its next render.
- **Pain score stability:** FLACC item taps now publish through a concurrent-safe
  score snapshot so the total cannot lag behind the last selected item.
- **Dependency security:** upgraded Next.js to 16.4.3, Sentry, Vitest 5,
  Zod, Vite and the related transitive packages; no high or critical npm audit
  findings remain. The remaining low `deepmerge` advisory has no upstream fix.

## [10.0.1] - 2026-10-29

### Changed

- **Maintenance release:** the web app development lint toolchain now uses
  ESLint 10.13.0; the public clinical workflow is unchanged.

## [10.0.0] - 2026-10-28

### Added

- **Preoperative workflow:** section-based forms, ward and medication orders,
  consultation specialties, and an explicit “procedure not yet determined”
  state.
- **Recovery and operating workflow:** paediatric Steward and pain controls,
  Broselow guidance, operating-theatre assignment, unit indicators, drug
  colours and cancellation of a procedure before anaesthesia starts.
- **Intraoperative details:** agent percentage changes and the corresponding
  timetable, summary and print behavior.

### Changed

- Case navigation, layout, search and pagination were tightened around the
  new workflow, with matching English and Bulgarian clinical copy.
- Added workflow controls are now represented in the case sidebar, dashboard
  filters, handover/repeat actions, settings and responsive layout, including
  the new indicators and operating-theatre paths.

## [9.15.1] - 2026-10-20

On Core 9.15.0. No web changes: this release keeps the web app on the same
version as the API and the phone app, whose Start at sheet gained the start
date (the web start already used the chosen date).

## [9.15.0] - 2026-10-19

On Core 9.15.0.

### Added

- **Target-controlled infusions.**
  - **Start:** propofol, remifentanil, sufentanil and alfentanil start as
    **Rate** or **TCI**. TCI asks for the model, Cp or Ce, Eleveld's opioid
    switch, the syringe and the target. A model that cannot apply to the
    patient is greyed out with the reason.
  - **Preview:** what the pump will give in the first 10 minutes and per hour
    is shown before the start.
  - **Change:** opens **New target**.
  - **Pump total:** the infusion's menu takes the pump's own total on the
    stop, or after it, and that total counts.
  - **On the chart:** the bar shows its target and model and a dashed line
    for the predicted concentration.
  - **Totals:** the totals, End case, the record and the print say whether
    each total came from the pump or the model.
- **Infusions with both rates.**
  - **Syringe:** a syringe step with the hospital's presets, or Other with an
    amount and a volume.
  - **Units:** the drug's unit, its other dose unit, or mL/hr, with the value
    carried across and the other rate read out. Both rates are saved.
  - **Totals:** each infusion's mL, "Drug infusions" and "Total in". The
    print adds each infusion's mL.
- **Children's local anaesthetic infusions** in mL/kg/hr. The slider's
  maximum and pills follow the % picked, the pump rate and dose are read out,
  and the pump rate can be typed.
- **Other strengths with sliders.** A local anaesthetic, fluid or mg/mL
  strength typed with Other gets a slider, pills and the drug's range. A
  number outside the range is brought to the limit, and the screen says so.
- **Every refusal is said.** Start Infusion, the rate-change dialog and
  Administer say why they are off: no rate or dose, no strength, or no
  formulation.
- **Preop summary page and printable consent**, when a hospital switches them
  on.
  - **Flow:** Continue in preop goes to the summary. From there you keep the
    case or hand it over, print, or start intraop.
  - **Print:** the A4 print and PDF come in the hospital's layout, A to E.
    Every layout lists the whole questionnaire with every answer.
  - **Consent:** carries the signers that чл. 87 asks for.
  - **Print record:** printing records the text version and fingerprint on
    the case.
- **Planned anaesthesia** on the risk tab, in the intraop menus. It prints on
  the summary, fills the consent's planned-anaesthesia line, and starts
  layout C.
- **Gupta MICA card** beside the risk scores, shown where the hospital
  switched on both its questions. It names a missing input, counts a missing
  creatinine as "unknown", and offers the procedure type the planned
  procedure suggests. Choice questions are asked with their own options.
- **ASA suggestion** shown until a class is chosen, and only on evidence, with
  its reasons in the clinician's language.
- **Paediatric fasting as nil-by-mouth assignments**: the APAGBI minimums in
  one tap, a shorter assignment flagged, and clock times in intraop once
  surgery has started.
- **A date beside the start and end of surgery.**
  - **Stepper:** a day stepper (‹ Today ›), with the start up to 14 days back
    and the end up to 2 days after the start.
  - **Replaces:** the month/year dropdowns and the next-day tick.
  - **Long cases:** a case longer than 24 hours shows a warning.
  - **On the record:** the record shows the day of the case.
- **Bulgarian names for drugs, infusions, agents and fluids**: five switches
  in Settings, saved with the account. They apply on the chart, in the
  allergy warning and on the printed record.

### Changed

- **Paediatric calculations** (BSA, maintenance fluid, resuscitation) moved
  from preop to the intraop preop summary.
- **Score cards take their colour from the score's own band.** Apfel follows
  the PONV consensus bands. The RCRI, Apfel and STOP-BANG questions are
  translated.
- **Bulgarian screens.** Titles read "Оценка по ASA" and "Модифицирана скала
  на Алдрет". The abbreviations АН / СЧ / ДЧ / Темп. are used. Server
  messages, the event log, warnings and the clinical-rule codes are shown in
  the page language.
- **Infusion menu** grouped like the drugs.

### Fixed

- "Cannot be calculated" no longer shows for a route without a weight-based
  dose (intrathecal morphine).
- A local anaesthetic bolus needs its strength, as on the phone.

## [9.14.5] - 2026-10-11

## [9.14.5] - 2026-10-11

### Changed

- **Preoperative form follows the case's own profile**: adults and children
  each have their own hospital profile, so the form shows the questions, the
  order and the required marks of the profile for the case's mode, and
  switches as soon as the mode is changed. On Core 9.14.5.

## [9.14.4] - 2026-10-10

### Security

- **Dependencies patched**: Next.js resolved to 16.3.8 (six high advisories,
  including cache poisoning and server-side request forgery in image
  optimisation), proxy-addr 2.0.8 (critical, GHSA-jqcg-44mw-7w3h), sharp 0.35.5
  (GHSA-wq5f-xc86-pv6w), source-map-js 1.2.2 (GHSA-68fv-2mgg-jv7q), the MCP SDK
  and js-yaml 4.3.2. In-range updates; no behaviour change. braces stays an
  accepted exception in the service-worker build tooling only.

## [9.14.3] - 2026-10-07

### Fixed

- **AI consent for every case, paediatric included.** The case's AI consent
  lived inside the adult advisor, which paediatric mode hides, so a paediatric
  case could never consent and its lab scans were always refused. The consent
  is now its own section, shown whenever any AI feature is switched on; the
  advisor stays adult-only. With every AI feature off in Status nothing new is
  shown.
- **Lab scan errors say what went wrong, in the reader's language.** The scan
  showed the server's English error text whatever the interface language.
  Missing consent, an oversized or unreadable image, the hourly limit, a retired
  model, AI not set up and a timeout each have their own message.

### Changed

- **Warnings for SpO₂, EtCO₂ and low systolic pressure** on the timetable, each
  with its own text (Core 9.14.3).

## [9.14.2] - 2026-10-06

### Fixed

- **Event names in the reader's language.** The timetable's events lane
  translated a whole catalogue name only; a name with a typed detail
  ("Hypotension (treated)") and the PWA's "Anaesthesia start" stayed in
  English on a Bulgarian timetable. The detail is kept as typed.
- **Bulgarian descriptions** under positions and the airway grades (Core 9.14.2).

## [9.14.1] - 2026-10-06

### Fixed

- **A case not yet started is refused before the allergy question.** A dose
  that clashed with a recorded allergy on a case not yet started asked about
  the allergy first; choosing Give anyway was then refused with "start the
  case first", and nothing was recorded. The refusal now comes first, and the
  allergy question only for a dose that can be given.

## [9.14.0] - 2026-10-04

### Added

- **Readiness cockpit.** The case summary lists everything that stops the case
  from being finalized, and what is only worth a look, before anyone presses
  Finalize; each item goes straight to the form section where it is fixed. The
  Finalize button shows how many items block. A refused finalization shows the
  server's list the same way. Ending the case checks the intraoperative items
  first: blockers stop the end, warnings ask. Core 9.14.0.
- **Allergy check when a drug is given.** A bolus or infusion that clashes with
  an allergy typed in preop or accepted from the hospital system asks first,
  naming the allergy and whether it is the same drug, the same class or a
  possible cross-reaction. "Give anyway" records the acknowledgement on the
  dose; "Don't give" adds nothing. It never blocks. Allergies the check cannot
  recognise are listed as not checked automatically. Core 9.14.0.

### Fixed

- **An imported age from the hospital system switches the clinical mode.** A
  paediatric age arriving at an adult case was held back with "Switch to
  paediatric mode first", and switching did not release it, so the age could
  not be added. The age is now ticked like any other value; adding it switches
  the case to paediatric mode (or an adult age to adult mode) first, with the
  same clearing as the mode toggle, and then writes the imported values, so
  imported vitals are kept. The review says what the switch will clear before
  it happens. Core 9.13.9.

### Changed

- Core dependency moved to 9.14.0.

## [9.13.8] - 2026-10-03

### Fixed

- **A refused finalization says what is missing.** A case not yet ended, a
  missing start time, chart entries after the case end and an unconfirmed
  infusion stop each have their own message (Core 9.13.8); they used to show
  "check all required fields". An unfinished section of an existing
  preoperative assessment says it is incomplete, not missing.

### Changed

- Core dependency moved to 9.13.8.

## [1.4.21] - 2026-10-02

### Fixed

- The Hospital EHR adapter's printable protocol request now resolves against
  the finalization snapshot and exposes a read-only record, so the structured
  header and attached document cannot describe different case revisions.

## [9.13.7] - 2026-10-01

### Security

- **Updated Next.js to 16.3.8** in the Web runtime and lint toolchain. This
  clears the critical `GHSA-vcvr-r3jv-pc5j` remote-code-execution advisory in
  `next/og` without an audit exception.
- Release-train E2E now checks out the matching API and PWA release branches
  both while the vendor branch is the PR base and while it is being promoted
  into `main`; it no longer depends on the deleted 9.13.6 feature branch or
  stale client `main` branches while API is intentionally merged last.

## [9.13.6] - 2026-10-01

### Fixed

- **Finalization errors use the shared clinical protocol classifier.** The web
  client keeps its demographics-specific message, explains an already
  finalized conflict, and falls back to a safe localized message for unknown
  server reasons instead of displaying a raw protocol code.
- The long intraoperative chart regression now advances virtual browser time
  instead of waiting 20 wall-clock seconds, reducing CI retries without
  weakening the no-unintended-save assertion.
- The pediatric submit-for-review/finalize regression now sends the same
  intraoperative wall-clock and ISO time fields as the production client.
- The Web client pins Core 9.13.6 and is versioned for the coordinated 9.13.6
  application release.

## [9.13.5] - 2026-09-30

### Fixed

- **The pediatric complete-case regression uses a patient number.** The
  end-to-end submit-for-review/finalize path now supplies the patient identity
  required by the Hospital API, so the test reaches the lifecycle assertions.
- The Web client version header is stamped to 9.13.5 with the package release.

### Security

- **Refreshed the high-severity transitive dependencies** `brace-expansion`
  and `undici` to their patched releases. The application code and clinical
  contract are unchanged.

## [9.13.4] - 2026-09-30

### Fixed

- **Finalization explains incomplete demographics.** A structured
  `incomplete_preop` refusal now identifies missing age, sex, height, or weight
  when the server reports the demographics blocker, instead of showing a raw
  protocol code.

## [9.13.3] - 2026-09-28

### Changed

- Released with API and PWA 9.13.3 as one set. The home medication and
  allergy search now answers from the API's new medication list (NHIS CL009
  plus the BDA products it lacks); nothing in the web app changed.

## [9.13.2] - 2026-09-28

### Fixed

- **A planned change says when it is for.** From a cell after now, the
  infusion menu and the rate dialog read "Propofol · at 14:35" (1.4.14
  appliance test).

## [9.13.1] - 2026-09-28

### Added

- **A running infusion runs on after now.** In a live case each infusion lane
  continues its running bar, dashed, through the cells after now, until a
  planned stop (Core's rule, the same as the PWA's rows). Clicking it opens
  the infusion's menu dated to that cell: Change rate plans a change of the
  same infusion there, Discontinue plans the stop there. An ended case runs
  nothing on.

### Fixed

- **The import review in the clinician's language.** Values the hospital
  sends as codes read as words, and a result's date is its day where it was
  taken, as dd.MM.yyyy in Bulgarian (Core's `describeEhrReviewItem`, shared
  with the phone).
- **The chart's lab dialog knows the case and its AI consent.** Since 9.8.0
  the page gave the intraop form neither, so the lab scan there always asked
  for AI consent the case had already given.

## [9.13.0] - 2026-09-28

### Added

- **Every chart item says whether it is saved:** a clock while queued or
  saving, a red cross when refused, nothing once saved -- bars, doses,
  events, vitals. Refusals are listed until marked seen; totals show "≈"
  while part of them is unsaved.
- **Questions above the chart,** always in view: a stop entered ahead whose
  time came, and entries left after the end, with the same answers as the
  PWA. End case asks the same. Planned changes are drawn as planned.

### Fixed

- Infusion and fluid bars end at their real minute inside the cell; they
  ended 12 px short whatever the time.
- The printed record: doses at their exact minute and the footer date in the
  case's time zone; an unconfirmed stop is said beside its total.
- "Now" on the chart follows the server's clock.
- АН сист / АН диас on a Bulgarian screen.

### Fixed (test coverage review)

- Refused changes are listed with their time in the case's zone, what they
  were and why, from Core -- the PWA's line. A refused edit or deletion
  showed a raw id and no reason.
- "Resume until" is in the case's zone; it used the computer's.
- The save state re-renders the chart only when what it shows changes.
- Removed the per-entry event handlers nothing called: they read the log as
  last rendered, so an edit right after an add could be sent as a second add.

### Tests

- The chart's event journal: one edit in order (removals, edits, additions),
  two edits in one tick, refusals said and undone from the saved log.

### Fixed (release sweep)

- The chart's "now" follows the server's clock from the moment a case opens;
  before, only a save corrected it, so until the first save planned-or-given
  and the now column were read from the computer's clock.

### Included from 9.12.3 (never released on its own)

#### Fixed

- **The printed record and the case summary totalled per-kg infusions on
  1 kg.** They passed no weight: remifentanil 0.1 mcg/kg/min for 25 minutes in
  an 85 kg patient printed as 2.5 mcg. They now use the patient's weights, the
  institution's drug library and the time actually run (Core 9.12.3). The End
  Case dialog's estimated totals had the same fault.
- **The Bulgarian record was partly English.** Month, "Case … · Page 1 of 2",
  the duration ("0 ч 31 мин"), the fluid balance labels (Кристалоиди, Колоиди,
  Биопродукти, Диуреза, Кръвозагуба), the Aldrete rows and the footer date
  (27.09.2026) are now in the record's language. Units stay canonical ("mL").
- **The intraop form used an unrounded ideal body weight** where the PWA and the
  record use it to 0.1 kg, so one infusion could total a few decimals apart.

#### Added

- **New infusions record their weight basis** from the drug library, and totals
  use per-m² body surface area. The dose profile editor says that a basis
  change applies from now on.

## [9.12.2] - 2026-09-26

### Changed

- **Version alignment only, no behaviour change.** Released with API and
  Mobile 9.12.2, which the appliance ships as one set.

## [9.12.1] - 2026-09-26

### Fixed

- **The intraoperative page stopped saving over and over.** With a case open,
  the page could flip between the preoperative and intraoperative steps about
  every 80 ms: the step in the address was written while the case was still
  loading, and each change reloaded it. Every flip reloaded the case and sent
  a save, so the revision and the audit log grew by several entries a second.
  The address now waits for the load. Autosave also no longer sends the
  vitals and drugs list, which are read off the chart (saved as events) and
  made every loaded case look changed.
- **A screen watching another screen's edit writes nothing.** The banner said
  changes would not be saved, but autosave, chart edits and vitals autofill
  still wrote. Chart edits there now say so and are not saved.
- **An ended case can be resumed after it is reopened.** Resume was offered
  only on the page that pressed End case. It now shows for what is left of
  the 30 minutes after the saved end, and always for a case ended
  automatically after 48 hours, which says to resume it if it is still
  running.
- **A case with only a typed start time can be charted.** The start-time
  pattern had lost its backslashes, so such a case (charted before the time
  model, or not yet resolved by the server) said "Start the case first" on
  every edit.
- **The case duration counts from the real start**, not the five-minute row
  it falls in, matching the stored duration.
- **An entry the server refuses is said so and taken off the chart**, instead
  of staying on screen unsaved until the case was reloaded.
- Runtime logs of the chart journal carry a fixed code only.

## [9.12.0] - 2026-09-26

### Changed

- **The intraoperative chart is the saved event log.** Every edit of the chart
  (a dose, a vital, a drag, a stop) is written as exactly the events it
  changes, checked against the timeline rules; the whole chart is never
  saved. Entries are timed by the row they are made in.
- **Several volatile agents can run at once**, each on its own lane; starting
  one offers to switch from the one already running.
- **End case.** Only items marked Discontinue are stopped; a continued fluid
  needs no volume and its total stops at the end. Entries planned after the
  end must be marked happened or not. Resume offers to take back the stops End
  case made.
- **Premedication follows the route.** Changing the route replaces the dose
  with that route's own, even one typed by hand.
- **A bar's end is its stop.** A running infusion, fluid or agent ends at the
  "now" line by itself; dropping its end grip on a column stops it there (a
  planned stop if the column is still ahead), and on a stopped bar moves the
  stop.

### Added

- Planned (future-dated) entries are drawn dashed; a planned stop is marked.
- Lab draws and auto-filled vitals are shown in the event log.
- A case ended automatically 48 hours after it started says so when opened.

### Fixed

- **Vitals autofill** follows the same limits as the phone: at most 30
  minutes back, never the future or past the end, marked, and paused after 60
  minutes without a manual entry.
- **The offline banner flashed while lists were loading.**
- **Lane labels were clipped on the left in Bulgarian.**
- **A running bar was drawn one column past the "now" line.**

## [9.11.5] - 2026-09-25

### Fixed

- **An accepted suggestion keeps its source.** Accepting a suggestion from the
  hospital record, then saving anything else on the form, turned it into the
  clinician's own answer and dropped the link to the record (API 9.11.5).
- **Submitting a case that was finalised elsewhere says so.** The form showed
  "could not be submitted, try again when online" for a case already
  finalised on the phone; it now says the case is finalised and opens it.
  Released with API and Mobile 9.11.5.

## [9.11.4] - 2026-09-25

### Fixed

- **A queued save could be sent twice and reported as a conflict.** When the
  save after an edit and the background sync picked up the same queued change,
  the second copy came back as a conflict and could show the conflict dialog
  for a change nobody else had made. Fixed in Core 9.11.4, which this release
  uses. Released with API and Mobile 9.11.4.

### Tests

- **The institution-flow end-to-end test no longer fails now and then.** After
  an approved department move it signed the clinician in again within the same
  second, and a session issued in that second counts as older than the move.
  It now waits for the next second.

## [9.11.3] - 2026-09-25

### Changed

- **Version alignment only, no behaviour change.** Released with Mobile 9.11.3.
  The web preop form only mounts after the case has loaded and was not
  affected by the reopen autosave issue fixed there.

## [9.11.2] - 2026-09-25

### Changed

- **Version alignment only, no behaviour change.** Released with API 9.11.2.

## [9.11.1] - 2026-09-25

### Changed

- **Version alignment only, no behaviour change.** Released with API 9.11.1,
  which fixes preoperative saves failing after the catalogue upgrade on a
  hosted database.

## [9.11.0] - 2026-09-24

### Added

- **The preoperative form follows the hospital's profile.** Switched-on
  bundled questions appear as compact yes/no rows in the section they belong
  to, in the operator's order, with follow-ups only under a Yes, a required
  marker, per-section progress, sub-headings in long sections, and
  suggestions from the record to accept or reject (only on an unanswered
  question). Switched-off baseline controls are hidden, and a score with a
  switched-off input shows "not available" instead of understating the risk.

### Fixed

- **A refused preop save is no longer shown as "saved offline".** A 4xx is
  read as a refusal and a refused answer is shown beside its field.
- **Required questions are checked when continuing to intraop**, not on
  every draft save.

### Changed

- The preoperative form is split into smaller components (anamnesis card,
  pediatric COLDS card, finalize-undo banner, profile loading) to stay
  within the component size budgets.

## [9.10.7] - 2026-09-23

### Added

- **Shared preoperative assessment contract.** Web now consumes the bundled
  catalog/profile definitions and round-trips relational preoperative answers,
  profile pins, and suggestion state for Hospital 1.4.7.

## [9.10.6] - 2026-09-23

### Changed

- **Shared EHR import contract aligned with Core 9.10.3.** Web consumes the
  coordinated API/Core release used by Hospital 1.4.6 for reviewable vital and
  medication proposals.

## [9.10.3] - 2026-09-20

### Fixed

- **The PeriOp Laboratories badge on the legal documents was the old mark, and unreadable.** It was a 2724x2448 PNG of 161 KB rendered 24 pixels tall, in the stacked lockup, so the wordmark occupied 24 pixels of width and read as a smudge. The replacement is the current horizontal mark at 288x96 and 8 KB: 95% smaller, four times the rendered height so it stays sharp, and 72 pixels wide at that height so it actually reads. The badge was already sized by height with an auto width, so nothing else changed.

## [9.10.2] - 2026-09-16

### Fixed

- **Intraoperative vitals are validated before autosave.** Localized field feedback appears while editing; unusual chartable values (BP, heart rate, temperature) are retained as non-blocking warnings, while hard-invalid device values (BIS, TOF ratio, SpO2) are kept out of the write path. A hard-invalid draft stays visible and blocking in the entry popover instead of silently falling back to a prior reading.

## [9.10.0] - 2026-09-15

### Added

- **Premedication phases renamed.** "The day before" and "Morning before surgery" (Предишния ден / Сутринта преди операцията) replace evening and day-of-operation in the picker, the case summary and the printed sheet. Each entry now exports as its coded drug.
- **Exact planned operation.** Below the planned-procedure field, each chosen group offers its ICD-10-PCS operations (laparoscopic or open, whole or partial…), narrowed by typing, from `/api/search/procedures/codes`. Picking one stores the exact code, which is also its research code; the group alone stays valid. A group picked from the search no longer carries the example code the search matched, which named an operation nobody chose. An imported procedure shows the hospital's code and wording, lists the operations its code crosswalked to first (marked), and keeps the hospital's code when an operation is picked. The planned-procedure line on the record and the printed sheet names a chosen operation, e.g. "Cholecystectomy: Resection of Gallbladder, Percutaneous Endoscopic Approach [0FT44ZZ]".

## [9.9.5] - 2026-09-07

### Changed

- Follows the set. No change in this repository: the API, web and PWA are
  released together and share request contracts, and the appliance's
  `verify:version-defaults` requires the three vendored versions to match.
  9.9.5 exists to publish an API fix — the case-closure cron froze hosted
  deployment at 9.8.0 — and this repository moves with it.

## [9.9.4] - 2026-09-07

### Fixed

- **A failed submit-for-review looked exactly like a successful one.** The
  helper collapsed every refusal and every network failure to `null`, and the
  case wizard advanced to the summary regardless. A case still `IN_PROGRESS`
  with no closure countdown running was then indistinguishable, on the screen
  whose whole job is to say the case is finished, from one that had been
  submitted — and nothing would tell the clinician later either. It returns a
  typed result now; a refusal keeps them on the postop form and says why.

- **A case inside its closure window was labelled "Awaiting postop".** The
  dashboard badge never checked `AWAITING_REVIEW` and tested `intraop.endTime`
  first, so a case in review — which by definition has a finished intraop and a
  complete postop — was shown in the state it had just left, on the one status
  that is time-critical. A case created directly in review has no intraop
  record at all and fell through to "Awaiting allocation".

### Changed

- Allocation readiness now comes from `@lospor/core`'s
  `preopReadyForAllocation`, shared with mobile, rather than a local rule the
  two clients had let drift apart. This client previously required a diagnosis
  and ignored age and sex; it now requires all five.

## [9.9.3] - 2026-09-07

### Changed

- Version only, to keep the api/web/pwa set on one number. The PWA needed
  9.9.2 to serve correctly where it is mounted under a path prefix, and 9.9.3
  to stop the intraoperative screen redrawing itself on every autosave; the
  three are released together and share request contracts, so they move
  together. `LOSPOR_WEB_CLIENT_VERSION` follows. No web change.

## [9.9.1] - 2026-09-07

### Fixed

- **Depends on Core 9.9.1** (unused-import cleanup, no behavioral change).
- Removed an unused import in `rule-display.ts` and a now-unnecessary
  `eslint-disable` in `usePendingCloseCountdown.ts`, found by running
  `eslint --max-warnings 0` for the first time against this repo. No
  behavioral change. `LOSPOR_WEB_CLIENT_VERSION` bumped to 9.9.1.

## [9.9.0] - 2026-09-07

### Changed

- **Depends on Core 9.9.0.**

- **Reaching the case summary from postop is now the action that starts the
  30-minute closure countdown**, not whichever autosave happened to complete
  the last required field. The postop form's "continue to summary" button
  now calls the new `POST /v1/cases/:id/submit-for-review` before advancing;
  the displayed countdown always comes from that response's server
  timestamp, never from this device's own clock (a stale/skewed local clock
  used to make the on-screen countdown disagree with what the server was
  actually doing).
- **The countdown is no longer hidden before finalization is confirmed.**
  Both the automatic finalize path and the "Close Now" button used to clear
  the on-screen countdown the moment the action was triggered, before the
  server had confirmed anything — a failed request (a dropped connection, a
  server error) left the screen showing no countdown and no retry
  affordance for a case the server still considered awaiting review. It is
  now cleared only once the server response confirms finalization actually
  succeeded.
- **Dashboard case list now shows the PeriOp Laboratories mark** alongside
  the LOSPOR product logo on the Terms and Privacy pages, since a legal
  document is about the publishing entity as much as the product.
- **Dashboard stat tiles and filter counts read the server's true counts**
  (`/v1/cases`'s new `counts`), not counts derived from whatever page of
  cases happened to be loaded — a clinic with more cases than the loaded
  page previously saw understated numbers on every tile.
- **"Handovers" means awaiting action by me**, matching the server's
  definition, not "any pending transfer on a visible case" (which could
  include one this person sent and is waiting on someone else to accept, or
  — for an admin/HOD — a handover between two other people entirely).
- **A "Load more" control** fetches the next 200-row page from the server
  and appends it, in the server's own priority order, instead of hard-
  capping the dashboard at the first page. Search and the scope filters
  still only see what has been loaded.
- **Case rows route to the read-only summary, not the edit wizard, for a
  case this reader cannot write to** (`caseIsWritable`, from core) — a case
  handed to a colleague no longer offers Delete or opens an editor the
  server would refuse to save from.
- **A patient's age displays even when it is zero** — the case list used a
  truthy check (`ageYears ? ... : ""`), which hid every neonate's age
  outright; a precisely-recorded age (days/months) now displays via core's
  `displayPediatricAge` instead of always assuming whole years.
- **"Today" and "this month" read the same Europe/Sofia calendar day/month
  everywhere** (`@lospor/core/dashboard-date-scope`) — previously computed
  in whatever timezone the server process happened to be running in, which
  could disagree with the phone app's local-time answer near midnight.
- **Dashboard filter-chip labels are translated** (`en`/`bg`) instead of a
  few of them being hardcoded English text alongside otherwise-translated
  labels.

### Fixed

- `/v1/cases`'s ordering fix (server-side, see the API changelog) means an
  AWAITING_REVIEW case can no longer be pushed off the loaded page by a pile
  of drafts or older finished cases.

## [9.8.0] - 2026-09-06

### Changed

- **Investigations on the printed record is intraoperative now.** The
  preoperative panel is the hospital's own — it came from their laboratory and
  it is in their record. What is not in their record is the gas taken at
  induction and the one after transfusion, which existed here and reached no
  surface at all. Grouped by draw, because `takenAt` is recorded per draw on
  purpose and a merged list cannot tell two readings of a changing patient from
  one contradictory set.

- **Depends on Core 9.8.0** and no longer on a local path.

### Fixed

- **The printed record clipped rather than continuing.** Both A4 pages are a
  fixed box with `overflow: hidden`, so anything past the bottom edge was cut
  off and never printed, with nothing on the paper to say so. Measured through
  a browser against the compiled stylesheet: 120 laboratory results silently
  lost 28, and a hundred drug-log entries lost six — the six nearest handover.

  Laboratory results now cap at 48 and print how many earlier ones are absent.
  The drug log continues onto its own sheets instead, because a result not
  shown can be looked up and a dose nobody recorded on paper cannot. Page
  numbering counts those sheets.

- **The EHR import review says what it does not know:** when a patient was
  matched on the record number alone, and which groups the hospital system
  could not be read for. An empty allergy list reads as reassurance, and it
  must not be the same empty list a failed fetch produces.

- Two dependency advisories (`fast-uri`, `qs`) via `overrides`.

## [9.7.1] - 2026-09-03

### Fixed

- **The app told the server it was version 8.0.0.** It is sent as
  `x-lospor-client-version` on proxied requests and on the live session, and the
  server refuses paediatric case writes with 426
  `PEDIATRIC_CLIENT_UPDATE_REQUIRED` when it is below
  `PEDIATRIC_MIN_CLIENT_VERSION`.

  Frozen at 8.0.0 through nine releases, it was saved from doing harm only
  because the minimum happened to still be 8.0.0 as well. Raising that minimum —
  the ordinary way to require a fix — would have disabled paediatric dosing on
  every browser that already carried the fix, and told the clinician to update
  an app that was already current.

  A test now fails when it drifts from `package.json`, because nothing else
  will: a stale version string breaks nothing on the day it goes stale.

- An unused `zod` import in the postoperative form, which had left lint at one
  warning.

## [9.7.0] - 2026-09-02

### Added

- The EHR import review screen, and fixes for clearing numeric fields.

## [9.6.0] - 2026-08-31

### Changed

- **Lab scanning calls the case-scoped route and no longer asserts its own
  consent.** The request went to `/api/ai/read-labs` carrying `aiOptIn`, which
  the server trusted; it now goes to `/api/cases/{id}/ai/read-labs`, where
  consent is read from the saved case. A photograph of a lab report carries the
  patient's name and EGN and cannot be redacted, so the server checks the record
  rather than the request.

  The capture control therefore needs a saved case. When there is none yet it
  says so, in the same place and style as the existing "enable AI assistance for
  this case" message, rather than silently disappearing — autosave creates the
  case, and the control appears. All three reasons the control can be
  unavailable now live together in `LabScanControls`.

## [9.5.0] - 2026-08-31

### Fixed

- **The lab-report scanner was offered regardless of AI consent.** Scanning
  sends a photograph of the report to the configured AI provider, and a lab
  printout carries the patient's name and EGN in its header — text no
  redaction can reach, because it is an image. The control sat outside the
  `aiOptIn` gate that hides the AI advisor, so a clinician who deliberately
  left the AI tickbox unticked could still send an identifying document
  off-appliance, while the hint beside that tickbox reads "The AI receives only
  structured clinical fields — no names, notes, or free text."
  `LabResults` now takes `aiOptIn`, refuses to act without it, and sends it to
  the server, which independently requires it. Where the deployment allows
  scanning but the case has not consented, the control is replaced by an
  explanation rather than silently omitted, so the feature stays discoverable
  and it is clear what enables it. Manual entry is unaffected by either gate.

### Tests

- `LabResults.capabilities.test.tsx` now separates the two independent gates —
  whether the deployment permits lab-image extraction, and whether this case
  consented — and asserts that no capture path is rendered when consent is
  absent even where the deployment allows it.

## [9.4.0] - 2026-08-29

### Fixed

- **Correcting a case from pediatric to adult could trap the clinician in a
  permanent "saved locally" draft while the server was reachable.** Selecting
  Adult cleared `ageValue`/`ageUnit` with `undefined`, which is dropped from the
  patch rather than sent as a clear. The server kept the precise pediatric age
  it already held, that age outranked the submitted adult age, and it refused
  the write every time. The outbox could not recover — its conflict retry only
  self-heals when the server supplies a fresh revision, which a domain refusal
  does not carry — so the rejection was re-stored and reported as "waiting for
  connection". The clear is now an explicit `null` that reaches the server.

  The age fields had to become nullable in the same change: `z.coerce.number()`
  runs `Number(null)`, so without it the clear would have been recorded as age
  0, i.e. a newborn.

  The under-18 rule is unchanged. A genuine thirteen-year-old still cannot be
  recorded as an adult; what is fixed is correcting age and mode together.

- **These refusals no longer claim the patient's age contains identifying
  information.** Any unrecognised blocked-save reason fell through to the
  generic personal-data wording.

- **The clinical address looped on a phone where the web app and the PWA share
  a hostname.** The mobile redirect was built from the configured PWA origin
  and discarded its path, so `/` redirected to `/` until the browser gave up.
  The configured path is preserved, `/cases` and `/dashboard` now serve the
  responsive web app on a phone rather than being redirect targets, and a
  redirect whose destination equals the incoming URL is refused outright — so
  this class of loop cannot be reintroduced through configuration. This path
  had no test coverage, which is why it survived; it now has nine tests.

- The cross-app CI contract reported "CI workflow has no e2e job" on any CRLF
  checkout, and an ordering guard beside it passed silently whenever either
  marker was absent, because `-1` compares less than every real index.

### Changed

- The mode-mismatch action names its destination. "Switch mode", sitting beside
  a warning about the mode just chosen, reads as an offer to override the
  warning rather than as the correction it performs.
- Repinned to `@lospor/core` v9.4.0.

## [9.3.1] - 2026-08-24 - 1.2.0 public Web/PWA wave

- The Hospital E2E suite no longer carries the public demo's registration
  expectation; it requires `SELF_REGISTRATION_DISABLED` and uses the private
  Status activation journey for account creation.
- The full Web E2E suite now proves the Hospital local activation journey from
  private account creation through replacement-link invalidation, one-use
  password selection, login, durable onboarding acceptance after reload, and
  active directory state without public registration or an email provider. The
  semantic onboarding dialog also prevents the first-visit tour from racing it.
- The research E2E suite now drives the private Status grant routes: an HOD is
  denied before issuance, receives institution-scoped aggregate-only access,
  remains unable to inspect cases, and is denied immediately after revocation;
  failure cleanup restores that denied precondition before a CI retry.
- The Hospital research E2E policy now denies an HOD without an explicit
  `ResearchAccessGrant`; departmental clinical authority no longer masquerades
  as implicit research permission in the release test suite.
- The Web harness now uses isolated configurable ports and refuses to reuse a
  running public-demo Web/API server. Its Pixel-5 project is named
  `mobile-web`; actual Expo PWA coverage remains in the separate `apps/pwa`
  Playwright suite.
- The administrator audit view now consumes the API-owned action catalog,
  renders every known action in Bulgarian or English, and offers the complete
  catalog as filters. Its versioned runtime parser fails closed and never
  renders raw audit JSON, internal target IDs, or server error prose.
- The password-setting screen accepts Hospital operator-issued activation and
  recovery tokens from the URL fragment. Fragments are not sent in HTTP
  requests, keeping these one-time secrets out of Caddy and Web access logs;
  existing email reset links using `?token=` remain compatible.
- Adult and pediatric prospective calculation guidance now follows the
  appliance policy independently. When disabled, quick doses/rates,
  concentrations, calculations, advisories, and prefilled values disappear;
  clinicians can still record a manual value and existing case history and
  ruleset provenance remain unchanged.
- Every finalized eligible case now follows the appliance-wide LOSPOR Central
  policy automatically; the per-case include/exclude choices are gone. The
  bilingual case panel offers only confirmed withdrawal or resend to the
  clinician who finalized the case, the department HOD, or Admin, and remains
  absent from Mobile/PWA. The case page mounts it only for a delivery state the
  API already returned to that session, so a clinician who created a case and
  handed it on sees no control at all. A privacy-minimal paginated Web page
  lists exactly the cases within that authority without reopening the clinical
  record.
  It reads and writes the strict version-2 Hospital API contract and fails closed
  if access disappears or a response contains unexpected fields. Patient
  identifiers, pseudonyms, raw batch identifiers, free-text
  audit detail, reason codes, and raw delivery errors are never rendered.

## [9.3.0] - 2026-08-20

### Added

- **Anyone can hand a case to a colleague.** The control rendered only for a
  head of department or an administrator, so a registrar who had done the
  pre-assessment had no way to pass the case to the consultant who would
  anaesthetise it. The handover still happened at the end of the shift — just
  nowhere the register could see it.

  The role now decides what handing on *means* rather than whether it is
  offered: a head of department assigns and the case moves at once; anyone else
  sends a request, and the case stays theirs until it is accepted. The button
  and the line above it say which of the two is about to happen, because
  believing a case has left your list when it has not is the misunderstanding
  that matters here.

- **Withdrawing an offer nobody answered.** A case offered to a colleague on
  annual leave could not be offered to anyone else while the request stood.
  Offered only to the sender: a head of department, who can see the whole
  department's cases, was previously shown the control on handovers addressed
  *to them*, where the server correctly refused and the button silently did
  nothing.

- **Handover history on the case.** Who has held it and who moved it, including
  the number it carried before, readable by the clinicians involved rather than
  only by an administrator running a query. Renders nothing on a case that never
  changed hands, which is most of them.

- **Cross-application end-to-end tests.** The web app and the phone app share an
  API and had never been run against each other, so "I typed it on the ward
  computer and it was not on my phone" had no test that could catch it.
  `npm run e2e:crossapp` starts both, carries one assessment between them
  section by section and mid-section, and asserts the save left the browser
  rather than only that the field looks right.

### Fixed

- **A refused handover said nothing at all.** Every refusal the server can give
  — the case is already waiting to be accepted, the recipient is at another
  hospital, the case is finalised — landed as nothing happening: panel open, no
  message, no change. The only available reading was that the button was broken.

- **A finalised case offered a handover it could not accept.** The server refuses
  to move an attested record, so choosing a colleague and pressing the button
  did nothing. The control is no longer shown on a finalised case.

- **The audit screen could not show handovers.** Its filter is a whitelist and
  none of the `CASE_TRANSFER_*` actions were in it, so the one screen built to
  display this trail could not select it.

## [9.2.0] - 2026-08-18

### Changed

- **A risk score says how much of it was actually asked.** The calculators treat
  an unasked criterion as absent — deliberately, and documented: a question
  nobody put to the patient must not count toward an RCRI, Apfel or STOP-BANG.
  But the card showed only a number and a colour band, so "RCRI 1 — low" read
  identically whether five criteria had been answered "no" or never asked at
  all. The storage layer stopped conflating the two in 9.1.0; the surface a
  clinician looks at still did.

  Each card now says how many of its criteria were answered, and only when some
  were not. The score and the band are unchanged: suppressing them would trade
  one misreading for another, and a partial score is still the best available
  estimate as long as it says what it rests on.

  Only criteria that can be "not asked" are counted. `highRiskSurgery` and
  `emergencySurgery` stay binary by design, and BMI, age and sex are derived
  rather than asked.

- **The AI advisor opt-in is translated.** Both its label and its privacy note
  were hardcoded English inside a form where everything else is translated, so a
  Bulgarian-locale clinician met two sentences of English at the one control
  that decides whether clinical data leaves the installation.

- **An unconfigured AI provider says so.** The advisor reported a 503 as a raw
  status, which read like a fault. A hospital appliance refuses outright and any
  installation without a key answers the same way; both now say what happened.

- Pins `@lospor/core` 9.2.0, whose case contract can now express that a risk
  criterion was never asked.

## [9.1.1] - 2026-08-17

### Changed

- Version alignment with the API fix for clinical questions answered "not
  asked" being rejected at the API boundary and dropped. No web change was
  needed: the form was sending the right thing, and the API was refusing it.

## [9.1.0] - 2026-08-16

### Changed

- Clinical yes/no questions are asked with three answers instead of a checkbox:
  yes, no, and not asked.

  A checkbox cannot say "nobody asked". Unticked meant either a recorded "no" or
  a field the clinician never reached, and both were saved as a documented
  negative.

  Converted: seven history rows, the twelve RCRI / Apfel / STOP-BANG criteria,
  four airway features, three POVOC rows and postoperative nausea. The airway
  features were toggle pills, where a single toggle could not express three
  states — a feature nobody looked for rendered identically to one looked for
  and absent.

  An unanswered row says so, and tapping the chosen side again clears it: without
  that, the only way back from a mis-tap is to record a different wrong answer.
  Only a positive finding is coloured, so a recorded "no allergy" does not paint
  the row like an alarm.

- The preop and postop form schemas and `dbPreopToForm` / `dbPostopToForm` stop
  coercing null to false. Without that, reopening a saved case and letting it
  autosave converted every unasked question into a documented no.

- `emergencySurgery`, `highRiskSurgery`, the vitals "unobtainable" ticks and the
  monitoring and equipment flags stay checkboxes. They are marks a clinician
  makes, not questions put to a patient. The risk calculators still treat an
  unasked criterion as absent, since it must not count toward a score.

### Fixed

- `docs/data-model.md` stated the OMOP export `source_version` was 3.5.1. It had
  been 3.7.0 for some time and is now 3.8.0.

## [9.0.1] - 2026-08-11

### Fixed

- **Production builds no longer depend on Google serving font files.**
  `next/font/google` downloads the woff2 files during the build, and Google
  rotates the hash in those URLs when it reissues a font. A deploy whose build
  cache still held the older stylesheet requested files that returned 404, and
  the failure surfaced as 36 `Can't resolve
  @vercel/turbopack-next/internal/font/google/font` errors — which read as a code
  defect and are not one. This broke a production deploy and a CI run.

  Roboto and Geist Mono are now served from this repository (90 kB, subsets and
  unicode-ranges copied from Google's own stylesheet). The build output contains
  no reference to `fonts.gstatic.com` at all, and the appearance snapshots match
  unchanged, which is the evidence rendering is identical.

- **The dashboard visual test masked nothing it claimed to.** The locator was
  `main section` last, and the case list is a Card, not a section, so every case
  counter stayed in the comparison. That is why the Windows and Linux baselines
  disagreed about how many cases existed rather than about rendering.

- **The onboarding tour raced the dashboard screenshot.** It starts on a 900ms
  timer and the suppression flag was set after navigation, too late to stop it.
  Two CI runs of identical code produced one dashboard with the tour open and one
  without. Now set before any page script runs.

### Note

No behavioural change for clinicians. Everything here is about builds being
reproducible and tests being able to fail honestly.

## [9.0.0] - 2026-08-11

### Fixed

- **Reopening an unfinished case silently dropped what had been saved.**
  "Elective surgery" and the AI consent flag came back blank, along with score
  inputs, the unable-to-obtain flags, the physical exam report and the notes.
  Every persisted field is now restored, behind a field matrix that names any
  field it cannot account for — so a future field added to the form fails the
  suite by name rather than going missing in silence.
- **A patient not yet scored in recovery was shown as 0 out of 10** — the worst
  possible Aldrete, in alarm red — because an unrecorded score was treated as a
  real one. An unassessed recovery now renders neutrally. An age of 0 also
  survives, instead of being dropped by a truthiness check.
- **A blocked postoperative save still advanced to the summary** and started
  the countdown that finalises the case, so work the server had refused looked
  finished.
- An invalid `?step=` produced `NaN` and rendered an empty page over a real
  case. It now falls back to the step the saved data implies.
- Failed case loads and refused unfinalise attempts now say so instead of
  failing quietly.

### Changed

- `@lospor/core` moved to v9.0.0, and is installed from the published tag
  rather than `file:../lospor-core`. That path is a sibling directory which
  only exists on a developer machine: CI never checked lospor-core out, so
  `npm ci` could not install at all and a green local run proved nothing about
  whether the app builds anywhere else.
- Paediatric dose ambiguity, the infusion route filter, the option-metadata
  reader and the wall-clock-to-column conversion now come from core instead of
  being kept here as a second copy. Two of those copies had already drifted
  from the phone's.
- The end-to-end seeder and the suite now read one `E2E_DATABASE_URL`. They
  previously disagreed the moment anyone set it — the seeder used a hard-coded
  Docker container while Playwright tested whatever the variable named, so CI
  seeded one database and tested another.

### Internal

- `IntraopTimetable.tsx` reduced from 4,236 lines to 2,498 by extracting the
  rules it contained — dose precedence, ambiguity, flyout state, drag state —
  and the lane renderers, each with its own tests. The extractions that paid
  were the ones that pulled out a rule; the remaining overlay prop-passing was
  left alone rather than split for the line count.
- A component size budget that ratchets downward, so the big components cannot
  quietly grow back.
- End-to-end coverage for the intraop chart, including the four infusion drags.
  Every chart assertion is negative-controlled: the first drag test written
  here passed while the drag was landing on a handler-less element, so each one
  is now checked against a deliberate break.

## [8.5.0] - 2026-08-07

### Fixed

- **Live case updates could stop for the rest of a session.** `LiveCaseUpdater`
  polls through `createSingleFlightPoller`, which re-armed only inside the
  in-flight poll's `.finally()`. One request that never settled left the poller
  permanently asleep, so a case being edited elsewhere silently stopped
  refreshing. Fixed by repinning to core v8.5.0, which puts polls under a
  watchdog.

## [8.4.0] - 2026-08-06

### Changed

- Version aligned with the 8.4.0 release train. No behavioural change: the web
  app always has the search endpoints available.

### Added

- A lint rule forbidding `@lospor/core/vocabulary` here. It is ~2.6 MB of ICD-10
  and procedure data bundled for the mobile app, which has no network to fall
  back on; importing it on the web would ship the whole table to every browser
  for no benefit.

## [8.3.2] - 2026-08-06

### Fixed

- **Premedication for a child was dosed as an adult.** The picker took only a
  drug list and a dose table, with no clinical mode, weight or age, so a
  paediatric case was offered the adult library unchanged — a gram of
  paracetamol for a 12 kg two-year-old. It now rebuilds every entry from the
  child's own weight and age through the shared resolver in `@lospor/core`, so
  this and the mobile sheet cannot disagree about a dose.
- Drugs that should not be given to a child are shown disabled with the reason
  rather than at an adult dose — codeine, aspirin under 16, tramadol under 12.
  Drugs with no paediatric rule are dropped rather than shown at their adult
  amount, and a child with no recorded weight gets a prompt for one instead of
  a number.
- A calculated dose shows the arithmetic behind it — `15 mg/kg × 14 kg`, plus
  the cap when it bit — so it can be checked at a glance.
- Changing the route recalculates the dose. Oral midazolam is 0.5 mg/kg and
  intravenous is 0.05; the previous number used to stay on screen across the
  change, a tenfold error waiting to be confirmed.

## [8.3.1] - 2026-08-05

Requires `@lospor/core` v8.3.0 and LOSPOR API v8.3.1.

### Fixed

- **The institution dropdown pushed the registration form off the screen on a
  phone.** The panel carried a minimum width of 90% of the viewport, meant to
  give long hospital names room on a desktop. On a phone that is wider than the
  card the field sits in, so the panel — anchored to the left edge — spilled
  past the card and off the screen. The page gained horizontal scroll and the
  form appeared with its labels sliced off down the left side. It now widens
  only from the `sm` breakpoint up, where there is room to.
- Long hospital names now ellipse instead of forcing every row wider than the
  panel. `truncate` cannot shrink a flex item below its own text without
  `min-w-0`, and Bulgarian hospital names are long enough to hit that.
- **Registration and password reset no longer claim an email was sent when it
  was not.** The API has always reported `emailSent`; both screens ignored it
  and said "check your email" regardless, sending the clinician to look in a
  folder that would never contain anything. An address that does not exist
  still reports success — that is the anti-enumeration behaviour and it is
  unchanged, because the API only reports a failure when it genuinely tried to
  send and could not.

## [8.3.0] - 2026-08-05

Requires `@lospor/core` v8.3.0 and LOSPOR API v8.3.0.

### Added

- **Ask to join a department, and a queue for whoever decides.** The settings
  menu files a request instead of relabelling itself; the admin page gains the
  queue, shown to administrators and to the head of the department being joined.
- **Leave institution**, in the settings menu. Confirms first, then reports
  where you landed rather than a pending request — leaving needs nobody's
  approval. Hidden if you are already in "Без институция".

### Fixed

- **The recovery form showed a bare " / 10" with "keep monitoring" beside it
  when nothing had been scored**, which reads as an assessment that was never
  made. It now shows "—" and no verdict until all five components are recorded.
- **Registration said the institution was optional while the server required
  it**, so an empty box produced a generic "Invalid request" with nothing
  pointing at the field. It is now required, names "Без институция" as the
  answer when none of the hospitals fit, and falls back to it outside Bulgaria
  when the "Друго" row is missing.
- The admin page no longer sends a head of department away. It used to bounce
  anyone whose user list returned 403, which locked them out of the one queue
  that was theirs to act on.

### Testing

- The end-to-end suite goes from 5 tests to 48, across a cast of five identities
  in two institutions — because every rule this release adds is a rule about
  *who*, and the assertion that matters is always that somebody else is refused.
  New specs cover the institution flow, case visibility across a move,
  finalisation gates, the Aldrete defaults, admin-page scope, paediatric mode,
  the ruleset authoring scope guard, offline sync, print and PDF, and research
  access.
- The suite now runs on every pull request, not only in the release gate.

## [8.2.1] - 2026-08-05

Requires `@lospor/core` v8.2.1 and LOSPOR API v8.2.1.

### Fixed

- Weight, height and temperature steppers show a value to the precision it is
  entered in. Any range with a sub-unit step previously rendered through
  `Math.round`, so a 0.5 kg ladder read "5 5 6 6 7 7". See `@lospor/core`
  v8.2.1; the fix reaches every `ConvertedStepper` in the preop, postop and
  intraop forms.

## [8.2.0] - 2026-08-05

Stops the forms inventing clinical data, and closes a login loop.

Requires `@lospor/core` v8.2.0 and LOSPOR API v8.2.0.

### Fixed

- Preop and postop forms no longer pre-fill observations that were never taken.
  Vitals and demographics were seeded with generated values, so a form opened
  and saved recorded numbers nobody measured, indistinguishable from real ones.
  Autosave no longer writes a record on first mount, so opening a case and
  closing it again leaves nothing behind.
- Imported lab rows are shown as the report printed them, and rows whose unit
  was not recognised are no longer pre-ticked for acceptance.
- A stale session cookie no longer traps sign-in in a redirect loop.

### Changed

- The clinical rule editor no longer offers the retired `PEDIATRIC_DRUG_DOSE`
  format, which it also selected by default for every new rule. New rules start
  as a drug profile; an existing rule of the old kind still opens for editing.
- Data-handling wording describes cases as pseudonymised rather than anonymous,
  which is what they are: no name or identifier is stored, but a case remains
  linked to its author and institution.

## [8.0.0] - 2026-08-04

First stable release. Adds pediatric clinical mode and the clinical ruleset
editor.

Requires `@lospor/core` v8.0.0 and LOSPOR API v8.0.0.

### Added

- Pediatric preop sections and pediatric-aware intraop dosing.
- Clinical ruleset editor with a visual profile preview: you see the widget the
  clinician will actually get, and click a pill, slider or field to edit it,
  rather than filling in a form that describes it.
- Published rulesets now offer an editable copy instead of appearing locked.
- Pediatric rule rows are grouped by drug, so a profile reads as one thing.

### Fixed

- The now-marker is measured from the floored grid origin. A case started at
  22:37 belongs to the 22:35 column, so measuring from 22:37 drew the marker on
  the 22:35 gridline and left it up to 4:59 early for the whole case.
- Ruleset-hidden fluids are hidden from the picker but kept in the lookup maps,
  so a fluid recorded earlier in the case still resolves its volumes and routes.

### Changed

- The intraop clock and vitals autofill are extracted from `IntraopTimetable`,
  with tests covering overnight wrap and the rule that autofill never overwrites
  a recorded observation.
- An encoding guard test fails the build on cp1251 mojibake reaching the UI.

## [7.3.0] - 2026-07-28

- Identifies web sessions as v7.3.0 for the serialized clinical-write and
  revision-manifest API release.
- No clinical workflow or visible web behavior changed in this compatibility
  release.

## [7.2.1] - 2026-07-27

- Updated Next.js, PostCSS, Sharp, shadcn tooling, and transitive dependencies to patched releases.
- Cleared the web dependency audit and moved CI to Node.js 24 actions.
- Clinical behavior and persisted data contracts are unchanged.

## [7.2.0] - 2026-07-27

- Coordinated research-governance contract release. The clinical web workflow
  and persisted case data are unchanged.
- The standalone Database now receives aggregate and case-level data through
  separate permission-scoped API contracts and immutable export jobs.
- No production deployment is included in this local release preparation.

## [7.1.0] - 2026-07-27

- Clinical screens, summaries, print views, search surfaces, and intraoperative
  tools now resolve stable codes through the canonical Core English/Bulgarian
  display registry.
- Raw enum and database labels no longer leak into clinician-facing web views;
  persisted values and API identities remain unchanged.
- The product navigation links to the standalone LOSPOR Database research
  interface.

## [7.0.1] - 2026-07-25

- Settings now downloads the complete personal-data ZIP archive through a
  checked request and displays an error if archive generation fails.
- Export wording no longer describes the download as a capped JSON file.
- Coordinated API contract and release-gate verification for v7.0.1.

## [7.0.0] - 2026-07-25

### Changed

- Web is now an API-backed browser client. Database access, Prisma,
  authentication services, email, AI, PDF generation, audit persistence,
  OMOP, migrations, and maintenance jobs live in `lospor-api`.
- The temporary `/api/*` compatibility address forwards to the dedicated
  versioned API without duplicating backend behavior.
- Production uses `https://api.lospor.org`; the web deployment no longer needs
  database or API signing secrets.

### Release

- Deploy and verify API V7 before deploying this web release.
- No new V7 database migration is required.

## [6.0.0] - 2026-07-24

### Changed

- Clinical catalogs, offline fallback records, labs, ASA/risk decisions,
  readiness checks, Aldrete/handover rules, summaries, timing, units, account
  policy, and search contracts now come from Core.
- The database remains the runtime catalog mirror. Seeding imports Core and
  applies non-destructive upserts instead of maintaining a second authored
  option library.
- Option loading, lock leases/takeover, polling, and revision/conflict headers
  use shared Core controllers with web storage and HTTP adapters.
- Finalization blocks on hard requirements, presents one shared warning list,
  and reconciles relational rows before writing the immutable snapshot.
- CI rejects copied fallback catalogs, hardcoded clinical option arrays,
  duplicated threshold functions, aliases, and timetable interval arithmetic.

### Fixed

- A PII-rejected field now remains visible locally with its specific reason
  beside the field and in autosave status. Safe fields continue saving, and
  the rejected value is retried only after it is edited.
- Uppercase ICD-10 diagnoses and comorbidities selected from the coded
  catalogue no longer trigger the probable-name heuristic. EGN, long-number,
  date, and email checks still apply.
- The gas-settings bar now shows each FGF/carrier-gas/FiO2 change at its
  five-minute column, uses the same rounded edges as other timetable bars, and
  allows editing from any active cell.
- Gas start, change, and stop rows in the web event log now show clinical
  descriptions instead of raw `gas_start`/`gas_change` type names.
- Live timetable clocks and event columns use persisted `startedAt` instants,
  never a bare `HH:MM` reconstructed against the browser or server clock.
- Routine form autosave no longer sends a competing whole-timetable snapshot.
  Legacy snapshots without a trusted start remain readable and cannot create
  future synthetic events.
- Added a dry-run shifted-event report plus a separately guarded, audited
  tombstone repair command. No repair runs automatically.
- Legacy `GENERAL_COMBINED` cases are returned and persisted as canonical
  `GENERAL_BALANCED`, while existing translated display labels remain valid.

### Release

- No database migration is required.

## [5.6.1] - 2026-07-24

### Changed

- Case-detail and intraoperative timetable types now come from the shared Core
  package, removing parallel web/mobile definitions that could drift.
- Legacy number-or-text infusion rates are normalized explicitly before totals,
  dragging, or rate editing.

### Release

- No database migration is required.

## [5.6.0] - 2026-07-23

### Added

- The web/PWA case editor now uses the shared Autosave Manager for section
  saves, event appends, event edits, and event deletions. IndexedDB stores each
  operation before it is sent.
- Preop, intraop, and postop records now carry monotonic `syncRevision`
  counters. Event writes reserve the expected revision atomically before
  rebuilding the timetable projection.
- Targeted `PUT`/`DELETE /api/cases/:id/events/:eventId` operations replace the
  old whole-log edit/delete path.
- Reopening a case reapplies queued fields and event mutations over the server
  snapshot. Finalization waits for the case queue to drain and refuses to close
  a case with unsynced work.

### Fixed

- Simultaneous autosave, offline replay, and timetable event writes can no
  longer race through separate client queues.
- Idempotent projection rebuilds no longer advance a revision when the
  projected timetable and fluid totals are unchanged.
- Deleting a draft also removes every queued operation for that case.

### Database

- Added and applied the development migration
  `20260723000000_autosave_manager_revisions`. Production was not migrated or
  deployed during this local implementation pass.

## [5.5.1] - 2026-07-23

### Fixed

- Intraoperative vital auto-fill now uses the shared core planner instead of
  web-only copy logic. If the browser resumes after missing more than one
  5-minute tick, every skipped empty vital column is filled and persisted as a
  `vital` event.
- The Auto-fill vitals setting is now the master switch: turning it off also
  clears Auto-fill BP & HR and Backfill on reopen, preventing hidden stale
  options from reactivating later.

### Release

- Web, mobile, core, and docs are aligned on the common `5.5.1` release line.
  No database migration is required.

## [5.5.0] - 2026-07-23

### Fixed

- Web cookie sessions and server-rendered clinical pages now revalidate against
  the live account row before using role, institution, deletion state, or the
  password-reset epoch. A deleted user, stale reset-era session, or demoted
  administrator is refused on the next request path that can await the database.
- OMOP export now selects `startedAt`, `endedAt`, and `timezone` from
  `IntraoperativeRecord`, so visit and observation-period dates use the real
  operation instants when present. The export contract moves to
  `source_version` `3.5.1`.
- Current mobile sync docs now describe the production version-polling live
  refresh path instead of the removed `/api/cases/[id]/stream` SSE endpoint.

### Release

- Web, mobile, core, and docs are aligned on the common `5.5.0` release line.
  No database migration is required.

## [5.4.2] - 2026-07-22

### Fixed

- **Whole-number weights were rejected.** Raising the weight floor to 0.5 kg in
  5.4.1, while the step stayed at 1, put every accepted value on a half-kilo —
  so entering 105 kg was refused with "the two nearest are 104.5 and 105.5".
  The step is now 0.5 kg, so whole and half kilos are both valid. This was the
  only picker affected; it is the only one whose minimum is not a whole number.
- The picker/API agreement test now also checks that a whole number lands on
  each picker's grid, not only that the range ends are accepted — the gap that
  let the weight step through.

**Deployment:** re-seed the option library
(`npx tsx scripts/seed-option-library.ts`) so the corrected step reaches an
existing database.

## [5.4.1] - 2026-07-22

### Fixed

- **A single out-of-range value could destroy an entire preoperative
  assessment.** The height slider on the web could be dragged below the
  30 cm the record accepts. Creating a case validated all-or-nothing, so that
  one value made the whole request fail and **no case was written at all** —
  meaning there was no draft to come back to, and leaving the page lost
  everything typed. Creating a case is now lenient in exactly the way saving an
  existing one has been since 5.2.1: the offending value is refused and named,
  everything else is stored.
- **Four pickers offered values the record refuses.** Systolic pressure started
  at 1 where the minimum accepted is 40, diastolic at 1 against 20, heart rate
  at 1 against 10, and temperature at 0 against 25. Dragging any of those
  sliders to the bottom produced a save that could not be stored. Every picker
  is now bounded by the same figures the API enforces, and a test feeds each
  boundary through the real validator so the two cannot drift apart again —
  that test is what found these four.
- **A refused value is now visible where it was typed.** The server has reported
  rejected fields since 5.2.1 but the web app never read them, so a refused
  value was dropped in silence while the form looked saved. The field is now
  outlined and carries the accepted range — "Not saved — must be 30–250 cm"
  rather than "Invalid request" — and the message stays until the value is
  corrected, so it cannot be missed by leaving the screen.

### Notes

Reporting a refused value can never interrupt charting: a missing, malformed or
unrecognised response is ignored rather than surfaced, and nothing on this path
blocks a save or navigation.

**Deployment:** the option library must be re-seeded
(`npx tsx scripts/seed-option-library.ts`) for the corrected picker bounds to
reach an existing database. Without it the app falls back to the bundled
snapshot, which is already correct.

## [5.4.0] - 2026-07-21

Start and end times are now stored as real instants with the timezone they were
entered in. **This release alters the production database** (additive only).

### Fixed

- **The start time could lock itself to 00:00 with no way to correct it.** Reach
  the intraoperative screen, change anything at all — a monitoring checkbox is
  enough — leave, and come back, and the field showed a locked "00:00". The
  column could not represent "not started yet", so the first save wrote a
  fabricated midnight; because that is a real date as far as the code is
  concerned, every check that asked "has this case started?" answered yes. The
  same fabricated value could also be written by logging a single event.
  "Not started" is now genuinely empty, and the field stays editable until a
  time is actually entered.
- **The chart origin was an hour or three out, depending on where you were.**
  Start times were kept as a bare wall clock — "08:00" and nothing else — while
  everything charted against them is a real moment in time. Combining the two
  put the origin out by the local UTC offset, which in Bulgaria meant the
  correction shipped in 5.3.0 failed its own consistency check every time and
  quietly fell back to the previous behaviour. It only ever worked in a zone at
  UTC+0. Times are now stored with their zone, so the chart begins where the
  clinician said it began, anywhere.
- **Elapsed duration was computed from the clock face rather than elapsed time,**
  so a case spanning a daylight-saving change was an hour out.
- Finalising a case now genuinely blocks when no start time was recorded. That
  check existed but could never fire.
- The research export no longer emits a fabricated date as the day of surgery.

### Changed

- `IntraoperativeRecord` gains `startedAt`, `endedAt` and `timezone`. The
  previous `startTime`/`endTime` columns are kept and still readable, and
  records written before this release are unchanged — their timezone was never
  recorded, and inventing one would produce a timestamp indistinguishable from a
  real one. Nothing is rewritten or guessed.

### Added

- `npm run smoke:start-time` — the real HTTP path: a save that never mentions
  the start time must not invent one, a local time must resolve to the correct
  instant, and neither a later save nor a malformed value may disturb a stored
  time.
- Timezone and daylight-saving coverage across UTC−5, UTC±0, UTC+3 and UTC+9,
  including both clock changes and the hour that repeats in autumn.

### Migration

`20260721180000_intraop_real_instants` — additive: adds the three columns and
drops `NOT NULL` from `startTime`. No data is rewritten.

## [5.3.0] - 2026-07-21

Remediation of an external code review, plus a parity pass over the intraoperative
surface. **This release alters the production database** (see Migration below).

### Fixed

- **Transferring a case to a colleague could fail outright.** Case codes are per-user
  sequences that both begin at `0001`, so whenever the recipient already held the
  incoming code the insert violated a unique constraint and returned 500. The case
  is now renumbered into the recipient's sequence only on a genuine clash, the code
  it previously carried is recorded on the transfer, the institution travels with
  it, and the whole thing happens in one transaction.
- **Deleted accounts kept working until their token expired.** A session issued
  before deletion continued to authenticate. Deleted accounts are now rejected at
  the door, and role changes take effect on the next request instead of the next
  login.
- **The live chart could disagree with itself across devices.** Three different
  definitions of "column 0" were in play: the browser anchored the chart to the
  start time you typed, the server anchored the stored projection to the first
  event recorded, and the phone drew the server's columns under the browser's
  labels. Start a case at 08:25 having entered 08:00 and the chart began in a
  different place depending on where you opened it. The start time you enter is
  now the single origin everywhere — nobody charts at the moment of induction.
- **Live updates never worked in production.** The mechanism was a server-sent
  event emitter held in process memory, which cannot work on serverless
  infrastructure; the web app had no fallback at all, so changes made elsewhere
  never appeared. Replaced with a cheap version endpoint both clients poll.
- **A typo in a numeric field silently erased the stored value.** Entering
  `12abc` parsed to "not a number", which was written as an empty value with
  nothing reported back. Unparseable input is now refused and named, like any
  other rejected value.
- **The intraoperative chart displayed internal key names as row labels.** The
  entire `intraop.timetable.*` namespace was missing from both language files, so
  rows read `intraop.timetable.drugs` instead of "Drugs". A test now scans the
  source and fails if any translated string is missing from either language.
- **The welcome tour appeared on top of the settings dialog**, pointing at things
  the dialog covered. It now waits for a clear screen, and yields if a dialog
  opens while it is running.
- Host header no longer trusted when constructing internal URLs.
- The personal-information guard now also covers the diagnosis and planned
  procedure fields.
- Pagination parameters that are not numbers no longer reach the database.

### Changed

- **The drug, infusion, fluid, agent and gas menus now match the mobile app.**
  Web had grown a flat searchable list while mobile offered eight clinical
  categories with favourites; and where mobile always confirms a dose, web
  silently committed the first suggested value the moment you picked a fluid or
  agent — so adding a fluid never showed you the volume it recorded. Both apps
  now present the same eight categories, the same favourites, and always confirm
  the dose. The menu vocabulary itself moved into the shared core package so the
  two cannot diverge again.
- **Custom free-text drug entry has been removed** from the web chart. It was
  never intended, and it wrote names that no shared library could interpret.
- Favourite drugs and infusions can now be edited from the web settings as well
  as the phone; both write the same eight-slot list.
- Unrecorded sex is now stored as `UNKNOWN` rather than defaulting to a value.
  "Nobody asked" and "recorded as other" are different facts, and merging them
  corrupts any denominator computed from the data.
- Accounts are now anonymised 30 days after a deletion request via a scheduled
  job, rather than lingering indefinitely. Audit records deliberately outlive the
  account they describe.

### Added

- `GET /api/cases/[id]/version` — a cheap change marker for live refresh.
- `npm run smoke:transfer` — the transfer path against a real database.
- `npm run reproject:cases` — realigns stored charts to the corrected origin.
  Dry-run by default.

### Migration

`20260721120000_v530_review_remediation` — additive only: adds `Sex.UNKNOWN`,
`CaseTransfer.previousCaseCode`, two `AuditLog` indexes and a `CustomTerm`
uniqueness constraint. Written by hand because `prisma migrate dev` proposed
resetting the database over pre-existing drift.

## [5.2.1] - 2026-07-21

### Fixed
- **A field-level save no longer erases the fields it did not mention.** The case schema treated "field not sent" and "field cleared" as the same thing, so a patch carrying only a new weight silently wrote `null` over the stored height, age and every other numeric preoperative value. Since both clients save field-level diffs, this affected ordinary editing, not just edge cases. `undefined` now means "leave it alone" while an explicit `null`/`""` still clears the field.
- **One rejected value no longer discards the whole save.** `PATCH /api/cases/[id]` validated the entire body at once, so a single out-of-range number (a half-entered height, for instance) returned 400 and threw away every other edit in that autosave. Invalid fields are now dropped individually, the rest of the section is stored, and the response lists them under `rejectedFields` so the client can tell the user which value was refused.
- Height, weight and age pickers now offer only values the API accepts — previously the height wheel started at 0 while the API required at least 30 cm, which is what made autosave fail.
- Live case timetable: a start time later than the current clock is no longer read as "started yesterday". Entering a future start marched the now-marker toward 23 hours elapsed, grew the chart by an hour every ten seconds, and could backfill hours of fabricated vital signs into the record.

### Changed
- **OMOP export now emits `PERSON` and `OBSERVATION_PERIOD`.** These are the root tables the OMOP model and OHDSI tooling (ATLAS, ACHILLES) require; without them the bundle was OMOP-shaped but could not be loaded. `year_of_birth` is derived from age at operation, with month and day left genuinely unknown rather than defaulted; race and ethnicity are emitted as concept 0 since they are not collected.
- **Pseudonymous `person_id` is now derived from SHA-256**, as the export manifest had always claimed. The previous value was a 32-bit non-cryptographic string hash, where two unrelated cases would collide onto a single "person" somewhere around 70,000 cases. The identifier is now 52 bits, and the manifest also states plainly that one person is emitted per case, so the same patient across two operations appears as two persons.
- Chart labels on the record and summary are translated in Bulgarian (АН, СЧ, Темп, Инфузия, Газова смес, Флуиди, Позиция, mmHg/удм).

### Added
- `npm run smoke:autosave` — an end-to-end check of the real save path (auth → create → patch → read back) covering both failures above. `BASE_URL` selects the target server.

## [5.2.0] - 2026-07-20

Aligns the mobile summary, web summary, and printable protocol onto one shared case-summary model, and redesigns the A4 printable protocol around the intraoperative timetable.

### Added
- **Redesigned printable anaesthesia record** (browser print → A4, no PDF engine): light paper design with the LOSPOR wordmark header, hand-fill patient identity band, key-facts pill chips, and an intraoperative timetable where the vitals graph, a numeric vitals grid (BP/HR/SpO₂/EtCO₂/Temp), and all lanes (Agent, Infusion, Gas/FGF, Fluids, Position) share the same aligned time columns. Clinical events render as dashed flags labelled above the graph. Pre-&-post-operative sheet restyled to match.
- **Stacked half-case chart panels, paper-record style**: a case up to ~5 h is one full-height chart; longer cases continue onto a second half-height chart on the same page at the same visual rhythm ("CONTINUED") — nothing repeats, nothing gets squeezed. Each panel's numeric vitals table samples at a comfortable interval (q5→q30, ≤ ~24 columns, bucket-filled so cells stay populated at any recording cadence) while graph traces, drugs, events and positions keep every recorded point at its true time. The record stays exactly two A4 pages for cases up to ~24 h.
- **Numbered drug pins + administration log**: each dose is a numbered pin (① ② ③ …) on a dedicated strip at the exact administration time, resolved in a DRUG ADMINISTRATION LOG box (time · drug · dose per pin, plus totals per drug) — replacing both the old drug pill rows and the totals-only box.
- **"Print case" pipeline**: the case summary is now a clean review page with no print buttons; printing lives on a dedicated `/cases/[id]/print` page for **finished** cases — offered automatically when a case is closed ("Print case?"), and via a Print case button on finished cases in the dashboard list and summary. The print page has **Download PDF** and **Print** actions. (Mobile skips this page entirely — see the PDF route below.)
- **Server-generated A4 PDF** (`GET /api/cases/[id]/pdf`): headless Chrome renders the print page and returns the finished two-page A4-landscape PDF file — auth via session/bearer or the short-lived print token. This is what the mobile app downloads for "Print case" before handing it to the phone's native share sheet, replacing the phone print-dialog fight entirely (uses the machine's installed Chrome/Edge locally, `@sparticuz/chromium` on Vercel).
- **Phone-proof print page**: the record always renders as light paper (opts out of Chrome's auto-dark and LOSPOR's own dark theme) and narrow screens show the true desktop sheet scaled down instead of a reflowed, squashed chart.
- **Theme-aware summary**: the case summary (including the timetable chart) now follows the app theme — dark chart in dark mode, paper look in light mode. The printed record and PDF always stay white.
- **Bulgarian record**: the chart-internal labels (Час, Лекарства, Агент/Инфузия/Газ/Течности/Позиция), sampling footnote and CONTINUED captions are now localized, and the server PDF accepts `?lang=bg` — mobile Print case passes the app language so the PDF arrives in it; the web Download PDF button passes the current locale.
- **Time-anchored patient position** on the record: `position_change` events (loggable from the intraop event picker's new Position section) project into a Position lane; legacy cases with only the flat positions list keep their chip and simply have no lane.

### Fixed
- Print tokens now act as full authorization for the case they name: an admin or head-of-department printing a case they don't own no longer gets "Not found" from the print page / PDF route (the token carried the requester's id but the lookup demanded ownership).

### Removed
- The unused react-pdf protocol implementation (`@react-pdf/renderer`) — the record is pure HTML/CSS browser print.

## [5.1.0] - 2026-07-13

Hardening release addressing an external code review of v5.0.0.

### Fixed
- **No more false "Edit conflict" when adding an intraop entry.** Adding a drug/fluid/vital/event on a case you are the only editor of could pop the conflict-resolution modal (and make autosave appear to race itself). The event write advanced its conflict-base timestamp just outside the per-case write queue's critical section, so a section autosave queued behind it read a stale base and 409'd against the event's own write. The base is now advanced inside the queued operation, so serialized writes never conflict with themselves.
- **Web timetable vitals now use one stable identity per 5-minute column** (`web-vital-N`, the scheme mobile and the server bridge already used). Re-editing a cell supersedes the stored event instead of stacking a second event with a random id at the same timestamp — which could make the projected value (chart, protocol PDF, OMOP export) flip nondeterministically between rebuilds. The projection sort also gained deterministic tie-breaks (version, then id).
- **A queued offline save that hits a conflict now self-heals once on flush** (adopts the server's timestamp and retries, per-field last-writer-wins — the same policy live saves use) instead of replaying the same stale base forever and jamming the tray badge.
- **Queued intraop section patches and queued intraop events no longer share a storage key.** The historical key collision meant one could silently overwrite — or a flush could destroy — the other; patches moved to their own namespace with automatic migration on startup.
- Mojibake repaired in the pre-v3 changelog archive.

### Added
- **Offline intraop event capture on web**: drugs, fluids, vitals, and clinical events added while offline are journaled in IndexedDB and replayed idempotently on reconnect (counted in the header badge). Deleting/editing existing timeline items still requires connectivity — the change reverts with a clear message instead of risking a stale-log replay.
- **Password reset now terminates existing sessions**: web sessions and mobile bearer tokens issued before the reset are rejected within ≤5 minutes (`passwordChangedAt` epoch check, same cached pattern as sign-out revocation). Includes a DB migration.
- **Sign-out hygiene on shared workstations**: signing out warns when unsynced saves exist and clears the offline trays, so one clinician's queued clinical fragments can never flush under the next user's account.
- Multi-tab safety: only one tab flushes the offline trays at a time (Web Locks), and queue reconciliation now rebuilds its index from actual IndexedDB contents, rediscovering entries a tab race dropped.

### Changed
- Case creation sends an idempotency key, so a create retried after a network blip can't produce a duplicate case.
- Field-diffing compares values canonically (key order no longer causes false-positive saves).

## [5.0.0] - 2026-07-12

Unified save/sync engine.

### Added
- **Offline saving.** Saves that fail because the connection dropped are kept in the browser (IndexedDB) and replayed automatically on reconnect/focus — the save pill shows "Saved locally — waiting for connection". Privacy settings gain an offline-queue counter and a discard control.
- **A global "saves waiting" badge** in the header, visible on every page while offline saves are queued and gone the moment they sync.

### Fixed
- **Web-entered intraop vitals could silently disappear from the stored chart** once a case had any logged events: the projection rebuild reads only event rows, and the web vitals grid never produced events. Vitals typed on web (including auto-filled/backfilled columns) are now persisted as `vital` events — one per 5-minute column, the same contract mobile uses — and the server bridges grid vitals from older cached clients into events so nothing is lost either way.

### Changed
- **All save/conflict/queue logic moved to the shared engine** (`@lospor/core/sync`), the same implementation the mobile app uses. The 409 conflict dance, per-case write ordering, and outbox semantics are now defined and tested once.
- **Autosaves are never dropped.** A save arriving while another is in flight is queued and coalesced (latest values win) instead of being silently skipped.
- **Preop/intraop-fields/postop saves are field-level.** Only changed fields are PATCHed; unchanged autosaves skip the network; the intraop timetable blob stops being re-sent when only unrelated fields changed; two clients editing different fields merge cleanly.
- **Intraop event writes hardened**: idempotency key per event, `X-Lospor-Source: web`, per-case ordering, and one-shot 409 self-heal on full-log saves — full parity with the mobile contract.
- **The stale-write guard now protects you from yourself.** The same user in two tabs/devices can no longer silently overwrite their own newer edits — the second tab self-heals or opens the conflict dialog. (Behavior change; the force-update escape hatch is unchanged.)
- **Discrete taps save near-instantly.** Pills, toggles, and checkboxes in preop autosave ~150 ms after the tap; typing keeps the longer pause so half-typed values are never saved.
- **Smarter retry rhythm.** The offline flusher backs off while saves keep failing (5 s → 15 s → 60 s) and retries immediately with a fresh streak on reconnect or tab focus.

## [4.1.6] - 2026-07-11

### Changed
- Version alignment to 4.1.6 across all four LOSPOR repos for the mobile intraop autosave-race fix. The web app and API are unchanged this release.

## [4.1.5] - 2026-07-05

### Changed
- Version alignment to 4.1.5 across all four LOSPOR repos for the mobile/PWA hotfix release.

## [4.1.4] - 2026-07-05

Intraop bug fixes (regressions surfaced after the shared-core refactor). The web changes here are the airway re-edit fix; the infusion-rate and vitals-autosave fixes were mobile-only (web was already correct).

### Fixed
- **Airway devices with sub-panels (LMA / oral & nasal ETT / DLT / endobronchial) can be re-edited again.** After a device was confirmed, its sub-panel auto-collapsed — but reopening it to edit set a "was complete on open" flag that was never reset, so after re-editing, the panel could never auto-collapse again and the device was effectively impossible to edit. Reopening an already-added device now clears its sub-fields so it opens deselected and re-picks from scratch, identical to first-time entry.
- Version alignment to 4.1.4 across all four repos.

### Changed
- **Fluid totals (crystalloid / colloid / blood mL) are now derived server-side from the fluid events, in `rebuildProjection`, as the single source of truth.** Both apps previously computed and wrote these separately from the fluid events themselves — on mobile that was a second network request per fluid action that always lost a conflict race and retried (three round-trips per fluid change; the "multiple autosave rolls" a user noticed). The case-PATCH mapper no longer accepts these fields from clients; the read path is unchanged, so the protocol PDF, OMOP export, case summary, and case detail all still see the same values (computed with the same `@lospor/core` function, so numbers are identical — just authoritative and written once).

## [4.1.3] - 2026-07-05

Version alignment across all four LOSPOR repos (core, app, mobile, docs) — no functional changes beyond v4.1.2. Also re-syncs `package-lock.json` (npm 10, matching CI) after v4.1.2's post-tag CI fixes.

## [4.1.2] - 2026-07-05

Critical production fix: an exhausted Postgres connection pool was degrading or failing nearly every API call, plus a real structural bug in the event-log route that was fully independent of it.

### Fixed
- **Database connection pool exhaustion.** `@prisma/adapter-pg`'s default `pg.Pool` size (10 connections per instance) was too large for this architecture — the intraop live-refresh SSE route (`/api/cases/[id]/stream`) keeps a serverless container alive for its whole connection, and with enough concurrent long-lived streams, N containers × 10 connections each blew past Postgres's 200-connection ceiling, causing `EMAXCONN` errors across nearly every route (`GET /api/cases`, `PATCH /api/cases/[id]`, `PUT /api/cases/[id]/events`, `POST /api/cases/[id]/lock`, and more). Reduced to `max: 3` per instance.
- **Removing an event from the intraop log no longer 500s.** `PUT /api/cases/[id]/events` wrapped its reconcile-and-rebuild sequence in an interactive `prisma.$transaction(..., SERIALIZABLE)` — the same pattern already identified and fixed elsewhere in this codebase as unsafe on Supabase's Transaction-mode PgBouncer, which cannot sustain interactive transactions across multiple statements (P2028). Event *removal* takes the heaviest statement sequence of any action here (one round trip per changed/removed event), so it hit this failure disproportionately. Removed the transaction wrapper, matching the established pattern in `case/[id]/route.ts`.
- **CI (`npm ci`) fixed.** Package version bumps in v4.1.0/v4.1.1 were applied by hand-editing `package.json` without regenerating `package-lock.json`, leaving the lockfile's recorded version stale and — more importantly — missing a nested dependency entry (`next-intl`'s `@swc/helpers`) that a local npm 11 install had silently dropped relative to what npm 10 (used in CI) expects. Regenerated with npm 10 to match CI exactly; verified `npm ci` succeeds locally.

## [4.1.1] - 2026-07-05

Bug-fix follow-up to v4.1.0, found via a Vercel production-log investigation of a mobile intraop UI report.

### Fixed
- **Case-lock heartbeat no longer spuriously 409s.** The `PATCH /api/cases/[id]/lock` heartbeat only called `updateMany` and failed on a 0-row match; `POST` already had an `upsert` self-heal for the same case. A momentary timing mismatch (clock skew, a cold serverless start near the 30s lock TTL) could 409 the heartbeat even though the same device still owned the lock, disabling the entire case-creation form until the next successful heartbeat.
- **`ClinicalFieldStatus` research-mirror rows no longer throw on concurrent saves.** Two overlapping `PATCH /api/cases/[id]` requests could both delete-then-recreate this case's field-status rows, and the second `createMany` threw a unique-constraint error (silently caught, but dropping mirror rows and spamming error logs). Added `skipDuplicates` — this table is a rebuildable mirror, not source-of-truth data, so a dropped duplicate is safe.
- **Account deletion wording no longer overpromises (Bulgarian).** The Bulgarian settings text claimed cases are kept "30 days, then permanently deleted (GDPR Article 17)" — no such scheduled deletion job exists yet. Replaced with accurate wording matching the English text: access is disabled immediately, further deletion/anonymisation follows the retention policy.
- Residual encoding corruption (mojibake) cleaned up across the mobile app — bullets, arrows, middle dots, ellipses, and a garbled "SpO₂"/"EtCO₂" in a test file.

## [4.1.0] - 2026-07-05

Full Bulgarian localization pass and shared clinical-data consolidation.

### Added
- **Deep Bulgarian translation coverage**: dashboard, admin, and settings gaps closed; `PostopForm`, `AirwaySection`, `PreopForm`, `VascularAccessTree`, and the entire `IntraopTimetable` are now fully locale-aware.
- **The printed anaesthesia protocol (PDF) now follows the active app language** — Bulgarian users get a Bulgarian protocol document instead of English-only.
- **Bulgarian Privacy Policy and Terms of Service** pages, switching by locale.
- **Complications picker gains Bulgarian category titles** for the first time (previously English-only on web), and now shares its full 8-category list with the mobile app via `@lospor/core/complications` — mobile's slightly larger list (a few extra clinically relevant items per category) is now available on web too.
- Ventilation-mode lists (`AirwaySection`) and case-status label text (`CaseSummary`) now come from `@lospor/core` instead of hand-duplicated local copies, so web and mobile can no longer drift out of sync on this data. Web's case-status wording is also now consistent with mobile's (e.g. "Case finished" instead of "Finalised").

### Fixed
- **Email addresses are now normalized** (`trim` + lowercase) in registration, web login, mobile token login, password-reset request, and verification resend — both for database lookups/creates and rate-limit keys. Previously `Doctor@example.com` and `doctor@example.com` were treated as different accounts (case-sensitive unique column), which could cause duplicate registrations, login/reset confusion, and per-email rate-limit bypass by casing changes. Migration `20260704120000_normalize_user_emails` backfills existing rows (guarded: fails loudly if two accounts differ only by case instead of corrupting either).
- **CORS now honors the full `CORS_ALLOW_ORIGINS` allowlist.** The request's `Origin` is reflected back when it matches any allowlisted entry (with `Vary: Origin`); previously only the first configured origin was ever sent, silently breaking any second origin. All API routes now compute CORS headers per request.
- Added the missing Bulgarian translations for the intraop "Backfill on reopen" setting (`settings.autoFillBackground(+Desc)`); EN/BG message files are back at full key parity.
- Removed an unused legacy `_PageHeader` function from the protocol PDF component.

## [4.0.0] - 2026-07-03

Quality/stability milestone: account email flows, research-grade test coverage, CI, and a shared clinical-logic package.

### Added
- **Email verification.** Registration now sends a verification email (link valid 24 h, tokens stored hashed, single-use). Login requires a verified email; **admin approval no longer gates login**. New pages: `/verify-email`, `/forgot-password`, `/reset-password`; new API routes for verification (+resend) and password reset (request/confirm, enumeration-safe). Transactional email via **Brevo (EU)**; migration `20260703000000_account_email_tokens` backfills existing users as verified so nobody is locked out.
- **Password reset** end-to-end (reset link valid 1 h).
- **Playwright E2E** suites (smoke, account lifecycle in desktop + PWA viewports, authed dashboard/case-flow) with a prod-guarded seed user, plus **GitHub Actions CI** (typecheck, lint, unit tests, prisma validate, option-library fallback freshness).
- **OMOP / relational export test coverage**: direct tests for `syncCaseRelational` (ICD-10/LOINC/procedure/medication mapping, delete-before-create ordering, audit logging) and `mapCasesToOmop` (deidentification metadata, table exports, quality-gate FAIL states).
- **Shared `@lospor/core` package** (dosing, scores, unit conversion, ranges, timetable math, option-library mappers) consumed by both web and mobile from its own repository.

### Fixed
- **Finalize is now strict about research consistency**: relational sync runs before the immutable snapshot and a sync failure blocks finalization (500) instead of silently completing the case.
- **Case create race** on the same `X-Idempotency-Key`/`clientDraftId` returns the already-created case instead of a 500.
- **ICD-10 search**: terms like `append` or `benign` are no longer mistaken for ICD codes (code detection now requires letter+digit), and short/code-like queries use fast prefix lookups.
- **Tokenless API requests** return 401 instead of falling through to cookie auth and erroring with 500.
- **AI lab scan** requests time out (default 45 s) with a clear message instead of leaving the client waiting indefinitely.
- Intraop in-transaction conflict responses now include `serverVersion.updatedAt`, enabling the mobile one-shot 409 retry on undo/delete.
- Preop `ageYears` accepts 0–149, matching the mobile picker.

### Changed
- Privacy Policy and Terms updated to **v4.0**: Brevo listed as sub-processor, account-email processing disclosed, "administrator approval" wording replaced by email verification. `termsVersion` recorded at registration/acceptance is now `4.0`.
- Large components split by responsibility: `CaseSummary` print timetable → `case-summary/PrintTimetable`, `IntraopTimetable` vitals chart → `intraop/TimetableVitalsChart`, preop zod schema → `forms/preopSchema`, fluid lane shaping → `lib/timetable-fluid-rows`.

## [3.5.0] - 2026-06-29

Pre-Play-Store release: intraop bug fixes + a PWA-wide dialog fix.

### Fixed
- **PWA dialogs now work everywhere.** `react-native-web`'s `Alert.alert` is a no-op, so confirmations, error messages, and action menus silently did nothing on `pwa.lospor.org`. Added cross-platform `notify`/`confirmAction`/`actionSheet` helpers (web-native `window.alert`/`window.confirm` + an in-app action-sheet host; OS `Alert` on native) and routed all ~64 mobile dialog sites through them. This restores, among others, the intraop **event-log delete** (the X button was unresponsive on the PWA).
- **Intraop "add / change / stop" menus collapse immediately.** Drug/fluid/infusion/agent sheets previously stayed open until the network autosave resolved, which allowed accidental duplicate entries. They now close optimistically and persist in the background.
- **Drug & infusion pickers reopen on the home menu.** After adding e.g. an Induction drug, the next "Add drug" wrongly reopened on that subcategory; the picker now resets to the home menu (Favourites / scenarios / Browse) each time it opens.
- **Drug picker "Back" returns to where you came from.** Choosing a drug from a scenario/favourites/browse and pressing Back dropped you into the drug's library category ("Local/regional anesthetics") instead of the menu you started in; Back now returns to that menu.
- **Local-anaesthetic dosing autofill.** Per-route dose rules (`routeModes`) are now consumed for **infusions** in both apps and for **boluses** in the web timetable (mobile already read them) — so e.g. Lidocaine bolus IV autofills 1 mg/kg (IBW, round 10) and regional routes show concentration pills. Previously these fell back to defaults (Lidocaine infusion showed `mcg/kg/min`, LA bolus autofill was dead).

### Changed
- **Fluid/infusion library autofill.** Infusion selection now prefills the library's `suggestedRate` (e.g. Propofol 6 mg/kg/hr) instead of the first quick value, and fluids apply the library `defaultConcentration` (e.g. HES 10%). Applied on mobile/PWA and the web timetable.
- **Local-anaesthetic infusions.** Lidocaine infusion is now route-specific (IV `mg/kg/hr` autofill 1; PD/IT/Perineural `mL/hr` autofill 6 with 0.25–4% concentration pills, default 1%), and Bupivacaine/Levobupivacaine/Ropivacaine infusions were added (PD/IT/Perineural, 0.1–0.5% pills default 0.2%, 6 mL/hr). New **Perineural** infusion route.

## [3.4.12] - 2026-06-29

### Fixed
- **"Continue to Intraoperative" failed silently on the PWA** — the real root cause across previous attempts. `react-native-web`'s `Alert.alert` is a no-op (`class Alert { static alert() {} }`), so every preop validation/error message was invisible on `pwa.lospor.org`. When a required field was missing, clicking Continue ran the check, called the dead `Alert.alert`, and returned — no popup, no inline error, no navigation. Added a cross-platform `notify()` helper (`window.alert` on web, `Alert.alert` on native) and routed all preop messages through it.
- **Required preop fields now enforced with visible inline errors + jump-to-section.** Diagnosis, Procedure, and Mallampati (unless airway-unobtainable) are validated in the zod schema with `*` markers, inline red errors, and an `onInvalid` handler that scrolls to the first offending section and lists what's missing.

### Changed
- **Mobile/PWA preop required-field parity with web.** Respiratory rate, heart rate, and blood pressure are now required (unless marked unobtainable), matching `forms/PreopForm.tsx`. Respiratory rate was previously not enforced on mobile.

## [3.4.11] - 2026-06-29

### Fixed
- **Conflict detection no longer fires for same-account cross-device edits**: When the same user edits a case on both the web app and the PWA (e.g., autosave on PWA updates the server timestamp, then user clicks Continue on web), the server was returning 409 and the web app showed "this case was edited by another person." The conflict check now skips for same-account writes (last-write-wins). Conflict detection is preserved for cases where a genuinely different user has made changes.
- **Mobile/PWA Continue button now correctly retries after 409**: The v3.4.9 409-retry logic read `serverVersion.preopUpdatedAt` from the conflict response, but the server actually returns `serverVersion.updatedAt` (the Prisma field name). Because of this field name mismatch, the retry baseline was always `undefined`, the retry never fired, and the user saw an "Error: conflict" alert instead of being navigated to the intraop screen. Field name corrected in both the `onSubmit` handler and the autosave catch block.

## [3.4.10] - 2026-06-29

### Fixed
- **"Continue to Intraoperative" — session expiry during preop now handled gracefully**: When the bearer token expires or is cleared while the user is filling the preop form, the Continue button's final PATCH returns 401. Previously this showed a confusing "Save failed" alert and left the user stuck without their draft being preserved. Now the app shows "Session expired — your work has been saved locally", persists the draft, and lets the auth guard navigate to login. The same guard is applied to the 409-retry PATCH path added in v3.4.9. On re-login, the user can return to the case and the draft will be pre-populated.

## [3.4.9] - 2026-06-28

### Fixed
- **"Continue to Intraoperative" blocked by stale 409 baseline on mobile/PWA**: When a preop autosave returned 409 (server has a newer preop timestamp), the mobile app saved locally and cleared the error — but kept the stale `basePreopUpdatedAtRef` baseline. Clicking Continue then sent a final PATCH with the same stale timestamp, got another 409 from the server, and showed an "Error: conflict" alert instead of navigating to the intraop screen. Fix: the autosave catch block now adopts `serverVersion.preopUpdatedAt` from the 409 response, and `onSubmit`'s final PATCH now handles 409 with a one-shot retry using the server's timestamp before giving up.

## [3.4.8] - 2026-06-28

### Fixed
- `PATCH /api/cases/:id` no longer returns 500 when a concurrent case deletion races with an in-flight auto-save. The handler now calls `prisma.case.update` (intraop section) before `reconcileFullLog`; if the case is deleted between those two calls, `caseEvent.create` fails with Prisma P2003 (FK constraint). The error is now caught specifically for P2003/P2025, logged as a warning, and the PATCH proceeds — the auto-save was already written and will be cascade-deleted with the case. Previously this surfaced as a "Save failed" (Internal server error 500) toast for users who deleted a case while its auto-save was in flight.

## [3.4.7] - 2026-06-28

### Fixed
- **Drug dose autofill and roundTo rounding** were silently missing from the main intraop drug-entry sheet (`DrugSheet` + `useDrugEntry`). The v3.4.5 fix had targeted only the old inline timetable-column picker. `DrugSheet` now pre-fills doses using IBW (Devine formula, capped at TBW) for `perKg` drugs and flat values for fixed-dose entries; `useDrugEntry` now rounds the saved dose to the library `roundTo` increment.
- **Runtime 409 "Sync failed" badge**: `POST /api/cases/:id/events` bumps `intraop.updatedAt` via `rebuildProjection`, causing a concurrent fluid-totals `PATCH` (carrying the old baseline) to be rejected with 409. The mobile `patchIntraopSection` now catches 409, reads `serverVersion.updatedAt` from the response body, updates its baseline, and retries the patch once silently. `ApiError` was extended with a `serverVersion` field; `patchCase` propagates the parsed server body through it.
- **Intraop timetable viewport**: reopening a case with past-timestamped events (e.g. backdated intraop entries) auto-scrolled to the current time, leaving all events off-screen. The scroll target now biases toward the last event column when events are more than 30 minutes before the current time marker.

## [3.3.1] - 2026-06-28

### Fixed
- `GET /sw.js` was returning 404 in production because `@ducanh2912/next-pwa` silently fails to generate a service worker under Next.js 16. Browsers that had the old service worker installed continued to serve a stale cached 307 redirect (`/admin → /login?callbackUrl=/manifest.webmanifest`) which caused login to land on `/manifest.webmanifest` → 404, not on `/admin`. Fix: a minimal `public/sw.js` is now committed that immediately clears all caches from the broken old SW and passes every fetch through to the network unchanged, restoring correct post-login navigation.

## [3.3.0] - 2026-06-27

### Security / Integrity
- `POST /api/cases` can no longer create a case with `COMPLETE` status directly. Cases with postop data now enter `AWAITING_REVIEW`; `COMPLETE` is reserved exclusively for `POST /api/cases/:id/finalize` which runs full validation and generates an immutable snapshot.
- Finalization undo window standardized to 30 minutes everywhere. `constants.ts` `FINALIZE_UNDO_WINDOW_MS` corrected from 5 min to 30 min; `unfinalize/route.ts` now imports the constant instead of a hardcoded local value; web new-case undo banner now counts down 30 minutes, matching what the backend actually allows.
- CORS centralized in `unfinalize/route.ts` and `lock/route.ts` — both now use `corsHeaders()` from `src/lib/cors` instead of inline CORS objects.

### Fixed
- Case summary page (`/cases/[id]`) now redirects unauthenticated users to `/login?callbackUrl=/cases/:id` instead of silently returning an empty render. The previous `return null` left the Next.js layout hydrating with no session, causing 20+ parallel API calls returning 401 and a blank or broken page.
- Opening a case summary URL while not logged in (e.g., shared link from PWA) now correctly returns to the case after login.
- URLs with the legacy `/cases/new-continue=${id}` pattern (created by a previous router.replace bug) now redirect to `/cases/${id}` instead of 404-ing.
- New case page (`/cases/new`) URL now uses `?continue=${id}` query params instead of the `/cases/new-continue=${id}` path pattern. Shared/bookmarked URLs during case creation now reload the correct case instead of 404-ing.
- Allergy details field now parses JSON-encoded drug catalogue entries (e.g. `[{"label":"Analgin",...}]`) and displays the drug names as a comma-separated list, matching the behaviour already in place for current medications.

### UX
- Case summary page (`/cases/[id]`) now shows a review bar above the protocol for all case states. Non-COMPLETE cases show a status chip, edit links (Preop / Intraop / Postop), and a Close Now button that calls the finalize endpoint. COMPLETE cases within the undo window show an Unfinalize button. Print PDF is always accessible from the bar.
- Nav buttons (Dashboard, New Case, Admin, Sign Out) now show press/tap feedback on touch screens via `active:` Tailwind classes, matching the existing hover effects on desktop.
- AI provider wording in changelog corrected to clarify that EU-region inference is preferred but Mistral's global endpoint may be used as a fallback.

### Fixed (late additions)
- `/manifest.webmanifest` and `/sw.js` are now exempted from NextAuth auth middleware. Previously, when a session expired the browser's auto-request for the manifest was intercepted, redirected to `/login?callbackUrl=/manifest.webmanifest`, and the PWA shell navigated the entire tab away — causing the admin panel (and any other deep page) to show a 404. Both the middleware matcher regex and the `authorized` callback's `isPublicPage` guard were updated.

## [3.2.1] - 2026-06-27

### Fixed
- Relational-sync background mirror (diagnoses, procedures, comorbidities, labs, medications, vascular accesses, complications, selections, field-status) returned Prisma P2028 on every case save because `syncCaseRelational` wrapped all writes in `db.$transaction([...])`, which is incompatible with Supabase's Transaction-mode PgBouncer (port 6543). All four transaction blocks are now sequential `await` calls; the JSON columns remain the source of truth so atomicity is not required.
- Preop autosave returned a spurious 409 conflict when the conflict-base timestamp was not yet initialised (race condition where the case ID was available from the URL before the case data fetch completed). The client now silently recovers on `reason: "missing_conflict_timestamp"` by adopting the server's current timestamp and retrying once without user intervention.

## [3.2.0] - 2026-06-27

### Added
- **Dedicated finalize endpoint** — `POST /api/cases/:id/finalize` validates that preop, intraop (with startTime and at least one technique), and postop (with ≥1 Aldrete subscore and a disposition) are present before setting the case to COMPLETE. The immutable snapshot is written first; status is only committed after the snapshot succeeds.
- **Case creation idempotency** — `POST /api/cases` now accepts an `X-Idempotency-Key` header. If a case already exists for this user with that draft key, the existing case is returned rather than creating a duplicate. Useful when the mobile app creates a case while offline and the network drops before the response arrives.
- **`clientDraftId` on Case** — new nullable column + `@@unique([userId, clientDraftId])` constraint. Migration: `20260627000000_case_client_draft_id`.

### Changed
- **CORS production guard** — `next.config.ts` now throws at startup on Vercel production if `CORS_ALLOW_ORIGIN`/`CORS_ALLOW_ORIGINS` is unset, matching the behaviour of `lib/cors.ts`. Previously it silently fell back to `*`.
- **Case PATCH no longer accepts `status: "COMPLETE"`** — use `POST /api/cases/:id/finalize` instead. PATCH returns 400 with guidance if "COMPLETE" is sent.
- **Zod coercion** — `parseInt` replaced with `Number()` in all schema coerce helpers so `"12abc"` is rejected rather than silently parsed as `12`. Range validation added: `ageYears (0–130)`, `heightCm (30–280)`, `weightKg (0.1–700)`, `bpSystolic (40–300)`, `bpDiastolic (20–200)`, `heartRate (10–350)`, `spO2 (0–100)`, `temperature (25–45 °C)`, `respiratoryRate (0–100)`, `painScoreNRS (0–10)`, `aldreteTotal (0–10)`, and matching recovery vitals.

### Fixed
- Drug allergy and current medications autosave was rejected by the server PII filter because multi-word drug names (e.g. "Morphine Sulfate", "Sodium Chloride") matched the two-capitalised-words name heuristic. Those structured drug-catalogue fields now skip the name check; EGN, long digit sequences, dates, and email detection still apply to them.
- Intraoperative event autosave returned 500 (Prisma P2028 transaction timeout) because Supabase's Transaction-mode PgBouncer (port 6543) cannot sustain interactive multi-statement transactions. The case PATCH handler now runs all writes sequentially without an interactive transaction; the existing pre-read conflict detection is unchanged.

## [3.1.0-hotfix] - 2026-06-27

### Fixed
- PWA and mobile login was blocked with 403 because the new CSRF origin check applied to `/api/auth/token`, which is called cross-origin by the PWA. Auth token-issuance endpoints (`/api/auth/token`, `/api/auth/register`, `/api/auth/logout`) are now exempt from the origin check — they are protected by rate limiting and bcrypt instead.

## [3.1.0] - 2026-06-25

### Security and privacy hardening
- Cookie-authenticated state-changing API requests now require a same-origin `Origin` or `Referer`; bearer-token mobile/PWA requests remain supported.
- Clinical PII validation is now field-aware for intraoperative events: controlled labels such as `Face Mask`, `To PACU`, and `General Anaesthesia` are allowed, while free-text event notes remain checked.
- AI lab-reading uploads now enforce the actual parsed base64 payload size instead of relying only on `Content-Length`.
- Login no longer probes pending-registration state after failed credentials, and the legacy pending-check endpoint now returns a generic response, reducing account-state enumeration.
- Account deletion/privacy copy now matches the implemented soft-delete behavior: access is disabled immediately and tokens are revoked; further deletion/anonymisation follows retention policy.
- CORS deployment examples are aligned to `pwa.lospor.org`, with `CORS_ALLOW_ORIGINS` documented as a future multi-origin comma-list.
- Mistral API calls now retry against the global Mistral API base if a configured regional endpoint returns `regional_inference_not_allowed` (`code: 1914`), covering lab scan, vitals scan, and the pre-operative AI advisor.
- AI privacy copy now describes the configured AI provider without overclaiming a fixed inference region.
- Added synced `User.preferences` storage for mobile/PWA intraoperative favourite bolus drugs and infusions.

## [3.0.0] - 2026-06-25

### Summary
- Promotes the accumulated June 2026 work from the planned 2.x line to **v3.0.0** because the release changes the database shape, canonical clinical libraries, mobile/web parity contract, intraoperative event model, research export surface, and verification baseline.
- `package.json` / lock metadata now use `3.0.0`. Mobile release metadata is aligned separately in `lospor-mobile`.

### Added - Canonical option and clinical libraries
- Added the shared `OptionLibrary` table and `GET /api/library/[category]` endpoint as the single catalogue for web, mobile, and PWA pickers.
- Library categories now cover positions, techniques, airway management, ventilation, monitoring, premedication drugs, bolus drugs, infusions, inhalational agents, fluids, clinical events, sex, blood group, airway grades, disposition, handover items, and numeric range specs.
- Web and mobile now share canonical codes for clinical techniques, monitoring groups, drug/infusion/fluid/agent choices, and fresh-gas settings.
- Added bundled option-library fallback snapshots, a protected internal snapshot endpoint, snapshot freshness checks, and visible cached/offline-library banners.

### Added - Canonical labs, units, and AI scanning
- Web and mobile now use the same canonical lab catalogue, units, LOINC mappings, and reference ranges.
- AI lab extraction scans for the full canonical lab catalogue and imports only recognised results; unknown/free-form lab names are discarded.
- Lab rows store parsed numeric value, canonical unit, LOINC code, reference low/high, abnormal flag, source, and mapping metadata.
- Serum/peripheral glucose is stored as a timed intraoperative measurement with LOINC `2345-7` and canonical `mmol/L`.

### Added - Research-grade database rows
- Added normalized/queryable rows for diagnoses, procedures, comorbidities, lab results, medications, vascular access, premedication, complications, selections, and event timeline data.
- Added local bilingual `ConceptMap` for ICD-10 English/Bulgarian labels, LOINC, ATC, INN, and LOSPOR option values.
- Known OMOP concept IDs are stored where confidently mapped; source-only and unmapped values remain explicit rather than faking concept IDs.
- Added `ClinicalFieldStatus` for key-field missingness and provenance metadata on normalized rows.
- Added `scripts/seed-concept-maps.ts`, `scripts/data-quality-report.ts`, expanded `scripts/backfill-relational.ts`, and guarded `scripts/wipe-dev-clinical-data.ts`.

### Changed - Intraoperative timetable and event sourcing
- Web intraop timetable now writes bolus drugs, infusion start/rate-change/stop, agent start/stop, fluid start/stop, gas changes, clinical events, and vitals through the same append-only `CaseEvent` API used by mobile.
- The legacy `keyEvents` JSON is rebuilt as a projection/cache from active event rows.
- Infusion, agent, fluid, and fresh-gas-flow bars extend correctly when a case is reopened while still running.
- Fresh gas flow is represented as a timeline lane/bar with FGF, FiO2, carrier gas, calculated FiAir/FiN2O, and FiO2 clamped to the valid clinical range.
- Legacy scalar gas entry rows were removed from the active UI and the legacy scalar gas DB columns are no longer written.

### Changed - Mobile/web parity and sync
- Mobile maps payloads to canonical web/API field names before persistence.
- Case updates use timestamp/header conflict detection so stale mobile edits do not silently overwrite newer web edits.
- Mobile autosave queues offline patches, flushes queued saves, and exposes conflict/queued/saved states.
- Live case refresh uses polling/SSE fallback so mobile can see web-side changes and web can see mobile-side changes.
- Mobile now exposes web-parity actions/surfaces for case details, printable protocol, share summary, audit logs, admin console, handover, postop, AI advisor, and intraop timetable.

### Changed - Preop, postop, and form quality
- Mobile preop was redesigned into section-based, scrollable, thumb-friendly entry with inline autocomplete and context-specific number controls.
- Diagnosis and comorbidity fields use the local Bulgarian/English ICD-10 database.
- Medication allergy is stored using `Medication.kind = ALLERGY`; deselecting the allergy boolean clears associated allergy text/rows.
- Difficult-airway notes, team notes, physical exam report, and event complication notes are limited to 500 characters and cleared when their controlling boolean is false.
- General inhalational anaesthesia auto-selects expected monitoring defaults: SpO2, NBP, ECG, temperature, and EtCO2.

### Changed - OMOP/export and research reproducibility
- Added local Athena/OMOP vocabulary import tables and `scripts/seed-athena-vocabularies.ts` for full vocabulary-backed concept resolution.
- `ConceptMap` now stores mapping method, confidence, review state, mapping notes, and Athena vocabulary version.
- OMOP export now reads from normalized rows and active `CaseEvent` rows instead of parsing legacy blobs.
- Export includes labs, vitals, intraop glucose, gas settings, bolus drugs, infusions, inhalational agents, vascular access, selections, complications, postop recovery vitals, Aldrete subscores, and provenance/version metadata.
- Export bundles now include table counts, mapping summary, de-identification metadata, and quality warnings; app exports warn rather than block.
- Export `source_version` and snapshot schema version are now `3.0.0`.
- Free-text fields are redacted before AI advisor/export use; coded ICD/LOINC/ATC/option values are preserved.

### Security, tooling, and migration notes
- Centralized role authorization with `requireRole`; case-scoped vitals scan now enforces case access before sending images to AI.
- Production CORS is fail-closed without explicit allowed origins; login, registration, token revocation, audit logging, HOD scoping, transfer checks, and admin routes were hardened.
- Mobile now has baseline ESLint, typecheck, and Vitest coverage; web and mobile deployment checks cover typecheck, lint, tests, Expo doctor, and build prerequisites.
- Do not edit old applied Prisma migrations. Fresh/live deploys must run migrations, seed vocabularies, seed labs, seed option library, seed concept maps, generate/fetch option-library fallback snapshots, and run relational/data-quality backfills.

---
All notable changes to the web application are documented here.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.0.0/).

---

## [2.3.0] — 2026-06-20

### Added — Shared Option Library
- New `OptionLibrary` table: one shared, modular catalog for every intraop/preop pill-button option (position, technique, vascular access, airway management, monitoring, premedication drugs, intraop drugs, intraop infusions, inhalational agents, intraop fluids, clinical events) — replaces hardcoded lists that had drifted between web, mobile, and even within mobile itself.
- New master endpoint `GET /api/library/[category]`, consumed by both apps via a `useOptionLibrary(category)` hook.
- Seed content lives in one small file per category under `lospor-app/src/data/option-library/`; `scripts/seed-option-library.ts` is a thin orchestrator — adding or editing an option no longer touches application code. Also exposed as a protected production maintenance action, `POST /api/admin/maintenance/seed-option-library` (ADMIN + `ALLOW_MAINTENANCE_SEED=true` required, audit-logged, idempotent).
- Fixed a real mobile/web data mismatch surfaced by the migration: mobile stored different technique codes than web for the same clinical techniques (e.g. `GENERAL_COMBINED` vs `GENERAL_BALANCED`). Both apps now share one code per technique.
- Monitoring gained a genuine `respiratory` group (capnography, temperature) shared by both apps, replacing a display-label workaround that only relabelled "Standard" as "Respiratory" in the UI.

### Added — Offline-safe option library
- Web and mobile now fall back to a snapshot of the option library bundled into the app itself if a device has never successfully synced and has no prior cache either (first load/install + no connectivity) — previously this showed silently empty pickers with no fallback at all.
- A visible banner appears whenever any picker is running on cached or bundled (non-live) data, so a clinician never silently trusts a list without knowing it might be stale; a background retry every 30s swaps in live data the moment connectivity returns, no reload needed.
- A successful-but-empty `200 []` from `/api/library/[category]` is now treated the same as a fetch failure (never trusted as "live") — an unseeded live DB can no longer silently blank out a picker with no banner.
- `npm run build` now regenerates the bundled snapshot fresh from the database before every Vercel deploy (`scripts/generate-option-library-fallback.ts`), and **fails the build** if the DB is unreachable or any category comes back empty. Mobile/EAS fetches the snapshot from a shared-secret-protected web endpoint (`GET /api/internal/option-library-snapshot`) via an `eas-build-pre-install` hook, since EAS can't reach the database directly. A separate content-hash staleness check (`npm run check:option-library-fallback-fresh`) is available for PR/CI use. See `docs/post-migration-seeds.md` for the env vars that need configuring on Vercel/EAS for this to be active.

### Changed — Web Intraop Timetable
- New dedicated **Infusions** row, separate from the Drugs row — starting an infusion no longer requires picking a drug and then choosing "Bolus" vs "Infusion"; Drugs is bolus-only, Infusions has its own entry point, matching the mobile app's separated Drug/Infusion/Fluid/Agent layout.
- Web's intraop timetable now writes real `CaseEvent` rows (bolus, infusion start/rate-change/stop, agent start/stop, fluid start/stop, clinical events) via the same `/api/cases/[id]/events` endpoint mobile already used, instead of only the legacy `keyEvents` JSON blob. Deleting an infusion or fluid now reconciles the full event log server-side.
- IntraopForm.tsx and IntraopTimetable.tsx shrank substantially as a result of the option-library extraction (hundreds of lines of hardcoded option data removed from each).

### Changed — Code quality
- `TechniqueTree.tsx`, `VascularAccessTree.tsx`, and `IntraopTimetable.tsx` no longer populate the option-library data by mutating module-level arrays inside `useMemo`. Every category is now a plain `useMemo`-derived value scoped to the component itself — removes a real (if previously low-impact) risk of two instances of the same component clobbering each other's data, and removes the only place in this codebase doing side effects inside `useMemo`. `calcInfusionTotal`'s weight-basis lookup, the one piece genuinely shared across components/files, now takes it as an explicit parameter instead of reading shared state.

### Security
- Centralized role-authorization (`requireRole`) — replaces 14+ separate `role !== "ADMIN"` checks and two bespoke case-ownership reimplementations with one audited helper.
- OMOP export and the AI advisor's data path now redact free-text fields that could carry identifying information, instead of relying solely on write-time blocking.
- `admin/validate-relational` renamed to `admin/repair-relational` to reflect what it actually does (rewrites the relational mirror, not a read-only check); relational-sync failures are now written to the audit log instead of only a server console line.

### Fixed
- Stale ICD-11 references in live UI text (guided tour, i18n strings, AI translation prompt) corrected to ICD-10; removed the unused, dead `groq-translate.ts`. "Anonymised" language in live UI text and legal copy (GDPR protocol notice, Terms of Use, OMOP export metadata) corrected to "de-identified/pseudonymised," matching the project's own established wording.
- Corrupted comment-divider text (mis-encoded box-drawing characters) cleaned up across the codebase.
- A case closed mid-infusion (or mid-fluid, mid-agent) and reopened later now shows the running bar correctly extended to the current time on load, instead of frozen wherever it was at the last save. The client-side timetable extends non-stopped segments using the user's local wall clock; server-side read-time extension was intentionally removed because stored HH:MM values are not UTC instants. Rate-change boundaries are untouched, so per-segment infusion totals stay correct across the extension.
- `package-lock.json` in both `lospor-app` and `lospor-mobile` was still pinned at `2.1.1` despite `package.json` reading `2.3.0`.

### Migration notes
- `LibraryCategory` was expanded after the original option-library migration. Existing environments must receive the additive `ALTER TYPE ... ADD VALUE` migration before `scripts/seed-option-library.ts` runs, otherwise categories such as `SEX`, `AGE_RANGE`, and `HANDOVER_ITEM` cannot be inserted.
- Confirm the live Supabase `_prisma_migrations` state before deployment if the enum was previously repaired manually or drifted outside Prisma; an edited historical migration file will not repair an already-applied environment.

### Backfill note
- A case whose intraop data predates this release's web event-wiring still gets a one-time backfill of `CaseEvent` rows the first time it is touched through the events API. Current code reconstructs timestamps from the intraop record day plus the stored start-time/5-minute column offset where possible, and writes `source: "backfill"` because those rows were not submitted by either app. Legacy intraop `startTime` values may still use the schema's `2000-01-01` time-only convention; that dummy date is not the event backfill source label.

## [2.1.1] — 2026-06-19

### Changed — Release Hardening
- Centralized role-access logic so `HEAD_OF_DEPT` users without an institution fall back to their own cases instead of matching null-institution records.
- Expanded the server-side PII gate across the major clinical free-text fields, including airway notes, blood product notes, medication/allergy text, premedication text, physical exam report, intraoperative complications, and postoperative disposition notes.
- Production CORS now fails closed on Vercel when `CORS_ALLOW_ORIGIN` is not configured.
- Bulgarian ICD-10 diagnosis/comorbidity search now stores code-first tags with English/Bulgarian label snapshots and uses `labelBg` for Bulgarian UI display.
- Documentation language now consistently describes LOSPOR data as de-identified/pseudonymised with no direct patient identifiers, not absolutely anonymised.
- OMOP wording clarified as a partial/OMOP-inspired research export until full concept mapping is complete.

## [2.0.0] — 2026-06-19

### Added — Database Optimization (research-grade)

**ICD-10 migration (replaces ICD-11)**
- Removed live WHO ICD-11 API dependency (`who-icd.ts`, `/api/search/icd11`), all ICD-11 cache tables (`Icd10BgCode`, `Icd11Code`, `Icd11Alias`), and Mistral diagnosis-translation.
- New `Icd10Code` table (WHO ICD-10 + official BG MZ labels) and `Icd10Synonym` table (ICD-10CM search synonyms from Athena).
- `/api/search/icd10` now performs local DB full-text search — fast, offline, no external dependency.
- Diagnosis and comorbidity search in web PreopForm and mobile updated to ICD-10.
- Body-system classification updated to ICD-10 only (`icd-categories.ts`).
- Comorbidities gain `icd10Code` column (Gap 2) — comorbidities are now coded identically to diagnoses.

**LOINC-coded labs (Theme B)**
- `LabResult` gains `valueNum Float`, `unitCanon`, `loincCode`, `referenceLow`, `referenceHigh`, `abnormalFlag`, `takenAt`, `source`.
- New `LabLoinc` table: 67 entries mapping canonical lab names to LOINC codes and reference ranges.
- `relational-sync.ts` populates LOINC fields and computes `abnormalFlag` automatically on each case save.
- MCHC canonical unit corrected from g/dL to g/L (SI); Mistral prompt and server normaliser updated.

**ATC drug coding (Theme C)**
- New `Atc` table: full ATC classification tree seeded from Athena (~6,300 codes, 5 levels).
- New `Drug` table: Bulgarian drug registry seeded from `drugs.json`.
- `CaseEvent` (drug events) gains `atcCode`, `drugId`, `drugRoute` columns.
- New `Medication` table: preop medications as coded rows alongside legacy `currentMedications` JSON.

**Per-field audit log (Theme D)**
- New `CaseFieldChange` table: records field-level diffs on every preop/postop save (section, field, oldValue, newValue, userId, timestamp).
- Written best-effort after each PATCH — never blocks a clinical save.

**Finalisation snapshot (Theme E)**
- New `CaseSnapshot` table: full-case snapshot written on COMPLETE transition (one row per case, updated on re-finalization).
- Includes schema version (`2.0.0`) so published datasets can cite the exact structure.

**Relational validator (Theme A2)**
- New `POST /api/admin/validate-relational` endpoint (ADMIN only): re-derives all relational rows from authoritative JSON, detects and repairs drift. Accepts `?caseId=` for single-case repair.

**Vocabulary seed scripts**
- `scripts/seed-vocabularies.ts`: streams Athena CSVs from local `athena/` folder to seed `Icd10Code`, `Icd10Synonym`, `Atc`, and `Drug` tables. Idempotent.
- `scripts/seed-lab-loinc.ts`: seeds `LabLoinc` table with all 67 LOINC codes.

### Migration
- `20260619100000_v2_database_optimization` — drops 3 ICD-11 tables, adds 8 new tables, extends `LabResult`/`Comorbidity`/`CaseEvent` with nullable research columns.

---

## [1.2.0] — 2026-06-18

### Added — relational clinical data (JSON normalisation)
- Clinical data previously stored only as JSON blobs is now also mirrored into
  queryable SQL tables: **pre-op diagnoses, procedures, comorbidities, lab results**
  (`PreopDiagnosis`, `PreopProcedure`, `Comorbidity`, `LabResult`), **intra-op
  vascular accesses** (`VascularAccess`), and the controlled-vocabulary multi-selects
  — positions, techniques, airway devices/tools, ventilation modes, handover items —
  in a generic `CaseSelection` table. Intra-op **vitals** gained typed columns on
  `CaseEvent` (`systolic/diastolic/heartRate/spO2/etco2/temp`).
- The JSON columns remain authoritative and are still the apps' read path, so there
  is **no user-visible change and no slowdown** — the rows are an indexed query
  surface for research and exports.
- Rows are written **best-effort** on each case save (a sync failure can never block
  a clinical save) and are reconciled (delete + re-insert) so they can't drift.
  Backfill script (`scripts/backfill-relational.ts`) populates existing data.

### Migration
- `20260618000000_relational_clinical_rows` — additive: 6 new tables + 6 nullable
  `CaseEvent` columns. No existing column changed or dropped.

---

## [1.1.1] — 2026-06-17

### Fixed
- **CORS preflight** now allows `PUT` and the newer mobile/event headers (`x-lospor-intraop-updated-at`, `x-lospor-force-update`, `x-lospor-source`, `x-idempotency-key`). Browser/PWA intraoperative edits, conflict-detected saves, and idempotent offline replay previously failed preflight even though the routes would have accepted them (native was unaffected).
- **Finalised cases are now protected on the event `PUT` path** (edit/delete reconciliation), matching `POST`/`PATCH` — a finalised intraoperative record can no longer be modified.
- **Case codes use the current calendar year** (yearly numbering per user) instead of the user's registration year.
- **HOD dashboard scoped to its own institution** — the dashboard queried the database directly and showed a Head of Department *every* case across all institutions; it now restricts to the HOD's own institution (a HOD with no institution sees only their own cases). Cross-institution data exposure fixed.
- **Constant-time login** — login no longer returns early for unknown emails and uses a valid bcrypt dummy hash on both web and mobile paths, so response time can't reveal whether an email exists.
- **Desktop "Ongoing cases" button** now reads the paginated `/api/cases` response (`{ cases, … }`) instead of expecting a raw array.
- **Transfer route** now applies the explicit HOD null-institution guard used elsewhere (a HOD with no institution falls back to owner-only).
- **Unfinalize undo window** extended from 5 to 30 minutes to match the window shown in the apps.
- README quick start uses `prisma migrate deploy` instead of `prisma db push`.

### Removed
- Stale developer scripts (`prisma/scrape-institutions.ts`, `scripts/process-data.ts`).

---

## [1.1.0] — 2026-06-15

### Intraoperative event store (event-sourcing)
- New immutable `CaseEvent` table is the source of truth for the intraoperative chart. The legacy `keyEvents` projection is now a cache rebuilt from these rows, so every reader (web/mobile chart, printable protocol, OMOP export) is unchanged.
- Concurrent intraoperative writes are serializable and idempotent (keyed by event id) — two clinicians documenting the same live case can no longer drop each other's entries, and offline retries never create duplicates.
- Edits and deletes are append-only: an edit supersedes, a delete tombstones, and the full history is preserved for audit/medico-legal purposes.
- Infusion rate changes are now projected as rate segments, so the chart shows the correct rate before and after each change.
- Intraoperative stale-write conflict detection (matching pre-op/post-op); malformed conflict-timestamp headers are rejected instead of silently skipped.
- Every event write is Zod-validated, PII-checked, and audit-logged.

### Security & reliability
- Rate limiting moved to a shared, serverless-safe database store (the previous in-memory limiter reset per instance in production).
- Added per-IP login throttling alongside per-email.
- Token revocation is now checked against the database on every request (closes a cold-start window); new `POST /api/auth/logout` revokes a mobile token server-side.
- Fixed an authorization edge case for Heads of Department with no assigned institution; added consistent CORS preflight handling to all mobile-called routes.
- An admin or Head of Department can now clear a stale case lock instead of being blocked by it.

### Wording
- Softened "GDPR compliant" to "designed with GDPR principles" pending formal legal review.

### Database
- New migrations: `CaseEvent` table and versioning columns, shared `RateLimit` table, `IntraoperativeRecord.updatedAt`.

---

## [1.0.0] — 2026-06-11 "First public release"

This is the first stable, publicly tagged release of LOSPOR. It consolidates all development from v0.1.0 through the v0.4.x series into a production-ready perioperative case register with a full web app, mobile-companion API, and PWA.

### Authentication & user management
- User registration with admin approval flow — new accounts are pending until an administrator approves them
- Login with bcrypt password hashing (cost 12) and per-email rate limiting (10 attempts / 15 min)
- Registration rate limiting (5 attempts / hr / IP)
- NextAuth v5 JWT sessions with 8-hour expiry and DB-backed JTI blocklist for instant revocation on sign-out
- Bearer token endpoint (`POST /api/auth/token`) for mobile companion login — same security guarantees as web session
- User profile API (`GET /api/user`) returning name, title, role, and institution for mobile settings
- Admin panel: pending registration approvals, Head of Department role requests, role management, paginated/filterable audit log

### Security & GDPR compliance
- Security headers: `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, Content Security Policy
- Server-side PII detector on all free-text fields: Bulgarian EGN (with checksum), 7+ digit sequences, date patterns, email addresses, two consecutive capitalised words (name heuristic). PII blocks are logged to the audit trail and returned as a 400 with a plain-language explanation
- GDPR design: no patient identifiers ever stored. Case codes are auto-generated (`YYYY-NNNN`). The printable protocol renders blank fields for patient name and ID — the clinician fills them in by hand after printing
- All AI inference uses **Mistral AI (La Plateforme)**. EU-region inference is preferred; requests may fall back to Mistral's global endpoint if the regional API is unavailable. US-hosted providers (Groq, OpenAI, etc.) are not used anywhere in the codebase
- Privacy Policy v1.1 — sub-processors section now explicitly covers Mistral AI image processing for lab scan and monitor scan
- Terms of Service v1.1 — new clause 3a documents user obligations when using AI image scanning features
- AGPL-3.0 `LICENSE` file with `Copyright (C) 2026 Kaloyan Dzhunov`

### PWA and mobile redirect
- Progressive Web App support: `src/app/manifest.ts`, offline fallback page, `PwaInit` component for service-worker registration
- `proxy.ts` overhauled: mobile browser user agents redirected to `MOBILE_PWA_URL`; applies on all non-API, non-auth routes; configurable via environment variable so the PWA can be served from a separate static deployment without changing application code

### Dashboard
- Defaults to all accessible cases (full history, reverse chronological)
- Clickable stat cards: Today, This month, Active, Drafts, Awaiting postop, Complete, Handovers, ICU
- Horizontal scope chip rail always visible on load
- Full-text dashboard search (`DashboardSearch` component): searches by case code and procedure name
- Pagination via `?skip` / `?take` on `GET /api/cases` (capped at 200 per request)

### Case lifecycle
- Status chain: `DRAFT → IN_CONSULTATION → AWAITING_ALLOCATION → IN_PROGRESS → AWAITING_POSTOP → AWAITING_REVIEW → COMPLETE`
- `AWAITING_REVIEW` status: automatically entered when postop is saved on an in-progress case; 30-minute review window before finalisation
- Case presence lock: one active editor per case at a time (`CaseLock` DB model, 30 s TTL, 15 s heartbeat). Other devices enter **Watching** mode with a takeover option
- Conflict detection: stale mobile writes rejected (409) if the server record was updated since the client last loaded it
- Live case refresh: SSE event stream (`GET /api/cases/[id]/stream`) with polling fallback
- Case deletion (non-finalised only), unfinalize API for the review window, print-token API for PDF generation

### Preoperative assessment form
- Demographics: age, sex, height, weight with live BMI, IBW (Devine formula), and ABW badges
- ICD-10/ICD-11 diagnosis and procedure tagging with autocomplete
- Medical history: ICD-coded comorbidity tags grouped by body system
- Current medications: drug name / INN search backed by Bulgarian Drug Agency register (3,661 entries)
- Clinical anamnesis: allergies (allergen search + latex flag), family anaesthesia problems, dental flags, smoking and substance abuse habits
- Airway assessment: Mallampati, mouth opening, thyromental distance, neck mobility, ULBT, Cormack-Lehane, feature flags; entire block can be marked Unable to Obtain
- Vitals: BP, HR, SpO₂, temperature, RR — each with individual Unable to Obtain toggles
- Lab results: searchable panel with reference-range highlighting for 100+ tests across 9 categories
- **AI lab scan**: camera/gallery upload of printed lab reports; Mistral vision model extracts results against a fixed catalogue of recognised tests with canonical units (Hb g/L, Hct ratio, glucose mmol/L, etc.); unknown test names are discarded server-side before the preview reaches the user
- Risk scores: RCRI (0–6), APFEL (0–4), STOP-BANG (0–8) — computed live; inputs auto-derived from demographics where possible
- AI pre-operative advisor: sends only structured clinical fields (no free text) to Mistral; opt-in per case; consent recorded in audit log; advisory disclaimer displayed in UI
- Auto-save 1.5 s after last change; validation scrolls to the first failing section on submit

### Intraoperative form and timetable
- Timing: operative month/year (no exact calendar date stored), start/end time, next-day flag for midnight-crossing cases, auto-computed duration
- Anaesthesia technique tree: General (ETT, LMA, TIVA variants), Neuraxial (Spinal, Epidural, CSE, DPE with level selectors), Peripheral blocks (Upper / Lower / Trunk / Head & Neck / Ophthalmic), Sedation, Local, Other
- Volatile agent and fresh gas: agent selector (Sevoflurane, Desflurane, Isoflurane); FGF 0–100 L/min; carrier gas (O₂ always present, Air and N₂O mutually exclusive); FiO₂ 0–100%
- Position: 15 positions across 5 groups; multiple selections allowed
- Monitoring: 18 modalities across 4 groups; selecting a monitor adds its vitals row to the timetable automatically
- Airway: device, tube size, cuff state, PEEP, ventilation mode tree, tools, Cormack-Lehane, DLT/endobronchial details
- Vascular access: Arterial (6 sites), Peripheral IV, PICC (3 sites), Central line (5 sites); size, French/gauge presets, depth
- Preop summary card above the timetable: ASA, BMI, IBW, ABW, vitals, Mallampati, airway flags, allergies, comorbidities, abnormal labs
- Equipment suggestions card: ETT/LMA size, TV/RR/PEEP/I:E, fluid rate, Foley/NGT depth — derived from demographics
- **AI monitor scan**: camera/gallery upload of the anaesthesia monitor screen; Mistral vision model extracts visible vital signs into the entry fields; user reviews before saving
- Fluid balance: crystalloids, colloids, blood products with notes, urine output
- Complications free text (max 2,000 chars)

### IntraopTimetable
- 5-minute grid, starts at 1 hour (12 columns), auto-expands as the live clock advances
- Live orange "now" marker, advances every 10 s; selected column follows clock automatically
- Vitals rows (BP stacked bar, HR, SpO₂, EtCO₂, temperature) rendered dynamically from active monitors
- Drug boluses: side-panel quick-pick or in-cell picker; drag to move; Del to delete; → to copy; keyboard 0–9 for dose; IBW-pre-filled dose slider for 28 common drugs
- Infusions: continuous colour bar; mid-infusion rate change; stop at any column; total dose computed from rate × time segments
- IV fluids: 12 types; end with partial or full volume; total volume shown
- Inhalational agents: continuous bar; switching agents auto-stops the previous
- Auto-fill vitals: carries forward EtCO₂, SpO₂, temperature from the previous column as the clock advances (toggle in Settings)
- Auto-fill BP & HR: secondary toggle also carries forward systolic BP, diastolic BP, and heart rate
- Backfill on reopen: fills any gap to the current clock time using the last recorded values when an in-progress case is reopened
- SVG chart / grid toggle; Undo/Redo (Ctrl+Z / Ctrl+Shift+Z); keyboard legend

### Postoperative form
- Modified Aldrete score (Activity, Respiration, Circulation, Consciousness, SpO₂) with auto-summed total
- Recovery vitals: SBP, DBP, HR, SpO₂, temperature (each with stepper/slider entry)
- Pain NRS (0–10), PONV flag
- Disposition: Ward / PACU / ICU with clinical notes
- Handover checklist: 8 groups, 28 items; group header turns green when all items checked
- Complications free text
- Auto-save 1 s after last change

### Printable protocol
- Two-page A4 landscape PDF: intraoperative timetable (page 1), pre- and postoperative summary (page 2)
- Patient identity fields rendered blank — filled in by hand after printing
- Timetable scales automatically to case duration

### Data export
- `GET /api/export` — authenticated users can download a JSON export of their account, all cases, and audit log entries (GDPR Article 15)

### ICD-11 search and translation
- `GET /api/search/icd11` — live WHO API lookup with Bulgarian label cache (`Icd11Alias` table)
- `src/lib/mistral-translate.ts` replaces the misnamed `groq-translate.ts`; uses `open-mistral-7b` on Mistral EU

### OMOP mapping
- `src/lib/omop-mapper.ts` — maps internal case fields to OMOP CDM concepts for future de-identified research export

### Error monitoring
- Sentry SDK integrated (`sentry.client.config.ts`, `sentry.server.config.ts`, `sentry.edge.config.ts`) for runtime error tracking in production

### Testing
- `src/__tests__/` — Vitest unit-test suite; `vitest.config.ts` configured for the Next.js app-router environment

### Database migrations
- Formal Prisma migration system: `prisma migrate deploy` runs automatically on Vercel build before `next build`
- `20260530000000_init` — baseline migration for all tables at v0.4.3
- `20260609000000_intraop_gas_and_recovery_vitals` — adds FGF/carrierGas/FiO₂ to IntraoperativeRecord; adds recovery SBP/DBP/HR/SpO₂ to PostoperativeRecord; adds `Icd11Alias` table; adds performance indexes; **removes** `timeInRecoveryMin` from PostoperativeRecord

---

## [0.4.4] — 2026-06-09 "Intraop and recovery parity"

### Added
- Persisted FGF, carrier gas, and FiO2 fields with a production migration and mobile/web API support.
- Recovery SBP, DBP, heart rate, SpO2, and temperature on web and mobile with shared clinical controls and initial values matching preop ranges.
- Comprehensive stored-data reference in `docs/data-model.md`.

### Changed
- Gas entry now uses FGF 0-100 L/min, O2 with mutually exclusive Air/N2O, and FiO2 0-100%.
- Selected anaesthesia techniques include their category in compact labels.
- Case summaries and generated protocols display the current gas model and postoperative recovery vitals.

### Removed
- Time in recovery / Time in PACU from the schema, forms, summaries, protocols, translations, and documentation.

### Fixed
- New gas values are no longer discarded by API validation or the Prisma mapper.

---

## [0.4.3] — 2026-05-30 "Data layer"

### Added
- `AWAITING_REVIEW` case status between `IN_PROGRESS` and `COMPLETE`
- Case presence lock (`CaseLock` model, 30 s TTL, 15 s heartbeat); Watching mode with takeover
- Conflict detection on case updates (stale writes rejected with 409)
- Live case refresh via SSE (`GET /api/cases/[id]/stream`) with polling fallback
- New routes: events, lock, stream, unfinalize
- Intraop vitals backfill on reopen
- Prisma formal migration system; Vercel build updated to `prisma migrate deploy && next build`

### Changed
- Dashboard scope rail and stat-card filters
- AI advisor expanded patient context
- Mobile sync mappers (`_mappers.ts`) covering preop, intraop, postop aliases
- Token blocklist pruning; PII pattern expansion; rate limiter pruning
- Pending transfers include `procedureName`

### Removed
- `ShareCaseButton` component

### Fixed
- Production login failure on `AWAITING_REVIEW` enum value

---

## [0.4.2] — 2026-05-24

- Full Bulgarian UI translation for all user-visible strings
- Vercel Analytics (anonymous page-view tracking)
- AI disclaimer corrected (informational summary, not clinical advice)
- Lab scan GDPR notice strengthened
- Privacy Policy PII best-effort notice added

---

## [0.4.1] — 2026-05-24

- Fixed Terms and Privacy links not opening when logged in

---

## [0.4.0] — 2026-05-24

- 30-minute postop review window with countdown banner
- Expanded lab catalogue (100+ tests, 9 categories, reference ranges, search)
- AI lab scan (Mistral vision, GDPR notice, preview-before-import)
- HOD access restricted to own institution

---

## [0.3.0] — 2026-05-21

- GDPR data minimisation: removed staff names, exact surgery date, patient identity fields
- Consent screen, Terms checkbox on registration, `/privacy` and `/terms` pages
- Data export (Article 15) and account deletion (Article 17) under Settings
- Migrated AI to Mistral La Plateforme (EU); removed Groq
- DB-backed JWT revocation, constant-time login, soft-delete

---

## [0.2.0] — 2026-05-20

- Admin approval for registrations; rate limiting; security headers; audit log; Zod validation

---

## [0.1.0] — 2026-04-01

Initial release. Preoperative, intraoperative, and postoperative data entry. PDF export. ICD-11 search. AI advisor. Guided tour. Dark mode. Bilingual (English / Bulgarian).
