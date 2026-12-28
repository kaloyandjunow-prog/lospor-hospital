// @vitest-environment jsdom
import { renderHook } from "@testing-library/react"
import { useForm } from "react-hook-form"
import { describe, expect, it } from "vitest"
import { VITAL_ROW_DEFS } from "@/components/intraop/TimetableVitalsChart"
import type { IntraopFormFields } from "./intraopSchema"
import { useWatchedMonitoring } from "./useWatchedMonitoring"

describe("the monitors the chart shows rows for", () => {
  it("covers every monitor a row hangs on, so a ticked BIS, TOF or CVP has its row", () => {
    const { result } = renderHook(() => {
      const { control } = useForm<IntraopFormFields>({ defaultValues: { tofMonitor: true } })
      return useWatchedMonitoring(control)
    })
    for (const monitor of VITAL_ROW_DEFS.flatMap(row => row.monitors)) expect(result.current).toHaveProperty(monitor)
    expect(result.current).toMatchObject({ tofMonitor: true, bis: false })
  })
})
