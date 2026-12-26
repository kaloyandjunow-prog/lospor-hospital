"use client"

import { useTranslations } from "next-intl"

/** Said when the ward is chosen before the recovery score allows it, or without a score. */
export function PostopWardWarning({ score, scale }: { score: number | null; scale: "Steward" | "Aldrete" }) {
  const t = useTranslations()
  return (
    <p role="alert" data-testid="postop-ward-warning" className="text-sm font-semibold text-amber-700 dark:text-amber-300">
      ⚠ {score == null ? t("postop.wardNoScore") : t("postop.wardNotReady", { score: `${scale} ${score}` })}
    </p>
  )
}
