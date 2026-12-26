import { TECHNIQUE_TREE } from "./catalog/technique"
import type { TreeNode } from "./catalog/types"
import { canonicalTechnique } from "./intraop-domain"
import { parseTechniqueSides, type TechniqueSide } from "./technique-smart"

/**
 * A technique's name as a record states it (10.18.0). The menu's last level alone does not say which anaesthesia it
 * was: a spinal and an epidural are both "Lumbar". One name for the plan, the chart, the summaries and the print.
 */

/** Grouping levels of the technique menu, left out of the name. */
const TECHNIQUE_GROUPS = new Set(["REGIONAL", "NEURAXIAL", "PERIPHERAL", "BLOCK_UPPER", "BLOCK_LOWER", "BLOCK_TRUNK", "BLOCK_HEAD_NECK", "BLOCK_OPHTHALMIC"])

function treeNodes(tree: readonly TreeNode[], code: string): TreeNode[] | null {
  for (const node of tree) {
    if (node.v === code) return [node]
    const below = node.children ? treeNodes(node.children, code) : null
    if (below) return [node, ...below]
  }
  return null
}

/** Lower-case a word that is not an abbreviation ("Лумбална" but not "ТИВА"). */
const lowerFirst = (label: string) => /^\p{Lu}\p{Ll}/u.test(label) ? label.charAt(0).toLocaleLowerCase() + label.slice(1) : label

const SIDES: Record<TechniqueSide, { en: string; bg: string }> = {
  LEFT: { en: "left", bg: "ляво" }, RIGHT: { en: "right", bg: "дясно" }, BOTH: { en: "both sides", bg: "двустранно" },
}

/**
 * "Спинална анестезия: еднократна, лумбална": the technique, then its details, without the menu's grouping levels.
 * `sides` adds the recorded side of a block. A code the catalogue does not know is named by `fallback`, else as written.
 */
export function techniqueName(code: string, locale: string, options: { sides?: unknown; fallback?: (code: string) => string } = {}): string {
  if (code.startsWith("OTHER:")) return code.slice(6)
  const bg = locale.toLowerCase().startsWith("bg")
  const nodes = treeNodes(TECHNIQUE_TREE, code) ?? treeNodes(TECHNIQUE_TREE, canonicalTechnique(code))
  if (!nodes) return options.fallback?.(code) ?? code
  const own = nodes.filter((node, index) => index === nodes.length - 1 || !TECHNIQUE_GROUPS.has(node.v))
  const [head, ...details] = own.map(node => bg ? node.labelBg ?? node.label : node.label)
  const name = details.length > 0 ? `${head}: ${details.map(lowerFirst).join(", ")}` : head!
  const side = parseTechniqueSides(options.sides)[code]
  return side ? `${name} (${SIDES[side][bg ? "bg" : "en"]})` : name
}
