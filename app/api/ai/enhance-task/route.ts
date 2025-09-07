import { NextResponse } from "next/server"
import { GoogleGenerativeAI } from "@google/generative-ai"

const API_KEY = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || "AIzaSyAsVEJS_02OsbtOH0YA2-tftEjwUre51GA"

const genAI = new GoogleGenerativeAI(API_KEY)

export async function POST(req: Request) {
  try {
    const { title, description, context } = (await req.json()) as {
      title: string
      description?: string
      context?: string
    }

    const primaryModelName = process.env.GEMINI_MODEL || "gemini-1.5-flash"
    const fallbackModelName = process.env.GEMINI_FALLBACK_MODEL || "gemini-1.5-flash-8b"
    const getModel = (name: string) =>
      genAI.getGenerativeModel({ model: name, generationConfig: { responseMimeType: "application/json" } })

    const prompt = `
Rewrite the following task to be professional and action-oriented. Improve clarity and include measurable details where possible.
Then propose a concise checklist of 3-6 steps (strings).

Return strictly JSON:
{
  "title": string,
  "description": string,
  "checklist": string[]
}

Title: ${title}
Description: ${description || "(none)"}
Additional Context: ${context || "(none)"}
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
      return NextResponse.json({ error: "Bad JSON from model" }, { status: 502 })
    }
  } catch (e) {
    console.error("[v0] enhance-task error:", e)
    return NextResponse.json({ error: "Failed to enhance task" }, { status: 500 })
  }
}
