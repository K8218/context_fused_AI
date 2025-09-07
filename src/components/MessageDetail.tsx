"use client"

import type React from "react"
import { useState } from "react"
import type { Message, CalendarEvent, Task } from "../types"
import {
  Mail,
  MessageSquare,
  MessageCircle,
  Clock,
  Paperclip,
  AlertTriangle,
  Sparkles,
  Copy,
  RefreshCcw,
  Send,
  FileText,
} from "lucide-react"

interface MessageDetailProps {
  message: Message
  onSendReply: (message: Message, content: string) => void
  calendarEvents?: CalendarEvent[]
  tasks?: Task[]
}

const MessageDetail: React.FC<MessageDetailProps> = ({ message, onSendReply, calendarEvents = [], tasks = [] }) => {
  const [isGenerating, setIsGenerating] = useState(false)
  const [generatedReply, setGeneratedReply] = useState<string>("")
  const [draftReply, setDraftReply] = useState<string>("")
  const [isSummarizing, setIsSummarizing] = useState(false)
  const [summary, setSummary] = useState<string | null>(null)
  const [guidance, setGuidance] = useState<string>("") // guidance for regenerate
  const [sentOpen, setSentOpen] = useState(false)

  const getTypeIcon = () => {
    switch (message.type) {
      case "email":
        return <Mail className="w-5 h-5" />
      case "slack":
        return <MessageSquare className="w-5 h-5" />
      case "whatsapp":
        return <MessageCircle className="w-5 h-5" />
    }
  }

  const getUrgencyColor = () => {
    switch (message.urgency) {
      case "critical":
        return "bg-red-100 border-red-300 text-red-800"
      case "high":
        return "bg-orange-100 border-orange-300 text-orange-800"
      case "medium":
        return "bg-yellow-100 border-yellow-300 text-yellow-800"
      case "low":
        return "bg-green-100 border-green-300 text-green-800"
    }
  }

  const getTypeColor = () => {
    switch (message.type) {
      case "email":
        return "text-blue-600 bg-blue-50"
      case "slack":
        return "text-purple-600 bg-purple-50"
      case "whatsapp":
        return "text-green-600 bg-green-50"
    }
  }

  async function generateReplyOnce() {
    const response = await fetch("/api/ai/generate-reply", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message, context: { calendarEvents, tasks }, guidance }),
    })
    if (!response.ok) return { ok: false as const, retryAfter: response.headers.get("Retry-After") }
    const data = await response.json()
    return { ok: true as const, content: data.reply.content as string }
  }

  const handleGenerateReply = async () => {
    setIsGenerating(true)
    try {
      let attemptedRetry = false
      while (true) {
        const result = await generateReplyOnce()
        if (result.ok) {
          setGeneratedReply(result.content)
          setDraftReply(result.content)
          break
        }
        if (!attemptedRetry && result.retryAfter) {
          const retryAfter = Number.parseInt(result.retryAfter, 10) || 30
          await new Promise((r) => setTimeout(r, retryAfter * 1000))
          attemptedRetry = true
          continue
        }
        alert("Failed to generate reply. Please try again later.")
        break
      }
    } catch (error) {
      console.error("[v0] Failed to generate reply:", error)
      alert("Failed to generate reply. Please try again.")
    } finally {
      setIsGenerating(false)
    }
  }

  const handleRegenerate = async () => {
    await handleGenerateReply()
  }

  const handleSend = async () => {
    if (!draftReply.trim()) {
      alert("Please write or generate a reply before sending.")
      return
    }

    try {
      const res = await fetch("/api/ai/extract-schedule", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          originalMessage: message.content,
          replyDraft: draftReply,
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        }),
      })
      if (res.ok) {
        const data = await res.json()
        if (data.shouldSchedule && data.event) {
          // Dispatch a custom event so App/Calendar can listen and add an event
          window.dispatchEvent(
            new CustomEvent("ai:schedule-event", {
              detail: {
                event: {
                  id: `${Date.now()}`,
                  title: data.event.title,
                  start: new Date(data.event.start),
                  end: new Date(data.event.end),
                  attendees: data.event.attendees || [],
                  type: "meeting",
                },
              },
            }),
          )
          // Also dispatch a task creation event for ToDo list
          window.dispatchEvent(
            new CustomEvent("ai:create-task", {
              detail: {
                task: {
                  id: `${Date.now()}-task`,
                  title: `Prepare: ${data.event.title}`,
                  description: `Confirmed meeting. Prepare agenda and materials. Attendees: ${(data.event.attendees || []).join(", ")}`,
                  priority: "high",
                  status: "todo",
                  dueDate: new Date(data.event.start),
                },
              },
            }),
          )
        }
      }
    } catch (e) {
      console.error("[v0] extract schedule failed", e)
      // continue sending anyway
    }

    onSendReply(message, draftReply.trim())
    setSentOpen(true)
  }

  const handleSummarize = async () => {
    setIsSummarizing(true)
    try {
      let attempted = false
      while (true) {
        const res = await fetch("/api/ai/summarize-message", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message }),
        })
        if (res.ok) {
          const data = await res.json()
          setSummary(data.summary?.summary || data.summary || "No summary available.")
          break
        }
        if (res.status === 429 && !attempted) {
          const retryAfter = Number.parseInt(res.headers.get("Retry-After") || "30", 10)
          await new Promise((r) => setTimeout(r, retryAfter * 1000))
          attempted = true
          continue
        }
        alert("Failed to generate summary. Please try again later.")
        break
      }
    } catch (e) {
      console.error("[v0] summarize error:", e)
      alert("Failed to generate summary.")
    } finally {
      setIsSummarizing(false)
    }
  }

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text)
  }

  return (
    <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
      {/* Message Header */}
      <div className="p-6 border-b border-gray-200">
        <div className="flex items-start justify-between mb-4">
          <div className="flex items-center space-x-3">
            <div className={`p-2 rounded-lg ${getTypeColor()}`}>{getTypeIcon()}</div>
            <div>
              <h2 className="text-lg font-semibold text-gray-900">{message.sender}</h2>
              <div className="flex items-center space-x-2 text-sm text-gray-600">
                <Clock className="w-4 h-4" />
                <span>{message.timestamp.toLocaleString()}</span>
              </div>
            </div>
          </div>
          <div className="flex items-center space-x-3">
            <span className={`px-3 py-1 text-sm font-medium rounded-full border ${getUrgencyColor()}`}>
              {message.urgency.toUpperCase()}
            </span>
            {message.urgency === "critical" && <AlertTriangle className="w-5 h-5 text-red-500" />}
          </div>
        </div>

        {message.subject && <h3 className="text-xl font-bold text-gray-900 mb-2">{message.subject}</h3>}

        {message.attachments && message.attachments.length > 0 && (
          <div className="flex items-center space-x-2 text-sm text-gray-600">
            <Paperclip className="w-4 h-4" />
            <span>
              {message.attachments.length} attachment(s): {message.attachments.join(", ")}
            </span>
          </div>
        )}
      </div>

      {/* Message Content */}
      <div className="p-6">
        <div className="prose max-w-none">
          <p className="text-gray-700 leading-relaxed whitespace-pre-wrap">{message.content}</p>
        </div>

        <div className="mt-4">
          <button
            onClick={handleSummarize}
            disabled={isSummarizing}
            className="inline-flex items-center space-x-2 px-3 py-2 bg-gray-100 text-gray-800 rounded-md hover:bg-gray-200 disabled:opacity-60"
          >
            {isSummarizing ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-gray-600" />
                <span>Summarizing...</span>
              </>
            ) : (
              <>
                <FileText className="w-4 h-4" />
                <span>Generate Summary</span>
              </>
            )}
          </button>

          {summary && (
            <div className="mt-3 p-3 bg-gray-50 border border-gray-200 rounded-md text-sm text-gray-800 whitespace-pre-wrap">
              {summary}
            </div>
          )}
        </div>

        {/* Context Tags */}
        {message.context && message.context.length > 0 && (
          <div className="mt-6">
            <h4 className="text-sm font-medium text-gray-900 mb-2">Context Analysis</h4>
            <div className="flex flex-wrap gap-2">
              {message.context.map((tag, index) => (
                <span key={index} className="px-3 py-1 text-sm bg-blue-100 text-blue-700 rounded-full">
                  {tag}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* AI Confidence */}
        {message.confidence && (
          <div className="mt-4 p-3 bg-gray-50 rounded-lg">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-gray-700">AI Confidence Score</span>
              <span className="text-sm font-bold text-blue-600">{Math.round(message.confidence * 100)}%</span>
            </div>
            <div className="mt-2 w-full bg-gray-200 rounded-full h-2">
              <div
                className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                style={{ width: `${message.confidence * 100}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Guidance for Regenerate */}
      <div className="p-6 border-t border-gray-200">
        <label className="block text-sm font-medium text-gray-700 mb-1">Optional Guidance for Smart Suggestion</label>
        <input
          value={guidance}
          onChange={(e) => setGuidance(e.target.value)}
          placeholder="e.g., Propose Wednesday afternoon, keep it concise, confirm location"
          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
        />
        <p className="text-xs text-gray-500 mt-1">
          This guidance is sent to the AI on Generate/Regenerate to steer the tone and content.
        </p>
      </div>

      {/* Action Buttons + Editable suggestion */}
      <div className="p-6 border-t border-gray-200 bg-gray-50 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <button
              onClick={handleGenerateReply}
              disabled={isGenerating}
              className="flex items-center space-x-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors duration-200"
            >
              {isGenerating ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                  <span>Generating...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>Generate</span>
                </>
              )}
            </button>
            <button
              onClick={handleRegenerate}
              disabled={isGenerating}
              className="flex items-center space-x-2 px-4 py-2 bg-gray-200 text-gray-800 rounded-lg hover:bg-gray-300 transition-colors"
            >
              <RefreshCcw className="w-4 h-4" />
              <span>Regenerate</span>
            </button>
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={() => copyToClipboard(message.content)}
              className="p-2 text-gray-600 hover:text-gray-800 hover:bg-gray-200 rounded-lg transition-colors"
              title="Copy message content"
            >
              <Copy className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Smart Suggestion</label>
          <textarea
            rows={6}
            value={draftReply}
            onChange={(e) => setDraftReply(e.target.value)}
            placeholder="Generate a reply to start, then edit it here..."
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
          />
          <div className="flex justify-end mt-2">
            <button
              onClick={handleSend}
              className="inline-flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
              title="Send finalized suggestion"
            >
              <Send className="w-4 h-4" />
              <span>Send</span>
            </button>
          </div>
        </div>
      </div>

      {sentOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="bg-white w-full max-w-md rounded-lg p-6 shadow-xl">
            <h3 className="text-lg font-semibold text-gray-900">Message Sent</h3>
            <p className="mt-2 text-sm text-gray-600">
              Your reply has been sent. Any accepted meetings were added to the Calendar and Tasks.
            </p>
            <div className="mt-4 flex justify-end gap-3">
              <button
                onClick={() => setSentOpen(false)}
                className="px-4 py-2 rounded-lg border hover:bg-gray-100 text-gray-700"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default MessageDetail
