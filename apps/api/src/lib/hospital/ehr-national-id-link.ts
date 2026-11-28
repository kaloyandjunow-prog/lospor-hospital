import "server-only"

import type { Prisma } from "@/generated/prisma/client"
import { logAuditInTransaction } from "@/lib/audit"
import { resolvePatientLink } from "@/lib/hospital/patient-link"
import { EHR_NATIONAL_ID_ITEM_KEY, openImportNationalId } from "@/lib/hospital/ehr-national-id"

export type NationalIdLinkResult =
  | { linked: true; masked: string }
  | { linked: false; reason: "not-staged" | "no-admission" | "already-linked" | "refused" }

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
    select: { proposedValue: true },
  })
  const egn = staged ? openImportNationalId(input.institutionId, staged.proposedValue) : null
  if (!egn) return { linked: false, reason: "not-staged" }

  const kase = await tx.case.findFirst({
    where: { id: input.caseId, institutionId: input.institutionId },
    select: { patientLink: { select: { id: true, personLinkId: true } } },
  })
  const admission = kase?.patientLink
  if (!admission) return { linked: false, reason: "no-admission" }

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
