import { useRef, useState } from "react"
import { useTranslations } from "next-intl"
import type { ScannedLabResult } from "@lospor/core/labs"
import { aiScanFailureKey } from "@/lib/ai-scan-failure"
import type { CropFrame } from "@/lib/crop-frame"
import { croppedImageBase64 } from "@/lib/upright-image"

/** Sends the framed part of a lab photo to be read, and holds the rows that come back until they are accepted. */
export function useLabScan(caseId: string | null) {
  const t = useTranslations()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [preview, setPreview] = useState<ScannedLabResult[] | null>(null)
  const [selected, setSelected] = useState<Set<number>>(new Set())
  const run = useRef(0)

  /** Forget the scan under way: an answer that arrives after the photo was closed is not shown. */
  function cancel() {
    run.current += 1
    setLoading(false)
    setError(null)
  }

  /** True when rows came back; false leaves the photo open, with the reason, to be framed again. */
  async function scan(photo: Blob, frame: CropFrame): Promise<boolean> {
    if (!caseId) return false
    const mine = ++run.current
    const fail = (key: string) => {
      if (run.current === mine) setError(t(key))
      return false
    }
    setLoading(true)
    setPreview(null)
    setError(null)
    try {
      const body = await croppedImageBase64(photo, frame).catch(() => null)
      if (!body) return fail("intraop.lab.scanFailures.imageFormat")
      if (run.current !== mine) return false
      const res = await fetch(`/api/cases/${caseId}/ai/read-labs`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      })
      const data = await res.json().catch(() => ({}))
      if (run.current !== mine) return false
      if (!res.ok || data.error) return fail(res.ok ? "intraop.lab.scanFailed" : aiScanFailureKey(res.status, data.code))
      if (!data.results?.length) return fail("intraop.lab.noImageResults")
      setPreview(data.results)
      // Only rows converted from a recognised unit are offered ticked. A row whose
      // printed unit was not understood is shown with its source value, to check
      // against the report, but is never accepted by default.
      setSelected(new Set(
        data.results
          .map((row: { confident?: boolean }, i: number) => (row.confident === false ? -1 : i))
          .filter((i: number) => i >= 0),
      ))
      return true
    } catch {
      return fail("intraop.lab.networkError")
    } finally {
      if (run.current === mine) setLoading(false)
    }
  }

  return { loading, error, preview, setPreview, selected, setSelected, scan, cancel }
}
