import React, { useState, useMemo } from 'react';
import { useData } from '../../context/DataContext';
import { decodeString } from '../../utils/dataLoader';
import { Search, MessageSquare, User, Image, Heart } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const GlobalSearch = () => {
  const { conversations, followers, following, liked_posts, profile } = useData();
  const [query, setQuery] = useState('');
  const navigate = useNavigate();

  const currentUsername = profile?.string_map_data?.Username?.value || "";

  const results = useMemo(() => {
    if (!query || query.length < 2) return [];

    const q = query.toLowerCase();
    const matches = [];

    // 1. Search Conversations (participants and message content)
    conversations.forEach(convo => {
      const otherParticipant = convo.participants?.find(p => p.name !== currentUsername);
      const otherName = decodeString(otherParticipant?.name);
      if (otherName?.toLowerCase().includes(q)) {
        matches.push({ type: 'message', id: convo.id, title: otherName, subtitle: 'Conversation', icon: MessageSquare });
      }
      
      const matchingMessages = convo.messages?.filter(m => 
        (m.content && decodeString(m.content).toLowerCase().includes(q)) ||
        (m.share?.share_text && decodeString(m.share.share_text).toLowerCase().includes(q))
      );
      
      if (matchingMessages?.length > 0) {
        matchingMessages.slice(0, 3).forEach(m => {
          const contentPreview = m.content ? decodeString(m.content) : decodeString(m.share?.share_text);
          matches.push({ 
            type: 'message', 
            id: convo.id, 
            title: contentPreview, 
            subtitle: `Message from ${decodeString(m.sender_name)}`, 
            icon: MessageSquare 
          });
        });
      }
    });

    // 2. Search Connections
    [...followers, ...following].forEach(user => {
      const name = user.title || user.string_list_data?.[0]?.value;
      const decodedName = decodeString(name);
      if (decodedName?.toLowerCase().includes(q)) {
        matches.push({ type: 'connection', title: decodedName, subtitle: 'Follower/Following', icon: User });
      }
    });

    // 3. Search Liked Posts (owners)
    liked_posts?.forEach(item => {
      const owner = item.label_values?.find(l => l.title === 'Owner')?.dict?.[0]?.dict?.find(d => d.label === 'Username')?.value;
      const decodedOwner = decodeString(owner);
      if (decodedOwner?.toLowerCase().includes(q)) {
        matches.push({ type: 'like', title: `Liked post from ${decodedOwner}`, subtitle: 'Liked Activity', icon: Heart });
      }
    });

    // Remove duplicates by title
    const unique = [];
    const seen = new Set();
    matches.forEach(m => {
      const key = `${m.type}-${m.title}`;
      if (!seen.has(key)) {
        seen.add(key);
        unique.push(m);
      }
    });

    return unique.slice(0, 50);
  }, [query, conversations, followers, following, liked_posts]);

  return (
    <div className="max-w-[700px] mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-bold mb-6">Search</h1>
        <div className="relative">
          <Search className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-ig-text-secondary" />
          <input 
            type="text" 
            placeholder="Search across all data..." 
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full bg-ig-hover border border-ig-border rounded-xl py-4 pl-12 pr-4 text-lg focus:outline-none focus:ring-1 focus:ring-ig-text-primary"
          />
        </div>
      </div>

      <div className="space-y-2 pb-10">
        {results.length > 0 ? (
          results.map((res, i) => (
            <div 
              key={i} 
              onClick={() => res.type === 'message' && navigate('/messages', { state: { convoId: res.id, searchQuery: query } })}
              className="flex items-center gap-4 p-4 hover:bg-ig-hover rounded-xl cursor-pointer transition-colors border border-transparent hover:border-ig-border"
            >
              <div className="w-12 h-12 rounded-full bg-ig-hover border border-ig-border flex items-center justify-center">
                <res.icon className="w-6 h-6 text-ig-text-primary" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-semibold truncate">{res.title}</p>
                <p className="text-sm text-ig-text-secondary">{res.subtitle}</p>
              </div>
            </div>
          ))
        ) : query.length >= 2 ? (
          <div className="text-center py-20 text-ig-text-secondary">
            <p className="text-lg">No results found for "{query}"</p>
            <p className="text-sm mt-2">Try searching for a name, message content, or username.</p>
          </div>
        ) : (
          <div className="text-center py-20 text-ig-text-secondary">
            <Search className="w-16 h-16 mx-auto mb-4 opacity-20" />
            <p className="text-lg">Search for messages, followers, or activity</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default GlobalSearch;
