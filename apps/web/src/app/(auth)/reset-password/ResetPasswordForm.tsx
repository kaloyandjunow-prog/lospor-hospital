"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useLocale, useTranslations } from "next-intl"
import { quickLoginPinProblem, quickLoginPinProblemText, type QuickLoginPinLength, type QuickLoginPinProblem } from "@lospor/core/quick-login"
import { toast } from "sonner"
import { AuthFrame } from "@/components/auth/AuthFrame"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { passwordResetErrorKey } from "@/lib/public-api-errors"
import { PasswordStrength } from "@/components/auth/PasswordStrength"
import { passwordLinkToken, signInAfterPasswordLink } from "@/lib/hospital-account-link"

export function ResetPasswordForm({ token: queryToken }: { token: string }) {
  const t = useTranslations()
  const [token, setToken] = useState(queryToken)
  // Scanned on the phone app's sign-in screen, the link goes back there (1.24.1).
  const [signIn, setSignIn] = useState<"/login" | "/app/">("/login")

  useEffect(() => {
    // Hospital operator-issued links (the Status QR code) put their secret in
    // the fragment. URL fragments never reach Caddy/Next.js access logs, so the
    // server can only see (and pass down) the query-token variant used by email
    // reset links.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setToken(current => passwordLinkToken(window.location.search, window.location.hash) || current)
    setSignIn(signInAfterPasswordLink(window.location.hash))
  }, [])

  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [loading, setLoading] = useState(false)
  const [done, setDone] = useState(false)
  const locale = useLocale()
  const language = locale === "bg" ? "bg" : "en"
  // Quick login on the hospital's registered tablets: the page offers a PIN only where the hospital switched it on.
  const [pinLength, setPinLength] = useState<QuickLoginPinLength | null>(null)
  const [pin, setPin] = useState("")
  const [pinSaved, setPinSaved] = useState(false)
  useEffect(() => {
    let live = true
    fetch("/api/auth/quick-login", { credentials: "same-origin", headers: { Accept: "application/json" } })
      .then(res => (res.ok ? res.json() : null))
      .then((view: { enabled?: boolean; pinLength?: number } | null) => {
        if (live && view?.enabled && (view.pinLength === 4 || view.pinLength === 6)) setPinLength(view.pinLength)
      })
      .catch(() => {})
    return () => { live = false }
  }, [])

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!token) {
      toast.error(t("auth.passwordResetLinkInvalid"))
      return
    }
    if (password !== confirmPassword) {
      toast.error(t("auth.passwordsNoMatch"))
      return
    }
    if (pinLength && pin) {
      const problem = quickLoginPinProblem(pin, pinLength)
      if (problem) {
        toast.error(quickLoginPinProblemText(problem, pinLength, language))
        return
      }
    }
    setLoading(true)
    try {
      const res = await fetch("/api/auth/password-reset/confirm", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ token, password, ...(pinLength && pin ? { pin } : {}) }),
      })
      const body: unknown = await res.json().catch(() => ({}))
      if (!res.ok) {
        const code = (body as { code?: string }).code
        if (pinLength && (code === "LENGTH" || code === "DIGITS" || code === "SAME_DIGIT" || code === "SEQUENCE")) {
          toast.error(quickLoginPinProblemText(code as QuickLoginPinProblem, pinLength, language))
          return
        }
        toast.error(t(passwordResetErrorKey(res.status, body)))
        return
      }
      setPinSaved((body as { pinSaved?: boolean }).pinSaved === true)
      setDone(true)
    } catch {
      toast.error(t("auth.passwordResetUnavailable"))
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthFrame>
      <Card>
        <CardHeader>
          <CardTitle>{t("auth.resetPasswordTitle")}</CardTitle>
          <CardDescription>
            {done
              ? t(pinSaved ? "auth.passwordResetCompletePin" : "auth.passwordResetComplete")
              : token
                ? t("auth.resetPasswordDesc")
                : t("auth.passwordResetLinkInvalid")}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {done ? (
            <SignInLink
              href={signIn}
              className="flex h-8 w-full items-center justify-center rounded-lg bg-primary px-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/80"
            >
              {t("auth.signIn")}
            </SignInLink>
          ) : (
            <form onSubmit={submit} className="space-y-4">
              <div className="space-y-1">
                <Label htmlFor="reset-password">{t("auth.password")}</Label>
                <Input id="reset-password" type="password" autoComplete="new-password" required value={password} onChange={event => setPassword(event.target.value)} />
                {password && <PasswordStrength value={password} />}
              </div>
              <div className="space-y-1">
                <Label htmlFor="reset-confirm-password">{t("auth.confirmPassword")}</Label>
                <Input id="reset-confirm-password" type="password" autoComplete="new-password" required value={confirmPassword} onChange={event => setConfirmPassword(event.target.value)} />
              </div>
              {pinLength ? (
                <div className="space-y-1">
                  <Label htmlFor="reset-pin">{t("auth.resetPinLabel", { n: pinLength })}</Label>
                  <Input
                    id="reset-pin"
                    data-testid="reset-pin"
                    type="password"
                    inputMode="numeric"
                    autoComplete="off"
                    maxLength={pinLength}
                    value={pin}
                    onChange={event => setPin(event.target.value.replace(/\D/g, ""))}
                  />
                  <p className="text-xs text-slate-500">{t("auth.resetPinHint")}</p>
                </div>
              ) : null}
              <Button type="submit" className="w-full" disabled={loading || !token}>
                {loading ? t("common.saving") : t("auth.resetPassword")}
              </Button>
            </form>
          )}
          <p className="text-center text-sm text-slate-500">
            <SignInLink href={signIn} className="text-blue-600 hover:underline font-medium">{t("auth.backToSignIn")}</SignInLink>
          </p>
        </CardContent>
      </Card>
    </AuthFrame>
  )
}


/** The web sign-in is a page of this app; the phone app's is another app on the same address, so a plain link. */
function SignInLink({ href, className, children }: { href: "/login" | "/app/"; className: string; children: React.ReactNode }) {
  return href === "/app/"
    ? <a href={href} className={className}>{children}</a>
    : <Link href={href} className={className}>{children}</Link>
}
