import { useTranslations } from "next-intl"
import { LongDate } from "@/components/LongDate"

/** An approved head of department, and since when. */
export function HeadApproved({ since }: { since?: string | null }) {
  const t = useTranslations()
  return (
    <div className="rounded-lg border border-green-200 dark:border-green-800 bg-green-50 dark:bg-green-900/20 px-4 py-3">
      <p className="text-sm font-semibold text-green-700 dark:text-green-300">{t("settings.hodApproved")}</p>
      {since && <p className="text-xs text-green-600 dark:text-green-400 mt-0.5">{t("settings.hodSince")} <LongDate at={since} /></p>}
    </div>
  )
}
