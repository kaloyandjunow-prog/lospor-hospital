"use client"
import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { formLooksBusy } from "@/lib/chart-live-pull"

export const LIST_REFRESH_MS = 30_000

/** The dashboard's cases keep up by themselves: every 30 s, and when the tab comes back, unless someone is typing or has a menu open. */
export function LiveListRefresh() {
  const router = useRouter()
  useEffect(() => {
    const refresh = () => { if (!document.hidden && !formLooksBusy()) router.refresh() }
    const timer = window.setInterval(refresh, LIST_REFRESH_MS)
    document.addEventListener("visibilitychange", refresh)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener("visibilitychange", refresh)
    }
  }, [router])
  return null
}
