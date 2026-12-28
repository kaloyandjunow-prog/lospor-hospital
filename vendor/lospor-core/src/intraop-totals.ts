import { INFUSION_CATALOG } from "./catalog/intraop-infusions"
import { INTRAOP_COLUMN_MINUTES } from "./intraop-engine"
import {
  calculateFluidVolumeMl,
  type FluidEntryMode,
  type FluidRateChangeInput,
} from "./intraop-fluids"
import { infusionVolumeMl, type InfusionVolumeLike } from "./infusion-volume"
import { tciTotal, type TciModel, type TciPatient, type TciSite, type TciTotal } from "./tci"
import type { LogEvent, PumpTotalUnit, TimetableFluidTotal } from "./intraop-types"

export type TimedFluid = {
  id: string
  volume: string
  category?: string
  startCol: number
  /** Drafted for a future time: counts for nothing until its time passes. */
  planned?: boolean
}

export type TimetableLike = {
  fluids: TimedFluid[]
}

export type FluidTotals = {
  crystalloids: number
  colloids: number
  blood: number
  /**
   * Millilitres given through drug infusions, counted in the fluid balance
   * for every patient (2026-10-18). Only infusions whose pump rate is known
   * for their whole run count; a skipped syringe step adds nothing.
   * Fluids of no other category count here too (mannitol, lipid emulsion):
   * they were in no total at all, and so missing from the balance.
   */
  infusions: number
}

/** All fluid in: the categories and the drug infusions. */
export function totalFluidsInMl(totals: FluidTotals): number {
  return totals.crystalloids + totals.colloids + totals.blood + totals.infusions
}

/** An infusion's volume fields, and a TCI infusion's targets (2026-10-18). */
export type DeliveredInfusionLike = Omit<InfusionVolumeLike, "rateChanges"> & {
  name?: string
  rate?: number | string
  rateChanges?: { ts?: string; planned?: boolean; volumeRateMlPerHour?: number; rate?: number | string }[]
  tciModel?: TciModel
  tciSite?: TciSite
  tciOpioids?: boolean
  concentration?: string
  pumpTotal?: number
  pumpTotalUnit?: PumpTotalUnit
}

/**
 * The millilitres an infusion has given: its pump rates over time, or for a
 * target-controlled infusion the model's amount (or the pump's own total)
 * over the syringe strength -- which needs the patient. Null when unknown.
 */
export function deliveredInfusionVolumeMl(
  infusion: DeliveredInfusionLike,
  asOf: Date | string | number = new Date(),
  tciPatient: TciPatient | null = null,
): number | null {
  if (!infusion.tciModel) return infusionVolumeMl(infusion, asOf)
  if (infusion.planned) return 0
  const startMs = infusion.startTs ? Date.parse(infusion.startTs) : NaN
  const endMs = infusion.endTs ? Date.parse(infusion.endTs) : new Date(asOf).getTime()
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) return null
  const changes = (infusion.rateChanges ?? []).filter(change => !change.planned && change.ts && Date.parse(change.ts) <= endMs)
  const targets = [
    { atMs: startMs, target: numericRate(infusion.rate ?? 0) },
    ...changes.map(change => ({ atMs: Date.parse(change.ts!), target: numericRate(change.rate ?? 0) })),
  ]
  return tciTotal(infusion as DeliveredInfusionLike & { tciModel: TciModel }, targets, endMs, tciPatient).volumeMl
}

/** Each drug's infused millilitres, as infusionVolumesByName, TCI included. */
export function deliveredInfusionVolumesByName(
  infusions: readonly (DeliveredInfusionLike & { name: string })[],
  asOf: Date | string | number = new Date(),
  tciPatient: TciPatient | null = null,
): Map<string, number | null> {
  const byName = new Map<string, number | null>()
  for (const infusion of infusions) {
    if (infusion.planned) continue
    const volume = deliveredInfusionVolumeMl(infusion, asOf, tciPatient)
    const sum = byName.has(infusion.name) ? byName.get(infusion.name)! : 0
    byName.set(infusion.name, sum == null || volume == null ? null : Math.round((sum + volume) * 10) / 10)
  }
  return byName
}

/** Whole millilitres of the drug infusions that have a known volume. */
export function infusionsVolumeMl(
  infusions: readonly DeliveredInfusionLike[] | undefined,
  asOf: Date | string | number = new Date(),
  tciPatient: TciPatient | null = null,
): number {
  let total = 0
  for (const infusion of infusions ?? []) {
    const volume = deliveredInfusionVolumeMl(infusion, asOf, tciPatient)
    if (volume != null && volume > 0) total += volume
  }
  return Math.min(Number.MAX_SAFE_INTEGER, Math.round(total))
}

/** The fields a delivered-volume total needs; TimetableFluid satisfies it. */
export type DeliveredFluidLike = {
  name?: string
  color?: string
  concentration?: string
  bolus?: boolean
  fromRunningBag?: boolean
  category?: string
  planned?: boolean
  volume?: string
  fluidEntryMode?: FluidEntryMode
  startTs?: string
  endTs?: string
  bagVolumeMl?: number
  administeredVolumeMl?: number
  rate?: number | string
  rateChanges?: readonly FluidRateChangeInput[]
}

export type NewChartFluidEvent<TFluid extends TimedFluid = TimedFluid> = {
  fluid: TFluid
  ts: string
}

export function newChartFluidsWithTimestamps<TData extends TimetableLike>(
  previous: TData,
  next: TData,
  chartStart: Date,
): NewChartFluidEvent<TData["fluids"][number]>[] {
  const previousIds = new Set(previous.fluids.map(fluid => fluid.id))
  return next.fluids
    .filter(fluid => !previousIds.has(fluid.id))
    .map(fluid => ({
      fluid,
      ts: new Date(
        chartStart.getTime() + fluid.startCol * INTRAOP_COLUMN_MINUTES * 60_000,
      ).toISOString(),
    }))
}

const wholeMl = (value: number) => Number.isFinite(value) && value > 0 ? Math.min(Number.MAX_SAFE_INTEGER, Math.round(value)) : 0

/** What one run of a fluid had given by an instant. */
function fluidGivenBy(fluid: DeliveredFluidLike, at: Date | string | number): number {
  if (fluid.planned || fluid.fromRunningBag) return 0
  const atMs = new Date(at).getTime()
  if (fluid.startTs && Date.parse(fluid.startTs) > atMs) return 0
  const ended = !!fluid.endTs && Date.parse(fluid.endTs) <= atMs
  // The volume entered on the stop is known from the stop on; before it, what had run is calculated.
  const openRate = fluid.fluidEntryMode === "RATE" && !!fluid.endTs && !ended
  return wholeMl(calculateFluidVolumeMl({
    fluidEntryMode: fluid.fluidEntryMode,
    bagVolumeMl: fluid.bagVolumeMl,
    administeredVolumeMl: openRate ? undefined : fluid.administeredVolumeMl,
    legacyVolume: fluid.volume,
    startTs: fluid.startTs,
    endTs: ended ? fluid.endTs : at,
    rate: fluid.rate,
    rateChanges: fluid.rateChanges?.filter(change => !("planned" in change && change.planned)),
  }))
}

/** One fluid in the balance: everything of it that was given, bags, rates and boluses together. */
export type FluidProductTotal = {
  key: string
  name: string
  category?: string
  concentration?: string
  color?: string
  /** What the chart adds up to. */
  calculatedMl: number
  /** What was entered by hand, and from when; null while nothing was. */
  manualMl: number | null
  manualTs: string | null
  /** What the balance counts: the total by hand and whatever was given after it, else what was calculated. */
  countedMl: number
}

/** Saline 0.9% and saline 3% are two fluids. An old entry without a name goes by its category. */
export function fluidProductKey(fluid: { name?: string; category?: string; concentration?: string }): string {
  return `${(fluid.name?.trim() || fluid.category || "").trim().toLowerCase()}|${(fluid.concentration ?? "").trim().toLowerCase()}`
}

type CountedFluid = { fluid: DeliveredFluidLike; volumeMl: number }

function productTotals(counted: readonly CountedFluid[], manual: readonly TimetableFluidTotal[] | undefined, asOf: Date | string | number): FluidProductTotal[] {
  const byKey = new Map<string, { runs: CountedFluid[]; first: DeliveredFluidLike }>()
  for (const item of counted) {
    const key = fluidProductKey(item.fluid)
    const group = byKey.get(key)
    if (group) group.runs.push(item)
    else byKey.set(key, { runs: [item], first: item.fluid })
  }
  const asOfMs = new Date(asOf).getTime()
  return [...byKey.entries()].map(([key, { runs, first }]) => {
    const calculatedMl = Math.min(Number.MAX_SAFE_INTEGER, runs.reduce((sum, run) => sum + run.volumeMl, 0))
    const total = (manual ?? [])
      .filter(item => !item.planned && fluidProductKey(item) === key && Date.parse(item.ts) <= asOfMs)
      .sort((x, y) => Date.parse(x.ts) - Date.parse(y.ts)).pop()
    // Given after the total was read: each run's own difference, so a bag stopped short later never takes from it.
    const since = total ? runs.reduce((sum, run) => sum + Math.max(0, run.volumeMl - fluidGivenBy(run.fluid, total.ts)), 0) : 0
    return {
      key,
      name: first.name ?? "",
      ...(first.category ? { category: first.category } : {}),
      ...(first.concentration ? { concentration: first.concentration } : {}),
      ...(first.color ? { color: first.color } : {}),
      calculatedMl,
      manualMl: total ? wholeMl(total.volumeMl) : null,
      manualTs: total?.ts ?? null,
      countedMl: total ? wholeMl(total.volumeMl) + since : calculatedMl,
    }
  })
}

/** Every fluid given so far with its total, in the order each was first given. */
export function fluidProductTotals(
  timetable: { fluids?: readonly DeliveredFluidLike[]; fluidTotals?: readonly TimetableFluidTotal[] },
  asOf: Date | string | number = new Date(),
): FluidProductTotal[] {
  const given = (timetable.fluids ?? []).filter(fluid => !fluid.planned).map(fluid => ({ fluid, volumeMl: fluidGivenBy(fluid, asOf) }))
  return productTotals(given, timetable.fluidTotals, asOf)
}

/**
 * "Total given (by hand): Ringer 650 mL (calculated 500 mL)": what the summary and the printed record say beside the sums
 * when a total was entered by hand. Empty when none was.
 */
export function manualFluidTotalsText(
  timetable: Parameters<typeof fluidProductTotals>[0],
  asOf: Date | string | number,
  locale: string,
  displayName: (name: string) => string = name => name,
): string {
  const bg = locale.startsWith("bg")
  const rows = fluidProductTotals(timetable, asOf).filter(row => row.manualMl != null)
  if (rows.length === 0) return ""
  const parts = rows.map(row => `${[displayName(row.name), row.concentration].filter(Boolean).join(" ")} ${row.countedMl} mL (${bg ? "изчислено" : "calculated"} ${row.calculatedMl} mL)`)
  return `${bg ? "Общо влято (ръчно)" : "Total given (by hand)"}: ${parts.join("; ")}`
}

function categoryTotals(products: readonly FluidProductTotal[], infusions: number): FluidTotals {
  const totals: FluidTotals = { crystalloids: 0, colloids: 0, blood: 0, infusions }
  for (const product of products) {
    const field = product.category === "Crystalloids" ? "crystalloids" : product.category === "Colloids" ? "colloids"
      : product.category === "Blood products" ? "blood" : "infusions"
    totals[field] = Math.min(Number.MAX_SAFE_INTEGER, totals[field] + product.countedMl)
  }
  return totals
}

export function calculateFluidTotals(
  fluids: TimedFluid[] | undefined,
  infusions?: readonly DeliveredInfusionLike[],
  asOf: Date | string | number = new Date(),
  tciPatient: TciPatient | null = null,
  manual?: readonly TimetableFluidTotal[],
): FluidTotals {
  const given = (fluids ?? []).filter(fluid => !fluid.planned).map(fluid => ({ fluid: fluid as DeliveredFluidLike, volumeMl: wholeMl(Number(fluid.volume)) }))
  return categoryTotals(productTotals(given, manual, asOf), infusionsVolumeMl(infusions, asOf, tciPatient))
}

/**
 * Category totals from the volume actually delivered so far, not the stored
 * `volume` string.
 *
 * `calculateFluidTotals` above sums `fluid.volume`, which is only written when
 * a fluid is stopped. For a rate-mode infusion still running that field is
 * stale — often zero — so a totals view built on it silently undercounts the
 * crystalloid a patient is receiving right now. `calculateFluidVolumeMl`
 * integrates rate against the real clock instead, which is what a live view
 * has to show. Pass the same `asOf` to every fluid so one view is internally
 * consistent. A total entered by hand replaces what was calculated up to it.
 */
export function calculateDeliveredFluidTotals(
  fluids: readonly DeliveredFluidLike[] | undefined,
  asOf: Date | string | number = new Date(),
  infusions?: readonly DeliveredInfusionLike[],
  tciPatient: TciPatient | null = null,
  manual?: readonly TimetableFluidTotal[],
): FluidTotals {
  return categoryTotals(fluidProductTotals({ fluids, fluidTotals: manual }, asOf), infusionsVolumeMl(infusions, asOf, tciPatient))
}

/**
 * The log with one fluid's total set by hand, or (null) back to what is calculated. A fluid has one such total: a new one
 * replaces it, and the audit trail keeps the old.
 */
export function setFluidTotal(
  events: LogEvent[],
  product: Pick<FluidProductTotal, "name" | "category" | "concentration" | "color">,
  volumeMl: number | null,
  at: Date | string | number,
  now: Date | string | number,
  newId: () => string,
): LogEvent[] {
  const key = fluidProductKey(product)
  const others = events.filter(event => event.type !== "fluid_total" || fluidProductKey(event) !== key)
  if (volumeMl == null || !Number.isFinite(volumeMl) || volumeMl < 0) return others
  return [...others, {
    id: newId(), type: "fluid_total", ts: new Date(at).toISOString(), recordedAt: new Date(now).toISOString(),
    name: product.name, administeredVolumeMl: Math.round(volumeMl),
    ...(product.category ? { category: product.category } : {}),
    ...(product.concentration ? { concentration: product.concentration } : {}),
    ...(product.color ? { color: product.color } : {}),
  }]
}

export function fluidTotalsKey(totals: FluidTotals): string {
  return `${totals.crystalloids}|${totals.colloids}|${totals.blood}|${totals.infusions}`
}

export function fluidTotalsPatch(totals: FluidTotals): Record<string, number | null> {
  return {
    crystalloidsMl: totals.crystalloids || null,
    colloidsMl: totals.colloids || null,
    bloodMl: totals.blood || null,
    infusionsMl: totals.infusions || null,
  }
}

/**
 * The percentage in a local-anaesthetic name — "Bupivacaine 0.25%" → 0.25.
 *
 * Lived in the web intraop form only, which meant the mg-equivalent of an LA
 * infusion could be read on a desktop and not at the bedside. It is a clinical
 * conversion, so it belongs beside the totals that use it.
 */
export function parseLocalAnaestheticPercent(name: string): number | null {
  // "0,5%" is a decimal comma, not 5%; "0.5 %" has a space before the sign.
  const match = name.match(/(\d+(?:[.,]\d+)?)\s*%/)
  return match ? parseFloat(match[1].replace(",", ".")) : null
}

/**
 * Milligrams delivered for a volume of a percentage-strength solution.
 * A 1% solution is 10 mg/mL, so mg = mL × percent × 10.
 */
export function localAnaestheticMg(volumeMl: number, percent: number): number {
  return Math.round(volumeMl * percent * 10 * 100) / 100
}

/**
 * The mg-equivalent for an infusion total, or null when it is not a
 * percentage-strength local anaesthetic measured in millilitres.
 */
export function infusionLocalAnaestheticMg(name: string, total: number, unit: string): number | null {
  if (unit.toLowerCase() !== "ml") return null
  const percent = parseLocalAnaestheticPercent(name)
  return percent === null ? null : localAnaestheticMg(total, percent)
}

export type WeightBasis = "IBW" | "TBW" | "BSA_M2" | "none"
export type WeightBasisMap = Record<string, WeightBasis>

/**
 * The weight each catalogue infusion is dosed on, taken from the catalogue
 * itself (9.12.3). A hand-kept copy lived here before and disagreed with the
 * catalogue for eight per-kg drugs, so the web form (catalogue) and the PWA
 * and print (this copy) totalled the same infusion on different weights.
 */
export const DEFAULT_INFUSION_WEIGHT_BASIS: Readonly<WeightBasisMap> = Object.freeze(
  Object.fromEntries(
    INFUSION_CATALOG.flatMap(entry => {
      const basis = entry.profile.weightBasis
      return basis === "IBW" || basis === "TBW" || basis === "BSA_M2" || basis === "none"
        ? [[entry.name, basis]]
        : []
    }),
  ) as WeightBasisMap,
)

/** The basis to record on a new infusion's start event, from the library in force. */
export function infusionCalculationBasis(
  name: string,
  weightBasisMap: WeightBasisMap = DEFAULT_INFUSION_WEIGHT_BASIS,
): "FLAT" | "TBW" | "IBW" | "BSA_M2" {
  const basis = weightBasisMap[name] ?? DEFAULT_INFUSION_WEIGHT_BASIS[name] ?? "IBW"
  return basis === "none" ? "FLAT" : basis
}

export type TimetableInfusionLike = {
  name: string
  rate: number | string
  unit: string
  startCol: number
  endCol: number
  /** Real instants; with them a total is the time actually run, not whole columns. */
  startTs?: string
  endTs?: string
  rateChanges?: { col: number; rate: number | string; unit: string; ts?: string; eventId?: string; planned?: boolean }[]
  /** The basis recorded when the infusion was started; wins over any map. */
  calculationBasis?: "FLAT" | "TBW" | "IBW" | "BSA_M2"
  /** Drafted for a future time: nothing has been given yet. */
  planned?: boolean
  /** A target-controlled infusion: `rate` and the changes are targets (2026-10-18). */
  tciModel?: TciModel
  tciSite?: TciSite
  tciOpioids?: boolean
  concentration?: string
  pumpTotal?: number
  pumpTotalUnit?: PumpTotalUnit
}

export type InfusionTotal = {
  amount: number
  unit: string
  /** The weight a per-kg rate was multiplied by. */
  weightUsed: number | null
  /** Which weight that was. Differs from the drug's basis when `basisFallback`. */
  weightBasis: "IBW" | "TBW" | null
  /**
   * The drug is dosed on one weight and the other had to be used: an ideal
   * weight needs a height, and a case without one was totalled on actual
   * weight. Said, rather than labelled as the weight it was not.
   */
  basisFallback: boolean
  /** The body surface area a per-m² rate was multiplied by. */
  bsaUsed: number | null
  /**
   * A per-kg or per-m² rate with no weight or surface area recorded. The
   * amount is then per kilogram or per m² ("2.5 mcg/kg") rather than
   * multiplied by a size nobody entered.
   */
  weightMissing: boolean
  /**
   * Amounts that cannot be added to `amount`: a custom infusion switched
   * from mg/hr to mL/hr has two totals, and adding them would be wrong.
   */
  others: { amount: number; unit: string }[]
  /** A TCI infusion: the model's calculation, the pump's figure, and why there may be none. */
  tci?: TciTotal
}

function numericRate(rate: number | string): number {
  return typeof rate === "number" ? rate : parseFloat(rate) || 0
}

// Mass units convert; everything else (mL, IU, mmol) totals only with itself.
const MICROGRAMS: Record<string, number> = { ng: 0.001, mcg: 1, "µg": 1, ug: 1, mg: 1000, g: 1_000_000 }

type RateUnit = { amountUnit: string; per: "kg" | "m2" | null; perMinute: boolean }

function parseRateUnit(unit: string): RateUnit {
  const match = unit.trim().match(/^(.*?)(\/kg|\/m²|\/m2)?\/(min|hr|h)$/i)
  if (!match) return { amountUnit: unit.trim(), per: null, perMinute: false }
  const per = !match[2] ? null : match[2].toLowerCase() === "/kg" ? "kg" : "m2"
  return { amountUnit: match[1].trim(), per, perMinute: match[3].toLowerCase() === "min" }
}

function instantMs(value: string | undefined): number | null {
  if (!value) return null
  const ms = Date.parse(value)
  return Number.isFinite(ms) ? ms : null
}

const COLUMN_MS = INTRAOP_COLUMN_MINUTES * 60_000

function columnIndex(ms: number): number {
  return Math.floor(ms / COLUMN_MS)
}

function positive(value: number | null | undefined): number | null {
  return value != null && Number.isFinite(value) && value > 0 ? value : null
}

export function calcInfusionTotal(
  infusion: TimetableInfusionLike,
  ibw: number | null = null,
  tbw: number | null = null,
  weightBasisMap: WeightBasisMap = DEFAULT_INFUSION_WEIGHT_BASIS,
  bodySurfaceAreaM2: number | null = null,
  /** The patient a TCI model is worked out for; without it a TCI total cannot be made. */
  tciPatient: TciPatient | null = null,
): InfusionTotal {
  // The basis recorded on the start event wins: a library edited after the
  // infusion was given does not change what it was given on (9.12.3).
  const recorded = infusion.calculationBasis
  const basis: WeightBasis = recorded === "FLAT" ? "none"
    : recorded ?? weightBasisMap[infusion.name] ?? DEFAULT_INFUSION_WEIGHT_BASIS[infusion.name] ?? "IBW"
  const ideal = positive(ibw)
  const actual = positive(tbw)
  const bsa = positive(bodySurfaceAreaM2)
  // A per-kg rate needs a weight whatever the drug's basis says; IBW unless
  // the drug is dosed on actual weight.
  const wantsActual = basis === "TBW"
  const weight = wantsActual ? (actual ?? ideal) : (ideal ?? actual)
  const weightBasisUsed: "IBW" | "TBW" | null = weight == null ? null
    : wantsActual ? (actual != null ? "TBW" : "IBW")
      : (ideal != null ? "IBW" : "TBW")
  const intended = wantsActual ? "TBW" : "IBW"

  // Only rate changes inside the drawn bar count: a change after the end (a
  // drafted future change, or one past the case end) delivered nothing.
  const changes = (infusion.rateChanges ?? [])
    .filter(change => !change.planned && change.col <= infusion.endCol)
    .slice()
    .sort((a, b) => a.col - b.col)

  // How long each segment ran. The real instants are used when the bar has
  // them and they still sit in the bar's columns; a bar just dragged in the
  // web chart, or one saved before 9.12.3, is counted in whole columns as it
  // always was. Whole columns round both ends up, which overstated a
  // 22-minute infusion by eight minutes.
  const startMs = instantMs(infusion.startTs)
  const endMs = instantMs(infusion.endTs)
  const changeMs = changes.map(change => instantMs(change.ts))
  const timed = startMs != null && endMs != null && endMs >= startMs
    && columnIndex(endMs) - columnIndex(startMs) === infusion.endCol - infusion.startCol
    && changes.every((change, index) => {
      const ms = changeMs[index]
      return ms != null && ms >= startMs && ms <= endMs
        && columnIndex(ms) - columnIndex(startMs) === change.col - infusion.startCol
    })
  const boundaries = timed
    ? [startMs, ...changeMs.map(ms => ms!), endMs]
    : [
        infusion.startCol * COLUMN_MS,
        ...changes.map(change => change.col * COLUMN_MS),
        (infusion.endCol + 1) * COLUMN_MS,
      ]

  // A target-controlled infusion: the targets in force from each boundary,
  // run through its model (or the pump's own total).
  if (infusion.tciModel) {
    const targets = [numericRate(infusion.rate), ...changes.map(change => numericRate(change.rate))]
      .map((target, index) => ({ atMs: boundaries[index], target }))
    const tci = tciTotal(infusion as TimetableInfusionLike & { tciModel: TciModel }, infusion.planned ? [] : targets, boundaries[boundaries.length - 1], tciPatient)
    return {
      amount: infusion.planned ? 0 : tci.amount ?? 0,
      unit: tci.units.amount,
      weightUsed: null, weightBasis: null, basisFallback: false, bsaUsed: null,
      weightMissing: false, others: [], tci,
    }
  }

  const segments = [
    { rate: numericRate(infusion.rate), unit: parseRateUnit(infusion.unit) },
    ...changes.map(change => ({ rate: numericRate(change.rate), unit: parseRateUnit(change.unit) })),
  ]

  // Per kilogram or per m² stays in the unit when that size is unknown.
  const sizeFor = (unit: RateUnit) => unit.per === "kg" ? weight : unit.per === "m2" ? bsa : 1
  const suffixFor = (unit: RateUnit) =>
    unit.per === "kg" && weight == null ? "/kg" : unit.per === "m2" && bsa == null ? "/m²" : ""
  const familyOf = (unit: RateUnit) =>
    `${MICROGRAMS[unit.amountUnit.toLowerCase()] != null ? "mass" : unit.amountUnit.toLowerCase()}${suffixFor(unit)}`

  // Summed by what can be added together: mass in micrograms, anything else
  // by its own unit. The unit shown for each is the last one used, as before.
  const sums = new Map<string, { micrograms: boolean; value: number; unit: string }>()
  segments.forEach((segment, index) => {
    const minutes = Math.max(0, boundaries[index + 1] - boundaries[index]) / 60_000
    const amount = segment.rate * (segment.unit.perMinute ? minutes : minutes / 60) * (sizeFor(segment.unit) ?? 1)
    const factor = MICROGRAMS[segment.unit.amountUnit.toLowerCase()]
    const family = familyOf(segment.unit)
    const previous = sums.get(family)
    sums.set(family, {
      micrograms: factor != null,
      value: (previous?.value ?? 0) + (factor != null ? amount * factor : amount),
      unit: `${segment.unit.amountUnit}${suffixFor(segment.unit)}`,
    })
  })

  const shown = new Map([...sums].map(([family, sum]) => {
    const factor = sum.micrograms ? MICROGRAMS[sum.unit.replace(/\/(kg|m²)$/, "").toLowerCase()] : 1
    const amount = infusion.planned ? 0 : sum.value / factor
    return [family, { amount: Math.round(amount * 100) / 100, unit: sum.unit }]
  }))
  const primaryFamily = familyOf(segments[segments.length - 1].unit)
  const primary = shown.get(primaryFamily)!
  const anyPerKg = segments.some(segment => segment.unit.per === "kg")
  const anyPerM2 = segments.some(segment => segment.unit.per === "m2")

  return {
    amount: primary.amount,
    unit: primary.unit,
    weightUsed: anyPerKg && weight != null ? Math.round(weight * 10) / 10 : null,
    weightBasis: anyPerKg ? weightBasisUsed : null,
    basisFallback: anyPerKg && weightBasisUsed != null && weightBasisUsed !== intended,
    bsaUsed: anyPerM2 && bsa != null ? Math.round(bsa * 100) / 100 : null,
    weightMissing: (anyPerKg && weight == null) || (anyPerM2 && bsa == null),
    others: [...shown].filter(([family]) => family !== primaryFamily).map(([, item]) => item),
  }
}

/**
 * "250 mcg", or "250 mcg + 12 mL" when a unit switch left two totals, and
 * "540 mg (TBW)" when a drug dosed on ideal weight had to be counted on actual
 * weight. The abbreviations are the ones the record already prints beside the
 * weights, in both languages.
 */
export function formatInfusionTotal(
  total: Pick<InfusionTotal, "amount" | "unit" | "others"> & Partial<Pick<InfusionTotal, "basisFallback" | "weightBasis">>,
): string {
  const text = [total, ...total.others].map(item => `${item.amount} ${item.unit}`).join(" + ")
  return total.basisFallback && total.weightBasis ? `${text} (${total.weightBasis})` : text
}

export function calcInfusionTotals<TInfusion extends TimetableInfusionLike>(
  infusions: TInfusion[],
  ibw: number | null,
  tbw: number | null,
  weightBasisMap: WeightBasisMap = DEFAULT_INFUSION_WEIGHT_BASIS,
  bodySurfaceAreaM2: number | null = null,
  tciPatient: TciPatient | null = null,
): (InfusionTotal & { name: string; total: number })[] {
  return infusions.map(infusion => {
    const total = calcInfusionTotal(infusion, ibw, tbw, weightBasisMap, bodySurfaceAreaM2, tciPatient)
    return { ...total, name: infusion.name, total: total.amount }
  })
}

type InfusionWithEvents = TimetableInfusionLike & {
  startEventId?: string
  stopEventId?: string
  plannedStopCol?: number
  rateChanges?: { col: number; rate: number | string; unit: string; ts?: string; eventId?: string }[]
}

/**
 * A saved chart's infusions with their real instants filled in from the saved
 * event log, for charts projected before 9.12.3 carried them. Display only:
 * the stored record is not rewritten. An infusion still running at the case
 * end runs to the end; without an end time it keeps whole columns.
 */
export function withInfusionInstants<T extends InfusionWithEvents>(
  infusions: T[],
  log: { id?: string; ts?: string }[] | undefined,
  endedAt?: Date | string | null,
): T[] {
  if (!log?.length) return infusions
  const instants = new Map(log.flatMap(event => event.id && event.ts ? [[event.id, event.ts] as const] : []))
  const end = endedAt == null ? undefined : new Date(endedAt).toISOString()
  return infusions.map(infusion => {
    if (infusion.startTs) return infusion
    const startTs = infusion.startEventId ? instants.get(infusion.startEventId) : undefined
    const endTs = infusion.stopEventId && infusion.plannedStopCol == null
      ? instants.get(infusion.stopEventId)
      : end
    return {
      ...infusion,
      ...(startTs ? { startTs } : {}),
      ...(endTs ? { endTs } : {}),
      ...(infusion.rateChanges
        ? {
            rateChanges: infusion.rateChanges.map(change => ({
              ...change,
              ts: change.ts ?? (change.eventId ? instants.get(change.eventId) : undefined),
            })),
          }
        : {}),
    }
  })
}

/**
 * When a fluid is charted right after its total was entered by hand, in the same minute, it was given on top of that total.
 * Entries are stamped to the minute, the total to the moment: this puts the new entry just after it. Any other time is kept.
 */
export function fluidStampAfterTotal(events: readonly LogEvent[], product: { name?: string; category?: string; concentration?: string }, ts: string): string {
  const minute = (value: string) => Math.floor(Date.parse(value) / 60_000)
  const total = events
    .filter(event => event.type === "fluid_total" && fluidProductKey(event) === fluidProductKey(product))
    .find(event => minute(event.ts) === minute(ts) && Date.parse(event.ts) >= Date.parse(ts))
  return total ? new Date(Date.parse(total.ts) + 1).toISOString() : ts
}
