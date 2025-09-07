"use client"

import type React from "react"
import { useMemo, useState } from "react"
import type { AuditEntry } from "../types"
import { FileText, Search, CheckCircle, XCircle, Clock, User, Activity, Star } from "lucide-react"
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip } from "recharts"

interface AuditLogViewProps {
  auditLog: AuditEntry[]
}

const AuditLogView: React.FC<AuditLogViewProps> = ({ auditLog }) => {
  const [searchTerm, setSearchTerm] = useState("")
  const [filterAction, setFilterAction] = useState<string>("all")
  const [filterSuccess, setFilterSuccess] = useState<"all" | "success" | "failure">("all")

  const filteredLog = auditLog.filter((entry) => {
    const matchesSearch =
      entry.action.toLowerCase().includes(searchTerm.toLowerCase()) ||
      entry.user.toLowerCase().includes(searchTerm.toLowerCase()) ||
      JSON.stringify(entry.details).toLowerCase().includes(searchTerm.toLowerCase())

    const matchesAction = filterAction === "all" || entry.action === filterAction
    const matchesSuccess =
      filterSuccess === "all" ||
      (filterSuccess === "success" && entry.success) ||
      (filterSuccess === "failure" && !entry.success)

    return matchesSearch && matchesAction && matchesSuccess
  })

  const sortedLog = filteredLog.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())

  const uniqueActions = [...new Set(auditLog.map((entry) => entry.action))]

  const kpis = useMemo(() => {
    const msgIds = new Set<string>()
    let totalConfidence = 0
    let confCount = 0
    let highConfidence = 0

    for (const e of auditLog) {
      const details = e.details as any
      if (details && typeof details === "object" && details.messageId) {
        msgIds.add(details.messageId)
      }
      if (typeof e.confidence === "number") {
        totalConfidence += e.confidence
        confCount += 1
        if (e.confidence >= 0.9) highConfidence += 1
      }
    }
    return {
      total: auditLog.length,
      uniqueMessages: msgIds.size,
      avgConfidence: confCount ? Math.round((totalConfidence / confCount) * 100) : 0,
      highConfidence,
    }
  }, [auditLog])

  const actionDistribution = useMemo(
    () =>
      Object.entries(
        auditLog.reduce<Record<string, number>>((acc, e) => {
          acc[e.action] = (acc[e.action] || 0) + 1
          return acc
        }, {}),
      ).map(([name, value]) => ({ name, value })),
    [auditLog],
  )

  const confidenceBuckets = useMemo(() => {
    let low = 0,
      medium = 0,
      high = 0
    for (const e of auditLog) {
      if (typeof e.confidence !== "number") continue
      if (e.confidence < 0.7) low++
      else if (e.confidence < 0.9) medium++
      else high++
    }
    return [
      { name: "Low", value: low },
      { name: "Medium", value: medium },
      { name: "High", value: high },
    ]
  }, [auditLog])

  const getActionIcon = (action: string) => {
    if (action.includes("Message")) return <FileText className="w-4 h-4" />
    if (action.includes("Reply")) return <Activity className="w-4 h-4" />
    if (action.includes("Task")) return <CheckCircle className="w-4 h-4" />
    if (action.includes("Meeting")) return <Clock className="w-4 h-4" />
    return <Activity className="w-4 h-4" />
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <div className="p-2 bg-gray-100 rounded-lg">
            <FileText className="w-6 h-6 text-gray-600" />
          </div>
          <div>
            <h2 className="text-2xl font-bold text-gray-900">Audit Analytics</h2>
            <p className="text-gray-600">AI actions, outcomes, and confidence</p>
          </div>
        </div>
        <div className="text-sm text-gray-600">{auditLog.length} total entries</div>
      </div>

      {/* KPI row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white p-4 border border-gray-200 rounded-lg">
          <div className="text-xs text-pink-600 mb-1">Total Actions</div>
          <div className="text-3xl font-bold text-gray-900">{kpis.total}</div>
        </div>
        <div className="bg-white p-4 border border-gray-200 rounded-lg">
          <div className="text-xs text-indigo-600 mb-1">Unique Messages</div>
          <div className="text-3xl font-bold text-gray-900">{kpis.uniqueMessages}</div>
        </div>
        <div className="bg-white p-4 border border-gray-200 rounded-lg">
          <div className="text-xs text-blue-600 mb-1">Avg Confidence</div>
          <div className="text-3xl font-bold text-gray-900">{kpis.avgConfidence}%</div>
        </div>
        <div className="bg-white p-4 border border-gray-200 rounded-lg">
          <div className="flex items-center gap-1 text-xs text-yellow-700 mb-1">
            <Star className="w-3 h-3" /> High Confidence
          </div>
          <div className="text-3xl font-bold text-gray-900">{kpis.highConfidence}</div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white p-4 border border-gray-200 rounded-lg">
          <div className="text-sm text-gray-600 mb-2">Action Type Distribution</div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={actionDistribution}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" interval={0} angle={-20} textAnchor="end" height={60} />
                <YAxis />
                <Tooltip />
                <Bar dataKey="value" fill="#2563eb" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="bg-white p-4 border border-gray-200 rounded-lg">
          <div className="text-sm text-gray-600 mb-2">Confidence Level Distribution</div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={confidenceBuckets}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip />
                <Bar dataKey="value" fill="#2563eb" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white p-4 rounded-lg border border-gray-200">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
            <input
              type="text"
              placeholder="Search audit log..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>

          <select
            value={filterAction}
            onChange={(e) => setFilterAction(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          >
            <option value="all">All Actions</option>
            {uniqueActions.map((action) => (
              <option key={action} value={action}>
                {action}
              </option>
            ))}
          </select>

          <select
            value={filterSuccess}
            onChange={(e) => setFilterSuccess(e.target.value as any)}
            className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          >
            <option value="all">All Results</option>
            <option value="success">Success Only</option>
            <option value="failure">Failures Only</option>
          </select>
        </div>
      </div>

      {/* Audit Entries */}
      <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
        <div className="p-4 border-b border-gray-200 bg-gray-50">
          <h3 className="font-semibold text-gray-900">Recent Activity</h3>
        </div>

        <div className="divide-y divide-gray-200 max-h-[600px] overflow-y-auto">
          {sortedLog.map((entry) => (
            <div key={entry.id} className="p-4 hover:bg-gray-50 transition-colors">
              <div className="flex items-start space-x-4">
                <div
                  className={`p-2 rounded-lg ${entry.success ? "bg-green-100 text-green-600" : "bg-red-100 text-red-600"}`}
                >
                  {entry.success ? <CheckCircle className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center space-x-2">
                      {getActionIcon(entry.action)}
                      <h4 className="font-medium text-gray-900">{entry.action}</h4>
                    </div>
                    <div className="flex items-center space-x-2 text-sm text-gray-500">
                      <User className="w-3 h-3" />
                      <span>{entry.user}</span>
                    </div>
                  </div>

                  <p className="text-sm text-gray-600 mb-2">
                    {typeof entry.details === "string" ? entry.details : JSON.stringify(entry.details)}
                  </p>

                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-1 text-xs text-gray-500">
                      <Clock className="w-3 h-3" />
                      <span>{entry.timestamp.toLocaleString()}</span>
                    </div>

                    {entry.confidence && (
                      <div className="flex items-center space-x-1 text-xs">
                        <span className="text-gray-500">Confidence:</span>
                        <span
                          className={`font-medium ${
                            entry.confidence > 0.9
                              ? "text-green-600"
                              : entry.confidence > 0.7
                                ? "text-yellow-600"
                                : "text-red-600"
                          }`}
                        >
                          {Math.round(entry.confidence * 100)}%
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}

          {sortedLog.length === 0 && (
            <div className="p-8 text-center text-gray-500">No audit entries match your filters</div>
          )}
        </div>
      </div>
    </div>
  )
}

export default AuditLogView
