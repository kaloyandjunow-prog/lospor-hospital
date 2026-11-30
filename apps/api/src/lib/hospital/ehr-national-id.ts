import {
  encryptPatientIdentifier,
  decryptPatientIdentifier,
  isValidEgn,
  maskPatientIdentifier,
  normalizePatientIdentifier,
  PATIENT_IDENTIFIER_KEY_VERSION,
  patientIdentifierHash,
} from "@/lib/hospital/patient-identity"

/**
 * The ЕГН the hospital system holds for a patient (2026-11-30), offered for review as a link, never stored in the clinical data.
 *
 * It travels as one more reviewable item of the import, in its own section ("identity"): sealed the way a patient link is,
 * under the institution and the number's hash, with only its masked form readable. Accepting it links the person to the case's
 * admission through the same call the "Add ЕГН" button makes; declining records the refusal like any other item. The age and the
 * sex the hospital system gives are proposed on their own, from whatever that system sends: a date of birth, an age, a gender,
 * or this number. None needs another, and one contradicting another is no error: each is a proposal the clinician reads.
 */
export const EHR_IDENTITY_SECTION = "identity"
export const EHR_NATIONAL_ID_KEY = "nationalId"
export const EHR_NATIONAL_ID_ITEM_KEY = "identity:nationalId"

/** The ЕГН in a FHIR Patient's identifiers: the one under the system this site configured for it, when it is a valid ЕГН. */
export function fhirNationalId(resource: unknown, system: string | null | undefined): string | null {
  if (!system || !resource || typeof resource !== "object") return null
  const identifiers = (resource as { identifier?: unknown }).identifier
  if (!Array.isArray(identifiers)) return null
  for (const entry of identifiers) {
    if (!entry || typeof entry !== "object") continue
    const { system: entrySystem, value } = entry as { system?: unknown; value?: unknown }
    if (entrySystem !== system || typeof value !== "string") continue
    const digits = value.replace(/\s+/g, "")
    if (isValidEgn(digits)) return digits
  }
  return null
}

/** The sex an ЕГН records: its ninth digit is even for a man and odd for a woman. */
export function sexFromEgn(egn: string | null | undefined): "MALE" | "FEMALE" | null {
  if (!egn) return null
  const digits = egn.replace(/\s+/g, "")
  if (!isValidEgn(digits)) return null
  return Number(digits[8]) % 2 === 0 ? "MALE" : "FEMALE"
}

export type SealedImportNationalId = {
  masked: string
  ciphertext: string
  nonce: string
  authTag: string
  hash: string
  keyVersion: number
}

/** A valid ЕГН sealed for staging, or null when it is not one. */
export function sealImportNationalId(institutionId: string, egn: string): SealedImportNationalId | null {
  const digits = egn.replace(/\s+/g, "")
  if (!isValidEgn(digits)) return null
  const normalized = normalizePatientIdentifier(digits)
  const hash = patientIdentifierHash(institutionId, normalized, { identifierType: "EGN", identifierYear: 0 })
  const sealed = encryptPatientIdentifier(normalized, { institutionId, identifierHash: hash })
  return { masked: maskPatientIdentifier(normalized), ...sealed, hash, keyVersion: PATIENT_IDENTIFIER_KEY_VERSION }
}

/** The ЕГН a staged item holds, opened for the link; null for anything that is not a sealed ЕГН of this institution. */
export function openImportNationalId(institutionId: string, stored: unknown): string | null {
  if (!stored || typeof stored !== "object") return null
  const value = stored as Partial<SealedImportNationalId>
  if (typeof value.ciphertext !== "string" || typeof value.nonce !== "string" || typeof value.authTag !== "string" || typeof value.hash !== "string") return null
  try {
    const egn = decryptPatientIdentifier(
      { ciphertext: value.ciphertext, nonce: value.nonce, authTag: value.authTag },
      { keyVersion: value.keyVersion ?? PATIENT_IDENTIFIER_KEY_VERSION, binding: { institutionId, identifierHash: value.hash } },
    )
    return isValidEgn(egn) ? egn : null
  } catch {
    return null
  }
}

/** What leaves the server about a staged ЕГН: its masked form, never the number. */
export function maskedImportNationalId(stored: unknown): string | null {
  const masked = stored && typeof stored === "object" ? (stored as { masked?: unknown }).masked : null
  return typeof masked === "string" && masked.includes("*") ? masked : null
}
