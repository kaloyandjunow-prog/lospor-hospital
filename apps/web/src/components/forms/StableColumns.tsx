"use client"

import { Children, Fragment, cloneElement, isValidElement, type ReactElement, type ReactNode } from "react"
import { Separator } from "@/components/ui/separator"

/**
 * Two columns whose content does not move when an answer is given.
 *
 * CSS multi-column layout (\`columns-2\`) balances by height, so every answer that makes an item taller or shorter (the allergens
 * box opening, a details field appearing) re-balances the columns and the questions jump between them. Here the items are
 * dealt out once, by count: the first half in the left column, the rest in the right. A question switched on or off in the
 * profile moves the split by at most one item; answering never moves anything.
 *
 * Separators are left out in two columns (they only divide a single list). Below the wide breakpoint the two columns stack
 * as one list in the same order.
 */
export function StableColumns({ children, columns }: { children: ReactNode; columns: boolean }) {
  if (!columns) return <div className="space-y-3">{children}</div>
  const items = flatten(children).filter(child => !(isValidElement(child) && child.type === Separator))
  const half = Math.ceil(items.length / 2)
  return (
    <div className="grid grid-cols-1 gap-y-3 lg:grid-cols-2 lg:gap-x-10" data-testid="stable-columns">
      <div className="min-w-0 space-y-3" data-testid="stable-columns-left">{items.slice(0, half)}</div>
      <div className="min-w-0 space-y-3" data-testid="stable-columns-right">{items.slice(half)}</div>
    </div>
  )
}

/**
 * The items, with fragments opened: a group written as <>...</> is several items, not one, and its separators are dropped too.
 * Each keeps a key of its own, the fragment's path in front, so two groups never give two items the same key.
 */
function flatten(children: ReactNode, prefix = ""): ReactNode[] {
  return Children.toArray(children).flatMap(child => {
    if (!isValidElement(child)) return [child]
    const key = `${prefix}${String(child.key ?? "")}`
    if (child.type === Fragment) return flatten((child as ReactElement<{ children?: ReactNode }>).props.children, `${key}/`)
    return [prefix ? cloneElement(child, { key }) : child]
  })
}
