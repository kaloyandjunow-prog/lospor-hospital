"use client"

import { useState } from "react"
import type { UseFormGetValues, UseFormSetValue } from "react-hook-form"
import type { EndCaseRequest } from "@/components/intraop/use-end-case-window"
import { serverNow } from "@/lib/intraop-clock"
import { intraopEndCaseValues } from "@/lib/intraop-submit"
import type { IntraopFormFields } from "./intraopSchema"

/**
 * End case asked for from the time section (10.12.4), now (`at` null) or at an end that has passed: the chart's own End
 * case window stops or continues what runs at that end before the case ends, and the form takes the end it saved.
 */
export function useTimeSectionEndCase(setValue: UseFormSetValue<IntraopFormFields>, getValues: UseFormGetValues<IntraopFormFields>) {
  const [request, setRequest] = useState<EndCaseRequest | null>(null)
  return {
    request,
    /** Opens the window over the chart; `showChart` shows the chart's tab first. The chart is brought into view, so what
     *  End case says first (what is missing before the case can end) is seen, not left far down the page. */
    ask: (at: string | null, showChart: () => void) => {
      showChart()
      setRequest({ at, nonce: Date.now() })
      setTimeout(() => document.querySelector<HTMLElement>('[data-tour="intraop-timetable"]')?.scrollIntoView?.({ behavior: "smooth", block: "start" }), 50)
    },
    done: () => setRequest(null),
    /** The case ended, at `endedAt` when one was chosen, else now. */
    ended: (endedAt?: string) => {
      const end = intraopEndCaseValues(endedAt ? new Date(endedAt) : serverNow(), getValues("timezone"), getValues("startTime"))
      setValue("endTime", end.endTime)
      if (end.endedAt && end.timezone) { setValue("endedAt", end.endedAt); setValue("timezone", end.timezone) }
      setValue("endTimeNextDay", !!end.endTimeNextDay)
    },
  }
}
