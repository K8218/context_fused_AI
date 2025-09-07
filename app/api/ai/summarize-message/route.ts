import { type NextRequest, NextResponse } from "next/server"
import { GoogleGenerativeAI } from "@google/generative-ai"

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || "AIzaSyAsVEJS_02OsbtOH0YA2-tftEjwUre51GA")

export async function POST(request: NextRequest) {
  try {
    const { message } = await request.json()
    if (!message) return NextResponse.json({ error: "Message is required" }, { status: 400 })

    const primaryModelName = process.env.GEMINI_MODEL || "gemini-1.5-flash"
    const fallbackModelName = process.env.GEMINI_FALLBACK_MODEL || "gemini-1.5-flash-8b"
    const getModel = (name: string) =>
      genAI.getGenerativeModel({ model: name, generationConfig: { responseMimeType: "application/json" } })
    const parseRetryAfterSeconds = (err: unknown): number => {
      const msg = (err as any)?.message || ""
      const m = msg.match(/"retryDelay":"(\d+)s"/)
      return m ? Number.parseInt(m[1], 10) : 30
    }
    const isRateLimited = (err: unknown) => {
      const status = (err as any)?.status || (err as any)?.response?.status
      const msg = (err as any)?.message || ""
      return status === 429 || msg.includes("429") || msg.toLowerCase().includes("quota")
    }

    const prompt = `
      Summarize the following message in 2-3 concise sentences.
      Include: purpose, key asks/next steps, and any dates or urgency.

      Message:
      From: ${message.sender}
      Subject: ${message.subject || "N/A"}
      Content: "${message.content}"

      Respond with only a JSON object:
      {
        "summary": "short summary here"
      }
    `

    const tryGenerate = async (modelName: string) => {
      const model = getModel(modelName)
      const result = await model.generateContent(prompt)
      const response = await result.response
      return response.text()
    }

    let text: string
    try {
      text = await tryGenerate(primaryModelName)
    } catch (err) {
      if (isRateLimited(err)) {
        try {
          text = await tryGenerate(fallbackModelName)
        } catch (err2) {
          if (isRateLimited(err2)) {
            const retryAfter = String(parseRetryAfterSeconds(err2))
            return NextResponse.json(
              { error: "Rate limit exceeded. Please retry later." },
              { status: 429, headers: { "Retry-After": retryAfter } },
            )
          }
          throw err2
        }
      } else {
        throw err
      }
    }

    try {
      const parsed = JSON.parse(text)
      return NextResponse.json({ summary: parsed })
    } catch {
      return NextResponse.json({ summary: { summary: "No concise summary available." } })
    }
  } catch (e) {
    console.error("Error summarizing message:", e)
    return NextResponse.json({ error: "Failed to summarize" }, { status: 500 })
  }
}
