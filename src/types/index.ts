export interface Message {
  id: string
  type: "email" | "slack" | "whatsapp"
  sender: string
  subject?: string
  content: string
  timestamp: Date
  urgency: "low" | "medium" | "high" | "critical"
  isRead: boolean
  confidence?: number
  context?: string[]
  attachments?: string[]
}

export interface SmartReply {
  id: string
  messageId: string
  content: string
  tone: "professional" | "casual" | "friendly" | "formal"
  confidence: number
  timestamp: Date
}

export interface CalendarEvent {
  id: string
  title: string
  start: Date
  end: Date
  attendees: string[]
  type: "meeting" | "call" | "event"
  status: "confirmed" | "tentative" | "cancelled"
}

export interface Task {
  id: string
  title: string
  description: string
  priority: "low" | "medium" | "high"
  status: "todo" | "in-progress" | "review" | "done"
  assignee?: string
  dueDate?: Date
  extractedFrom?: string
  confidence?: number
  checklist?: string[]
}

export interface AuditEntry {
  id: string
  action: string
  user: string
  timestamp: Date
  details: Record<string, any> | string
  confidence?: number
  success: boolean
}

export interface AvailabilitySlot {
  start: Date
  end: Date
  available: boolean
}
