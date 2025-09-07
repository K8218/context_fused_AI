import React from 'react';
import { Task } from '../types';
import KanbanBoard from './KanbanBoard';

interface TasksViewProps {
  tasks: Task[];
  onTaskStatusChange: (taskId: string, newStatus: Task['status']) => void;
  onAddTask: () => void;
}

const TasksView: React.FC<TasksViewProps> = ({ tasks, onTaskStatusChange, onAddTask }) => {
  return (
    <div className="space-y-6">
      <KanbanBoard
        tasks={tasks}
        onTaskStatusChange={onTaskStatusChange}
        onAddTask={onAddTask}
      />
    </div>
  );
};

export default TasksView;
