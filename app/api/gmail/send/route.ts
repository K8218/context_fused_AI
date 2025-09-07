import { cookies } from "next/headers"
import { NextResponse } from "next/server"

type GoogleTokens = {
  access_token: string
  refresh_token?: string
  expiry_date?: number // ms epoch
  token_type?: string
}

const OAUTH_TOKEN_URL = "https://oauth2.googleapis.com/token"
const GMAIL_SEND_URL = "https://gmail.googleapis.com/gmail/v1/users/me/messages/send"

function b64url(input: string) {
  return Buffer.from(input, "utf8").toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "")
}

async function refreshAccessToken(tokens: GoogleTokens) {
  if (!tokens.refresh_token) return tokens
  const now = Date.now()
  if (tokens.expiry_date && tokens.expiry_date - 60_000 > now) return tokens // still valid
  const body = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID || "",
    client_secret: process.env.GOOGLE_CLIENT_SECRET || "",
    grant_type: "refresh_token",
    refresh_token: tokens.refresh_token,
  })
  const res = await fetch(OAUTH_TOKEN_URL, { method: "POST", body })
  if (!res.ok) throw new Error(`refresh_token failed: ${res.status}`)
  const json = await res.json()
  return {
    ...tokens,
    access_token: json.access_token,
    expiry_date: json.expires_in ? Date.now() + json.expires_in * 1000 : undefined,
    token_type: json.token_type ?? "Bearer",
  } as GoogleTokens
}

export async function POST(req: Request) {
  try {
    const { to, subject, body, threadId, inReplyTo, references, fromAddress } = await req.json()

    const cookie = cookies().get("google_tokens")
    if (!cookie?.value) {
      return NextResponse.json({ error: "Not connected to Gmail" }, { status: 401 })
    }
    let tokens: GoogleTokens = JSON.parse(cookie.value)

    // Refresh if needed
    tokens = await refreshAccessToken(tokens)
    cookies().set("google_tokens", JSON.stringify(tokens), {
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    })

    // Construct RFC 2822 message. Use plain text for reliability.
    const lines = [
      `To: ${to}`,
      fromAddress ? `From: ${fromAddress}` : "", // optional - Gmail will use the account default
      `Subject: ${subject}`,
      inReplyTo ? `In-Reply-To: ${inReplyTo}` : "",
      references ? `References: ${references}` : "",
      "MIME-Version: 1.0",
      'Content-Type: text/plain; charset="UTF-8"',
      "",
      body,
    ].filter(Boolean)

    const raw = b64url(lines.join("\r\n"))

    const res = await fetch(GMAIL_SEND_URL + (threadId ? `?threadId=${encodeURIComponent(threadId)}` : ""), {
      method: "POST",
      headers: {
        Authorization: `Bearer ${tokens.access_token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ raw }),
    })

    if (!res.ok) {
      const text = await res.text()
      return NextResponse.json({ error: `gmail.send failed: ${res.status} ${text}` }, { status: 500 })
    }

    const data = await res.json()
    return NextResponse.json({ ok: true, id: data.id, threadId: data.threadId })
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Unknown error" }, { status: 500 })
  }
}
