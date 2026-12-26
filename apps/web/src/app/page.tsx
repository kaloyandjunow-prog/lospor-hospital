import { redirect } from "next/navigation"
import { getLiveSessionResult } from "@/lib/live-session"

export default async function RootPage() {
  const { session, unavailable } = await getLiveSessionResult()
  // No answer from the server: the dashboard's own layout waits for it.
  redirect(session || unavailable ? "/dashboard" : "/login")
}
