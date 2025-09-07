import { type NextRequest, NextResponse } from "next/server"
import { GoogleGenerativeAI } from "@google/generative-ai"

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || "AIzaSyAsVEJS_02OsbtOH0YA2-tftEjwUre51GA")

export async function POST(request: NextRequest) {
  try {
    const { messages } = await request.json()

    if (!messages || !Array.isArray(messages)) {
      return NextResponse.json({ error: "Messages array is required" }, { status: 400 })
    }

    const primaryModelName = process.env.GEMINI_MODEL || "gemini-1.5-flash"
    const fallbackModelName = process.env.GEMINI_FALLBACK_MODEL || "gemini-1.5-flash-8b"
    const getModel = (name: string) =>
      genAI.getGenerativeModel({ model: name, generationConfig: { responseMimeType: "application/json" } })
    const parseRetryAfterSeconds = (err: unknown): number => {
      const msg = (err as any)?.message || ""
      // Attempt to read RetryInfo "retryDelay":"29s" from error message if present
      const m = msg.match(/"retryDelay":"(\d+)s"/)
      return m ? Number.parseInt(m[1], 10) : 30
    }
    const isRateLimited = (err: unknown) => {
      const status = (err as any)?.status || (err as any)?.response?.status
      const msg = (err as any)?.message || ""
      return status === 429 || msg.includes("429") || msg.toLowerCase().includes("quota")
    }

    const messagesText = messages
      .map(
        (msg: any) =>
          `From: ${msg.sender} | Subject: ${msg.subject || "N/A"} | Urgency: ${msg.urgency} | Content: ${msg.content}`,
      )
      .join("\n\n")

    const prompt = `
      Analyze and summarize the following messages from an inbox. Provide insights about:
      - Key themes and topics
      - Urgent items requiring attention
      - Action items and deadlines
      - Overall sentiment and tone
      - Recommendations for prioritization
      
      Messages:
      ${messagesText}
      
      Respond with only a JSON object:
      {
        "summary": "comprehensive summary text",
        "keyTopics": ["topic1", "topic2", "topic3"],
        "urgentItems": ["urgent item 1", "urgent item 2"],
        "actionItems": ["action 1", "action 2"],
        "recommendations": ["recommendation 1", "recommendation 2"]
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
        // retry with fallback model once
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
      return NextResponse.json({
        summary: {
          summary: "Unable to generate detailed summary. Please review messages individually.",
          keyTopics: ["General correspondence"],
          urgentItems: messages
            .filter((m: any) => m.urgency === "critical")
            .map((m: any) => m.subject || "Critical message"),
          actionItems: ["Review all messages"],
          recommendations: ["Prioritize critical messages", "Follow up on pending items"],
        },
      })
    }
  } catch (error) {
    console.error("Error generating summary:", error)
    return NextResponse.json({ error: "Failed to generate summary" }, { status: 500 })
  }
}
