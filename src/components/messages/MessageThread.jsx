import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useData } from '../../context/DataContext';
import { decodeString, getBasePath } from '../../utils/dataLoader';
import { Info, Phone, Video, Image as ImageIcon, Play, Mic, Reply, ExternalLink, Users, Download, X, Pause, Search, ChevronUp, ChevronDown } from 'lucide-react';

const MESSAGES_PER_PAGE = 100;

const CustomAudioPlayer = ({ src, isMine }) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const audioRef = useRef(null);

  const togglePlay = () => {
    if (isPlaying) {
      audioRef.current.pause();
    } else {
      audioRef.current.play();
    }
    setIsPlaying(!isPlaying);
  };

  const handleTimeUpdate = () => {
    if (!audioRef.current) return;
    const current = audioRef.current.currentTime;
    const total = audioRef.current.duration;
    setProgress((current / total) * 100);
  };

  const handleLoadedMetadata = () => {
    if (!audioRef.current) return;
    setDuration(audioRef.current.duration);
  };

  const handleSeek = (e) => {
    if (!audioRef.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const percentage = Math.max(0, Math.min(1, x / rect.width));
    audioRef.current.currentTime = percentage * audioRef.current.duration;
    setProgress(percentage * 100);
  };

  const formatTime = (time) => {
    if (!time || isNaN(time)) return '0:00';
    const m = Math.floor(time / 60);
    const s = Math.floor(time % 60);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  return (
    <div className={`flex items-center gap-3 p-2 rounded-2xl min-w-[200px] w-[240px] mt-1 ${isMine ? 'bg-ig-link text-white rounded-br-none' : 'bg-ig-hover border border-ig-border rounded-bl-none text-ig-text-primary'}`}>
      <audio 
        ref={audioRef} 
        src={src} 
        onTimeUpdate={handleTimeUpdate}
        onLoadedMetadata={handleLoadedMetadata}
        onEnded={() => { setIsPlaying(false); setProgress(0); }}
      />
      <button 
        onClick={togglePlay} 
        className={`w-10 h-10 flex items-center justify-center rounded-full shrink-0 ${isMine ? 'bg-white/20 hover:bg-white/30 text-white' : 'bg-ig-bg border border-ig-border hover:bg-ig-border/50 text-ig-text-primary'} transition-colors`}
      >
        {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 ml-1 fill-current" />}
      </button>
      
      <div className="flex-1 flex flex-col justify-center">
        <div 
          className="h-2 w-full bg-black/10 dark:bg-white/10 rounded-full cursor-pointer relative overflow-hidden"
          onClick={handleSeek}
        >
          <div 
            className={`h-full absolute left-0 top-0 rounded-full transition-all duration-75 ${isMine ? 'bg-white' : 'bg-ig-link'}`} 
            style={{ width: `${progress}%` }} 
          />
        </div>
        <div className={`text-[10px] mt-1 font-medium font-mono opacity-80 flex justify-between`}>
          <span>{formatTime(audioRef.current?.currentTime || 0)}</span>
          <span>{formatTime(duration)}</span>
        </div>
      </div>
    </div>
  );
};

const MessageThread = ({ convoId, searchQuery }) => {
  const { conversations, profile } = useData();
  const [visibleCount, setVisibleCount] = useState(MESSAGES_PER_PAGE);
  const [selectedImage, setSelectedImage] = useState(null);
  
  // Local Search State
  const [localSearchTerm, setLocalSearchTerm] = useState('');
  const [currentMatchIndex, setCurrentMatchIndex] = useState(0);
  const [showSearch, setShowSearch] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(null);

  const scrollRef = useRef(null);

  const convo = conversations.find(c => c.id === convoId);
  const currentUsername = profile?.string_map_data?.Username?.value || "";
  const currentName = profile?.string_map_data?.Name?.value || "";

  const isMe = (name) => {
    if (!name) return false;
    const n = decodeString(name);
    return n === currentUsername || n === currentName || name === currentUsername || name === currentName;
  };

  useEffect(() => {
    setLocalSearchTerm(searchQuery || '');
    setShowSearch(!!searchQuery);
    setCurrentMatchIndex(0);
    setVisibleCount(MESSAGES_PER_PAGE);
  }, [convoId, searchQuery]);

  const matches = useMemo(() => {
    if (!localSearchTerm || !convo || !convo.messages) return [];
    const term = localSearchTerm.toLowerCase();
    const found = [];
    convo.messages.forEach((m, idx) => {
      if ((m.content && decodeString(m.content).toLowerCase().includes(term)) ||
          (m.share?.share_text && decodeString(m.share.share_text).toLowerCase().includes(term))) {
        found.push(idx); // idx is 0-based from newest to oldest
      }
    });
    return found;
  }, [localSearchTerm, convo]);

  useEffect(() => {
    if (matches.length > 0) {
      const matchIndexInMessages = matches[currentMatchIndex];
      if (matchIndexInMessages >= visibleCount) {
        setVisibleCount(Math.max(visibleCount, matchIndexInMessages + 20));
      }
    }
  }, [matches, currentMatchIndex, visibleCount]);

  useEffect(() => {
    if (matches.length > 0 && scrollRef.current) {
      const timer = setTimeout(() => {
        const idx = matches[currentMatchIndex];
        const matchEl = document.getElementById(`message-${idx}`);
        if (matchEl) {
          matchEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
          setHighlightedIndex(idx);
          setTimeout(() => setHighlightedIndex(null), 1500); // Highlight temporarily
        }
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [matches, currentMatchIndex, convoId, visibleCount]);

  const handleScroll = (e) => {
    const { scrollTop, scrollHeight, clientHeight } = e.target;
    // In flex-col-reverse, scrolling 'up' increases the absolute value of scrollTop 
    // or scrollTop approaches scrollHeight depending on the browser.
    // A safe check is if we are near the logical top (end of scroll area)
    if (Math.abs(scrollTop) + clientHeight >= scrollHeight - 100) {
      setVisibleCount(prev => prev + MESSAGES_PER_PAGE);
    }
  };

  if (!convo) return <div className="flex-1 flex items-center justify-center text-ig-text-secondary">Select a conversation</div>;

  const getThreadName = () => {
    if (convo.title) return decodeString(convo.title);
    const others = convo.participants?.filter(p => !isMe(p.name)) || [];
    if (others.length === 0) return decodeString(convo.participants?.[0]?.name) || "Instagram User";
    if (others.length === 1) return decodeString(others[0].name);
    return others.map(p => decodeString(p.name)).join(', ');
  };
  const threadName = getThreadName();
  const isGroup = convo.participants?.length > 2;

  // With flex-col-reverse, we just map the original array (which is newest first)
  const visibleMessages = convo.messages?.slice(0, visibleCount) || [];

  const BASE_URL = `${getBasePath()}/`;

  const renderMessageContent = (msg, isMine) => {
    return (
      <div className="flex flex-col gap-1 w-full">
        {/* Reply Context */}
        {msg.is_unsent && (
          <div className="text-xs text-ig-text-secondary italic mb-1 border border-ig-border rounded-lg px-3 py-1 bg-ig-bg">
            This message was unsent
          </div>
        )}

        {/* Text Content */}
        {msg.content && !decodeString(msg.content).toLowerCase().includes('sent an attachment') && (
          <div className={`px-4 py-2.5 rounded-2xl text-sm break-words ${
            isMine ? 'bg-ig-link text-white rounded-br-none' : 'bg-ig-hover text-ig-text-primary border border-ig-border rounded-bl-none'
          }`}>
            {decodeString(msg.content)}
          </div>
        )}
        {msg.content && decodeString(msg.content).toLowerCase().includes('sent an attachment') && (
          (!msg.photos?.length && !msg.videos?.length && !msg.audio_files?.length && !msg.gifs?.length && !msg.share) ? (
            <div className={`px-4 py-2.5 rounded-2xl text-sm italic text-ig-text-secondary border border-dashed border-ig-border bg-ig-bg ${isMine ? 'rounded-br-none' : 'rounded-bl-none'} max-w-[260px]`}>
              Attachment unavailable
            </div>
          ) : (
            <div className="text-xs text-ig-text-secondary italic mb-1 px-1">
              {decodeString(msg.content)}
            </div>
          )
        )}

        {/* Photos */}
        {msg.photos?.map((photo, i) => (
          <div 
            key={i} 
            className="rounded-2xl overflow-hidden mt-1 border border-ig-border max-w-[260px] bg-ig-bg cursor-pointer relative group"
            onClick={() => setSelectedImage(`${BASE_URL}${encodeURI(photo.uri)}`)}
          >
            <img src={`${BASE_URL}${encodeURI(photo.uri)}`} alt="Message attachment" className="w-full h-auto object-cover transition-transform group-hover:scale-105" loading="lazy" />
          </div>
        ))}

        {/* Videos */}
        {msg.videos?.map((video, i) => (
          <div key={i} className="rounded-2xl overflow-hidden mt-1 border border-ig-border max-w-[260px] bg-black relative group">
            <video src={`${BASE_URL}${encodeURI(video.uri)}`} className="w-full h-auto" controls preload="metadata" />
            <div className="absolute top-2 right-2 bg-black/50 p-1.5 rounded-full opacity-0 group-hover:opacity-100 transition-opacity">
              <Video className="w-4 h-4 text-white" />
            </div>
          </div>
        ))}

        {/* Audio / Voice Messages */}
        {msg.audio_files?.map((audio, i) => (
          <CustomAudioPlayer key={i} src={`${BASE_URL}${encodeURI(audio.uri)}`} isMine={isMine} />
        ))}

        {/* GIFs */}
        {msg.gifs?.map((gif, i) => (
          <div key={i} className="rounded-2xl overflow-hidden mt-1 border border-ig-border max-w-[200px]">
             <img src={`${BASE_URL}${encodeURI(gif.uri)}`} alt="GIF" className="w-full h-auto" loading="lazy" />
          </div>
        ))}

        {/* Shared Posts/Links */}
        {msg.share && (
          <div className="bg-ig-hover p-3 rounded-2xl mt-1 border border-ig-border max-w-[260px] flex flex-col gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-ig-text-secondary uppercase tracking-widest border-b border-ig-border/50 pb-2">
              <Reply className="w-3 h-3" /> Shared Attachment
            </div>
            {msg.share.share_text && <p className="text-xs italic line-clamp-4 leading-relaxed">{decodeString(msg.share.share_text)}</p>}
            {msg.share.link && (
              <a href={msg.share.link} target="_blank" rel="noreferrer" className="text-ig-link text-xs break-all flex items-center gap-1 hover:underline mt-1 bg-ig-bg px-2 py-1.5 rounded-lg border border-ig-border">
                <ExternalLink className="w-3 h-3 shrink-0" /> Open Link
              </a>
            )}
          </div>
        )}

        {/* Calls */}
        {msg.call_duration !== undefined && (
          <div className="flex items-center gap-3 p-3 rounded-2xl mt-1 border border-ig-border bg-ig-bg max-w-[260px]">
            <div className={`p-2 rounded-full ${msg.call_duration > 0 ? 'bg-green-500/10 text-green-500' : 'bg-red-500/10 text-red-500'}`}>
              {msg.video_call ? <Video className="w-5 h-5" /> : <Phone className="w-5 h-5" />}
            </div>
            <div>
              <p className="text-sm font-semibold">{msg.call_duration > 0 ? 'Call Ended' : 'Missed Call'}</p>
              <p className="text-xs text-ig-text-secondary">{msg.call_duration > 0 ? `${Math.floor(msg.call_duration / 60)}m ${msg.call_duration % 60}s` : 'Did not answer'}</p>
            </div>
          </div>
        )}

        {/* Reactions */}
        {msg.reactions && msg.reactions.length > 0 && (
          <div className={`flex items-center gap-1 -mt-3 relative z-10 ${isMine ? 'self-end mr-2' : 'self-start ml-2'}`}>
            <div className="bg-ig-bg border border-ig-border rounded-full px-1.5 py-0.5 text-xs shadow-sm flex items-center gap-0.5">
              {msg.reactions.map((r, i) => (
                <span key={i} title={decodeString(r.actor)}>{decodeString(r.reaction)}</span>
              ))}
              {msg.reactions.length > 1 && <span className="text-[10px] font-bold text-ig-text-secondary ml-0.5">{msg.reactions.length}</span>}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-ig-bg">
      {/* Thread Header */}
      <div className="flex flex-col shrink-0 z-10 shadow-sm bg-ig-bg">
        <div className="px-5 py-3 border-b border-ig-border flex items-center justify-between">
          <div className="flex items-center gap-3 overflow-hidden">
            <div className="w-10 h-10 rounded-full bg-ig-hover border border-ig-border flex items-center justify-center text-lg font-bold uppercase shadow-inner shrink-0">
              {isGroup ? <Users className="w-5 h-5 text-ig-text-secondary" /> : threadName.slice(0, 1)}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold truncate">{threadName}</p>
              <p className="text-[10px] font-semibold text-ig-text-secondary uppercase tracking-widest truncate">
                {convo.path?.includes('message_requests') ? 'Message Request' : 'Active'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-5 text-ig-text-primary shrink-0 ml-4">
            <Search className="w-5 h-5 cursor-pointer hover:opacity-70 transition-opacity" onClick={() => setShowSearch(!showSearch)} />
            <Phone className="w-5 h-5 cursor-pointer hover:opacity-70 transition-opacity" />
            <Video className="w-6 h-6 cursor-pointer hover:opacity-70 transition-opacity" />
            <Info className="w-6 h-6 cursor-pointer hover:opacity-70 transition-opacity" />
          </div>
        </div>
        
        {showSearch && (
          <div className="px-5 py-2 border-b border-ig-border bg-ig-hover/30 flex items-center gap-3">
             <div className="flex-1 relative">
               <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-ig-text-secondary" />
               <input 
                 type="text" 
                 value={localSearchTerm}
                 onChange={e => { setLocalSearchTerm(e.target.value); setCurrentMatchIndex(0); }}
                 placeholder="Search in chat..."
                 autoFocus
                 className="w-full bg-ig-bg border border-ig-border rounded-lg py-1.5 pl-9 pr-3 text-sm focus:outline-none focus:border-ig-text-secondary transition-colors"
               />
             </div>
             {matches.length > 0 && (
               <div className="flex items-center gap-2 text-xs font-medium text-ig-text-secondary shrink-0">
                 <span>{currentMatchIndex + 1} / {matches.length}</span>
                 <div className="flex items-center gap-1 border border-ig-border rounded-lg p-0.5 bg-ig-bg">
                   <button 
                     onClick={() => setCurrentMatchIndex(prev => Math.min(matches.length - 1, prev + 1))}
                     disabled={currentMatchIndex === matches.length - 1}
                     className="p-1 hover:bg-ig-hover rounded disabled:opacity-30 transition-colors"
                     title="Older match"
                   >
                     <ChevronUp className="w-4 h-4" />
                   </button>
                   <button 
                     onClick={() => setCurrentMatchIndex(prev => Math.max(0, prev - 1))}
                     disabled={currentMatchIndex === 0}
                     className="p-1 hover:bg-ig-hover rounded disabled:opacity-30 transition-colors"
                     title="Newer match"
                   >
                     <ChevronDown className="w-4 h-4" />
                   </button>
                 </div>
               </div>
             )}
             {localSearchTerm && matches.length === 0 && (
                <span className="text-xs text-ig-text-secondary shrink-0">0 / 0</span>
             )}
          </div>
        )}
      </div>

      {/* Messages */}
      <div 
        ref={scrollRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto p-5 flex flex-col-reverse gap-4"
      >
        {visibleMessages.map((msg, index) => {
          const isMine = isMe(msg.sender_name);
          // In flex-col-reverse, index 0 is the BOTTOM message. 
          // So the message below the current one is index - 1
          const showAvatar = !isMine && (index === 0 || visibleMessages[index-1].sender_name !== msg.sender_name);
          const senderName = decodeString(msg.sender_name);
          
          const isHighlighted = highlightedIndex === index;

          return (
            <div 
              key={index} 
              id={`message-${index}`}
              className={`flex ${isMine ? 'justify-end' : 'justify-start'} items-end gap-2 group/msg w-full transition-all duration-500 ${isHighlighted ? 'ring-2 ring-ig-link bg-ig-link/10 rounded-xl p-2 -mx-2 scale-[1.01]' : ''}`}
            >
              {!isMine && (
                <div className="flex flex-col items-center shrink-0">
                  <div className={`w-8 h-8 rounded-full bg-ig-hover border border-ig-border flex items-center justify-center text-[10px] font-bold uppercase shadow-sm ${showAvatar ? 'opacity-100' : 'opacity-0'} transition-opacity`}>
                    {senderName.slice(0, 1)}
                  </div>
                </div>
              )}
              
              {/* Timestamp to the LEFT if sent by ME */}
              {isMine && (
                <span className="text-[10px] font-medium text-ig-text-secondary mb-2 opacity-0 group-hover/msg:opacity-100 transition-opacity whitespace-nowrap">
                  {new Date(msg.timestamp_ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              )}

              <div className={`max-w-[70%] lg:max-w-[55%] flex flex-col ${isMine ? 'items-end' : 'items-start'}`}>
                {isGroup && showAvatar && !isMine && (
                  <span className="text-[10px] text-ig-text-secondary ml-2 mb-1">{senderName}</span>
                )}
                {renderMessageContent(msg, isMine)}
              </div>

              {/* Timestamp to the RIGHT if received */}
              {!isMine && (
                <span className="text-[10px] font-medium text-ig-text-secondary mb-2 opacity-0 group-hover/msg:opacity-100 transition-opacity whitespace-nowrap">
                  {new Date(msg.timestamp_ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              )}
            </div>
          );
        })}

        {visibleCount < (convo.messages?.length || 0) && (
          <div className="flex justify-center py-4 w-full">
            <div className="animate-spin rounded-full h-6 w-6 border-t-2 border-b-2 border-ig-link opacity-50"></div>
          </div>
        )}

        {visibleCount >= (convo.messages?.length || 0) && (
          <div className="flex flex-col items-center justify-center py-10 mb-4 w-full">
             <div className="w-24 h-24 rounded-full bg-ig-hover border border-ig-border flex items-center justify-center text-4xl font-black uppercase mb-4 shadow-sm text-ig-text-primary">
              {isGroup ? <Users className="w-12 h-12" /> : threadName.slice(0, 1)}
            </div>
            <h3 className="text-xl font-bold text-center px-4">{threadName}</h3>
            <p className="text-xs font-semibold text-ig-text-secondary mt-1 uppercase tracking-widest">
              {isGroup ? 'Group Chat' : 'Instagram'}
            </p>
            {!isGroup && (
              <button className="mt-5 bg-ig-hover px-5 py-1.5 rounded-lg font-bold text-xs border border-ig-border hover:bg-ig-border/50 transition-colors">
                View Profile
              </button>
            )}
          </div>
        )}
      </div>

      {/* Message Input Placeholder */}
      <div className="p-4 bg-ig-bg border-t border-ig-border shrink-0">
        <div className="border border-ig-border rounded-full py-2.5 px-4 flex items-center gap-3 bg-ig-hover/50 focus-within:bg-ig-bg focus-within:border-ig-text-secondary transition-colors">
          <button className="p-1.5 rounded-full hover:bg-ig-hover text-ig-text-primary transition-colors"><ImageIcon className="w-5 h-5" /></button>
          <input 
            type="text" 
            placeholder="Message..." 
            className="flex-1 bg-transparent border-none outline-none text-sm text-ig-text-primary placeholder:text-ig-text-secondary font-medium"
            disabled
          />
          <button className="p-1.5 rounded-full hover:bg-ig-hover text-ig-text-primary transition-colors"><Mic className="w-5 h-5" /></button>
          <button className="text-ig-link font-bold text-sm ml-2 opacity-50 cursor-not-allowed">Send</button>
        </div>
      </div>

      {/* Image Modal */}
      {selectedImage && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-sm p-4 animate-in fade-in duration-200" onClick={() => setSelectedImage(null)}>
          <button className="absolute top-6 right-6 text-white/80 hover:text-white bg-black/20 hover:bg-black/40 p-2.5 rounded-full transition-all border border-white/10" onClick={() => setSelectedImage(null)}>
            <X className="w-6 h-6" />
          </button>
          
          <img src={selectedImage} alt="Expanded" className="max-w-full max-h-full object-contain drop-shadow-2xl rounded-sm" onClick={(e) => e.stopPropagation()} />
          
          <a 
            href={selectedImage} 
            download
            target="_blank"
            rel="noreferrer"
            className="absolute bottom-10 right-10 bg-white text-black px-5 py-3 rounded-full font-bold text-sm flex items-center gap-2 hover:scale-105 transition-transform shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <Download className="w-5 h-5" />
            Download
          </a>
        </div>
      )}
    </div>
  );
};

export default MessageThread;
