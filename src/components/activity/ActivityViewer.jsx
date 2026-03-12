import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useData } from '../../context/DataContext';
import { fetchData, decodeString, getBasePath } from '../../utils/dataLoader';
import { useSearchParams } from 'react-router-dom';
import {
  Heart,
  Play,
  MessageCircle,
  Bookmark,
  Share2,
  Trash2,
  Plus,
  ExternalLink,
  User as UserIcon,
  Link as LinkIcon,
  Search,
  X,
  Clock,
  Instagram,
  ArrowRight,
  Music,
  Folder,
  Layers,
  RefreshCw,
  Camera,
  Smartphone,
  Cpu,
  Info,
  ChevronLeft,
  Maximize2,
  Image as ImageIcon,
  Calendar as CalendarIcon,
  ChevronRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Zap,
  Smile,
  BarChart2,
  HelpCircle,
  Trophy,
  Timer,
  ThumbsUp,
  Flame,
  Clapperboard,
  Eye
} from 'lucide-react';

// COLOR UTILS
const getDynamicColor = (id, subLabel = null) => {
  const map = {
    likes: 'red-500',
    comments: 'blue-500',
    save: 'indigo-500',
    saved: 'indigo-500',
    stories: 'fuchsia-500',
    'story-interactions': 'yellow-500',
    'liked-comments': 'teal-500',
    reposts: 'emerald-500',
    deleted: 'red-500',
    watched: 'indigo-500',
    searches: 'emerald-500',
    // interactions
    stickers: 'pink-500',
    polls: 'violet-500',
    questions: 'cyan-500',
    quizzes: 'purple-500',
    emojiSliders: 'orange-500',
    countdowns: 'rose-500'
  };

  if ((id === 'saved' || id === 'save') && subLabel && !['Post Entry', 'Reel', 'Post', 'All Posts'].includes(subLabel)) {
    const palette = ['purple-500', 'pink-500', 'teal-500', 'emerald-500', 'orange-500', 'rose-500', 'amber-500', 'violet-500'];
    let hash = 0;
    for (let i = 0; i < subLabel.length; i++) hash = subLabel.charCodeAt(i) + ((hash << 5) - hash);
    return palette[Math.abs(hash) % palette.length];
  }

  return map[subLabel] || map[id] || 'blue-500';
};

const ScrollableChips = ({ chips, activeId, onChipClick, scrollRef, variant = 'chip', tabColorId = null }) => {
  const internalRef = useRef(null);
  const targetRef = scrollRef || internalRef;

  const scroll = (direction) => {
    if (targetRef.current) {
      const scrollAmount = variant === 'tab' ? 450 : 550;
      targetRef.current.scrollBy({
        left: direction === 'left' ? -scrollAmount : scrollAmount,
        behavior: 'smooth'
      });
    }
  };

  return (
    <div className={`relative group/scroll ${variant === 'tab' ? 'w-full max-w-4xl mx-auto px-4' : 'px-14'}`}>
      <button
        onClick={() => scroll('left')}
        className={`absolute top-1/2 -translate-y-1/2 z-10 p-2.5 bg-ig-bg/95 backdrop-blur-md border border-ig-border rounded-full shadow-xl opacity-0 group-hover/scroll:opacity-100 transition-all hover:scale-110 active:scale-90 ${variant === 'tab' ? '-left-12' : 'left-2'}`}
      >
        <ChevronLeft className="w-5 h-5 text-ig-text-primary" />
      </button>

      <div
        ref={targetRef}
        className={`overflow-x-auto no-scrollbar scroll-smooth flex items-center ${variant === 'tab' ? 'gap-10 border-b border-ig-border justify-start' : 'gap-3 py-2'}`}
      >
        {chips.map(chip => {
          const color = getDynamicColor(tabColorId || chip.id, chip.id === 'all' ? null : (chip.interactionType || chip.name));
          const isActive = activeId === chip.id;

          if (variant === 'tab') {
            return (
              <button
                key={chip.id}
                onClick={() => onChipClick(chip.id)}
                className={`flex items-center gap-2.5 py-4 transition-all border-b-2 -mb-[2px] shrink-0 whitespace-nowrap ${isActive
                  ? `border-${color} text-${color}`
                  : 'border-transparent text-ig-text-secondary hover:text-ig-text-primary'
                  }`}
              >
                <chip.icon className="w-4 h-4" />
                <span className="uppercase tracking-[0.15em] text-[10px] sm:text-xs font-medium">{chip.label}</span>
                <span className="opacity-40 text-[12px] font-mono">({chip.count.toLocaleString()})</span>
              </button>
            );
          }
          return (
            <button
              key={chip.id}
              onClick={() => onChipClick(chip.id)}
              className={`flex items-center gap-2 px-4 py-2 rounded-full border text-xs font-medium transition-all shadow-sm whitespace-nowrap shrink-0 ${isActive
                ? `bg-${color}/10 text-${color} border-${color}`
                : 'bg-ig-hover border-ig-border text-ig-text-secondary hover:border-ig-text-secondary hover:bg-ig-hover/80'
                }`}
            >
              <chip.icon className={`w-3.5 h-3.5`} />
              <span>{decodeString(chip.name || chip.label)}</span>
              <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded-md ${isActive ? `bg-${color}/20 text-${color}` : 'bg-ig-bg border border-ig-border'
                }`}>
                {chip.count}
              </span>
            </button>
          );
        })}
      </div>

      <button
        onClick={() => scroll('right')}
        className={`absolute top-1/2 -translate-y-1/2 z-10 p-2.5 bg-ig-bg/95 backdrop-blur-md border border-ig-border rounded-full shadow-xl opacity-0 group-hover/scroll:opacity-100 transition-all hover:scale-110 active:scale-90 ${variant === 'tab' ? '-right-12' : 'right-2'}`}
      >
        <ChevronRight className="w-5 h-5 text-ig-text-primary" />
      </button>
    </div>
  );
};

const ActivityViewer = () => {
  const { liked_posts } = useData();
  const [searchParams] = useSearchParams();
  const initialTab = searchParams.get('tab') || 'likes';

  // PRIMARY STATES
  const [activeTab, setActiveTab] = useState(initialTab);
  const [searchQuery, setSearchQuery] = useState('');
  const [savedSubTab, setSavedSubTab] = useState('all');
  const [interactionSubTab, setInteractionSubTab] = useState('all');
  const [selectedMediaItem, setSelectedMediaItem] = useState(null);
  const [showCalendar, setShowCalendar] = useState(false);
  const [dateRange, setDateRange] = useState({ start: null, end: null }); // YYYY-MM-DD
  const [viewDate, setViewDate] = useState(new Date());

  const [extraData, setExtraData] = useState({
    comments: [],
    saved: [],
    savedCollections: [],
    savedMusic: [],
    reposts: [],
    deleted: [],
    stories: [],
    likedComments: [],
    storyInteractions: {
      likes: [],
      stickers: [],
      polls: [],
      questions: [],
      quizzes: [],
      emojiSliders: [],
      countdowns: []
    },
    watched: [],
    searches: [],
    loading: false
  });

  const scrollRef = useRef(null);
  const interactionScrollRef = useRef(null);
  const mainTabsScrollRef = useRef(null);

  // Pagination states
  const [visibleCounts, setVisibleCounts] = useState({
    likes: 48,
    comments: 15,
    saved: 48,
    stories: 24,
    reposts: 48,
    deleted: 24,
    interactions: 48,
    likedComments: 48,
    watched: 48,
    searches: 48
  });

  useEffect(() => {
    const loadExtra = async () => {
      setExtraData(prev => ({ ...prev, loading: true }));
      const [
        pComments, saved, collections, music, reposts, deleted, stories,
        sLikes, sStickers, sPolls, sQuestions, sQuizzes, sEmoji, sCountdowns,
        likedComments, hComments, rComments,
        vWatched, pViewed, wordSearches, profSearches
      ] = await Promise.all([
        fetchData('your_instagram_activity/comments/post_comments_1.json'),
        fetchData('your_instagram_activity/saved/saved_posts.json'),
        fetchData('your_instagram_activity/saved/saved_collections.json'),
        fetchData('your_instagram_activity/saved/saved_music.json'),
        fetchData('your_instagram_activity/media/reposts.json'),
        fetchData('your_instagram_activity/media/recently_deleted_content.json'),
        fetchData('your_instagram_activity/media/stories.json'),
        fetchData('your_instagram_activity/story_interactions/story_likes.json'),
        fetchData('your_instagram_activity/story_interactions/story_reaction_sticker_reactions.json'),
        fetchData('your_instagram_activity/story_interactions/polls.json'),
        fetchData('your_instagram_activity/story_interactions/questions.json'),
        fetchData('your_instagram_activity/story_interactions/quizzes.json'),
        fetchData('your_instagram_activity/story_interactions/emoji_sliders.json'),
        fetchData('your_instagram_activity/story_interactions/countdowns.json'),
        fetchData('your_instagram_activity/likes/liked_comments.json'),
        fetchData('your_instagram_activity/comments/hype.json'),
        fetchData('your_instagram_activity/comments/reels_comments.json'),
        fetchData('ads_information/ads_and_topics/videos_watched.json'),
        fetchData('ads_information/ads_and_topics/posts_viewed.json'),
        fetchData('logged_information/recent_searches/word_or_phrase_searches.json'),
        fetchData('logged_information/recent_searches/profile_searches.json')
      ]);

      // Merge and label all comment sources
      const allComments = [
        ...(pComments || []).map(c => ({ ...c, sourceType: 'post' })),
        ...(hComments?.comments_story_comments || []).map(c => ({ ...c, sourceType: 'hype' })),
        ...(rComments?.comments_reels_comments || []).map(c => ({ ...c, sourceType: 'reel' }))
      ].sort((a, b) => (b.string_map_data?.Time?.timestamp || 0) - (a.string_map_data?.Time?.timestamp || 0));

      const allWatched = [
        ...(Array.isArray(vWatched) ? vWatched : []).map(v => ({ ...v, viewType: 'video' })),
        ...(Array.isArray(pViewed) ? pViewed : []).map(p => ({ ...p, viewType: 'post' }))
      ].sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));

      const allSearches = [
        ...(wordSearches?.searches_keyword || []).map(s => ({ 
          type: 'keyword', 
          value: s.string_map_data?.Search?.value, 
          timestamp: s.string_map_data?.Time?.timestamp 
        })),
        ...(profSearches?.searches_user || []).map(s => ({ 
          type: 'profile', 
          value: s.title, 
          href: s.string_list_data?.[0]?.href,
          timestamp: s.string_list_data?.[0]?.timestamp 
        }))
      ].sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));

      setExtraData({
        comments: allComments,
        saved: saved?.saved_saved_media || saved?.saved_saved_posts || [],
        savedCollections: collections?.saved_saved_collections || [],
        savedMusic: music?.saved_saved_music || [],
        reposts: reposts || [],
        deleted: deleted?.ig_recently_deleted_media || [],
        stories: stories?.ig_stories || [],
        likedComments: likedComments?.likes_comment_likes || [],
        storyInteractions: {
          likes: sLikes?.story_activities_story_likes || [],
          stickers: sStickers?.story_activities_reaction_sticker_reactions || [],
          polls: sPolls?.story_activities_polls || [],
          questions: sQuestions?.story_activities_questions || [],
          quizzes: sQuizzes?.story_activities_quizzes || [],
          emojiSliders: sEmoji?.story_activities_emoji_sliders || [],
          countdowns: sCountdowns?.story_activities_countdowns || []
        },
        watched: allWatched,
        searches: allSearches,
        loading: false
      });

      if (stories?.ig_stories?.length > 0) {
        const latest = new Date(stories.ig_stories[0].creation_timestamp * 1000);
        setViewDate(latest);
      }
    };
    loadExtra();
  }, []);

  // UTILS
  const toLocalDateString = (ts) => {
    const date = new Date(ts * 1000);
    return date.getFullYear() + '-' +
      String(date.getMonth() + 1).padStart(2, '0') + '-' +
      String(date.getDate()).padStart(2, '0');
  };

  // Filtered Stories Logic
  const filteredStories = useMemo(() => {
    if (!extraData.stories) return [];
    if (!dateRange.start) return extraData.stories;
    const start = dateRange.start;
    const end = dateRange.end || dateRange.start;
    return extraData.stories.filter(s => {
      const dateStr = toLocalDateString(s.creation_timestamp);
      return dateStr >= start && dateStr <= end;
    });
  }, [extraData.stories, dateRange]);

  // Filtered Deleted Logic
  const filteredDeleted = useMemo(() => {
    const raw = extraData.deleted.flatMap(g => g.media || []).filter(Boolean);
    if (!dateRange.start) return raw;
    const start = dateRange.start;
    const end = dateRange.end || dateRange.start;
    return raw.filter(m => {
      const dateStr = toLocalDateString(m.creation_timestamp);
      return dateStr >= start && dateStr <= end;
    });
  }, [extraData.deleted, dateRange]);

  // Navigation logic for Modal
  const currentModalItems = useMemo(() => {
    if (activeTab === 'deleted') return filteredDeleted;
    if (activeTab === 'stories') return filteredStories;
    return [];
  }, [activeTab, filteredDeleted, filteredStories]);

  const currentIndex = useMemo(() => {
    if (!selectedMediaItem) return -1;
    return currentModalItems.findIndex(item => item.uri === selectedMediaItem.uri);
  }, [selectedMediaItem, currentModalItems]);

  const handleNext = () => {
    if (currentIndex < currentModalItems.length - 1) {
      setSelectedMediaItem(currentModalItems[currentIndex + 1]);
    }
  };

  const handlePrev = () => {
    if (currentIndex > 0) {
      setSelectedMediaItem(currentModalItems[currentIndex - 1]);
    }
  };

  // Keyboard Nav
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (!selectedMediaItem) return;
      if (e.key === 'ArrowRight') handleNext();
      if (e.key === 'ArrowLeft') handlePrev();
      if (e.key === 'Escape') setSelectedMediaItem(null);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedMediaItem, currentIndex, currentModalItems]);

  // Native wheel listeners
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const handleWheel = (e) => {
      if (e.deltaY !== 0) {
        e.preventDefault();
        el.scrollBy({ left: e.deltaY * 3, behavior: 'smooth' });
      }
    };
    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, [activeTab]);

  useEffect(() => {
    const el = interactionScrollRef.current;
    if (!el) return;
    const handleWheel = (e) => {
      if (e.deltaY !== 0) {
        e.preventDefault();
        el.scrollBy({ left: e.deltaY * 3, behavior: 'smooth' });
      }
    };
    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, [activeTab]);

  useEffect(() => {
    const el = mainTabsScrollRef.current;
    if (!el) return;
    const handleWheel = (e) => {
      if (e.deltaY !== 0) {
        e.preventDefault();
        el.scrollBy({ left: e.deltaY * 3, behavior: 'smooth' });
      }
    };
    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, []);

  useEffect(() => {
    const tab = searchParams.get('tab');
    if (tab) setActiveTab(tab);
  }, [searchParams]);

  const handleTabChange = (tabId) => {
    setActiveTab(tabId);
    setSearchQuery('');
    setSelectedMediaItem(null);
    setShowCalendar(false);
    setDateRange({ start: null, end: null });
    setVisibleCounts(prev => ({ ...prev, [tabId]: 48 }));
  };

  const handleShowMore = () => {
    setVisibleCounts(prev => ({ ...prev, [activeTab]: prev[activeTab] + 48 }));
  };

  const renderPagination = (currentCount, totalCount) => {
    if (currentCount >= totalCount) return null;
    const color = getDynamicColor(activeTab);
    return (
      <div className="flex justify-center mt-10 pb-10">
        <button
          onClick={handleShowMore}
          className={`px-10 py-3 bg-ig-bg border border-ig-border rounded-xl font-bold hover:bg-ig-hover transition-all text-xs uppercase tracking-widest shadow-sm active:scale-95 text-ig-text-primary hover:border-${color}`}
        >
          Load more ({(totalCount - currentCount).toLocaleString()} remaining)
        </button>
      </div>
    );
  };

  // FILTERS
  const filteredLikes = useMemo(() => {
    if (!liked_posts) return [];
    if (!searchQuery.trim()) return liked_posts;
    const q = searchQuery.toLowerCase();
    return liked_posts.filter(item => {
      const ownerLabel = item.label_values?.find(l => l.title === 'Owner');
      const name = ownerLabel?.dict?.[0]?.dict?.find(d => d.label === 'Name')?.value || "";
      const username = ownerLabel?.dict?.[0]?.dict?.find(d => d.label === 'Username')?.value || item.title || "";
      return username.toLowerCase().includes(q) || name.toLowerCase().includes(q);
    });
  }, [liked_posts, searchQuery]);

  const filteredComments = useMemo(() => {
    if (!extraData.comments) return [];
    const q = searchQuery.toLowerCase();
    let raw = extraData.comments;

    if (q.trim()) {
      raw = raw.filter(c => {
        const text = c.string_map_data?.Comment?.value || "";
        const owner = c.string_map_data?.["Media Owner"]?.value || "";
        return text.toLowerCase().includes(q) || owner.toLowerCase().includes(q);
      });
    }

    const groups = [];
    let currentGroup = null;

    raw.forEach(comment => {
      const owner = comment.string_map_data?.["Media Owner"]?.value || "unknown";

      if (currentGroup && currentGroup.owner === owner && currentGroup.sourceType === comment.sourceType) {
        currentGroup.comments.push(comment);
      } else {
        currentGroup = {
          owner,
          comments: [comment],
          latestTimestamp: comment.string_map_data?.Time?.timestamp * 1000,
          sourceType: comment.sourceType
        };
        groups.push(currentGroup);
      }
    });

    return groups;
  }, [extraData.comments, searchQuery]);

  const savedData = useMemo(() => {
    const collectionMap = {};
    const collections = [];

    extraData.savedCollections.forEach(entry => {
      if (entry.title === "Collection") {
        const collName = entry.string_map_data?.Name?.value;
        collections.push({ name: collName, items: [] });
      } else {
        const lastColl = collections[collections.length - 1];
        if (lastColl) {
          const url = entry.string_map_data?.Name?.href;
          if (url) {
            if (!collectionMap[url]) collectionMap[url] = lastColl.name;
          }
          lastColl.items.push({
            url,
            owner: entry.string_map_data?.Name?.value,
            timestamp: entry.string_map_data?.["Added Time"]?.timestamp,
            collection: lastColl.name
          });
        }
      }
    });

    const allPosts = extraData.saved.map(item => {
      const url = item.string_map_data?.["Saved on"]?.href;
      return {
        url,
        owner: item.title,
        timestamp: item.string_map_data?.["Saved on"]?.timestamp,
        collection: collectionMap[url]
      };
    });

    return { all: allPosts, collections };
  }, [extraData.saved, extraData.savedCollections]);

  const filteredSavedItems = useMemo(() => {
    if (activeTab !== 'saved') return [];
    let items = [];
    if (savedSubTab === 'all') items = savedData.all;
    else if (savedSubTab === 'music') return [];
    else {
      items = savedData.collections.find(c => c.name === savedSubTab)?.items || [];
    }
    if (!searchQuery.trim()) return items;
    const q = searchQuery.toLowerCase();
    return items.filter(i => i.owner?.toLowerCase().includes(q) || i.url?.toLowerCase().includes(q));
  }, [savedData, savedSubTab, searchQuery, activeTab]);

  const filteredReposts = useMemo(() => {
    if (!extraData.reposts) return [];
    if (activeTab !== 'reposts') return extraData.reposts;
    if (!searchQuery.trim()) return extraData.reposts;
    const q = searchQuery.toLowerCase();
    return extraData.reposts.filter(r => {
      const owner = r.label_values?.find(l => l.title === 'Media')?.dict?.[0]?.dict?.[1]?.dict?.[0]?.dict?.find(d => d.label === 'Username')?.value || "";
      return owner.toLowerCase().includes(q);
    });
  }, [extraData.reposts, searchQuery, activeTab]);

  const filteredMusic = useMemo(() => {
    if (activeTab !== 'saved' || savedSubTab !== 'music') return [];
    if (!searchQuery.trim()) return extraData.savedMusic;
    const q = searchQuery.toLowerCase();
    return extraData.savedMusic.filter(m => {
      const song = m.string_map_data?.["Song Name"]?.value || "";
      const artist = m.string_map_data?.["Artist Name"]?.value || "";
      return song.toLowerCase().includes(q) || artist.toLowerCase().includes(q);
    });
  }, [extraData.savedMusic, searchQuery, savedSubTab, activeTab]);

  const filteredInteractions = useMemo(() => {
    if (activeTab !== 'story-interactions') return [];
    let raw = [];
    if (interactionSubTab === 'all') {
      raw = Object.entries(extraData.storyInteractions).flatMap(([key, items]) =>
        items.map(item => ({ ...item, interactionType: key }))
      );
      raw.sort((a, b) => (b.string_list_data?.[0]?.timestamp || 0) - (a.string_list_data?.[0]?.timestamp || 0));
    } else {
      raw = (extraData.storyInteractions[interactionSubTab] || []).map(item => ({
        ...item,
        interactionType: interactionSubTab
      }));
    }

    if (!searchQuery.trim()) return raw;
    const q = searchQuery.toLowerCase();
    return raw.filter(item => {
      const owner = item.title || "";
      const val = item.string_list_data?.[0]?.value || "";
      return owner.toLowerCase().includes(q) || val.toLowerCase().includes(q);
    });
  }, [extraData.storyInteractions, interactionSubTab, searchQuery, activeTab]);

  const filteredLikedComments = useMemo(() => {
    if (activeTab !== 'liked-comments') return [];
    if (!searchQuery.trim()) return extraData.likedComments;
    const q = searchQuery.toLowerCase();
    return extraData.likedComments.filter(item => {
      const owner = item.title || "";
      return owner.toLowerCase().includes(q);
    });
  }, [extraData.likedComments, searchQuery, activeTab]);

  const filteredWatched = useMemo(() => {
    if (activeTab !== 'watched') return [];
    if (!searchQuery.trim()) return extraData.watched;
    const q = searchQuery.toLowerCase();
    return extraData.watched.filter(item => {
      const titleLabel = item.label_values?.find(l => l.label === 'Title')?.value;
      const ownerLabel = item.label_values?.find(l => l.title === 'Owner');
      const username = ownerLabel?.dict?.[0]?.dict?.find(d => d.label === 'Username')?.value;
      const displayTitle = titleLabel || username || "";
      return decodeString(displayTitle).toLowerCase().includes(q);
    });
  }, [extraData.watched, searchQuery, activeTab]);

  const filteredSearches = useMemo(() => {
    if (activeTab !== 'searches') return [];
    if (!searchQuery.trim()) return extraData.searches;
    const q = searchQuery.toLowerCase();
    return extraData.searches.filter(item => {
      const val = item.value || "";
      return decodeString(val).toLowerCase().includes(q);
    });
  }, [extraData.searches, searchQuery, activeTab]);

  const tabs = [
    { id: 'likes', label: 'Likes', icon: Heart, count: filteredLikes.length },
    { id: 'comments', label: 'Comments', icon: MessageCircle, count: filteredComments.length },
    { id: 'saved', label: 'Saved', icon: Bookmark, count: extraData.saved.length + extraData.savedMusic.length },
    { id: 'stories', label: 'Stories', icon: Play, count: filteredStories.length },
    { id: 'story-interactions', label: 'Story Interactions', icon: Zap, count: Object.values(extraData.storyInteractions).reduce((acc, curr) => acc + curr.length, 0) },
    { id: 'liked-comments', label: 'Liked Comments', icon: ThumbsUp, count: extraData.likedComments.length },
    { id: 'reposts', label: 'Reposts', icon: Share2, count: filteredReposts.length },
    { id: 'watched', label: 'Watched', icon: Eye, count: extraData.watched.length },
    { id: 'searches', label: 'Searches', icon: Search, count: extraData.searches.length },
    { id: 'deleted', label: 'Deleted', icon: Trash2, count: extraData.deleted.length },
  ];

  const folderChips = [
    { id: 'all', name: 'All Posts', icon: Layers, count: savedData.all.length },
    { id: 'music', name: 'Music', icon: Music, count: extraData.savedMusic.length },
    ...savedData.collections.map(c => ({ id: c.name, name: c.name, icon: Folder, count: c.items.length }))
  ];

  const interactionChips = [
    { id: 'all', name: 'All Interactions', icon: Zap, count: Object.values(extraData.storyInteractions).reduce((acc, curr) => acc + curr.length, 0) },
    { id: 'likes', name: 'Likes', icon: Heart, count: extraData.storyInteractions.likes.length },
    { id: 'stickers', name: 'Stickers', icon: Smile, count: extraData.storyInteractions.stickers.length },
    { id: 'polls', name: 'Polls', icon: BarChart2, count: extraData.storyInteractions.polls.length },
    { id: 'questions', name: 'Questions', icon: HelpCircle, count: extraData.storyInteractions.questions.length },
    { id: 'quizzes', name: 'Quizzes', icon: Trophy, count: extraData.storyInteractions.quizzes.length },
    { id: 'emojiSliders', name: 'Emoji Sliders', icon: Smile, count: extraData.storyInteractions.emojiSliders.length },
    { id: 'countdowns', name: 'Countdowns', icon: Timer, count: extraData.storyInteractions.countdowns.length },
  ];

  const BASE_URL = `${getBasePath()}/`;

  const ActivityCard = ({ url, owner, name, date, type = 'post', value = null, subLabel = null }) => {
    let color = getDynamicColor(type === 'post' ? activeTab : type, subLabel);

    const isReel = url?.includes('/reel/');

    if (!subLabel || subLabel === 'Post Entry' || subLabel === 'Reel' || subLabel === 'Post') {
      if (type === 'like' || type === 'repost' || (type === 'post' && activeTab === 'likes')) {
        color = isReel ? 'fuchsia-500' : 'blue-500';
      }
    }

    const Icon = type === 'like' ? Heart : type === 'save' ? Bookmark : type === 'interaction' ? Zap : type === 'liked-comment' ? ThumbsUp : isReel ? Play : RefreshCw;
    const targetUrl = (type === 'interaction' || type === 'liked-comment') ? `https://www.instagram.com/${owner}/` : url;

    let labelText = "Post Entry";
    if (type === 'interaction') {
      const typeMap = {
        likes: 'Story Like',
        stickers: 'Sticker Reaction',
        polls: 'Poll Vote',
        questions: 'Story Question',
        quizzes: 'Story Quiz',
        emojiSliders: 'Emoji Slider',
        countdowns: 'Countdown'
      };
      labelText = typeMap[subLabel] || subLabel || 'Interaction';
    } else if (type === 'liked-comment') {
      labelText = 'Comment Like';
    } else if (type === 'save') {
      labelText = subLabel || (url?.includes('/reel/') ? 'Reel' : 'Post');
    } else if (type === 'like' || type === 'repost') {
      labelText = url?.includes('/reel/') ? 'Reel' : 'Post';
    }

    return (
      <a href={targetUrl} target="_blank" rel="noreferrer" className={`bg-ig-hover/20 border border-ig-border rounded-2xl p-5 flex flex-col justify-between hover:bg-ig-hover/40 hover:-translate-y-1 transition-all duration-300 group h-48 shadow-sm hover:shadow-md hover:border-${color}/30`}>
        <div className="flex justify-between items-start mb-2">
          <div className={`w-9 h-9 rounded-full bg-ig-hover border border-ig-border flex items-center justify-center shadow-inner group-hover:border-blue-500/50 transition-colors`}><Icon className={`w-4 h-4 text-blue-500 opacity-80`} /></div>
          <span className="text-[10px] text-ig-text-secondary font-bold bg-ig-hover px-2 py-0.5 rounded-full border border-ig-border/50">{date}</span>
        </div>
        <div className="flex-1 flex flex-col justify-center overflow-hidden py-2 min-w-0">
          <div className="flex flex-col min-w-0">
            {name && <p className="text-sm font-bold text-ig-text-primary truncate" title={decodeString(name)}>{decodeString(name)}</p>}
            <p className={`${name ? 'text-[11px] text-ig-text-secondary font-medium' : 'text-sm font-bold text-ig-text-primary'} truncate`} title={`@${decodeString(owner)}`}>@{decodeString(owner)}</p>
          </div>
          <div className="mt-2 flex items-center gap-1.5 shrink-0">
            <p className="text-[9px] text-ig-text-secondary uppercase font-bold tracking-widest truncate">
              {labelText}
            </p>
          </div>
        </div>
        <div className={`mt-3 flex items-center justify-between text-blue-500 border-t border-ig-border/20 pt-3 group-hover:border-${color}/30 transition-colors opacity-80 group-hover:opacity-100`}><span className="text-[9px] font-bold uppercase tracking-[0.15em]">{(type === 'interaction' || type === 'liked-comment') ? 'View Profile' : 'Open Content'}</span><ExternalLink className="w-3 h-3 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" /></div>
      </a>
    );
  };

  const MediaModal = ({ item, onClose }) => {
    if (!item) return null;
    const isVideo = item.uri.endsWith('.mp4');
    const meta = item.media_metadata?.photo_metadata?.exif_data?.[0] || item.media_metadata?.video_metadata?.exif_data?.[0];
    const color = getDynamicColor(activeTab);

    return (
      <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 sm:p-10 animate-in fade-in duration-300 overflow-hidden">
        <div className="fixed inset-0 bg-black/95 backdrop-blur-xl w-screen h-screen left-0 top-0" style={{ marginLeft: '-244px', width: 'calc(100vw + 244px)' }} onClick={onClose} />
        <div className="relative max-w-5xl w-full flex items-center justify-center z-10">
          <button onClick={(e) => { e.stopPropagation(); handlePrev(); }} disabled={currentIndex === 0} className={`absolute -left-16 lg:-left-24 p-3 rounded-full bg-white/10 border border-white/10 text-white hover:bg-white/20 transition-all ${currentIndex === 0 ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}><ChevronLeft className="w-8 h-8" /></button>
          <button onClick={(e) => { e.stopPropagation(); handleNext(); }} disabled={currentIndex === currentModalItems.length - 1} className={`absolute -right-16 lg:-right-24 p-3 rounded-full bg-white/10 border border-white/10 text-white hover:bg-white/20 transition-all ${currentIndex === currentModalItems.length - 1 ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}><ArrowRight className="w-8 h-8" /></button>
          <div className={`bg-ig-bg border border-ig-border rounded-3xl overflow-hidden w-full flex flex-col md:flex-row h-full md:h-[80vh] shadow-2xl`}>
            <div className="flex-1 bg-black flex items-center justify-center overflow-hidden">{isVideo ? <video src={`${BASE_URL}${item.uri}`} controls autoPlay className="max-h-full max-w-full" /> : <img src={`${BASE_URL}${item.uri}`} className="max-h-full max-w-full object-contain" />}</div>
            <div className="w-full md:w-[350px] bg-ig-bg border-l border-ig-border flex flex-col text-ig-text-primary">
              <div className="p-6 border-b border-ig-border flex items-center justify-center relative"><h3 className="font-bold flex items-center gap-2"><Info className={`w-4 h-4 text-${color}`} /> Details</h3><button onClick={onClose} className="absolute right-4 hover:bg-ig-hover p-2 rounded-full transition-colors"><X className="w-5 h-5" /></button></div>
              <div className="flex-1 overflow-y-auto p-6 space-y-8">
                <section className="space-y-4">
                  <div className="flex items-center gap-3"><Clock className={`w-5 h-5 text-${color} opacity-70`} /><div><p className="text-[10px] text-ig-text-secondary uppercase font-bold">Captured On</p><p className="text-sm font-bold">{new Date(item.creation_timestamp * 1000).toLocaleString()}</p></div></div>
                  {item.cross_post_source?.source_app && <div className="flex items-center gap-3"><Smartphone className={`w-5 h-5 text-${color} opacity-70`} /><div><p className="text-[10px] text-ig-text-secondary uppercase font-bold">Source</p><p className="text-sm font-bold">{item.cross_post_source.source_app === 'FB' ? 'Facebook' : 'Instagram'}</p></div></div>}
                </section>
                {meta && (
                  <section className="space-y-6"><h4 className="text-xs font-bold uppercase tracking-widest text-ig-text-secondary border-b border-ig-border pb-2">Technical Info</h4><div className="grid grid-cols-1 gap-4">
                    {meta.lens_model && (<div className="flex items-start gap-3"><Camera className={`w-4 h-4 text-${color} opacity-70 mt-1`} /><div><p className="text-[9px] text-ig-text-secondary font-bold">Device/Lens</p><p className="text-xs font-medium leading-relaxed">{meta.lens_model}</p></div></div>)}
                    {meta.iso && (<div className="grid grid-cols-2 gap-4"><div><p className="text-[9px] text-ig-text-secondary font-bold">ISO</p><p className="text-xs font-mono">{meta.iso}</p></div><div><p className="text-[9px] text-ig-text-secondary font-bold">Aperture</p><p className="text-xs font-mono">f/{parseFloat(meta.aperture).toFixed(1)}</p></div></div>)}
                    {meta.software && (<div className="flex items-center gap-3"><Cpu className={`w-4 h-4 text-${color} opacity-70`} /><div><p className="text-[9px] text-ig-text-secondary font-bold">Software</p><p className="text-xs font-mono">{meta.software}</p></div></div>)}
                  </div></section>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  const StoryCalendar = () => {
    const latestStoryDate = useMemo(() => {
      const allMedia = [
        ...extraData.stories,
        ...extraData.deleted.flatMap(g => g.media || [])
      ].filter(Boolean);
      if (!allMedia.length) return new Date();
      const maxTs = Math.max(...allMedia.map(s => s.creation_timestamp));
      return new Date(maxTs * 1000);
    }, [extraData.stories, extraData.deleted]);

    const oldestStoryDate = useMemo(() => {
      const allMedia = [
        ...extraData.stories,
        ...extraData.deleted.flatMap(g => g.media || [])
      ].filter(Boolean);
      if (!allMedia.length) return new Date();
      const minTs = Math.min(...allMedia.map(s => s.creation_timestamp));
      return new Date(minTs * 1000);
    }, [extraData.stories, extraData.deleted]);

    const activeMedia = useMemo(() => {
      if (activeTab === 'deleted') return extraData.deleted.flatMap(g => g.media || []).filter(Boolean);
      return extraData.stories;
    }, [activeTab, extraData.deleted, extraData.stories]);

    const storiesByDate = useMemo(() => {
      const map = {};
      activeMedia.forEach(s => {
        const dateStr = toLocalDateString(s.creation_timestamp);
        if (!map[dateStr]) map[dateStr] = s;
      });
      return map;
    }, [activeMedia]);

    const handleDateClick = (dateStr) => {
      if (!dateRange.start || (dateRange.start && dateRange.end)) {
        setDateRange({ start: dateStr, end: null });
      } else {
        const start = dateRange.start;
        if (dateStr < start) setDateRange({ start: dateStr, end: start });
        else setDateRange({ ...dateRange, end: dateStr });
      }
    };

    const isInRange = (d) => dateRange.start && dateRange.end && d >= dateRange.start && d <= dateRange.end;
    const isStart = d => dateRange.start === d;
    const isEnd = d => dateRange.end === d;

    const monthName = viewDate.toLocaleString('default', { month: 'long' });
    const year = viewDate.getFullYear();
    const month = viewDate.getMonth();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const firstDay = new Date(year, month, 1).getDay();
    const days = [];
    for (let i = 0; i < firstDay; i++) days.push(null);
    for (let i = 1; i <= daysInMonth; i++) days.push(i);

    const latestBoundary = new Date(latestStoryDate.getFullYear(), latestStoryDate.getMonth(), 1);
    const oldestBoundary = new Date(oldestStoryDate.getFullYear(), oldestStoryDate.getMonth(), 1);
    const currentViewMonth = new Date(year, month, 1);

    const isLatestMonth = currentViewMonth >= latestBoundary;
    const isOldestMonth = currentViewMonth <= oldestBoundary;

    const color = getDynamicColor(activeTab);

    return (
      <div className="w-full max-w-md bg-ig-bg border border-ig-border rounded-3xl p-6 shadow-xl animate-in zoom-in-95 duration-300">
        <div className="flex items-center justify-between mb-6">
          <div className="flex flex-col">
            <div className="flex items-center gap-2 mt-1">
              <div className="flex flex-col">
                <h3 className="font-bold text-ig-text-primary leading-tight">{monthName}</h3>
                <span className="text-3xl font-black text-ig-text-primary">{year}</span>
              </div>
              <div className="flex flex-col ">
                <button
                  onClick={() => setViewDate(new Date(year + 1, month, 1))}
                  disabled={isLatestMonth}
                  className={` rounded-full transition-colors ${isLatestMonth ? 'opacity-20 cursor-not-allowed' : `hover:bg-ig-hover text-${color}`}`}
                >
                  <ChevronUp className="w-5 h-5" />
                </button>
                <button
                  onClick={() => setViewDate(new Date(year - 1, month, 1))}
                  disabled={isOldestMonth}
                  className={` hover:bg-ig-hover rounded-full text-ig-text-primary transition-colors ${isOldestMonth ? 'opacity-20 cursor-not-allowed' : ''}`}
                >
                  <ChevronDown className="w-5 h-5" />
                </button>
              </div>
            </div>
          </div>
          <div className="flex gap-1">
            <button
              onClick={() => setViewDate(new Date(year, month - 1, 1))}
              disabled={isOldestMonth}
              className={`p-2 rounded-full transition-colors ${isOldestMonth ? 'opacity-20 cursor-not-allowed' : `hover:bg-ig-hover text-${color}`}`}
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              onClick={() => setViewDate(new Date(year, month + 1, 1))}
              disabled={isLatestMonth}
              className={`p-2 rounded-full transition-colors ${isLatestMonth ? 'opacity-20 cursor-not-allowed' : `hover:bg-ig-hover text-${color}`}`}
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        </div>
        <div className="grid grid-cols-7 gap-y-4 text-center">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => (
            <span key={d} className="text-[10px] font-bold text-ig-text-secondary uppercase">{d[0]}</span>
          ))}
          {days.map((day, i) => {
            if (!day) return <div key={`empty-${i}`} />;
            const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
            const story = storiesByDate[dateStr];
            const active = isStart(dateStr) || isEnd(dateStr);
            const inRange = isInRange(dateStr);
            return (
              <button key={dateStr} onClick={() => handleDateClick(dateStr)} className="relative aspect-square flex items-center justify-center group">
                {(active || inRange) && <div className={`absolute inset-1 bg-${color}/10 rounded-full ${active ? 'scale-110' : ''}`} />}
                <div className={`w-10 h-10 rounded-full flex items-center justify-center text-xs font-bold transition-all relative z-10 ${story ? `border-2 border-${color} p-0.5 shadow-md` : 'hover:bg-ig-hover text-ig-text-primary'} ${active ? `scale-110 bg-${color} text-white border-white shadow-lg` : ''}`}>
                  {story ? (
                    <div className="w-full h-full rounded-full overflow-hidden bg-ig-hover relative group/thumb">
                      {story.uri.endsWith('.mp4') ? (
                        <video src={`${BASE_URL}${story.uri}#t=0.1`} className={`w-full h-full object-cover ${active ? 'opacity-40' : 'opacity-80 group-hover:opacity-100'}`} muted playsInline />
                      ) : (
                        <img src={`${BASE_URL}${story.uri}`} className={`w-full h-full object-cover ${active ? 'opacity-40' : 'opacity-80 group-hover:opacity-100'}`} />
                      )}
                      <span className={`absolute inset-0 flex items-center justify-center text-[10px] font-black text-white drop-shadow-[0_1.2px_1.2px_rgba(0,0,0,0.8)] ${active ? 'hidden' : 'opacity-100'}`}>{day}</span>
                      {active && <div className="absolute inset-0 flex items-center justify-center"><CheckCircle2 className="w-5 h-5 text-white" /></div>}
                    </div>
                  ) : (
                    <span className={active ? 'text-white' : inRange ? `text-${color} font-black` : ''}>{day}</span>
                  )}
                </div>
                {story && !active && <div className={`absolute -top-1 -right-1 w-2.5 h-2.5 bg-${color} rounded-full border-2 border-ig-bg z-20`} />}
              </button>
            );
          })}
        </div>
        {dateRange.start && (
          <div className="mt-6 pt-4 border-t border-ig-border flex justify-between items-center">
            <p className="text-[10px] font-bold text-ig-text-secondary uppercase">{dateRange.end ? `${dateRange.start} → ${dateRange.end}` : `Selected: ${dateRange.start}`}</p>
            <button onClick={() => setDateRange({ start: null, end: null })} className={`text-[10px] font-bold text-${color} hover:underline`}>CLEAR RANGE</button>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-8 max-w-[1200px] mx-auto pb-20">
      <div className="flex flex-col items-center gap-6">
        <div className="flex items-center gap-4 w-full max-w-2xl justify-center">
          {(activeTab === 'likes' || activeTab === 'comments' || activeTab === 'saved' || activeTab === 'reposts' || activeTab === 'story-interactions' || activeTab === 'liked-comments' || activeTab === 'watched' || activeTab === 'searches') && (
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-ig-text-secondary" />
              <input type="text" placeholder={`Search ${activeTab}...`} value={searchQuery} onChange={(e) => { setSearchQuery(e.target.value); setVisibleCounts(prev => ({ ...prev, [activeTab]: 48 })); }} className={`w-full bg-ig-hover border border-ig-border rounded-full py-3 pl-11 pr-10 text-sm focus:outline-none focus:ring-1 focus:ring-${getDynamicColor(activeTab)} transition-all text-ig-text-primary shadow-sm`} />
              {searchQuery && <button onClick={() => setSearchQuery('')} className="absolute right-4 top-1/2 -translate-y-1/2 text-ig-text-secondary"><X className="w-4 h-4" /></button>}
            </div>
          )}
          {(activeTab === 'stories' || activeTab === 'deleted') && (
            <button
              onClick={() => setShowCalendar(!showCalendar)}
              className={`flex items-center gap-2 px-6 py-3 rounded-full border font-bold text-sm transition-all shadow-sm ${showCalendar
                ? `bg-${getDynamicColor(activeTab)} text-white border-${getDynamicColor(activeTab)}`
                : `bg-ig-hover border-ig-border text-ig-text-secondary hover:border-${getDynamicColor(activeTab)} hover:text-${getDynamicColor(activeTab)}`
                }`}
            >
              <CalendarIcon className="w-4 h-4" />
              {dateRange.start ? (dateRange.end ? 'Date Range Set' : `From: ${dateRange.start}`) : 'Filter by Date'}
            </button>
          )}
        </div>
        {(activeTab === 'stories' || activeTab === 'deleted') && showCalendar && <StoryCalendar />}

        <ScrollableChips
          chips={tabs}
          activeId={activeTab}
          onChipClick={handleTabChange}
          scrollRef={mainTabsScrollRef}
          variant="tab"
        />
      </div>

      <div className="min-h-[400px]">
        {activeTab === 'likes' && (
          <><div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">{filteredLikes.slice(0, visibleCounts.likes).map((item, index) => { const ownerLabel = item.label_values?.find(l => l.title === 'Owner'); return <ActivityCard key={index} url={item.label_values?.find(l => l.label === 'URL')?.value || item.href} owner={ownerLabel?.dict?.[0]?.dict?.find(d => d.label === 'Username')?.value || item.title} name={ownerLabel?.dict?.[0]?.dict?.find(d => d.label === 'Name')?.value} date={new Date(item.timestamp * 1000).toLocaleDateString()} type="like" />; })}</div>{renderPagination(visibleCounts.likes, filteredLikes.length)}</>
        )}

        {activeTab === 'comments' && (
          <div className="max-w-[800px] mx-auto space-y-10">{filteredComments.slice(0, visibleCounts.comments).map((group, gIndex) => (
            <div key={gIndex} className="group/card animate-in fade-in slide-in-from-bottom-2 duration-500">
              <div className="flex items-center justify-between mb-4 px-2">
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-full bg-ig-hover border border-ig-border flex items-center justify-center text-ig-text-secondary">
                    {group.sourceType === 'post' ? <MessageCircle className="w-5 h-5 text-blue-500" /> : group.sourceType === 'hype' ? <Flame className="w-5 h-5 text-orange-500" /> : <Clapperboard className="w-5 h-5 text-fuchsia-500" />}
                  </div>
                  <div className="flex flex-col justify-center min-w-0">
                    <a href={`https://www.instagram.com/${group.owner}/`} target="_blank" rel="noreferrer" className="flex items-center gap-2 group/link h-6"><span className={`text-base font-bold text-ig-text-primary hover:text-blue-500 hover:underline underline-offset-4 decoration-2 truncate`}>@{decodeString(group.owner)}</span><Instagram className="w-4 h-4 text-ig-text-secondary group-hover/link:text-blue-500 transition-colors shrink-0" /></a>
                    <p className="text-[10px] text-ig-text-secondary font-bold uppercase tracking-widest mt-0.5">
                      {group.comments.length} {group.sourceType === 'hype' ? 'Story Hype' : group.sourceType === 'reel' ? 'Reel Comments' : 'Interactions'}
                    </p>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-ig-text-secondary opacity-0 group-hover/card:opacity-100 transition-all -translate-x-2 group-hover/card:translate-x-0" />
              </div>
              <div className={`bg-ig-hover/10 border border-ig-border rounded-2xl overflow-hidden divide-y divide-ig-border/40 shadow-sm ${group.sourceType === 'hype' ? 'border-orange-500/20' : group.sourceType === 'reel' ? 'border-fuchsia-500/20' : ''}`}>
                {group.comments.map((comment, cIndex) => { const cData = comment.string_map_data || {}; const ts = cData.Time?.timestamp; return (<div key={cIndex} className="p-6 hover:bg-ig-hover/20 transition-colors"><div className="flex items-center gap-2 mb-3 text-ig-text-secondary"><Clock className="w-3.5 h-3.5" /><span className="text-[10px] font-bold uppercase">{new Date(ts * 1000).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</span></div>{cData.Comment?.value ? <p className="text-sm leading-relaxed text-ig-text-primary whitespace-pre-wrap">{decodeString(cData.Comment.value)}</p> : comment.media_list_data?.[0]?.uri && <div className="rounded-xl overflow-hidden border border-ig-border max-w-[240px] shadow-sm ml-1"><img src={comment.media_list_data[0].uri} alt="GIF" className="w-full h-auto" /></div>}</div>); })}
              </div>
            </div>
          ))}{renderPagination(visibleCounts.comments, filteredComments.length)}</div>
        )}

        {activeTab === 'saved' && (
          <div className="space-y-10">
            <div className="border-b border-ig-border pb-4">
              <ScrollableChips
                chips={folderChips}
                activeId={savedSubTab}
                onChipClick={(id) => { setSavedSubTab(id); setVisibleCounts(prev => ({ ...prev, saved: 48 })); }}
                scrollRef={scrollRef}
                tabColorId="saved"
              />
            </div>
            {savedSubTab === 'music' ? (<div className="grid grid-cols-1 md:grid-cols-2 gap-4">{filteredMusic.map((m, i) => (<div key={i} className="bg-ig-hover/20 border border-ig-border rounded-xl p-5 flex items-center justify-between hover:border-fuchsia-500 transition-all"><div className="flex items-center gap-4"><div className="w-12 h-12 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-lg flex items-center justify-center text-white shadow-lg"><Music className="w-6 h-6" /></div><div><p className="font-bold text-ig-text-primary text-sm truncate max-w-[200px]">{decodeString(m.string_map_data?.["Song Name"]?.value)}</p><p className="text-xs text-ig-text-secondary">{decodeString(m.string_map_data?.["Artist Name"]?.value)}</p></div></div><p className="text-[10px] text-ig-text-primary font-bold">{new Date(m.string_map_data?.["Created At"]?.timestamp * 1000).toLocaleDateString()}</p></div>))}</div>) : (<><div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 px-2 sm:px-0">{filteredSavedItems.slice(0, visibleCounts.saved).map((item, index) => (<ActivityCard key={index} url={item.url} owner={item.owner} date={new Date(item.timestamp * 1000).toLocaleDateString()} type="save" subLabel={item.collection} />))}</div>{renderPagination(visibleCounts.saved, filteredSavedItems.length)}</>)}
          </div>
        )}

        {activeTab === 'story-interactions' && (
          <div className="space-y-10">
            <div className="border-b border-ig-border pb-4">
              <ScrollableChips
                chips={interactionChips}
                activeId={interactionSubTab}
                onChipClick={(id) => { setInteractionSubTab(id); setVisibleCounts(prev => ({ ...prev, interactions: 48 })); }}
                scrollRef={interactionScrollRef}
                tabColorId="story-interactions"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 px-2 sm:px-0">
              {filteredInteractions.map((item, i) => (
                <ActivityCard
                  key={i}
                  url={item.string_list_data?.[0]?.href}
                  owner={item.title}
                  date={new Date(item.string_list_data?.[0]?.timestamp * 1000).toLocaleDateString()}
                  type="interaction"
                  value={item.string_list_data?.[0]?.value}
                  subLabel={item.interactionType}
                />
              ))}
            </div>
            {renderPagination(visibleCounts.interactions, filteredInteractions.length)}
          </div>
        )}

        {activeTab === 'liked-comments' && (
          <><div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 px-2 sm:px-0">{filteredLikedComments.slice(0, visibleCounts.likedComments).map((item, i) => (
            <ActivityCard
              key={i}
              url={item.string_list_data?.[0]?.href}
              owner={item.title}
              date={new Date(item.string_list_data?.[0]?.timestamp * 1000).toLocaleDateString()}
              type="liked-comment"
              value={item.string_list_data?.[0]?.value}
            />
          ))}</div>{renderPagination(visibleCounts.likedComments, filteredLikedComments.length)}</>
        )}

        {activeTab === 'reposts' && (
          <><div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 px-2 sm:px-0">{filteredReposts.slice(0, visibleCounts.reposts).map((r, i) => { const mediaLabel = r.label_values?.find(l => l.title === 'Media'); const url = mediaLabel?.dict?.[0]?.dict?.[0]?.dict?.find(d => d.label === 'URL')?.value; const owner = mediaLabel?.dict?.[0]?.dict?.[1]?.dict?.[0]?.dict?.find(d => d.label === 'Username')?.value || "User"; return <ActivityCard key={i} url={url} owner={owner} date={new Date(r.timestamp * 1000).toLocaleDateString()} type="repost" />; })}</div>{renderPagination(visibleCounts.reposts, filteredReposts.length)}</>
        )}

        {activeTab === 'stories' && (
          <div className="space-y-8 animate-in fade-in duration-500">
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 px-2 sm:px-0">
              {filteredStories.slice(0, visibleCounts.stories).map((item, i) => (
                <div key={i} onClick={() => setSelectedMediaItem(item)} className="aspect-[9/16] relative group bg-ig-hover rounded-2xl overflow-hidden border border-ig-border shadow-md cursor-pointer hover:border-fuchsia-500 transition-all">
                  {item.uri.endsWith('.mp4') ? <video src={`${BASE_URL}${item.uri}`} className="w-full h-full object-cover" /> : <img src={`${BASE_URL}${item.uri}`} className="w-full h-full object-cover" />}
                  <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center"><div className="bg-white/20 backdrop-blur-md rounded-full p-4 border border-white/20 shadow-xl"><Maximize2 className="w-6 h-6 text-white" /></div></div>
                  <div className="absolute top-3 right-3 flex gap-1 scale-125 drop-shadow-md">{item.uri.endsWith('.mp4') ? <Play className="w-4 h-4 text-white fill-current" /> : <ImageIcon className="w-4 h-4 text-white" />}</div>
                  <div className="absolute bottom-3 left-3"><span className="text-[10px] font-bold text-white bg-black/60 px-3 py-1 rounded-full backdrop-blur-md border border-white/10 uppercase tracking-widest group-hover:bg-fuchsia-500 transition-colors duration-300">{new Date(item.creation_timestamp * 1000).toLocaleDateString()}</span></div>
                </div>
              ))}
            </div>
            {filteredStories.length === 0 && (
              <div className="p-20 text-center text-ig-text-secondary italic">No stories found for the selected filter.</div>
            )}
            {renderPagination(visibleCounts.stories, filteredStories.length)}
          </div>
        )}

        {activeTab === 'watched' && (
          <><div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 px-2 sm:px-0">
            {filteredWatched.slice(0, visibleCounts.watched).map((w, i) => { 
              const titleLabel = w.label_values?.find(l => l.label === 'Title')?.value;
              const urlLabel = w.label_values?.find(l => l.label === 'URL')?.value;
              const ownerLabel = w.label_values?.find(l => l.title === 'Owner'); 
              const owner = ownerLabel?.dict?.[0]?.dict?.find(d => d.label === 'Username')?.value || "unknown"; 
              const displayTitle = titleLabel || "";
              return <ActivityCard key={i} url={urlLabel} owner={owner} name={displayTitle} date={new Date(w.timestamp * 1000).toLocaleDateString()} type={w.viewType} subLabel={w.viewType === 'video' ? 'Video Watched' : 'Post Viewed'} />; 
            })}
          </div>{renderPagination(visibleCounts.watched, filteredWatched.length)}</>
        )}

        {activeTab === 'searches' && (
          <><div className="max-w-[800px] mx-auto space-y-4 px-2 sm:px-0">
            {filteredSearches.slice(0, visibleCounts.searches).map((s, i) => (
              <div key={i} className="flex items-center justify-between p-4 bg-ig-bg border border-ig-border rounded-xl hover:bg-ig-hover/50 transition-colors">
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-full bg-ig-hover border border-ig-border flex items-center justify-center text-ig-text-secondary shrink-0">
                    {s.type === 'profile' ? <UserIcon className="w-5 h-5 text-blue-500" /> : <Search className="w-5 h-5 text-emerald-500" />}
                  </div>
                  <div>
                    <p className="text-sm font-bold text-ig-text-primary">{decodeString(s.value)}</p>
                    <p className="text-[10px] text-ig-text-secondary uppercase font-bold tracking-wider mt-0.5">{new Date(s.timestamp * 1000).toLocaleString()}</p>
                  </div>
                </div>
                {s.href && (
                  <a href={s.href} target="_blank" rel="noreferrer" className="text-xs font-bold text-ig-link hover:underline">VIEW</a>
                )}
              </div>
            ))}
            {filteredSearches.length === 0 && (
              <div className="p-20 text-center text-ig-text-secondary italic">No recent searches found.</div>
            )}
          </div>{renderPagination(visibleCounts.searches, filteredSearches.length)}</>
        )}

        {activeTab === 'deleted' && (
          <div className="space-y-8 animate-in fade-in duration-500">
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 px-2 sm:px-0">
              {filteredDeleted.slice(0, visibleCounts.deleted).map((media, i) => (
                <div key={i} onClick={() => setSelectedMediaItem(media)} className="aspect-[9/16] relative group bg-ig-hover rounded-2xl overflow-hidden border border-ig-border shadow-md cursor-pointer hover:border-red-500 transition-all">
                  {media.uri.endsWith('.mp4') ? (
                    <video 
                      src={`${BASE_URL}${media.uri}`} 
                      className="w-full h-full object-cover transition-all duration-500" 
                    />
                  ) : (
                    <img 
                      src={`${BASE_URL}${media.uri}`} 
                      className="w-full h-full object-cover transition-all duration-500" 
                    />
                  )}
                  <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center"><div className="bg-white/20 backdrop-blur-md rounded-full p-4 border border-white/20 shadow-xl"><Maximize2 className="w-6 h-6 text-white" /></div></div>
                  <div className="absolute top-3 right-3 flex gap-1 scale-125 drop-shadow-md">{media.uri.endsWith('.mp4') ? <Play className="w-4 h-4 text-white fill-current" /> : <ImageIcon className="w-4 h-4 text-white" />}</div>
                  <div className="absolute bottom-3 left-3 flex flex-col gap-1"><span className="text-[10px] font-bold text-white bg-black/60 px-3 py-1 rounded-full backdrop-blur-md border border-white/10 uppercase tracking-widest group-hover:bg-red-500 transition-colors duration-300">{new Date(media.creation_timestamp * 1000).toLocaleDateString()}</span></div>
                </div>
              ))}
            </div>
            {filteredDeleted.length === 0 && (
              <div className="p-20 text-center text-ig-text-secondary italic">No deleted media found for the selected filter.</div>
            )}
            {renderPagination(visibleCounts.deleted, filteredDeleted.length)}
          </div>
        )}
      </div>

      <MediaModal item={selectedMediaItem} onClose={() => setSelectedMediaItem(null)} />
      {extraData.loading && <div className="fixed inset-0 bg-ig-bg/50 backdrop-blur-sm z-[100] flex items-center justify-center"><div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-ig-link"></div></div>}
    </div>
  );
};

export default ActivityViewer;
