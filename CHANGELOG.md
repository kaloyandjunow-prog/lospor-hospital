# Changelog - LOSPOR Hospital

## [Unreleased]

## [1.32.0] - 2026-12-31

Vendors API, Web and PWA 10.23.0; Core stays 10.22.0 and Browser 0.11.6. **No migration.** The update moves the reading of photos to
Ministral 14B in every hospital, once.

### Added

- **A photo of a lab report is framed before it is sent**, on the web and on the phone. Only what is inside the frame leaves the
  device, so the patient's name and number can be left out. When the reading fails the photo stays open and can be sent again.
- **Mistral Large 4 can be chosen in Status** for photos of lab reports and monitors.

### Changed

- **Photos are read with Ministral 14B by default**, in place of Mistral Large 3. On made-up lab reports it was as accurate as Large 4
  and steadier in time. **The update moves every hospital to it once, also one that had saved another model**, and the audit history
  records it. A model chosen in Status afterwards stays. The model of the preoperative advisor is not changed.

### Fixed

- **A long lab report is no longer lost with "no connection to the server".** The phone stopped waiting after 20 seconds and the web
  after 30; the reading may now take 60.
- Two packages the phone app is built with (`ws`, `js-yaml`) are updated for newly published vulnerabilities.

## [1.31.0] - 2026-12-30

Vendors Core, API, Web and PWA 10.22.0; Browser stays 0.11.6. **No migration.** The adult clinical set v6 is switched on by the
update; the paediatric one stays v6. The names of the new allergen codes are in
the vocabulary file of Central 2.9.7.

### Added

- **Spinal anaesthesia in adults**: buttons 1.5, 2, 2.5, 3 and 3.5 mL for the local anaesthetic, a warning above 4 mL and at most
  10 mL. The slider went to 60 mL before.
- **A warning for ketorolac** when renal failure is recorded or the patient takes an anticoagulant or antiplatelet. It blocks nothing.
- **Drug groups in the allergy field** (penicillins, cephalosporins, NSAIDs, local anaesthetics, opioids, muscle relaxants), and a
  code for every common allergen in the research export. An allergy to a food or pollen is no longer exported as one to a drug.

### Fixed

- **The preoperative summary on the phone names the patient**, and allergies, age and weight are on every intraoperative tab.
- **A new row in the instructions for home medicines no longer disappears** while its medicine is not chosen, and no hours are
  chosen in advance.
- A dose entered in mL shows how many mg it is. A cancelled operation is not counted as ongoing.
- When the sign-in has expired, the phone says so, not "check your connection".
- Indicators say "под 5 случая" when a figure is withheld. The rest is in the changelogs of Web and PWA.
- **Status says "being downloaded" while a release is only downloading**, not "an update is under way".
- **A vulnerability accepted for several packages is listed once**, with how many times it was accepted.

## [1.30.1] - 2026-12-29

Vendors Core, API, Web and PWA 10.21.1; Browser stays 0.11.6. **No migration.** A case filled in from two devices keeps what both
entered, and a field both changed is asked about on the phone too.

### Added

- **"Which one stays?" on the phone**: "Meanwhile another device recorded blood loss 300 mL. Keep 300 mL or record 250 mL?" Only
  when both changed the same field to different values. A change made without a connection is asked about when it is back.

### Fixed

- **A tap on the phone no longer undoes what another device entered.** Choosing a ventilation mode removed the airway note
  written on the web, a position replaced the other one, and blood loss emptied the diuresis. Lists are put together too.
- **A form left open on the web shows what another device saved just before its own save.**
- **A preoperative form kept on the phone sends only what was changed in it**, not the whole form over the case.
- **The case's notes no longer write over a colleague's.** What both added stays; the same text changed on both is asked about.
  On the phone there is no blank box when the notes could not be read.
- **An intraoperative form opened on the web before the case was started takes in what the phone enters** (start, technique,
  monitoring, airway), and its first save no longer empties it.
- **A number typed in a filled cell of the vital signs on the web replaces the one there.** Typing 130 over 100 made 100130,
  which was refused.
- The age of a small child is "5 months" in the phone's preoperative overview and in unsent cases, not "0y".
- The question about a number changed twice says "another device" when no name is known, not "another user".
- The list before closing a case says no fluids are charted, not no infusions.

## [1.30.0] - 2026-12-29

Vendors Core, API, Web and PWA 10.21.0; Browser stays 0.11.6. **No migration.** "New case" on the web no longer keeps the earlier
patient's case open, and two people who change the same number are asked which one stays.

### Changed

- **Two people on one number are asked which stays**, on the web and the phone: "Meanwhile Dr Ivanova recorded heart rate 105. Keep
  105 or record 120?" Only where both changed the same number of the same entry while it was open; anything else is kept from both.
- **A route typed in the search wins** ("midaz 8 mg po", "мидаз перо 8мг"): the dose opens on it.
- **During the operation a child's paracetamol, metamizole and clonidine open on the vein**; by mouth stays in the list. Clonidine
  has no intravenous dose in the library, so its box is empty. Premedication is as it was.
- **Who else has the case open is a circle with initials at the top**: nothing on the screen moves; a tap says who and where.
- A beard is not asked about under 12 years. An answer already saved is still shown.
- "Инцизия" finds "Оперативен разрез".
- On the phone, an entry sheet's title says the time of its row, the timetable follows the current time only while it is on
  screen and no sheet is open, and "… added · Undo" goes by itself after 15 seconds.

### Fixed

- **"New case" pressed inside a case on the web opens an empty form.** The earlier patient stayed on screen, and what was typed
  next was saved into that patient's case. The phone was not affected.
- **A corrected blood pressure no longer keeps the mean of the old one**, cuff and arterial line alike. A mean typed by hand stays.
- **On the phone, a row's vital signs open with what is in the row.** In a case not begun on a whole five minutes the sheet could
  open empty over a reading already there, and saving wrote a second one.
- On the web, the postoperative form sends its last change when it is left at once.
- "Is the case still running?" waits 60 minutes from when something was last entered, and is not asked again after Cancel until
  the next entry. "Still running?" names a fluid, an infusion or an agent as the table does.
- On the phone, the totals in an opened row count to the end of that row, and the green dot marks only a row with vital signs.

## [1.29.0] - 2026-12-29

Vendors Core, API, Web and PWA 10.20.0; Browser stays 0.11.6. **No migration.** The guidance set is chosen in Status, one-time
links name their account, and a row of the phone's timetable shows everything entered in it.

### Added

- **On the phone, a row of the timetable opens wide and names everything entered in its five minutes**, in the colours of its menu.
  One tap opens it and spreads the strips at the side; a second tap opens the menu. Scrolling folds it back, and a tap on another
  row only folds it.
- **Status chooses the guidance set the whole appliance works with**, for adults and for children, under "Calculated guidance". It
  asks for a reason and the administrator password, and keeps both sets in the change history. Only the sets delivered with
  LOSPOR are offered, and one whose stored rules differ from the delivered ones is refused.
- **The page with a one-time link and its QR code names the account it is for**: the person's name and username, on the screen and
  on paper, for activation, for a forgotten password and for Status administrators.

### Changed

- **The activation link of a new account is valid for 14 days** instead of 72 hours. Password recovery links stay at 8 hours, and
  activation of a Status administrator at 72 hours.
- **Every update switches to the newest guidance set of each age group**, also where a person had gone back to an earlier one or
  chosen a set of the hospital's own. Going back holds until the next update.
- The handover item for pain names no scale: "Alert if pain score > 4 at rest". A small child is not scored with the NRS.

### Fixed

- **The orange line of the current time crosses the phone's timetable again.** Since 1.28.1 it was a short mark beside the hour. It
  runs behind the readings and stops at their words.
- **A child without an approved profile for a drug no longer gets an adult's quick doses**: for a bolus on the web, and for an
  infusion on the phone, when it is started or its rate is changed. The dose is typed by hand.
- **The phone's table of vital signs colours values by the patient's age.** A normal infant pressure or heart rate was marked as
  an adult's abnormal one.
- **On the web, entries made on another device appear while a cell of the vital-signs table is only selected**, with nothing
  typed in it. They were held back until the cell was left.
- The event log gives the CVP in the unit chosen in the settings, on the web and the phone, and the phone's table shows the TOF
  ratio as 0.4.

## [1.28.1] - 2026-12-28

Vendors Core, API, Web and PWA 10.19.2; Browser stays 0.11.6. **No migration.** Fixes from cases charted from end to end on a
running appliance, on the web and the phone at once, and new guidance sets that switch themselves on.

### Changed

- **An update switches on the new guidance set it brings**, also where a person had chosen the one before; until now that
  choice stayed and the new set was only offered. Hospitals where paediatric edition 6 is installed but not in use move to it
  with this update. An administrator can go back in the clinical app, under "Clinical rulesets", and that choice is kept until
  a newer set comes.
- **A fluid bolus is shown as one on the phone's timeline** ("Bolus 160 mL"), no longer as a fluid that is still running.
- **"Are you sure?" under a fluid's volume is asked for a bolus only.** The size of a bag is not what is given: 500 mL hung for a
  6 kg child was asked about each time.

### Fixed

- **Paracetamol IV as premedication for a child under 10 kg is 7.5 mg/kg.** The note said so, but the dose offered was worked
  out at 15 mg/kg: 50 mg for 3.5 kg. The intraoperative rules were right. The premedication table is part of the app: the guidance set stays edition 6.
- **A decimal comma counts in every number box of the web app**: doses, rates, weight, temperature, labs. In a browser set
  to English the comma was dropped without a word, so that 1,5 mg became 15 mg and 0,05 became 5.
- **A vital sign typed quickly is saved as typed.** A digit could be refused as "a later change on another screen", with
  the whole number still on screen and only its beginning saved.
- The premedication notes for children are in Bulgarian on a Bulgarian screen. In the web app the note, the arithmetic and the
  range now follow the route chosen; midazolam IV was still compared with the oral ceiling. The dose itself did follow it.
- **Opening the postop form no longer empties PONV and the handover list** entered shortly before on another device.
- **Vital signs filled in automatically no longer replace measured ones** when the automatic entry arrives after them.
- **"No airway intervention" keeps the ventilation chosen with it** ("Spontaneous"); it was dropped on saving.
- **The phone's Monitoring shows the last reading, not the first**, and on both it is in the units chosen in the settings: a CVP
  of 10.9 cmH2O stood there as 8.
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
- The circles with a number in the phone's sideways view have a name, "Entries"; a tap opens those five minutes.
- **A bag, infusion or gas stopped in a row says so** ("stopped 13:40") and is pale; it looked as if it was still running.
- **A closed case says so and its fields are locked**, also when it is closed on another device; a tap used to look saved.
- The web app waits before asking for a tube or line whose entry is on its way from the phone.
- A value filled in automatically after a measured one was entered elsewhere is left out quietly; "Not saved" stood in red
  over a row that was saved.
- "1 entry waiting" goes away within seconds of the entry being sent.
- Ending a case that was already ended on another device counts as done, not as an error.
- A total no longer shows an average rate while the infusion is still running or goes on after the operation.
- An open complication lists only what was given from its own card, not every drug since it began.
- The preop overview button is in the strip of sections and no longer covers fields; units of laboratory values, names of drug groups,
  diagnoses and the line "tap for the wheel" are no longer cut.
- Long drug names at the left of the record's chart are no longer cut.
- The web app's short messages appear at the top in the middle; at the right they covered the menu and the side panel.
- Status: a long button stays inside its card, the side menu no longer scrolls sideways, and Certificate has its icon.

## [1.28.0] - 2026-12-28

Vendors Core, API, Web and PWA 10.19.1 and Browser 0.11.6. **No migration.** Fluids by bolus and by hand, a question
under unusual values, and what a day of testing on a running appliance found.

A site that sends to Central: update Central to 2.9.6 first. An older one still takes every batch, but its research database has
no names for the 28 new LOSPOR concepts.

### Added

- **Bolus** beside Bag and Rate when adding a fluid, with quick volumes; a child's are by weight. A bolus given out of a bag
  that is already running is not counted twice.
- **Total given (by hand).** One row for each fluid, in Fluids and at the end of the case, with the calculated amount beside
  it. The balance, the summary and the record use the typed total and mark it as entered by hand.
- **"Are you sure?" under an unusual value**, by the patient's age: weight, height, vital signs, labs, tube size, a single
  bolus or bag, urine and blood loss, and a diastolic pressure that is not below the systolic. It never stops saving.
- **Open screens keep up by themselves** with what is changed on another device, never over something being typed.
- The notes of the children's infusions are in Bulgarian.
- The printed record also shows preoperative vitals, arrhythmia, premedication, notes for the team, the Cormack-Lehane grade
  seen at intubation, the upper lip bite test, smoking and teeth.

### Changed

- **"Today" goes by the start of anaesthesia**, on the dashboards and in the counts. Until it starts, a case counts on the
  day it was opened.
- **The handover instructions name a child's own limits** for heart and breathing rate, in the form and in the record.
- A child's urine and blood loss have quick buttons by weight ("2 mL/kg · 20 mL") and smaller steps.
- A newborn's age is shown in days, and an age entered in months in months.
- Indicators name the operations in Bulgarian, and a count of one to four cases is shown as "<5" everywhere.
- The dashboards' search knows everyday names ("сливици").
- "Неизмеримо" and "Приблизителна кръвозагуба" on the web, as on the phone.

- The premedication "Insulin" is "Regular insulin / Actrapid", as in the intraoperative list, and is exported with its code. Saved
  entries stay as written.

### Fixed

- **A stop always says why.** Closing a case after postop lists what is missing, or gives the server's own reason, instead
  of "try again when online". A value out of range, an end at or before the start, a missing reason for a new airway device
  and a save the server refused are named too.
- **On the web, a form no longer moves on as saved when the same field was changed on another screen**, and a step left and
  opened again shows the values it was left with.
- A total typed at the end of the case and not confirmed with Done is recorded.
- The preoperative summary shows no risk level while unanswered questions could still change it.
- On the phone, the timeline's search puts a medicine typed by its name first, and what is to be read about a spinal or an
  epidural stands beside it.
- **Research export**: absolute neutrophils, lymphocytes, monocytes and eosinophils, prothrombin activity (Quick), protamine
  and urapidil now carry their standard codes.
  So do hypertonic saline 3%, sodium citrate, a stylet, a surgical airway tube, the ways of intubating, a stay in recovery
  and every preoperative question; each change of an infusion's or a fluid's rate is exported at its time.
- Status: clearer texts in the header and in "needs attention".

## [1.27.0] - 2026-12-26

Vendors Core, API, Web and PWA 10.18.1; Browser stays 0.11.5. **No migration.** Fixes found by testing 1.26.0 on a
running appliance.

**The paediatric rules, edition 6, now reach every hospital.** Where a person chose the rule set in use, 1.26.0 did not
install edition 6 at all, so nobody could pick it. The update now installs it and leaves the choice as it is. Status says
"New clinical guidance set available", and an administrator can switch to it in the clinical app, under "Clinical
rulesets".

### Fixed

- **Editing a vital-signs reading no longer brings back old values.** When a colleague had just corrected the same
  reading on another device, the edit wrote the old pressure over the corrected one. It now changes only the values that
  were edited.
- **End case no longer misses a fluid or an infusion started a moment ago** on the web.
- **On the phone, Edit on a vital-signs reading opens the entry sheet with its values.** Before, it opened an editor
  without them.
- A quick second correction by the same person reaches the other screens.
- The dosing panel on the web stays on the screen, the End case buttons are not cut off, and long questionnaire answers
  do not overlap.
- On the phone, medicines saved as plain text are shown as a list, the airway device is written in words, the undo bar
  shows the corrected values, and the language button on the sign-in screen is wider.
- "камък в жлъчката" finds gallstones.

### Security

- The two findings in the database image that have no fix from Debian stay accepted, checked again on 2026-12-26:
  CVE-2026-91094 (dpkg) and CVE-2026-146838 (glibc).

## [1.26.0] - 2026-12-26

Vendors Core, API, Web and PWA 10.18.0; Browser stays 0.11.5. **No migration.**

**After the update, the new paediatric rules (edition 6) are the default by themselves**, on a new installation too.
Nothing has to be switched on. A hospital or a person who chose another rule set keeps it, and can move to edition 6 when
they decide to.

### Added

- **Fentanyl for infants.** 1 mcg/kg is suggested from birth, on a slider from 1 mcg to 3 mcg/kg. Before, a child under 1
  year had no suggested dose and no range. A child's fluids start at a volume for the weight.
- **A dose typed by hand is recorded as typed, with a warning when it is outside the range.** This holds for every drug,
  on the phone and on the web, from the keypad, a keyboard or the quick search. Only numbers are taken, a refused entry
  says why, and a missing unit is asked for instead of assumed to be mg.
- **Every diagnosis has a Bulgarian name, and search knows everyday Bulgarian**: thousands of words and abbreviations for
  diagnoses, operations, drugs and allergies.
- **New warnings**: a spinal or epidural in a patient on an anticoagulant or antiplatelet, methylergometrine with
  hypertension or pre-eclampsia, heparins in the allergy check, and a pressure from 180/110 up. None of them blocks
  anything.
- **Any allergy can be recorded**, not only a medicine.
- **Tube depth**, with a suggested value. The suggested tube size is recorded with one tap.
- **On the phone, a strip over the timeline shows the allergies, age, weight and ASA**, and 120/70 in the quick search
  records a blood pressure.

### Changed

- **When the server does not answer, the apps wait and go on by themselves** instead of asking for a sign-in.
- **Copied vital signs are marked and follow the reading they came from.** Copying stops 30 minutes after the last
  measured reading and during an arrest.
- **An adult's oral tube depth is suggested as height / 10 + 4 cm**, for both sexes.
- **Mallampati is not required under 5 years.** A spinal, a block or infiltration alone no longer asks for an airway
  device.
- **Quality indicators hide a figure of one to four cases**, also when it is out of many, so some figures shown until now
  will read as too few to show. "No complications" written as text is no longer counted as a complication.
- **A hospital's statistics never make a heart-rate limit stricter than the fixed one**, and Status counts heart-rate
  questions the way the apps ask them.
- Typing vital signs on the phone no longer jumps to the next field by itself.
- On the web, one end-case window shows what still runs and what is missing. A case with something running cannot be
  ended there.

### Fixed

- **A vital sign corrected on the phone reaches the server.** Until now the correction stayed on that phone.
- **A database outage no longer signs people out**, even in the middle of a case.
- **Changes waiting to be saved are no longer lost** when the preoperative page on the web refreshes or is left, or when
  the postoperative page on the phone is left.
- **Going on to the chart no longer wipes the planned operation.**
- **Resume puts a reviewed case back in theatre**, and the review countdown cannot close a running case.
- **A conflict between two people asks only about the fields both of them changed.**
- End case, Resume and entries made on another device appear on both apps.
- Cases that no longer exist leave the vital-sign statistics and their case count.
- The year is not written twice in the hospital number, and search results show the number.
- The case header no longer says that the record number and national ID are never stored. The appliance keeps them,
  encrypted.
- Operations, stages and labels that still appeared in English are in Bulgarian.

### Security

- **CVE-2026-116587 (go-jose) is fixed in the web server image.** It was accepted until now for lack of a fix. Caddy
  stays 2.11.9, built with smallstep/certificates 0.31.0, which no longer uses the affected library.
- Two findings in the database image still have no fix from Debian and stay accepted, checked again on 2026-12-26:
  CVE-2026-91094 (dpkg, used only while the image is built) and CVE-2026-146838 (glibc, a character set the appliance
  does not use).

## [1.25.1] - 2026-12-24

Vendors Core, API, Web and PWA 10.17.2 and Browser 0.11.5. **No migration.**

### Fixed

- **An automatic update no longer starts while a case with a planned end is in progress.** The planned end is saved
  ahead of time, and the check read the case as already finished. Sites that turned automatic updates off for this
  reason can turn them on again after installing this release.
- **Scanning a patient's questionnaire never takes back a recorded Yes.** A patient's No could clear an allergy, or
  another Yes, that staff had already recorded. The recorded answer now stays, and the scan names what it kept. For
  cases where a questionnaire was scanned with an earlier release, check the allergies.
- **A patient's "I don't know" no longer blocks the scanned questionnaire.** The server refused every answer scanned
  together with it.
- **A laboratory value confirmed in our unit shows its high or low flag again**, instead of staying marked as
  unconverted.
- **Signing out an idle registered tablet works after sleep and after reopening the app.** The touch that woke a tablet
  started the time again, so the last person stayed signed in.
- **Switching quick login off ends only the sessions opened with a PIN**, not password sessions on the same tablet.
- **A case started from a Time tab left open over midnight** gets the current day and time, not yesterday's.
- The OMOP export of fasting follows the urgency, as the screens do: the last intakes for an emergency, the assignment
  otherwise.

### Security

- mysql2 (CVE-2026-139877), es-toolkit, domutils, css-what, parse5, semver and Next.js updated. The appliance never opens
  a MySQL connection; mysql2 comes with the migration tool.
- One finding without a fix is accepted in the database image: CVE-2026-146838 in glibc, which concerns a character set
  the appliance does not use. Debian has no fixed package for this version yet.

## [1.25.0] - 2026-12-19

A Hospital-only release: Core and API stay 10.17.0, Web and PWA 10.17.1, Browser 0.11.4. **No migration.**

### Added

- **Status: Maintenance > Certificate.** The page shows the certificate browsers are shown: whether it is the
  hospital's own, issued automatically or the temporary one, the names it covers, who issued it and until when, with
  the days left. Hospital IT can replace it there with three files: the certificate with its chain, its private key
  and the root of the issuing authority. A key protected by a password is opened with its password, which is not kept.
  The files are checked before anything changes, and the page says exactly what is wrong: the key does not belong to
  the certificate, the chain does not lead to the root (often a missing intermediate), the clinical or the research
  address is not covered, fewer than 30 days remain. A .pfx file is refused with a note to export it as .pem. After the
  administrator password the server checks everything again, installs it, and puts the previous certificate back if
  the appliance does not pass its check over the new one. The certificate warnings on the overview now lead to this
  page.

### Fixed

- **Replacing the hospital's certificate with one from another authority no longer always fails.** `losporctl config
  certificate operator` checked the appliance against the new authority while the web entry point still served the
  old certificate, so every such change was rolled back with "did not pass the health check". The web entry point now
  loads the new certificate first, and after a refusal it loads the previous one again. Renewals from the same
  authority were not affected.

### Changed

- Status dependencies: hono 4.13.27, eslint 10.17.0, typescript-eslint 8.76.0, tsx 4.23.16.

## [1.24.2] - 2026-12-19

Vendors Core and API 10.17.0 and Web and PWA 10.17.1; Browser stays 0.11.4. **No migration.**

### Fixed

- **Choosing a technique for an airway charted without one now saves it.** When the anaesthesia start is not recorded
  yet, the intraoperative prompt "Which exact sedation or general technique applies?" (and every prompt like it, such
  as a block's side) needs its clinical time confirmed. Choosing the technique did nothing and said nothing. The choice
  is now held and **Confirm the time and save** appears under it, with the time it will be saved at (Web and PWA
  10.17.1).
- **Back from a printed protocol or preop summary returns to the app.** On a tablet the app opens the printable page in
  its own window, and a kiosk has no address bar or browser back. **Back** there went to the web application's copy of
  the case, and the tablet stayed in the web application. It now goes back to the app's screen the page was opened from.

### Security

- The web entry point (caddy), the delivery worker (curl-worker) and the research browser are rebuilt with busybox
  1.37.0-r35 for CVE-2026-124747 (HIGH, fixed upstream).

## [1.24.1] - 2026-12-17

A Hospital-only patch: Core, API, Web and PWA stay 10.17.0, Browser 0.11.4. **No migration.** The fixes come from the first
update of a real appliance (1.22.2 to 1.24.0), which stopped twice and needed console recovery. This update itself
already runs the new checks.

### Added

- **Scan the access code on the app's sign-in screen.** A tablet that runs the app in kiosk mode has no camera app or
  browser, so the QR code an administrator gives for a new account (or a forgotten password) could not be opened on it.
  The sign-in screen of the phone app (PWA) now has **Scan the access code**. It reads the code with the camera, accepts
  only an access link to this same appliance, opens the page that sets the password, and after it goes back to the
  app's sign-in. Codes for another address and other QR codes are refused with a message.

### Fixed

- **A network list written another way no longer stops updates.** A list of networks for Status or Research could be saved
  in a form the next update refused, for example `192.168.1.0/22` where the network starts at `192.168.0.0/22`, or the
  networks out of order. Saving worked and the appliance ran, but every update then stopped, put the previous version back
  and asked for console recovery. Now Status checks each setting while it is typed, says what is wrong and, for a network
  list, shows the exact value to write with a button that puts it in. `sudo losporctl config apply` refuses the same list
  and names the value. An update checks the settings before it takes the backup or touches anything, so a refused setting
  changes nothing and the message says what to correct.
- **A clean rollback is no longer reported as incomplete.** When an update failed and the appliance went back to the
  previous version, the last health check saw the update's own lock and failed on it, every time. The appliance was back
  and working, but it reported "ROLLBACK_INCOMPLETE" and refused the next update until
  `sudo losporctl update recover verify-and-clear --confirm-clear` was run. The check after a rollback now runs as the
  recovery does.

## [1.24.0] - 2026-12-17

Core, API, Web and PWA 10.17.0 (were 10.16.0); Browser 0.11.4 stays. Exchange contract 2.9.4, unchanged. **No migration.**

### Added

- **Patient questionnaire, off by default.** Status → Preoperative form → Sections has a new section, **Patient questionnaire**,
  with its own link in the side menu. It is switched on separately for adults and for children. While one of them is on, the
  section shows the ward's QR code and a sheet to print in Bulgarian. The patient scans it, answers on their own phone at
  questionnaire.lospor.org (six languages) and shows the doctor the code the phone gives at the end. Nothing is sent anywhere:
  the answers stay on the phone. The code carries the questions switched on in Preoperative questions, so print the sheet
  again after changing them. Children whose group has it off are asked only their illnesses and medications.
- **PWA: scan the patient questionnaire.** Where it is on, **Scan the patient questionnaire** sits just before the AI section
  of the preoperative form. Every answer is filled in at once; check the rows after. Height and weight are taken only where
  the form has none, and the age, sex, height and weight the patient gave are shown to confirm it is the right patient.
- **PWA, intraop: the sideways view shows the vital signs as a grid** of five-minute cells, every monitor that is on included.
  A cell is coloured by range, a missed reading stands out, and a tap on a column opens the vitals entry at that time.
- **A congenital heart defect (Q20–Q26) is suggested as an ASA II reason.**

### Changed

- **Tobacco, alcohol and substances are not asked of a child under 12.** Alcohol was asked from 14, smoking and substances at
  every age.
- **Automatic updates also install a release that ships no migration.** Until now only a release labelled
  `service-compatible` was installed by itself, and most releases are labelled `backup-required`, so almost every release waited
  for a person. A release whose newest migration is the installed release's own leaves the database untouched, and activation
  already rolls it back without a restore; it is now installed automatically too. Of the 77 releases so far, 54 shipped no
  migration. A release that migrates still waits for a person to press **Apply**. This takes effect from 1.24.0 onwards:
  updating to 1.24.0 itself waits for **Apply**.

### Security

- **curl-worker image rebuilt** for krb5 1.22.4 (CVE-2026-137717, HIGH, fixed upstream after 1.23.0 was built).
- **Vite 8.4.4** in the migrate and tools images (CVE-2026-140097, a development-server advisory; Vite never serves anything
  on the appliance).
- Accepted again for the 1.24.x line after checking on 2026-12-17, both still without a fix: go-jose/v3 in Caddy and dpkg in
  the PostgreSQL image (see `release-risk-exceptions.json`).

### Release tooling (not part of what runs on the appliance)

- **A new migration older than the previous release's newest is refused.** `release:check` compares the migrations with the last
  published release. A migration written on a branch before a release and merged after it would ship without moving the
  release's newest migration, which the appliance reads as "no migration". Rename it with a current timestamp. No past release
  had one.

## [1.23.0] - 2026-12-16

Core, API, Web and PWA 10.16.0 (were 10.15.0, 10.15.2, 10.15.2 and 10.15.3); Browser 0.11.4 stays. Exchange contract 2.9.4,
unchanged. **No migration.** Status adds one table of its own (each administrator's display choices), which 1.22.x ignores.

### Added

- **Automatic updates, off by default.** In Status → Site settings, **Install new releases** can be set to
  **Automatically, in the update window**. The appliance then downloads and installs each new release itself, inside the update
  window, never while a case is in progress, and only a release that can go back without restoring the database; any other is
  downloaded and waits for **Apply**. Each release is tried once. The release page says what it is doing or waiting for. This
  takes effect from 1.23.0 onwards: updating to 1.23.0 itself is still done by hand.
- **Status: a search box** that finds every page, tab, section and field, and opens the page at that field. The menu is one
  side menu with each page's sections under it; Clinical settings, Institutional settings and Login options are its groups.
- **Status: each administrator can change their own name**, and their initials show on the profile badge.
- **Status: light or dark and sixteen colour palettes**, kept per administrator. The other menu layouts are removed.
- **PWA, intraop: the patient's ИЗ № and the first six digits of the ЕГН in the header**, when the hospital shows them.
- **PWA, intraop (newer layout): one search on top of a row's panel.** It finds medications, infusions, fluids, agents, events,
  complications, FGF, jet and shock. A number after a name gives ready-made entries ("nor 8": 8 mcg, 8 mcg/kg/min or 8 mL/hr);
  a tap opens that item's sheet with the value filled in, and its Add button still confirms.
- **Five laboratory tests**: neutrophils, lymphocytes, monocytes and eosinophils as absolute counts, and prothrombin activity
  (Quick %). HbA1c in mmol/mol, D-dimer marked FEU and liver enzymes in µkat/L are converted to the units used here.

### Changed

- **Lab units are chosen on a scroll wheel, never typed**, in the web app and the PWA; a value entered in another unit is
  converted and kept beside what was typed. On the PWA a scanned row's test is chosen from the list.
- **The newer intraop layout is the default** for accounts that have not chosen one; the classic one stays in Appearance.
- Status: the hospital time zone is a drop-down; availability strips start at a time or date; shorter, impersonal wording in
  English and Bulgarian.

### Fixed

- **On phones and tablets the field being typed in stays above the on-screen keyboard**, with its search results; the keyboard's
  Enter moves to the next field, and moving between fields no longer makes the screen jump.

### Security

- Caddy is built with Go 1.26.12 and golang.org/x/net 0.64.0 (CVE-2026-97044, -97047, -97048, -97049, -97053).
- PostgreSQL image: passwd and login.defs 1:4.17.5-0+deb13u1 (CVE-2026-150246; Debian packages as of 2026-12-16).
- Accepted without a fix: dpkg CVE-2026-91094 in the PostgreSQL image (Debian 13 has no fixed dpkg; only unpacking crafted
  source packages is affected, which the appliance never does) and go-jose/v3 CVE-2026-116587 in Caddy, both until 2027-01-31.

### Upstream

Vendored from Core, API, Web and PWA 10.16.0. The web app's cross-app test helper was merged by hand (the appliance signs in by
username and waits for its own case-ready marker).

## [1.22.2] - 2026-12-13

PWA 10.15.3 (was 10.15.2); Core 10.15.0, API and Web 10.15.2 and Browser 0.11.4 stay. Exchange contract 2.9.4, unchanged. **No migration.**

### Fixed

- **PWA: the opening animation no longer plays again after signing in.** Signing in rebuilt the app for a moment, and a kiosk
  browser read that as the app shutting down. The animation now plays once when the app or its link is opened, and again after
  signing out, over the sign-in screen.

### Upstream

Vendored from PWA 10.15.3; the PWA's root layout was merged by hand (the appliance's own draft-owner change).

## [1.22.1] - 2026-12-13

API, Web and PWA 10.15.2 (were 10.15.1 and 10.15.0); Core 10.15.0 and Browser 0.11.4 stay. Exchange contract 2.9.4, unchanged. **No migration.**

### Added

- **A head of department or an administrator can assign a case to themselves**: "Assign to me" in the case menu, on the dashboard and the
  preop summary, in the web app and the PWA. The case moves at once and is in the change history and the handover history. Only open cases of
  the hospital; not while a handover is waiting to be accepted.

### Fixed

- **Case times follow the hospital's time zone, not the device's.** A tablet or computer left on another time zone showed, and in intraop saved,
  wrong times. Times now follow the case's zone, then the hospital's, then the device's.
- PWA, new intraop layout: a finger on the running chips scrolls only the chips, and a short table no longer shakes while scrolling.
- PWA installed full screen: the page draws under the camera strip instead of leaving it black.

### Changed

- **PWA: the preop, postop and case sidebar layouts are under Appearance**, beside the intraop layout. 1.22.0 said so but carried it for the
  web app only.
- PWA: turning the phone sideways opens the lane view; turning it back upright closes it.
- The amount of a stopped fluid is set with the +/- stepper.
- PWA, Position tab: larger tiles that fill the width.

### Upstream

Vendored from 10.15.2. The API's access-control test was merged by hand (the appliance's own form of the capabilities check).

## [1.22.0] - 2026-12-12

Core, Web and PWA 10.15.0 and API 10.15.1 (were 10.14.0); Browser 0.11.4 stays. Exchange contract 2.9.4, unchanged. **Two migrations**, which only add tables and
a column (`20261213120000_quick_login`, `20261214120000_case_activity`); the update screen asks for the verified backup first, as for every release.
Both new features are **off until you switch them on in Status**, so nothing changes on a ward after the update.

### Added

- **Quick login on registered tablets** (Status → System communication → Quick login, with a Settings page and a Tablets page). A person signs in on a tablet with their name and a short PIN instead of
  typing the password.
  - **Registering a tablet.** Add the tablet in Status; it shows an 8-character one-time code, valid 30 minutes and shown once. Typed on the tablet,
    it makes that tablet trusted. A tablet can be renamed, given a new code or removed, and removing it signs out everyone on it at once.
  - **Who appears on a tablet.** Only people who signed in there with their password in the last days you set (default 14). Unknown names are
    answered like a wrong PIN, so the list cannot be used to find accounts. Administrators never get a PIN.
  - **The PIN.** 4 or 6 digits, never a repeated digit or a straight run. It is stored only as a hash, and a password change or reset removes it.
    The set-password page (the link or QR code from Status → Accounts) offers to choose a PIN together with the new password.
  - **Limits you set:** wrong PINs in a row before the password is asked (default 5), how often the full password is asked again (default 30 days),
    how long a tablet lists a name, and signing out an unused tablet after 15, 30 or 60 minutes. **Changing the PIN length removes everyone's PIN**; each
    person chooses a new one in Settings after their next password sign-in.
  - **A locked or forgotten PIN.** Wrong PINs lock the PIN until the person signs in with their password. If they have forgotten the password, issue a
    recovery link in Accounts: setting the new password removes the old PIN and its lock, and they choose a new PIN in Settings.
  - Switching it off signs out everyone who signed in with a PIN. Every step is in the change history.
- **Simultaneous entry** (Status → System communication, beside Colleagues' cases). The case page shows who else is in the case and in which section, glows what a colleague just entered
  or changed, and the open chart and the preop and postop forms take in a colleague's change without a reload. Nothing is overwritten while you type.
  It shows names, never patient details.
- **Case layouts** moved to Settings, under Appearance.

### Changed

- A hidden tab, a minimised window or a sleeping computer leaves the case at once and comes back when shown.
- A saved case opens straight into loading, with no empty form first.

### Upstream

Vendored from 10.15.0 with the conflicts resolved by hand where the appliance has its own edits: the Prisma schema, the password-reset route, the audit
action list, the new-case page, the preop form and the PWA's reopened-case loader and sign-in.

## [1.21.0] - 2026-12-11

Core, API, Web and PWA 10.14.0 (were 10.13.0, PWA 10.13.1); Browser 0.11.4 stays. Exchange contract 2.9.4, unchanged. **One migration**, which only adds
columns (`20261212120000_adult_fasting`); the update screen asks for the verified backup first, as for every release. Update Central to 2.9.5 first if it
should name the new adult fasting concept (2000000078); a Central 2.9.4 still accepts every batch.

### Added

- **Nil by mouth for adults and emergencies.** The fasting section of the preop form now works for adults too, with its own switch in Status:
  - A planned case gets a fasting order in hours before surgery. The button fills the guideline times (ASA/ESAIC for adults: clear fluids 2 h, milk
    6 h, light meal 6 h, fatty or fried meal 8 h; APAGBI for children) or the hospital's own.
  - An emergency, adult or child, records the time of the last intake of each kind, or "Неизвестно", and shows from when the patient counts as fasted.
  - **"Фактори с повишен риск за аспирация"** is a list read from the record, with nothing to tick: GLP-1 agonists and opioids from the home
    medications, reflux or hiatal hernia, gastroparesis and bowel obstruction from the diagnoses, and the pregnancy answer. Any of them, an emergency or
    an unknown last intake shows **"Пълен стомах – RSI"**.
  - The intraop record shows the warning, an emergency's last intakes (red when not yet fasted at the start of surgery) and an adult's order as clock
    times; the printed ward instructions lead with the order in words.
- **The hospital's own fasting hours in Status** (Preoperative form → Sections), for adults and for children: an empty field follows the guideline,
  shown in grey; a number replaces it in the form's button and on the printout, which then names them as the hospital's times.
- **The preop summary is a report.** Its first page (layouts B to E) has a grey side column (allergy, patient, ASA, airway, fasting, scores, vital
  signs) and numbered sections, including the examination text, every laboratory result flagged against its range and the ward instructions in a frame.
  An empty or switched-off section prints no heading. Layout A (Document No. 2) keeps its official form.
- **"Действия със случая" on the preop summary** (web and phone app): edit, print, hand over, operating theatre, planned date, nurses, team and cancelling
  the procedure, by the same rules as on the dashboard.
- **Research export:** an adult's fasting hours (concept 2000000078) and an emergency's last oral intake (LOINC 67517-3, or Unknown).

### Security

- **The reverse proxy (Caddy) is built with klauspost/compress 1.20.5**, which removes CVE-2026-116591 (HIGH), reported by the nightly security watch on
  2026-12-11.
- Advisories with no fix are accepted again for the 1.21.x line (see `release-risk-exceptions.json`): only go-jose/v3 in Caddy, re-checked that day.

## [1.20.0] - 2026-12-11

Core, API and Web 10.13.0 and PWA 10.13.1 (were 10.12.2 and 10.12.3; PWA 10.13.1 changes only tests); Browser 0.11.4 stays. Exchange contract 2.9.4, unchanged. **No migration.** The update screen still
asks for the verified backup first, as for every release.

### Added

- **Display settings follow the account.** Theme (dark or light), text size, the intraoperative layout and the case reminders are saved to the user's
  account, so the web and the phone app on any tablet or computer open the same way. A device that already had its own choice keeps it until the user
  changes it; nothing is overwritten on the first sign-in.
- **A calmer intraoperative layout** in the phone app, to choose in Settings → Appearance. The classic layout stays the default.
- **End case from the time section** (web) and from the Time tab (phone app), with the same check of what is still running as the End case button.

### Changed

- **Back closes what is open first** (phone app): a popup, a step of a case menu or a settings category closes with Back before the screen is left. On a
  print page opened from the phone app, Back closes that tab and returns to the phone app.
- **End case shows only once the case has started.**
- **Deepening the anaesthesia counts as treating** the tachycardia and hypertension cards, so they no longer stay open after it.

### Fixed

- **End case pressed while a case is still loading** says the case is loading, instead of a false "start time and technique missing".
- **Replacing a planned end that is still ahead** is no longer recorded as a correction of the end time.

### Security

- **The database image runs glibc 2.41-12+deb13u6**, which removes CVE-2026-136270 (HIGH), reported by the nightly security watch from 2026-12-10. The runtime
  packages come from the Debian snapshot of 2026-12-10; PostgreSQL itself, its source and the build stage are unchanged.
- Advisories with no fix are accepted again for the 1.20.x line (see `release-risk-exceptions.json`).

## [1.19.0] - 2026-12-08

API, Web and PWA 10.12.3 (were 10.12.2); Core 10.12.2 and Browser 0.11.4 stay. Exchange contract 2.9.4 (Central 2.9.4; no column changes, so a Central 2.9.3
keeps working, but update Central first). **No migration.** The update screen still asks for the verified backup first, as for every release.

### Fixed

- **The hospital information system can no longer make Hospital guess an encounter.** When the lookup by the ИЗ number finds several stays, or says there are
  more results on a next page, Hospital treats the encounter as not found and falls back to the year window, instead of taking the first one.
- **A hospital system or Central that answers with an endless or enormous reply is cut off.** Replies from the EHR (over 32 MB) and from Central (over 16 MB)
  are refused with a clear error; the delivery is retried later.
- **One broken delivery no longer stalls the queue.** If anything fails while a delivery to the hospital system is being prepared, its claim is released with
  the error `PROCESSING_FAILED` and the worker goes on with the next one.
- **A case note that could not be saved is shown in red** (web), and text typed but not yet saved is sent when you leave the screen or close the tab.
- **Queued clinical work cannot land in another account** (phone app in the browser): if the signed-in account changed while a save was waiting, it is dropped.
- **Research:** a benchmark that names only institutions you may not see now returns nothing instead of a wider group. A request that would read more than
  250,000 cases (or 1,000,000 rows of a distribution) answers 413 `RESEARCH_QUERY_TOO_LARGE` instead of exhausting memory. Narrow the period or the institutions.

## [1.18.2] - 2026-12-07

Core, API, Web and PWA 10.12.2 (were 10.12.0, 10.12.0, 10.12.1, 10.12.0); Browser stays 0.11.4. **No migration.** The update screen still asks for the
verified backup first, as for every release. The same schema as 1.18.1; the API's contract does not change, only the version it names.

### Fixed

- **"Next steps" for cardiac arrest opens its card.** When CPR was started but no arrest had been logged, the notification bar offered "Cardiac arrest: next
  steps" and Open showed an empty window on the web and an empty sheet on the phone. The card is built from an arrest the app infers from "CPR started"; the
  window looked for it among the entries saved on the case, found nothing and fell back to an empty follow-up panel. The follow-ups of an arrest (rhythm
  check, adrenaline, amiodarone) opened the same empty window and now open the card. The statistics of the suggestions counted a Not now or Done on that card
  as nothing (Core 10.12.2).
- **The Status overview counts cases by the hospital's own day.** The thirty days of cases started and finished were cut at midnight UTC, so a case begun
  between midnight and 02:00 or 03:00 in Sofia counted for the day before. They follow the time zone set under Clock.
- **Central delivery waits as long as it should after a real failure.** Asking Central whether a receipt had come (every fifteen seconds) counted as a failed
  attempt, so after a while a real failure waited up to two hours for its next try instead of half a minute.
- **The Updates page no longer reloads while you type.** It reloaded every fifteen seconds and emptied the administrator password typed for "Update the
  server". It now reloads only while an update is running.
- **The installer's network check.** With the Status network list left to the installer's default, a Research list naming every private network (10/8,
  172.16/12, 192.168/16) was accepted without the confirmation the installer asks of the operator. Only the Status list is covered by that default now; an
  operator's own confirmation still covers both. Only an installation with answers given in advance was affected.
- **Wording in Status.** The EHR page no longer offers HL7v2 in its texts (the watched folder and FHIR are the choices), the Clinical guidance readiness no longer
  says "v2" (the baseline in use is v5), and a maintenance request that could not be written has its Bulgarian text.

### Security

- **The EHR address check refuses the cloud metadata address in its IPv4-mapped IPv6 spelling** (`https://[::ffff:169.254.169.254]/`), as it already refused
  the plain one. Only an administrator in Status could enter an address.
- Status reads the form of the preoperative sections only after it has checked the origin, the sign-in and the size of the request.

### Release tooling (not part of what runs on the appliance)

- The Postgres test that checks the clinical baseline readiness expects the baseline the provisioner selects (v5); it still expected v3.

## [1.18.1] - 2026-12-06

Core, API, Web and PWA stay as in 1.18.0 (10.12.0, 10.12.0, 10.12.1, 10.12.0); Browser stays 0.11.4. **No migration.** The update screen still asks for the
verified backup first, as for every release. A patch: the same schema and the same API as 1.18.0.

### Security

- **Caddy 2.11.9** (was 2.11.7), the web server that terminates TLS and proxies to the applications. The two releases in between close advisories in
  `file_server` and `php_fastcgi` (path escapes, a script run through a different path, data-directory exposure), none of which this appliance uses, and add two
  general hardenings: a request with an invalid or dots-only host is refused with 400, and a request whose `Content-Length` is over the `request_body`
  limit is refused with 413 at once. The `go-jose/v3` finding (CVE-2026-116587) stays an accepted exception: Caddy 2.11.9 still requires v3, which has no fix.

### Release tooling (not part of what runs on the appliance)

- The nightly watch reports pinned images and sources that are behind (see [Unreleased]); it found this Caddy.

## [Unreleased]

### Release tooling (not part of what runs on the appliance)

- **The nightly watch also reports pins that are behind.** `scripts/freshness-watch.mjs` compares each pinned image (Node, nginx, PostgreSQL, Go and Caddy,
  curl, Trivy) with the registry and each source component (PostgreSQL, zlib, ACL) with its newest release. A newer patch of the same line that has been out
  more than 14 days fails the night's run; a newer line or a floating tag is a note. Until now only a scanner finding raised a notification, so a new Caddy
  with advisories nobody scored waited for a CVE. It changes nothing.
- **The nightly security watch proposes the fix.** When it finds a HIGH or CRITICAL that now has a fix, in an image whose Dockerfile upgrades packages
  while it builds (Caddy, the curl worker), it opens a pull request that stamps that Dockerfile (a new fingerprint, so the next release builds the image
  again instead of reusing the old one). It never merges: CI runs on the pull request, a person merges it, and an appliance gets it with the next
  release. A Dockerfile that does not upgrade (the fix needs a newer pinned base) is named in the pull request for a person to decide. For CI to run on
  the pull request the repository needs the secret `SECURITY_WATCH_TOKEN`; without it the pull request says so and a close-and-reopen starts CI.
- **Trivy 0.77.0** (was 0.76.2) scans the next release: the pinned image, its digest, the version the evidence checks and the test fixtures. It is
  not part of what runs on the appliance. The first release it scans is the first proof that its reports (the vulnerability report and the CycloneDX
  SBOM the evidence is bound to) read as before; a change of format would stop that candidate in the evidence step, not ship.
- **A proof that the previous release's services work on a new schema** (`scripts/prove-rollback-compatibility.sh`, workflow `rollback-proof`).
  It installs a published release in the isolated test appliance, gives it a made-up clinician and case, applies a new schema, puts the old
  services back and checks seven gates; if all pass it writes `rollback-compatibility-proof.json`, which a release with a migration needs to
  declare `service-compatible`. A second run applies a deliberately incompatible schema and must fail, so the experiment is shown to tell the two
  apart. Everything is synthetic and nothing is shipped. Both runs passed on a pull request: the compatible schema change passes all seven gates and
  writes a proof, the incompatible one fails `clinical-write` and writes none. Started by hand with `real` ticked on a release branch, the workflow
  proves that branch's own new migrations instead and prints the digest to put in `release-compatibility.tsv`. The install-time check of the
  proof (`verify-rollback-compatibility.sh`) already existed; a release only needs the proof when it has a migration.
  **The release build runs it by itself** for a release whose compatibility row says `service-compatible`: the `rollback-proof` job proves that
  release's own new migrations against the previous published release, and the candidate is not built if a gate fails. A `backup-required`
  release skips it, as before; the row is still chosen in the release pull request, and the proof's digest is still committed with it.
## [1.17.0] - 2026-12-06

Vendors Core 10.11.0, Web 10.11.0, API 10.11.1 and PWA 10.11.1; Browser is 0.11.4. **No migration.** The update screen still asks for the verified backup first, as for every
release. The API drops one route (see Changed).

### Added

- **Intraosseous access is an access like the others.** The access tree has "Intraosseous" with four places (proximal tibia, distal tibia, proximal
  humerus, distal femur), each right or left, and a needle of 15, 25 or 45 mm or a manual needle. It can be planned at the preoperative visit, recorded
  as already in place, or placed in the operating room, where the event and the line are written together. The research export carries it as one
  OMOP row. Nothing is added to the database: the side is part of the site code and the needle is the line's size and unit.
- **Indicators over all time, with trends.** The indicator screens, in the web and the phone app, offer "All time" beside the periods, group by the
  local day, show postoperative nausea and vomiting as observed against expected, and chart each figure by month and by year. The figures behind them
  are worked out in the background, so opening the screen no longer waits for them.
- **Phone app:** settings are in sections, in the web's order, each on its own page, and Account changes the password and signs out the other
  devices. The Timing tab has case notes (1000 characters). A running fluid of the same kind asks whether to stop the first one, run both, or cancel.
  The long-press menu (cut, copy, paste) stays inside text fields, and Enter in a search field adds what the web's Enter adds.
- **ИЗ № in the phone app.** Finishing the ИЗ № starts the case, as it does on the web.
- **A guided installation with two paths.** "Standard" asks the few questions a hospital must answer (plain wording, answers checked as given, a review
  page and a to-do list at the end); "Advanced" keeps every option. The console installer and the Windows wizard behave the same, and their wording
  was rewritten in the register of an installer, in English and Bulgarian. The wizard shows the note about DNS names only in DNS mode.

### Changed

- **Go-live: a temporary certificate is never ticked as done.** It is listed as still to do until a real certificate is installed.
- **Quick setup in the intraop timing and the guided tour (with its example case) are gone** from the web, and `GET /v1/cases/demo`, which fed the tour, is removed from the API. Nothing in the
  appliance called it.
- **The unused `next-pwa` package is removed from the web application**, with the build tools it pulled in.
- **Queries inside a transaction run one at a time** (API 10.11.1). The bundled clinical baselines, the theatre-change message and the replacement of
  paediatric drug rules sent several queries at once on one connection, which `pg` 8 reports as deprecated and `pg` 9 removes. The results are the same.
- **The indicator sweep logs a fixed code only**, never the error object, which can carry case data. This is the edit Hospital already made itself.
- **The build no longer warns of tracing the whole project** for the folder-exchange health check, and the phone app's patch file is named for the
  installed version. Neither changes what runs.

### Security

- **The database image now runs OpenSSL 3.5.10** (was 3.5.7), from the Debian snapshot of 2026-12-05. This removes CVE-2026-107494 and
  CVE-2026-124709, which the nightly security watch reported from 2026-12-04. PostgreSQL itself, its source and the build stage are unchanged; only the
  runtime stage and a new image label (`org.lospor.build.runtime-debian-snapshot`) differ.
- **Caddy and the curl worker are built again**, which takes the same OpenSSL fix (3.5.10-r0) and busybox 1.37.0-r31 (CVE-2026-140044) from Alpine.
- **`minimatch` 11.0.10** (GHSA-3924-r96c-gp9w and earlier advisories) and **`terser` 5.51.4** (GHSA-6jpm-p5cq-9q44) in the applications' build tools.
  Neither is part of what runs on the appliance.

## [1.16.1] - 2026-12-01

Vendors Core and API 10.10.0 and Web and PWA 10.10.1; Browser stays 0.11.3. **No migration.** The update screen still asks for the verified backup first, as
for every release. A patch: the same schema and the same API as 1.16.0.

### Fixed

- **The questions from the vital signs never asked.** Status listed only six groups of the SPS switches; the four questions from the vital signs
  (low and high blood pressure, fast and slow heart rate) had no switch on the page, so every save of the page wrote them into the switched-off list
  and they never asked, whatever the limits were. Status now lists them under "Questions from the vital signs", one switch each, and a save keeps the
  state of any line whose switch the page does not show. **After the update, open Status > SPS and check the four switches** if the page was saved
  before: a saved page may have switched them off.
- **An auto-filled row of vitals could be written twice.** After switching to another app and coming back, two fills could plan the same empty
  5-minute row and each saved a record of its own. Each row now has one id, so a second fill is another version of the same entry (Web and PWA).
- **Cards.** A card's "at a time" (ROSC, ROSB, death, resolved) is now turned on the time wheels instead of typed. The oxygen row ("100 % oxygen") is
  not pressed again once the oxygen is at its target, and the gas sheet closes before it saves, so Start cannot write the same setting twice. In the
  PWA, "Switch to TIVA" on the malignant hyperthermia card no longer leaves Start grey for a child.
- **A search field keeps its results above the keyboard** on a phone: the field and its list (diagnoses, procedures, medications, allergens) are
  placed together.

### Security

- `minimatch` 11.0.8 (GHSA-cf2h-pxjq-68xw, high; GHSA-c859-jr93-m5j4 and GHSA-hqmv-qgp3-jx75, medium) and `ws` 7.5.14 (GHSA-37g9-w4hg-h9qr, high) in
  the build tooling of the Web, PWA, API, Browser and Status packages. Nothing that runs in front of a user changes.

## [1.16.0] - 2026-12-01

Vendors Core, API, Web and PWA 10.10.0; Browser is 0.11.3. **No migration.** The update screen still asks for the verified backup first, as for every
release.

### Added

- **The planned anaesthesia reaches the research export.** The technique, airway devices and instruments, vascular lines and ventilation after the
  operation, which the preoperative visit records in both apps, were stored but never exported. Each planned item is now one "Planned procedure"
  row of the OMOP export, with the same concept as its performed counterpart, so a researcher can compare what was planned with what was done.
  Free text never leaves: a hospital's own option exports as the bare word `OTHER`, and a line's size, depth and typed label are left out.
- **A fixed IP address together with DNS names, in the Windows installation kit.** A new tick on the hospital page ("The server gets a fixed IP
  address") gives the server its own address, gateway and DNS while the clinical and research addresses stay DNS names. Until now a fixed address
  meant IP mode, with no names. Unattended runs use the answer `FixedAddress`.

### Changed

- **Data dictionary 4.14.0.** New entries for what the export already carried but the dictionary never mentioned: the research identifier, a
  cancelled case with its coded reason, and the performed procedure; plus the planned anaesthesia. A new test now compares the database schema
  with the dictionary, so a stored clinical column can no longer be left out of it unnoticed.

### Fixed

- **Windows installation kit: three installations that stopped without saying why.**
  - A certificate (PEM files) with under 30 days left is now refused on the certificate page. Before, the appliance refused it only after
    Ubuntu had installed, about 35 minutes in.
  - On a switch bridged to a Wi-Fi card, the wizard warns that a VM gets no DHCP address there, and says what to choose instead.
  - If the Ubuntu installation writes nothing for 8 minutes, the progress window and the console say it is probably stuck (usually: no
    network) and point to the VM console, instead of continuing to say "Ubuntu is installing".

### Security

- **`cross-spawn` 7.0.6 to 7.1.2** in every application (advisory GHSA-ghv9-86vm-4v8m, CVE-2026-137199, published 2026-12-01). On Windows it could
  be made to run commands through a batch file's arguments. It is a development tool's dependency and not reachable on the Linux appliance; the
  release's dependency audit refuses a critical advisory all the same, so it is fixed. Nothing else in the lock files changed.

### Release tooling (not part of what runs on the appliance)

- The upstream release train opens every pull request at once, merges only when the required checks are green, retries a temporary GitHub error,
  and merges the API itself. The vendoring now resolves, by rule, the three conflicts that came back every release.

## [1.15.1] - 2026-11-30

Vendors Web and PWA 10.9.2; Core and API stay 10.9.1 and Browser stays 0.11.2. **No migration and no change to the API or the exchange
contracts**: Central needs no update. The update screen still asks for the verified backup first, as for every release.

### Fixed

- **The QR code and link an administrator creates in Status work again** (activation of a new account, recovery of a password). They open
  the page to choose a new password; in 1.15.0 that page said the link was invalid and the button stayed off, because it read the secret
  from the wrong part of the address. Nothing on the server changed; the secret still never reaches a server log. If a link from 1.15.0 was
  edited by hand to work, create a new one.
- **Continue to intraop after a COLDS answer was set back to "Choose"** (children's risk scores). The form refused an empty answer without
  showing it, and scrolled to the risk scores with nothing marked.
- **A field the form refuses is always named.** The box under the preoperative form lists any field that was refused but is not marked
  where it is, and Continue scrolls to it, instead of to the risk scores.

### Changed

- **Preoperative form, web and phone: COLDS is answered with pills**; pressing the chosen pill clears it. Ventilation after the operation
  in the planned anaesthesia is a pill, and the small print under the plan is gone.
- **Phone, to match the web:** the AI consent, the ward orders and "COLDS applies" are whole-card switches; the hours of each fasting
  intake are set on a wheel; FLACC answers are green, yellow and red; a difficult airway before is asked in the Anamnesis; the history
  cards are named Comorbidities and Anamnesis; diagnoses and comorbidities can be typed as written where Status allows it, a comma
  making each part its own pill; the sign-in has no subtitle under the username field.
- **Release process (no effect on a running appliance):** a fix to one app can be released alone as a patch. The seven accepted unfixed
  findings (OpenSSL in the database image, go-jose in Caddy) are accepted for the 1.15.x line until their dates (2026-12-31 and
  2027-01-31); Debian and Caddy still have no fix.

## [1.15.0] - 2026-11-30

Vendors Core, API, Web and PWA 10.9.1 and the Central exchange contract 2.9.3; Browser stays 0.11.2. **The database changes** (one
migration, `20261125100000_lnch_identifier_type`): the update screen asks for the verified backup first. **Update Central to 2.9.3
first**: 2.9.3 changes no column and only carries one more row of the LOSPOR vocabulary, so a Central 2.9.2 still receives what this
Hospital sends, but the order keeps Central and Hospital on one contract.

### Added

- **ЛНЧ beside the ЕГН**: the national number may be an ЛНЧ, with its own check digit and its own identifier type (web, phone and
  API; one migration, `20261125100000_lnch_identifier_type`). The ЕГН/ЛНЧ switch appears in the field only when the number looks
  like an ЛНЧ. A number entered as the other kind is said so, with a button that switches it, also when it is valid as both.
  Switching to ЛНЧ takes back the age and sex read from the digits, unless the clinician changed them.
- **The ЕГН or ЛНЧ is added after the case exists**: only the ИЗ № is typed when the case is created. Entering it warns instead
  of blocking, the clinical mode follows the ЕГН when nothing would be lost, and the note about the age, sex and mode stays
  once the case exists.
- **Sex from the ЕГН** (its ninth digit), filled or offered like the age (web and phone). The age is read from the local calendar
  day, and a child under one month stays in days. Impossible ЕГН digits are refused while typing.
- **The hospital system's ЕГН, age and sex are imported independently**: the FHIR pull finds the ЕГН under the site's national
  identifier system and stages it sealed, as its own item, offered masked beside the review and linked to the admission only
  when accepted, never repointing a person already linked. After "Link to this admission" the case says the number was linked
  (masked), or that it was not and why in plain words, and the offer stays so it can be added on the case instead.
- **Clock** under Status > Maintenance: the hospital's one time zone, and how the server keeps its time. Every new case is
  started in that zone whatever the zone of the phone or computer it is started from (the API declares it to the clients);
  a case keeps the zone it was started in; summer and winter time follow the zone's rules; the update window and the year
  of the ИЗ № are read in it. The zone is the former update window zone (`HOSPITAL_UPDATE_TIMEZONE`), so an installation keeps
  its value; it is no longer on the site settings page. The page shows the clock's source (the Hyper-V host or a time
  server), whether it is synchronized, its offset from the source, when it last agreed, and how far the browser's clock is
  from the server's (a warning above two minutes). The host probe writes this in its own signal, `host-clock.v1.json`.
- **Diagnoses and comorbidities typed as written**: a Status switch per population under the preoperative form's sections,
  off by default, beside the one for medications. A comma makes each part its own entry; research receives it as written text
  (concept 0), cleaned of ЕГН, long numbers, dates, e-mail and names, and withheld with the other free text when the export
  policy says text may not leave.
- **Resume, for everything that continues** (inhalational anaesthetic, gas, jet, infusions, fluids), on the web and the phone:
  the menu of a stopped item has "Resume from now" (a new start at the clicked cell) and "Resume from the stop" (the stop taken
  away, so it runs on as if it had not stopped). A bag starts again with what was left in it, a rate at the same rate.
- **One row per inhalational anaesthetic**: the empty row is there only while none is started; a running one has "Start a second
  agent" in its menu. In Bulgarian the agent is called **"Инхалационен анестетик"** ("Инх. анестетик" where it is tight).
- **A case can be charted afterwards**: give the start and the end first, then fill in the rest. A time typed inside a case is
  read inside the case (a case started at 23:50 and a time of 00:05 is the next day); an entry before the start is refused with
  a dialog saying so; the time wheels take digits from the keyboard (2243 is 22:43); the clock behind every "now" is the
  server's, in the hospital's zone. A case that ends with something still running cannot be finalised until it is stopped, or
  marked as continuing after the case.
- **The dashboard row names the doctor and the anaesthesia nurses of a case.**
- **Arrests**: a CPR started without the arrest logged is an arrest (its card and timers wait for it); an arrest dose whose time
  is reconstructed is exported over its arrest, with a new LOSPOR concept 2000000077 `LOSPOR:DRUG_TIME_APPROXIMATE` beside it.
- Whole-card switches (AI consent, ward orders, COLDS), fasting hours on a wheel, FLACC answers coloured, PAED words, one thin
  scrollbar everywhere and many smaller fixes of the screens; the upstream changelogs list them all.

### Fixed

- **Sign-in** no longer shows the username rules under the field; they belong where an account is made.
- **Choosing a password from an administrator's link or QR code** shows the rule-by-rule check (length, capital, number, special
  character) as registration does, ticking green as each is met.
- **Linking the hospital system's ЕГН** touches only the case's own patient (the same record number, a verified identity), never a
  finalised case; a number that is not linked or not offered closes as declined; a reused import also gets the ЕГН.
- **ЕГН/ЛНЧ field**: Add never does nothing silently: a number valid only as an ЛНЧ while ЕГН is chosen says it is not a
  valid ЕГН once the field is left or Add is pressed. Spaces in a typed ЛНЧ are ignored, as in an ЕГН.

### Security

- **Seven unfixed findings are accepted for this release** (the maintainer, 2026-11-30, after checking that no update fixes them), as for 1.14.0:
  go-jose/v3 CVE-2026-116587 in the Caddy image (3.0.5 is the latest v3 and has no fix; Caddy 2.11.9 still carries it), and
  CVE-2026-107494 and CVE-2026-124709, denial of service in OpenSSL's QUIC stack, in the database image (no Debian trixie package is
  fixed: 3.5.9-1~deb13u1 and 3.5.7-1~deb13u3 are both affected). PostgreSQL uses OpenSSL for TLS over TCP only and never starts a QUIC
  client or server. They are accepted until Debian or go-jose publishes a fix, and no later than 2026-12-31 (OpenSSL) and 2027-01-31
  (go-jose).
- **libzstd 1.5.7+dfsg-1+deb13u1** in the database image (Debian DSA-6657-1, CVE-2026-124851, a HIGH finding of the release scan).
  The build tools and runtime packages come from the Debian snapshot of 2026-11-26 (was 2026-10-03), the first that holds the fix with
  every other pinned version; `ca-certificates` is 20250419+deb13u1 there. PostgreSQL 17.12, zlib 1.4 and ACL 2.4.0 are unchanged, and
  the source review is recorded again for this release on that basis.
- The release is built from the reviewed PostgreSQL base image by its digest; the tag `postgres:17.12-trixie` was rebuilt after 1.14.0 with
  newer libraries, and a build from the tag no longer matches the pinned package versions.

### Changed

- The research export carries a typed diagnosis or comorbidity as text, cleaned (see above), and one more LOSPOR concept; Central
  takes it as it takes every `LOSPOR:` value. The Central vocabulary copy (`LOSPOR_CONCEPT.csv`) has the new row from 2.9.3.
- Resume's words in Bulgarian are "Възобнови" (was "Продължи").

### Tests

- Linking the hospital system's ЕГН (linked, not linked and why, an older Core's silence) in the web; spaces in an ЛНЧ; the
  password check on the administrator link page; typed diagnoses withheld by the export policy; the clock zone in the capabilities.

## [1.14.0] - 2026-11-23

Vendors Core, API, Web and PWA 10.8.0 and the Central exchange contract 2.9.2; Browser stays 0.11.2. **The database changes**
(four migrations; the last is `20261124100000_case_staff_log`). The update screen asks for the verified backup first, and a
failed activation is recovered from it. **Update Central to 2.9.2 first**: 2.9.2 changes no column, so a Central 2.9.1 still
receives what this Hospital sends, but the order keeps Central and Hospital on one contract.

### Added

- **Anaesthesia nurses.** Status creates two new kinds of account, **anaesthesia nurse** and **senior anaesthesia nurse**.
  A nurse sees every case of the hospital and changes only the ones she is on (put on by hand, through her operating theatre
  for the day, or by herself when a case has no nurse); she charts in intraop and postop and may hand her place to another
  nurse. She does not create, finalise, delete or hand over cases to a doctor, and **exports nothing**: no personal export, no
  research access and no delivery to Central. A senior nurse changes every case of the hospital and puts nurses on cases; the
  head of department and the administrator put nurses on any case, a doctor on her own.
- **A nurse account stays a nurse.** In Status a nurse is changed only between nurse and senior nurse, and a doctor is never
  made a nurse (`ACCOUNT_PROFILE_FIXED`, in Bulgarian too): create the other account instead.
- **Anaesthesia team.** Each case row has a menu entry that lists who was on the case and when -- doctors and nurses, joining
  and leaving -- kept for good: the database refuses to change or remove a record. It stays inside the Hospital and is not
  sent to Central.
- **Nurses by operating theatre**, **who has a case open**, and the case row menu with the planned operation date.
- **The intraoperative chart is rebuilt** (one menu for every lane, one cursor for mouse, finger and keyboard, Undo and Redo over
  many steps, full screen, drug colours by ISO 26825, totals for each running item) and every screen is usable by a finger.
  Details are in the upstream changelogs.

### Security

- **PostgreSQL 17.12** (was 17.11, released 2026-11-12). It fixes 47 advisories that 17.11 has, 30 of them CVSS 8.8 (code execution
  by a signed-in database user through server and procedural-language bugs, among others). The database image is built from the
  checksummed 17.12 source on the `postgres:17.12-trixie` base. It is a patch update: an existing version-17 data directory opens
  in place.
- **zlib 1.4** (was 1.3.2) inside the database image: the buffer overruns of `gzwrite`, `inflateGetDictionary`, `inflatePrime`,
  `deflatePrime` and others fixed upstream (CVE-2026-85091 among them).
- The new base image carries the `systemd` package, which a container does not use; the hardened image removes it.
- Trivy 0.76.2 (was 0.76.1) scans the release.
- **Two unfixed OpenSSL findings are accepted for this release** (the maintainer, 2026-11-23): CVE-2026-107494 and CVE-2026-124709, denial of
  service in OpenSSL's QUIC stack, in the database image. Debian has no fix for trixie, forky or sid yet. PostgreSQL uses OpenSSL for TLS
  over TCP only and never starts a QUIC client or server. They are accepted until Debian packages the fix, and no later than 2026-12-31.

### Changed

- The research export carries one new kind of row for an infusion, fluid or agent that goes on after the case (an observation
  `LOSPOR:CONTINUES_AFTER_CASE`); Central takes it as it takes every `LOSPOR:` value.
- The Hospital end-to-end specs of the retired infusion-move code are replaced by the upstream ones for the new chart.

## [1.13.0] - 2026-11-19

Vendors Core, API, Web and PWA 10.7.0; Browser stays 0.11.2. The database has no new migration.

### Added

- **Inhaled agents are clinical rules, and entered the same way everywhere.** Sevoflurane, desflurane and
  isoflurane now have a range (0-8, 0-18, 0-5 %), a step (0.1) and quick buttons that come from the clinical rules,
  for adults and for children, on the web and in the phone app alike. The concentration starts at 0 and a quick
  button or - and + sets it; the slider is there for children too, and the yellow "manual" note is gone. The values
  are the ones in use before, so nothing changes for a clinician until a rule is edited on the Clinical rules page,
  where each agent has a small editor of its own.
- **The update selects the new baseline by itself.** The update installs clinical baseline v5 (v4 plus the three
  agent rules for each population) beside v2 to v4 and makes it the platform's rules where the 10.2.0 baseline (v4)
  was the selection; a baseline chosen by a person is never replaced. The readiness check accepts v5 and still
  accepts v4, v3 and v2.
- **Re-dose a running agent from its cell** ("Доза" in the phone app): the cell of a running agent offers the dose
  again, so the concentration is changed without stopping it first.
- **Quick buttons for fresh gas flow and FiO2** in the gas settings, for an adult with guidance on.
- **A dose with no range gets - / number / + and the in-app keypad**, not the keyboard: where guidance is off, a drug
  was found only by search, the rules are not loaded, or a premedication has no calculation.

### Changed

- The in-app numpad replaces the shown value with the first digit typed. The slider lands on its own step (0.5 for
  agents), while - and + and typing keep the finer one.
- Vendoring merges the component size budgets key by key, where the appliance and upstream changed different files
  (a key both changed is estimated, and the size check states the real count).

### Security

- **Base images updated for findings with a fix:** the PWA's nginx 1.30.6 to 1.30.7 (three critical and three high nginx
  findings, fixed in 1.30.7) and the Caddy build's Go toolchain 1.26.10 to 1.26.11 (a high finding in the Go standard
  library, CVE-2026-97054). Both are pinned by digest as before.
- The one accepted finding is carried over: go-jose/v3 in Caddy (CVE-2026-116587), accepted for 1.13.0 until
  2027-01-31, with the reasoning of 1.12.0 (no fix exists; the appliance runs no ACME server).

## [1.12.0] - 2026-11-17

The appliance can be reached by a fixed IP address instead of DNS names, for a network segment where the hospital
cannot add DNS records. An appliance that uses names behaves as before, apart from the two notes under Changed.

### Added

- **IP mode.** The clinical address is the server's IPv4 address (`https://192.168.1.50/`) and Research is the same
  address on its own port (`https://192.168.1.50:8443/`, because there is no second name to tell the two sites
  apart). Choose it in the Windows wizard (**The hospital → A fixed IP address, no DNS names**: address, prefix,
  gateway, DNS) or by answering the installer's clinical question with the address. The kit gives the new server
  that address itself, in Ubuntu's own network settings, so no DHCP reservation and no DNS record is needed; the first
  installation waits only until the server has the address. Changing it later is
  `sudo losporctl config addresses ADDRESS ADDRESS:PORT`.
- **Certificates for an address.** The certificate must name the address as an IP address, not as a DNS name; the
  wizard, the readiness check and the certificate check say so when it does not. A public authority (`acme`) does not
  issue for a private address and is refused. `operator` and `local` work. Phones and computers trust the
  certificate only if they trust its authority, so a personal phone without the hospital's authority installed warns
  and cannot install the phone app. See *Reaching the server by IP address* in the installation guide.
- Readiness, the configuration check, the health check (`doctor`), the certificate check and Status's certificate
  monitor all understand an address: they connect to it directly and send no server name, and readiness checks that
  the address belongs to this server instead of looking for a DNS record.

### Changed

- **Caddy offers the clinical certificate to a client that sends no server name.** A browser sends none for an IP
  address, and behind Docker Caddy cannot tell which address was dialled, so the handshake failed. This applies to
  names too: a client that sends no name now gets the clinical certificate instead of a failed handshake.
- **Compose publishes one more port on Caddy**: Research's, on `127.0.0.1:18443` when the appliance uses names (nothing
  listens there and it is not reachable), and on the network at the port in the Research address in IP mode. The
  update recreates Caddy for it, a few seconds without the sites. The port is not 8443 so that a site that moved
  HTTPS to 8443 cannot collide with it; in IP mode the Research port may not be the HTTPS or the Status port.

### Verified

A new server installed by the kit came up on its fixed address with its route, DNS and the internet; Caddy served
both sites by address with a certificate carrying the IP. Not yet done for real: a complete LOSPOR installation in
IP mode with a hospital's own certificate for an address.

## [1.11.2] - 2026-11-16

Installer only: nothing changes on an installed appliance. Install new sites with this kit. Found by installing a new
server from the wizard, start to finish, on an external switch and photographing every window.

### Fixed

- **The wizard's last window did not say which address to reserve in DHCP.** 1.11.1 said it only in the console
  version and while the server waited for DNS, so an administrator who had added the DNS names beforehand never saw
  it. The window that ends the installation now shows, in bold under the result, which address to reserve for which
  MAC (or to give the server that address as a fixed one), in either language.
- **On a new server the first check for new versions was lost for a day.** The update agent is started by the
  installer before the activation records the installed release; its first check then answered "no release is
  installed" and, marked as done, was not tried again until the next day. Status showed the newest version as
  unknown and the last check as failed for a day on every new installation. The periodic check now waits until a
  release is recorded and stamps nothing before that; a check a person asks for still runs at once.
- **A failed installation could stop the wizard on a missing address.** Its result carries no address, and the
  wizard's strict mode refused to read it; it now reads it safely.

### Changed

- **The server's messages in the progress window are in the wizard's language**: waiting for DNS, waiting for the
  clock, certificate problems, each of the eight steps, why an installation stopped, and the end. They were English
  under a Bulgarian window.
- **Moments are written as dates and times** on the Updates page and on the Server page (13.09.2026 06:00:00 UTC),
  not as 2026-09-13T06:00:00Z.
- **Clearer Bulgarian in Status** on the Състояние page, the sign-in pages and the display settings. The server
  clock is "сверен" (it comes from the Hyper-V host, not "по мрежата"); "Двуфакторно удостоверяване" everywhere;
  "Достъпност", "Инциденти" and the page's name "Състояние"; "Сайт за изследвания" and "Вход на системата" in the
  checks; "Вид на менюто" and "Тема"; plain wording for the backup, off-server copy, key and update messages;
  min and h as units; the events say "вътрешните пароли" and "номенклатури". A test keeps the retired wording out.

Vendors Core, API, Web and PWA 10.6.0; Browser stays 0.11.2.

## [1.11.1] - 2026-11-16

Installer only: nothing changes on an installed appliance. Install new sites with this kit.

### Added

- **A proxy for the installation** (the wizard's Hospital page, or `-Proxy http://proxy.hospital.bg:8080` on the
  kit), for a hospital whose servers reach the internet only through one. Ubuntu's installer, apt (so also
  **Update the server** in Status), Docker (the release images), the first installation and the update agent use it;
  the clinical and research names stay direct, and `sudo` keeps the variables it would clear. It takes no user name
  or password. A server installed earlier can be set by hand: Installation → Reaching the internet through a proxy.

### Changed

- **Docker's signing key is carried in the Ubuntu seed** instead of being fetched from a keyserver, which does not
  use a proxy. A test checks it is the key with the pinned fingerprint, 9DC8 5822 9FC7 DD38 854A E2D8 8D81 803C 0EBF CD88.

- **Time from the Hyper-V host, without a time server.** The Ubuntu seed installs `chrony` instead of
  `systemd-timesyncd`. On Hyper-V it takes the time from the host's clock through the hypervisor
  (`/dev/ptp_hyperv`), which the host takes from the hospital's domain, and from nothing else: no time server is
  needed and nothing leaves on UDP port 123. The time is right within a minute of the first boot. Elsewhere (VMware,
  bare metal) Ubuntu's network sources stay and a time server must be reachable. The host's own clock must be right,
  and nothing on the server can tell if it is not. `losporctl status` now says
  `sudo chronyc sources` where it told people to start a daemon this server no longer runs.

### Fixed

- **A new server could stop its first installation on "system clock is not confirmed synchronized".** The first
  boot reached the readiness check seconds after the network came up, before the time server had answered (19 s later
  on the server this was found on), and `time-sync.target` does not wait for it. The first boot now waits up to ten
  minutes for the clock to be confirmed and says so; a clock that never synchronizes still fails the check, with its
  own message. The server must reach a time server on UDP port 123, internal or public. After a failure the answers
  are removed, because they hold the administrator's password, so the installation then has to be started again from
  the console.
- **The server's address could change after installation.** A VM from the Hyper-V kit takes its address from the
  hospital's DHCP with a dynamic MAC, so a new lease, or the VM moving to another host, could give it another
  address while the two DNS names kept pointing to the old one. The kit now makes the MAC Ubuntu installed with
  static, and says which address to reserve in DHCP for which MAC: while the server waits for DNS, and in the
  wizard's last window.

## [1.11.0] - 2026-11-16

Vendors Core, API, Web and PWA 10.6.0 and the Central exchange contract 2.9.1; Browser stays 0.11.2. No database
migration. The update screen still asks for the verified backup first. Central 2.9.0 keeps receiving data as before:
contract 2.9.1 changes no column. Update Central to 2.9.1 when convenient.

### Added

- **Preoperative vital signs can be optional** (Status → Preoperative form → Sections, separately for adults and
  children). Either the whole block, or blood pressure, heart rate and respiratory rate one by one. The fields are
  always shown; an optional one does not stop the case from going on to the operation or from being closed. Many
  children's lists record no vital signs before theatre. Nothing changes until someone changes the switch: all three
  stay required.
- **A current medication can be typed as written** when it is not in the drug list (Status → Preoperative form →
  Sections, off by default). The search then ends with „Добави „…“ както е написано“, and the medication is marked
  „въведено ръчно“. It has no code: research receives it as text, and the allergy check compares it by name only.
- **Updating the server from Status** (Updates, step 1, before the LOSPOR update). **Check for system updates**
  sits beside **Check for new versions** and counts what Ubuntu and Docker have waiting; **Update the server** asks
  for the administrator password and runs what `sudo losporctl host upgrade` runs, in the same order: a verified
  backup, Ubuntu with its security fixes and Docker, the services back, a health check. A failure says not to apply
  the LOSPOR update. `host upgrade` now also installs new kernels (`--with-new-pkgs`), which a plain upgrade held
  back, and `sudo losporctl host check` refreshes the package lists.
- **The appliance checks which version Central runs** before sending research data. From the next release that adds
  research columns on, an older Central would accept the data and silently lose them; instead the data waits on the
  appliance, Status says „Central е с по-стара версия…“, and it is sent once Central is updated.

### Changed

- **A typed medication leaves for research cleaned** of ЕГН, phone numbers, dates and e-mail, and is withheld when
  the export policy says free text may not leave. A trade name the drug list knows ("Prestarium Neo 5 mg") keeps its
  name; anything else also goes through the person-name check.

### Changed — Status

- **Menus by what they are for.** Табло за управление, Състояние, Клинична работа (in the order of a case), Болница,
  Системна комуникация, Изследвания, Акаунти, Поддръжка. The hospital's name and logo have their own page (Болница →
  Данни за болницата), and so has colleagues' case access (Акаунти). The preoperative form opens on its sections.
- **Clearer Bulgarian** on every page reviewed so far: one save button and one reason field per form, shorter
  explanations, no repeated text, technical identifiers folded under „Технически данни“.

### Fixed

- **One typed medication made the whole list look like personal data** where identifying text is checked at save,
  drugs from the list included.
- **Status: submenus vanished right after a save.** The page answered on the form's own address, which no menu knew;
  the menus now follow the page the form belongs to.

## [1.10.0] - 2026-11-16

Vendors Core, API, Web and PWA 10.5.0 and the Central exchange contract 2.9.0; Browser stays 0.11.2. No database
migration. The update screen still asks for the verified backup first. **Update Central to 2.9.0 first.** An older Central
accepts a 2.9.0 batch but reads its columns by name and drops the new ones, so the times below would be lost
for every case sent before Central is updated.

### Changed — research export (OMOP)

Found by a 200-case end-to-end export, appliance → Central → OMOP CDM 5.4, on 2026-11-15.

- **Times reach research.** Observations, devices and the end of a procedure carry their time: gas settings, pump
  rates, positions, a device's time in and out, monitoring for the whole anaesthesia, general anaesthesia at the
  Induction marker.
- **One row per fact.** The technique, airway device, airway tool and ventilation mode no longer leave a second,
  empty observation beside the row that already carries them.
- **Standard concepts** for blood loss, a drug allergy and the charted age.
- **LOSPOR's own research numbers** (from 2,000,000,000) for what the international vocabularies cannot name:
  Aldrete, Apfel, POVOC, Steward, PAED, NIPS, TCI settings, fluid totals and others, instead of 0.
- **Rule and preset provenance** stays in the appliance's audit and no longer leaves as patient data.
- **ICD-10 diagnoses map far more often.** NHIS codes one level more detailed than the international research
  vocabulary (an injury's place and activity, a joint's site) now take their parent's concept, with the full code
  kept; codes WHO retired map through their retired concept. Research links for ICD-10: 39,211 of 39,613 codes (was
  15,838). The update rebuilds the research links itself ("Връзките за изследвания са обновени").

### Fixed

- **A typed preoperative answer left uncleaned.** The answer to a question typed as text now goes through the same
  cleaning as every note, and is withheld when the export policy says free text may not leave.
- **Central could record a delivered batch as cancelled.** When the answer to a finished upload was lost, the retry
  rebuilt the batch, Central refused it as different content under the same number, and the appliance marked it
  CANCELLED, although Central held it. The appliance now asks Central what it already has before building a batch
  again or giving up on it.
- **ICD-10 N18.2–N18.5** read "стадий", as the NHIS nomenclature writes it.

### Security

- Caddy's go-jose/v3 CVE-2026-116587 stays an accepted risk for 1.10.0 (no fixed release exists; the appliance
  runs no ACME server, the only thing that parses attacker-supplied keys).

## [1.9.2] - 2026-11-15

Vendors Core, API, Web and PWA 10.4.2; Browser stays 0.11.2. No database migration. The update screen still asks
for the verified backup first.

### Added

- **The dashboard is laid out the way a theatre day runs.** Your own cases come first: the ones you hold now, yours
  from the start or accepted from a colleague ("Моите случаи"), then everyone else's ("Случаи на колеги"). Each
  part goes by day, newest first ("Днес", "Вчера", then dates), by operating theatre in the order set in Status
  ("Без зала" last), and then by where the case stands:
  - anaesthesia running;
  - anaesthesia over, case not closed;
  - not started;
  - closed.

  A case is listed under the day its anaesthesia started, or the day it was created if it has not started. A case
  still under anaesthesia is always today's. Theatre groups appear only while theatres are on in Status and no
  single theatre is filtered.
- **A light and the anaesthesia time on every case.**
  - Green: anaesthesia running.
  - Red: an open case not under anaesthesia.
  - Grey: a closed, locked case.
  - No light: a cancelled case.

  Beside the light: "Анестезия от 08:42", or "Анестезия 08:42–10:15" once it has ended.
- **Case numbers carry the date and time they were created**, to the second, then the clinician's yearly number:
  `20261115-143207-0042`. The number stays, so two cases created in the same second still differ, and a handover
  that has to renumber changes only that number. Cases created before 1.9.2 keep their old number. The case number
  never leaves the appliance: the research export and Central carry a pseudonym.
- **ИЗ № at New Year.** ИЗ numbers restart every January, but a case was always filed under the year it was created
  in: a patient admitted on 28 December and operated on in January got this year's number, which belongs to someone
  else. For the first 60 days of the year (Sofia calendar), Web and the PWA ask which year the number is from, on a
  new case and in a patient-link correction (a correction may name last year at any time). The choice is pre-set
  when the appliance can tell: the same number is already filed under a year, an EHR import for it arrived last
  year, or the number is far above what this hospital reaches by now.

### Changed

- **"Днес" (Today)** counts cases created today and cases whose anaesthesia started today, so a patient assessed
  yesterday and operated on this morning is in today's list. The tile and the list agree.

### Fixed

- **A new case saved offline could be refused forever, silently.** The PWA resent a draft the server had refused
  every few seconds, with nothing on screen. A refusal no resend can get past is now kept on the draft with its
  reason, the PWA stops resending it, and the draft card says what to fix: a child's age in adult mode or the
  reverse, a missing or invalid paediatric age, paediatric cases switched off, a preop answer the changed profile
  refuses, or no permission. Saving the draft again from the form clears the refusal.
- **A patient-link correction that saved was reported as not confirmed.** The server did not return the new
  reference with its answer.
- **Status locked the administrator out on the LAN** after failed sign-ins arrived through the tunnel. Limits now
  count separately per address and account (5), per address (10) and per account (20), each over 15 minutes.
- **Backup pruning.** An error inside the prune loop did not stop the script, and a prune killed halfway left a
  half-removed restore point. The loop now reads a file, so an error stops the script, and a left-over point is
  finished under the lock.

### Upstream

- Core 10.4.2:
  - an EHR age row with a unit but no number no longer turns an adult into a newborn;
  - INR and pH accept only a unitless value, small lab values keep two significant figures, urea in mg/dL is no
    longer assumed to be BUN, and `1,234` is refused as ambiguous;
  - two quick changes to one record no longer lose a field;
  - doses no longer show float dust;
  - local anaesthetic strengths read a decimal comma;
  - events after the end of a case show names, not raw types.
- API, Web, PWA 10.4.2:
  - unit indicators count the first hours of a day on the right day (Sofia calendar);
  - a lab scan whose provider answer is not JSON, or stalls, is handled;
  - switching AI off with the AI section open no longer leaves a blank page;
  - lab times show local time;
  - paediatric age groups have Bulgarian names in the PWA.

## [1.9.1] - 2026-11-14

Vendors Core 10.4.0 and API, Web and PWA 10.4.1; Browser stays 0.11.2. Adds one database migration
(`20261114200000_lab_scan_settings`): take the verified backup before updating, as the update screen asks.

### Fixed

- **Lab report scans put values on the wrong rows.** A phone stores a portrait photo sideways with a turn tag the
  AI provider ignores, so the model read the table at 90 degrees. On a blood gas plus blood count photo from this
  appliance the count came back shifted by a row or two (WBC 19 for 34.57, MCV 74 for 89). Web and the PWA now
  send the photo upright, without its EXIF block (and so without a location), and the server tells the model how
  to turn any photo that still arrives sideways. Tested on that photo: 31 right and 15 wrong before, all right
  after.
- **A saturation was filed as a partial pressure.** sO2 68.8 % could be stored as PaO2 68.8 mmHg, and a total CO2
  as PaCO2. The scan now leaves tCO2 out and keeps sO2 a saturation.

### Added

- **Status → AI: this hospital's lab names and notes for the lab scan.** A table of the names your laboratory
  prints, each tied to a test of the lab library ("ctHb = Haemoglobin (Hb)", "Лев. = Leucocytes (WBC)"), and a
  short note about your reports. A printed name in the table always goes to its test, whatever the model reads.
  The scan's own instructions stay as released and tested; the names and the note are added after them and cannot
  change them. Saving needs a reason and the administrator password, and is audited (counts only).
- **Test scan in Status.** Try the names and notes as they stand in the form on a photo before saving them; the
  page shows what a clinician would be offered. Nothing is saved and no case is touched; the photo goes to the AI
  provider, so use a report without patient details. Audited as a lab scan marked as a test.

### Changed

- **AI assistance is a section of its own**, right after the patient's demographics, on the web and in the PWA,
  with its own tab or rail pill. It was under the notes (web) or inside the risk scores (PWA). With every AI
  feature off in Status the section is not shown.
- **The infusion rate and TCI target change has − and + beside the number** on the web, and Chrome and Edge no
  longer draw their own small arrows inside number boxes.

### Security

- The one accepted image finding is unchanged and re-keyed to 1.9.1: Caddy's go-jose/v3 (CVE-2026-116587), no
  fixed release, expires 2027-01-31 (see `release-risk-exceptions.json`).
## [1.9.0] - 2026-11-14 — First stable version

The first stable LOSPOR Hospital. It vendors Core, API, Web and PWA 10.4.0 (Browser stays 0.11.2). There is no
database migration and no change to the exchange contract, so Central needs no update; rollback is backup-required.

### Added

- **Procedures in Bulgarian.** With the screen in Bulgarian, the procedure search shows each procedure group and its
  section in Bulgarian, and the list of exact operations shows and filters every ICD-10-PCS operation by its
  Bulgarian name (all 82,121, reviewed row by row), online and offline on the phone. A procedure is stored like a
  diagnosis: labelled in the language it was chosen in, both names kept, the code unchanged, so the hospital
  import, research and Central read it the same way in either language.
- **Search by words and clinical names.** A procedure is found by its words in any order and in either language
  ("лапароскопска холецистектомия", "laparoscopic appendectomy"), and by clinical names no code carries
  ("гастрошизис", "Хиршпрунг", "ВП шънт"). On 100 common paediatric surgical procedures the right group comes first
  for all 100, in Bulgarian and in English.

### Fixed

- **A mistyped ЕГН no longer stops the case.** The ЕГН is checked while it is typed, in the new-case box and in
  "Add ЕГН", web and phone; an unfinished number is flagged when the field is left. A case is saved without a wrong
  ЕГН (the web says so) and the ЕГН is added from the header. Before, every autosave got "Invalid request" and
  nothing was saved until the whole preoperative form was done. A patient number the hospital system does not know
  never stopped a case and still does not.
- **The hospital system is asked once typing pauses** (0.8 s), not on every keystroke of the patient number, and
  only with a valid ЕГН.
- **"Look again" brings back a value that was accepted and then deleted.** It asks the hospital system for a fresh
  copy instead of answering with the one already reviewed; refused values stay refused. It is also offered while an
  earlier offer still waits.
- **No more false "3 saves were discarded … no access" warning** when entering a comorbidity or another field; every
  edit was saved, the warning counted sections that had nothing waiting.
- **The PostgreSQL image no longer carries Kerberos.** The appliance's PostgreSQL is built without GSSAPI, so the
  four MIT Kerberos libraries left from the Debian base were unused; they carried 14 HIGH CVEs Debian 13 has no fix
  for, accepted as exceptions since 1.8.0. They are removed, and the build fails if anything still links them. The
  image scan now has one HIGH finding (Caddy's go-jose/v3, no upstream fix) instead of 57.
- **Dependencies**: the moderate npm advisories with a patched release are fixed (fast-uri, ip-address,
  postcss-selector-parser, vitest); node-forge in the phone app's build tools waits for an Expo major release.
- **The phone app's About, help page and support report show the appliance version.** They read a version that
  vendoring always kept at 1.0.0; `release:version` now writes the Hospital version there and `release:check`
  verifies it.

### Upstream

- Core 10.4.0: procedures in Bulgarian; word search and ranking in both languages; the false discard warning.
- API 10.4.0: Bulgarian procedure names and clinical search words in the procedure search and the operation list.
- Web and PWA 10.4.0: procedure search and the operation list in Bulgarian.

## [1.8.3] - 2026-11-12

A patch release for appliance maintenance and the build (1.8.2 was not published; its candidate failed the image vulnerability scan, and this release carries everything it had). It vendors API, Web and PWA 10.3.2 (Core stays 10.3.0,
Browser 0.11.2). There is no database migration and no change to the exchange contract, so Central needs no
update; rollback is backup-required.

### Fixed

- **An Ubuntu security update that restarts the maintenance agent no longer leaves it stuck.** The update restarts
  the agent while it runs; the agent recorded FAILED but was stopped before it cleared the request, so every later
  request was refused with MAINTENANCE_INFLIGHT_CONFLICT until someone moved the file by hand. A request left over
  at start is now cleared, and an update found running at start waits for its unit and reports the result the unit
  recorded instead of "interrupted".
- **The support bundle says what the agent is stuck on.** It now carries the attention state and its reason,
  maintenance and updater status, capacity, containers, backup, host OS and schema (codes, numbers, times and image
  tags only; no identifiers or operator references reach the file).
- **The PostgreSQL image builds when snapshot.debian.org answers 503.** apt retries, and after two failures uses the
  CDN host of the same snapshot; every package is still checked against the pinned index.
- **The curl worker image takes the fixed Kerberos libraries.** Its Alpine layer was reused from an earlier build and still held krb5 1.22.2; the image now requires krb5-libs 1.22.3 or newer.
- **Dependencies** of the Status service and the vendored apps are at their latest compatible releases; the audits
  have no fixable high findings. High findings with no upstream fix (Caddy go-jose/v3, and the Debian Kerberos client libraries in the PostgreSQL
  image, which does not use Kerberos) are recorded as dated exceptions until 2027-01-31.

### Upstream

- API 10.3.2: the case list pages in a fixed order, so a page boundary neither repeats nor loses a case; a lost
  audit entry and a failed auto-end say what they lost (the Hospital log stays free of entry details).
- Web 10.3.2: an answer to a suggestion reaches the form at once; the events lane is easier to hit.
- PWA 10.3.2: an opened five-minute row lists everything charted in it; answers to suggestions reach the screen at
  once; side-scrolling rails keep the swipe; light theme corrections.

## [1.8.2] - not published

The candidate failed the image vulnerability scan; see 1.8.3, which carries its changes.

## [1.8.1] - 2026-11-09

A patch release for the phone app and the web server's cache rules. It vendors API, Web and PWA 10.3.1 (Core stays
10.3.0, Browser 0.11.1). There is no database migration and no change to the exchange contract, so Central needs no
update; rollback is backup-required.

### Fixed

- **A new release reaches the phone app without clearing anything.** The PWA's web server sent the app shell
  (`index.html`) with no cache instruction, so Chrome chose its own lifetime and a phone could keep showing the
  previous release's screens for days, even after the site data was cleared. The shell and the service worker are
  now revalidated on every load; only the hashed bundles keep the long cache. A phone that is already stuck is
  corrected by opening the app at a new address once (for example `/app/?x=1`) or by clearing the site's data.
- **The Jet button is in the timetable.** With Jet ticked among the ventilation modes, a Jet button sits beside FGF
  in every expanded row and opens the jet sheet at that row's time; a running jet is still drawn as a strip down the
  rows.
- **Equipment asks for the time when it records an airway device.** "Record in Airway" on the suggested tube or LMA
  opens the Airway tab's panel (details, then start, now or a picked time) and writes nothing until it is confirmed.
  The Airway tab no longer suggests a size on a card whose device is already in place; an oral or nasal tube in use
  answers the one tube suggestion for both cards.
- **Calmer screens.** Scroll cues on rails and sheets show only while something moves; the preop form has its Home
  and Settings header again (empty since 10.0.0); the carrier gas buttons (O2, Air, N2O) are centred.

### Accepted risk

- The Caddy image still carries `go-jose/v3` (CVE-2026-116587), for which upstream has no patched release. The
  maintainer accepted it again for this release; the exception expires on 2027-01-31. Every other image scans clean.

## [1.8.0] - 2026-11-09

Brings the anaesthesia record, the intraoperative suggestions and the timed complications to the appliance, vendors
Core, API, Web and PWA 10.3.0 and the Research Browser 0.11.1, and speaks Central exchange contract 2.8.0.

**Update order:** Central 2.8.0 must be deployed before a site updates to this release, because Central refuses a
contract version it does not support. The update installs the new database migrations and the 10.3.0 clinical rule
baselines; rollback is backup-required.

### Added

- **The anaesthesia record.** The case summary, the print and the phone viewer show one document: a portrait first
  page (patient, risk, airway assessment, history, the airway, access and technique, the event log with entries
  that were deleted kept and struck through, the vitals every five minutes), one landscape page with the whole
  timetable, and a closing page (episodes, drug totals, fluid balance, laboratory results, recovery, and room for
  the patient's name and ID and for signatures). It is titled with the hospital's name.
- **Intraoperative suggestions.** Treatment cards and checklists after a complication, questions after a rescue
  drug, fluid or shock, questions from readings and laboratory results, reminders, timed follow-ups and "Likely
  now", learned from this hospital's own finished cases. Nothing is charted without the clinician's answer.
- **Timed complications and shocks, vitals questions** (age bands, limits from this hospital's own readings), ending
  a case after the fact at the time chosen, new chart entries (jet ventilation, tourniquet picker, arterial line,
  BIS and TOF from the monitor photo, urinary catheter, unilateral spinal side) and the Smart selection screens
  with a Legacy choice for each.
- **Status: Intraoperative suggestions (SPS).** The page switches the suggestions on or off for the whole hospital,
  by group and one by one, shows how each was received, sets the vitals-question limits, the monitor reading
  intervals and the stocked dantrolene vials, and lists what "Likely now" has learned. It now has the data and
  the route to save with: the API sends the view and `POST /v1/internal/hospital/control-plane/intraop-automation`
  saves it, audited (`INTRAOP_AUTOMATION_UPDATE`: switches and counts, never the reason).
- **The ИЗ № stays in view while a case is open.** The dashboard row, the case page and the editor header show the full
  ИЗ № with its year and, once the person is linked, the first six digits of the ЕГН (the birth date). The masked reference
  stays beside it. It is on by default and has one switch on Status → Patient identification (every skin, Legacy too);
  switched off, the API sends nothing and the screens show only the masked reference. The API decrypts only these
  two figures, cuts the ЕГН before it leaves, and an unreadable row shows nothing instead of failing the list.
  New column `admissionNumberVisible` (migration `20261109100000_admission_number_visible`, `schema_max` updated).
- **Status: Card preview,** a fourth tab of the SPS page (no menu entry, Legacy included). Choose a treatment card and a
  sample patient (an adult of 80 kg, a child of 5 years and 18 kg, an infant of 6 months and 7 kg) and see the card as
  the clinician sees it after the complication: the question, the rows with their doses worked out on that age and
  weight, the steps and running totals, and whether the card is switched on for this hospital. The API resolves it from
  the same Core definition the screens use, so the preview cannot differ from the card; no case is read and nothing is
  charted (`GET …/control-plane/intraop-card-preview`).
- **Status: Change history,** a page of its own (one row under People in every menu, and in Legacy). It reads the audit
  rows: when, what was changed (hospital settings, accounts, Central, research access, clinical rules, maintenance), and
  who did it, newest first, fifty to a page, filtered by area or by kind. It shows that a setting was changed, not why
  or to what: the API selects only the row's id, actor, action and time, so the target id and the detail never leave the
  database, and a reason an administrator gave stays apart from the audit rows. Sign-ins and case work are not in it.
  The API sends it on its own (`GET …/control-plane/audit-history`).
- **Status: Acceptance trend,** a third tab of the SPS page (still no menu entry, Legacy included). For every line, a
  month-by-month curve of how often it was taken against put away over the finished cases of the last year, the answers
  it carries, and the change of the latest three months against the three before. The rarely taken lines (ten answers or
  more, under a fifth taken) come first, so a line to switch off or reword is found by the numbers. Counts only. The API
  works it out from the saved charts, keeps it ten minutes, and sends it only when that tab is open
  (`GET …/control-plane/intraop-acceptance`); a clinician's screen never asks for it.
- **A logo on the paper documents.** Status → Clinical has a "Hospital logo" form beside the hospital name: a PNG,
  JPEG or WebP up to 1 MB, kept on the hospital's own server (SVG is refused, and the bytes must be what the file says they
  are). It prints at the top of every page of the preoperative summary, the informed consent and the anaesthesia record,
  including a consent that runs over several sheets. Saving and removing need the administrator password and a reason,
  and are audited by size only, never the picture. New column `Institution.logoDataUrl` (migration
  `20261109110000_institution_logo`, `schema_max` updated).
- **Status: a search box over the SPS lines.** The Switches tab filters its 100-odd lines as you type, opens the groups
  that still have a match and puts everything back when cleared. Without script the page is the whole list, as before.
- **Status: Unusual readings,** a second tab of the SPS page (it is not a menu entry, and Legacy has it too). For each
  age band and sign it draws this hospital's own readings with the limits as sliders, the fixed rules beside them and a
  scale in SD, and shows at once how many finished cases a limit would ask about, what the clinician would see, and how
  the limits moved month by month (dotted until the band reached its minimum). A high blood-pressure limit is greyed:
  since 10.2.0 hypertension is judged on the patient's own baseline. It saves only the limits and the cases a band needs,
  so it can never switch a group off by omission. The API sends the readings on their own
  (`GET …/control-plane/intraop-readings`), counts and figures only.
- **Status: the hospital's name on the record** (Clinical page), changed with the Status password and a reason,
  audited (`HOSPITAL_NAME_UPDATE`).
- **Status: a person link on the national identifier (ЕГН)** so an admission and its person are one in the exports.
- **The update installs the release's clinical rule baselines.** `update.sh` runs the bundled-baseline provisioner
  after the migrations, so the v4 rule sets reach an installed appliance. The platform selection moves from v3
  to v4 only where an earlier release made that selection; a ruleset an administrator chose stays chosen. A failure
  installs nothing, is reported, and leaves the rules in use in effect.

### Changed

- **The planned procedure on the postoperative record is a Status switch.** "Procedure done" still starts as the
  planned procedure; it is now one line of the SPS Reminders group (on by default) that Status switches off, and a
  clinician for themselves. Off, the field starts empty. It waits for the policy to load before filling the field in.
- **The informed-consent text may be 100,000 characters** (it was 40,000).
- **Central exchange contract 2.8.0** (from 2.6.0): the suggestion an entry was saved from, the death table, the
  moment and route of a drug, and a complication's start and end.
- **Rule baselines v4** (adrenaline without a default dose, sugammadex to 2,000 mg, paracetamol by weight, glucose
  as one fluid, and the children's doses) are bundled and activated; v2 and v3 are unchanged and finalised cases
  are never rewritten.
- The offline PWA keeps its owner-bound encrypted drafts, and gives queued clinical writes the signed-in account as
  owner.

### Security

- **Dependencies are audited again, and nothing is left to accept.** `minimatch` is overridden to the patched 11.0.5
  (GHSA-g3hv-75wg-m249) in Core, the API, the Browser and Status, which clears every moderate finding there, and the
  phone app's build chain takes `glob` 14.0.4 (GHSA-3g3m-2fjr-6pw4). The three Expo advisories this appliance had
  accepted since 1.7.0 are gone with Expo 58, so the audit gate has no exceptions. `npm audit` finds no high or
  critical advisory anywhere.
- **Fixable findings are fixed, not accepted.** The migrate and tools images now bring the operating-system packages to
  the repository's current versions as the runtime image already did (musl, zlib), and the Caddy build takes
  `golang.org/x/net` 0.62.0 (CVE-2026-78661, CVE-2026-78669).
- **One accepted finding, for 1.8.0 only.** The Caddy image still carries CVE-2026-116587 in `go-jose/v3`, which
  the Smallstep certificate path compiles and for which upstream has published no patched v3 release (Caddy 2.11.8 and
  2.11.9 do not carry one). The maintainer accepted it on 2026-11-09; it is recorded in
  `release-risk-exceptions.json` against release 1.8.0 and expires on 2027-01-31. The other nine images scan clean.

### Fixed

- **The terminology import no longer runs out of memory in the concept-map step.** The seed keeps its ~125,000 rows in
  memory and Node sized the heap from the tools container's 1 GB, so the first 1.8.0 candidate stopped half way. The
  heap is now stated (1.5 GB) and the tools container, which only runs for imports, has 2 GB.

- **The informed-consent text could not be saved at its stated size.** The API read a consent request through the
  16 KiB limit of the other control routes, so even the bundled paediatric text (17,321 bytes as JSON) was
  refused and the effective limit was about 8,000 Bulgarian letters. The route now reads up to 512 KiB and Status
  takes a form of 1 MB.
- **Renaming the hospital could not be saved.** Its audit row used a key called `name`, which the audit guard
  refuses. The row keeps `previousHospitalName` and `hospitalName` now.
- The v4 baseline provisioner audits through the privacy-enforcing helper, as the earlier ones do, and two
  laboratory-threshold dictionary entries declare the dictionary version they were introduced at.

## [1.7.3] - 2026-10-30

Improves operating-theatre assignment from the phone app and keeps the
Hospital control surface consistent across the supported Status skins.

### Fixed

- The PWA retries a temporary operating-theatre configuration failure, keeps
  the last known configuration during a network interruption, and refreshes
  when the app returns to the foreground.
- Added regression coverage for opening the PWA theatre menu and assigning a
  theatre through the real cross-app flow.
- Modern Status skins no longer render the duplicated legacy control submenu;
  the legacy skin keeps the complete set of control-page buttons.
- Accepted the known unfixed Caddy `go-jose/v3` CVE for this exact release.

## [1.7.2] - 2026-10-30

Completes the Status navigation introduced in 1.7.1 so every supported skin
can reach the full preoperative configuration surface.

### Fixed

- Restored visible Status submenus in modern skins.
- Added the four preoperative page buttons to the legacy skin as well.
- Accepted the known unfixed Caddy `go-jose/v3` CVE for this exact release.

## [1.7.1] - 2026-10-30

Carries the verified 1.7.0 Status bundle and upstream pins into the first
patch candidate. This release also corrects the vendored API provenance stamp
and completes the control-plane test double for the operating-theatre models.

### Fixed

- Restamped `UPSTREAM_VERSIONS.json` to the API tree actually shipped.
- Added the missing operating-theatre Prisma mocks so the Hospital control-plane
  test covers the current projection without an unhandled query.
- Revalidated the accepted unfixed Caddy `go-jose/v3` CVE exception for 1.7.1.

## [1.7.0] - 2026-10-29

Vendors Core, API, Web and PWA 10.0.2 and Browser 0.10.0.

### Added

- **Hospital-wide case reading.** Clinical members can see every case recorded
  at their hospital, while a colleague's case remains read-only. Members see
  their own cases first; heads of department and administrators retain their
  existing write access. The policy is enabled by default in new installations,
  can be changed in Status, and policy changes and colleague-case openings are
  audited. Research-only accounts and cases from other hospitals remain out of
  scope.
- **Procedure cancellation.** A planned procedure can be cancelled with a
  reason and optional note, remains available as a read-only record, prints as
  cancelled, and can be reopened during the allowed window.
- **Operating theatres.** Hospitals can create and manage theatres, assign
  cases before anaesthesia starts, and filter the dashboard by theatre.
- **Department indicators.** The appliance provides privacy-suppressed
  activity, case-mix, airway, drug, event, recovery and documentation
  indicators with hospital-configured thresholds.
- **Preoperative and postoperative workflow.** Optional preop sections, ward
  orders, medication instructions, premedication orders, planned-procedure
  uncertainty, Procedure done, age-appropriate pain scales, Steward/Aldrete
  recovery scores and PAED are available in the clinical forms.
- **Status pages for the new forms and features.** The Preoperative form page
  has tabs for questions, sections, ward orders and medication instructions
  (with the NHIS consult specialties), and the summary and consent. A new
  Postoperative form page switches its sections and lists the pain scales by
  age and what a case needs to be finalised. New pages configure operating
  theatres (switch, add, rename, reorder, retire, restore), unit-indicator
  thresholds (hypotension by age band, desaturation, hypothermia, pain, PAED,
  colleague names) and drug colours.
- **Installer progress window.** The Windows/Hyper-V installer shows the four
  installation stages with their expected times, a progress bar and details,
  and ends with the address of «Пускане в работа».
- **Broselow and side panels.** Broselow guidance and the new form side panels
  are available in the clinical apps.

### Changed

- **Installation and go-live.** Operator documentation, the installer wizard,
  progress window and Windows/Hyper-V kit use the Bulgarian name «Пускане в
  работа» and describe the installation stages and details.
- **OMOP export contract.** The appliance now exports observation qualifier,
  unit and source fields through Central contract 2.6.0, including explicit
  numeric observations for selected critical-low and critical-high laboratory
  thresholds.
- **Public demo boundary.** The user documentation distinguishes the public
  serverless demo from the hospital appliance and identifies appliance-only
  patient, EHR, Central, printing and Status behaviour.

### Security

- Updated Next.js, Zod, Vite, undici, body-parser, shadcn and node-forge to
  patched versions where compatible with the reviewed appliance toolchains.
- Updated the release scanner from Trivy 0.74.0 to 0.76.1 and pinned its
  exact multi-platform image digest for the candidate vulnerability scan.
- Accepted the one currently unfixed Caddy finding, CVE-2026-116587 in
  `github.com/go-jose/go-jose/v3`, until upstream publishes a patched v3
  release or removes the module from Caddy's Smallstep certificate path. The
  exact, release-scoped exception expires on 2027-01-31; all other HIGH and
  CRITICAL findings are clear in the Trivy 0.76.1 scan.
- The remaining Zod advisory is confined to the Expo 56 build CLI and is not
  present in the shipped static PWA runtime; it is explicitly accepted for
  this release until Expo 56 provides a patched CLI or the toolchain is
  reviewed for migration.

### Upgrade note

- This release adds hospital database migrations. The rollback policy is
  **backup-required**: take and verify the pre-update database backup before
  activation. The release pins Core, API, Web and PWA 10.0.2 and Browser 0.10.0.

## [1.6.2] - 2026-10-19

Vendors Core 9.15.1, API, Web and PWA 9.15.1 and Browser 0.9.1. No database
migration of its own; from 1.5.6 the update still runs the five 1.6.0
migrations, so going back restores the pre-update backup.

### Fixed

- **Start at on the phone took only a time** (PWA 9.15.1). The intraop Start
  at sheet placed the time on today, or yesterday when ahead of now, while the
  Time tab steps the start date two weeks back. The sheet now has the same
  date stepper.
- **The preop summary and consent could not be switched on.** 1.6.0 shipped
  their Status screens with nothing behind them in the API: the control view
  carried no summary or consent settings, so Status hid the section, and the
  two save routes it posts to did not exist. The view now carries the
  switches, the layout, each population's text, the bundled texts and every
  saved version, and both saves go through the control plane with an audit
  row. A contract test runs the real view through Status's own check, and a
  cross-app test switches both on in Status and opens the summary page.
- **Audit logs said "unavailable" on the phone and web.** Since 1.2.0 both
  appliance screens read a versioned, privacy-safe page, but the API sent
  upstream's shape without the version, so every page was refused. The API
  now sends that page: who did what, and when; the target id and the detail
  stay in the database. A test runs the real page through both screens'
  readers, and an overlay keeps a future vendor from undoing it.

## [1.6.1] - 2026-10-19

Vendors Core 9.15.1, API, Web and PWA 9.15.0 and Browser 0.9.1. No database
migration of its own; from 1.5.6 the update still runs the five 1.6.0
migrations, so going back restores the pre-update backup.

### Changed

- **The preop form has its own page in Status.** Clinical setup → Preoperative
  form holds the question profiles, the Gupta switch, the summary page and the
  written consent. They used to sit under calculated guidance, where nobody
  would look for them. Calculated guidance keeps the dose guidance and the rule
  baselines. The legacy skin keeps both on one page.

### Upstream

- **Browser 0.9.1:** risk score filters on Compare, the same raw RCRI, Apfel,
  STOP-BANG, POVOC, COLDS and PAED counts as the cohort builder.

## [1.6.0] - 2026-10-19

Vendors Core 9.15.1, API, Web and PWA 9.15.0 and Browser 0.9.0. Five
clinical database migrations (`20261015120000_asa_suggestion`,
`20261016120000_preop_documents`, `20261016140000_preop_document_layouts`,
`20261017120000_preop_planned_anaesthesia`,
`20261018120000_intraop_infusions_ml`), so going back to 1.5.6 restores the
pre-update backup.

### Added

- **Target-controlled infusions.** Propofol, remifentanil, sufentanil and
  alfentanil can run as TCI on the web and the phone.
  - **Setting up:** the model (Marsh, Schnider, Eleveld, Paedfusor, Kataria;
    Minto, Eleveld; Gepts; Maitre), Cp or Ce, the syringe and the target.
  - **Totals:** worked out from the model and the patient's age, weight,
    height and sex. The pump's own total, when entered, counts instead.
  - **Research export:** keeps the model, every target and both totals.
- **Both rates of an infusion.**
  - **Syringe:** a syringe step, or Other with an amount and a volume.
  - **Rates:** the dose rate and the pump rate (mL/hr) are both recorded.
  - **Fluid balance:** drug-infusion millilitres count in it, on screen, on
    the record and in the EHR header.
  - **Children's local anaesthetic infusions:** entered in mL/kg/hr, limited
    by dose for each age band.
- **Preop summary and written consent**, both off until switched on.
  - **Where:** on the preoperative form page in Status.
  - **Print layouts:** five, A to E.
  - **Consent texts:** two, for adults and 14–18, and for children under 14.
    They are versioned, each print records the text, and they are edited in
    Status with the technique tags for layouts C and D.
  - **On the appliance:** the summary and consent print as a printable HTML
    page in the browser, like the record. The appliance makes no server PDF.
- **Preoperative assessment:**
  - **Gupta:** a Gupta MICA cardiac risk card. Status has one switch that
    turns on both of its questions, and says when only one is on.
  - **ASA:** the ASA suggestion, stored beside the class chosen.
  - **Planned anaesthesia.**
  - **Children's fasting:** nil-by-mouth hours for each intake (APAGBI 2023
    in one tap). The consent's fasting list follows them.
  - **New catalogue questions:** previous ICU stay, alcohol use from 14, and
    a child's vaccination in the last 2 weeks. The catalogue has 82 questions
    in all, the new ones off by default.
- **Calendar dates** beside the start and end of surgery. The record shows the
  day of the case.
- **Bulgarian names** for drugs, infusions, agents and fluids: five switches
  in Settings.
- **Clinical rule sets v3.** They are installed beside v2 on the update, and
  the platform selection moves to v3 only where 1.2.0 made it.
  Clinical guidance readiness accepts v3 exactly, and v2 where it stays
  selected, so adult and paediatric guidance stay on after the update.
- **Research Browser 0.9.0:**
  - cohort filters on the raw RCRI, Apfel, STOP-BANG, POVOC, COLDS and PAED
    counts;
  - scores read out of their maximum with the guideline band;
  - a case shows the Gupta MICA risk and the PAED band;
  - the overview shows, for each ASA suggestion rule, how often the
    anaesthetists agreed.

### Changed

- **Research export on the theatre's clock.** Dates are the local date and
  times the local time with its offset, in the case's zone. A case begun
  after midnight was dated the day before.
- **Bulgarian for the appliance's own messages** (patient links,
  hospital-system imports, Status, the AI model check), from Core 9.15.1.
- **Apfel bands** follow the PONV consensus guidelines. The POVOC risk and
  Gupta are derived on export, not stored.

### Security

- **The two accepted findings in Debian 13's libgnutls30t64**
  (CVE-2026-88647, CVE-2026-88648) are fixed, not carried forward.
  - **Why it could go:** the library was unused once LDAP, gnupg and apt were
    removed, because PostgreSQL here uses OpenSSL. Debian still has no fixed
    package.
  - **The fix:** it is removed from the postgres image, and the build fails
    if the package, the library file, or a library that needs it remains.
  - **Exceptions:** the release no longer needs any risk exception.
- **The base image's throwaway snakeoil key and certificate** (from Debian's
  ssl-cert) are removed from the postgres image. Nothing used them.

### Tested

- **Postgres image:** the hardened-image suite on Ubuntu 24.04, PostgreSQL
  start and the cross-base upgrade included.
- **Trivy 0.74.0:** zero CRITICAL and zero HIGH, and no secrets.
- **Upstream 9.15.0:** CI, including the web, phone and cross-app end-to-end
  suites.
- **Appliance:** the printable-HTML preop summary, held by four new overlay
  checks.

## [1.5.6] - 2026-10-11

Vendors Core, API, Web and PWA 9.14.5; Browser stays 0.8.3. No database
migration.

### Changed

- **The Status overview map is green only when a connection is known to
  work.** Before, four boxes were green for being switched on or set up, so a
  failure behind them did not show:
  - *Hospital system* turns amber when nothing has arrived for 24 hours and red
    after three days. It also turns amber when the hospital system could not
    be read in the last day, or when codes arrived that are not mapped and so
    are not brought into records.
  - *Mistral AI (EU)* turns red when Mistral refuses the API key and amber when
    Mistral does not answer. The appliance checks the key once an hour by
    asking for Mistral's model list; no clinical data is sent. A replaced key
    is checked at once.
  - *Updates* says "cannot check for updates" when the appliance can no longer
    ask for new releases, instead of "up to date". Sites that install updates
    by hand are shown grey.
  - *Backups* turns amber when copies are kept only on this server.
  - *LOSPOR Central* shows how long the oldest case has been waiting, and turns
    amber after two days.
- **New on the map:** a *Research* box (red when the Research website does not
  answer, amber when exports failed in the last week), and two dots in the
  appliance box: *Gateway*, which receives every connection, and *Server*,
  which covers disk space, the HTTPS certificate, the clock, host services and
  database migrations. Each dot keeps its own colour.
- **Every amber or red box has a to-do item** at the same threshold, with a
  button to the page where it is fixed. A note also appears for a week when
  someone is made an administrator, worded like the one for a downloaded
  secrets copy.
- Failed research exports count over the last week, not forever, so one old
  failure no longer keeps the research row amber.

### Security

- The two accepted findings in Debian 13's libgnutls30t64 (CVE-2026-88647,
  CVE-2026-88648; no fix yet) are carried forward from 1.5.5 unchanged and
  accepted again by the maintainer for this release. They still expire on
  2027-01-10.

### Tested

- The map and its to-do items in each state, the snapshot fields Status
  accepts and refuses, the Mistral key check (no data sent, hourly, per key),
  and the new database queries against PostgreSQL.

## [1.5.5] - 2026-10-11

Vendors Core, API, Web and PWA 9.14.5; Browser stays 0.8.3. One clinical
database migration (`20261010120000_preop_profile_per_population`), so going
back to 1.5.4 restores the pre-update backup.

### Added

- **Separate preoperative questions for adults and children.** The appliance
  now has one profile for adults and one for children. Each says which
  questions are asked, in what order and which are required, so a question
  asked of both (latex allergy, for example) can be required for children and
  optional for adults. A case follows the profile of its mode, on the web and
  on the phone, and switching a case's mode switches the questions at once.
  On the update the children's profile starts as a copy of the existing one,
  so nothing changes until an administrator changes it.
- **Status edits each profile apart.** The preoperative questions page has an
  *Adults* and a *Children* view, each listing only the questions that
  population is asked, and each saved on its own with its own reason.

### Fixed

- **Moving a baseline question did nothing.** The editor let a baseline
  question (heart arrhythmia, smoking and the other standard controls) be
  dragged, but the form draws each of those at a fixed place, next to the
  scores it feeds, so the new position was saved and ignored. Baseline
  questions are now listed apart as fixed in the form; switching them on or
  off and making them required works as before. The order applies to the
  added questions, within each form section.
- **One research grant blanked every Hospital control in Status.** Since 1.2.0
  the API has sent whether a grant's purpose was recorded rather than the
  purpose itself (Status shows no research purpose), but Status still required
  the text and rejected the whole controls page as an invalid response once
  any grant existed. It now accepts it and shows the purpose as "recorded".
- **"Required" can be ticked as soon as "Enabled" is.** It used to stay greyed
  out until the question had been saved as enabled, so making a new question
  required took two saves.
### Security

- The two accepted findings in Debian 13's libgnutls30t64 (CVE-2026-88647,
  CVE-2026-88648; no fix yet) are carried forward from 1.5.4 unchanged: no
  image input changed. They still expire on 2027-01-10.

### Tested

- A new cross-app test drives the real Status editor in a browser: it drags a
  children's question to the top, makes it required, then switches it off,
  and after each step reads the web and the phone forms for a paediatric and
  an adult case.

### Upstream

- Core 9.14.5: per-population profile settings and `preopProfileForMode`.
- API 9.14.5: one preoperative profile per population; answers record the
  profile they were given under.
- Web 9.14.5 and PWA 9.14.5: the preoperative form follows the case's own
  profile.

## [1.5.4] - 2026-10-10

Vendors Core, API, Web and PWA 9.14.4 and Browser 0.8.3 (security updates
only; the same fixes the appliance already ran, now upstream too). No clinical
database migration; Status adds one query over data it already keeps.
Rolling back to 1.5.3 restores the pre-update backup, as before.

### Added

- **Status has skins, a light and a dark theme, and Display settings.** Under
  the profile menu at the top right, each operator chooses a skin, light, dark
  or like the computer, and Bulgarian or English. The choice is kept in that
  browser. Five skins: *Map hub* (the default), *Sidebar*, *Inbox*, *Settings
  index* and *Console*. *Legacy* keeps Status exactly as it looked before.
- **An overview built around a map** of the appliance and everything it talks
  to: phones and computers, the hospital system, LOSPOR Central, the AI
  provider, backups and updates. Each box opens its page. Beside it: how many
  people are using LOSPOR now, cases started and finalized per day for 30 days,
  one to-do list, and going-live progress. Totals only; no person, patient or
  case is shown.
- **Services and events**: availability over 24 hours, 7 days or 90 days,
  with the checks, incidents and events on the same page.

### Changed

- **Menus grouped by job** in the new skins: Overview, Services, Connections,
  Clinical setup, People, Updates and backups. Hospital controls become one
  page per job (Hospital system, Codes, Patient identification, Research
  access, LOSPOR Central); related maintenance pages share a page; the host
  agent shows on the Server page and wherever it is stopping a form. Every
  page, form and check is the same as before; the legacy skin keeps the old
  menus.
- **Lists instead of boxes**: the small fact cards become plain two-column
  lists in the new skins.
- **No repeated subtitles**: a page heading no longer has a line under it that
  restates it. The descriptions stay in the page index and on Configure; only
  Display settings keeps a note (kept in this browser only).
- **Profile button stays top right** on every screen width: below 1100 px the
  tabs or menus take their own row instead of pushing the button down.
- **Clearer Bulgarian** across Status: half-English labels (manual/window,
  EHR worker, INN → МНН, commit), one unclear sentence, a grammar error, one
  name for "Site settings", and formal wording on every button.
- **Readable on every screen**: in the new skins text starts at 16 px (17 px on
  phones and tablets) and nothing is smaller than about 13 px; buttons and links
  are at least 44 px tall on touch screens; on a phone the map becomes a list and
  the menu one row you can swipe.
- **LOSPOR and PeriOp Laboratories logos**: "Made by PeriOp Laboratories" at the
  foot of every page, an About section in Display settings, and the LOSPOR
  symbol in the header. Status now allows images from itself only.

### Security

- Research Browser 0.8.3 on Next.js 16.3.8, as Web and API already were
  (GHSA-3w37-wq28-93x7, GHSA-4jqv-mc3x-m676, GHSA-39w2-rjm5-chcv,
  GHSA-f87g-xv8r-7p7x, GHSA-mcj8-r9mp-w47p, GHSA-cjq9-62q9-8jv4; high).
- Upstream 9.14.4 and Browser 0.8.3 carry the dependency fixes this appliance
  already had (Next.js, proxy-addr, sharp, source-map-js, shell-quote), so the
  vendored trees match their upstream releases again.
- Gateway (Caddy) built with Go 1.26.9 and golang.org/x/net 0.60.0
  (CVE-2026-78667, CVE-2026-78669, CVE-2026-97031; high).
- Accepted until 2027-01-10: CVE-2026-88647 and CVE-2026-88648 (high) in
  Debian 13's libgnutls30t64 in the database image, which has no fix yet.
  PostgreSQL here uses OpenSSL and nothing left in the image uses GnuTLS; the
  database has no port outside the appliance.

## [1.5.3] - 2026-10-07

Vendors Core, API, Web and PWA 9.14.3; Browser stays 0.8.2. No database
migration. Rolling back to 1.5.2 restores the pre-update backup, as before.

### Fixed

- **"Неуспешно сканиране. Изображението не можа да бъде разчетено."** A lab or
  monitor scan on a case without AI consent was refused, and the phone showed
  every refusal as an unreadable photo. The phone now says consent is missing
  before offering the camera, and every scan error names its cause: no consent,
  image too large or of the wrong type, the hourly limit, a retired AI model, AI
  not set up, a timeout, no connection. The web says the same in the reader's
  language.
- **AI consent for paediatric cases.** The consent lived inside the adult
  advisor, which paediatric mode hides, so a paediatric case could never scan.
  "Allow AI assistance for this case" is now shown whenever any AI feature is
  switched on in Status; the advisor stays adult-only. With every AI feature
  off nothing new is shown.
- **Retired AI models.** Status no longer offers Mistral Medium 3.1
  (mistral-medium-2508) and Small 3.2 (mistral-small-2506), which Mistral
  retired; an appliance set to either now uses the default model (Large 3 for
  scans, Small 4 for advice) instead of failing.

### Changed

- **SpO₂, EtCO₂ and low blood pressure ask for a second look.** The timetable
  marks SpO₂ below 80 %, EtCO₂ below 25 or above 60 mmHg (3.3 / 8 kPa) and a
  systolic pressure below 60 mmHg in amber with a note, as it did for heart
  rate and temperature. A warning never blocks the save.

## [1.5.2] - 2026-10-06

Vendors Core, API, Web and PWA 9.14.2; Browser stays 0.8.2. No database
migration. Rolling back to 1.5.1 restores the pre-update backup, as before.

### Changed

- **Clinical text is no longer refused as identifying.** Phrases such as
  "Ритмична Сърдечна дейност", an ECG date or "Paracetamol Sopharma" were read
  as a name or a date and the save was refused; refused on the first save, the
  case was never created. The appliance now stores free text as typed, inside
  the hospital, and cleans it whenever it leaves: OMOP and research exports,
  Central delivery, the AI advisor. Exports clean free text only: diagnoses,
  procedures, drug and allergy lists and event labels leave as they are. The
  export policy that keeps free text from leaving at all is unchanged.

### Fixed

- **Events in Bulgarian.** An event added in Bulgarian showed an English pill on
  the phone's timetable, and some event names stayed in English on the web.
- **Undo after a delete (PWA).** Deleting an entry on the timetable now offers
  Undo / Hide, as adding one does; Undo puts it back at the same time.
- **Bulgarian descriptions** under the patient positions and the Mallampati,
  upper lip bite and Cormack-Lehane classes; Jackknife is „Позиция на Краске“.

### Security

- sharp 0.35.5 (GHSA-wq5f-xc86-pv6w, high), @modelcontextprotocol/sdk 1.32.1
  (GHSA-6qxp-vccf-f47h, high) and shell-quote 1.12.0 (GHSA-pqg4-j6r4-53mv,
  critical).

## [1.5.1] - 2026-10-06

Vendors API, Web and PWA 9.14.1 (API unchanged, released with them as one
set); Core stays 9.14.0, Browser 0.8.2. No database migration. Rolling back
to 1.5.0 restores the pre-update backup, as before.

### Security

- source-map-js 1.2.2 and proxy-addr 2.0.8 (GHSA-68fv-2mgg-jv7q, high;
  GHSA-jqcg-44mw-7w3h, critical), both patch releases inside existing ranges.

### Fixed

- **A second case for the same patient is no longer told the hospital holds
  nothing.** A clinician who imported a patient from the hospital system onto
  one case, then looked the same patient up for a new case, got "the hospital
  system holds nothing for this patient" while the hospital's record was
  unchanged. A stored copy is now reused only while it still waits for review;
  once a case has taken it, the next lookup fetches a fresh one. Inside a case
  nothing changes: a value the clinician refused is still never offered again.
- **A case not yet started is refused before the allergy question (web).** A
  dose that clashed with a recorded allergy asked about the allergy first and
  only then said "start the case first", recording nothing. The refusal now
  comes first.
- **The PWA's allergy prompt says Give anyway / Don't give.** It was the
  browser's own box, whose buttons only read OK / Cancel. It now opens in the
  app's own sheet; closing the sheet any other way counts as Don't give.
- **Continue names every missing required field at once (PWA).** On an empty
  case it listed Sex, Height, Weight and ASA, and the rest one notice later.
  All are now listed together in form order, and the form opens at the first.

## [1.5.0] - 2026-10-04

Vendors Core, API, Web and PWA 9.14.0; Browser stays 0.8.2. One database
migration (20261005120000_ehr_folder_requests, two columns, off by default);
a pre-update backup is required, and rolling back restores it.

### Added

- **What stops finalisation is listed up front.** The case summary shows every
  item that would stop the case from being finalised, each with a link to the
  section where it is fixed, and **Close Now** shows how many remain. Items
  that only deserve a look are listed apart. **End case** checks the
  intraoperative items first: blockers stop the end, warnings ask. A refused
  finalisation shows the server's reasons in the same list.
- **Drugs are checked against recorded allergies.** A bolus or infusion that
  matches an allergy typed in preop or accepted from the hospital system asks
  first, naming the allergy and whether it is the same drug, the same class or
  a possible cross-reaction. **Give anyway** records on the dose that the
  allergy was seen; **Don't give** charts nothing. It never blocks. Allergies
  the check cannot recognise are listed as not checked automatically.
- **The watched folder answers for every file.** Each file read leaves
  results/<name>.result.json: staged or refused and why, the fields taken
  and ignored, unknown keys, undated labs and unmapped lab codes. Never the
  patient number.
- **Status → EHR → The watched folder:** files waiting, the oldest wait, the
  last file read, the day's counts and the latest refusals; and **Check a
  file**, which runs the inbox's reader on a sample without importing it.
- **Asking the hospital system over the folder** (off by default; Status, with
  the administrator password and a reason, audited). A lookup that finds
  nothing writes a request to outbox/, at most once per patient per day; the
  anaesthetist sees that it was requested, and the answer appears when the
  hospital system drops it. Switch it on only once the hospital system answers
  requests.
- **The folder exchange format is published** for the hospital system's team
  (docs/ehr-folder-format, English and Bulgarian), with a JSON Schema and
  examples.
- **Status picker for numberings.** "Ask the server" offers the numberings the
  hospital's FHIR server returned as a choice in both fields, instead of text
  to copy.

### Fixed

- **Lab results in a dropped file are no longer lost.** A file that sent them
  as `labs` was refused whole; one that sent `labResults` skipped the site's
  lab mapping, stated units and unmapped-code screen. Both now go through the
  same mapping as FHIR results.
- **An unknown identifierType in a dropped file is refused**, never read as
  ИЗ (a wrong-patient risk). A byte-order mark no longer makes a file
  unreadable; single values are checked against the form's rules; files over
  5 MB are refused unread.
- **An imported age switches the clinical mode.** A paediatric age from the
  hospital system arriving at an adult case (or the reverse) could not be
  added; adding it now switches the mode first, with the clearing the mode
  toggle always does, and keeps the imported values.

### Release process

- Release candidates reuse the quality gate the tagged commit already passed,
  and reuse an image whose build inputs did not change since the previous
  release (by digest, from a lock this repository's release workflow
  provably built, within 14 days; scanned again like a built image).
  `prepare` downloads only the files approval needs. The IT update is
  unchanged.

## [1.4.22] - 2026-10-03

Vendors Core, API, Web and PWA 9.13.8; Browser stays 0.8.2. No database
migration; a pre-update backup is required, and rolling back restores it.
Every release image scans with no HIGH or CRITICAL finding, so no image risk
exception is carried: the five 1.4.21 exceptions are retired.

### Changed

- **PostgreSQL runs on Debian 13.** The image moves from Debian 12 (bookworm)
  to Debian 13 (trixie) at the 2026-10-03 snapshot. Debian 12 had no fix for
  OpenSSL CVE-2026-84782 or libpcre2 CVE-2026-103111; Debian 13 does, and both
  fixed versions are pinned. CVE-2026-16742 (libsystemd0/libudev1) is unfixed
  in both, so those libraries are removed: nothing in the image runs them.
  PostgreSQL 17.11, zlib 1.3.2 and ACL 2.4.0 are unchanged.
- **The update rebuilds text indexes when the C library changes.** Debian 13's
  glibc 2.41 sorts some text differently from 2.36. Before migrations the
  update compares the recorded collation version with the running one and,
  when they differ, rebuilds the indexes and records the new version. On
  every other update it does nothing.
- **Lint tooling no longer ships in the tools and migrate images.** braces
  (CVE-2026-93687, no fixed release) reached them only through Next's ESLint
  config, which never runs in a hospital.

### Fixed

- **A refused finalization says what is missing** (9.13.8): not ended, no
  start time, entries after the end, an unconfirmed infusion stop, or an
  unfinished preoperative section, each with its own message.
- **A late EHR send is recorded as sent.** A message the hospital system
  accepted just after the case was reopened stayed CANCELLED; it is now SENT,
  marked as sent after reopen, and logged.
- **EHR servers without conditional create still receive messages.** A server
  that refuses the If-None-Exist header (400, 412, 422, 501) gets one plain
  create; the resource still carries its identifier.
- **Dashboard month counts include cases with an empty month label**, by
  creation date. The database-bounded counts from 1.4.21 now come from
  upstream API 9.13.8 instead of a Hospital-only copy.
- The three Hospital-only API changes from 1.4.21 (unfinalize withdrawal,
  frozen print snapshot, print-token claims) are guarded by overlay contracts,
  so a future vendor cannot silently drop them.

### Verification

- Dependency audit carries GHSA-86w9-cpqp-85rv (node-forge, Expo build tooling
  in the PWA) for 1.4.22 only: re-audited 2026-10-03, still no patched
  release, not part of the shipped PWA.
- Dependency audit accepts GHSA-vfj7-8cjw-p6xm (braces 3.0.3, CVE-2026-93687)
  for 1.4.22 only in the API, Web, PWA and Browser workspaces. No patched
  release exists; every route is build-time tooling (ESLint, next-pwa,
  Tailwind), and no shipped image contains it.

## [1.4.21] - 2026-10-02

### Fixed

- **Reopened finalizations no longer dispatch stale EHR messages.** Unsent
  protocol and safety deliveries are cancelled when a case is reopened, and
  both the claimant and worker re-check that the case is complete and still on
  the latest finalization.
- **EHR protocol structure and attachment use one frozen revision.** The
  printable adapter path is bound to the finalization snapshot, while the
  structured header now includes persisted drug and fluid totals.
- **FHIR delivery is safer at the edges.** Patient matching fails closed on
  paged ambiguity, relative next links resolve against the current resource,
  and outbound resources carry a stable conditional-create identity for lost
  response retries.
- **Dashboard calendar counts stay database-bounded.** Today and month use
  indexed UTC ranges derived from the shared Europe/Sofia calendar, without
  loading every accessible case into application memory.

### Verification

- Added biting API regressions for reopen/lease races, route-level frozen
  printable data, structured totals, FHIR paging and conditional create, and
  dashboard boundary predicates.
- Dependency audit records the maintainer-approved 1.4.21 exception for
  GHSA-86w9-cpqp-85rv in the PWA's Expo build-time dependency tree. No patched
  node-forge release is available; the exception retires when Expo drops or
  replaces the dependency and must be re-audited before the next release.
- Candidate image policy carries forward the reviewed unfixed Debian/PostgreSQL
  findings for 1.4.21 (CVE-2026-16742, CVE-2026-84782 and CVE-2026-103111),
  with the existing 2026-12-08 expiry and no silent expiry extension.

## [1.4.20] - 2026-10-01

Vendors Core 9.13.6 plus API, Web and PWA 9.13.7 as one coordinated clinical
release; the API promotion remains last. Browser is 0.8.2. No database migration; a
pre-update backup is still required. CVE-2026-16742
(libsystemd0/libudev1, Debian bookworm, no fixed version) is explicitly
accepted for this release on the existing reachability basis; its expiry
remains 2026-12-08 and is not extended.

### Fixed

- **Pediatric finalization uses the case mode.** The shared readiness validator
  receives authoritative `Case.clinicalMode`, so imported `ageValue`/`ageUnit`
  data is evaluated as pediatric even when the legacy pre-op row has no mode.
- **Pre-op policy is explicit.** The 30 bundled baseline questions remain
  enabled and recommended by default; administrators can mark individual
  questions required, and only unanswered required questions block the
  transition to intraoperative documentation. Draft saves remain allowed.
- **Finalization feedback is actionable.** Web and PWA map structured blocker
  responses to the specific missing pre-op or clinical section instead of
  showing a raw or generic failure.
- **Lifecycle timing is consistent.** ISO `startedAt` patches promote a case
  to `IN_PROGRESS`, and the pediatric submit/finalize regression uses the same
  timing payload as production. The long-delay E2E gate uses virtual time.

### Verification

- Shared Core classifier tests, API profile/status/finalization tests, Web
  Close Now Playwright coverage, PWA hook-boundary tests, and the complete
  pediatric submit-for-review/finalize E2E all remain biting regressions.
- Hospital EHR/FHIR overlays and the Hospital-owned pediatric lifecycle test
  remain part of the release validation set.

### Security

- **Patched Next.js in the vendored API and Web applications to 16.3.8.** The
  critical `GHSA-vcvr-r3jv-pc5j` `next/og` advisory is cleared by the shipped
  lockfiles; no audit exception is used.
- **Aligned exported-batch API provenance with the vendored API 9.13.7 release.**
  Hospital no longer reports the previous 9.13.6 API version.
- **Accepted the remaining PostgreSQL scan finding for this release.** Trivy
  reports unfixed HIGH `CVE-2026-103111` in `libpcre2-8-0` from the exact pinned
  Debian Bookworm candidate. No fixed version is available in the reviewed
  inputs, so the exact package/image finding is accepted for 1.4.20 only and
  expires on 2026-12-08. It must be re-reviewed before any carry-forward.

## [1.4.19] - 2026-09-30

Corrective candidate after the unpublished 1.4.18 candidate failed its image
vulnerability policy. No application code, database migration, or upstream
component version changed; this release carries the tested 1.4.18 tree.

### Security

- **Accepted the exact PostgreSQL finding that blocked the candidate.** Trivy
  reported unfixed HIGH `CVE-2026-84782` in `libssl3` and `openssl` from the
  pinned Debian bookworm snapshot. Both package-specific findings are accepted
  for this release only and expire on 2026-12-08; they require a fresh review
  before any later carry-forward.

## [1.4.18] - 2026-09-30

Vendors Core, API, web and PWA 9.13.5 as one coordinated clinical release;
the API promotion was performed last. Browser is 0.8.1. No database
migration; a pre-update backup is still required. CVE-2026-16742
(libsystemd0/libudev1, Debian bookworm, no fixed version) carried forward and
accepted again; its expiry is not extended.

### Security

- Coordinated upstream lockfile refreshes remove the fixable high-severity
  `brace-expansion` and `undici` advisories from the shipped application set.
- Corrected the Hospital API export provenance constants to identify the
  vendored API and Core trees as 9.13.5.

### Fixed

- **A pediatric imported case can be finalized.** Shared case-readiness
  validation now receives the authoritative `Case.clinicalMode` and evaluates
  imported pediatric demographics as pediatric even when the persisted pre-op
  row does not repeat the mode. The API forwards that mode on direct create,
  submit-for-review, manual finalize and automatic close.
- **EHR pediatric mode selection remains a real gate.** An imported pediatric
  age still requires the clinician to choose pediatric mode; once the case is
  completed, the same imported-shaped record can pass submit-for-review and
  finalization.
- **Finalization errors name the missing data.** The Web case summary maps an
  `incomplete_preop` demographics blocker to the actual age/sex/height/weight
  message instead of exposing a generic or raw reason code.

### Verification

- Biting Core, API and Web regressions cover a complete pediatric case whose
  pre-op row has `ageValue`/`ageUnit` but no row-level clinical mode.
- Authenticated Playwright covers pediatric mode decision, completion,
  submit-for-review and finalize with the production intraoperative timing
  payload in both the vendored Web and Hospital-owned regressions; Hospital
  EHR/FHIR tests cover the import review path and HAPI-shaped discovery/read
  behavior.
- The Hospital-owned Playwright config anchors the reused API and Web dev
  servers to the vendored app directories, so the independent regression can
  run after the full Web suite on CI.

## [1.4.17] - 2026-09-28

Hospital-only fix; Core, API, web and PWA stay 9.13.3. No database migration;
a pre-update backup is still required. CVE-2026-16742 (libsystemd0/libudev1,
Debian bookworm, no fixed version) carried forward and accepted again; its
expiry is not extended.

### Fixed

- **Asking the hospital again offers what was left.** A clinician who took
  some values from the hospital system, left the rest unticked and pressed
  „Провери отново“ was told „Болничната система няма данни за този пациент“.
  The appliance had offered the undecided items again, as designed; the phone
  and web import screens dropped any second offer of an import they had
  already accepted from (a guard against accepting twice before the case is
  saved, since 1.4.11). Only the accepted items are held back now, and the
  rest comes back unticked. When everything the hospital sent is already in
  the case or declined, the screen says that instead of "no data".

## [1.4.16] - 2026-09-28

1.4.15 was built but never published: 1.4.16 replaces it and carries
everything in its entry below.

Vendors Core, API, web and PWA 9.13.3. One additive database migration
(20260928120000_medication_concept_ids); a pre-update backup is required.
CVE-2026-16742 (libsystemd0/libudev1, Debian bookworm, no fixed version)
carried forward and accepted again; its expiry is not extended.

### Changed

- **Status reads as Bulgarian.** About 800 of its Bulgarian strings were
  reworded so they read as Bulgarian rather than as a translation, with one
  set of terms throughout (актуализация, резервно копие, импорт от БИС,
  лекар, ИТ отдел). The go-live page is „Пускане в работа“ and Site settings
  „Настройки на инсталацията“, in the operator docs too. Fixed: „Забране“ for
  Forbidden, three update-check messages cut off mid-sentence, and a resolved
  incident shown as „Разрешено“ (permitted).
- **One medication list, from the national register** (9.13.3). Home
  medications and allergies search NHIS CL009 (6,901 products) plus the 787
  products of LOSPOR's earlier BDA list that CL009 lacks: 7,688 in all, up
  from 3,659. The server, the phone offline and Status search the same list
  the same way, by name, INN or ATC code. ATC codes are checked against WHO
  ATC; the bundled OMOP numbers cover 1,414 ATC codes, up from 1,036, and no
  existing mapping changed.
- **The phone searches medications offline** (9.13.3), from the same list.
- **A combination medication exports as the combination** (9.13.3). It was
  mapped through its ATC code alone, whose Athena "Maps to" names one
  ingredient of some combinations: Co-Diovan (valsartan with
  hydrochlorothiazide) exported as valsartan. Following OMOP's convention it
  now takes its own RxNorm concept where one fits, otherwise one row per
  ingredient, and concept 0 where RxNorm names only some of its ingredients.
  6,412 of the list's 7,688 products export with a concept, up from 5,919.
  Cases saved before keep what they had.

### Fixed

- **Status can map a hospital medication code to any drug.** Its dropdown
  held the first 500 Drug rows alphabetically, and none at all on a site that
  never ran the terminology import. Each unmapped code now searches the whole
  list, results before suggestions, and the mapping creates the Drug row.
- **A national product code maps itself.** An EHR import that sends a CL009
  code gets that product with no Status mapping; an ATC code or a label maps
  when it names one product, the strength in the label choosing between
  strengths.
- **Retention no longer reports a failure for a day after a restart.** The
  first pass after a boot or an update often ran before the API was up, and
  the next attempt came a day later. An unreachable API is now retried in 5,
  15, then 60 minutes; a purge the API refused still waits the whole day.

## [1.4.15] - 2026-09-28

Vendors API, web and PWA 9.13.2 (Core stays 9.13.1). No database migration; a
pre-update backup is still required. CVE-2026-16742 (libsystemd0/libudev1,
Debian bookworm, no fixed version) carried forward and accepted again; its
expiry is not extended. Found on the 1.4.14 appliance test.

### Fixed

- **A planned change says when it is for** (9.13.2). On the phone the rate
  sheet reads "Propofol · в 14:35", the note after it "… — планирано за
  14:35", and the closed row "Планирана промяна · Propofol 10"; on the web
  the infusion menu and the rate dialog name the time.
- **A phone watching a case writes nothing** (9.13.2). Watching mode only
  blocked End case and the attention answers, so a phone that had not taken
  over still planned rate changes and added entries over the device holding
  the case. Every intraop write is refused until it takes over, as on the web.
- **Signing in on the phone keeps the account's language** (9.13.2). Every
  sign-in sent the language the login screen showed, which the server saves
  to the account, so the appliance's default language overwrote the
  clinician's. Only a language pressed on the login screen is sent now.
- **The hospital web stays within its component budgets, and CI checks
  them.** The 1.4.14 lab-import fix grew two files past their budgets because
  no CI step ran the app budget checks; `verify:provenance` now includes
  `verify:component-budgets` for the API, web and PWA.

## [1.4.14] - 2026-09-28

Vendors Core, API, web and PWA 9.13.1. No database migration; a pre-update
backup is still required, as for every release that changes how the chart is
written. CVE-2026-16742 (libsystemd0/libudev1, Debian bookworm, no fixed
version) carried forward and accepted again; its expiry is not extended.

### Added

- **Plan a change on what is already running** (9.13.1). A later row of a
  live case shows, dashed, what will still be running there; choosing it
  opens that item's usual sheet or menu dated to that row, so a rate change
  for 15:55 is a planned change of the same infusion, not a second one. Web:
  infusions; PWA: infusions, fluids, agents and the gas.

### Fixed

- **Intraoperative labs from the hospital system are recorded only once the
  case has them.** The PWA started the save without waiting and counted a
  queued, refused or failed write as saved; the web only marked the form
  changed. The import was recorded as accepted at once either way, so a
  refused or lost save left it read as accepted and the next press said
  there was nothing new. Both now save at once and record the decision only
  when the save landed or is queued.
- **The web's "Labs from the hospital system" button never showed** in 1.4.13:
  the page did not pass the case to the intraop form. It does now, with the
  case's AI consent for the lab scan (9.13.1 fixes the same wiring upstream).
- **The import review in the clinician's language** (9.13.1). Codes the
  hospital sends read as words ("Мъж", "Години", "Да", "Локално"), and a
  result is dated by its local day as dd.MM.yyyy, not by its UTC day.
- **An ended case reopened later** (9.13.1, PWA). The header shows how long
  the case lasted; the chart stops at the case end instead of opening among
  hundreds of empty rows.
- **Resume and autofilled vitals on the server's clock** (9.13.1, PWA).
- **A delete that changes nothing leaves the intraop revision alone** (9.13.1,
  API), so other screens no longer meet a needless conflict.
- **After an install, the Status page stops offering the release now
  running.** A successful activation re-reads the recorded update answer
  against what is installed (`check-for-update.sh --after-install`, no
  registry query): a download that is now installed or older is dropped,
  and the time the registry was last asked is kept.

## [1.4.13] - 2026-09-28

Vendors Core, API, web and PWA 9.13.0 (9.12.3 folded in). One database
migration: `20260927120000_case_event_made_at`, a nullable column; a
pre-update backup is required, as for every release that changes the chart.

### Added

- **Intraoperative labs from the hospital system.** The labs view on the web
  and the PWA has a "Labs from the hospital system" button. It asks the
  hospital system again, using the case's own patient number (the screen
  never has it), and offers only results drawn since the case started: the
  preoperative review already offered the earlier ones. The usual review
  applies: the newest draw of each test is ticked, up to three earlier ones
  are kept collapsed, and a result without a draw time is not offered.
  Accepted results are added to the intraoperative labs at the times they
  were drawn. New route: `GET /v1/cases/{id}/ehr-import/intraop-labs`.
- **Planned, given and saved, the same on every screen (9.13.0).** Anything
  entered for a later time, rate and gas changes included, is drawn as planned
  and left out of every total until its time comes. A stop entered ahead of
  its time is asked about when the time comes (stopped / still running),
  above the chart and at End case; a case cannot be finalised with one open.
  Every chart item says whether it has reached the server, refusals are
  listed with what and why, and changes are sent in the order they were made.
  An entry changed on two screens keeps the change made last. "Now" is the
  server's time.
- **Infusion totals on the patient's own weights (9.12.3).** Per-kg drugs on
  ideal or actual weight as the hospital's drug library sets, recorded when
  the infusion starts; per-m² drugs on body surface area; real running time;
  mg and mcg together. The PWA reads the library from the appliance, with the
  offline bundle as fallback. The phone, web and printout agree.
- **The printed record in Bulgarian**, with every time, the footer date
  included, in the case's own time zone.

### Fixed

- The EHR import review shows readable field names on the web and the PWA,
  not raw field keys.
- The review sheet no longer opens by itself with nothing ticked ("Add
  selected (0)"); it stays one press away.
- The PWA intraop screen no longer stops on opening a case, and an entry
  deleted while it was being sent no longer comes back (9.13.0).

## [1.4.12] - 2026-09-27

1.4.11 was built but never published: its publication was cancelled because
it hid imported items from a patient's later cases. 1.4.12 replaces it and
carries everything below.

Vendors lospor-api and PWA 9.12.2. Web and Core stay 9.12.1; Browser stays 0.8.0.

### Fixed

- **A hospital-system import is offered once, and adds each item once.**
  Accepting an import on a new case creates the case, and the new case asked
  again straight away. The appliance still offered the items just accepted
  (it only skipped values the saved case already held, and the phone saves
  them a moment later), so the same review opened a second time and accepting
  it added every diagnosis, medication and lab again. The web and PWA no
  longer reopen an import accepted on the same screen. Items stay on offer
  to the patient's other cases: an import belongs to the patient, and a
  later case (a return to theatre) is offered the same allergies,
  medications and diagnoses.
- **The automatic end records the end time and the duration.** An
  automatically ended case had no end time or anaesthesia duration in the
  case list, the research copy or the OMOP export.
- **"This case was ended automatically" is said once** on the PWA, not once
  for each of the loads the screen starts together.

## [1.4.10] - 2026-09-26

Vendors lospor-api, web and PWA 9.12.1. Core stays 9.12.1; Browser stays 0.8.0.

### Fixed

- **The web intraoperative page no longer saves over and over.** On the
  appliance an open case could flip between the preoperative and
  intraoperative steps about every 80 ms: the step in the address was written
  while the case was still loading, and each change reloaded it, so the
  revision and the audit log grew by several entries a second. The address
  now waits for the load, and autosave no longer sends the vitals and drugs
  list read off the chart.
- **A screen watching another screen's edit writes nothing.** The web page
  said changes would not be saved but still autosaved, and could write chart
  entries and autofilled vitals. It is now read-only until editing is taken
  over.
- **An ended case can be resumed after it is reopened**, on the web and the
  PWA: for what is left of the 30 minutes after the saved end, and at any time
  after the automatic end at 48 hours, which says to resume the case if it is
  still running. On the PWA a reopened ended case looked still running and
  End case moved the saved end; it now shows as ended.
- A case with only a typed start time can be charted on the web again; the
  web duration counts from the real start; a chart entry the server refuses
  is said so and taken off the chart.
- The PWA sign-in no longer flashes "The sign-in configuration could not be
  verified" before the appliance has answered.
- The chart journal and automatic-end logs use the upstream fixed codes.

## [1.4.9] - 2026-09-26

Vendors lospor-core 9.12.1 and lospor-api, web and PWA 9.12.0. Browser stays 0.8.0.

### Changed

- The intraoperative chart has one source: the saved event log. On the web,
  every chart edit becomes events and is checked against the same timeline
  rules as the PWA and the API. The API refuses rule breaks with a clear
  message, such as a stop before its start, a vital in the future, or an
  entry outside the case. The whole-timetable save is retired: PUT on the
  events list returns 410, and a case save carrying a timetable returns 400.
- The chart is read at "now". Running items end in the current column.
  Entries placed after now are planned and shown as markers, including
  planned stops. Dropping a bar's end grip sets where it stops.
- Several anaesthetic agents can run at once. Switching agents asks whether
  to stop the running one.
- Vitals autofill fills at most the last 30 minutes, never the future or past
  the end. It pauses after 60 minutes with no entry and asks whether the case
  is still running. Autofilled rows are tagged.
- End case lists the entries after the end time, and each must be marked as
  happened or not before finalising. Resume offers to remove the stops that
  End case made.
- Premedication doses are set per route. Every adult range starts at 0, and
  the paediatric intranasal dexmedetomidine cap is 100 µg. Ranitidine is
  retired.
- The PWA has a full light theme that matches the web, including the
  intraoperative screens.

### Added

- A forgotten case ends automatically. This happens when it started 48 hours
  ago, nothing has been saved for 48 hours, and no screen is open on it. It
  ends at its last recorded entry, and the apps show that it was ended
  automatically. Resume takes the end back. On the appliance, the worker's
  five-minute sweep does this (migration `20260926120000_intraop_auto_ended`).
- Lab draws are listed with the intraoperative labs.

## [1.4.8] - 2026-09-25

### Added

- Status can now administer the preoperative assessment. Administrators switch
  bundled questions on or off, mark switched-on questions required, and set
  their order by dragging or with keyboard-accessible up and down buttons. A
  read-only preview shows the form in use. Every change needs the
  administrator password and a reason, and is audited.
- The clinician forms (web and PWA, tabbed and scrolled layouts) now follow the
  profile. A switched-on question appears as a compact yes/no row in the form
  section it belongs to, in the administrator's order, with follow-up
  questions only under a Yes, a required marker, per-section progress and
  suggestions from imported records to accept or reject. A switched-off
  baseline control is hidden, and a risk score that needs a switched-off
  answer says it is not available instead of understating the risk.
- LOSPOR Browser 0.8.0: coded pickers replace free-text filters, new filters
  for a preoperative answer, drugs given during the operation and data
  accepted from the hospital system, and the case page shows medications,
  preoperative answers and quality warnings.

### Changed

- One bundled catalogue and one appliance profile, changed in place. The
  catalogue follows the Hospital release (1.4.8). On a new installation the
  30 baseline questions are on, the 45 additional questions are off, and none
  is required. Profile versions, case pinning and adoption are removed
  (migration `20260924120000_preop_single_profile_answers`).
- Switching a question on or off applies to every case from its next load.
  A case in progress starts asking a question switched on and stops asking one
  switched off; answers already given are kept and exported. Required
  questions are checked when a clinician continues to intraop, never on a
  draft save.
- The answer rows are the research record for every catalogue question. Each
  question carries its OMOP concept in the catalogue (0 where no standard
  concept says what the question asks), and OMOP export reads the answer rows
  only, which ends the double export of baseline answers.
- Answer and suggestion rows of a finalized case are refused by the database,
  and suggestion writes take the case lock.
- Upstream: API/Web/Mobile 9.11.5, Core 9.11.4, Browser 0.8.0.

### Fixed

- Accepting a suggestion from the hospital record, then saving anything else
  on the form, turned it into the clinician's own answer and dropped the link
  to the record; for unintentional weight loss that link is what stops OMOP
  exporting the condition twice. Accepted suggestions now keep their source
  (API 9.11.5).
- On the PWA, "Non-smoker (auto)" was ticked for an unanswered smoking
  question; the Apfel score did not count it. It is now ticked only for an
  answered No. The background sync no longer replays a local draft over the
  case whose preoperative form is open, where an older draft could land after
  a newer save (Mobile 9.11.5).
- Submitting a case already finalised elsewhere said "could not be submitted,
  try again when online"; web and PWA now say it is finalised and open it.
- A background save could put back a value the clinician had already
  changed. The save after an edit and the periodic background sync could send
  the same queued change twice; the late copy was retried on the newer
  revision and overwrote the edit saved in between, while the screen kept
  showing the new value. On the web the duplicate showed a conflict nobody had
  caused. Each case section now has one sender at a time, and an edit queued
  during a save is kept and sent after it (Core 9.11.4).
- The PWA intraoperative form re-sent the whole airway section unchanged every
  time it opened, and both premedication lists every time the Premedication
  tab was left. Both now save only on a real change. Urine output and blood
  loss saved only on leaving their tab, so a figure could be lost if the form
  was left another way; they now save shortly after entry (Mobile 9.11.4).
- Reopening a case on the phone could erase its preoperative diagnosis and
  procedure: the screen autosaved its blank defaults before the case had
  loaded. A reopened case is now never autosaved until its stored copy is in
  the form (Mobile 9.11.3).
- The first preoperative save on a database without a profile, or after a
  catalogue upgrade, could outlive the save transaction on a slow or remote
  database, and then every save failed. The profile is created and upgraded
  in a handful of statements, in a transaction of its own before the
  clinician's save (API 9.11.1 and 9.11.2).
- Preoperative autosave stayed on "Saved locally - syncs when online" after an
  import from the hospital system. The appliance had no preoperative profile,
  so every save was refused with a 400 that both clients treated as offline,
  and each later save was merged into the refused one. The profile is now
  provisioned with the catalogue, a refused save is shown as refused, and a
  refused answer is shown beside its field.
- An unanswered toggle is no longer refused, a partial autosave no longer
  clears stored answers, and a case created with its preoperative assessment
  already filled in now writes its answer rows.
- A suggestion from an imported record is offered only on an unanswered
  question, so accepting it can no longer overwrite the clinician's answer.
- The Status reorder script is served as a file, so the page's content
  security policy no longer blocks it.

### Tests

- The institution-flow end-to-end test failed now and then: it signed the
  moved clinician in again within the same second as the approval, and a
  session issued in that second counts as older than the move. It now waits
  for the next second.
- The preoperative query-count test emptied the catalogue and profile for real
  while other PostgreSQL suites shared the database. It now measures inside a
  rolled-back transaction.

## [1.4.7] - 2026-09-23

### Changed

- Imported medication codings are now resolved at the API import boundary from
  the local Drug catalogue and bundled RxNorm/ATC concepts when one product is
  identified uniquely. Raw HIS vocabulary, code, and display remain attached
  to the proposal.
- Ingredient-level or ambiguous medication matches remain in Status with local
  candidates instead of selecting an arbitrary brand or strength. Status
  mappings remain forward-only and do not rewrite accepted or frozen cases.
- Medication CodeableConcepts prefer an ATC or RxNorm coding when a FHIR
  resource carries several codings, while unknown and NHIS product codes remain
  reviewable under their original identity.
- Added the appliance-wide, definition-driven preoperative assessment contract:
  immutable bundled catalog, versioned published profiles, relational answers,
  case pinning/adoption, deterministic suggestions, audit events, and shared
  web/PWA/Status administration metadata.
- Relational preoperative answers are now authoritative for OMOP and research
  export. YES/NO use concepts 4188539/4188540; A2 uses a LOSPOR source key;
  positive A3 exports condition concept 40491502; optional unanswered questions
  produce no OMOP row.
- The serverless repositories remain the source/demo layer for this feature;
  this Hospital tree carries the shared contract through the normal upstream
  release-and-vendoring train. Upstream tags are published before the Hospital
  tree is vendored, and Hospital candidate publication remains a separate
  tag-driven step.

## [1.4.6] - 2026-09-23

### Changed

- **EHR clinical import is extended for the coordinated upstream train.** The
  appliance now vendors API 9.10.6, Web/PWA 9.10.6, Browser 0.7.4 and Core
  9.10.3, including the vital-sign and medication-code mapping contracts used
  by the Status review workflow. Unresolved source values remain reviewable;
  clinician airway and risk assignments remain manual.
- **Mobile and Browser dependency gates are remediated.** PWA pins the patched
  Metro line and image-size resolution; Browser carries Next.js 16.3.6 and
  Sharp 0.35.4. Their release audits are clean for high and critical findings.
- **Release provenance and risk acceptance are stamped for 1.4.6.** The
  remaining unfixed PostgreSQL base findings are explicitly accepted through
  2026-12-08 under the existing reachability rationale.

### Documentation

- The release validation notes now describe the 1.4.6 upstream pins and the
  required local verification sequence before the Hospital tag is created.

## [1.4.5] - 2026-09-22

1.4.4 fixed the extraction bug that broke agent-driven updates, and then could
not be installed by an agent-driven update, because the hop that carries a fix
is run by the release being replaced. Trying it anyway produced a second
interrupted activation, and that is where these were found: not in the failure
itself, which was already understood, but in everything that was supposed to
recover from it.

### The fix for the update path can now arrive through the update path

`apply-prepared-release.sh` resolves its root from its own location, so an
update has always been driven by the release being replaced. Any defect in the
activation path was therefore unfixable by the release that fixed it: the fix
shipped, and then sat unused while the installed copy repeated the failure on
the very hop meant to carry it in. 1.4.0 introduced the extraction bug, 1.4.3
carried it, and 1.4.4 shipped the fix that 1.4.3 then declined to run.

Activation now runs the candidate's own driver. The trust boundary does not
move -- the candidate's `update.sh` already runs as root as part of activation,
so "a verified archive implies trusted code" was already the rule. The
installed, trusted verifier authenticates the archive against the signed lock
before anything is extracted, the archive's path-safety checks are made before
that, and the candidate's driver verifies the archive again before using it.

The end-to-end suite exercised this without noticing, because its fixture kits
did not contain an activation driver at all -- something no real deployment
archive can be missing, since a release has to be able to activate itself.

### The pre-update backup could not be restored

A pre-update backup is taken by the candidate's own `update.sh`, so everything
in scope already names the incoming release while the database being dumped is
still exactly what the installed release left. The manifest was stamped with
the candidate.

Both of its consumers then rejected it. `restore.sh` refuses any backup whose
manifest names a release newer than the appliance it is being restored onto,
and `recover-release-activation.sh` requires the manifest to name the release
the activation journal recorded as prior. So the safety net for every
`backup-required` release was unrestorable in the one situation it exists for,
and this is the third reason the appliance could not be recovered by hand.

`backup-now.sh` takes `--release` for the manifest stamp only -- never for which
images run -- and `update.sh` passes the release the database is actually on.

### An interrupted update could not be recovered at all

`recover-release-activation.sh verify-and-clear` required a completed restore
journalled as `mode=emergency`. `restore-backup.sh` writes `mode=temporary`,
`mode=drill` or `mode=in-place`, and has no fourth mode. No code path could
produce the token the gate demanded.

So a `backup-required` release that failed after its pre-update backup was
taken locked the appliance permanently: `resume-rollback` refuses such a
release by design, and `verify-and-clear` could not be satisfied by any action
an operator could take. The only ways out were a hypervisor snapshot or
deleting the lock by hand, which the documentation tells you never to do.

The gate now names the mode the restore tool actually writes. Its test used to
grep this same script for the literal `mode=emergency` -- asserting that the
string it was reading existed, which is true for any value -- and now checks
that the mode the gate demands is one `restore-backup.sh` can journal.

And it could not pass its own precondition. `verify-and-clear` runs `doctor.sh`
as its last check before removing the lock, so it necessarily runs doctor while
the lock is still there -- and doctor refuses outright when an activation lock
exists, because that is exactly what it is for. The clear required a healthy
appliance, and the appliance was unhealthy precisely because of the lock the
clear was about to remove. Recovery now tells doctor it is the one asking, and
doctor's fixture in the recovery suite fails if it ever stops.

`verify-and-clear` also no longer demands a restore for a candidate that
shipped no migration. It already accepted that a lock with no recorded backup
proves nothing was mutated; the same is true when both release trees declare
the same newest migration, each declaration authenticated by its own release
lock. The prior-state snapshot then carries the clear on its own, because there
is no database change for a restore to recover. Where the two declarations
disagree, the restore proof is still required.

### A release that changed no schema still demanded a database restore

`backup-required` means "going back from here needs a database restore". It is
asserted and never proved: `verify-rollback-compatibility.sh` short-circuits on
it and asks for no evidence, while `service-compatible` must ship a
digest-matched proof. The heavier claim is the cheaper one to make, so it gets
carried forward conservatively and stops meaning anything.

Taken at face value it turned every pre-commit failure into emergency-restore-
only recovery. 1.4.4 ships no migration at all -- its activation logged "No
pending migrations to apply" -- and still demanded one when it failed on a file
permission.

Activation now compares the newest migration each release declares. Both
declarations are authenticated by their own release lock, so when they agree
nothing can have been applied, the database is exactly as it was, and the
ordinary automatic rollback runs instead.

### The activation no longer depends on its caller's umask

1.4.4 wrapped the extraction in `umask 022`. Everything else the activation
creates for someone else to read -- including the runtime request and state
directories Status writes as uid 1001 -- still inherited the agent's `077`. The
script now sets its own umask once; its private artefacts already set and
restore their own, so nothing was relying on the owner-only default.

The guard behind this was textual, and the behaviour it guards is
counter-intuitive: as root, `tar` restores the archive's recorded modes and
ignores umask entirely, so `--no-same-permissions` is what makes the umask
apply at all -- the flag without a umask reset is strictly worse than no flag,
which is how 1.4.3 shipped. There is now a real extraction under `umask 077`,
with a control that fails if `tar` ever stops behaving this way and leaves the
guard passing vacuously.

### The agent stopped its own heartbeat while it worked

The agent is a single loop, and a prepare or an apply blocks it. Status treats
a maintenance projection older than ten minutes as a dead agent and withdraws
every browser control that needs one -- including the controls for the update
in progress. A prepare downloads and verifies the whole release, so on a slow
link it can outrun that threshold and make the console report the agent as
stopped precisely while it is doing what was asked. The heartbeat now continues
for the duration of both operations.

## [1.4.4] - 2026-09-21

Everything here was found by using 1.4.3 on a real appliance against a real
FHIR server: updating to it, importing a patient, and importing the same
patient again an hour later.

### Updating from the status page could not finish

The first update ever driven by the agent rather than by an operator at the
console failed four minutes in, after pulling every image and running the
migrations, and left the site on the previous release with an activation lock
it could not clear.

`tar --no-same-permissions` applies the calling process's umask to everything
it extracts, and the update agent runs with `UMask=0077`. The release tree
landed root-only, and the first of the eleven scripts compose.yaml bind-mounts
into a container running as another user could not be opened. An operator's
shell carries umask 022 and never saw it; only the agent, which is the online
path, does.

This is the 1.4.0 failure exactly. It was fixed then in the installer and
guarded by a test that only ever looked at the installer, so the same bug sat
in the activation path until something came through it. The guard now checks
both.

### A failed update would not say why

The activation writes everything it did to a root-only log, which is right --
it carries paths, digests and image identities -- but nothing named that file
or quoted a line of it. Status said an update "stopped part way", and both
console commands said the phase and the versions. Finding the actual reason
took reading the source. The tail now reaches the agent's journal, and
`recover ... inspect` prints it.

### A second case could not ask about the same patient

Importing a patient onto one case and then opening another an hour later
answered "the hospital system holds nothing for this patient". It held the
same data as before: the pull matched the first case's import, which was by
then reviewed, and "nothing staged" was reported as "nothing held". Each case
now stages its own import and keeps its own decisions. A repeated delivery is
still deduplicated.

### Asking the hospital needed answers the hospital was going to give

The lookup hung off a saved case, and a case cannot be saved without an age, a
height and a weight -- so a clinician had to fill in three fields they were
about to be told. Typing a record number and pressing the button is now the
whole interaction; the case is created when the import is accepted.

### A number could only ever be an ИЗ №

The API has accepted ЕГН lookups since the adapter existed and the site policy
has permitted them, but no client ever offered the choice, so an ЕГН was looked
up as a record number and found nothing. Where the site permits it, the
clinician can now say which a number is.

### An imported sex was quietly left behind

A case with no sex recorded holds `UNKNOWN`, which counted as a value the
clinician had chosen -- so the hospital's answer was a conflict with it, and
conflicts are never preselected. Accepting an import brought in everything
except the fields nobody had a value for. Fixed in core 9.10.2.

### A blocked age had no way out

An imported age belonging to the other clinical mode is refused, correctly:
switching mode clears the adult risk scores and every vital and withdraws AI
consent, which an import does not get to decide. The review row offers the
switch, and neither client had ever wired it up, so the control did nothing.

### Also

The fetch button no longer appears where the transport cannot be asked: a
watched folder and an HL7 feed are pushed, and only FHIR answers a question.
A release declaring `backup-required` must now say why, because that
declaration costs a site an emergency database restore and nothing else made
anyone justify it. The component size ratchet, shipped but never wired here,
now runs. Documentation gained where a failed activation writes its reason,
why the offline path is the route when updating itself is broken, and what a
hypervisor snapshot is and is not good for.

Built from api 9.10.5, web 9.10.5, pwa 9.10.5, core 9.10.2.

## [1.4.3] - 2026-09-20

Five defects found the same day 1.4.2 shipped, rehearsing the EHR/FHIR
adapter against a real server for the first time -- and, at your request,
the resulting redesign of how EHR, research, Central and external AI are
reached in Status. No schema change, so the compatibility row moves only
its version.

### A successful EHR setup made the whole control page unusable

Choosing FHIR transport and storing a credential before an endpoint is set
is the ordinary shape of the browser's own two-step form, and the API has
reported it as `capability: "ENDPOINT_NOT_CONFIGURED"` since Hospital 1.4.0.
Status's response validator checked that field against an allowlist that
never learned about it, and discarded the *entire* composed response the
moment it saw a value it did not recognise: Research grants, OMOP approvals
and everything else on Hospital controls went blank, not only EHR, and
stayed blank on every later reload, because the state does not clear
itself. An operator could not fix it through the page, because the page
would not render enough of itself to offer the form that would.

Reproduced live: setting FHIR transport and a static-bearer credential
against a real appliance, with no endpoint yet, put Hospital controls into
exactly this state.

### A new case said the phone's storage had failed

Opening a new case on the PWA showed "Storage error -- the draft was not
saved on this device" immediately, before anything had been typed, together
with an instruction to edit a marked field and no field marked. Entering an
age without a hospital patient number did the same.

Nothing was wrong with the device. A draft is anchored by the hospital
patient number, which is encrypted into its own protected store and never
written into the clinical values, so before a case exists on the server and
before a number is entered there is genuinely nothing to anchor a draft to
and the write is refused. The refusal returns the same `false` as a real
storage failure, and the screen reported the only cause it knew.

The requirement is deliberate and unchanged -- a case still needs its
hospital patient number. What changed is that autosave now asks whether
there is anything to save before trying, and stays silent when there is not.
The required-field validation still speaks at submit, where it can mark the
field it means.

### A save error that could never be taken back

The same banner was set when a draft write failed and never cleared when a
later one succeeded, so it stayed on screen over a form that was by then
saving on every keystroke. Combined with the above, a patient number that
had in fact been stored looked rejected. It is now cleared on success: the
message is state, not a log.

### Every preference a clinician set was refused by the API

Settings reported `400 /api/user` as the last API error, on this appliance
and on any other. Core's clinical preferences carry five entry units; the
API's patch schema listed four and is strict, so a client sending its whole
preferences object -- which always includes the fifth, cvp -- had the entire
request rejected rather than that one field ignored. No preference ever
reached the server, and the pending-changes flag never cleared, so it
retried and failed identically on every launch.

Fixed upstream in lospor-api 9.10.4 and vendored here. An unknown unit is
still refused.
### Hospital controls was eleven sections in one scroll

Research grants, OMOP approvals, three Central sections, guidance, external
AI, the national-identifier policy, EHR transport, the laboratory code map
and code-list addresses all lived on one page, so reaching EHR meant
scrolling past Central and everything else. Split into four tabs, the same
fix Maintenance got in 1.4.1 and for the same reason: real addresses under
`/status/control/<slug>` instead of one long page.

- **Clinical guidance** -- prospective calculation guidance, pediatric mode
- **EHR integration** -- national identifier (ЕГН) policy, EHR transport,
  the laboratory code map, code-list addresses
- **Research & Central** -- research grants, OMOP approvals, Central
  transport, Central clinical delivery, Central queues and batches
- **External AI** -- Mistral

The POST endpoints are unchanged; only where each form's page lives moved.
A submission now returns to the tab it came from, rather than to whichever
section happened to be first.

## [1.4.2] - 2026-09-20

Six defects, all found by installing 1.4.1 on a real appliance and updating it
rather than by reading the code. Two of them made an online update impossible,
one of those for every route including the console, so a site could reach
1.4.2 only through the offline path. A third left a successful update
reporting itself as interrupted for good, with no way out from either the
browser or the console.

In every case the suite passed while the real thing was broken, because the
fixture was friendlier than reality: a single-iteration agent run, a
hand-written token, a seven-asset release with no kit, a lock removed but
never re-polled. Each fix here carries a test that was checked to fail without
it.

No schema change, so the compatibility row moves only its version.

### Browser maintenance stopped ten minutes after the agent started

Status decides whether the host maintenance agent is alive by the age of
`maintenance-agent.v1.json`, and treats anything older than ten minutes as a
dead agent:

```js
const agentFresh = agent !== null && now() - Date.parse(agent.observedAt) <= 10 * 60_000
```

Every browser control that needs the agent is gated on that -- updates, site
settings, secrets escrow, backups, terminology -- through `mayManage` and
`mayPrepare`.

The projection was written correctly whenever an action ran, and once at
startup by `maintenance_reconcile_startup`. Nothing refreshed it while the
agent sat idle. So a healthy agent went stale ten minutes after it started and
stayed that way, and the status page reported "The host maintenance agent is
not working, so updates and Maintenance requests will not run." The browser
route worked for ten minutes per restart and then silently stopped.

The agent's poll loop already refreshed the terminology projection on the line
above; the maintenance one was simply missing from the same place. It is now
refreshed every poll.

Nothing else was affected. The console routes never consult this file, so
`prepare-verified-release.sh`, `apply-prepared-release.sh` and `losporctl`
worked throughout -- an appliance was always updatable by someone with a
console. What was lost was exactly the case the feature exists for: an
appliance on a hospital LAN, and an operator with a browser rather than SSH.

The test runs the real loop without `HOSPITAL_UPDATE_AGENT_ONESHOT`, so one
long-lived process has to refresh the projection more than once. A
single-iteration check cannot tell a startup-only write from a per-poll one,
which is why the rest of the suite passed while this was broken.

### The connected update check threw away every token the registry issued

`check-for-update.sh` reported "the registry returned no usable access token"
and recorded the available version as unknown, on an appliance whose network
was fine. The registry was fine too: HTTP 200, with a valid anonymous token.

GHCR's token is base64 and is padded, and the allowlist it was checked against
did not permit `=`:

```
^[A-Za-z0-9._~-]{16,4096}$
```

So the token was extracted correctly and then discarded. The padding is not
intermittent -- the encoded payload is `v1:<package>:<nonce>`, whose length is
stable -- so this check has never succeeded against GHCR for this repository.

The guard exists because the token is written into a curl config header, so
what must stay excluded is whitespace, quotes, backslashes and newlines.
Padding is now accepted at the end, and `+` and `/`, the remaining base64
characters, with it.

The suite passed throughout because its fixture token was hand-written,
`a-sufficiently-long-bearer-token`, which is neither base64 nor padded.

### No appliance could be updated online at all

`prepare-verified-release.sh` refused every release from 1.4.0 onwards:

```
published release asset list is missing, duplicated or contains an unexpected file
UPDATE_RELEASE_METADATA_INVALID
```

The unexpected file was ours. The release workflow publishes
`lospor-hospital-<version>-windows-kit.zip` and its `.sha256` beside the
installable assets, and `expected_asset_names` is a closed set that was never
told about them.

This was not specific to the browser route. Every path that resolves a
published GitHub release hit it, the console included, so the only way to
update an appliance was the offline path with a hand-assembled asset
directory. 1.3.3 predates the kit and is the last release the old check
accepts.

The kit is now tolerated when present rather than required: it is not in the
manifest, not covered by the lock, and releases without it are still valid. It
is deliberately left out of the returned order, so it is never downloaded.

The fixture had seven assets and no kit, which is why the suite was green
while no appliance could update.

### Settings you could not change became settings you could not see

Applying a change reported success, the health checks passed, and the page
then showed neither the update window nor the time zone that had just been
set. Nothing said the values were still there, so the only reading available
to the operator was that the save had not stuck. It had: the host was
publishing all four values correctly the whole time.

The settings section replaced the entire form with the reason it was
disabled, so a session that could not change the settings could not see them
either. `docs/status-monitor.md` already promised the opposite -- "a
password+MFA session can request these; a console-recovery session only
views" -- so this restores the documented behaviour rather than changing it.

That state is reached by an ordinary recovery session, and, until the
maintenance projection above was fixed, by every session more than ten
minutes after an agent restart: exactly when someone who has just applied an
update comes back to look.

The values are now listed read-only with the reason beneath them, blanks
reading "Not set" rather than vanishing.

### A successful update reported itself as interrupted, permanently

The agent writes NEEDS_OPERATOR with UPDATE_ACTIVATION_LOCK_PRESENT into its
durable transition while the activation lock exists, which is correct while
activation is running. Nothing wrote it back once activation finished and
removed the lock, so every later poll re-read the latch and re-published it.

On a real appliance after a clean 1.4.0 to 1.4.1 update: no
release-activation.lock anywhere, `current` pointing at 1.4.1,
installed-release.tsv and the activation history both written -- and
update-agent.v2.json still saying needs-operator, re-stamped thirty-five
minutes later.

Status withdrew the update controls, `doctor` exited 1 so `losporctl status`
and Go-live stayed blocked, and `losporctl update recover` -- the remedy both
of them name -- correctly answered that there was no journal to recover,
because there was no lock. A site would hit this on its first update with no
way out from either surface.

The arm that re-published it only ever runs where the lock does not exist, so
a latch claiming otherwise there is provably stale. Only that exact latch is
cleared, matched on both code and action.

### The recovery command talked over itself

`read_journal` names precisely which check failed -- no journal present,
malformed, unsupported field count -- and its caller added "The activation
journal failed strict validation" on top. An operator told that looks for a
corrupt journal; the common case is that there is no lock at all and nothing
is wrong. It now speaks only when `read_journal` did not.

### Also

The update window time zone is a searchable list of all 418 IANA zones rather
than a text box to spell one into, with Etc/UTC added because Intl offers no
Etc zone and Europe/London is GMT only in winter -- an update window set to it
moves by an hour for half the year. It stays an input with a datalist, so
blank is still valid and a zone the host holds that the list does not offer is
still typeable. Every offered zone already satisfied the validation this field
has always had, so nothing about what saves changed.

web is re-pinned 9.10.2 to 9.10.3 and browser 0.7.1 to 0.7.3. Both upstreams
moved for the PeriOp Laboratories mark the appliance had already refreshed in
1.4.1, so the bytes were identical and only the claimed versions were not.
browser's vendored tree already carried the 0.7.2 cohort-list fix; its pin had
never caught up.

## [1.4.1] - 2026-09-20

Six defects found by installing 1.4.0 on a real appliance rather than by
reading it, and a seventh caught by the release gates on the way out. Four of
them stopped an installation completing; one stopped an installed appliance
being administered at all. No schema change, so the compatibility row moves
only its version.

### Status could not write its own maintenance requests

`install-runtime-secrets.sh` gave `.data/update/requests` and
`.data/update/state` to `SIGNALS_UID:SIGNALS_GID`. That pair is 100:101 because
curl_user is uid 100 inside the worker image, which is right for `/signals` and
wrong for these: they belong to Status, whose image creates lospor as uid 1001.
Every write failed with EACCES.

That is not one broken screen. Everything routed through
`submitMaintenanceRequest` was dead: site settings, advanced settings, secrets
escrow, terminology, and release prepare and apply. Secrets escrow is a Go-live
requirement, so a hospital could not reach Go-live either.

Nine call sites ended `.catch(() => "failed")`, so the operator saw only "The
settings request could not be recorded." The reason now reaches the event list
as `STATUS_MAINTENANCE_REQUEST_WRITE_FAILED`, with the errno and path in facts.

### A clean install could not complete

The first-boot installer runs under `umask 077` because it handles the
administrator password and the TLS private key. `losporctl-install.sh` then
extracted the deployment archive with `--no-same-permissions`, which applies
that umask, so the payload arrived owner-only: 100644 became 0600.

compose.yaml bind-mounts eleven scripts out of that payload into containers
running as other users. A clean install therefore pulled all ten images,
migrated the database, passed the GIN statistics gate, and then died on the
first one it reached:

```
/bin/sh: 0: cannot open /usr/local/bin/create-status-probe.sh: Permission denied
```

Activation extracts the same archive under a normal umask, which is why only
the bootstrap path was affected and why nothing in testing saw it. The
extraction is now explicitly `umask 022`; the payload is a public signed
artifact and holds no secrets.

`script-executable-bits.test.sh`, which already existed for the 1.3.0 version
of this class, now also checks that the extraction is umask-guarded and that
every bind-mounted script exists.

### Readiness read the wrong .env, and --resume could never work

`readiness-check.sh` read `$root/.env`, where `$root` is the release tree.
Configuration lives in the appliance home, reached through the `.lospor-home`
symlink that seven other scripts already use. A bootstrap tree has no `.env`, so
every lookup returned empty, and an empty value is not a valid CIDR list:

```
FAIL HOSPITAL_RESEARCH_ALLOWED_CIDRS is not a safe exact network boundary
```

Nothing was wrong with the boundaries. They were unread, and reported as unsafe.
Because `--resume` runs readiness first, the documented recovery path could
never get past it.

### First boot raced the clock and sshd

The unit waited for the network but not for `time-sync.target`, so readiness
reached the clock check before systemd-timesyncd had confirmed anything. And
Ubuntu 24.04 socket-activates OpenSSH, so `ssh.service` reads inactive until the
first connection; the check now accepts `ssh.socket` and `sshd` as well. Both
failed the same install and both were true a minute later.

### Site settings refused blanks the host accepts, and asked for typed answers

`apply-site-config.sh` permits an empty update window, time zone and restart
policy, and a fresh install leaves all four unset — so a new appliance was in a
state its own settings form would not submit. Validation is atomic, so a wrong
guess discarded the whole form.

Every closed set was also a bare text box, including six whose accepted values
are one or two lowercase words. On a phone keyboard that capitalises the first
letter, "Bg", "Connected" and "Manual" are the natural inputs and all three were
refused. The label "Restart after Ubuntu updates (manual or window)" documented
the accepted set in prose because the control could not express it. Each field
already declared its `kind`; the renderer now reads it.

### Maintenance was one page of eight concerns

Site settings sat below backups, off-host copies, the server OS, escrow, the
support bundle and credential rotation. Each is now its own address under
`/status/maintenance/`, with sub-navigation. Real addresses, so they can be
linked and bookmarked and work without JavaScript. Every POST endpoint is
unchanged.

### Exported batches declared the wrong release

`manifest.versions.hospital` was still 1.4.0. It is the only provenance a
research batch carries once it reaches Central, and Central believes it rather
than checking it, so a 1.4.1 appliance would have attributed everything it
exported to the release before it with nothing downstream able to notice.

### Also

The PeriOp Laboratories mark on the legal documents is refreshed: 288x96 and
8 KB, replacing a 2724x2448 PNG of 161 KB that was rendered 24 pixels tall. The
horizontal lockup replaces the stacked one, which at that height was 24 pixels
wide and illegible.

## [1.4.0] - 2026-09-17

Installation and updates no longer need any GitHub or registry credential. The
repository, its releases and the ten GHCR images are public; what a site trusts
is still only the Ed25519 signature over the release lock.

1.4.0 is a fresh-install release: no hospital runs an earlier version, so there
is no upgrade path from 1.3.x.

Releases 1.0.0 to 1.3.2 were withdrawn on 15 September 2026, to make room for
the 1.4.0 runs: their GitHub Releases and GHCR image versions were deleted, and
so were the old CI candidate artifacts and build caches. Their git tags remain.
1.3.3 stays published as the last working release before 1.4.0.

### Added

- **Install from a Windows wizard, with nothing to type on the server.**
  `Install LOSPOR Hospital.cmd` starts `infra/host/hyperv/Install-LosporHospital.ps1`,
  which asks everything once, in English or Bulgarian:
  - **The VM:** the network switch from those that exist, and the sizes,
    prefilled at 8 cores, 24 GB and 400 GB.
  - **Access:** the server password and SSH key.
  - **The site:** both addresses, the hospital, and the certificate (a hospital
    `.pfx` or PEM files, Let's Encrypt, or local).
  - **The administrator.**

  It checks every answer before anything is created, including whether the
  `.pfx` covers both names and includes its root. Server Core gets the same
  questions as text. Ubuntu then installs, and a new first-boot service
  (`infra/host/autoinstall/lospor-firstboot.sh`) installs LOSPOR from those
  answers:
  - **Handling:** it deletes the password and certificate files from the disk
    first, turns a `.pfx` into `secrets/tls`, waits for DNS while showing the
    server's address, and runs the ordinary signature-verifying installer.
  - **Reporting:** progress goes to the wizard through Hyper-V's key-value
    exchange. The wizard ends with the Go-live address, or the reason and the
    command to run again.
  - **Offline:** release files beside the kit are copied to a disk the first
    boot installs from.

  `scripts/create-windows-kit.mjs` builds the deterministic
  `lospor-hospital-X.Y.Z-windows-kit.zip`. Adding it to the signed release lock
  and the published assets is still to do. The kit's VM defaults rise to 24 GB
  and 400 GB. `install-guided.sh` accepts the administrator password as a
  root-only file (`HOSPITAL_BOOTSTRAP_ADMIN_PASSWORD_FILE`), read once and
  removed.
- **Secrets escrow from Status.** **Maintenance → Secrets escrow** creates the
  escrow copy with one button: after the administrator password and a fresh
  authenticator code, Status generates the passphrase and shows it once, the
  host agent writes the same encrypted file `losporctl secrets escrow` writes
  and checks that it opens to the secrets in use, and Status offers it for 30
  minutes as a download to the administrator who asked, for a USB stick on their
  own computer. The download is reported to the host, which records the
  acknowledgement Go-live checks (`method=status-download`) and removes the
  copy. Safeguards: offered only while Status is limited to the IT management
  networks; the copy is readable by the Status user only on the host; at most
  three copies in 24 hours, counted by the host; every request and download is
  logged, and a download is noted on the overview for a week; not available to
  console-recovery sessions. Go-live's escrow step now links to it; the console
  command stays for sites without the agent.
- **Off-host copies made by LOSPOR are optional.** Many hospitals back up the
  whole VM (Hyper-V or Veeam backup), which carries LOSPOR's verified backups
  with it and which the appliance cannot see. Go-live shows the off-host copy as
  an optional step, doctor reports its absence as a note rather than CRITICAL,
  and the restore-drill sign-off accepts a Status restore drill, a drill from the
  off-host copy, or a restore of the VM backup.
- **The terminology package is optional.** The release carries the codes clinical
  use needs: ICD-10 with Bulgarian names, procedures, the drug list, English
  diagnosis synonyms and the research numbers for all of them. Go-live shows
  the Athena package as an optional step that neither blocks the verdict nor
  counts in progress; `doctor.sh --go-live` checks a package strictly only where
  one was imported, the rule restore pre-open already used. A package that was
  imported and then needs the operator still stops go-live. The bundled drug
  list research codes and English synonyms arrive with the next vendored
  `lospor-api`, whose `seed-icd10-from-bundle.ts` (already run by install and
  update) loads the synonyms; no install step changes.
- **Go-live is a journey, not only a checklist.** The Status Go-live page puts its
  thirteen required checks and sign-offs in order, in five stages, counts how many are
  done, and leads with **Next step**: why it matters, who owns it (the
  appliance, Hospital IT or the clinical lead), and a link to the Status page
  that does it or the console command for what Status deliberately cannot do.
  A password sign-in opens it while the appliance is installed but not yet
  approved. The verdict and what it requires are unchanged, and nothing new is
  stored, so it resumes from whatever the appliance reports.
- **`losporctl secrets escrow DIRECTORY` escrows the secrets in one step.** It
  writes `site.env`, `.env`, `advanced.env` and `secrets/` encrypted to a USB
  stick or share, refuses the server's own disk, decrypts the copy and requires
  it to match the files in use, then records the acknowledgement. The
  passphrase is generated and shown once, or given with `--passphrase-file`.
  Go-live, doctor and `losporctl status` point to it.
- **The terminology import form offers the package folders on the server.** The
  host probe publishes the names of the direct `reference-data/` folders that
  hold a `manifest.json` (`terminology-packages.v1.json`, names only, never
  links or file contents), and the form suggests them; a name can still be
  typed, and the host still verifies the package.

- **A failed first installation can be continued or discarded.** Running
  `losporctl-install.sh` again after an attempt that did not finish lists what
  it left (settings, secrets, an activation lock, containers, volumes, host
  services) and changes nothing. `--resume` continues with its settings and
  databases, without asking for the site settings again, and clears the
  activation lock through the release's own recovery. `--discard-unfinished`
  removes what the attempt left after a typed DISCARD (or `--yes`), keeping the
  verified downloads. Neither runs beside another installation or touches an
  installed appliance.
- **Hyper-V release gate.** `scripts/hyperv-install-gate.ps1` builds a VM with
  the host kit, checks it over SSH, optionally installs release media offline
  with `losporctl check` required to pass, times each step, and removes the VM.

- **Imported procedures arrive the way the pickers store them.** A КСМП-coded
  procedure is proposed as its crosswalked group, declared as vocabulary КСМП,
  with the ICD-10-PCS operations its crosswalk reached (up to 30) offered first
  for the clinician's exact choice. A КСМП code whose crosswalk reached a single
  operation is proposed as that operation directly only once a clinician has
  confirmed it is right: all 178 such codes were reviewed and 102 confirmed. The
  crosswalk is approximate, so the other 76 stay the group with that operation
  offered first. An ICD-10-PCS-coded procedure is proposed as
  that exact operation, keeping the hospital's address and wording. Both apply
  to FHIR and to the watched folder, and ICD-10-PCS is an answer on the Status
  code-list screen.
- **Code-list addresses in Status.** NHIS publishes no FHIR address for its
  code lists, so a hospital system may send ICD-10, КСМП procedures, CL013 or
  CL046 routes or CL024 lab tests under an address LOSPOR cannot recognise.
  **Hospital controls → Code-list addresses** lists each such address once a
  code arrives from it, with a sample code, and the operator says once which
  list it is (or that it is none of them); an address can also be entered from
  the vendor's documentation. The FHIR and folder imports then read those codes
  like a recognised address. No password, audited, and nothing waits on it.
- **`NOTICE.md`** names the owners of the reference data the appliance ships
  and imports: LOINC with its required copyright notice, ICD-10 and the NHIS
  nomenclatures, PRCCSR and ICD-10-PCS, КСМП and the GEM crosswalk, ATC, and
  the Athena and SNOMED CT terms each hospital accepts itself.
- **A release dossier, and GitHub build attestations.** Every release carries
  `release-dossier.json` inside its security evidence, so the signed lock
  covers it.
  - It records the build run, compatibility rule, image digests, vulnerability
    counts and exceptions with expiry dates, the digest of every report and
    SBOM, the artifacts and upstream versions.
  - The candidate writes and checks it; both publication jobs check it against
    the lock, the evidence files and the dispatched run.
  - The maintainer helper prints it, the installer shows it before installing,
    preparing an update refuses a mismatching one, and Status shows it on
    **Updates**.
  - The candidate also attests its release files with GitHub; publication and
    the helper require that attestation. It never replaces the signature.
- **Support bundle in Status.** **Maintenance → Support bundle** writes the
  same privacy-safe file as `losporctl support-bundle create` through the host
  agent and offers it as a download to password sessions. Operator transfer
  stays at the console.
- **`--json` on the reading `losporctl` commands.** `version`, `backup list`,
  `backup offhost state`, `config show`, `config advanced` and `host state`
  print one object for scripts and monitoring; commands that change the
  appliance refuse `--json`.
- **Imported diagnoses use LOSPOR's ICD-10.** A diagnosis or comorbidity arriving
  over FHIR or through the watched folder with an ICD-10 code LOSPOR holds
  (including the Bulgarian six-character codes, and systems naming NHIS CL011)
  is proposed exactly as the diagnosis picker records it: LOSPOR's label in the
  site language, both labels and the canonical code, with the hospital's wording
  kept beside it. Unknown codes, other vocabularies and free text import as
  sent.
- **Bulgarian codes on FHIR import.** A planned operation coded in КСМП (the
  Bulgarian ACHI-based procedure classification) is proposed as the LOSPOR
  procedure group it crosswalks to, with the hospital's code kept beside it;
  2,550 codes have a confident crosswalk (NCPHA КСМП–ICD-9-CM map, CMS GEM,
  AHRQ PRCCSR), and the rest arrive as the hospital labelled them. A medication
  route coded in NHIS CL013 or CL046 arrives as LOSPOR's route, including the new
  buccal and enteral (feeding tube) routes. Sex "other" is proposed as Other.
- **FHIR import tells comorbidities from diagnoses.** The import reads each
  condition's role from the admission (`Encounter.diagnosis.use`, FHIR
  diagnosis-role codes or NHIS CL076 keys). A condition named only as a
  comorbidity is proposed in the comorbidity list, one named only for billing
  is left out, and a condition without a role stays a diagnosis as before.
- **Network lists are set in Status after installation.** The guided installer
  no longer asks for them. As installed, Status answers every private network
  (password and MFA still required) and the Research Browser answers nobody;
  **Needs attention today** and a new **Go-live** check say so until Hospital IT sets
  both lists in **Maintenance → Site settings**, and that change turns the
  all-private-networks switch off. Status may turn the switch off, never on.
- **Credential rotation in Status.** **Maintenance → Credential rotation**
  runs the ordinary rotation (session key, worker tokens, Status tokens,
  database passwords) through the host agent after a written confirmation and
  the password. Patient-identity and encryption keys are never rotated. A
  console rotation already pending, an interrupted one, or an unproven rollback
  is left to the console.
- **Publishing takes three inputs instead of eight.** `publish-release.yml`
  accepts the candidate run ID, the maintainer's signature and the typed
  `PUBLISH hospital-X.Y.Z`. The version, run attempt and lock and signature
  digests are derived from the run and its bytes in both jobs, and must agree.
  - `scripts/publish-release.mjs prepare <run>` downloads and verifies the
    candidate and prints the exact signing command.
  - `scripts/publish-release.mjs publish <run>` verifies the signature against
    the committed public key, reads the Immutable Releases setting with the
    maintainer's login, asks for the confirmation and dispatches.
  - Signing still happens only on the offline machine.
- **Needs attention today.** The Status overview opens with a to-do list built
  from the checks Status already makes: what to do, how soon (now, today, soon,
  for information) and where. It covers:
  - services down, disk, certificate, clock, backups, off-host copies and
    escrowed secrets;
  - the host agent, retention and case closure, an available release;
  - Ubuntu updates and restarts, and a restore drill older than three months;
  - go-live items left, and advanced settings that differ from the defaults.
- **Ubuntu security updates in Status.** A privacy-safe `host-os` signal
  (counts, fixed words and times, never a package name) feeds a new overview
  row, a go-live check and **Maintenance → Server operating system (Ubuntu)**.
  - **Install security updates now** runs unattended-upgrades through the
    `lospor-host-os-maintenance@` unit inside the shared maintenance lock.
  - **Restart the server** is offered when Ubuntu asks for one, and always
    takes a verified backup first.
  - `HOSPITAL_HOST_REBOOT_POLICY=window` lets the appliance back up and restart
    itself in the update window when Ubuntu asks, at most once in 20 hours.
  - At the console: `losporctl host state | security-update | reboot | upgrade`.
    `upgrade` also updates Docker, which the nightly run never does because it
    restarts every clinical service.
- **Advanced settings.** Ten tuning values (backup schedule and retention,
  backup disk reserve, export retention and batch size, update check interval)
  can be changed in **Maintenance → Advanced settings**, in hours, days or GB,
  or with `losporctl config advanced`. Each has fixed limits that keep the
  backup policy intact. Changes live in an optional `advanced.env`, and are
  previewed, applied, checked and rolled back like site settings.
- **A first installation with nothing to type.** `losporctl-install.sh`
  replaces the 54-line verification block, the release-lock digest and the
  signing-key fingerprint an operator had to type. It carries the maintainer's
  release signing public key and, online, requires it to match the fingerprint
  published at `lospor.org/.well-known/lospor-release-key.txt`. The Cloudflare
  channel is independent of GitHub, and an unreachable or different fingerprint
  stops the install before any download. Offline, the maintainer's USB is the
  second channel. The script verifies the signature, the sidecar, the
  deployment archive and every archive entry, and refuses an existing
  installation. It replaces a bootstrap left by an interrupted attempt, pins the
  key, and starts the guided installer.
- The guided installer skips the digest prompt when a key is already pinned,
  verifying the lock's signature instead.
- **Installed vs. ready for clinical use.** A Status **Go-live** page combines
  what the appliance already observes into one checklist and one verdict:
  certificate, services, clock, backups, off-host copy, escrowed secrets,
  update route, and active terminology. It adds five sign-offs only a person can
  make: a restore drill (valid 92 days), network verification, stored MFA
  recovery codes, host patch policy, and clinical acceptance. Signing or
  withdrawing needs the administrator password and a note, and is logged with a
  pseudonymous operator reference. The verdict is recomputed on every view, and
  shows maintenance or recovery-required when a restore, terminology operation
  or interrupted activation is in the way. Installation now ends by saying the
  appliance is not yet approved and pointing to this page, instead of printing
  "Installation complete" twice.
- **Thirteen installer answers instead of twenty-six.** Guidance, external AI
  and its key, the support contact, e-mail sender, country, administrator
  contact e-mail and off-host hook are no longer asked. Each takes the safe
  default it always offered, and the AI key is added in Status, where it is
  sealed. The certificate-notice e-mail is asked only for a public certificate.
- **One file for hospital IT, with a preview and an automatic undo.** The
  59-line `.env` is split by owner:
  - `site.env` holds the eighteen settings a hospital changes: names,
    certificate mode, network lists, ports, sender, support contact and update
    window;
  - the root-only `secrets/appliance.env` holds everything generated;
  - `.env` is compiled from both and marked as generated.

  A secret typed into `site.env`, a site setting hidden among the secrets, a
  duplicate, or a stored Compose profile is refused before anything changes.
  `apply-site-config.sh --plan` validates every value, checks the result with
  Compose, and lists only what changes, never a secret. `--yes` keeps the
  running configuration, restarts only the services that need it, waits for
  them, and runs doctor. If doctor fails, it restores the previous
  configuration, keeps the rejected edit for review, and reports recovery
  required only if the restored configuration is unhealthy too. Existing
  appliances are split on first use, and a `site.env` missing after a rebuild
  from escrow is recovered from `.env`. `site.env.example` documents every
  setting.
- **`losporctl`, one console command.** Installation adds
  `/usr/local/bin/losporctl`, a fixed launcher for the active verified release.
  Families: `status`, `check`, `backup`, `support-bundle`, `update`, `config`,
  `accounts operator`, `secrets`. Each runs the appliance's existing script.
  - `status` grades the host observation in plain words, Bulgarian or English,
    and gives the next step for every problem. `--json` returns one fixed
    object.
  - `support-bundle create` writes a root-only file of allowlisted tokens:
    versions, states, times, service health and the doctor result. Anything
    that could carry a name, address, path or free text is redacted.
  - Changes that restart services (`config apply`, `update apply`,
    `update offline`, `secrets commit`, `secrets rollback`) say what will happen
    and ask for `yes`.
  - Everything except `help` and `version` needs `sudo` and says so.
- **Maintenance in Status.** A new **Maintenance** page runs three actions
  without a console: back up now, run a restore drill, and change site settings.
  Every action states what it needs, whether it interrupts service, whether a
  backup comes first, what cannot be undone, and what is checked afterwards.
  - **Restore drill.** `restore-backup.sh --drill` restores the newest backup
    into a temporary database, migrates and validates it, and removes the copy.
    Nobody types a confirmation, since nothing clinical changes. The last ten
    results stay on the page. `losporctl backup drill` uses the same mode.
  - **Site settings.** The network lists, support contact, e-mail sender,
    certificate notice e-mail, language, and update route, window and time zone
    can be changed here. The page previews the exact change, and applying it
    needs the password plus a confirmation bound to the session and that change.
    A Status network list that would exclude the operator's own computer is
    refused. Names, certificate, ports and the all-private-networks switch stay
    console-only.
  - **Host agent checks.** The root host agent checks every request again:
    proposal digest, settings contract, and which keys changed. It applies the
    change with `apply-site-config.sh`, refuses requests older than 15 minutes,
    and reports refused, busy, rolled-back and unrecoverable results
    separately.

- **Encrypted off-host copies to a network share or an SFTP server.**
  `offhost-copy.sh` runs on the host every 15 minutes, because the backup
  container has no route out of the appliance.
  - **Encryption and acknowledgement.** Each new verified backup is encrypted
    (AES-256 with an HMAC-SHA256 over its name, manifest digest and ciphertext;
    keys read from a generated, escrowed key file, never from a command line)
    and copied. It is then read back and compared, and only then acknowledged.
  - **Shares.** A share must be a real mount, so an unmounted share fails
    instead of filling the local disk.
  - **SFTP.** Key authentication only, with the server's host keys pinned at
    setup.
  - **Drill.** A drill fetches the newest copy, authenticates, decrypts and
    restores it into a temporary database, and records the result.
  - **Where it's available.** Set up, test and drill from Status
    **Maintenance** or `losporctl backup offhost`.
  - **Status reporting.** Status reports the copy as configured, and reports
    the secrets escrow as out of date until it covers the new key.
  - Proven on a test appliance against a real Samba share, an OpenSSH SFTP
    server and a mounted filesystem. A single changed byte at the destination
    fails authentication.

- **A prepared host in one step.** `infra/host/autoinstall/user-data` is an
  Ubuntu 24.04 autoinstall seed for Hyper-V, VMware or bare metal.
  - **What it installs.** Minimal server, SSH with keys only, Docker from
    Docker's repository with its key pinned by full fingerprint, the host
    commands the appliance needs, and automatic security updates.
  - **First login.** A console password that must be changed at first login,
    and an offer to start the signed installer.
  - **Hyper-V.** `infra/host/hyperv/New-LosporHospitalVm.ps1` (unsigned; run
    `Unblock-File` once) checks that the named switch exists and never creates
    one. It accepts only an Ubuntu ISO whose SHA-256 is compiled into it, builds
    the CIDATA seed disk with built-in Storage cmdlets, and creates a Generation
    2 Secure Boot VM that boots the installed system before the installer.
  - **Options.** `-WhatIf` and `-SeedOnly` change nothing and build only the
    seed, respectively.
  - **Encryption.** Full-disk encryption is optional (`-EncryptDisk`).
  - See `docs/host-preparation.md`.

- **A command each for addresses, certificate and ports.** These change the
  address everyone uses, so they stay at the console, now without editing
  files:
  - `sudo losporctl config addresses CLINICAL RESEARCH`;
  - `sudo losporctl config certificate local | acme EMAIL | operator FULLCHAIN KEY CA`;
  - `sudo losporctl config ports HTTPS STATUS`.

  Each changes only its own settings, shows the plan, asks for yes, and puts
  everything back if refused, declined or unhealthy. For the hospital's own
  certificate it installs the files and runs the full health check. A port
  change and its revert were proven on a running appliance.
- **Off-host copies can be turned off from Status**, and they refuse to run
  beside a custom off-host script plugged into the backup hook, so a backup is
  never copied by both.
- **A two-page quick start and an operations checklist** in Bulgarian and
  English.
  - `docs/quick-start.md` covers the host, the three ways to install, installed
    versus ready for clinical use, and every day after.
  - The operations guide's checklist says what to look at daily, weekly,
    monthly and quarterly, each line pointing to a Status page or a `losporctl`
    command.
  - The Hyper-V kit's defaults (16 GB, 8 processors, 256 GB) now meet the
    installer's readiness check.
- **The Hyper-V kit installs Ubuntu without a question.** Ubuntu's installer
  stopped at "Continue with autoinstall? (yes|no)" and waited silently for
  someone at the console. After verifying Canonical's ISO, the kit now writes a
  copy whose boot menu adds `autoinstall` (Windows' built-in IMAPI2 writer; the
  installer files are unchanged and Secure Boot still applies) and installs from
  it. `-ConfirmInstall`, or missing imaging components, uses Canonical's ISO and
  the installer asks once. The copy erases any machine that boots from it, so
  the kit prints the command to delete it with the installation media.

### Changed

- **The Hyper-V kit carries the installer and needs no shared password.** The
  VM gets `losporctl-install.sh` from the release folder the kit came in,
  checked on the VM against its SHA-256, so nothing is downloaded and run before
  verification. The console password is a one-time password made for each VM
  (hashed in the kit; only the hash reaches the seed disk), shown once, and not
  expired when an SSH key is given, so SSH works without a console visit. Ubuntu
  switches the VM off when it is installed; the kit then removes the seed disk
  and the ISO copy and starts the VM, and removes nothing unless Ubuntu marked
  the installation finished. The seed carries no password of its own and stops
  at once if one was never set.

- **Updates refresh the option lists and research links.** An update now
  re-seeds the option library, so a route or option added in a release (such as
  buccal and enteral) reaches installed sites, not only new installs. Install
  and every update also build the research links (LOSPOR code to OMOP concept)
  from the research numbers the release bundles and any imported terminology, so
  cases export standard concepts from the first day; a failed refresh on update
  keeps the previous links and says so without stopping the update.
- **The API no longer connects as the database superuser.** It runs as
  `lospor_app`, which can read and write application rows but cannot change the
  schema, write the migration history, create databases or roles, or connect to
  the maintenance databases. Migrations, backups, restores, terminology builds
  and operator tools keep the owner role.
  - A one-shot `db-app-role-init` reapplies the role's grants before the API on
    every Compose start, so they survive updates, restores and terminology
    swaps. Restores no longer carry a backup's grants.
  - The `database` rotation scope rotates both passwords.
  - Verified on a running appliance with doctor, a restore drill, and real
    `database` and `ordinary` rotations.
- **Verifying loaded images takes seconds instead of minutes.** Each check read
  every image back out with `docker image save` to find a few kilobytes of
  configuration; the 1.3.2 baseline install spent 311 of its 455 seconds doing
  that twice. The configuration digest is now read from the daemon's own store
  and bound to the tag: the image ID on the classic store, and a hash-checked
  descriptor → manifest (through an index when present) → configuration chain on
  the containerd store. The same check on the test VM went from 158 s to 2 s.
- **No credentials for connected installation or updates.**
  `provision-update-credentials.sh` and the `secrets/registry/` files are gone.
  Release metadata and assets are fetched anonymously, and images are pulled
  into an empty throwaway Docker configuration, so a pull can never silently
  depend on a login stored on the host. When GitHub's anonymous per-address
  allowance is spent, preparation reports `UPDATE_RELEASE_RATE_LIMITED` and the
  time to retry instead of a generic fetch failure.
- **Host observability signal v2.** `host-observability.v2.json` drops the two
  credential fields. Status replaces "Update supply credentials" with "Update
  supply route", showing connected and offline as valid routes and an unknown
  mode as an outage.
- The CI online-installation proofs now install with no registry credential,
  and the workflow contract refuses one being added back.

### Fixed

- **A first installation with the hospital's own certificate looked for it in
  the wrong place.** The guided installer's readiness check reads
  `secrets/tls` from the release it runs in, and the bootstrap release had only
  an empty placeholder there, so a certificate placed in the appliance home
  was reported missing. `losporctl-install.sh` now links the bootstrap
  release's `secrets` to the appliance home, as activation does for every
  release.
- **The secrets escrow acknowledgement was written where nothing read it.**
  `acknowledge-secrets-escrow.sh` wrote `.secrets-escrowed.v1` into the release
  directory it ran from, while the host probe that feeds Status and Go-live read
  it from the appliance home, and the next update replaced the release anyway.
  The escrow check could therefore never pass on an installed appliance. Both
  the acknowledgement script and the new escrow command now write it to the
  appliance home, and doctor reads it there.

- **Laboratory results left without their LOINC code and unit.** The table that
  gives each laboratory test its LOINC code, standard unit and catalogue range
  was filled only by a terminology import, so on a site without one every saved
  result reached the OMOP export and Central as `LAB:<test name>`, with no
  LOINC code and no unit. Install and every update now fill it from the
  release; it needs no licence decision.
- **The Hyper-V kit could not install Ubuntu.** Found installing a new VM with
  the kit: the autoinstall seed used `$KEY_FILE`, which Ubuntu's installer does
  not support, and it stopped with `KeyError: 'KEY_FILE'`. Docker's key is now
  moved to `/etc/apt/keyrings` after installation and named by `Signed-By` in
  the deb822 `docker.sources` the installer writes. A full kit install on
  Hyper-V now completes, and `apt-get update` verifies Docker's repository.
- **A 16 GB server failed the readiness check.** It required 16 GiB as Docker
  reports it, but a 16 GB VM reports about 15.6 GiB after the kernel's share,
  so every VM made with the Hyper-V kit's defaults was refused. The floor is
  now 15 GiB as reported, which only a 16 GB machine meets; verified on a kit VM.
- **The Hyper-V kit left its installation DVD attached.** Found by the first
  real runs of the Hyper-V release gate. Ubuntu ejects the disc as it switches
  off, and `Remove-VMDvdDrive` then fails with "cannot be found", so the kit
  stopped before removing the seed disk and the ISO copy. It now removes the
  drive through Hyper-V's WMI provider, which works whether the disc was ejected
  or not, and the manual fallback points to Hyper-V Manager. The same runs found
  the kit looking for `losporctl-install.sh` one folder too high. A gate run
  then passed end to end on Hyper-V (see
  `docs/evidence/hyperv-gate-host-2026-09-15.md`).
- **The install script refused every release published before 1.4.0** with
  "The release dossier does not describe the signed release", because such a
  release does not carry the dossier reader. It now installs them and says they
  have no dossier.
- **Every AI feature used a retired Mistral model.** The advisor defaulted to
  `open-mistral-7b` (retired March 2025) and the lab and monitor scans to
  `pixtral-12b-2409` (retired December 2025), and the appliance had no way to
  choose another, so AI failed as soon as a hospital added its key.
  - Each feature now uses a pinned, dated model: `mistral-small-2603` for the
    advisor and `mistral-large-2512` for images by default.
  - **AI models** in Hospital controls chooses from the release's list, with a
    reason, audited.
  - A model Mistral refuses answers `503 EXTERNAL_AI_MODEL_UNAVAILABLE` and
    shows in Status as an AI request failure with the reason
    `model-unavailable`, so a future retirement is fixed from Status.
- **EHR staging data was never deleted.** Imports carried a 14-day expiry that
  only hid them. The rows, their fields, and the kept processed and rejected
  files stayed forever, with identifiers and clinical content, often for
  patients who never got a case. The daily retention run now deletes them.
  - The window is 14 days, and Hospital controls can shorten it (1 to 14, held
    by a database constraint).
  - The inbox and outbox are never touched.
  - A failure shows in Status as `RETENTION_EHR_STAGING_REJECTED`.
- **Credential rotation could never commit on a real appliance.** Two checks
  that only ever ran outside test mode were broken:
  - **Old database passwords.** They were "proven rejected" over loopback,
    which the PostgreSQL image trusts without a password, so every `database`
    and `status-tokens` rotation saw the old password still working.
  - **Old worker and Status tokens.** The script that proves them rejected
    called `.catch` on an event emitter and threw before making a request, so
    every `workers` rotation failed too.

  Either way the documented `ordinary` rotation rolled itself back (safely)
  every time. The checks now use the service address and a script that runs, and
  on a running appliance a `database` and an `ordinary` rotation both
  committed and verified. Regression tests fail against the old code.
- **Internal API routes were reachable through the web app.** Caddy refused
  `/v1/internal/*`, but the web app rewrites `/api/*` to `/v1/*`, so
  `/api/internal/…` reached every internal endpoint. They still required their
  secret, but the network boundary was one prefix away. `/api/internal/*` now
  gets the same 404, including case, encoding, doubled-slash and `..` variants,
  verified on a running appliance.
- **The research network list protects the Research Browser website, not
  research data**, and the network, security and open-decision documents now
  say so. An account with a research grant reaches its permitted data through
  the API on the clinical address, protected by sign-in and per-grant
  authorisation. This is a decision recorded, not a code change.
- **A passed restore drill would have put the appliance in recovery.** The
  host monitor did not recognise a drill's journal, reported the restore state
  as invalid, and Status would have shown recovery required. Drill journals are
  now understood; a running drill is reported as in progress, a finished one as
  clear.
- **A changed update window never reached the update agent.** The agent read
  the window and time zone only from `/etc/lospor-hospital/update-agent.env`.
  That file is written once at installation, and the agent itself cannot rewrite
  it (`ProtectSystem=strict`). Changing the window in the appliance settings
  compiled correctly and the Status page showed the new hours, but updates still
  waited for the old ones. The agent now reads them from the appliance's
  compiled settings and restarts itself when they change.
- **Documented appliance commands could not run as printed.** Tried on an
  installed appliance as the documentation shows them:
  - `./scripts/doctor.sh` and `./scripts/appliance-operator.sh` failed on
    root-owned state with a misleading message;
  - `terminology-status.sh` and `rotate-operational-secrets.sh`, shown as
    `./scripts/…`, have no executable bit.

  Every operator command in the installation, operations, backup,
  network, secret-rotation, Status, terminology and update documents (both
  languages) now reads `sudo sh /opt/lospor-hospital/current/scripts/<name>.sh`.
  `docs-commands.test.mjs` holds every shell block to that form, checks that
  each named script exists, and checks that the Bulgarian and English documents
  give the same commands.
- **Operational secret rotation failed on every installed appliance.** It
  worked from the release directory, where `.env` is a symlink into the
  appliance home, so its protected-file check refused it. Past that check it
  would have taken the maintenance lock at `.data/runtime/io-mutation.lock`
  instead of the `.data/io-mutation.lock` that backup, install and update hold.
  Its tests only ever ran in a source checkout. Rotation now resolves the
  appliance home through the release's `.lospor-home` link for `.env`, secrets,
  its audit trail and the shared lock. A new test builds the installed-release
  layout and fails against the old code with the error the appliance showed.
- **Image verification accepted a changed configuration on the containerd
  image store.** `docker image save` omits the configuration blob there, so the
  check fell back to fetching a blob named by the digest the lock *expected*.
  Any such blob still in the content store matched, so a tag re-pointed at an
  image with identical layers but a different entrypoint, environment or user
  passed verification. Reproduced on Docker 29 with the 1.3.2 images. The check
  now follows only digests the tag itself leads to, and refuses on any gap.
- **The host monitoring check rejected every real signal.** The probe gained
  `keyEscrow` but `check-host-observability.py` never learned it, so on a real
  appliance the check always reported `HOST_OBSERVABILITY_INVALID` instead of
  host health. Both suites stayed green because each used its own fixture. The
  check now grades key escrow the way Status does, and the probe test feeds the
  probe's own output to the check.

## [1.3.3] - 2026-09-12

Three faults that stood between a verified release and a working first
installation, all of them only reachable by installing the way an ordinary
operator would. Nothing upstream changed: the vendored API, Web, PWA, Browser
and Core are the same reviewed versions 1.3.2 shipped.

### Fixed

- **The documented installation could not succeed as written.** Every launcher
  invocation in the installation and update documentation was shown without
  `sudo`, but an installation ends by writing and starting the appliance's
  systemd units, and `install-update-agent.sh` and `install-host-observability.sh`
  refuse to run as anyone but root. Followed literally, the install did not fail
  at the end with a clear message about privilege; it stopped partway on
  whichever root-owned path it reached first — the GHCR credentials it could not
  read, or the signing key it could not store — and reported that path instead.
  Every documented launcher is now shown with `sudo`, in both languages, with
  the reason stated once where the first installation is described. The same
  correction is carried into the serverless `self-hosting` page, which showed
  `./scripts/install.sh` bare.

- **Status rejected its whole control plane over a missing email.** Research
  accounts, grants and OMOP export requests each required a non-empty email
  string, and the view parser is all-or-nothing, so a single principal without
  one made `parseView` reject the entire payload. Hospital principals sign in
  with a username and their contact email is explicitly optional, so this was
  the ordinary case, not an edge one — and the rejected payload carries Central
  enrolment, transport configuration and certificates as well as research, which
  is why an appliance with an email-less administrator could not be configured
  for communication at all. Email is nullable end to end now: type, parser and
  rendering, with the address simply omitted where there is none.

- **A first installation stopped at the signing key and told the operator their
  release might be tampered with.** `provision-update-credentials.sh` claimed the
  shared `secrets/` parent for root at mode 0700, not just its own
  `secrets/registry`. The documented online order runs it as root and then runs
  `install-guided.sh` as the ordinary install user, which pins the release
  signing public key into that same shared directory — so the pin failed with a
  bare permission error. `pin-release-signing-key.sh` left with status 1 for
  that write failure, the same status it uses to refuse a key that does not
  match its fingerprint, and `install-guided.sh` reported every non-zero status
  as a mismatch. The operator saw "THE SIGNING KEY DOES NOT MATCH THE
  FINGERPRINT YOU ENTERED", with two identical fingerprints printed beneath it,
  and was told to stop and suspect the download. Credential provisioning now
  locks only `secrets/registry`, which is what actually protects a credential;
  an unwritable key store now exits 5 and says the fingerprint matched and the
  fault is local; and the installer only claims a mismatch for the status that
  means one. Covered by new cases in `release-signing.test.sh` and
  `provision-update-credentials.test.sh`, both of which fail against the prior
  behaviour. Only reachable as a non-root operator, which is why earlier
  all-as-root testing never saw it.

## [1.3.2] - 2026-09-09

### Fixed

- Isolated the insecure clinician-support URL guided-installer test from the
  successful installation immediately before it, so the Linux appliance gate
  cannot inherit a generated `.env` and bypass its first-install assertion.
- Updated Next.js to 16.3.3, Sharp to 0.35.4, and transitive js-yaml to 4.3.2
  across the affected applications for the critical/high advisories published
  in GitHub's advisory feed on 2026-09-08.
- Migrated the three affected Web internal navigations to Next's router so the
  upgraded strict release lint remains warning-free.
- Supplied the API image's builder-only typecheck with the Status event parser
  used by its cross-service contract test, without adding Status source to the
  deployed API image.
- Supplied the Web image's builder-only typecheck with the root upstream
  provenance manifest used by its client-version contract test, without adding
  that manifest to the deployed Web image.
- Recorded explicit, expiring 1.3.2 risk acceptances for all three HIGH CVE
  findings in the ten candidate images. The two Debian systemd-library
  findings remain scoped to PostgreSQL, and the newly reported grpc finding is
  scoped to the source-built Caddy image. The exceptional allowance for that
  fixable HIGH is restricted to 1.3.2; unlisted findings and every later
  release remain fail-closed, and CRITICAL findings cannot be excepted.

- A first installation no longer rejects an optional blank clinical contact
  email. Status and the clinical database now reconcile the appliance operator
  through their existing monotonic credential generation; contact email is
  neither login identity nor cross-store state.
- The update-agent installer accepts its canonical loop as the readable shell
  program that systemd invokes through `/bin/sh`, instead of requiring an
  executable bit the release archive does not carry.
- Guided offline installation now defaults future update supply to offline
  before readiness runs, while preserving an explicit independent update
  supply choice.
- Guided installation resolves the pinned signing key and final `.env`
  through the canonical appliance home, preventing a repeated fingerprint
  prompt and malformed `https:///` completion links after activation.
- The Status Updates page now retains the installed appliance version when no
  update-agent signal exists, including deliberate console-only operation.
- Bulgarian Status now translates automatic case closure and installation
  secrets escrow component names.
- Caddy's deliberately short-lived local-test leaf certificates no longer
  trigger the public/operator 30-day expiry incident; actual expiry remains a
  failure.
- PWA animations retain the native driver on iOS and Android but disable it on
  web, removing React Native Web's unsupported-driver warning.
- Node-based appliance image builds now retry transient npm registry fetches
  with bounded backoff instead of abandoning an otherwise valid candidate on
  the first short network interruption.

### Tests

- Added generation-only operator-state contracts, installer update-supply
  coverage, canonical completion fixtures, update-loop readability assertions,
  Status version fallback tests, Bulgarian component rendering tests, local
  certificate policy coverage, and a PWA web animation-driver boundary test.
- Added a synthetic Central contract guard that keeps recoverable checkpoint
  disagreements explicitly retryable.

## [1.3.1] - 2026-09-08

### Fixed

- **A genuine first installation could never complete.** `scripts/host-observability-probe.sh`
  and `scripts/install-update-agent.sh` were committed without their executable bit, which
  `git archive` (and therefore every deployment archive built from it, 1.3.0 included) packages
  faithfully. `install-host-observability.sh` and `install-update-agent.sh` each refuse to install
  their systemd unit unless the release's own copy of the script they manage is executable, so
  every real first install — online or offline — failed at the very last step of activation, well
  after every container was healthy and the database was fully migrated and seeded, and was then
  correctly and safely rolled back. An update onto an already-installed appliance was unaffected,
  because `current` already pointed at a working prior release throughout. Both files are now
  committed executable, and `scripts/script-executable-bits.test.sh` (wired into
  `test:installer-contracts`) checks their committed git mode directly so this cannot silently
  regress again.

## [1.3.0] - 2026-09-08

Imports core 9.9.2 and api/web/pwa 9.9.5, and closes the gap that made
automatic case closure an appliance-only feature in fact as well as in name.

### Added

- **Automatic case closure now runs here.** The route has existed all along and
  the hosted deployment ran it from Vercel Cron, which a hospital box does not
  have — so nothing on an appliance ever called it. A case closed only if a
  clinician happened to have it open when its thirty-minute review window ran
  out, and one nobody returned to stayed open indefinitely. The delivery worker
  now calls `/v1/internal/close-expired-cases` every five minutes on its own
  clock (`HOSPITAL_CASE_CLOSE_INTERVAL_SECONDS`, default 300), the same shape
  retention uses and for the same reason: a thirty-minute window wants a cadence
  in minutes, not the daily one and not the sixty-second delivery one.

  Upstream deliberately no longer schedules it at all — Vercel charges for
  sub-daily cron schedules and rejects the whole deployment without them, which
  had frozen the published API at 9.8.0 for four releases — so reading
  lospor-api now suggests the feature is unscheduled everywhere. The
  `delivery.case-close-sweep-scheduled` overlay rule exists so that impression
  cannot quietly become true here: a vendor pass that drops the call, or a
  tidy-up that removes it as dead because upstream has no equivalent, fails the
  gate instead of shipping an appliance where finished cases never close.

- **A Status component for it.** *Automatic case closure* reads as an outage
  when no sweep has succeeded for an hour — against a thirty-minute window a
  sweep that last ran an hour ago is already failing at its job — and as
  unknown, never as healthy, when none has ever been recorded. The way the
  original defect survived is that nothing observed it.

### Fixed

- **Five administrative actions did not work at all.** The audit privacy guard
  rejects any detail key ending in `reason`, and the transactional audit writer
  runs inside the caller's transaction — so passing an operator's justification
  rolled the whole act back with it. Suspending an account, reactivating it,
  restoring it, changing an administrator's authority and selecting an
  institution's clinical ruleset all failed silently. Two further records, the
  PII block and the maintenance seed refusal, used the non-throwing writer and
  so were discarded rather than breaking the request.

- **A crashed delivery worker stranded an EHR message permanently.** Claiming
  set the status to SENDING while the next claim looked only for PENDING, so the
  lease expiry the design relied on could never apply. Expired leases are now
  reclaimed, and completing a delivery requires the worker that holds the lease
  so a returning worker cannot finish one somebody else has taken over.

- **A refusal could cross the New Year onto a different patient.** ИЗ № restarts
  each January, so last year's number and this year's are different admissions,
  but the rejection history spanned both — silently withholding an item from a
  clinician who had never seen it. Year-scoped identifiers now consult only
  their own scope; ЕГН, which is issued once for life, still spans.

- **Heads of department could not scan a colleague's case.** The lab-image and
  monitor-scan routes read the owner's institution but not the case's own, which
  is the field the access check actually compares.

- **The web app acknowledged an offline save before it was committed.** Browser
  storage resolved when the write request succeeded rather than when its
  transaction committed, so a transaction that failed at commit left the
  clinician told their edit was stored.

### Added

- **A governed home for administrative explanations.** Six acts require a
  written justification and none of them kept it. The audit trail is the wrong
  place — it deliberately refuses operator free text — so the explanation is now
  stored alongside it and the audit row records that one exists.


- **The review countdown could start on a case that could never be closed.**
  Submitting for review gated on the recovery score and disposition alone,
  while finalization requires the five preoperative sections, an intraoperative
  record with both times and a technique, and the postop. A case with a
  four-field preop and no intraoperative record at all could enter
  `AWAITING_REVIEW` and promise a closure that could not happen.

- **Those cases then wedged closure for everyone.** The sweep takes the
  twenty-five oldest cases awaiting review, oldest first, and a refused case
  kept its timestamp — so it was re-selected on every run for ever. Twenty-five
  of them at the head of the queue meant the twenty-sixth was never examined:
  one ward's unfinished paperwork could stop automatic closure for the whole
  hospital, silently. A refusal now defers the case with a growing backoff,
  capped at a day, cleared when it is resubmitted.

- **A failed submission looked exactly like a successful one** on both the web
  and phone clients, which advanced to a summary saying the case was finished
  while it sat in `IN_PROGRESS` with no countdown running.

- **A case inside its closure window was labelled "Awaiting postop"** on the web
  dashboard — the state it had just left, on the one status that is
  time-critical — and the phone's *Awaiting Postop* tab counted cases the list
  beneath it did not show.

- **Allocation readiness had two definitions that disagreed in both
  directions**, so the same case read as ready to schedule on one client and
  not the other. There is one now, in core.

- **The runtime secrets contract test pinned the previous secret list
  verbatim**, so `ehr-transport-seal-key` joining it read as a regression rather
  than the deliberate addition it was.

- **The PWA served with no Content-Security-Policy at all.** `infra/nginx/pwa.conf`
  never set one; nothing else on the appliance did either, since Caddy only adds
  a narrow `frame-ancestors` on top of what the upstream service sends. This
  branch never having been vendored through CI before is what surfaced it: the
  suite that tests the deployed policy could not even start, because the script
  serving it for that suite read a `vercel.json` this appliance correctly does
  not have. Both the production config and the test harness now carry the same
  policy `lospor-mobile` currently deploys, so they cannot drift from each other
  again.

- **The privacy page could have started naming Supabase and Vercel as
  sub-processors on a hospital's own installation.** Found while sweeping for
  more of the defect above: the appliance's page is a complete rewrite —
  institution as controller, data kept on the local server — but nothing
  protected that rewrite from being replaced by upstream's one-line component
  on a future vendor pass. It is guarded now.

## [1.2.3] - 2026-08-31

Findings from exercising the published 1.2.1 and 1.2.2 releases end to end on a
real host: an online first install, a registry-independent offline first
install, a genuine 1.2.1 to 1.2.2 update, and a forced activation failure.
This release also imports lospor-api 9.5.0, which carries a redaction defect
fix that affects research exports whether or not external AI is ever enabled.

### Fixed

- **Lab report scanning would have been broken in this release, and consent for
  it was never actually checked.** The first candidate vendored `apps/api` at
  9.5.0, which had made per-case AI consent a required *request field*, while
  the web and phone clients stayed at 9.4.0 and went on sending the old body —
  so every scan would have returned 403. Every gate passed, because nothing
  compared the three vendored versions to each other and the AI routes cannot
  run in CI without a provider credential.

  Fixing the clients to send the flag would have restored the feature and left
  the deeper problem: the server was taking the caller's word for consent, so
  any authenticated caller could assert consent the clinical record did not
  contain. This route sends a photograph of a lab printout, which carries the
  patient's name and EGN in its header and cannot be redacted.

  Upstream 9.6.0 moves the route under the case — `POST
  /v1/cases/{id}/ai/read-labs` — where the server reads `preop.aiOptIn` from
  the record and ignores anything the client claims, exactly as the monitor
  scanner has always done. Both image routes now match. A report cannot be
  scanned into a case that does not exist yet: the client saves first, which is
  the only honest order, since an unsaved draft has no recorded consent to read.
  The appliance keeps its sealed-policy gate in front of all this, so deployment
  permission and per-case consent remain two separate keys.

- **Bulgarian clinical text was being removed from OMOP research exports.** The
  free-text redactor's name pattern carried the explicit range `Ѐ-ӿ` in its
  uppercase-first-letter position. That range is the whole Cyrillic block,
  lowercase а-я included, so any two adjacent Cyrillic words matched the
  two-names pattern and were replaced wholesale: `остър апендицит` left as
  `[REDACTED]`, while the equivalent lowercase Latin text was untouched. The
  pattern now uses the Unicode `\p{Lu}` property, which already covers Cyrillic
  capitals correctly.

  This was not confined to the AI features. `redactExportRow` is called on three
  of its four export paths with no options, and free text is included by
  default, so an ordinarily configured appliance corrupted its own research
  exports with external AI switched off and no credential installed. Coded
  vocabulary fields -- diagnosis, planned procedure, allergy detail, current
  medications, drug names and event labels -- now skip the two-capitalised-words
  guess entirely, which cannot distinguish a disease from a patient. Every
  structural check is retained: EGN, long numbers, dates and email addresses are
  redacted as before, and genuine clinician prose keeps the name guess on.

- **The two image-scanning AI routes could be used on a case whose AI opt-in was
  unticked, and recorded nothing when they succeeded.** Both send a photograph
  -- a laboratory report or a monitor screen -- to an external provider. No text
  redaction is possible on an image and none is attempted, so they are the
  highest-exposure AI actions in the product, yet they were reachable without
  the per-case consent that gates the advice routes, while the consent text
  beside that tickbox promises no names or free text ever leave. The monitor
  scanner now reads consent from the database and ignores any client-supplied
  value, the laboratory scanner requires it in the request, and both write an
  audit row on success. Consent is checked after the size guard, so an oversized
  image is still rejected as oversized rather than reported as a consent
  problem. Deployment permission and per-case consent remain separate questions:
  the sealed-credential policy continues to decide whether this appliance may
  reach a provider at all.

- **A rejected AI request pushed its own rate-limit window forward.** The burst
  check recorded a timestamp unconditionally, so a client retrying faster than
  the cooldown refreshed the very timestamp it was being measured against and
  could never escape. Only a request that is actually served now starts a new
  cooldown.

- **The monitor scanner returned whatever the model wrote in a numeric field.**
  Plausibility bounds only nulled values that were numerically out of range, and
  a non-number fails every comparison silently, so `{"systolic": "not visible"}`
  was neither below 20 nor above 300 and reached the client as a string in a
  vitals field. Anything that is not a finite number is now discarded. The route
  also gained the request timeout the other two AI routes always had, and its
  vision model is pinned rather than floating on `-latest`.

- **Backup manifests could claim a release the appliance was not running.** The
  backup service and `infra/postgres/backup-once.sh` pinned version literals at
  `1.2.1` while the repository shipped 1.2.2, and those values are written into
  every backup manifest as `toolVersion` and `hospitalRelease`. A service
  started without the launcher exporting `HOSPITAL_RELEASE` therefore stamped a
  wrong version into provenance metadata nobody re-reads until an audit or a
  restore. They now fall back to `source`, matching what the rest of the tree
  already uses to mean "not a published release".

- **`doctor.sh` reported that no database backup existed, on every appliance,
  however many verified backups it held.** Inside a release root `backups` is a
  symlink to the appliance home's directory, created by
  `activate-verified-release.sh`, and the discovery used `find backups`, which
  does not follow a symlinked starting point. Three consequences, all observed
  on a live appliance holding real backups: the operator was told
  `Warning: no completed database backup exists yet.` indefinitely;
  `backup_verify_object` never ran at all, so doctor's authenticated
  verification of the newest recovery object was dead code in production and a
  corrupt backup could not have been detected by it; and the reassurance line
  naming the verified local copy never printed, leaving the bare off-host
  `CRITICAL` — precisely the reading the comment beside it exists to prevent,
  since an operator sees "no backup acknowledged" and goes hunting for a broken
  backup that is in fact complete. The search now follows the symlink. Verified
  against a running appliance: the same appliance that reported no backup now
  reports `Latest authenticated recovery object verified` and
  `The local backup is complete and verified (<timestamp>)`, and the
  verification container genuinely runs.

### Changed

- **The vendored API, web app and phone app must now be the same upstream
  version.** They are released upstream as one set and share request contracts,
  so vendoring one without the others is how this release nearly shipped a
  broken lab scanner. `verify:version-defaults` compares the three pins and
  fails if they diverge; core is deliberately excluded, because it has its own
  cadence and `verify:upstream` already ties it down from the other side by
  requiring every app lock to record the vendored core's version.

- **Version metadata that is stamped into provenance can no longer drift
  silently.** `verify:version-defaults` runs inside `verify:provenance`, so it
  reaches CI and the local mirror. The appliance release and backup tool version
  must never carry a semver literal, and the exchange contract and data
  dictionary versions must equal the version recorded in
  `UPSTREAM_VERSIONS.json` -- so bumping the contract without updating Compose
  now fails a gate instead of a hospital's backup manifest. The host-side path
  already resolved these correctly from `package.json`, which is why the Compose
  defaults were easy to miss.

- **Every pinned external action now runs on Node 24.** `docker/login-action`
  (v3.7.0) and `docker/setup-buildx-action` (v3.12.0) were the last two on the
  deprecated Node 20 runtime and the exact source of the recurring CI
  deprecation warning; both were bumped to their current v4 releases, whose
  `action.yml` declares `using: 'node24'`. Pins remain full 40-character commit
  SHAs with readable version comments, as `assertPinnedExternalActions`
  requires. `actions/checkout`, `actions/setup-node` and
  `actions/upload-artifact` were already on Node 24 and are unchanged. Cosmetic
  today, blocking whenever GitHub retires the Node 20 runner.

### Testing

- **`scripts/doctor-restore-preopen.test.sh` was never executed by anything.**
  It was referenced by no npm script, no workflow and no other script, so
  `doctor.sh` — the health gate for applying a release *and* for verifying a
  rollback afterwards — had no automated coverage at all. That is why the
  backup-discovery defect above shipped unnoticed. It is now wired into
  `test:installer-contracts`, which CI runs, and it passes unchanged.
- Added `scripts/doctor-backup-discovery.test.sh`, which reproduces the real
  symlink layout, asserts that a symlinked backups directory is genuinely
  invisible to `find` without `-L` (so the guarantee being protected stays
  explicit), and binds the discovery expression in `doctor.sh` to that
  guarantee.
- **Five more test files were reachable from nothing at all** — no npm script,
  no workflow, no other script. All five pass; they were simply never wired in,
  so everything they cover was unverified on every commit. Now registered in
  the suites CI already runs:
  - `scripts/update-pipeline-e2e.test.mjs` (18 assertions, the most serious
    gap) drives the shipped `prepare-verified-release.sh` and
    `apply-prepared-release.sh` against a synthesized publication. It is the
    only thing that proves a **forged release stops before the appliance has
    changed** — a lock swapped after publication, a lock tampered with after
    signing, a signature from an untrusted key, a mutable tag substituted for a
    pinned digest, and a downgrade below the installed release — plus that an
    apply refuses stale or mismatched prepared state and refuses to start while
    an activation lock or a running backup owns the appliance. Its own header
    notes that neither the contract test nor the stubbed agent test can answer
    these questions. Added to `test:update-pipeline`.
  - `scripts/tls-certificate-check.test.sh` (6) — CA rejection, client-only EKU
    rejection, and the 30-day validity floor. Added to
    `test:installer-contracts`.
  - `scripts/network-boundaries.test.py` (4) — added to
    `test:installer-contracts`.
  - `scripts/terminology-db-lib.test.sh` — added to `test:terminology-status`.
  - `scripts/inspect-release-assets.test.mjs` — added to
    `test:release-artifacts`.

  `apps/web/scripts/crossapp-ci-contract.test.mjs` is deliberately *not*
  registered here: it is vendored from `lospor-app`, resolves a workflow path
  relative to that repository root, and is already run and passing upstream via
  `check:crossapp-ci`.

## [1.2.2] - 2026-08-29

Findings from the first real 1.2.1 installation and a cross-repository audit.
Every item was re-verified against the code before being acted on; three audit
findings did not survive that check and two described working, deliberate
behaviour, so they are recorded here as rejected rather than silently fixed.

### Fixed

- **A clinician correcting a pediatric case to adult could be trapped in a
  permanent "saved locally" draft while the server was reachable.** Selecting
  Adult cleared the pediatric `ageValue`/`ageUnit` with `undefined`, which is
  dropped from the patch entirely rather than sent as a clear. The server
  therefore kept the precise pediatric age it already held, that age continued
  to outrank the submitted adult age, and it refused the write with
  `PEDIATRIC_MODE_REQUIRED` every time. The outbox could not recover: its
  conflict-retry path only self-heals when the server supplies a fresh revision,
  which a domain refusal does not carry, so the patch was re-stored and the
  autosave manager relabelled the deterministic rejection as "queued — waiting
  for connection". The clear is now an explicit null that reaches the server,
  the age fields accept null so that clear cannot be coerced into age 0, and
  `PEDIATRIC_MODE_REQUIRED`, `ADULT_MODE_REQUIRED`, `PEDIATRIC_AGE_REQUIRED`
  and `INVALID_PEDIATRIC_AGE` are now visible validation blockers that are
  never replayed or described as an offline save. Availability gates
  (`PEDIATRIC_MODE_DISABLED`, `PEDIATRIC_CLIENT_UPDATE_REQUIRED`) stay
  retryable, because they stop being true without the clinician changing
  anything. The under-18 boundary itself is unchanged: a genuine 13-year-old
  still cannot be recorded as adult. Web and PWA alike, and the mode action now
  names where it will take you instead of reading as an offer to override the
  warning it sits beside.

- **These refusals no longer tell a clinician that the patient's age contains
  identifying information.** Both clients routed any unrecognised blocked-save
  reason through the personal-data wording.

- **The clinical address is usable on a phone again.** With the web app and the
  PWA on one hostname, a phone opening the clinical root was redirected to the
  clinical root: the redirect was built from the configured PWA origin alone
  and discarded its `/app` path, so the browser bounced until it gave up. The
  configured path is now preserved, `/cases` and `/dashboard` serve the
  responsive web app on a phone rather than being redirect targets at all, and
  a redirect whose destination equals the incoming URL is refused outright, so
  this class of loop cannot be reintroduced by configuration.

- **A rejected administrator password during installation now says so.** The
  credential pipeline validated mid-pipe, and a shell pipeline reports only its
  last command's status — the supported host's `/bin/sh` is dash, which has no
  `pipefail`. A password refused by the policy check therefore did not stop the
  install on its own account: the run continued and failed later on truncated
  input, and that unrelated downstream error was what the operator had to
  diagnose.

- **Doctor no longer reads as though a completed backup had failed.** The local
  backup was verified correctly; the CRITICAL beneath it is about off-host
  replication and always was. It now states the verified local backup and its
  timestamp first, then what is actually missing. The go-live gate is unchanged
  — a copy that exists only on the appliance does not survive the appliance.

- **Offline hospitals get the same guided installation as connected ones.** The
  guided installer always finished through the connected launcher, so a site
  with no network was documented straight into the lower-level offline script
  and never saw the Bulgarian-first welcome, digest confirmation, signing-key
  pinning or readiness report. It now asks where the images should come from,
  defaults to whatever the media supports without ever choosing silently, and
  fails closed either way rather than falling back to a source the operator did
  not agree to. Both launchers already verified the same lock digest and
  signature before either was chosen; that is unchanged.

- **Operator documentation no longer prints commands that cannot run.**
  `rotate-operational-secrets.sh`, `sign-release-lock.sh` and `test-install.sh`
  were shown as `./script.sh` while carrying mode 0644.

### Changed

- **Status has one persistent header across all five administrator pages.**
  Navigation was previously a paragraph of links at the bottom of the dashboard
  plus a lone "Back to status" on each child page, and every page rebuilt its
  own brand, language switcher and sign-out. Destinations now come from a single
  registry that also decides which of them a console recovery session is
  offered — it is shown only what it can actually open, rather than links that
  would certainly refuse it. Hiding a link remains navigation, not
  authorization: every route still enforces its own check. The header is
  server-rendered with no client JavaScript and no change to the strict CSP,
  and a contract test now fails if a new authenticated page is added without an
  explicit decision about whether it belongs there.

### Documentation

- The release-validation guide described the completed client-localization
  import as still pending and Hospital 1.2 publication as blocked; it now
  states the ready-state contract and what a future pin change must re-prove.
- The account-provisioning guide described already-applied identity, legal and
  username migrations as staged future work, and instructed engineering to stop
  writing `User.approvedAt` — the opposite of the actual contract, in which the
  Hospital overlay deliberately restores that column after the shared migration
  drops it, because this deployment has no email-verification gate.
- The public Getting Started guide said institution was optional at
  registration, where it is required.
- The PostgreSQL integration-test README listed four suites; ten exist, two of
  them behind a second flag.
- Both corrections are mirrored in the Bulgarian companions.

### Rejected after verification

- **Central withdrawal authority follows the clinician who finalized a case,
  not its creator.** Reported as a defect; it is deliberate, documented in the
  code, and asserted by a test titled "the clinician who finalised a case holds
  its Central authority, its creator does not". Withdrawing retracts an
  attestation, so it belongs to whoever made it.
- **Medication dose guidance prose is intended.** Its removal was reported as
  outstanding; a regression test requires it to remain visible.
- **Doctor's backup verification and the operator scripts' file modes are
  correct as they stand**; only the wording and the documented commands needed
  changing, above.

## [1.2.1] - 2026-08-28

### Fixed

- **The publication proof now uses the same appliance privilege boundary as the
  successful candidate proof.** Version 1.2.0 was deliberately left
  unpublished after the publication runner invoked the clean-install harness
  without sudo -E: services started, but the installer could not write its
  root-owned update-agent installation state and rollback then emitted a
  secondary missing-configuration error. Both connected and offline
  publication proofs now run the installer harness as root, and the workflow
  contract rejects either path if that requirement is removed. The immutable
  hospital-1.2.0 tag remains historical; this corrected train starts at
  hospital-1.2.1.

- **The PWA's offline case draft and reconnect sync now work at all for a web
  session.** A signed-in web session authenticates through an HttpOnly cookie
  and carries no JS-readable bearer token, but identity resolution for the PWA
  went through three places that each still tried to decode one anyway --
  `getAuthenticatedIdentity()`, sign-in's own bootstrap check, and the header
  builder's account-match guard on outgoing writes. All three silently
  resolved to "nobody," every time, for every PWA web user. Server-side
  autosave for an already-created case never needed local identity, so this
  was invisible online; every identity-gated *local* affordance was
  structurally broken underneath it: a new case created while offline could
  never actually save to the device (the UI claimed "Saved locally" and lied),
  and a case that did get created there would fail to sync back to the server
  once reconnected. Identity now comes from the same session the server
  already trusts, checked directly rather than decoded from a token that never
  existed for this platform, and the sign-in/administrator-MFA paths now
  require it before ever reporting "signed in." Reconnecting no longer waits
  out a fixed background interval to notice: becoming ready to sync, and the
  browser's own connectivity event, both prompt an immediate attempt. The
  identity check is bounded by a timeout so a stalled request can no longer
  hang app startup or a clinical write, and a genuine connectivity failure
  there is no longer reported to the clinician as if a different account had
  signed in.

- **Hospital accounts now use explicit usernames, not email identity.** Guided
  installation requires a first clinical-administrator username; Status
  provisions Member, HOD, and research-only accounts with the same exact
  3–64-character ASCII rules. Spelling/case is preserved while login,
  uniqueness, and durable reservation are case-insensitive. Optional contact
  email never becomes a login or recovery fallback. Activation is independent
  of email verification, the old clinical-admin password/Admin creation route
  is closed, and a username remains reserved until final anonymization.

- **Calculated-guidance readiness now comes from one exact database truth.**
  Hospital runtime, pediatric runtime, capabilities, the private control plane,
  Status, and the installer report now require the selected published PLATFORM
  preset to match the bundled adult/pediatric v2 identity, version, validated
  rule keys, exact rule/profile counts, and persistence-normalized content and
  source-reference SHA-256. Policy is reported separately: a default-Yes or
  later-enabled checkbox cannot turn a missing/changed baseline into Ready, and
  Web/PWA guidance fails closed while manual charting remains available. Status
  shows explicit **Ready / Not ready** and **Готово / Не е готово** states with
  sanitized counts and hashes, never rule JSON, sources, names, free text, or
  actor identity. Clean installation now invokes the owner release provisioner
  exactly once with explicit `--apply` after migrations/bootstrap, then requires
  both exact adult and pediatric baselines to report **Ready** before service
  start, doctor, or success. Collision, partial-state, conflicting-selection,
  and content-drift failures stop installation; the independent policy choices
  and manual charting remain available.

- **Hospital overlay verification follows the isolated E2E topology.** The
  structural contract now requires the Web E2E API server's dedicated 3302
  port, `../api` working directory, and `reuseExistingServer: false` marker.
  It no longer expects the retired shared-server command that could borrow the
  public demo on port 3002 and make Hospital account/research results
  meaningless.

- **Update-authority contract checks remain exact after terminology controls.**
  The release test now inspects only the two `LOSPOR-HOSPITAL-UPDATE-REQUEST-V2`
  envelopes when proving that Status cannot choose trusted release identities;
  the separate fixed-shape terminology envelope no longer creates a false
  failure while retaining its own dedicated safety tests.

- **Hospital-to-Central delivery now has a mandatory synthetic full-story
  release gate.** The gate drives the real Hospital PostgreSQL reservation,
  archive, encryption, multipart upload, signed-receipt and checkpoint path
  against an independent test-only Central protocol fixture built solely from
  the pinned exchange contract. It covers explicit appliance-wide export
  approval, automatic UPSERT of every eligible finalized case, withdrawal,
  resend after `WITHDRAWN`, bad receipt signatures,
  checkpoint refusal, the current and previous supported contract versions,
  and PII-free fixture observations, UI projections, logs and artifacts. The
  compatibility matrix is now a checked release input instead of a duplicated
  comment in the pin verifier.

- **The complete appliance update pipeline is now a mandatory release gate.**
  Hospital quality CI invokes `npm run test:update-pipeline`, and the release-
  workflow contract rejects any future workflow that drops it. This closes the
  gap where compatibility, shared-lock, capacity, retention, activation-
  recovery, root-agent/systemd, credential, terminology, observability, and
  release-metadata tests existed but were not all required before publication.

- **Bulgarian and English operator surfaces are now a mandatory release gate.**
  One CI command covers paired operator documentation, complete installation-
  guide parity, preserved technical tokens, network/terminology contracts,
  Bulgarian-default and explicit-English command output, and direct English-
  only prompt detection. The shell contract now also distinguishes a working
  Python interpreter from the non-functional Windows Store launcher alias, so
  Windows verification cannot report a false translation failure. The release-
  workflow contract rejects removal of the gate.

- **The Hospital HOD research journey now matches the grant policy.** The Web
  E2E suite expects an HOD without an explicit `ResearchAccessGrant` to receive
  `RESEARCH_ACCESS_REQUIRED`, removing a stale assertion that treated clinical
  departmental authority as automatic research permission.

- **Release CI now runs every Hospital client E2E suite.** The clinical job
  executes the complete Web, PWA, and Research Browser Playwright suites instead
  of four selected specs. Release-workflow regression tests require all three
  aggregate gates, so account, role, pediatric, offline, visibility, research,
  print, and clinical journeys cannot silently fall out of publication checks.

- **Local account activation now has a browser-level release story.** A
  test-only Status bearer creates a Member through the private Hospital route;
  Playwright replaces the activation link, proves the old and consumed links
  fail, sets the password through the fragment-only page, signs in, accepts
  onboarding, and verifies active directory state. No public registration or
  mail provider is enabled.

- **Hospital E2E now rejects public self-registration.** The copied demo test
  previously expected registration to succeed and therefore had never been a
  truthful appliance gate. It now requires `SELF_REGISTRATION_DISABLED`; the
  private Status activation story is the only tested account-creation path.

- **Research grant and revocation now have a browser-level release story.** A
  disposable designated operator issues an HOD an exact institution-scoped,
  aggregate-only grant through the private Status control route; Playwright
  proves queries become available while case inspection remains denied, then
  proves revocation removes access on the very next request. Failure cleanup
  revokes the disposable grant as well, so the configured CI retry starts from
  the same denied state instead of inheriting authority from the first attempt.

- **The Hospital E2E database now seeds valid 1.2.1 research authority.** The
  synthetic researcher is explicitly research-only and its aggregate grant has
  a bounded expiry and explicit least-privilege fields. A fresh database built
  from migrations therefore satisfies the database research guards before
  Playwright starts.

- **Hospital Web E2E no longer borrows public-demo development servers.** The
  harness uses dedicated configurable Web/API ports, refuses silent server
  reuse, and launches Next from the correct application directory. Its Pixel-5
  project is named `mobile-web`; the separate `apps/pwa` suite remains the real
  Expo PWA release gate.

- **Research grant issuance now keeps protocol prose out of audit evidence.**
  The transactional audit row records only that a purpose was supplied. It no
  longer passes the free-text purpose into the privacy guard and rollbacks the
  otherwise-valid grant.

- **The local activation release story now follows the versioned response and
  durable onboarding state.** Activation-link replacement reads the API's
  `oneTimeLink` envelope, and the onboarding dialog is semantic, suppresses the
  automatic dashboard tour, and is required to remain accepted after reload.

- **A partial owner localization import can no longer be mistaken for release-
  ready Hospital clients.** The current pre-localization API, Web, PWA, and
  Research Browser pins remain explicitly pending and green for ordinary
  development quality, but the tag-triggered candidate workflow refuses that
  pending state before release work. Once any pin advances, provenance
  verification also fails closed unless all four advance together with
  Bulgarian-default login, visible Bulgarian/English choice, account-locale
  takeover, and the corresponding assertions in the three full Playwright
  suites. Status retains its existing focused unit/integration coverage because
  it has no browser harness.

- **Restore now refuses an installation with the wrong OMOP pseudonym salt.**
  Fresh configuration persists a canonical SHA-256 fingerprint of the exact
  32-byte lowercase-hex `OMOP_PSEUDONYM_SALT`; every closed, authenticated
  backup manifest binds that non-secret fingerprint. Restore compares it during
  read-only preflight and returns `RESTORE_OMOP_PSEUDONYM_SALT_MISMATCH` before
  any database mutation. Readiness, generation, configuration, backup, restore,
  English/Bulgarian recovery, and security contracts document and test the
  installation-bound escrow requirement. No salt rotation or Central protocol
  is introduced.

- **Production Hospital no longer disables pediatric charting by omission.**
  The API now receives the fixed `PEDIATRIC_MODE_ENABLED=true` product
  capability independently of the adult and pediatric calculation-guidance
  choices. Status displays the live pediatric charting capability, bundled
  release-review/ruleset facts, database-backed baseline readiness, and
  minimum-client facts beside the two prospective-guidance
  switches, with explicit Bulgarian/English wording that guidance-off still
  permits manual pediatric documentation. Compose and fail-closed Status
  contract tests protect the separation.

- **TLS health now covers every served identity, including the independent
  outage path.** The privacy-safe host probe checks both clinical and research
  SNI certificates in ACME/local modes, the already dual-name operator
  certificate in operator mode, and the Status loopback fallback certificate,
  then publishes only the worst fixed enum. Status secret provisioning retains
  a sound fallback pair, but validates and replaces it when it is malformed,
  mismatched, or inside the 30-day renewal window. A hardened persistent timer
  repeats the check twice daily, restarts only Status, and acknowledges the
  durable reload marker only after the loopback listener serves the exact new
  certificate fingerprint. It shares the backup/update maintenance lock so it
  cannot restart Status mid-migration or mid-activation. Tests cover research-only expiry, valid-pair
  retention, imminent expiry, key/certificate mismatch, restart suppression,
  fail-closed reload acknowledgement, host-side Unknown state while reload is
  unverified, and isolation from unrelated Status secrets.

- **Central case delivery is automatic and its exceptions are atomic.** Once
  Status enables both transport and the clinical-delivery policy, every
  finalized eligible case is queued without a per-case include/approve step.
  Hospital Web shows a fixed pseudonym-free state and only confirmed withdraw
  or resend actions. The immutable creating Member may act on their own case,
  including through a privacy-minimal paginated Web list after transfer, without
  regaining clinical-record, print, or research access.
  an HOD on their department, and an Admin within Admin scope; Mobile/PWA has no
  Central controls. The API serializes each action with batch reservation and
  commits bounded audit evidence in the same transaction.

- **Hospital legal pages no longer advertise English-only browser titles in a
  Bulgarian session.** Terms and Privacy now generate locale-aware document
  titles, and generic Bulgarian references to artificial intelligence use
  `ИИ`; the official provider name `Mistral AI` remains unchanged. A focused
  localization test protects both pages.

- **Status no longer exposes internal account or Central queue enum values to
  operators.** Research account roles and every delivery-queue/batch state now
  have explicit Bulgarian and English labels. Queue summaries are rendered as
  bounded operational facts instead of raw serialized JSON, so neither schema
  details nor untranslated codes leak into the interface.

- **The update signal has never been publishable.** `check-for-update.sh` writes
  it through the `tools` container, which carries `cap_drop: [ALL]` while
  `/signals` is owned by 100:101 — so root without `DAC_OVERRIDE` could not
  write there. The Status page said an update had never been checked for while
  the answer sat in `.data/update-status.tsv`. This was the third instance of
  one 1.1.0 mistake, after `delivery-worker` and `backup`, so a hardening test
  now enumerates every service mounting `/signals` writable and asserts it can
  actually write to it.

- **`doctor.sh` blocked every update on a LAN install**, fetching the clinical
  domain with neither `--cacert` nor `--insecure`. Under `local_certs` that can
  never succeed: 1.1.0 → 1.1.1 installed, migrated, seeded and came up healthy,
  then failed the health gate on a certificate error and rolled back — and the
  rollback's own `doctor.sh` failed identically, leaving the activation lock for
  an operator to resolve.

### Added

- **Local clinician help and privacy-safe support reporting.** The guided
  installer accepts an optional validated internal HTTPS or bare `mailto:`
  support destination and publishes only that non-secret capability to the
  clinical clients. Mobile/PWA includes version-matched offline help, replaces
  the profile/report placeholders with real workflows, labels PWA reminders as
  foreground-only, and previews a bounded diagnostic summary before any
  deliberate copy/share/mail action. Patient, case, clinical, account,
  institution, token, and free-text data are excluded; nothing is transmitted
  automatically. Invalid destinations fail closed independently in the
  installer, Hospital API, and client.

- **Supported rotation for ordinary appliance credentials.** A root-only,
  two-phase host workflow now prepares a protected transaction, shares the
  backup/update maintenance lock, applies one monotonic generation, verifies
  the live services, and either commits or restores the exact prior state.
  Separate scopes cover the session/JWT secret, delivery/research/cron/snapshot
  workers, scoped Status↔API tokens plus the read-only database probe, and the
  main PostgreSQL role; `ordinary` coordinates all four.

  Worker and Status bearers use a bounded current/previous overlap: consumers
  accept both, producers move to the new value, then the predecessor is removed
  and live requests prove it is rejected. The Status operator identity proof is
  derived with the exact bearer that authenticated each overlapping request.
  PostgreSQL verifies both new-password acceptance and old-password rejection
  over TCP. Session rotation deliberately accepts no predecessor and signs
  everyone out. Every phase is recorded in a fixed, secret-free host audit;
  credentials travel only through protected files or process standard input.
  The commit boundary is durable: failure before the boundary restores the old
  state, while failure to write final bookkeeping or remove the protected old
  copy after a verified `COMMITTED` can never roll back live credentials.
  `state` reports that residue and a narrowly validated `cleanup` command
  removes only committed transaction material. A prepare that cannot append its
  first audit fact removes its unpublished transaction. Tests cover those
  failure boundaries, commit, overlap retirement, automatic rollback,
  hard-link refusal, redaction, API routes, Status events, Compose wiring, and
  fresh generation. The real outage-duration/PostgreSQL drill remains a Linux
  release gate.

  Patient/data/MFA/backup seal keys and Central mTLS/site-signing identity are
  explicitly excluded: replacing them without a versioned migration or Central
  continuity protocol would destroy decryptability or identity continuity.
  English and Bulgarian runbooks state the supported commands and this boundary.

- **Mandatory two-step verification for Status operators.** A valid Status
  password now creates only a five-minute one-use challenge and cannot create a
  session. First sign-in for each credential generation enrolls RFC 6238 TOTP
  through a locally rendered QR/manual key and shows exactly ten one-use
  recovery codes once. Seeds use AES-256-GCM under a new dedicated Status-only
  key; recovery codes are stored only as operator/generation-bound SHA-256
  hashes. TOTP-step replay, recovery-code reuse, expired/reused challenges, and
  concurrent credential changes fail closed. Bulgarian and English cover
  enrollment, verification, errors, and the one-time code handoff. Console
  recovery remains a separately audited, restricted break-glass session.

- **Hospital-only shared account administration.** The API environment now
  carries both explicit signals required by the shared administrator lifecycle
  capability. A deliberate upstream import can expose it on the appliance,
  while the online serverless demo remains disabled by default.

- **Hospital account provisioning in Status.** Self-registration remains
  disabled, while a normal appliance-operator Status session can create a
  clinical Member, clinical HOD, or research-only account. It shows a 72-hour
  activation link once as copyable text, a printable handout, and a locally
  generated QR code; no email provider is required. Reissue invalidates every
  earlier unused activation link. Active accounts can receive an 8-hour local
  recovery link under the same one-use/invalidation rules.

  Tokens have 256 bits of entropy, are stored only as SHA-256 digests, travel
  in URL fragments so access logs never receive them, and are claimed with a
  conditional update so concurrent use has exactly one winner. Each lifecycle
  mutation and its audit evidence commit in one PostgreSQL transaction; URLs,
  tokens, digests, passwords and operator identity never enter audit detail or
  Status history. Console-recovery Status sessions cannot use these controls,
  while clinical administrators, mismatched legacy authority, and the
  designated appliance operator remain outside Status credential actions.
  Concurrent reissue is serialized so only the last replacement remains
  active. Status itself receives no clinical/research session or data
  authority.

- **Bulgarian-first Status interface.** The independent Status login,
  availability dashboard, incident and event history, appliance facts, release
  download/apply flow, and destructive update confirmation now render fully in
  Bulgarian or English. `LOSPOR_DEFAULT_LOCALE` selects the first view and a
  prominent БГ/EN control stores an HttpOnly Status-only choice. Tests cover
  both languages, complete operational-code parity, safe return paths, and the
  existing authentication/update boundaries.

  The control plane follows the same rule: account roles, research grants,
  Central queue totals, current batch state, guidance, and external-AI policy
  render localized operator language while standardized names and protocol
  identifiers remain exact.

- **Complete bilingual backup results in Status.** The finalized backup signal
  success and terminal failure allowlist now has plain Bulgarian and English
  explanations for every code. Lock contention (`BACKUP_BUSY`) remains a
  process exit result, not a replacement for the active backup's Status marker.

  The host backup, backup-configuration, restore, and protected credential-
  rotation commands now use the same Bulgarian-first appliance setting, with
  an English one-command override. Operator prose, confirmations, summaries,
  and failures are bilingual while recovery codes, typed confirmation values,
  scope/action tokens, environment names, journal phases, paths, and commands
  remain exact. The release gate inventories these commands, rejects new direct
  English-only shell messages, exercises both usage languages, and asserts that
  every credential-rotation failure carries paired Bulgarian and English text.

- **Privacy-safe host monitoring and truthful update readiness.** A hardened
  root-side systemd one-shot/timer now reduces storage capacity, clock sync,
  verified local/off-host backup age, update-agent heartbeat, certificate
  expiry, expected service health, and update-supply readiness to one exact
  enum-only `host-observability.v1.json` projection. Status rejects extra
  fields and unknown values and turns a missing/invalid or three-minute-stale
  projection into Unknown rather than a false green state. Bulgarian and
  English labels and explanations cover every result. The projection now also
  reduces unfinished/unsafe restore evidence and the release-activation lock
  to fixed `clear`/`present`/`invalid` states; journal names, database names,
  paths, processes, backup identities, and timestamps stay on the host.

  A supported Nagios-style local check strictly parses the same projection,
  rejects duplicate keys, links, unsafe ownership/mode, malformed enums, and
  stale/future observations, and returns standard 0/1/2/3 status codes. Its
  output is limited to fixed result codes and never forwards paths, logs,
  identifiers, credentials, or arbitrary input.

  Connected mode now requires the exact root-owned, mode-0600, non-linked
  GitHub Releases token and GHCR username/token created by the supported
  stdin-only provisioner. Readiness and Status report only configured/missing,
  never values or unsafe-file details. Offline supply is an explicit mode and
  remains entirely credential-free. The normal installer verifies and starts
  the independent one-minute monitor before declaring the appliance healthy.

- **Authenticated four-hour backup and fail-closed restore policy.** Scheduled,
  manual, update, and restore workflows share one backup mutex and publish an atomic
  manifest-last recovery object only after capacity, dump catalog, checksum,
  schema, migration, and compatibility evidence pass. The manifest binds the
  object to this site, appliance, release, exchange/data-dictionary contract,
  PostgreSQL major, and clinical key fingerprints without carrying PHI or raw
  secrets. Its separate HMAC key is persisted with a protected local escrow;
  updates validate and preserve both rather than rotating them.

  The appliance now targets a four-hour RPO, keeps every verified point for 48
  hours and 14 daily points thereafter, and protects pre-update/pre-restore
  points. A fixed hospital-owned off-host hook reports a durable acknowledgement
  separately from local success. Restore verifies every boundary before an
  outage and defaults to an isolated temporary database; emergency in-place
  switching additionally requires an authenticated safety snapshot, exact
  typed confirmations, a fail-closed journal, and the restore pre-open doctor.
  English and Bulgarian runbooks and negative/concurrency tests cover the
  complete contract. WAL/PITR remains explicitly outside 1.2.1.

  A second persistent `flock` inode is shared with the host release agent, so a
  backup cannot overlap migrations or service replacement. Maintenance
  contention defers the backup before any database read with the stable
  `BACKUP_MAINTENANCE_BUSY`/exit-75 contract; neither side replaces the inode.

- **Bulgarian-first guided installation.** The first screen is deliberately
  bilingual, with Bulgarian preselected and English obvious. The choice changes
  every remaining installer prompt immediately and is persisted as
  `LOSPOR_DEFAULT_LOCALE` for API, Web, Browser, Status, and a native client's
  first unauthenticated screen. An explicit login choice and then the account
  preference still take precedence. Unsupported locale values fail before the
  release launcher runs.

- **Optional external AI is a governed installation and Status choice.** The
  guided installer asks separately from adult/pediatric guidance and defaults
  to Yes. A Mistral credential is optional at install, travels only over a
  hidden third standard-input line, and is sealed immediately with a 32-byte
  API-only appliance key. Plaintext never enters `.env`, Compose metadata,
  argv, logs, audit detail, Status, or capability responses. Status can later
  enable/disable the policy and replace/remove the credential after password
  reauthentication and an audit reason. Clients consume the live capability
  state (`ENABLED`, `DISABLED_BY_DEPLOYMENT`, or
  `PROVIDER_NOT_CONFIGURED`) and do not render unavailable upload/advisor/OCR
  inputs. Direct routes preflight policy before clinical reads and open the
  credential only immediately before provider egress.

  The backup manifest binds the raw 32-byte seal-key SHA-256. Restore compares
  it before database mutation and fails closed with
  `RESTORE_EXTERNAL_AI_SEAL_KEY_MISMATCH`, so a restored encrypted credential
  can never become silently unreadable. The seal key is part of the required
  encrypted off-host secret escrow.

- **A clean guided installation can now pass its own readiness gate.** Fresh
  installs validate the explicitly collected proposed configuration in a
  read-only pre-install mode instead of requiring the `.env` file that the
  later installer is responsible for creating. Manifest authentication and
  the resolved Compose model are then checked after protected secrets exist.
  The optional bilingual off-host-backup prompt accepts only an absolute,
  regular executable; a blank answer installs the truthful deferred hook.

- **Installation success now means the appliance answered.** Final Compose
  startup has a five-minute health deadline, creates and authenticates a real
  recovery object, and runs the same configured-domain/TLS/API/Web/PWA/Browser/
  Status/operator/worker doctor used operationally. A restart loop, unhealthy
  service, failed backup, or invalid latest manifest stops before the success
  message. Missing licensed terminology and missing off-host acknowledgement
  remain explicit critical go-live warnings rather than being hidden.

- **An update can be applied from the status page.** An appliance on a hospital
  LAN is often unreachable by SSH, and the person who notices an update is
  rarely the person with a console. Status now asks and a host agent applies:
  Status runs unprivileged with no Docker socket and cannot apply anything
  itself, which is what makes a control reachable from a browser safe to offer.

  Downloading is one press because it changes nothing that is running. Applying
  is two, and the first acts on nothing at all — it renders a confirmation that
  says plainly the clinical services will restart. Outside the maintenance
  window (20:00–06:00 by default) a request is queued rather than refused, and
  the page names when it will run; applying immediately is a separate control.

  The agent refuses a request naming an installed version that is not the one
  installed, one it has already seen, an expired one, one from a recovery
  session, and anything at all while a release-activation lock exists — which it
  never removes, because that lock means either an apply is running or a
  rollback did not finish, and only a person can tell which. A failed apply is
  terminal: an agent that retried across a reboot would turn one operator's
  intent into two attempts on a clinical database.

  Installing the agent is optional. Without it the appliance behaves exactly as
  it always has, and the status page reports what is available.

- **Operator-supplied certificates.** `HOSPITAL_TLS_MODE` selects
  `acme | local | operator`. Most hospitals run an internal CA that every
  managed device already trusts, and the appliance could not use a certificate
  from it — leaving only ACME HTTP-01, which needs inbound internet a hospital
  will not grant a clinical box, and `local_certs`, whose 12-hour certificates
  expire while an appliance is powered off overnight. Verification stays real in
  all three modes; `--insecure` is not introduced.

  The mode now expands only to fixed Caddy snippets and an exactly paired
  Compose profile. Port 80 exists only for ACME; operator/local installations
  no longer reserve it. Install and update parse the real mode-expanded
  Caddyfile before starting listeners. Operator certificates are checked for
  key match, both appliance DNS identities, server EKU, validity, complete CA
  chain and a 30-day renewal floor. The conditional ACME listener reuses the
  verified Caddy image and is included in the signed-release Compose gate.

- **Exact Research and Status network boundaries.** The bilingual guided
  installer requires separate Research/VPN and IT-management CIDRs,
  canonicalizes IPv4/IPv6 values, and refuses empty, malformed, world-wide and
  old all-RFC1918 placeholders. A confirmed exceptional override remains
  narrower than a world-wide range. The rollback-safe change command validates
  Compose and Caddy before replacing `.env`; readiness reports the exact
  boundary it checked. Free-form Caddy configuration variables can no longer
  bypass an allowlist.

- **Governed terminology generation and clinical go-live gate.** An approved
  package has a strict versioned manifest, exact file inventory, SHA-256 for
  every byte, licence-approval evidence and explicit minimum counts. The
  importer uses only the pinned tools image, stages an isolated database,
  supports explicit resume, checks bilingual labels/mappings/relationships,
  rehashes the source before two-name activation, and retains the prior
  generation for explicit rollback. Full manifest evidence is bound to the
  database generation, so stale host evidence or an older restored database
  cannot pass. A failed post-activation gate automatically restores the prior
  generation. No licensed dataset is bundled or downloaded.

  Status now provides a bilingual, authenticated terminology-generation page.
  It shows only bounded package provenance and host workflow state, and offers
  import, exact-package resume, rollback, and permanent finalization to a normal
  password+MFA session after fresh password reauthentication and explicit
  action confirmation. Status can submit only a fixed enum and one direct
  package-directory label; it cannot upload/download files or choose a path,
  URL, command, manifest, database, image, or source identity. The root host
  agent validates inode/link safety, age and replay, dispatches one packaged
  wrapper, shares the persistent backup/update I/O lock, and retains ambiguous
  interrupted operations for console review instead of retrying. Its strict
  read-only projection excludes licensed bytes, paths, filenames, database/run
  names, logs, credentials, operator email, and patient data. Console-recovery,
  console-only, stale-agent, busy, and needs-operator states fail closed.

- **Fail-closed restore pre-open doctor.** Before an emergency restore may
  restart Caddy, `doctor.sh --restore-preopen` proves PostgreSQL, the pinned
  migration/schema manifest, internal API live/readiness, Web, PWA, Research
  Browser, Status, appliance-operator consistency and strict terminology
  readiness. Only then does it emit the stable `RESTORE_PREOPEN_OK` proof;
  public DNS and TLS are deliberately checked by the ordinary doctor after the
  edge reopens.

- **Signed releases.** An Ed25519 key held off GitHub, confirmed once by
  fingerprint at installation, after which every release verifies itself. This
  replaces reading a 64-character digest down the phone before every update, and
  it is what makes an unattended download safe. A key CI could use would sit in
  the same trust domain as the registry it pushes to, so
  `release-workflow-contract-lib.mjs` keeps candidates unsigned and refuses any
  publication workflow that receives private signing material or signs inside
  Actions.

  Manual publication now accepts only the public canonical-base64 form of the
  reviewed raw 64-byte signature plus its separately recorded SHA-256. Both
  jobs independently verify the signature, digest, exact lock, and unchanged
  reviewed public key; signed online and offline installation proofs run before
  any external mutation. The raw `.sig` is mandatory in the final immutable
  asset allowlist and is preserved beside the installed release lock.

  Once a key is pinned a signature is **mandatory**, not a setting: a missing
  `.sig` is refused exactly like a bad one. If it merely skipped the check,
  anyone able to serve a modified release could delete the signature and the
  appliance would drop back to digest-only verification, at the attacker's
  choosing.

### Vendored

- api, web, pwa, and core at **9.3.1**, browser at **0.6.0**. Carries what
  9.3.0 already brought — member-initiated case handover, and the
  case-numbering fix that came with it: numbers now come from a forward-only
  counter per clinician per year, so handing a case away can no longer lower
  the ceiling and reissue a number already printed on a chart — plus what
  9.3.1 adds on top:
  - A case now records its immutable creator separately from its current
    assignee. Handing a case to a colleague in the same institution no longer
    revokes the creator's own read access to that case's AI advice.
  - Password-reset token claiming is conflict-safe under concurrency: a token
    is claimed by exactly one request, and claiming one revokes every open
    session and clears the recovery-required flag in the same transaction.
  - Saved research cohorts carry optimistic concurrency: an edit opened
    against a stale copy is refused with `COHORT_CHANGED` rather than
    silently overwriting a colleague's more recent change.
  - OMOP exports derive their pseudonymous person and visit identifiers from
    `researchId` rather than the less-private case-code-derived value used
    before.

## [1.1.1] - 2026-08-19

Vendors lospor-api 9.2.2.

- **A diagnosis can be coded on a new appliance.** `/v1/search/icd10` reads the
  `Icd10Code` table and nothing else, and the appliance seeded the Core option
  catalog at install and nothing else -- ICD, ATC and the OMOP tables come from
  a licensed package the operator imports separately. So the diagnosis field
  returned nothing on every appliance ever installed, and an empty dropdown
  reads as "no such code" rather than "nothing is loaded". Preoperative
  assessment could not be completed, and so no case could reach a protocol.

  The codes were never missing. All 16,175 of them, with English and Bulgarian
  labels, already ship inside vendored Core for the phone to search offline;
  only the database could not see them. Install and update now seed
  `Icd10Code` from that same bundle, after migrating.

  Insert-only: a site that has imported its approved vocabulary keeps every
  label it imported, and `seed-vocabularies.ts` still upserts, so a licensed
  import always wins over the bundle. Recorded cases are unaffected either way,
  because a diagnosis is denormalised onto the case when it is chosen.

  Update seeds as well as install, because every appliance running 1.1.0 has an
  empty table today and would otherwise stay that way.

## [1.1.0] - 2026-08-18

Vendors lospor-api 9.2.1, and lospor-app, lospor-mobile and lospor-core 9.2.0.
Speaks exchange contract 2.2.0.

The whole of this release comes from an audit of 1.0.0. Every finding it raised
was checked against the code, and every one of them was real. Some live in the
appliance and are fixed here; the rest were defects in the shared clinical code,
which the public deployment runs too, and were fixed upstream and vendored in
rather than patched into the copy.

### From upstream 9.2.0

- **Finalization records are append-only.** `CaseSnapshot` called itself
  immutable and was written with an upsert, so finalize → unfinalize → edit →
  finalize destroyed the original attestation. A database trigger now rejects
  UPDATE and DELETE.
- **A case stays at the hospital that recorded it.** An administrator could
  transfer a case across institutions, and the transfer rewrote the case's
  institution — so the record, the printed protocol and the OMOP care_site all
  said the operation had happened somewhere it had not. It also desynchronised
  patient identity at the Central boundary. Refused outright now.
- **Audit entries commit with the acts they record.** Transfer, finalization,
  unfinalization and research grants wrote theirs after the response had been
  sent, through a helper that swallowed its own failures.
- **Every conflict override is recorded** instead of erasing the evidence that
  there had been a conflict at all.
- **Administrator account deletion soft-deletes**, rather than raising an
  unhandled 500 for any clinician holding a case and, where it succeeded,
  destroying the record of what the account had been permitted to see.
- **A risk score says how much of it was actually asked.** The calculators count
  an unasked criterion as absent, deliberately; the card showed only a number
  and a colour band, so a score computed from three answered criteria read
  identically to one computed from six.

Two migrations apply on start, in addition to the appliance's own:

- `20260818120000_append_only_finalization`
- `20260818160000_drop_include_exact_times`

### Data protection

- **The retention purge runs.** `/v1/internal/purge-deleted` anonymises accounts
  deleted more than 30 days ago and prunes their rate-limit rows. Its own
  comment says it is invoked by Vercel Cron, "see vercel.json" — and an
  appliance has neither. The delivery worker only ever called the Central
  delivery endpoint. So on every appliance ever built, the erasure job had no
  scheduler and had never run once.

  It could not have run even if something had called it: the route
  authenticates with `CRON_SECRET`, which the API has always been given and the
  worker never was.

  It now runs daily inside the delivery worker, and the Status page reports it
  as **Data retention purge**. A missing signal reads as unknown, never as
  healthy — an erasure obligation nobody can produce evidence for must not show
  green, and that is the state every appliance has been in until now.

- **`HOSPITAL_PATIENT_HMAC_KEY` is documented as irrotatable.** It derives the
  unique index a patient is found by and feeds every exported pseudonym.
  Replacing it does not re-protect anything: it makes every existing linkage
  unfindable and gives everyone already delivered to Central a second identity
  there. The security documentation said to restore service with "reviewed
  replacement credentials" without distinguishing it from keys that can
  genuinely be rotated. It is now marked escrow-only, with the consequences
  stated, and the incident checklist excludes it rather than implying a rotation
  that would cause the harm it is meant to contain.

  No re-key procedure ships. Writing an honest one means a coordinated migration
  with Central, and that is not this release.

### Hardening

- **Every service is hardened, not three of them.** `read_only`,
  `cap_drop: [ALL]` and `no-new-privileges` were set on the secrets initialiser,
  the delivery worker and Status — and on none of the containers that hold
  clinical data or terminate TLS. All eleven carry them now. Four add back a
  named capability and say why: PostgreSQL switches user through `chroot`,
  nginx spawns workers, Caddy binds ports 80 and 443, and the secrets
  initialiser sets ownership on first run.

- **The delivery worker no longer runs as root.** Its image ends on
  `USER curl_user`, and Compose overrode it with `user: "0:0"` under a comment
  that said root was selected deliberately without ever saying what needed it.
  It fetches two internal URLs and writes a signal file.

- **Framing is refused on every route.** The web app set `X-Frame-Options` and
  `frame-ancestors` itself; nginx served the phone app with neither. So `/` could
  not be framed and `/app` could, on the same hostname — and `/app` is where
  phones log in. Both now come from the shared Caddy header set, appended rather
  than set so the web app's own richer policy survives.

- **`/v1/internal/*` is refused at the edge.** The catch-all `/v1` rule proxied
  it straight through. The delivery worker reaches those routes on the internal
  network, so nothing needed them published. They answer 404, not 403, because a
  403 confirms the route exists.

### Capacity

- **PostgreSQL is tuned for the machine the installer demands.** The readiness
  check requires 16 GiB and PostgreSQL was running on stock defaults —
  `shared_buffers` at 128 MB and a planner costing random reads as if the disk
  had to seek. It now has a 4 GiB ceiling and settings sized to match, plus a
  1 GiB `/dev/shm`; the Docker default of 64 MB is small enough to fail a large
  research query for reasons that look nothing like their cause.

- **Every service has a memory limit.** There were none. A heavy query in the
  research workspace could exhaust the host and take PostgreSQL and Status down
  with it — and Status is the service that is supposed to survive a clinical
  outage. It now has a small guaranteed ceiling of its own.

### Correctness of the bundle

- **The appliance shipped core 9.1.0 while claiming 9.1.1.** `verify:upstream`
  compares git tree ids, which proves a vendored path has not drifted since it
  was pinned but says nothing about which version is in it — `stamp:upstream`
  records whatever is there, so a partial re-vendor is stamped as happily as a
  complete one. Nothing ran differently, because core 9.1.0 and 9.1.1 differ in
  no source file, but every provenance artefact describing the bundle was wrong.

  The vendored copy now matches its pin, as do the three app lockfiles, which
  had drifted further still — api and web recorded core 9.0.1 and the phone app
  recorded 8.5.0. `verify:upstream` now compares versions as well as trees.

- **`test:merge-safety` runs in CI.** It was referenced by no workflow, so
  vendor-merge and overlay verification only ever ran on someone's machine.

### Installation

- **A guided installer**, `scripts/install-guided.sh`. It asks for the release
  lock digest that was sent separately, compares it, and stops if it differs;
  then collects the site and administrator details, shows the readiness report
  in full, and runs the ordinary launcher.

  It is a front end and nothing more. `run-online-release.sh` still verifies
  the lock and pulls every image by digest, `install.sh` still creates the
  secrets and the first administrator, and no check it reports can be continued
  past. An installer whose checks can be clicked through is worse than none,
  because it looks like assurance.

  It uses `whiptail`, which ships with Ubuntu Server, and falls back to plain
  prompts where that or a terminal is missing — a clinical host should not have
  to install anything to run the installer.

- **`generate-secrets.sh` honours `ACME_EMAIL`, `HOSPITAL_CLINICAL_DOMAIN` and
  `HOSPITAL_RESEARCH_DOMAIN` from the environment**, as `install.sh` has always
  honoured its own. Previously those three could only be typed, so anything
  driving the install non-interactively had to feed them positionally into
  standard input — and got them out of step the moment `.env` already existed,
  writing a password into a domain field with no error at all. That happened
  during release verification.

  It also names the variable it is missing instead of stopping silently. At end
  of input `read` fails, and under `set -e` the run simply ended: no `.env`, no
  message, no indication which value was absent.

  And it no longer reads a value from standard input at all. Honouring the
  environment fixed the instance; the class survived, because a value absent
  from the environment still fell back to reading whatever was on the stream.
  Adding a fourth prompt in this release brought it straight back: `install.sh`
  runs this script and then reads the administrator’s password from that same
  stream, so the new prompt consumed that password and wrote it into `.env` as
  the sender address for every account email. Silently, and permanently — a
  second run finds `.env` present and skips generation entirely.

  A non-interactive install now supplies every value in the environment, and a
  missing one names itself and stops. A prompt added here without a matching
  question in `install-guided.sh` now fails the test suite rather than an
  install.

### Vendored and reviewed

- **Vendors lospor-api 9.2.1**, which holds deepmerge-ts at 8.0.1 for
  CVE-2026-40345, stack exhaustion from uncontrolled recursion. Only 8.0.0 and
  later are patched, and `@prisma/config` pins 7.1.5 exactly, so the version is
  forced through an override. The release policy refuses an exception for a
  vulnerability that has a fix, which is why this is an upgrade rather than a
  documented acceptance.

- **CVE-2026-14456 in OpenSSL is accepted for this release, expiring
  2026-11-19.** It is a denial of service in OpenSSL's QUIC server, and it is
  unreachable here twice over: PostgreSQL implements no QUIC listener, so the
  code is never executed, and the postgres service publishes no host port, so
  nothing outside the appliance can reach it at all. Debian has released no
  patched package for bookworm and records the issue as minor, so there is
  nothing to upgrade to. The acceptance names the exact image, package and
  identifier, and expires rather than persisting silently.

- **The restricted Status database probe is created again.** Hardening every
  service in this release gave `status-db-init` `cap_drop: [ALL]`, which removes
  DAC_OVERRIDE -- the capability that lets root read a file it does not own. It
  was the last service still taking its secret through Compose `secrets:`, and
  those are bind mounts that keep the host's ownership, so root could `stat`
  the mode-0600 file and not read it: the install stopped at "cannot open
  /run/secrets/status-db-probe-password: Permission denied", after the probe
  role and before anything started.

  It reads the copy `runtime-secrets-init` already materialises for it, as every
  other service does, and the Compose `secrets:` mechanism is gone from the
  appliance rather than corrected in one place.

  It could only ever have failed on a real host. Docker Desktop presents
  bind-mounted files as owned by whoever asks, so a developer machine cannot
  reproduce it, and no install had run this far under the new hardening.

- **Backups run, and Status can see that they did.** The backup loop writes
  into two places it does not own: `./backups`, created by whoever ran the
  installer, and `/signals`, which belongs to the delivery worker's UID so that
  container could stop running as root. It reached both by being root, which
  stopped being enough when this release dropped every capability. It keeps
  DAC_OVERRIDE, and cannot drop root instead, because the owner of those
  destinations is a property of the host rather than anything this appliance
  chooses.

  It also asserted the mode of the signals directory before each write, and
  `chmod` needs FOWNER rather than DAC_OVERRIDE -- so that one line failed for a
  loop that no longer owned the directory, and took the whole backup down with
  it. The mode belongs to the script that sets the ownership; this one now only
  adjusts it while it still owns it.

- **The backup and restore drill waits for a database, not for a ping.** Its
  health check asked `pg_isready` over the Unix socket, and the official
  PostgreSQL image runs a socket-only bootstrap server while it does `initdb` --
  so the check went green against that one, and the drill's next `psql` landed
  in the gap while it shut down to restart: "the database system is shutting
  down". Being a race it failed some runs and not others. It now asks over TCP,
  which the bootstrap server does not accept, and then asks the database to
  answer a query. The CI service container's check was aligned the same way,
  since the job connects to it over TCP.

- **Account email no longer claims to come from the project.**
  `AUTH_EMAIL_FROM` defaulted to `no-reply@lospor.org` in `.env.example`, in
  `generate-secrets.sh` and in Compose. A hospital cannot publish SPF or sign
  DKIM for `lospor.org`, so password-reset mail sent as that address fails
  authentication at the recipient and misattributes who sent it. The installer
  asks for the sender, defaulting to `no-reply@` the site's own clinical domain,
  and Compose has no fallback at all: with no value, nothing sends.


## [1.0.0] - 2026-08-17

The first appliance release. It vendors lospor-api 9.1.1, lospor-app 9.1.1,
lospor-mobile 9.1.1, lospor-core 9.1.1 and lospor-browser 0.5.0, and speaks
exchange contract 2.2.0.

### Clinical recording

- **Yes/no clinical questions record three answers: yes, no, and not asked.**
  They were `Boolean @default(false)` columns, which cannot hold the
  distinction. An untouched field and a recorded "no" both reached the register
  as a documented negative, and a study counting them together is counting
  something it did not measure.

  29 columns are nullable. Both the web form and the phone app ask the question
  as a pair of answers rather than a checkbox or a switch, say so when it has
  not been asked, and let a mis-tap be cleared.

  `emergencySurgery` and `highRiskSurgery` stay binary — not emergent means
  elective. So do the "unobtainable" ticks and the monitoring and equipment
  flags, which are marks a clinician makes rather than questions put to a
  patient. Risk calculators still treat an unasked criterion as absent, so it
  cannot count toward an RCRI, Apfel, STOP-BANG or POVOC score.

- A read-only chart quickview reaches the web-shaped vitals chart from the
  phone mid-case, with its own close control.

### OMOP export

Contract `source_version` 3.8.0.

- Allergies are exported as observations, not as drug administrations. A
  substance a patient reacts to is not one they were given.
- CARE_SITE is its own table, referenced by `care_site_id`, instead of the
  institution being written onto every visit as free text no OHDSI tool reads.
- Continuous administrations carry `drug_exposure_end_date`, paired from their
  stop events. An infusion with no end was indistinguishable from one still
  running.
- Every planned procedure is exported, not only the first, and intraoperative
  drugs resolve their ATC through the same concept pipeline as preoperative
  medications.
- Airway management leaves the appliance for the first time: device list,
  Cormack-Lehane grade, tools, per-device sizes and cuff status, DLT and
  endobronchial detail, ventilation modes, IPPV, jet ventilation and PEEP.
  Placing an instrumented airway is a PROCEDURE_OCCURRENCE — a device is a
  state of the patient, putting it there is something done to them, and only
  the second belongs in a procedure count.
- The preop findings that were read and discarded now leave: smoking,
  substance use, latex allergy, family anaesthesia history, dental state, BMI,
  blood group and Rh, GUTA, and the airway examination.
- MEASUREMENT carries `value_source_value`, `range_low` and `range_high`. A lab
  result with no parsed number used to be skipped entirely, so a culture or a
  blood group left no trace of having been recorded.
- Vascular lines carry depth, lumen count and whether they were already in
  place — a pre-existing line was not placed during this case.
- Concept mappings distinguish `MANUALLY_CURATED` from an automatic match and
  `REJECTED` from "nobody has looked yet". A rejected mapping keeps its row so
  the rejection is remembered, but never applies its concept id.

### Installation

- **The clinical HTTPS port and the Status port are configurable**, with
  `HOSPITAL_HTTPS_PORT` and `HOSPITAL_STATUS_PORT` in `.env`. They default to
  443 and 3443; a server that already uses either can move it instead of being
  unable to install at all. The readiness report checks the configured ports,
  because it runs before the install and checking the defaults would test a
  port nobody is going to use.

- **Port 80 is deliberately not configurable.** Certificates are issued over
  the ACME HTTP-01 challenge, which Let's Encrypt always validates on port 80
  of the public name. An appliance moved off it would install cleanly and stop
  renewing ninety days later. A host that cannot free port 80 needs the
  appliance behind a reverse proxy the hospital already operates — a different
  deployment shape rather than a different port.

- The Status page stays bound to loopback at any port. Only the number is
  configurable; publishing the outage page to a LAN is a security regression.

### Exchange with Central

- **The appliance checks its own OMOP columns against the contract.** The
  contract declares the column set both products implement, and until now only
  Central held itself against it — drift was detectable on receipt and nowhere
  else. A column the appliance emitted and the contract did not declare reached
  Central and was dropped, with correct row counts and no warning; a column
  declared and never emitted left a field every study would find empty without
  learning why.

  Both ends now check their own half. Contract 2.1.0 to 2.2.0, which adds
  nothing to the wire, so a 2.1.0 Central still accepts this appliance batches.

### Local to the appliance

- `identityByCase` links a patient's repeat operations across cases. The
  serverless export has no such linkage and says so in its own provenance.
- No telemetry leaves the hospital network: the vendored web app carries no
  Sentry and no Vercel analytics.

### Database

Two migrations, applied on start:

- `20260816160000_tristate_clinical_questions`
- `20260816180000_concept_mapping_provenance`

Both are additive or relaxing. **Existing rows are deliberately left as they
are**: rewriting them to NULL would discard the genuine "no" answers among
them, and a hospital that has already collected cases cannot recover that
distinction afterwards.
