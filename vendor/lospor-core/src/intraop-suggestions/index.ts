/**
 * SPS (10.2.0): treatment cards and checklists after a
 * complication, reverse questions after a rescue drug, questions from the
 * readings and the labs, reminders and timed follow-ups. Rules live here so
 * the PWA and the web app ask the same things and write the same entries.
 */
export * from "./acceptance"
export * from "./automations"
export * from "./cards"
export * from "./catalogue"
export * from "./context"
export * from "./dose-units"
export * from "./labs"
export * from "./preop-facts"
export * from "./readings"
export * from "./reminders"
export * from "./reverse"
export * from "./timers"
export * from "./dantrolene-vials"
export * from "./vial-plan"
export * from "./context-links"
export * from "./waiting"
export * from "./arrest-doses"
export * from "./succession-overview"

// A CPR charted without the arrest is an arrest (10.9.0): read by the export as by the cards.
export { IMPLIED_ARREST_PREFIX, withImpliedArrest } from "./implied-arrest"
