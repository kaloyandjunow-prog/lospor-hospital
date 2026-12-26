import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react"
import type { AppLanguage } from "@/i18n/locale"
import {
  clearToken,
  getAuthenticatedIdentity,
  getToken,
  readStoredSession,
  type StoredSession,
  finishPendingSignOut,
  login as apiLogin,
  completeAdministratorMfa as apiCompleteAdministratorMfa,
  logout as apiLogout,
  onAuthExpired,
  type AuthenticatedIdentity,
} from "./api"
import { quickLoginRequest } from "./quick-login"
import type {
  AdministratorMfaChallenge,
  AdministratorMfaCompletion,
  LoginResult,
} from "./administrator-mfa"
import type { LoginCredential } from "./login-identifier"
import { clearTabletActivity } from "./tablet-activity"
import { setClinicalSyncOwner } from "./clinical-sync-kv"

/** "unreachable": the app was opened while the server did not answer, so whether there is a session is not known yet. */
type AuthState = "loading" | "unreachable" | "unauthenticated" | "authenticated"

const SESSION_RETRY_MS = 4_000

type AuthContextValue = {
  state: AuthState
  identity: AuthenticatedIdentity | null
  /** The signed-in account's id: the owner of its queued clinical writes and its settings. */
  accountId: string | null
  login: (
    credential: LoginCredential,
    password: string,
    locale?: AppLanguage,
  ) => Promise<LoginResult>
  completeAdministratorMfa: (
    challenge: AdministratorMfaChallenge,
    code: string,
  ) => Promise<AdministratorMfaCompletion>
  finishAdministratorMfaLogin: (completion: AdministratorMfaCompletion) => Promise<void>
  /** Name + PIN on a registered tablet (2026-12-11). Throws QuickLoginError. */
  quickLogin: (userId: string, pin: string) => Promise<void>
  logout: () => Promise<void>
  /** Asks about the session again now, while the state is "unreachable". */
  retrySession: () => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AuthState>("loading")
  const [identity, setIdentityState] = useState<AuthenticatedIdentity | null>(null)
  // Queued clinical writes belong to the account that made them (10.2.0): every change of identity moves the owner too.
  const setIdentity = (next: AuthenticatedIdentity | null) => {
    setClinicalSyncOwner(next?.userId ?? null)
    setIdentityState(next)
  }
  const retryRef = useRef<(() => void) | null>(null)
  const retrySession = useCallback(() => retryRef.current?.(), [])

  useEffect(() => {
    // An expired session never reaches logout(), so the device would otherwise
    // keep this account's preferences for whoever signs in next. Only the
    // preferences are dropped here, deliberately: drafts and queued patches may
    // be unsynced clinical work, and a session timing out is not a reason to
    // destroy them the way an explicit sign-out is.
    const unsubscribe = onAuthExpired(() => {
      setIdentity(null)
      setState("unauthenticated")
      void import("./clinical-preferences-mobile")
        .then(({ clearMobileClinicalPreferences }) => clearMobileClinicalPreferences())
        .catch(() => {})
    })
    let stopped = false
    let running = false
    let timer: ReturnType<typeof setTimeout> | undefined
    async function restore() {
      if (stopped || running) return
      running = true
      clearTimeout(timer)
      try {
        // A sign-out that never reached the server (an idle tablet that was offline) is finished first, or the still
        // valid cookie would sign the previous person straight back in.
        const session: StoredSession = await finishPendingSignOut() ? await readStoredSession() : { status: "signed-out" }
        if (stopped) return
        if (session.status === "unreachable") {
          // Nothing is cleared: the session may still be good, and is asked about again.
          setState("unreachable")
          timer = setTimeout(() => void restore(), SESSION_RETRY_MS)
          return
        }
        retryRef.current = null
        if (session.status === "signed-out") {
          // Expiry is not explicit sign-out: remove only the session and
          // per-account preferences. Drafts and queued clinical writes may be
          // unsynced and must survive until that clinician authenticates again.
          if (await getToken()) await clearToken()
          await import("./clinical-preferences-mobile")
            .then(({ clearMobileClinicalPreferences }) => clearMobileClinicalPreferences())
            .catch(() => {})
          setIdentity(null)
          setState("unauthenticated")
          return
        }
        setIdentity(session.identity)
        setState("authenticated")
      } finally {
        running = false
      }
    }
    retryRef.current = () => void restore()
    void restore()
    return () => {
      stopped = true
      clearTimeout(timer)
      unsubscribe()
    }
  }, [])

  async function login(
    credential: LoginCredential,
    password: string,
    locale?: AppLanguage,
  ) {
    try {
      const result = await apiLogin(credential, password, locale)
      if (result.kind === "authenticated") {
        // result.identity is carried directly from the already-successful
        // login response, not re-fetched: a second round-trip here could
        // itself fail or race, and LoginResult's type already guarantees a
        // real identity accompanies "authenticated".
        await clearTabletActivity()
        setIdentity(result.identity)
        setState("authenticated")
      }
      return result
    } catch (error) {
      // Includes the stable CLINICAL_APP_FORBIDDEN response used by
      // RESEARCH_ONLY deployments. A rejected clinical-app login must never
      // leave a usable bearer token behind.
      await clearToken().catch(() => {})
      setIdentity(null)
      setState("unauthenticated")
      throw error
    }
  }

  async function quickLogin(userId: string, pin: string) {
    try {
      await quickLoginRequest(userId, pin)
      // The same as a password sign-in: the identity is read from the session the server just opened.
      const identity = await getAuthenticatedIdentity()
      if (!identity) throw new Error("Could not establish the signed-in account")
      await clearTabletActivity()
      setIdentity(identity)
      setState("authenticated")
    } catch (error) {
      await clearToken().catch(() => {})
      setIdentity(null)
      setState("unauthenticated")
      throw error
    }
  }

  async function completeAdministratorMfa(
    challenge: AdministratorMfaChallenge,
    code: string,
  ) {
    return apiCompleteAdministratorMfa(challenge, code)
  }

  async function finishAdministratorMfaLogin(completion: AdministratorMfaCompletion) {
    // completion.identity is carried from the MFA response the caller already
    // has (see completeAdministratorMfa() in api.ts), the same reasoning as
    // login() above. The state must never read "authenticated" without a real
    // identity behind it -- every offline affordance downstream keys off
    // draftOwner, which is derived from this.
    if (!completion.identity) {
      throw new Error("MFA completed but the server did not return a usable identity.")
    }
    await clearTabletActivity()
    setIdentity(completion.identity)
    setState("authenticated")
  }

  async function logout() {
    await apiLogout()
    // Native apiLogout clears the token even when its best-effort revocation is
    // offline. PWA apiLogout throws unless the server confirms cookie expiry;
    // in that case this line is intentionally not reached and the UI must not
    // pretend that the HttpOnly session disappeared.
    setIdentity(null)
    setState("unauthenticated")
  }

  return (
    <AuthContext.Provider value={{
      state,
      identity,
      accountId: identity?.userId ?? null,
      login,
      completeAdministratorMfa,
      finishAdministratorMfaLogin,
      quickLogin,
      logout,
      retrySession,
    }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider")
  return ctx
}
