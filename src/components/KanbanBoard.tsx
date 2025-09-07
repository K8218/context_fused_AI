"use client"

import type React from "react"
import type { Task } from "../types"
import TaskCard from "./TaskCard"
import { Plus, Wand2 } from "lucide-react"

interface KanbanBoardProps {
  tasks: Task[]
  onTaskStatusChange: (taskId: string, newStatus: Task["status"]) => void
  onAddTask: () => void
}

const KanbanBoard: React.FC<KanbanBoardProps> = ({ tasks, onTaskStatusChange, onAddTask }) => {
  const columns: { status: Task["status"]; title: string; color: string }[] = [
    { status: "todo", title: "To Do", color: "bg-gray-100" },
    { status: "in-progress", title: "In Progress", color: "bg-blue-100" },
    { status: "review", title: "Review", color: "bg-purple-100" },
    { status: "done", title: "Done", color: "bg-green-100" },
  ]

  const getTasksForStatus = (status: Task["status"]) => {
    return tasks.filter((task) => task.status === status)
  }

  async function improveTask(task: Task) {
    try {
      const res = await fetch("/api/ai/enhance-task", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: task.title, description: task.description }),
      })
      if (!res.ok) {
        if (res.status === 429) {
          const retryAfter = Number.parseInt(res.headers.get("Retry-After") || "30", 10)
          await new Promise((r) => setTimeout(r, retryAfter * 1000))
          const retry = await fetch("/api/ai/enhance-task", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ title: task.title, description: task.description }),
          })
          if (!retry.ok) return
          const data = await retry.json()
          window.dispatchEvent(new CustomEvent("ai:update-task", { detail: { id: task.id, ...data } }))
          return
        }
        return
      }
      const data = await res.json()
      window.dispatchEvent(new CustomEvent("ai:update-task", { detail: { id: task.id, ...data } }))
    } catch (e) {
      console.error("[v0] enhance task failed", e)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-gray-900">Task Board</h2>
        <button
          onClick={onAddTask}
          className="flex items-center space-x-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>Add Task</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {columns.map((column) => {
          const columnTasks = getTasksForStatus(column.status)

          return (
            <div key={column.status} className="space-y-4">
              <div className={`p-4 rounded-lg ${column.color}`}>
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-gray-900">{column.title}</h3>
                  <span className="px-2 py-1 bg-white text-gray-600 text-sm rounded-full">{columnTasks.length}</span>
                </div>
              </div>

              <div className="space-y-3 min-h-[400px]">
                {columnTasks.map((task) => (
                  <div key={task.id} className="space-y-2">
                    <TaskCard task={task} onStatusChange={onTaskStatusChange} />
                    {"checklist" in task &&
                      Array.isArray((task as any).checklist) &&
                      (task as any).checklist.length > 0 && (
                        <ul className="mt-1 pl-5 list-disc text-sm text-gray-600">
                          {(task as any).checklist.map((item: string, idx: number) => (
                            <li key={idx}>{item}</li>
                          ))}
                        </ul>
                      )}
                    <div className="flex justify-end">
                      <button
                        onClick={() => improveTask(task)}
                        className="inline-flex items-center gap-2 px-3 py-1.5 text-sm bg-purple-600 text-white rounded-md hover:bg-purple-700"
                        title="Improve this task with AI"
                      >
                        <Wand2 className="w-4 h-4" />
                        Improve with AI
                      </button>
                    </div>
                  </div>
                ))}

                {columnTasks.length === 0 && (
                  <div className="p-4 border-2 border-dashed border-gray-300 rounded-lg text-center text-gray-500">
                    No tasks in {column.title.toLowerCase()}
                  </div>
                )}
              </div>
            </div>
          )
        })}
      </div>

      {/* Task Statistics */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white p-4 border border-gray-200 rounded-lg">
          <div className="text-2xl font-bold text-gray-900">{tasks.length}</div>
          <div className="text-sm text-gray-600">Total Tasks</div>
        </div>
        <div className="bg-white p-4 border border-gray-200 rounded-lg">
          <div className="text-2xl font-bold text-blue-600">
            {tasks.filter((t) => t.status === "in-progress").length}
          </div>
          <div className="text-sm text-gray-600">In Progress</div>
        </div>
        <div className="bg-white p-4 border border-gray-200 rounded-lg">
          <div className="text-2xl font-bold text-green-600">{tasks.filter((t) => t.status === "done").length}</div>
          <div className="text-sm text-gray-600">Completed</div>
        </div>
        <div className="bg-white p-4 border border-gray-200 rounded-lg">
          <div className="text-2xl font-bold text-red-600">
            {tasks.filter((t) => t.dueDate && new Date() > t.dueDate && t.status !== "done").length}
          </div>
          <div className="text-sm text-gray-600">Overdue</div>
        </div>
      </div>
    </div>
  )
}

export default KanbanBoard
