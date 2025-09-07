import { GoogleGenerativeAI } from "@google/generative-ai"

const PRIMARY_MODEL = process.env.GEMINI_MODEL || "gemini-1.5-flash"
const FALLBACK_MODEL = process.env.GEMINI_FALLBACK_MODEL || "gemini-1.5-flash-8b"

export function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY
  if (!apiKey) throw new Error("Missing GEMINI_API_KEY")
  return new GoogleGenerativeAI(apiKey)
}

export function getModel(genai: GoogleGenerativeAI, modelName = PRIMARY_MODEL) {
  return genai.getGenerativeModel({
    model: modelName,
  })
}

// best-effort JSON parse for model outputs
export function safeJsonParse<T = unknown>(text: string): T | null {
  try {
    const trimmed = text.trim()
    const cleaned = trimmed.startsWith("```") ? trimmed.replace(/```json|```/g, "").trim() : trimmed
    return JSON.parse(cleaned) as T
  } catch {
    return null
  }
}

export type RetryResult<T> = {
  ok: boolean
  status: number
  data?: T
  error?: string
  retryAfterMs?: number
}

export async function callWithFallback<T>(call: (modelName: string) => Promise<T>): Promise<RetryResult<T>> {
  try {
    const data = await call(PRIMARY_MODEL)
    return { ok: true, status: 200, data }
  } catch (err: any) {
    // detect 429 from SDK error text
    const msg = String(err?.message || err)
    if (msg.includes("429")) {
      // retry with fallback
      try {
        const data = await call(FALLBACK_MODEL)
        return { ok: true, status: 200, data }
      } catch (err2: any) {
        const msg2 = String(err2?.message || err2)
        const retryAfter = /retryDelay":"(\d+)s/.exec(msg2)?.[1]
        return {
          ok: false,
          status: 429,
          error: msg2,
          retryAfterMs: retryAfter ? Number(retryAfter) * 1000 : 30000,
        }
      }
    }
    return { ok: false, status: 500, error: msg }
  }
}
