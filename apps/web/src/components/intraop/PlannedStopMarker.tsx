"use client"

import { TOUCH_GRIP } from "./touch-drag"
import { useTranslations } from "next-intl"

/**
 * Where a stop saved for a future time will fall (1.4.9). The bar itself ends
 * at now; this marks the row the stop takes effect in. It becomes a real stop
 * when its time comes.
 */
/**
 * A rate or setting change dated after now (9.13.0): drawn where it will
 * apply, with its new value, and applied to nothing until its time.
 */
export function PlannedChangeMarker({ value }: { value: string }) {
  const t = useTranslations("intraop.timelineRules")
  const label = `${t("plannedChange")} · ${value}`
  // The value is written beside the line, not only in a tooltip that a
  // touch screen never shows (10.0.0).
  return (
    <>
      <span
        title={label}
        aria-label={label}
        data-testid="planned-change-marker"
        className="pointer-events-none absolute inset-y-1 left-0.5 z-10 w-1 rounded-sm border border-dashed border-sky-500 bg-sky-400/40"
      />
      <span
        aria-hidden
        data-testid="planned-change-value"
        className="pointer-events-none absolute top-0.5 left-2.5 z-30 whitespace-nowrap rounded-sm bg-white/80 px-0.5 text-xs font-bold leading-tight text-sky-600 dark:bg-black/50 dark:text-sky-400"
      >
        → {value}
      </span>
    </>
  )
}

/** Where the end will fall while its grip is dragged (10.9.0): shown at once, in the cell the pointer is over, even before it leaves the first one. */
export function DragEndGhost() {
  return (
    <span
      aria-hidden
      data-testid="drag-end-ghost"
      className="pointer-events-none absolute inset-y-0 right-0 z-30 w-1.5 rounded-sm border-2 border-dashed border-sky-500 bg-sky-400/30"
    />
  )
}

/** The handle that moves a planned stop: it sits on the dashed line where the end is planned, not on the bar at now. */
export type PlannedStopGrip = { onDragStart: (event: React.DragEvent) => void; onDragEnd: () => void }

export function PlannedStopMarker({ grip }: { grip?: PlannedStopGrip }) {
  const t = useTranslations("intraop.timelineRules")
  return (
    <span
      title={t("plannedStopLabel")}
      aria-label={t("plannedStopLabel")}
      data-testid="planned-stop-marker"
      className="pointer-events-none absolute inset-y-0 left-0 z-30 border-l-2 border-dashed border-sky-500"
    >
      {grip ? (
        <span
          draggable
          role="button"
          aria-label={t("plannedStopLabel")}
          data-testid="planned-stop-grip"
          onDragStart={event => { event.stopPropagation(); event.dataTransfer.setData("text/plain", "planned-stop"); grip.onDragStart(event) }}
          onDragEnd={grip.onDragEnd}
          className={`pointer-events-auto absolute inset-y-0 -left-1.5 z-40 w-3 cursor-col-resize rounded-sm bg-sky-500/30 hover:bg-sky-500/60 ${TOUCH_GRIP}`}
        />
      ) : null}
      <span aria-hidden className="absolute -top-px left-0 flex h-4 w-5 items-center justify-center rounded-br bg-sky-500"><span className="h-2 w-2 rounded-[1px] bg-slate-950" /></span>
    </span>
  )
}

/**
 * Whether a planned stop's own grip is drawn in this row (10.9.0): the bar's end grip steps aside only then. A planned stop
 * beyond the columns drawn (the chart grows about an hour past now) has no grip on screen, so the bar keeps its own.
 */
export function plannedGripHere(plannedStopCol: number | null | undefined, colStart: number, colEnd: number): boolean {
  return plannedStopCol != null && plannedStopCol >= colStart && plannedStopCol < colEnd
}
