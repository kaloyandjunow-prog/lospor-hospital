import { readQuickLoginPolicy, listQuickLoginTablets } from "@/lib/quick-login"
import { readCaseActivityPolicy } from "@/lib/case-activity"
import { QUICK_LOGIN_IDLE_MINUTES, QUICK_LOGIN_LIMITS, QUICK_LOGIN_PIN_LENGTHS } from "@lospor/core/quick-login"
import { prisma } from "@/lib/prisma"

/**
 * What the Status quick-login page works from (10.15.0): the policy in force, the limits Core allows, and the
 * registered tablets. A tablet's pairing code is never in it: it is shown once, when it is made.
 */
export async function quickLoginControlView() {
  const [policy, tablets] = await Promise.all([readQuickLoginPolicy(prisma), listQuickLoginTablets()])
  return {
    policy,
    limits: QUICK_LOGIN_LIMITS,
    pinLengths: [...QUICK_LOGIN_PIN_LENGTHS],
    idleMinutes: [...QUICK_LOGIN_IDLE_MINUTES],
    tablets,
  }
}

/** The "who is editing what" switch (10.15.0). */
export async function caseActivityControlView() {
  return readCaseActivityPolicy(prisma)
}
