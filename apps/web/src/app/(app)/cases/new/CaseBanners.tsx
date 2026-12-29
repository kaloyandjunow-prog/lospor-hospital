"use client"

import { WatchingBanner } from "@/components/WatchingBanner"
import { CasePresenceBanner } from "@/components/CasePresenceBanner"
import { EditConflictDialog } from "@/components/EditConflictDialog"
import { CaseActivityLayer } from "@/components/case-activity/CaseActivityLayer"

const PART_OF_STEP = ["preop", "intraop", "postop"] as const

/**
 * What the case page says about the other people on the case: watching (someone holds it), who has it open
 * (10.8.0), and, while the hospital has editing cues on, who is where and who changed what (10.15.0).
 */
export function CaseBanners({ isWatching, holderName, onTakeover, caseId, presence, step }: {
  isWatching: boolean
  holderName: string | null
  onTakeover: () => void
  caseId: string | null
  presence: boolean
  /** The case step on screen: 0 preop, 1 intraop, 2 postop. */
  step?: number
}) {
  return (
    <>
      {isWatching && <WatchingBanner onTakeover={onTakeover} holderName={holderName} />}
      <CasePresenceBanner caseId={caseId} enabled={presence} />
      <EditConflictDialog />
      <CaseActivityLayer caseId={caseId} part={step == null ? null : PART_OF_STEP[step] ?? null} enabled={presence} />
    </>
  )
}
