import { soundOfName } from "./bulgarian-search"
import { isNeuraxialTechnique } from "./intraop-domain"

/**
 * Two warnings that need the patient and not only the drug (10.18.0). Neither blocks anything and neither
 * asks for an answer: they are read beside what is being charted.
 *
 * - a spinal or epidural in a patient who takes an anticoagulant or an antiplatelet other than aspirin alone;
 * - methylergometrine in a patient with hypertension or pre-eclampsia.
 */
export type ContextWarningKey = "neuraxial_anticoagulant" | "methylergometrine_hypertension"
export type ContextWarning = { key: ContextWarningKey; label: string; labelBg: string }

type CodedItem = { label?: string | null; code?: string | null; atcCode?: string | null; inn?: string | null }
export type WarningPatient = {
  currentMedications?: readonly CodedItem[] | null
  comorbidities?: readonly CodedItem[] | null
  diagnoses?: readonly CodedItem[] | null
}

// Low-dose aspirin alone is not a reason to avoid a neuraxial block, and warning about it would teach people to ignore this.
const ASPIRIN_ATC = "B01AC06"
/** Names typed by hand carry no code. Warfarin and Plavix are not in the national list, so they are always typed. */
const ANTITHROMBOTIC_NAMES = [
  "warfarin", "coumadin", "sintrom", "acenocoumarol", "heparin", "enoxaparin", "clexane", "nadroparin", "fraxiparine", "dalteparin", "fragmin",
  "bemiparin", "tinzaparin", "fondaparinux", "arixtra", "apixaban", "eliquis", "rivaroxaban", "xarelto", "dabigatran", "pradaxa",
  "edoxaban", "lixiana", "clopidogrel", "plavix", "prasugrel", "ticagrelor", "brilique", "ticlopidine",
].map(soundOfName)

const words = (item: CodedItem) => [item.label, item.inn].filter((text): text is string => !!text)

function isAntithrombotic(item: CodedItem): boolean {
  const code = item.atcCode?.toUpperCase()
  if (code) return code.startsWith("B01A") && code !== ASPIRIN_ATC
  return words(item).some(text => { const sound = soundOfName(text); return ANTITHROMBOTIC_NAMES.some(name => sound.includes(name)) })
}

const HYPERTENSIVE_CODE = /^(I1[0-5]|O1[0134-6])/
const HYPERTENSIVE_WORDS = /хиперто|високо кръвно|прееклампс|еклампс|hypertens|eclampsia/i

function isHypertensive(item: CodedItem): boolean {
  if (item.code) return HYPERTENSIVE_CODE.test(item.code.toUpperCase())
  return words(item).some(text => HYPERTENSIVE_WORDS.test(text) && !/белодроб|pulmonary/i.test(text))
}

export const takesAntithrombotic = (patient: WarningPatient | null | undefined): boolean =>
  (patient?.currentMedications ?? []).some(isAntithrombotic)

const NEURAXIAL_ROUTE = /spinal|intrathecal|epidural|caudal|спинал|епидурал|каудал/i

const NEURAXIAL_WARNING: ContextWarning = {
  key: "neuraxial_anticoagulant",
  label: "Takes an anticoagulant or antiplatelet: check the last dose before a spinal or epidural.",
  labelBg: "Приема антикоагулант или антиагрегант: проверете последния прием преди спинална или епидурална анестезия.",
}
const ERGOT_WARNING: ContextWarning = {
  key: "methylergometrine_hypertension",
  label: "Hypertension or pre-eclampsia recorded: methylergometrine can raise the blood pressure sharply.",
  labelBg: "Записана е хипертония или прееклампсия: метилергометринът може рязко да повиши кръвното налягане.",
}

/** The warnings for the techniques on the list. */
export function techniqueContextWarnings(techniques: readonly string[], patient: WarningPatient | null | undefined): ContextWarning[] {
  return techniques.some(isNeuraxialTechnique) && takesAntithrombotic(patient) ? [NEURAXIAL_WARNING] : []
}

/** The warnings for a drug being charted. */
export function drugContextWarnings(drug: { name: string; atcCode?: string | null; route?: string | null }, patient: WarningPatient | null | undefined): ContextWarning[] {
  const out: ContextWarning[] = []
  if (drug.route && NEURAXIAL_ROUTE.test(drug.route) && takesAntithrombotic(patient)) out.push(NEURAXIAL_WARNING)
  const ergot = drug.atcCode?.toUpperCase() === "G02AB01" || /methylergomet|метилергомет/i.test(drug.name)
  if (ergot && [...(patient?.comorbidities ?? []), ...(patient?.diagnoses ?? [])].some(isHypertensive)) out.push(ERGOT_WARNING)
  return out
}
