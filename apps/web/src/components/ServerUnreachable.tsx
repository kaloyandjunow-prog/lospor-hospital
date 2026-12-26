"use client"

import { useCallback, useEffect, useRef } from "react"
import { useRouter } from "next/navigation"
import { useTranslations } from "next-intl"
import { LoaderCircle } from "lucide-react"

const RETRY_MS = 4_000

/**
 * A page was opened while the server did not answer (10.18.0). It used to send the clinician to the login screen, which
 * asked for a password for a session that was still good. The page opens by itself once the server answers, whatever it
 * answers: a session that is over then leads to the login screen as before.
 */
export function ServerUnreachable() {
  const t = useTranslations("pwa")
  const router = useRouter()
  const asking = useRef(false)

  const retry = useCallback(async () => {
    if (asking.current) return
    asking.current = true
    try {
      // Asked first, because a refresh without a server would leave the page for the browser's own error.
      const response = await fetch("/api/auth/session", { cache: "no-store", signal: AbortSignal.timeout(15_000) })
      if (response.status < 500 && response.status !== 408 && response.status !== 429) router.refresh()
    } catch {
      // Still no answer; asked again below.
    } finally {
      asking.current = false
    }
  }, [router])

  useEffect(() => {
    const timer = setInterval(() => void retry(), RETRY_MS)
    return () => clearInterval(timer)
  }, [retry])

  return (
    <div data-testid="server-unreachable" className="min-h-[60vh] flex flex-col items-center justify-center gap-6 px-6 text-center">
      <LoaderCircle className="h-10 w-10 animate-spin text-blue-600 dark:text-blue-400" aria-hidden />
      <div role="status">
        <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-100 mb-2">{t("unreachableTitle")}</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 max-w-sm">{t("unreachableDescription")}</p>
      </div>
      <button type="button" onClick={() => void retry()}
        className="min-h-11 rounded-lg border border-slate-300 dark:border-[#2e2e2e] px-5 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#2a2a2a]">
        {t("unreachableRetry")}
      </button>
    </div>
  )
}
