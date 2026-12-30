/** Dates as a screen writes them, in the language of the app and not of the browser. */
const tag = (locale: string) => locale === "bg" ? "bg-BG" : "en-GB"

export const longDate = (value: string | Date, locale: string): string =>
  new Date(value).toLocaleDateString(tag(locale), { day: "numeric", month: "long", year: "numeric" })

export const longDateTime = (value: string | Date, locale: string): string =>
  new Date(value).toLocaleString(tag(locale), { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
