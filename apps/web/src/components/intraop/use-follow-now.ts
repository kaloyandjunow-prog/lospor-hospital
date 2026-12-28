import { useEffect, useRef, type RefObject } from "react"
import { formLooksBusy } from "@/lib/chart-live-pull"
import { ROW_COLS, hourStripScrollLeft } from "@/components/intraop/timetable-layout"

/**
 * Keeps the column of now in view. The page moves only when a new hour row begins, and only for someone looking at the
 * chart with nothing in hand: it used to jump every five minutes, also from another section and from under a box being
 * typed in (10.19.2).
 */
export function useFollowNow({ nowCol, caseStarted, colW, rowsContainerRef }: {
  nowCol: number | null
  /** Nothing scrolls by itself until the case has started. */
  caseStarted: boolean
  colW: number
  rowsContainerRef: RefObject<HTMLDivElement | null>
}) {
  const activeRowRef = useRef<HTMLDivElement>(null)
  /** The hour rows in a window too narrow for twelve columns: they scroll sideways together. */
  const hourStripRef = useRef<HTMLDivElement>(null)
  const scrolledRowRef = useRef<number | null>(null)
  useEffect(() => {
    if (!caseStarted || nowCol == null) return
    const strip = hourStripRef.current
    if (strip && strip.scrollWidth > strip.clientWidth) {
      const left = hourStripScrollLeft({ nowCol, colW, scrollLeft: strip.scrollLeft, clientWidth: strip.clientWidth })
      if (left != null) strip.scrollLeft = left
    }
    const row = Math.floor(nowCol / ROW_COLS)
    if (scrolledRowRef.current === row) return
    const first = scrolledRowRef.current === null
    scrolledRowRef.current = row
    if (!first) {
      const box = rowsContainerRef.current?.getBoundingClientRect()
      const middle = window.innerHeight / 2
      if (!box || box.top > middle || box.bottom < middle || formLooksBusy()) return
    }
    activeRowRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" })
  }, [nowCol, caseStarted, colW, rowsContainerRef])
  return { activeRowRef, hourStripRef }
}
