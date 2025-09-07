"use client"

import type React from "react"
import type { Message } from "../types"
import { Mail, MessageSquare, MessageCircle, Clock, Paperclip, AlertTriangle } from "lucide-react"
import { analyzeSpam } from "../utils/spam-detector"
import { format } from "date-fns"

interface MessageCardProps {
  message: Message
  onSelect: (message: Message) => void
  isSelected: boolean
}

const MessageCard: React.FC<MessageCardProps> = ({ message, onSelect, isSelected }) => {
  const spam = analyzeSpam({
    from: message.sender,
    subject: 'subject' in message ? message.subject as string : "",
    body: message.content || "",
  })

  const getTypeIcon = () => {
    switch (message.type) {
      case "email":
        return <Mail className="w-4 h-4" />
      case "slack":
        return <MessageSquare className="w-4 h-4" />
      case "whatsapp":
        return <MessageCircle className="w-4 h-4" />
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

  return (
    <div
      className={`p-4 border rounded-lg cursor-pointer transition-all duration-200 hover:shadow-md ${
        isSelected ? "border-blue-500 bg-blue-50" : "border-gray-200 bg-white hover:border-gray-300"
      } ${!message.isRead ? "border-l-4 border-l-blue-500" : ""}`}
      onClick={() => onSelect(message)}
    >
      <div className="flex items-start justify-between mb-2">
        <div className="flex items-center space-x-2">
          <div className={`p-1 rounded ${getTypeColor()}`}>{getTypeIcon()}</div>
          <span className="font-medium text-gray-900">{message.sender}</span>
          {!message.isRead && <div className="w-2 h-2 bg-blue-500 rounded-full"></div>}
        </div>
        <div className="flex items-center space-x-2">
          <span className={`px-2 py-1 text-xs font-medium rounded-full border ${getUrgencyColor()}`}>
            {message.urgency.toUpperCase()}
          </span>
          {message.urgency === "critical" && <AlertTriangle className="w-4 h-4 text-red-500" />}
          {spam.label !== "not_spam" && (
            <span
              title={spam.reasons.join("; ")}
              className={`px-2 py-1 text-[10px] font-semibold rounded-full ${
                spam.label === "spam"
                  ? "bg-red-100 text-red-700 border border-red-300"
                  : "bg-amber-100 text-amber-700 border border-amber-300"
              }`}
            >
              {spam.label === "spam" ? "SPAM/FRAUD" : "Suspicious"}
            </span>
          )}
        </div>
      </div>

      {message.subject && <h3 className="font-semibold text-gray-900 mb-1 line-clamp-1">{message.subject}</h3>}

      <p className="text-gray-600 text-sm mb-3 line-clamp-2">{message.content}</p>

      <div className="flex items-center justify-between text-xs text-gray-500">
        <div className="flex items-center space-x-4">
          <div className="flex items-center space-x-1">
            <Clock className="w-3 h-3" />
            <span>{format(message.timestamp, "h:mm a")}</span>
          </div>
          {message.attachments && message.attachments.length > 0 && (
            <div className="flex items-center space-x-1">
              <Paperclip className="w-3 h-3" />
              <span>{message.attachments.length}</span>
            </div>
          )}
        </div>
        {message.confidence && (
          <div className="flex items-center space-x-1">
            <span>Confidence:</span>
            <span className="font-medium">{Math.round(message.confidence * 100)}%</span>
          </div>
        )}
      </div>

      {message.context && message.context.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1">
          {message.context.map((tag, index) => (
            <span key={index} className="px-2 py-1 text-xs bg-gray-100 text-gray-600 rounded-full">
              {tag}
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

export default MessageCard
