import "server-only"

import type { Prisma } from "@/generated/prisma/client"
import { logAuditInTransaction } from "@/lib/audit"
import { resolvePatientLink } from "@/lib/hospital/patient-link"
import { EHR_NATIONAL_ID_ITEM_KEY, openImportNationalId } from "@/lib/hospital/ehr-national-id"

export type NationalIdLinkResult =
  | { linked: true; masked: string }
  | { linked: false; reason: "not-staged" | "no-admission" | "already-linked" | "refused" | "finalized" | "unverified" | "other-patient" }

/**
 * Link the ЕГН the hospital system holds to the case's admission, as the clinician accepted it (Hospital 1.15).
 *
 * The same act as "Add ЕГН" on the case: the person's link is filled in only where the admission has none, never repointed. A
 * different person already recorded is left alone and said so. Nothing is written to the clinical record, and the number itself
 * is opened here and goes no further than the link: the answer carries only its masked form.
 */
export async function linkImportedNationalId(
  tx: Prisma.TransactionClient,
  input: { importId: string; institutionId: string; caseId: string; userId: string },
): Promise<NationalIdLinkResult> {
  const staged = await tx.ehrImportField.findFirst({
    where: {
      importId: input.importId,
      itemKey: EHR_NATIONAL_ID_ITEM_KEY,
      status: "PENDING",
      import: { institutionId: input.institutionId, status: "PENDING" },
    },
    select: {
      proposedValue: true,
      import: { select: { identifierHash: true, identifierType: true, hashVersion: true, identityUnverified: true } },
    },
  })
  const egn = staged ? openImportNationalId(input.institutionId, staged.proposedValue) : null
  if (!staged || !egn) return { linked: false, reason: "not-staged" }

  const kase = await tx.case.findFirst({
    where: { id: input.caseId, institutionId: input.institutionId },
    select: {
      status: true,
      patientLink: { select: { id: true, personLinkId: true, institutionId: true, identifierHash: true, identifierType: true, hashVersion: true } },
    },
  })
  // A finalised case is never changed afterwards, its admission included: the same refusal as Add ЕГН (CASE_FINALIZED).
  if (kase?.status === "COMPLETE") return { linked: false, reason: "finalized" }
  const admission = kase?.patientLink
  if (!admission || admission.institutionId !== input.institutionId) return { linked: false, reason: "no-admission" }
  // Only the hospital system's number for this case's own patient: the import was found for the same record number (the same
  // hash, type and numbering), and its patient was matched by more than the record number alone. Anything else could put
  // another patient's ЕГН on this admission and join the two.
  if (staged.import.identityUnverified) return { linked: false, reason: "unverified" }
  if (staged.import.identifierHash !== admission.identifierHash || staged.import.identifierType !== admission.identifierType
    || staged.import.hashVersion !== admission.hashVersion) {
    return { linked: false, reason: "other-patient" }
  }

  let person
  try {
    person = await resolvePatientLink(tx, input.institutionId, egn, input.userId, "EGN")
  } catch {
    // The site's policy refuses national identifiers, or the number was not acceptable: nothing is linked.
    return { linked: false, reason: "refused" }
  }
  if (admission.personLinkId) {
    return admission.personLinkId === person.id
      ? { linked: true, masked: person.maskedIdentifier }
      : { linked: false, reason: "already-linked" }
  }
  const updated = await tx.patientLink.updateMany({
    where: { id: admission.id, personLinkId: null },
    data: { personLinkId: person.id },
  })
  if (updated.count === 0) return { linked: false, reason: "already-linked" }
  // Opaque link ids only: neither the number nor its masked form goes to the audit log.
  await logAuditInTransaction(tx, input.userId, "CASE_PATIENT_PERSON_LINKED", input.caseId, {
    admissionLinkId: admission.id,
    personLinkId: person.id,
    via: "ehr-import",
  })
  return { linked: true, masked: person.maskedIdentifier }
}
