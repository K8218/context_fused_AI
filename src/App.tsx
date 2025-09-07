"use client"

import { useState, useEffect } from "react"
import { Inbox, MessageSquare, Calendar, CheckSquare, FileText, Brain } from "lucide-react"
import InboxView from "./components/InboxView"
import SmartRepliesView from "./components/SmartRepliesView"
import CalendarView from "./components/CalendarView"
import TasksView from "./components/TasksView"
import AuditLogView from "./components/AuditLogView"
import type { Message, SmartReply, CalendarEvent, Task, AuditEntry } from "./types"
import { mockMessages, mockReplies, mockEvents, mockTasks, mockAuditLog } from "./data/mockData"
import type { AIService } from "./services/aiService"
import { getBrowserSupabase } from "../lib/supabase/client"

type TabType = "inbox" | "replies" | "calendar" | "tasks" | "audit"

function App() {
  const [activeTab, setActiveTab] = useState<TabType>("inbox")
  const [messages, setMessages] = useState<Message[]>(mockMessages)
  const [replies, setReplies] = useState<SmartReply[]>(mockReplies)
  const [events, setEvents] = useState<CalendarEvent[]>(mockEvents)
  const [tasks, setTasks] = useState<Task[]>(mockTasks)
  const [auditLog, setAuditLog] = useState<AuditEntry[]>(mockAuditLog)
  const [selectedMessage, setSelectedMessage] = useState<Message | null>(null)
  const [aiService, setAiService] = useState<AIService | null>(null)
  const supabase = getBrowserSupabase()

  const [gmailConnected, setGmailConnected] = useState<boolean>(false)
  const [gmailLoading, setGmailLoading] = useState<boolean>(false)

  const handleLogout = async () => {
    await supabase.auth.signOut()
    window.location.href = "/login"
  }

  const handleConnectGmail = async () => {
    try {
      setGmailLoading(true)
      const res = await fetch("/api/google/auth-url")
      const data = await res.json()
      if (data?.url) {
        window.location.href = data.url
      } else {
        alert("Could not start Google OAuth. Check GOOGLE_* env vars.")
      }
    } catch (e) {
      console.error("[v0] Gmail connect error:", e)
      alert("Failed to start Google OAuth.")
    } finally {
      setGmailLoading(false)
    }
  }

  const handleRefreshGmail = async () => {
    try {
      setGmailLoading(true)
      const res = await fetch("/api/gmail/messages?max=20", { cache: "no-store" })
      if (res.status === 401) {
        setGmailConnected(false)
        alert("Please connect Gmail first.")
        return
      }
      if (!res.ok) {
        const txt = await res.text()
        console.error("[v0] Gmail fetch failed:", txt)
        alert("Failed to fetch Gmail messages.")
        return
      }
      const data = await res.json()
      setGmailConnected(!!data.connected)

      const gmailMsgs: Message[] = (data.messages || []).map(
        (m: any): Message => ({
          id: `gmail:${m.id}`,
          type: "email",
          sender: m.from || "unknown",
          subject: m.subject || "(no subject)",
          content: m.body || m.snippet || "",
          timestamp: m.date ? new Date(m.date) : new Date(),
          urgency: "medium",
          isRead: false,
          confidence: 0.9,
          context: ["gmail"],
          attachments: [],
        }),
      )

      // keep non-email mock messages; replace email set with Gmail
      setMessages((prev) => {
        const nonEmail = prev.filter((x) => x.type !== "email")
        return [...gmailMsgs, ...nonEmail]
      })
    } catch (e) {
      console.error("[v0] Gmail refresh error:", e)
      alert("Failed to load Gmail messages.")
    } finally {
      setGmailLoading(false)
    }
  }

  useEffect(() => {
    // Initialize AI service here if needed

    function onScheduleEvent(e: Event) {
      const detail = (e as CustomEvent).detail
      if (!detail?.event) return
      const evt = detail.event as Partial<CalendarEvent>
      handleScheduleMeeting(evt)
    }

    function onCreateTask(e: Event) {
      const detail = (e as CustomEvent).detail
      const task = detail?.task as Partial<Task> | undefined
      if (!task) return
      setTasks((prev) => [
        ...prev,
        {
          id: task.id || Date.now().toString(),
          title: task.title || "New Task",
          description: task.description || "",
          priority: (task as any).priority || "medium",
          status: (task as any).status || "todo",
          dueDate: task.dueDate ? new Date(task.dueDate) : undefined,
          assignee: (task as any).assignee,
          extractedFrom: (task as any).extractedFrom,
          confidence: (task as any).confidence,
          ...((task as any).checklist ? { checklist: (task as any).checklist } : {}),
        },
      ])

      setAuditLog((prev) => [
        {
          id: Date.now().toString(),
          action: "Task Created",
          user: "User",
          timestamp: new Date(),
          details: { title: task.title },
          success: true,
        },
        ...prev,
      ])
    }

    function onUpdateTask(e: Event) {
      const detail = (e as CustomEvent).detail as
        | { id: string; title?: string; description?: string; checklist?: string[] }
        | undefined
      if (!detail?.id) return
      setTasks((prev) =>
        prev.map((t) =>
          t.id === detail.id
            ? {
                ...t,
                title: detail.title ?? t.title,
                description: detail.description ?? t.description,
                ...(detail.checklist ? { checklist: detail.checklist } : {}),
              }
            : t,
        ),
      )
      setAuditLog((prev) => [
        {
          id: Date.now().toString(),
          action: "Task Improved with AI",
          user: "User",
          timestamp: new Date(),
          details: { taskId: detail.id },
          success: true,
        },
        ...prev,
      ])
    }

    window.addEventListener("ai:schedule-event", onScheduleEvent as EventListener)
    window.addEventListener("ai:create-task", onCreateTask as EventListener)
    window.addEventListener("ai:update-task", onUpdateTask as EventListener)
    return () => {
      window.removeEventListener("ai:schedule-event", onScheduleEvent as EventListener)
      window.removeEventListener("ai:create-task", onCreateTask as EventListener)
      window.removeEventListener("ai:update-task", onUpdateTask as EventListener)
    }
  }, [])

  useEffect(() => {
    const url = new URL(window.location.href)
    const gmailFlag = url.searchParams.get("gmail")
    if (gmailFlag === "connected") {
      // clean URL and auto-refresh inbox
      url.searchParams.delete("gmail")
      window.history.replaceState({}, "", url.toString())
      setGmailConnected(true)
      // fire and forget; user sees "Refreshing..."
      handleRefreshGmail()
    } else {
      // query server status (cookies) to show connected badge even before a refresh
      fetch("/api/gmail/status", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : { connected: false }))
        .then((j) => setGmailConnected(!!j.connected))
        .catch(() => setGmailConnected(false))
    }
  }, [])

  const tabs = [
    { id: "inbox", label: "Inbox", icon: Inbox, count: messages.filter((m) => !m.isRead).length },
    { id: "replies", label: "Smart Replies", icon: MessageSquare, count: replies.length },
    { id: "calendar", label: "Calendar", icon: Calendar, count: events.filter((e) => e.status === "tentative").length },
    { id: "tasks", label: "Tasks", icon: CheckSquare, count: tasks.filter((t) => t.status !== "done").length },
    { id: "audit", label: "Audit Log", icon: FileText, count: auditLog.length },
  ]

  const handleMessageSelect = (message: Message) => {
    setSelectedMessage(message)
    if (!message.isRead) {
      setMessages((prev) => prev.map((m) => (m.id === message.id ? { ...m, isRead: true } : m)))
    }
  }

  const handleSendReply = (message: Message, content: string) => {
    const reply: SmartReply = {
      id: Date.now().toString(),
      messageId: message.id,
      content,
      tone: "professional",
      confidence: 0.9,
      timestamp: new Date(),
    }

    setReplies((prev) => [reply, ...prev])

    const auditEntry: AuditEntry = {
      id: Date.now().toString(),
      action: "Reply Sent",
      user: "User",
      timestamp: new Date(),
      details: { messageId: message.id, replyId: reply.id },
      success: true,
    }
    setAuditLog((prev) => [auditEntry, ...prev])

    // Optionally switch to "Smart Replies" tab after sending
    setActiveTab("replies")
  }

  const handleTaskStatusChange = (taskId: string, newStatus: Task["status"]) => {
    setTasks((prev) => prev.map((task) => (task.id === taskId ? { ...task, status: newStatus } : task)))

    // Add audit entry
    const auditEntry: AuditEntry = {
      id: Date.now().toString(),
      action: "Task Status Updated",
      user: "User",
      timestamp: new Date(),
      details: { taskId, newStatus },
      success: true,
    }
    setAuditLog((prev) => [auditEntry, ...prev])
  }

  const handleScheduleMeeting = (event: Partial<CalendarEvent>) => {
    const newEvent: CalendarEvent = {
      id: Date.now().toString(),
      title: event.title || "New Meeting",
      start: event.start || new Date(),
      end: event.end || new Date(Date.now() + 60 * 60 * 1000),
      attendees: event.attendees || [],
      type: event.type || "meeting",
      status: "tentative",
    }
    setEvents((prev) => [...prev, newEvent])
    const auditEntry: AuditEntry = {
      id: Date.now().toString(),
      action: "Meeting Scheduled",
      user: "User",
      timestamp: new Date(),
      details: { eventId: newEvent.id, title: newEvent.title },
      success: true,
    }
    setAuditLog((prev) => [auditEntry, ...prev])
  }

  const handleUpdateEvent = (updated: CalendarEvent) => {
    setEvents((prev) => prev.map((ev) => (ev.id === updated.id ? { ...ev, ...updated } : ev)))
    setAuditLog((prev) => [
      {
        id: Date.now().toString(),
        action: "Meeting Updated",
        user: "User",
        timestamp: new Date(),
        details: { eventId: updated.id, title: updated.title },
        success: true,
      },
      ...prev,
    ])
  }

  const renderTabContent = () => {
    switch (activeTab) {
      case "inbox":
        return (
          <InboxView
            messages={messages}
            selectedMessage={selectedMessage}
            onMessageSelect={handleMessageSelect}
            onSendReply={handleSendReply}
            aiService={aiService}
            calendarEvents={events}
            tasks={tasks}
            gmail={{
              connected: gmailConnected,
              loading: gmailLoading,
              onConnect: handleConnectGmail,
              onRefresh: handleRefreshGmail,
            }}
          />
        )
      case "replies":
        return (
          <SmartRepliesView
            replies={replies}
            messages={messages}
            onSendReply={(reply) => {
              // Handle sending reply
              console.log("Sending reply:", reply)
            }}
          />
        )
      case "calendar":
        return (
          <CalendarView events={events} onScheduleMeeting={handleScheduleMeeting} onUpdateEvent={handleUpdateEvent} />
        )
      case "tasks":
        return (
          <TasksView
            tasks={tasks}
            onTaskStatusChange={handleTaskStatusChange}
            onAddTask={() => {
              const newTask: Task = {
                id: Date.now().toString(),
                title: "New Task",
                description: "Describe the work to be done.",
                priority: "medium",
                status: "todo",
                dueDate: undefined,
              }
              setTasks((prev) => [newTask, ...prev])
              setAuditLog((prev) => [
                {
                  id: Date.now().toString(),
                  action: "Task Created",
                  user: "User",
                  timestamp: new Date(),
                  details: { taskId: newTask.id, title: newTask.title },
                  success: true,
                },
                ...prev,
              ])
            }}
          />
        )
      case "audit":
        return <AuditLogView auditLog={auditLog} />
      default:
        return null
    }
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-blue-600 rounded-lg">
              <Brain className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-gray-900">Context-Fused Agent AI</h1>
              <p className="text-sm text-gray-600">Intelligent Inbox Dashboard</p>
            </div>
          </div>
          <div className="flex items-center space-x-4">
            <div className="text-sm text-gray-600">{messages.filter((m) => !m.isRead).length} unread messages</div>
            <div className="w-3 h-3 rounded-full bg-green-500" title="AI Connected" />
            <button
              onClick={handleLogout}
              className="text-sm px-3 py-1 rounded bg-gray-100 hover:bg-gray-200"
              title="Sign out"
            >
              Logout
            </button>
          </div>
        </div>
      </header>

      {/* Navigation Tabs */}
      <nav className="bg-white border-b border-gray-200 px-6">
        <div className="flex space-x-8">
          {tabs.map((tab) => {
            const Icon = tab.icon
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as TabType)}
                className={`flex items-center space-x-2 py-4 px-2 border-b-2 font-medium text-sm transition-colors ${
                  activeTab === tab.id
                    ? "border-blue-500 text-blue-600"
                    : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
                {tab.count > 0 && (
                  <span className="ml-2 px-2 py-1 text-xs bg-blue-100 text-blue-600 rounded-full">{tab.count}</span>
                )}
              </button>
            )
          })}
        </div>
      </nav>

      {/* Main Content */}
      <main className="p-6">{renderTabContent()}</main>
    </div>
  )
}

export default App
