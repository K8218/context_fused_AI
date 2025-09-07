"use client"

import type React from "react"
import { useMemo, useState } from "react"
import type { CalendarEvent } from "../types"
import { ChevronLeft, ChevronRight, Plus, Clock, Users, Video, Pencil, CalendarDays, Sparkles } from "lucide-react"

interface CalendarViewProps {
  events: CalendarEvent[]
  onScheduleMeeting: (event: Partial<CalendarEvent>) => void
  onUpdateEvent: (event: CalendarEvent) => void // new prop to save edits
}

const CalendarView: React.FC<CalendarViewProps> = ({ events, onScheduleMeeting, onUpdateEvent }) => {
  const [currentDate, setCurrentDate] = useState(new Date())
  const [showScheduler, setShowScheduler] = useState(false)
  const [showOverview, setShowOverview] = useState(false) // toggle weekly overview
  const [freeSlots, setFreeSlots] = useState<{ start: Date; end: Date }[]>([]) // free time results
  const [formData, setFormData] = useState({
    title: "",
    startDate: "",
    attendees: "",
  })

  const [editing, setEditing] = useState<{
    open: boolean
    event: CalendarEvent | null
    title: string
    start: string
    end: string
    attendees: string
    status: CalendarEvent["status"]
    type: CalendarEvent["type"]
  }>({
    open: false,
    event: null,
    title: "",
    start: "",
    end: "",
    attendees: "",
    status: "tentative",
    type: "meeting",
  })

  const getDaysInMonth = (date: Date) => {
    const year = date.getFullYear()
    const month = date.getMonth()
    const firstDay = new Date(year, month, 1)
    const lastDay = new Date(year, month + 1, 0)
    const daysInMonth = lastDay.getDate()
    const startingDayOfWeek = firstDay.getDay()

    const days: (Date | null)[] = []
    for (let i = 0; i < startingDayOfWeek; i++) days.push(null)
    for (let day = 1; day <= daysInMonth; day++) days.push(new Date(year, month, day))
    return days
  }

  const getEventsForDay = (date: Date | null) => {
    if (!date) return []
    return events.filter((event) => new Date(event.start).toDateString() === date.toDateString())
  }

  const navigateMonth = (direction: "prev" | "next") => {
    setCurrentDate((prev) => {
      const newDate = new Date(prev)
      newDate.setMonth(prev.getMonth() + (direction === "next" ? 1 : -1))
      return newDate
    })
  }

  const getEventTypeIcon = (type: CalendarEvent["type"]) => {
    switch (type) {
      case "meeting":
        return <Users className="w-3 h-3" />
      case "call":
        return <Video className="w-3 h-3" />
      default:
        return <Clock className="w-3 h-3" />
    }
  }

  const handleScheduleSubmit = () => {
    if (!formData.title || !formData.startDate) {
      alert("Please fill in title and date/time")
      return
    }
    const startDateTime = new Date(formData.startDate)
    const endDateTime = new Date(startDateTime.getTime() + 60 * 60 * 1000)
    const newEvent = {
      title: formData.title,
      start: startDateTime,
      end: endDateTime,
      attendees: formData.attendees ? formData.attendees.split(",").map((a) => a.trim()) : [],
      type: "meeting" as const,
    }
    onScheduleMeeting(newEvent)
    setFormData({ title: "", startDate: "", attendees: "" })
    setShowScheduler(false)
  }

  const startOfWeek = (date: Date) => {
    const d = new Date(date)
    const diff = d.getDate() - d.getDay()
    const s = new Date(d.setDate(diff))
    s.setHours(0, 0, 0, 0)
    return s
  }
  const endOfWeek = (date: Date) => {
    const s = startOfWeek(date)
    const e = new Date(s)
    e.setDate(s.getDate() + 6)
    e.setHours(23, 59, 59, 999)
    return e
  }
  const eventsThisWeek = useMemo(() => {
    const s = startOfWeek(currentDate)
    const e = endOfWeek(currentDate)
    return [...events]
      .filter((raw) => {
        const evStart = new Date(raw.start)
        const evEnd = new Date(raw.end)
        return evStart <= e && evEnd >= s // overlaps week
      })
      .sort((a, b) => +new Date(a.start) - +new Date(b.start))
  }, [events, currentDate])

  const isCompleted = (ev: CalendarEvent) => {
    const now = new Date()
    const end = new Date(ev.end)
    return ev.status !== "cancelled" && end < now
  }

  const findFreeTime = () => {
    const s = startOfWeek(currentDate)
    const workStart = 9
    const workEnd = 17
    const minGapMs = 15 * 60 * 1000 // 15 minutes
    const slots: { start: Date; end: Date }[] = []

    for (let i = 0; i < 7; i++) {
      const dayStart = new Date(s)
      dayStart.setDate(s.getDate() + i)
      dayStart.setHours(workStart, 0, 0, 0)

      const dayEnd = new Date(s)
      dayEnd.setDate(s.getDate() + i)
      dayEnd.setHours(workEnd, 0, 0, 0)

      // Normalize and select events that overlap working hours of the day
      const dayEvents = events
        .map((ev) => ({ ...ev, start: new Date(ev.start), end: new Date(ev.end) }))
        .filter((ev) => ev.start < dayEnd && ev.end > dayStart)
        .sort((a, b) => +a.start - +b.start)

      let cursor = new Date(dayStart)
      for (const ev of dayEvents) {
        // Only consider the portion of the event during working hours
        const evStart = new Date(Math.max(ev.start.getTime(), dayStart.getTime()))
        const evEnd = new Date(Math.min(ev.end.getTime(), dayEnd.getTime()))

        const gapStart = new Date(cursor)
        const gapEnd = new Date(evStart)

        if (gapEnd.getTime() - gapStart.getTime() >= minGapMs) {
          slots.push({ start: gapStart, end: gapEnd })
        }

        if (evEnd > cursor) cursor = new Date(evEnd)
      }

      // Tail gap to the end of the day
      if (dayEnd.getTime() - cursor.getTime() >= minGapMs) {
        slots.push({ start: new Date(cursor), end: new Date(dayEnd) })
      }
    }

    setFreeSlots(slots)
    setShowOverview(true)
  }

  const days = getDaysInMonth(currentDate)
  const monthNames = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ]
  const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]

  const openEdit = (ev: CalendarEvent) => {
    setEditing({
      open: true,
      event: ev,
      title: ev.title,
      start: new Date(ev.start).toISOString().slice(0, 16),
      end: new Date(ev.end).toISOString().slice(0, 16),
      attendees: ev.attendees.join(", "),
      status: ev.status,
      type: ev.type,
    })
  }

  const saveEdit = () => {
    if (!editing.event) return
    const updated: CalendarEvent = {
      ...editing.event,
      title: editing.title.trim() || editing.event.title,
      start: new Date(editing.start),
      end: new Date(editing.end),
      attendees: editing.attendees
        ? editing.attendees
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean)
        : [],
      status: editing.status,
      type: editing.type,
    }
    onUpdateEvent(updated)
    setEditing((p) => ({ ...p, open: false }))
  }

  return (
    <div className="space-y-6">
      {/* Calendar Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <h2 className="text-2xl font-bold text-gray-900">
            {monthNames[currentDate.getMonth()]} {currentDate.getFullYear()}
          </h2>
          <div className="flex items-center space-x-1">
            <button
              onClick={() => navigateMonth("prev")}
              className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              onClick={() => navigateMonth("next")}
              className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={findFreeTime}
            className="flex items-center gap-2 px-3 py-2 border rounded-lg text-gray-700 hover:bg-gray-50"
            title="Scan this week for open working hours"
          >
            <Sparkles className="w-4 h-4 text-purple-600" />
            <span>Find Free Time</span>
          </button>
          <button
            onClick={() => {
              setShowOverview((prev) => {
                const next = !prev
                if (next && freeSlots.length === 0) findFreeTime()
                return next
              })
            }}
            className="flex items-center gap-2 px-3 py-2 border rounded-lg text-gray-700 hover:bg-gray-50"
            title="Toggle weekly overview"
          >
            <CalendarDays className="w-4 h-4 text-indigo-600" />
            <span>Weekly Overview</span>
          </button>
          <button
            onClick={() => setShowScheduler(true)}
            className="flex items-center space-x-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Quick Schedule</span>
          </button>
        </div>
      </div>

      {/* Calendar Grid */}
      <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
        <div className="grid grid-cols-7 bg-gray-50">
          {dayNames.map((day) => (
            <div
              key={day}
              className="p-3 text-center text-sm font-medium text-gray-700 border-r border-gray-200 last:border-r-0"
            >
              {day}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7">
          {days.map((date, index) => {
            const dayEvents = getEventsForDay(date)
            const isToday = date && date.toDateString() === new Date().toDateString()
            return (
              <div
                key={index}
                className={`min-h-[100px] p-2 border-r border-b border-gray-200 last:border-r-0 ${date ? "bg-white hover:bg-gray-50" : "bg-gray-50"} ${isToday ? "bg-blue-50" : ""}`}
              >
                {date && (
                  <>
                    <div className={`text-sm font-medium mb-1 ${isToday ? "text-blue-600" : "text-gray-900"}`}>
                      {date.getDate()}
                    </div>
                    <div className="space-y-1">
                      {dayEvents.slice(0, 2).map((event) => (
                        <button
                          key={event.id}
                          onClick={() => openEdit(event)}
                          className={`w-full text-left p-1 text-xs rounded text-white truncate cursor-pointer focus:outline-none focus:ring-2 focus:ring-offset-1 ${
                            event.status === "confirmed"
                              ? "bg-blue-500"
                              : event.status === "tentative"
                                ? "bg-yellow-500"
                                : "bg-gray-400"
                          }`}
                          title={event.title}
                        >
                          <div className="flex items-center space-x-1">
                            <span
                              className={`inline-block w-2 h-2 rounded-full ${
                                isCompleted(event) ? "bg-green-400" : "bg-red-400"
                              }`}
                              aria-label={isCompleted(event) ? "Completed event" : "Upcoming event"}
                            />
                            {getEventTypeIcon(event.type)}
                            <span className="truncate">{event.title}</span>
                            <Pencil className="w-3 h-3 opacity-80" />
                          </div>
                        </button>
                      ))}
                      {dayEvents.length > 2 && (
                        <div className="text-xs text-gray-500 text-center">+{dayEvents.length - 2} more</div>
                      )}
                    </div>
                  </>
                )}
              </div>
            )
          })}
        </div>
      </div>

      {/* Today's Events */}
      <div className="bg-white border border-gray-200 rounded-lg p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Today's Schedule</h3>
        <div className="space-y-3">
          {events
            .filter((event) => new Date(event.start).toDateString() === new Date().toDateString())
            .sort((a, b) => new Date(a.start).getTime() - new Date(b.start).getTime())
            .map((event) => (
              <div key={event.id} className="flex items-center space-x-4 p-3 bg-gray-50 rounded-lg">
                <span
                  className={`inline-block w-2 h-2 rounded-full ${isCompleted(event) ? "bg-green-500" : "bg-red-500"}`}
                  aria-hidden
                />
                <div
                  className={`p-2 rounded-lg ${
                    event.status === "confirmed"
                      ? "bg-blue-100 text-blue-600"
                      : event.status === "tentative"
                        ? "bg-yellow-100 text-yellow-600"
                        : "bg-gray-100 text-gray-600"
                  }`}
                >
                  {getEventTypeIcon(event.type)}
                </div>
                <div className="flex-1">
                  <h4 className="font-medium text-gray-900">{event.title}</h4>
                  <p className="text-sm text-gray-600">
                    {new Date(event.start).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} -
                    {new Date(event.end).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                  </p>
                </div>
                <div className="text-sm text-gray-500">{event.attendees.length} attendees</div>
                <button
                  onClick={() => openEdit(event)}
                  className="text-sm px-3 py-1 border rounded-lg hover:bg-gray-100 flex items-center gap-1"
                >
                  <Pencil className="w-3 h-3" /> Edit
                </button>
              </div>
            ))}
          {events.filter((event) => new Date(event.start).toDateString() === new Date().toDateString()).length ===
            0 && <p className="text-gray-500 text-center py-4">No events scheduled for today</p>}
        </div>
      </div>

      {showOverview && (
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-900">Weekly Overview</h3>
            <span className="text-sm text-gray-500">
              {startOfWeek(currentDate).toLocaleDateString()} - {endOfWeek(currentDate).toLocaleDateString()}
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Events by day */}
            <div>
              <h4 className="text-sm font-medium text-gray-700 mb-2">Events</h4>
              <div className="space-y-3">
                {eventsThisWeek.length === 0 && <div className="text-sm text-gray-500">No events this week</div>}
                {eventsThisWeek.map((ev) => (
                  <div key={ev.id} className="flex items-center justify-between p-3 rounded border">
                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-block w-2 h-2 rounded-full ${isCompleted(ev) ? "bg-green-500" : "bg-red-500"}`}
                        aria-hidden
                      />
                      <div>
                        <div className="font-medium text-gray-900">{ev.title}</div>
                        <div className="text-xs text-gray-600">
                          {new Date(ev.start).toLocaleString()} - {new Date(ev.end).toLocaleString()}
                        </div>
                      </div>
                    </div>
                    <button
                      className="text-sm px-3 py-1 border rounded-lg hover:bg-gray-100"
                      onClick={() => openEdit(ev)}
                    >
                      Edit
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Free slots */}
            <div>
              <h4 className="text-sm font-medium text-gray-700 mb-2">Free Time</h4>
              <div className="space-y-2">
                {freeSlots.length === 0 && (
                  <div className="text-sm text-gray-500">Click “Find Free Time” to calculate.</div>
                )}
                {freeSlots.map((s, idx) => (
                  <div key={idx} className="text-sm text-gray-700 p-2 rounded border">
                    {s.start.toLocaleString()} - {s.end.toLocaleString()}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Quick Scheduler Modal */}
      {showScheduler && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Schedule New Meeting</h3>
            <div className="space-y-4">
              <input
                type="text"
                placeholder="Meeting title"
                value={formData.title}
                onChange={(e) => setFormData((prev) => ({ ...prev, title: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
              <input
                type="datetime-local"
                value={formData.startDate}
                onChange={(e) => setFormData((prev) => ({ ...prev, startDate: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
              <input
                type="text"
                placeholder="Attendees (comma separated)"
                value={formData.attendees}
                onChange={(e) => setFormData((prev) => ({ ...prev, attendees: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
              <div className="flex items-center justify-end space-x-3">
                <button
                  onClick={() => {
                    setShowScheduler(false)
                    setFormData({ title: "", startDate: "", attendees: "" })
                  }}
                  className="px-4 py-2 text-gray-600 hover:text-gray-800 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleScheduleSubmit}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                >
                  Schedule
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {editing.open && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-lg">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Edit Event</h3>
            <div className="grid grid-cols-1 gap-4">
              <input
                type="text"
                value={editing.title}
                onChange={(e) => setEditing((p) => ({ ...p, title: e.target.value }))}
                className="w-full px-3 py-2 border rounded-lg"
                placeholder="Title"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="datetime-local"
                  value={editing.start}
                  onChange={(e) => setEditing((p) => ({ ...p, start: e.target.value }))}
                  className="px-3 py-2 border rounded-lg"
                />
                <input
                  type="datetime-local"
                  value={editing.end}
                  onChange={(e) => setEditing((p) => ({ ...p, end: e.target.value }))}
                  className="px-3 py-2 border rounded-lg"
                />
              </div>
              <input
                type="text"
                value={editing.attendees}
                onChange={(e) => setEditing((p) => ({ ...p, attendees: e.target.value }))}
                className="w-full px-3 py-2 border rounded-lg"
                placeholder="Attendees (comma separated)"
              />
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={editing.status}
                  onChange={(e) => setEditing((p) => ({ ...p, status: e.target.value as CalendarEvent["status"] }))}
                  className="px-3 py-2 border rounded-lg"
                >
                  <option value="tentative">Tentative</option>
                  <option value="confirmed">Confirmed</option>
                  <option value="cancelled">Cancelled</option>
                </select>
                <select
                  value={editing.type}
                  onChange={(e) => setEditing((p) => ({ ...p, type: e.target.value as CalendarEvent["type"] }))}
                  className="px-3 py-2 border rounded-lg"
                >
                  <option value="meeting">Meeting</option>
                  <option value="call">Call</option>
                  <option value="event">Event</option>
                </select>
              </div>
            </div>
            <div className="flex items-center justify-end gap-3 mt-6">
              <button onClick={() => setEditing((p) => ({ ...p, open: false }))} className="px-4 py-2 text-gray-600">
                Cancel
              </button>
              <button onClick={saveEdit} className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700">
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default CalendarView
