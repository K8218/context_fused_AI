import React, { useState } from 'react';
import { SmartReply, Message } from '../types';
import SmartReplyCard from './SmartReplyCard';
import { MessageSquare, Filter, Search } from 'lucide-react';

interface SmartRepliesViewProps {
  replies: SmartReply[];
  messages: Message[];
  onSendReply: (reply: SmartReply) => void;
}

const SmartRepliesView: React.FC<SmartRepliesViewProps> = ({ replies, messages, onSendReply }) => {
  const [filterTone, setFilterTone] = useState<'all' | 'professional' | 'casual' | 'friendly' | 'formal'>('all');
  const [searchTerm, setSearchTerm] = useState('');

  const filteredReplies = replies.filter(reply => {
    const matchesSearch = reply.content.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesTone = filterTone === 'all' || reply.tone === filterTone;
    return matchesSearch && matchesTone;
  });

  const sortedReplies = filteredReplies.sort((a, b) => 
    b.timestamp.getTime() - a.timestamp.getTime()
  );

  const getMessageForReply = (messageId: string) => {
    return messages.find(m => m.id === messageId);
  };

  const handleEditReply = (reply: SmartReply) => {
    // Handle editing reply
    console.log('Editing reply:', reply);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <div className="p-2 bg-purple-100 rounded-lg">
            <MessageSquare className="w-6 h-6 text-purple-600" />
          </div>
          <div>
            <h2 className="text-2xl font-bold text-gray-900">Smart Replies</h2>
            <p className="text-gray-600">AI-generated responses ready to send</p>
          </div>
        </div>
        <div className="text-sm text-gray-600">
          {replies.length} replies generated
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white p-4 rounded-lg border border-gray-200">
        <div className="flex space-x-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
            <input
              type="text"
              placeholder="Search replies..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
          <select
            value={filterTone}
            onChange={(e) => setFilterTone(e.target.value as any)}
            className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          >
            <option value="all">All Tones</option>
            <option value="professional">Professional</option>
            <option value="casual">Casual</option>
            <option value="friendly">Friendly</option>
            <option value="formal">Formal</option>
          </select>
        </div>
      </div>

      {/* Reply Statistics */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white p-4 border border-gray-200 rounded-lg">
          <div className="text-2xl font-bold text-purple-600">{replies.length}</div>
          <div className="text-sm text-gray-600">Total Replies</div>
        </div>
        <div className="bg-white p-4 border border-gray-200 rounded-lg">
          <div className="text-2xl font-bold text-blue-600">
            {replies.filter(r => r.tone === 'professional').length}
          </div>
          <div className="text-sm text-gray-600">Professional</div>
        </div>
        <div className="bg-white p-4 border border-gray-200 rounded-lg">
          <div className="text-2xl font-bold text-green-600">
            {Math.round(replies.reduce((acc, r) => acc + r.confidence, 0) / replies.length * 100) || 0}%
          </div>
          <div className="text-sm text-gray-600">Avg Confidence</div>
        </div>
        <div className="bg-white p-4 border border-gray-200 rounded-lg">
          <div className="text-2xl font-bold text-orange-600">
            {replies.filter(r => r.confidence > 0.9).length}
          </div>
          <div className="text-sm text-gray-600">High Confidence</div>
        </div>
      </div>

      {/* Replies List */}
      <div className="space-y-4">
        {sortedReplies.map(reply => {
          const originalMessage = getMessageForReply(reply.messageId);
          return (
            <div key={reply.id} className="bg-white border border-gray-200 rounded-lg overflow-hidden">
              {/* Original Message Context */}
              {originalMessage && (
                <div className="p-4 bg-gray-50 border-b border-gray-200">
                  <div className="flex items-center space-x-2 mb-2">
                    <span className="text-sm font-medium text-gray-700">Replying to:</span>
                    <span className="text-sm text-gray-600">{originalMessage.sender}</span>
                  </div>
                  <p className="text-sm text-gray-600 line-clamp-2">
                    {originalMessage.subject || originalMessage.content}
                  </p>
                </div>
              )}
              
              {/* Reply Card */}
              <div className="p-4">
                <SmartReplyCard
                  reply={reply}
                  onSend={onSendReply}
                  onEdit={handleEditReply}
                />
              </div>
            </div>
          );
        })}
        
        {sortedReplies.length === 0 && (
          <div className="bg-white border border-gray-200 rounded-lg p-8 text-center">
            <MessageSquare className="w-16 h-16 text-gray-300 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">No replies generated yet</h3>
            <p className="text-gray-600">Select messages from the inbox and generate smart replies to see them here</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default SmartRepliesView;
