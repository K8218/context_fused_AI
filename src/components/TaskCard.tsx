import React from 'react';
import { Task } from '../types';
import { Calendar, User, Target, Clock } from 'lucide-react';

interface TaskCardProps {
  task: Task;
  onStatusChange: (taskId: string, newStatus: Task['status']) => void;
}

const TaskCard: React.FC<TaskCardProps> = ({ task, onStatusChange }) => {
  const getPriorityColor = () => {
    switch (task.priority) {
      case 'high':
        return 'bg-red-100 text-red-800 border-red-200';
      case 'medium':
        return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'low':
        return 'bg-green-100 text-green-800 border-green-200';
    }
  };

  const getStatusColor = () => {
    switch (task.status) {
      case 'todo':
        return 'bg-gray-100 text-gray-800';
      case 'in-progress':
        return 'bg-blue-100 text-blue-800';
      case 'review':
        return 'bg-purple-100 text-purple-800';
      case 'done':
        return 'bg-green-100 text-green-800';
    }
  };

  const isOverdue = task.dueDate && new Date() > task.dueDate && task.status !== 'done';

  return (
    <div className="p-4 bg-white border border-gray-200 rounded-lg shadow-sm hover:shadow-md transition-shadow duration-200">
      <div className="flex items-start justify-between mb-2">
        <h3 className="font-semibold text-gray-900 text-sm line-clamp-2">
          {task.title}
        </h3>
        <span className={`px-2 py-1 text-xs font-medium rounded-full border ${getPriorityColor()}`}>
          {task.priority.toUpperCase()}
        </span>
      </div>

      <p className="text-gray-600 text-xs mb-3 line-clamp-2">
        {task.description}
      </p>

      <div className="space-y-2 mb-3">
        {task.dueDate && (
          <div className={`flex items-center space-x-1 text-xs ${isOverdue ? 'text-red-600' : 'text-gray-500'}`}>
            <Calendar className="w-3 h-3" />
            <span>{task.dueDate.toLocaleDateString()}</span>
            {isOverdue && <Clock className="w-3 h-3" />}
          </div>
        )}
        
        {task.assignee && (
          <div className="flex items-center space-x-1 text-xs text-gray-500">
            <User className="w-3 h-3" />
            <span>{task.assignee}</span>
          </div>
        )}

        {task.extractedFrom && (
          <div className="flex items-center space-x-1 text-xs text-gray-500">
            <Target className="w-3 h-3" />
            <span>From: {task.extractedFrom}</span>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between">
        <select
          value={task.status}
          onChange={(e) => onStatusChange(task.id, e.target.value as Task['status'])}
          className={`px-2 py-1 text-xs font-medium rounded border ${getStatusColor()}`}
        >
          <option value="todo">To Do</option>
          <option value="in-progress">In Progress</option>
          <option value="review">Review</option>
          <option value="done">Done</option>
        </select>
        
        {task.confidence && (
          <div className="text-xs text-gray-500">
            {Math.round(task.confidence * 100)}% confidence
          </div>
        )}
      </div>
    </div>
  );
};

export default TaskCard;
