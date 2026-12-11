import type { PediatricFastingCategory } from "@lospor/core/pediatric"
import type { PremedicationOrders } from "@lospor/core/premedication"

/**
 * The slice of the preoperative assessment the intraoperative screen shows.
 *
 * A read-only summary, not a form shape: the intraop record must never write
 * back to preop, so nothing here is required and nothing here is edited.
 */
export type PreopSummary = {
  clinicalMode?: "ADULT" | "PEDIATRIC"
  asaScore?: string | null
  ageYears?: number | null
  ageValue?: number | null
  ageUnit?: "DAYS" | "MONTHS" | "YEARS" | null
  heightCm?: number | null; weightKg?: number | null; sex?: string | null
  bmi?: number | null
  bpSystolic?: number | null; bpDiastolic?: number | null
  heartRate?: number | null;  spO2?: number | null
  mallampati?: string | null
  neckMobility?: string | null
  mouthOpeningCm?: number | null
  cormackLehane?: string | null
  // Null where the preop question was never asked, which is not the same claim
  // as a recorded "no". Anything that renders these must say so rather than
  // reassuring the anaesthetist that the airway history is clear.
  difficultAirwayHistory?: boolean | null
  allergies?: boolean | null
  allergyDetails?: { label: string; inn?: string; atcCode?: string; source?: string }[]
  comorbidities?: { label: string; sub?: string; code?: string }[]
  currentMedications?: { label: string; atcCode?: string }[]
  // What SPS reads (10.2.0): P1 MH, P4 latex, P3 ПОГП.
  malignantHyperthermiaHistory?: boolean | null
  familyAnesthesiaProblems?: boolean | null
  latexAllergy?: boolean | null
  apfelScore?: number | null
  apfelPONVHistory?: boolean | null
  labResults?: { test: string; value: string; unit: string }[]
  diagnosis?: string | null
  plannedProcedure?: string | null
  emergencySurgery?: boolean | null
  /** The child's nil-by-mouth assignment, read as clock times once surgery starts. */
  pediatricFasting?: { category: PediatricFastingCategory; hoursBefore: number }[] | null
  /** Nil by mouth for adults and emergencies (10.14.0), read by Core's fastingOverview. */
  adultFasting?: { category: string; hoursBefore: number }[] | null
  fastingIntake?: { category: string; lastAt: string }[] | null
  fastingIntakeUnknown?: boolean | null
  /** Read for the aspiration-risk factors (10.14.0). */
  diagnoses?: { label: string; code?: string }[] | null
  pregnant?: boolean | null
  /** The premedication ordered at the preop visit; the record's premedication starts from it. */
  premedicationOrders?: PremedicationOrders | null
  /** Technique codes planned at the preop visit (Core preop-plan). */
  plannedTechniques?: string[]
}
