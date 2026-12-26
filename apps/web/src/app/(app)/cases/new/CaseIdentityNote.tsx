"use client"

import { useTranslations } from "next-intl"
import { useAuthenticationCapability } from "@/lib/authentication-capability"

/** The case's heading: the patient typed for the protocol, or "new case", with what is kept of them below. */
export function CaseTitle({ patientName, patientId }: { patientName?: string | null; patientId?: string | null }) {
  const t = useTranslations()
  return <div className="flex-1">
    <h1 className="text-xl sm:text-2xl font-bold text-slate-800">
      {patientName
        ? <>{patientName}{patientId && <span className="text-slate-400 font-normal text-lg"> — {t("case.patientIdShort", { id: patientId })}</span>}</>
        : t("case.newTitle")}
    </h1>
    <CaseIdentityNote />
  </div>
}

/**
 * What happens to the patient's name and identifiers. The public version keeps neither; a hospital's own installation
 * keeps the record number and the ЕГН, encrypted, and never the name. The hospital is told by the same boundary as the
 * login; until it is known nothing is claimed.
 */
export function CaseIdentityNote() {
  const t = useTranslations()
  const { capability } = useAuthenticationCapability()
  return <p data-testid="case-identity-note" className="text-slate-500 text-xs sm:text-sm mt-0.5">
    {!capability ? "\u00a0" : t(capability.loginIdentifier === "USERNAME" ? "case.newSubtitleHospital" : "case.newSubtitle")}
  </p>
}
