"use client"

import { useLocale } from "next-intl"
import { useCallback, useEffect, useRef, useState, type RefObject } from "react"
import { OverflowCueScroll } from "@/components/ui/OverflowCueScroll"

export type JumpSection = { id: string; label: string; missing?: boolean }

/** Under the page header, where there is no strip to clear. */
const HEADER_CLEARANCE = 96
/** Air between the strip and the heading below it. */
const HEADING_GAP = 12

/** How much of the window's top is covered once the strip is stuck there. */
function coveredTop(strip: HTMLElement | null): number {
  if (!strip || strip.offsetHeight === 0) return HEADER_CLEARANCE
  return (parseFloat(getComputedStyle(strip).top) || 0) + strip.offsetHeight + HEADING_GAP
}

/**
 * The section being read, for the highlight, and the jump to one. Read is the last section that has reached the
 * strip's lower edge, whatever the window's height. A section jumped to stays lit until the page is moved by hand:
 * near the page's end it cannot come up to the strip.
 */
export function useActiveJumpSection(ids: string[], prefix: string, stripRef?: RefObject<HTMLElement | null>) {
  const [active, setActive] = useState<string | null>(ids[0] ?? null)
  const chosen = useRef<string | null>(null)
  const key = ids.join("|")
  useEffect(() => {
    let frame = 0
    const read = () => {
      frame = 0
      const covered = coveredTop(stripRef?.current ?? null)
      let current: string | null = null
      let currentTop = -Infinity
      let first: string | null = null
      for (const id of key.split("|")) {
        const section = document.getElementById(`${prefix}${id}`)
        // A section behind another tab has no place on the page.
        if (!section || section.getClientRects().length === 0) continue
        const margin = `${covered}px`
        if (stripRef && section.style.scrollMarginTop !== margin) section.style.scrollMarginTop = margin
        first ??= id
        const top = section.getBoundingClientRect().top
        if (top <= covered + HEADING_GAP && top > currentTop) { current = id; currentTop = top }
      }
      const next = chosen.current ?? current ?? first
      if (next) setActive(next)
    }
    const schedule = () => { if (!frame) frame = requestAnimationFrame(read) }
    const byHand = () => { chosen.current = null }
    schedule()
    window.addEventListener("scroll", schedule, { passive: true })
    window.addEventListener("resize", schedule)
    const moves = ["wheel", "touchmove", "pointerdown", "keydown"] as const
    moves.forEach(name => window.addEventListener(name, byHand, { passive: true, capture: true }))
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(schedule)
    observer?.observe(document.body)
    return () => {
      if (frame) cancelAnimationFrame(frame)
      window.removeEventListener("scroll", schedule)
      window.removeEventListener("resize", schedule)
      moves.forEach(name => window.removeEventListener(name, byHand, { capture: true }))
      observer?.disconnect()
    }
  }, [key, prefix, stripRef])
  const jump = useCallback((id: string) => {
    const section = document.getElementById(`${prefix}${id}`)
    if (!section) return
    chosen.current = id
    setActive(id)
    if (stripRef) section.style.scrollMarginTop = `${coveredTop(stripRef.current)}px`
    section.scrollIntoView({ behavior: "smooth", block: "start" })
  }, [prefix, stripRef])
  return { active, jump }
}

/** Brings the lit chip to the middle of its row, as far as the row can move. */
function centreChip(chip: HTMLElement | null | undefined) {
  const rail = chip?.parentElement
  if (!chip || !rail || rail.scrollWidth <= rail.clientWidth) return
  const chipBox = chip.getBoundingClientRect(), railBox = rail.getBoundingClientRect()
  rail.scrollTo({ left: rail.scrollLeft + chipBox.left - railBox.left - (railBox.width - chipBox.width) / 2, behavior: "smooth" })
}

/**
 * The scrolling layout's sticky row of jump links (10.0.0): every case step
 * has one, so a long page is never scrolled blind. `className` adds to the
 * row, e.g. hiding it where a wider panel takes over.
 */
export function SectionJumpStrip({ sections, anchorPrefix, testId, className = "", children }: {
  sections: JumpSection[]
  anchorPrefix: string
  testId?: string
  className?: string
  /** Shown under the links: the allergy warning, where there is one. */
  children?: React.ReactNode
}) {
  const bg = useLocale().startsWith("bg")
  const stripRef = useRef<HTMLDivElement>(null)
  const { active, jump } = useActiveJumpSection(sections.map(section => section.id), anchorPrefix, stripRef)
  useEffect(() => { centreChip(stripRef.current?.querySelector<HTMLElement>("[aria-current=true]")) }, [active])
  return (
    <div ref={stripRef} className={`sticky top-20 z-[35] -mx-1 space-y-1.5 border-b border-slate-200 bg-white/95 px-1 py-1.5 backdrop-blur dark:border-[#2a2a2a] dark:bg-[#111]/95 ${className}`} data-testid={testId}>
      <OverflowCueScroll horizontal className="min-w-0" contentClassName="flex gap-1" testId={testId ? `${testId}-rail` : undefined} startLabel={bg ? "Разделите наляво" : "Scroll sections left"} endLabel={bg ? "Разделите надясно" : "Scroll sections right"}>
        {sections.map(section => (
          <button
            key={section.id}
            type="button"
            data-activity-anchor={`${anchorPrefix}${section.id}`}
            onClick={() => jump(section.id)}
            aria-current={active === section.id ? "true" : undefined}
            className={`relative shrink-0 rounded-full border px-3 py-1 text-xs font-medium pointer-coarse:min-h-11 pointer-coarse:px-4 ${
              active === section.id
                ? "border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900"
                : "border-slate-200 text-slate-600 dark:border-[#333] dark:text-slate-300"
            }`}
          >
            {section.label}
            {section.missing ? <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-red-500" /> : null}
          </button>
        ))}
      </OverflowCueScroll>
      {children}
    </div>
  )
}
