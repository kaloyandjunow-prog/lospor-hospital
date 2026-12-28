"use client"

import { softBreaks } from "./fit-label"
import type { TimetableFluid } from "@/types/timetable"
import { ttCell, ttLane, ttPoint } from "./chart-cursor"
import { SaveMark } from "./SaveMark"
import { useTimetableMenu } from "./TimetableMenuHost"
import { useIntraopUiCopy } from "./ui-copy"

/**
 * Fluid boluses: a volume given at once is a point on the chart, not a bar, so it has a row of its own under the fluid
 * lanes. A click opens the entry's menu (Edit / Move / Delete), as a drug's does.
 */
export function FluidBolusLane({ boluses, labelWidth, rowLabelClass, rowCols, colW, displayFluidName }: {
  boluses: readonly TimetableFluid[]
  labelWidth: number
  rowLabelClass: string
  rowCols: number[]
  colW: number
  displayFluidName: (name: string) => string
}) {
  const copy = useIntraopUiCopy()
  const menu = useTimetableMenu()
  if (boluses.length === 0) return null
  return (
    <div {...ttLane("fluid-boluses")} data-testid="fluid-bolus-lane" className="flex min-h-[44px] border-t border-slate-100 dark:border-[#2a2a2a]">
      <div data-tt-label style={{ width: labelWidth, minWidth: labelWidth }} className={`${rowLabelClass} py-3 flex items-start justify-end`}>{copy.fluid.boluses}</div>
      {rowCols.map(ci => (
        <div key={ci} style={{ width: colW, minWidth: colW }} {...ttCell(ci)} className="space-y-0.5 border-l border-slate-100 px-1 py-1 dark:border-[#2a2a2a]">
          {boluses.filter(item => item.startCol === ci).map(item => {
            const name = [displayFluidName(item.name), item.concentration].filter(Boolean).join(" ")
            const title = `${name} ${item.bagVolumeMl ?? item.volume} mL${item.fromRunningBag ? ` (${copy.fluid.fromSameBag})` : ""}`
            return (
              <button key={item.id} type="button" {...ttPoint(item.startEventId)} title={title}
                onClick={event => { event.stopPropagation(); if (item.startEventId) menu?.openPoint({ eventId: item.startEventId, rect: event.currentTarget.getBoundingClientRect(), title }) }}
                className={`relative block w-full rounded border bg-cyan-50 px-1.5 py-1 text-left hover:brightness-95 dark:bg-cyan-950/40 dark:hover:brightness-125 ${item.planned ? "border-dashed opacity-50" : ""}`}
                style={{ borderColor: item.color }}>
                <SaveMark eventIds={[item.startEventId]} />
                <span className="line-clamp-3 break-words hyphens-manual text-xs font-semibold leading-tight text-cyan-800 dark:text-cyan-200">{softBreaks(name)}</span>
                <span className="block whitespace-nowrap font-mono text-xs tracking-tighter text-cyan-800 opacity-90 dark:text-cyan-200">{item.bagVolumeMl ?? item.volume} mL</span>
              </button>
            )
          })}
        </div>
      ))}
    </div>
  )
}
