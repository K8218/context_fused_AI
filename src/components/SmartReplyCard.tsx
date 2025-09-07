import React from 'react';
import { SmartReply } from '../types';
import { Send, Copy, Edit3, ThumbsUp } from 'lucide-react';

interface SmartReplyCardProps {
  reply: SmartReply;
  onSend: (reply: SmartReply) => void;
  onEdit: (reply: SmartReply) => void;
}

const SmartReplyCard: React.FC<SmartReplyCardProps> = ({ reply, onSend, onEdit }) => {
  const getToneColor = () => {
    switch (reply.tone) {
      case 'professional':
        return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'casual':
        return 'bg-green-100 text-green-800 border-green-200';
      case 'friendly':
        return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'formal':
        return 'bg-purple-100 text-purple-800 border-purple-200';
    }
  };

  const copyToClipboard = () => {
    navigator.clipboard.writeText(reply.content);
  };

  return (
    <div className="p-4 border border-gray-200 rounded-lg bg-white hover:shadow-md transition-shadow duration-200">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center space-x-2">
          <span className={`px-2 py-1 text-xs font-medium rounded-full border ${getToneColor()}`}>
            {reply.tone.toUpperCase()}
          </span>
          <div className="flex items-center space-x-1 text-sm text-gray-500">
            <ThumbsUp className="w-3 h-3" />
            <span>{Math.round(reply.confidence * 100)}%</span>
          </div>
        </div>
        <div className="flex items-center space-x-2">
          <button
            onClick={copyToClipboard}
            className="p-1 text-gray-400 hover:text-gray-600 transition-colors"
            title="Copy to clipboard"
          >
            <Copy className="w-4 h-4" />
          </button>
          <button
            onClick={() => onEdit(reply)}
            className="p-1 text-gray-400 hover:text-gray-600 transition-colors"
            title="Edit reply"
          >
            <Edit3 className="w-4 h-4" />
          </button>
        </div>
      </div>

      <p className="text-gray-700 mb-4 leading-relaxed">
        {reply.content}
      </p>

      <div className="flex items-center justify-between">
        <span className="text-xs text-gray-500">
          Generated {reply.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </span>
        <button
          onClick={() => onSend(reply)}
          className="flex items-center space-x-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors duration-200"
        >
          <Send className="w-4 h-4" />
          <span>Send Reply</span>
        </button>
      </div>
    </div>
  );
};

export default SmartReplyCard;
