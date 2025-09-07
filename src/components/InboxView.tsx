"use client"

import type React from "react"
import { useState } from "react"
import type { Message, CalendarEvent, Task } from "../types"
import MessageCard from "./MessageCard"
import MessageDetail from "./MessageDetail"
import { Search } from "lucide-react"
import type { AIService } from "../services/aiService"

interface InboxViewProps {
  messages: Message[]
  selectedMessage: Message | null
  onMessageSelect: (message: Message) => void
  onSendReply: (message: Message, content: string) => void
  aiService: AIService | null
  calendarEvents?: CalendarEvent[]
  tasks?: Task[]
  gmail?: {
    connected: boolean
    loading: boolean
    onConnect: () => void
    onRefresh: () => void
  }
}

const InboxView: React.FC<InboxViewProps> = ({
  messages,
  selectedMessage,
  onMessageSelect,
  onSendReply,
  aiService,
  calendarEvents = [],
  tasks = [],
  gmail,
}) => {
  const [searchTerm, setSearchTerm] = useState("")
  const [filterType, setFilterType] = useState<"all" | "email" | "slack" | "whatsapp">("all")
  const [filterUrgency, setFilterUrgency] = useState<"all" | "low" | "medium" | "high" | "critical">("all")
  const [isGeneratingSummary, setIsGeneratingSummary] = useState(false)
  const [summary, setSummary] = useState<any>(null)
  const [showSummary, setShowSummary] = useState(false)

  const filteredMessages = messages.filter((message) => {
    const matchesSearch =
      message.content.toLowerCase().includes(searchTerm.toLowerCase()) ||
      message.sender.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (message.subject && message.subject.toLowerCase().includes(searchTerm.toLowerCase()))

    const matchesType = filterType === "all" || message.type === filterType
    const matchesUrgency = filterUrgency === "all" || message.urgency === filterUrgency

    return matchesSearch && matchesType && matchesUrgency
  })

  const sortedMessages = filteredMessages.sort((a, b) => {
    const urgencyOrder = { critical: 4, high: 3, medium: 2, low: 1 }
    const urgencyDiff = urgencyOrder[b.urgency] - urgencyOrder[a.urgency]
    if (urgencyDiff !== 0) return urgencyDiff
    return b.timestamp.getTime() - a.timestamp.getTime()
  })

  const handleGenerateSummary = async () => {
    setIsGeneratingSummary(true)
    try {
      let attemptedRetry = false
      while (true) {
        const response = await fetch("/api/ai/summarize-messages", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ messages: filteredMessages }),
        })

        if (response.ok) {
          const data = await response.json()
          setSummary(data.summary)
          setShowSummary(true)
          break
        }

        if (response.status === 429 && !attemptedRetry) {
          const retryAfter = Number.parseInt(response.headers.get("Retry-After") || "30", 10)
          await new Promise((r) => setTimeout(r, retryAfter * 1000))
          attemptedRetry = true
          continue
        }

        alert("Failed to generate summary. Please try again later.")
        break
      }
    } catch (error) {
      console.error("Error generating summary:", error)
      alert("Failed to generate summary. Please try again.")
    } finally {
      setIsGeneratingSummary(false)
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 h-[calc(100vh-200px)]">
      {/* Message List */}
      <div className="lg:col-span-1 space-y-4">
        {/* Search and Filters */}
        <div className="bg-white p-4 rounded-lg border border-gray-200">
          <div className="space-y-3">
            {gmail && (
              <div className="flex items-center justify-between rounded-md border border-gray-200 p-2">
                <div className="text-sm text-gray-700">
                  <span
                    className={`inline-block w-2 h-2 rounded-full mr-2 ${gmail.connected ? "bg-green-500" : "bg-gray-300"}`}
                  />
                  Email source: {gmail.connected ? "Gmail Connected" : "Not Connected"}
                </div>
                <div className="flex items-center gap-2">
                  {!gmail.connected ? (
                    <button
                      onClick={gmail.onConnect}
                      disabled={gmail.loading}
                      className="px-3 py-1.5 text-sm rounded bg-blue-600 text-white hover:bg-blue-700 disabled:bg-gray-400"
                    >
                      {gmail.loading ? "Opening..." : "Connect Gmail"}
                    </button>
                  ) : (
                    <button
                      onClick={gmail.onRefresh}
                      disabled={gmail.loading}
                      className="px-3 py-1.5 text-sm rounded bg-indigo-600 text-white hover:bg-indigo-700 disabled:bg-gray-400"
                    >
                      {gmail.loading ? "Refreshing..." : "Refresh Inbox"}
                    </button>
                  )}
                </div>
              </div>
            )}

            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
              <input
                type="text"
                placeholder="Search messages..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>

            <div className="flex space-x-2">
              <select
                value={filterType}
                onChange={(e) => setFilterType(e.target.value as any)}
                className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
              >
                <option value="all">All Types</option>
                <option value="email">Email</option>
                <option value="slack">Slack</option>
                <option value="whatsapp">WhatsApp</option>
              </select>

              <select
                value={filterUrgency}
                onChange={(e) => setFilterUrgency(e.target.value as any)}
                className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
              >
                <option value="all">All Urgency</option>
                <option value="critical">Critical</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>

            {/* Summary Button */}
            <button
              onClick={handleGenerateSummary}
              disabled={isGeneratingSummary || filteredMessages.length === 0}
              className="w-full flex items-center justify-center space-x-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors"
            >
              {isGeneratingSummary ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                  <span>Generating Summary...</span>
                </>
              ) : (
                <span>Generate Inbox Summary</span>
              )}
            </button>
          </div>
        </div>

        {/* Message Stats */}
        <div className="grid grid-cols-2 gap-4">
          <div className="bg-white p-4 rounded-lg border border-gray-200">
            <div className="text-2xl font-bold text-blue-600">{messages.filter((m) => !m.isRead).length}</div>
            <div className="text-sm text-gray-600">Unread</div>
          </div>
          <div className="bg-white p-4 rounded-lg border border-gray-200">
            <div className="text-2xl font-bold text-red-600">
              {messages.filter((m) => m.urgency === "critical").length}
            </div>
            <div className="text-sm text-gray-600">Critical</div>
          </div>
        </div>

        {/* Messages */}
        <div className="space-y-3 overflow-y-auto max-h-[600px]">
          {sortedMessages.map((message) => (
            <MessageCard
              key={message.id}
              message={message}
              onSelect={onMessageSelect}
              isSelected={selectedMessage?.id === message.id}
            />
          ))}
          {sortedMessages.length === 0 && (
            <div className="text-center py-8 text-gray-500">No messages match your filters</div>
          )}
        </div>
      </div>

      {/* Message Detail OR Summary */}
      <div className="lg:col-span-2">
        {/* Summary Display */}
        {showSummary && summary ? (
          <div className="bg-white rounded-lg border border-gray-200 p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-gray-900">Inbox Summary</h3>
              <button onClick={() => setShowSummary(false)} className="text-gray-500 hover:text-gray-700">
                ✕
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <h4 className="font-medium text-gray-900 mb-2">Overview</h4>
                <p className="text-gray-700">{summary.summary}</p>
              </div>

              {summary.keyTopics && summary.keyTopics.length > 0 && (
                <div>
                  <h4 className="font-medium text-gray-900 mb-2">Key Topics</h4>
                  <div className="flex flex-wrap gap-2">
                    {summary.keyTopics.map((topic: string, index: number) => (
                      <span key={index} className="px-3 py-1 bg-blue-100 text-blue-700 rounded-full text-sm">
                        {topic}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {summary.urgentItems && summary.urgentItems.length > 0 && (
                <div>
                  <h4 className="font-medium text-gray-900 mb-2">Urgent Items</h4>
                  <ul className="space-y-1">
                    {summary.urgentItems.map((item: string, index: number) => (
                      <li key={index} className="text-red-600 text-sm">
                        • {item}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {summary.actionItems && summary.actionItems.length > 0 && (
                <div>
                  <h4 className="font-medium text-gray-900 mb-2">Action Items</h4>
                  <ul className="space-y-1">
                    {summary.actionItems.map((item: string, index: number) => (
                      <li key={index} className="text-orange-600 text-sm">
                        • {item}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        ) : selectedMessage ? (
          <MessageDetail
            message={selectedMessage}
            onSendReply={onSendReply}
            calendarEvents={calendarEvents}
            tasks={tasks}
          />
        ) : (
          <div className="bg-white rounded-lg border border-gray-200 p-8 text-center">
            <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <Search className="w-8 h-8 text-gray-400" />
            </div>
            <h3 className="text-lg font-medium text-gray-900 mb-2">Select a message</h3>
            <p className="text-gray-600">Choose a message from the inbox to view details and generate smart replies</p>
          </div>
        )}
      </div>
    </div>
  )
}

export default InboxView
