import { useLocale } from "next-intl"
import { longDate } from "@/lib/screen-date"

/** A date in the language of the app ("5 ноември 2026 г."), not of the browser. */
export function LongDate({ at }: { at: string | Date }) {
  return <>{longDate(at, useLocale())}</>
}
