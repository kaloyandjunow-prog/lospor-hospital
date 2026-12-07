import "server-only"

import { prisma } from "@/lib/prisma"
import { clinicalAiCapabilities } from "@/lib/hospital/ai-boundary"
import { calendarDayKey } from "@lospor/core/dashboard-date-scope"
import { departmentZone } from "@/lib/hospital/iz-year"
import { mistralKeyCheck, type MistralKeyCheck } from "@/lib/hospital/mistral-key-check"

/**
 * What the Status overview shows about use of the appliance (1.5.4).
 *
 * Totals only. Status is an operational console and holds no clinical record,
 * so nothing here names a person, a patient or a case: a count of people with
 * a session active in the last ten minutes, and how many cases were started and
 * finalized on each of the last thirty days. A failure leaves the block out
 * rather than failing the whole snapshot, which Status also uses for health.
 */

/** A session counts as "using it now" when it was seen within this window. */
export const ACTIVE_WINDOW_MS = 10 * 60 * 1000
export const ACTIVITY_DAYS = 30

export type ApplianceActivity = {
  activeUsers: number
  activeClinical: number
  activeResearch: number
  /** Oldest first, one entry per calendar day of the department's zone (Hospital 1.18.2; UTC before), ending today. */
  days: { day: string; started: number; finalized: number }[]
}

export type ApplianceIntegrations = {
  ehr: {
    configured: boolean
    lastReceivedAt: string | null
    /** Imports in the last 24 hours with a group the hospital system did not serve (1.5.6). */
    readFailures24h: number
    /** Laboratory, vital-sign and medication codes that arrived and are mapped to nothing (1.5.6). */
    unmappedCodes: number
  }
  ai: { enabled: boolean; check?: MistralKeyCheck }
}

/** The last `count` calendar days of `zone`, oldest first, each with its counts (zero when absent). */
export function dayBuckets(
  now: number,
  started: ReadonlyMap<string, number>,
  finalized: ReadonlyMap<string, number>,
  count = ACTIVITY_DAYS,
  zone = "UTC",
): ApplianceActivity["days"] {
  // Counted back on the date itself, never in 24-hour steps: a day with a clock change is 23 or 25 hours long.
  const [year, month, day] = calendarDayKey(new Date(now), zone).split("-").map(Number)
  return Array.from({ length: count }, (_, index) => {
    const key = new Date(Date.UTC(year!, month! - 1, day! - (count - 1 - index))).toISOString().slice(0, 10)
    return { day: key, started: started.get(key) ?? 0, finalized: finalized.get(key) ?? 0 }
  })
}

type DayCount = { day: string; count: bigint }

export async function applianceActivity(now = Date.now()): Promise<ApplianceActivity | null> {
  try {
    const zone = departmentZone()
    // A day more than the chart needs: the buckets decide what is shown, this only bounds the query.
    const since = new Date(now - (ACTIVITY_DAYS + 1) * 86_400_000)
    const [sessions, started, finalized] = await Promise.all([
      prisma.authSession.findMany({
        where: {
          revokedAt: null,
          expiresAt: { gt: new Date(now) },
          lastSeenAt: { gte: new Date(now - ACTIVE_WINDOW_MS) },
        },
        select: { userId: true, user: { select: { accountKind: true } } },
        distinct: ["userId"],
      }),
      prisma.$queryRaw<DayCount[]>`
        SELECT to_char(("createdAt" AT TIME ZONE 'UTC') AT TIME ZONE ${zone}, 'YYYY-MM-DD') AS "day", COUNT(*)::bigint AS "count"
        FROM "Case" WHERE "createdAt" >= ${since} GROUP BY 1`,
      prisma.$queryRaw<DayCount[]>`
        SELECT to_char(("finalizedAt" AT TIME ZONE 'UTC') AT TIME ZONE ${zone}, 'YYYY-MM-DD') AS "day", COUNT(*)::bigint AS "count"
        FROM "Case" WHERE "finalizedAt" >= ${since} GROUP BY 1`,
    ])
    const research = sessions.filter(session => session.user.accountKind === "RESEARCH_ONLY").length
    const toMap = (rows: DayCount[]) => new Map(rows.map(row => [row.day, Number(row.count)]))
    return {
      activeUsers: sessions.length,
      activeClinical: sessions.length - research,
      activeResearch: research,
      days: dayBuckets(now, toMap(started), toMap(finalized), ACTIVITY_DAYS, zone),
    }
  } catch {
    return null
  }
}

export async function applianceIntegrations(now = Date.now()): Promise<ApplianceIntegrations | null> {
  try {
    const [transport, latest, readFailures, unmappedLab, unmappedVital, unmappedMedication, ai] = await Promise.all([
      prisma.hospitalEhrTransportPolicy.findUnique({ where: { id: "local" }, select: { transport: true } }),
      prisma.ehrImport.findFirst({ orderBy: { receivedAt: "desc" }, select: { receivedAt: true } }),
      // unreadSources is a JSON array of the groups that could not be read.
      prisma.$queryRaw<Array<{ count: bigint }>>`
        SELECT COUNT(*)::bigint AS "count" FROM "EhrImport"
        WHERE "receivedAt" >= ${new Date(now - 24 * 60 * 60_000)}
          AND jsonb_typeof("unreadSources") = 'array' AND jsonb_array_length("unreadSources") > 0`,
      // Unmapped exactly as the Codes page lists them.
      prisma.hospitalEhrLabCodeMap.count({ where: { test: "" } }),
      prisma.hospitalEhrVitalCodeMap.count({ where: { field: "" } }),
      prisma.hospitalEhrMedicationCodeMap.count({ where: { drugId: null } }),
      clinicalAiCapabilities(),
    ])
    const enabled = ai.labImageExtraction.enabled || ai.monitorOcr.enabled || ai.clinicalAdvice.enabled
    const check = enabled ? await mistralKeyCheck(now).catch(() => undefined) : undefined
    return {
      ehr: {
        configured: Boolean(transport?.transport),
        lastReceivedAt: latest?.receivedAt.toISOString() ?? null,
        readFailures24h: Number(readFailures[0]?.count ?? 0),
        unmappedCodes: unmappedLab + unmappedVital + unmappedMedication,
      },
      ai: { enabled, ...(check ? { check } : {}) },
    }
  } catch {
    return null
  }
}
