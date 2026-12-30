import { soundOfName } from "./bulgarian-search"
import { isNeuraxialTechnique } from "./intraop-domain"

/**
 * The warnings that need the patient and not only the drug (10.18.0). Neither blocks anything and neither
 * asks for an answer: they are read beside what is being charted.
 *
 * - a spinal or epidural in a patient who takes an anticoagulant or an antiplatelet other than aspirin alone;
 * - methylergometrine in a patient with hypertension or pre-eclampsia;
 * - ketorolac in a patient with renal failure, or who takes an anticoagulant or antiplatelet (clinical owner, 2026-12-30).
 */
export type ContextWarningKey = "neuraxial_anticoagulant" | "methylergometrine_hypertension" | "ketorolac_renal" | "ketorolac_anticoagulant"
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

// Acute and chronic renal failure, hypertensive disease with renal failure, dialysis.
const RENAL_FAILURE_CODE = /^(N1[789]|I12\.0|I13\.[12]|Z49|Z99\.2)/
const RENAL_FAILURE_WORDS = /бъбречна недостатъчност|бъбречно (заболяване|увреждане)|(^|[^а-я])(хбн|хбз|хпн|обн)([^а-я]|$)|диализ|(renal|kidney) (failure|insufficiency|disease|injury)|\b(ckd|aki|esrd)\b|dialysis/i

function isRenalFailure(item: CodedItem): boolean {
  if (item.code) return RENAL_FAILURE_CODE.test(item.code.toUpperCase())
  return words(item).some(text => RENAL_FAILURE_WORDS.test(text))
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

const KETOROLAC_RENAL_WARNING: ContextWarning = {
  key: "ketorolac_renal",
  label: "Renal failure recorded: ketorolac can worsen the kidney function.",
  labelBg: "Записана е бъбречна недостатъчност: кеторолакът може да влоши бъбречната функция.",
}
const KETOROLAC_ANTICOAGULANT_WARNING: ContextWarning = {
  key: "ketorolac_anticoagulant",
  label: "Takes an anticoagulant or antiplatelet: ketorolac raises the risk of bleeding.",
  labelBg: "Приема антикоагулант или антиагрегант: кеторолакът увеличава риска от кървене.",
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
  const conditions = [...(patient?.comorbidities ?? []), ...(patient?.diagnoses ?? [])]
  if (ergot && conditions.some(isHypertensive)) out.push(ERGOT_WARNING)
  const ketorolac = drug.atcCode?.toUpperCase() === "M01AB15" || /ketorolac|кеторолак/i.test(drug.name)
  if (ketorolac && conditions.some(isRenalFailure)) out.push(KETOROLAC_RENAL_WARNING)
  if (ketorolac && takesAntithrombotic(patient)) out.push(KETOROLAC_ANTICOAGULANT_WARNING)
  return out
}
