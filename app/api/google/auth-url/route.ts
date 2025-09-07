import { NextResponse } from "next/server"

const SCOPES = ["https://www.googleapis.com/auth/gmail.readonly", "openid", "email", "profile"].join(" ")

export async function GET() {
  const clientId = process.env.GOOGLE_CLIENT_ID
  const redirectUri = process.env.GOOGLE_REDIRECT_URI
  const projectUrl = redirectUri

  if (!clientId || !projectUrl) {
    return NextResponse.json({ error: "Missing Google OAuth config" }, { status: 500 })
  }

  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth")
  url.searchParams.set("client_id", clientId)
  url.searchParams.set("redirect_uri", projectUrl)
  url.searchParams.set("response_type", "code")
  url.searchParams.set("access_type", "offline")
  url.searchParams.set("prompt", "consent")
  url.searchParams.set("scope", SCOPES)

  return NextResponse.json({ url: url.toString() })
}
