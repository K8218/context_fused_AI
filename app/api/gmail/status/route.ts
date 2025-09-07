import { cookies } from "next/headers"
import { NextResponse } from "next/server"

export async function GET() {
  const jar = await cookies()
  const hasAccess = !!jar.get("gmail_access_token")?.value
  const hasRefresh = !!jar.get("gmail_refresh_token")?.value
  return NextResponse.json({ connected: hasAccess || hasRefresh })
}
