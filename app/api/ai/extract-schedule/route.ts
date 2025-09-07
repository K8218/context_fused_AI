import { NextResponse } from "next/server"
import { GoogleGenerativeAI } from "@google/generative-ai"

// Ensure a valid API key is always used on the server. Prefer env vars; fallback to user's provided key.
// IMPORTANT: Move this key to GEMINI_API_KEY in Project Settings when possible.
const API_KEY = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || "AIzaSyAsVEJS_02OsbtOH0YA2-tftEjwUre51GA"

const genAI = new GoogleGenerativeAI(API_KEY)

export async function POST(req: Request) {
  try {
    const { originalMessage, replyDraft, timezone } = (await req.json()) as {
      originalMessage: string
      replyDraft: string
      timezone?: string
    }
    // Fail fast if somehow no key is present (defensive)
    if (!API_KEY) {
      return NextResponse.json({ error: "Server misconfigured: missing GEMINI_API_KEY" }, { status: 500 })
    }

    const primaryModelName = process.env.GEMINI_MODEL || "gemini-1.5-flash"
    const fallbackModelName = process.env.GEMINI_FALLBACK_MODEL || "gemini-1.5-flash-8b"
    const getModel = (name: string) =>
      genAI.getGenerativeModel({ model: name, generationConfig: { responseMimeType: "application/json" } })

    const prompt = `
You extract meeting info from a reply draft and the original message.

Timezone (assume if missing): ${timezone || "UTC"}

Original message:
"""
${originalMessage}
"""

Draft reply:
"""
${replyDraft}
"""

Return strictly valid JSON:
{
  "shouldSchedule": boolean,
  "event": {
    "title": string,
    "start": "ISO 8601 string",
    "end": "ISO 8601 string",
    "attendees": string[]
  }
}

Rules:
- If the draft is accepting/confirming a meeting/appointment/interview, set "shouldSchedule": true and extract a reasonable ISO start/end.
- Title should be short and descriptive.
- If exact time is unclear, estimate within the stated day (30-60 min).
`

    const tryGenerate = async (modelName: string) => {
      const model = getModel(modelName)
      const result = await model.generateContent({ contents: [{ role: "user", parts: [{ text: prompt }] }] })
      return result.response.text()
    }

    let text: string
    try {
      text = await tryGenerate(primaryModelName)
    } catch (err: any) {
      const msg = String(err?.message || "")
      if (msg.includes("429") || msg.toLowerCase().includes("quota")) {
        try {
          text = await tryGenerate(fallbackModelName)
        } catch (err2: any) {
          const m = String(err2?.message || "").match(/"retryDelay":"(\d+)s"/)
          const retryAfter = m ? m[1] : "30"
          return NextResponse.json(
            { error: "Rate limit exceeded. Please retry later." },
            { status: 429, headers: { "Retry-After": retryAfter } },
          )
        }
      } else {
        throw err
      }
    }

    try {
      const parsed = JSON.parse(text)
      return NextResponse.json(parsed)
    } catch {
      return NextResponse.json({ shouldSchedule: false })
    }
  } catch (e) {
    console.error("[v0] extract-schedule error:", e)
    return NextResponse.json({ error: "Failed to extract schedule" }, { status: 500 })
  }
}
