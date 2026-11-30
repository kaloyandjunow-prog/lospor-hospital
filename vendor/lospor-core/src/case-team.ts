/**
 * Who is on a case, as the dashboard row says it (10.9.0): the doctor the case belongs to, then its anaesthesia nurses.
 * "Д-р" or a title is not added: names are shown as the accounts hold them. Empty when there is nobody to name.
 */
export function caseTeamLabel(
  doctor: string | null | undefined,
  nurses: readonly (string | null | undefined)[] | null | undefined,
  locale: "bg" | "en",
): string {
  const named = (nurses ?? []).map(name => name?.trim()).filter((name): name is string => !!name)
  const parts: string[] = []
  if (doctor?.trim()) parts.push(doctor.trim())
  if (named.length) {
    const word = locale === "bg" ? (named.length === 1 ? "сестра" : "сестри") : (named.length === 1 ? "nurse" : "nurses")
    parts.push(`${word} ${named.join(", ")}`)
  }
  return parts.join(" · ")
}
