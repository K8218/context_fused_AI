import { cookies } from "next/headers"
import { NextResponse } from "next/server"

async function refreshAccessToken(refreshToken: string) {
  const clientId = process.env.GOOGLE_CLIENT_ID
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET
  if (!clientId || !clientSecret) throw new Error("Missing Google OAuth envs")

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      grant_type: "refresh_token",
      refresh_token: refreshToken,
    }),
  })
  if (!res.ok) throw new Error("Failed to refresh token")
  const data = await res.json()
  return data.access_token as string
}

async function gmailList(accessToken: string, maxResults = 10) {
  // List message IDs then batch get minimal payload
  const base = "https://gmail.googleapis.com/gmail/v1/users/me"
  
  const list = await fetch(`${base}/messages?maxResults=${maxResults}&labelIds=INBOX`, {
    headers: { 
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json'
    },
  })
    
  if (!list.ok) {
    const error = await list.json().catch(() => ({ error: { message: 'Failed to fetch messages' } }))
    console.error('Gmail API error:', error)
    throw new Error(error.error?.message || 'Failed to fetch messages')
  }
  
  const { messages = [] } = await list.json()
  const results: Array<{
    id: string;
    subject: string;
    from: string;
    date: string;
    snippet: string;
    body: string;
  }> = []
  for (const m of messages) {
    const msg = await fetch(`${base}/messages/${m.id}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    })
    if (!msg.ok) continue
    const j = await msg.json()
    const headers: Record<string, string> = {}
    for (const h of j.payload?.headers || []) headers[h.name] = h.value
    // Try to decode simple/plain parts for demo
    let body = ""
    interface GmailPart {
      mimeType: string;
      body?: { data?: string };
    }
    const parts = (j.payload?.parts || []) as GmailPart[]
    const plain = parts.find((p: GmailPart) => p.mimeType === "text/plain") || j.payload
    const data = plain?.body?.data
    if (data) {
      body = Buffer.from(data.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf-8")
    }
    results.push({
      id: j.id,
      subject: headers["Subject"] || "(no subject)",
      from: headers["From"] || "",
      date: headers["Date"] || "",
      snippet: j.snippet,
      body,
    })
  }
  return results
}

export async function GET(req: Request) {
  const url = new URL(req.url)
  const max = Number.parseInt(url.searchParams.get("max") || "10", 10)
  const jar = await cookies()
  let access = jar.get("gmail_access_token")?.value
  const refresh = jar.get("gmail_refresh_token")?.value

  if (!access && refresh) {
    try {
      access = await refreshAccessToken(refresh)
      jar.set("gmail_access_token", access, {
        httpOnly: true,
        secure: true,
        sameSite: "lax",
        maxAge: 3300,
        path: "/",
      })
    } catch {
      return NextResponse.json({ error: "Re-authentication required" }, { status: 401 })
    }
  }

  if (!access) {
    return NextResponse.json({ connected: false, messages: [] })
  }

  try {
    const messages = await gmailList(access, max)
    return NextResponse.json({ connected: true, messages })
  } catch (e) {
    const error = e instanceof Error ? e.message : 'An unknown error occurred'
    return NextResponse.json({ error }, { status: 500 })
  }
}
