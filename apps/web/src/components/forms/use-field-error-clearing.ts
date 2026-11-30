import { useEffect, useRef, type Dispatch, type SetStateAction } from "react"
import type { UseFormWatch } from "react-hook-form"
import { stillMissingPreopFields } from "@/lib/preop-validation"
import type { PreopVitalsRequirement } from "@lospor/core/clinical-validation"
import type { PreopData } from "@/components/forms/preopSchema"

/**
 * A field marked red because it was missing goes back to normal as soon as it is filled (10.9.0), not only when the whole form is
 * submitted again. One marked red because its value is invalid (a systolic of 4000) stays red until the next submit: being filled in
 * is not what it lacks. The form records which of its marked fields are invalid in the returned ref when it is submitted.
 */
export function useFieldErrorClearing({ fieldErrors, setFieldErrors, watch, vitalsUTO, airwayUTO, vitalsRequired }: {
  fieldErrors: Set<string>
  setFieldErrors: Dispatch<SetStateAction<Set<string>>>
  watch: UseFormWatch<PreopData>
  vitalsUTO: Set<string>
  airwayUTO: boolean
  vitalsRequired?: PreopVitalsRequirement
}) {
  const invalidFieldsRef = useRef<Set<string>>(new Set())
  useEffect(() => {
    if (fieldErrors.size === 0) return
    const subscription = watch(values => {
      const missing = new Set([...fieldErrors].filter(key => !invalidFieldsRef.current.has(key)))
      const still = stillMissingPreopFields(missing, values as PreopData, vitalsUTO, airwayUTO, vitalsRequired)
      for (const key of fieldErrors) if (invalidFieldsRef.current.has(key)) still.add(key)
      setFieldErrors(previous => still.size === previous.size ? previous : still)
    })
    return () => subscription.unsubscribe()
  }, [fieldErrors, setFieldErrors, watch, vitalsUTO, airwayUTO, vitalsRequired])
  return invalidFieldsRef
}
