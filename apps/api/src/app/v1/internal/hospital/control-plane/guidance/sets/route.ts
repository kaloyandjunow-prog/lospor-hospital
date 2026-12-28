import { NextResponse } from "next/server"
import { clinicalSetSelectionSchema, setClinicalSets } from "@/lib/hospital/control-plane"
import {
  ACCOUNT_CONTROL_HEADERS,
  authorizeAccountControl,
  boundedJson,
  controlPlaneError,
} from "@/lib/hospital/control-plane-http"

// Status chooses the clinical set the whole appliance works with, per age group.
export async function POST(request: Request) {
  const denied = await authorizeAccountControl(request)
  if (denied) return denied
  try {
    const input = clinicalSetSelectionSchema.parse(await boundedJson(request))
    return NextResponse.json(await setClinicalSets(input), { headers: ACCOUNT_CONTROL_HEADERS })
  } catch (error) {
    return controlPlaneError(error)
  }
}

export const dynamic = "force-dynamic"
