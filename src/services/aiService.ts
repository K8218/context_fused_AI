import type { Message, SmartReply, Task } from "../types"

export class AIService {
  constructor(apiKey: string) {
    // Deprecated direct key usage; keep signature for compatibility but do not instantiate SDK on client
  }

  async classifyUrgency(message: Message): Promise<{ urgency: Message["urgency"]; confidence: number }> {
    try {
      const prompt = `
        Analyze the following message and classify its urgency level. Consider factors like:
        - Deadlines mentioned
        - Language intensity
        - Request type
        - Business impact
        
        Message: "${message.content}"
        Subject: "${message.subject || "N/A"}"
        Sender: "${message.sender}"
        
        Respond with only a JSON object containing:
        {
          "urgency": "low|medium|high|critical",
          "confidence": 0.0-1.0,
          "reasoning": "brief explanation"
        }
      `

      const res = await fetch("/api/ai/classify-urgency", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, prompt }),
      })

      if (!res.ok) {
        throw new Error("Failed to classify urgency")
      }

      const data = await res.json()
      return {
        urgency: data.urgency,
        confidence: data.confidence,
      }
    } catch (error) {
      console.error("Error classifying urgency:", error)
      return { urgency: "medium", confidence: 0.5 }
    }
  }

  async generateReply(
    message: Message,
    guidance?: string,
    context?: { calendarEvents?: any[]; tasks?: any[] },
  ): Promise<SmartReply> {
    try {
      const res = await fetch("/api/ai/generate-reply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, context, guidance }),
      })

      if (!res.ok) {
        if (res.status === 429) {
          const retryAfter = Number.parseInt(res.headers.get("Retry-After") || "30", 10)
          await new Promise((r) => setTimeout(r, retryAfter * 1000))
          const retry = await fetch("/api/ai/generate-reply", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ message, context, guidance }),
          })
          if (!retry.ok) throw new Error("Rate limited")
          const data = await retry.json()
          return { ...data.reply, timestamp: new Date(data.reply.timestamp || Date.now()) }
        }
        throw new Error("Failed to generate")
      }

      const data = await res.json()
      return { ...data.reply, timestamp: new Date(data.reply.timestamp || Date.now()) }
    } catch (error) {
      console.error("Error generating reply:", error)
      return {
        id: Date.now().toString(),
        messageId: message.id,
        content: "Thank you for your message. I will review this and get back to you shortly.",
        tone: "professional",
        confidence: 0.6,
        timestamp: new Date(),
      }
    }
  }

  async extractTasks(message: Message): Promise<Task[]> {
    try {
      const prompt = `
        Analyze the following message and extract any actionable tasks. Look for:
        - Explicit requests or assignments
        - Deadlines or time-sensitive items
        - Action items that need follow-up
        - Meeting preparations or deliverables
        
        Message: "${message.content}"
        Subject: "${message.subject || "N/A"}"
        Sender: "${message.sender}"
        
        Respond with only a JSON array of tasks:
        [
          {
            "title": "brief task title",
            "description": "detailed description",
            "priority": "low|medium|high",
            "dueDate": "ISO date string or null",
            "confidence": 0.0-1.0
          }
        ]
        
        If no tasks are found, return an empty array: []
      `

      const res = await fetch("/api/ai/extract-tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, prompt }),
      })

      if (!res.ok) {
        throw new Error("Failed to extract tasks")
      }

      const data = await res.json()
      return data.tasks.map((task: any, index: number) => ({
        id: `${Date.now()}-${index}`,
        title: task.title,
        description: task.description,
        priority: task.priority || "medium",
        status: "todo" as const,
        dueDate: task.dueDate ? new Date(task.dueDate) : undefined,
        extractedFrom: message.sender,
        confidence: task.confidence || 0.7,
      }))
    } catch (error) {
      console.error("Error extracting tasks:", error)
      return []
    }
  }

  async analyzeContext(message: Message): Promise<string[]> {
    try {
      const prompt = `
        Analyze the following message and extract key context tags that would help with:
        - Categorization
        - Priority routing
        - Related message grouping
        - Smart reply generation
        
        Message: "${message.content}"
        Subject: "${message.subject || "N/A"}"
        
        Respond with only a JSON array of 3-5 relevant context tags:
        ["tag1", "tag2", "tag3"]
        
        Focus on: topics, departments, urgency indicators, action types, project names
      `

      const res = await fetch("/api/ai/analyze-context", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, prompt }),
      })

      if (!res.ok) {
        throw new Error("Failed to analyze context")
      }

      const data = await res.json()
      return Array.isArray(data.tags) ? data.tags : []
    } catch (error) {
      console.error("Error analyzing context:", error)
      return []
    }
  }

  async suggestMeetingTimes(message: Message): Promise<Date[]> {
    try {
      const prompt = `
        Analyze this message for meeting scheduling requests and suggest optimal meeting times.
        Consider business hours (9 AM - 5 PM) and common meeting patterns.
        
        Message: "${message.content}"
        Current time: ${new Date().toISOString()}
        
        Respond with only a JSON array of ISO date strings for suggested meeting times:
        ["2025-01-16T14:00:00.000Z", "2025-01-16T15:00:00.000Z"]
        
        If no meeting is mentioned, return an empty array: []
      `

      const res = await fetch("/api/ai/suggest-meeting-times", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, prompt }),
      })

      if (!res.ok) {
        throw new Error("Failed to suggest meeting times")
      }

      const data = await res.json()
      return Array.isArray(data.meetingTimes) ? data.meetingTimes.map((dateStr) => new Date(dateStr)) : []
    } catch (error) {
      console.error("Error suggesting meeting times:", error)
      return []
    }
  }
}
