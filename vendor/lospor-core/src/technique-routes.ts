import { normalizeAdministrationRoute } from "./clinical-rule-vocabulary"
import { canonicalTechnique, techniqueFamily } from "./intraop-domain"

/**
 * Where a local anaesthetic most likely goes in this case (10.18.0): into the block that is being done. It only orders
 * the routes, so the sheet opens on the technique's own; every other route stays a tap away.
 */
const LOCAL_ANAESTHETICS = new Set(["Lidocaine", "Bupivacaine", "Levobupivacaine", "Ropivacaine", "Mepivacaine", "Prilocaine", "Chloroprocaine", "Tetracaine / Amethocaine"].map(name => name.toLowerCase()))

export const isLocalAnaesthetic = (name: string): boolean => LOCAL_ANAESTHETICS.has(name.trim().toLowerCase())

/** A pump runs into the spinal space only with a catheter there: a single shot is over once it is given. */
export type RouteUse = "bolus" | "infusion"

/** The routes the techniques use, in the order the techniques were chosen. */
export function routesOfTechniques(techniques: readonly string[] | null | undefined, use: RouteUse = "bolus"): string[] {
  const out: string[] = []
  for (const technique of techniques ?? []) {
    const code = canonicalTechnique(technique)
    const family = techniqueFamily(code)
    if (code.startsWith("SPINAL")) { if (use === "bolus" || code.startsWith("SPINAL_CONT")) out.push("INTRATHECAL") }
    else if (code.startsWith("CSE")) out.push(...(use === "bolus" ? ["INTRATHECAL", "EPIDURAL"] : ["EPIDURAL"]))
    else if (code.startsWith("EPIDURAL") || code === "DPE") out.push("EPIDURAL")
    else if (code === "BLOCK_BIER") out.push("IV")
    else if (code === "BLOCK_TOPICAL_EYE") out.push("TOPICAL")
    else if (family === "block") out.push("PERINEURAL")
    else if (family === "local") out.push("INFILTRATION")
  }
  return [...new Set(out)]
}

const codeOf = (route: string) => normalizeAdministrationRoute(route) ?? route

/** The medicine's routes with the technique's own first. Unchanged for anything that is not a local anaesthetic. */
export function routesForTechniques<T extends string>(name: string, routes: readonly T[], techniques: readonly string[] | null | undefined, use: RouteUse = "bolus"): T[] {
  if (!isLocalAnaesthetic(name)) return [...routes]
  // Intravenous lidocaine belongs to a general anaesthetic as much as the block does: its usual order stays.
  if (routes.some(route => codeOf(route) === "IV") && (techniques ?? []).some(technique => techniqueFamily(technique) === "general")) return [...routes]
  const wanted = routesOfTechniques(techniques, use)
  const first = wanted.flatMap(code => routes.filter(route => codeOf(route) === code))
  return [...first, ...routes.filter(route => !first.includes(route))]
}

/** The route a local anaesthetic opens on in this case; undefined when the case does not say. */
export function techniqueRouteFor(name: string, routes: readonly string[], techniques: readonly string[] | null | undefined, use: RouteUse = "bolus"): string | undefined {
  const ordered = routesForTechniques(name, routes, techniques, use)
  // The first of the technique's routes that this medicine has; none when its own order was kept.
  return routesOfTechniques(techniques, use).includes(codeOf(ordered[0] ?? "")) && isLocalAnaesthetic(name) ? ordered[0] : undefined
}

const SWALLOWED = new Set(["PO", "PR", "SL", "BUCCAL", "ENTERAL"])

/**
 * The route a medicine opens on during the operation when none was named: the vein, where the library starts it by mouth
 * or rectally but lists the vein too (a child's paracetamol). The other routes stay a tap away. Undefined: the usual one.
 */
export function intraopFirstRoute(routes: readonly string[], usual: string | null | undefined): string | undefined {
  return SWALLOWED.has(codeOf(usual ?? routes[0] ?? "")) ? routes.find(route => codeOf(route) === "IV") : undefined
}

/** A map of routes by medicine, as the apps hold it, reordered for the case. The same object when nothing changes. */
export function routeMapForTechniques<M extends Record<string, string[]>>(map: M, techniques: readonly string[] | null | undefined, use: RouteUse = "bolus"): M {
  if (routesOfTechniques(techniques, use).length === 0) return map
  return Object.fromEntries(Object.entries(map).map(([name, routes]) => [name, routesForTechniques(name, routes, techniques, use)])) as M
}
