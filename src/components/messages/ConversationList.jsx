import React, { useState, useMemo, useEffect } from 'react';
import { useData } from '../../context/DataContext';
import { decodeString } from '../../utils/dataLoader';
import MessageThread from './MessageThread';
import { Search, Edit, Image as ImageIcon, Video, FileAudio, Info, Mic } from 'lucide-react';
import { useLocation } from 'react-router-dom';

const ConversationList = () => {
  const { conversations, loading, profile, nameMap } = useData();
  const location = useLocation();
  
  const [selectedConvoId, setSelectedConvoId] = useState(location.state?.convoId || null);
  const [searchTerm, setSearchTerm] = useState(location.state?.searchQuery || '');
  const [activeTab, setActiveTab] = useState('inbox'); // 'inbox' or 'requests'

  useEffect(() => {
    if (location.state) {
      if (location.state.convoId) setSelectedConvoId(location.state.convoId);
      if (location.state.searchQuery) setSearchTerm(location.state.searchQuery);
    }
  }, [location.state]);

  const currentUsername = profile?.string_map_data?.Username?.value || "";
  const currentName = profile?.string_map_data?.Name?.value || "";

  const isMe = (name) => {
    if (!name) return false;
    const n = decodeString(name);
    return n === currentUsername || n === currentName || name === currentUsername || name === currentName;
  };

  const resolveName = (username) => {
    const decoded = decodeString(username);
    return nameMap[decoded] || decoded || "Instagram User";
  };

  // Sort and filter conversations
  const filteredConvos = useMemo(() => {
    let list = conversations.filter(c => {
      if (!c || !c.messages || c.messages.length === 0) return false;
      const isRequest = c.path?.includes('message_requests');
      
      // Filter by tab
      if (activeTab === 'inbox' && isRequest) return false;
      if (activeTab === 'requests' && !isRequest) return false;

      if (searchTerm) {
        const term = searchTerm.toLowerCase();
        
        // Check participant names (resolved)
        const participantMatch = c.participants?.some(p => 
          !isMe(p.name) && (
            decodeString(p.name || '').toLowerCase().includes(term) ||
            resolveName(p.name).toLowerCase().includes(term)
          )
        );

        // Check message content and shared text
        const messageMatch = c.messages.some(m => 
          (m.content && decodeString(m.content).toLowerCase().includes(term)) ||
          (m.share?.share_text && decodeString(m.share.share_text).toLowerCase().includes(term))
        );

        if (!participantMatch && !messageMatch) return false;
      }

      return true;
    });

    // Sort by latest message timestamp
    return list.sort((a, b) => {
      const timeA = a.messages[0]?.timestamp_ms || 0;
      const timeB = b.messages[0]?.timestamp_ms || 0;
      return timeB - timeA;
    });
  }, [conversations, currentUsername, currentName, searchTerm, activeTab, nameMap]);

  if (loading) return <div className="flex h-[calc(100vh-64px)] -m-8 border border-ig-border rounded items-center justify-center"><div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-ig-link"></div></div>;

  const getMessagePreview = (convo) => {
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      const matchedMsgs = convo.messages.filter(m => 
        (m.content && decodeString(m.content).toLowerCase().includes(term)) ||
        (m.share?.share_text && decodeString(m.share.share_text).toLowerCase().includes(term))
      );
      
      if (matchedMsgs.length > 0) {
        const latestMatch = matchedMsgs[0];
        const prefix = isMe(latestMatch.sender_name) ? "You: " : `${resolveName(latestMatch.sender_name)}: `;
        if (latestMatch.content) return `${prefix}"${decodeString(latestMatch.content)}"`;
        if (latestMatch.share?.share_text) return `${prefix}"${decodeString(latestMatch.share.share_text)}"`;
      }
    }

    const msg = convo.messages[0];
    if (!msg) return "";
    const prefix = isMe(msg.sender_name) ? "You: " : "";
    if (msg.content) return `${prefix}${decodeString(msg.content)}`;
    if (msg.photos) return `${prefix}Sent a photo`;
    if (msg.videos) return `${prefix}Sent a video`;
    if (msg.audio_files) return `${prefix}Sent a voice message`;
    if (msg.gifs) return `${prefix}Sent a GIF`;
    if (msg.share) return `${prefix}Shared a post`;
    if (msg.call_duration !== undefined) return `${prefix}Audio call`;
    return `${prefix}Sent an attachment`;
  };

  return (
    <div className="flex h-[calc(100vh-64px)] -m-8 border border-ig-border rounded overflow-hidden bg-ig-bg">
      {/* Sidebar: Conversation List */}
      <div className="w-[350px] border-r border-ig-border flex flex-col shrink-0">
        <div className="p-5 flex items-center justify-between">
          <h2 className="text-xl font-bold truncate max-w-[250px]">{currentUsername}</h2>
          <Edit className="w-6 h-6 cursor-pointer text-ig-text-primary hover:opacity-70 transition-opacity" />
        </div>

        <div className="px-5 mb-4">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-ig-text-secondary" />
            <input 
              type="text" 
              placeholder="Search messages..." 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-ig-hover rounded-lg py-2 pl-10 pr-4 text-sm focus:outline-none border border-transparent focus:border-ig-border transition-colors"
            />
          </div>
        </div>

        <div className="flex justify-between px-5 py-2 mb-2 border-b border-ig-border">
          <button 
            onClick={() => setActiveTab('inbox')}
            className={`text-sm font-semibold transition-colors ${activeTab === 'inbox' ? 'text-ig-text-primary' : 'text-ig-text-secondary hover:text-ig-text-primary'}`}
          >
            Messages
          </button>
          <button 
            onClick={() => setActiveTab('requests')}
            className={`text-sm font-semibold transition-colors ${activeTab === 'requests' ? 'text-ig-text-primary' : 'text-ig-text-secondary hover:text-ig-text-primary'}`}
          >
            Requests
          </button>
        </div>

        <div className="flex-1 overflow-y-auto no-scrollbar pb-4">
          {filteredConvos.length === 0 ? (
            <div className="p-10 text-center text-ig-text-secondary text-sm">No conversations found.</div>
          ) : (
            filteredConvos.map((convo) => {
              const lastMessage = convo.messages?.[0];
              const otherParticipants = convo.participants?.filter(p => !isMe(p.name)) || [];
              let otherParticipantName = resolveName(convo.participants?.[0]?.name);
              if (convo.title) {
                otherParticipantName = decodeString(convo.title);
              } else if (otherParticipants.length > 0) {
                otherParticipantName = otherParticipants.map(p => resolveName(p.name)).join(', ');
              }
              const isSelected = selectedConvoId === convo.id;
              
              return (
                <div key={convo.id} className="flex flex-col border-b border-ig-border/50 last:border-0">
                  <div 
                    onClick={() => setSelectedConvoId(convo.id)}
                    className={`flex items-center gap-3 px-5 py-3 cursor-pointer hover:bg-ig-hover/80 transition-colors ${
                      isSelected ? 'bg-ig-hover' : ''
                    }`}
                  >
                    <div className={`w-14 h-14 rounded-full bg-ig-hover flex items-center justify-center text-xl font-bold uppercase shrink-0 border border-ig-border ${isSelected ? 'ring-2 ring-ig-link ring-offset-2 ring-offset-ig-bg' : ''} transition-all`}>
                      {otherParticipantName?.slice(0, 1)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className={`text-sm truncate ${isSelected ? 'font-bold' : 'font-medium'}`}>{otherParticipantName}</p>
                      <div className="flex items-center gap-1 mt-0.5">
                        <p className={`text-xs truncate ${isSelected ? 'text-ig-text-primary font-medium' : 'text-ig-text-secondary'}`}>
                          {getMessagePreview(convo)}
                        </p>
                        <span className="text-xs text-ig-text-secondary shrink-0">
                          · {lastMessage?.timestamp_ms ? new Date(lastMessage.timestamp_ms).toLocaleDateString(undefined, {month: 'short', day: 'numeric'}) : ''}
                        </span>
                      </div>
                    </div>
                  </div>
                  {/* Dropdown for other matches */}
                  {searchTerm && isSelected && (() => {
                    const term = searchTerm.toLowerCase();
                    const matchedMsgs = convo.messages.filter(m => 
                      (m.content && decodeString(m.content).toLowerCase().includes(term)) ||
                      (m.share?.share_text && decodeString(m.share.share_text).toLowerCase().includes(term))
                    );
                    if (matchedMsgs.length > 1) {
                      return (
                        <div className="bg-ig-hover/40 px-5 py-3 space-y-2 border-t border-ig-border shadow-inner">
                          <p className="text-[10px] font-bold text-ig-text-secondary uppercase tracking-widest mb-1">Other Matches ({matchedMsgs.length - 1})</p>
                          {matchedMsgs.slice(1, 4).map((m, idx) => (
                            <div key={idx} className="text-xs text-ig-text-secondary truncate">
                              <span className="font-semibold">{isMe(m.sender_name) ? 'You' : resolveName(m.sender_name)}:</span> {decodeString(m.content || m.share?.share_text)}
                            </div>
                          ))}
                          {matchedMsgs.length > 4 && <div className="text-[10px] font-bold text-ig-link mt-1">+{matchedMsgs.length - 4} more matches</div>}
                        </div>
                      );
                    }
                    return null;
                  })()}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Main: Message Thread */}
      <div className="flex-1 bg-ig-bg flex flex-col min-w-0 relative">
        {selectedConvoId ? (
          <MessageThread convoId={selectedConvoId} key={selectedConvoId} searchQuery={searchTerm} />
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-center px-10">
            <div className="w-24 h-24 rounded-full border-2 border-ig-text-primary flex items-center justify-center mb-4 text-ig-text-primary">
              <MessageSquare className="w-12 h-12" />
            </div>
            <h2 className="text-xl font-normal mb-2">Your Messages</h2>
            <p className="text-sm text-ig-text-secondary mb-6">
              Select a conversation to view your message history from the archive.
            </p>
            <button className="bg-ig-link text-white px-4 py-2 rounded-lg font-semibold text-sm hover:bg-ig-link/90 transition-colors">
              Send Message
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

const MessageSquare = ({ className }) => (
  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
);

export default ConversationList;
