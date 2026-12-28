import { localAnaestheticFormulationLabel } from "./catalog/dose-profile"
import { administrationRouteLabel, normalizeAdministrationRoute } from "./clinical-rule-vocabulary"
import type { LogEvent } from "./intraop-types"
import { TCI_MODEL_LABELS } from "./tci-models"

/**
 * What a dose or a rate means beyond its number (10.18.0): "2 mL" of bupivacaine says neither how strong it was nor where
 * it went. Everything here is already saved with the entry; this is the one place that puts it into words.
 */
type Entry = Omit<Partial<LogEvent>, "type"> & { type?: string }

const isVolume = (unit: string | undefined) => /^\s*(ml|мл)/i.test(unit ?? "")
const perBodySize = (unit: string | undefined) => /\/\s*(kg|m2|m²)/i.test(unit ?? "")

/** The strength, the baricity and the route; an ordinary intravenous route goes without saying. */
export function mixtureParts(entry: { concentration?: string; formulation?: string; route?: string }, locale: string): string[] {
  const lang = locale.toLowerCase().startsWith("bg") ? "bg" : "en"
  const code = entry.route ? normalizeAdministrationRoute(entry.route) : null
  const route = code ? administrationRouteLabel(code, lang) : entry.route
  return [
    entry.concentration || null,
    entry.formulation ? localAnaestheticFormulationLabel(entry.formulation, lang).toLocaleLowerCase() : null,
    !route || code === "IV" ? null : code ? route.toLocaleLowerCase() : route,
  ].filter((part): part is string => !!part)
}

/** "0.5%, хипербаричен, интратекално"; "TCI Ce, Schnider"; "6 mL/h, IBW 52 kg". Null when the number says it all. */
export function chartedEntryDetail(entry: Entry, locale: string): string | null {
  const bg = locale.toLowerCase().startsWith("bg")
  const parts: string[] = []
  const named = (concentration: string | undefined) => concentration && (entry.name ?? "").includes(concentration) ? undefined : concentration
  switch (entry.type) {
    case "drug":
      parts.push(...mixtureParts({ concentration: named(entry.concentration), formulation: entry.formulation, route: entry.drugRoute }, locale))
      break
    case "infusion_start":
    case "infusion_rate":
      if (entry.tciModel) parts.push(`TCI ${entry.tciSite === "PLASMA" ? "Cp" : "Ce"}`, TCI_MODEL_LABELS[entry.tciModel] ?? entry.tciModel)
      parts.push(...mixtureParts({ concentration: named(entry.concentration), formulation: entry.formulation, route: entry.drugRoute }, locale))
      if (entry.volumeRateMlPerHour != null && !isVolume(entry.unit)) parts.push(`${entry.volumeRateMlPerHour} mL/h`)
      if (perBodySize(entry.unit) && entry.calculationWeightKg != null && (entry.calculationBasis === "IBW" || entry.calculationBasis === "TBW")) {
        parts.push(`${entry.calculationBasis} ${Math.round(entry.calculationWeightKg * 10) / 10} kg`)
      }
      break
    case "infusion_stop":
      if (entry.pumpTotal != null) parts.push(`${bg ? "по помпата" : "pump total"} ${entry.pumpTotal} ${entry.pumpTotalUnit ?? ""}`.trim())
      break
    case "fluid_start":
    case "fluid_rate":
      if (named(entry.concentration)) parts.push(entry.concentration!)
      if (entry.bolus && entry.fromRunningBag) parts.push(bg ? "от същия сак" : "from the same bag")
      break
  }
  return parts.length > 0 ? parts.join(", ") : null
}

/** A dose or rate given in millilitres with its strength: "2 mL 0.5%". The strength is what turns the volume into a dose. */
export function amountWithStrength(amount: string, unit: string | undefined, concentration: string | undefined): string {
  return concentration && isVolume(unit) ? `${amount} ${concentration}` : amount
}
