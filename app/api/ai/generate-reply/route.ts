import { type NextRequest, NextResponse } from "next/server"
import { GoogleGenerativeAI } from "@google/generative-ai"

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || "AIzaSyAsVEJS_02OsbtOH0YA2-tftEjwUre51GA")

export async function POST(request: NextRequest) {
  try {
    const { message, context, guidance } = await request.json()

    if (!message) {
      return NextResponse.json({ error: "Message is required" }, { status: 400 })
    }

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

    const calendarLines =
      context?.calendarEvents?.map(
        (e: any) =>
          `• ${e.title} on ${new Date(e.start).toISOString()} (${e.type || "meeting"}) attendees: ${(e.attendees || []).join(", ")}`,
      ) || []
    const taskLines =
      context?.tasks?.map(
        (t: any) => `• ${t.title} [${t.status}] due: ${t.dueDate ? new Date(t.dueDate).toISOString() : "N/A"}`,
      ) || []

    const prompt = `
      You are an executive assistant. Use the user's calendar and task context to craft helpful replies.
      ${guidance ? `User guidance to follow: """${guidance}"""` : "User guidance: (none provided)"}

      Context:
      - Upcoming events:
      ${calendarLines.length ? calendarLines.join("\n") : "• (no upcoming events provided)"}
      - Open tasks:
      ${taskLines.length ? taskLines.join("\n") : "• (no tasks provided)"}

      Generate a professional reply to the following message. Consider:
      - The sender's tone and context
      - The urgency level: ${message.urgency}
      - The message type: ${message.type}
      - Any context tags: ${message.context?.join(", ") || "none"}
      
      Original message:
      From: ${message.sender}
      Subject: ${message.subject || "N/A"}
      Content: "${message.content}"
      
      Generate a contextually appropriate reply that:
      1. Acknowledges the message appropriately
      2. Addresses key points raised
      3. Maintains professional tone
      4. Suggests next steps if applicable
      5. Proposes times or references tasks when relevant

      Respond with only a JSON object:
      {
        "content": "the reply text",
        "tone": "professional|casual|friendly|formal",
        "confidence": 0.0-1.0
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
      const reply = {
        id: Date.now().toString(),
        messageId: message.id,
        content: parsed.content,
        tone: parsed.tone || "professional",
        confidence: parsed.confidence || 0.8,
        timestamp: new Date(),
      }
      return NextResponse.json({ reply })
    } catch {
      const reply = {
        id: Date.now().toString(),
        messageId: message.id,
        content: "Thank you for your message. I will review this and get back to you shortly.",
        tone: "professional",
        confidence: 0.6,
        timestamp: new Date(),
      }
      return NextResponse.json({ reply })
    }
  } catch (error) {
    console.error("Error generating reply:", error)
    return NextResponse.json({ error: "Failed to generate reply" }, { status: 500 })
  }
}
