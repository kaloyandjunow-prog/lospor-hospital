import { NextResponse } from "next/server"
import { changeHospitalQuickLoginTablet } from "@/lib/hospital/control-plane"
import {
  ACCOUNT_CONTROL_HEADERS,
  authorizeAccountControl,
  boundedJson,
  controlPlaneError,
} from "@/lib/hospital/control-plane-http"

/**
 * Add, rename, give a new code to, or remove a registered tablet. Add and renew answer with the one-time pairing
 * code, which exists nowhere else readably: Status shows it once.
 */
export async function POST(request: Request) {
  const denied = await authorizeAccountControl(request)
  if (denied) return denied
  try {
    const result = await changeHospitalQuickLoginTablet(await boundedJson(request))
    return NextResponse.json(
      result ? { pairingCode: result.pairingCode, pairingExpiresAt: result.pairingExpiresAt.toISOString(), name: result.name } : {},
      { status: 201, headers: ACCOUNT_CONTROL_HEADERS },
    )
  } catch (error) {
    return controlPlaneError(error)
  }
}

export const dynamic = "force-dynamic"
