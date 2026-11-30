import { isTypedDiagnosis } from "@lospor/core/preop-orders"

/**
 * The extra row of a diagnosis or comorbidity field where the hospital lets it be typed as written (10.9.0): what was typed
 * is the last row of the dropdown, and a comma makes each part its own pill. Such a pill carries no ICD-10 code and is
 * marked as typed; it is exported as the text that was written.
 */
export function diagnosisFreeTextRow(t: (key: string, values?: Record<string, string>) => string) {
  return {
    label: (typed: string) => t("preop.diagnosisAddTyped", { typed }),
    typedMark: t("preop.diagnosisTypedMark"),
    isTyped: isTypedDiagnosis,
  }
}
