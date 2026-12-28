"use client"

import { createContext, useContext, useMemo, type ReactNode } from "react"
import { useLocale } from "next-intl"
import { useWatch, type Control } from "react-hook-form"
import type { AirwayPatient } from "@lospor/core/airway-smart"
import { labCheck, pressureOrderCheck, tubeSizeCheck, valueCheck, valueCheckPatient, type CheckedField, type ValueCheckPatient } from "@lospor/core/value-checks"
import type { PreopData } from "@/components/forms/preopSchema"

/**
 * "Are you sure?" under a field, in amber. Core decides when and says it (value-checks); it never stops a save. Whose
 * values they are comes from the context, because the limits go by age and weight and the fields sit deep in the forms.
 */
type CheckedPreop = Partial<Pick<PreopData, "clinicalMode" | "ageYears" | "ageValue" | "ageUnit" | "weightKg" | "heightCm" | "sex">>

const PatientContext = createContext<ValueCheckPatient>({ ageDays: null })

export function valueCheckPatientOf(preop: CheckedPreop | null | undefined): ValueCheckPatient {
  if (!preop) return { ageDays: null }
  const pediatric = preop.clinicalMode === "PEDIATRIC"
  // An adult is entered in years; a value left from the pediatric age must not make them a child.
  const age = preop.ageValue != null && (pediatric || preop.ageYears == null) ? { value: preop.ageValue, unit: preop.ageUnit ?? "YEARS" as const } : null
  const airway: AirwayPatient = {
    clinicalMode: pediatric ? "PEDIATRIC" : "ADULT", ageYears: preop.ageYears ?? null, age,
    weightKg: preop.weightKg ?? null, heightCm: preop.heightCm ?? null, sex: preop.sex ?? null,
  }
  return valueCheckPatient({ ageValue: age?.value, ageUnit: age?.unit, ageYears: preop.ageYears, weightKg: preop.weightKg }, airway)
}

export function ValueCheckProvider({ preop, children }: { preop: CheckedPreop | null | undefined; children: ReactNode }) {
  const patient = useMemo(() => valueCheckPatientOf(preop), [preop])
  return <PatientContext.Provider value={patient}>{children}</PatientContext.Provider>
}

/** The preop form's own patient, as typed: the age and weight are being entered on this very page. */
export function PreopValueChecks({ control, children }: { control: Control<PreopData>; children: ReactNode }) {
  const [clinicalMode, ageYears, ageValue, ageUnit, weightKg, heightCm, sex] = useWatch({
    control, name: ["clinicalMode", "ageYears", "ageValue", "ageUnit", "weightKg", "heightCm", "sex"],
  })
  const preop = useMemo(() => ({ clinicalMode, ageYears, ageValue, ageUnit, weightKg, heightCm, sex }), [clinicalMode, ageYears, ageValue, ageUnit, weightKg, heightCm, sex])
  return <ValueCheckProvider preop={preop}>{children}</ValueCheckProvider>
}

export const useValueCheckPatient = () => useContext(PatientContext)

export function useValueCheck(field: CheckedField, value: unknown): string | null {
  return valueCheck(field, value, useValueCheckPatient(), useLocale())
}

function CheckLine({ text }: { text: string | null }) {
  return text ? <p role="status" data-testid="value-check" className="mt-1 text-xs leading-tight text-amber-600 dark:text-amber-400">{text}</p> : null
}

export function ValueCheck({ field, value }: { field: CheckedField; value: unknown }) {
  return <CheckLine text={useValueCheck(field, value)} />
}

/** Both pressures under one line: a swapped pair is said before an unusual systolic. */
export function PressureCheck({ systolic, diastolic }: { systolic: unknown; diastolic: unknown }) {
  const unusual = useValueCheck("systolic", systolic)
  return <CheckLine text={pressureOrderCheck(systolic, diastolic, useLocale()) ?? unusual} />
}

export function PreopPressureCheck({ control }: { control: Control<PreopData> }) {
  const [systolic, diastolic] = useWatch({ control, name: ["bpSystolic", "bpDiastolic"] })
  return <PressureCheck systolic={systolic} diastolic={diastolic} />
}

export function LabCheck({ test, value, unit }: { test: string; value: number | null; unit: string }) {
  return <CheckLine text={labCheck(test, value, unit, useLocale())} />
}

/** `size` as the field holds it: the classic list keeps text, the smart panel a number. */
export function TubeSizeCheck({ device, size, patient }: { device: string; size: unknown; patient?: AirwayPatient }) {
  const own = useValueCheckPatient().airway
  const number = size == null || size === "" ? null : Number(size)
  return <CheckLine text={tubeSizeCheck(device, number, patient ?? own, useLocale())} />
}
