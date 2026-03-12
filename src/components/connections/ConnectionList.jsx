import React, { useState, useMemo, useRef, useEffect } from 'react';
import { useData } from '../../context/DataContext';
import { decodeString } from '../../utils/dataLoader';
import {
  Search,
  Users,
  UserCheck,
  ShieldAlert,
  Clock,
  ArrowUpDown,
  ExternalLink,
  Info,
  X,
  Star,
  UserX,
  EyeOff,
  Send,
  Inbox,
  Hash,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';

const ScrollableTabs = ({ tabs, activeTab, onTabChange }) => {
  const scrollRef = useRef(null);

  const scroll = (direction) => {
    if (scrollRef.current) {
      const scrollAmount = 300;
      scrollRef.current.scrollBy({
        left: direction === 'left' ? -scrollAmount : scrollAmount,
        behavior: 'smooth'
      });
    }
  };

  // Optional: Native wheel scrolling for trackpads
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
  }, []);

  return (
    <div className="relative group/scroll mb-6">
      <button
        onClick={() => scroll('left')}
        className="absolute top-1/2 -translate-y-1/2 -left-4 md:-left-12 z-10 p-2 bg-ig-bg/95 backdrop-blur-md border border-ig-border rounded-full shadow-md opacity-0 group-hover/scroll:opacity-100 transition-all hover:scale-110 active:scale-90"
      >
        <ChevronLeft className="w-4 h-4 text-ig-text-primary" />
      </button>

      <div
        ref={scrollRef}
        className="flex overflow-x-auto no-scrollbar gap-6 border-b border-ig-border scroll-smooth"
      >
        {tabs.map(tab => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => onTabChange(tab.id)}
              className={`flex items-center gap-2 py-4 border-b-2 -mb-[1px] whitespace-nowrap transition-colors shrink-0 ${isActive
                ? 'border-ig-text-primary text-ig-text-primary'
                : 'border-transparent text-ig-text-secondary hover:text-ig-text-primary'
                }`}
            >
              <tab.icon className="w-4 h-4" />
              <span className="text-sm font-semibold">{tab.label}</span>
              <span className="text-xs opacity-70 font-mono">({tab.count.toLocaleString()})</span>
            </button>
          );
        })}
      </div>

      <button
        onClick={() => scroll('right')}
        className="absolute top-1/2 -translate-y-1/2 -right-4 md:-right-12 z-10 p-2 bg-ig-bg/95 backdrop-blur-md border border-ig-border rounded-full shadow-md opacity-0 group-hover/scroll:opacity-100 transition-all hover:scale-110 active:scale-90"
      >
        <ChevronRight className="w-4 h-4 text-ig-text-primary" />
      </button>
    </div>
  );
};

const ConnectionList = () => {
  const {
    followers = [],
    following = [],
    blocked = [],
    close_friends = [],
    restricted = [],
    hide_story_from = [],
    following_hashtags = [],
    pending_requests = [],
    recent_requests = [],
    unfollowed = [],
    loading
  } = useData();

  const [activeTab, setActiveTab] = useState('followers');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('recent');
  const [visibleCount, setVisibleCount] = useState(20);

  // Normalize data safely
  const mapUserData = (list, type) => (list || []).map(f => ({
    username: decodeString(f.string_list_data?.[0]?.value || f.title),
    timestamp: f.string_list_data?.[0]?.timestamp,
    href: f.string_list_data?.[0]?.href,
    type: type
  }));

  const normalizedFollowers = useMemo(() => mapUserData(followers, 'follower'), [followers]);
  const normalizedFollowing = useMemo(() => mapUserData(following, 'following'), [following]);
  const normalizedCloseFriends = useMemo(() => mapUserData(close_friends, 'close_friend'), [close_friends]);
  const normalizedRestricted = useMemo(() => mapUserData(restricted, 'restricted'), [restricted]);
  const normalizedHideStoryFrom = useMemo(() => mapUserData(hide_story_from, 'hide_story_from'), [hide_story_from]);
  const normalizedFollowingHashtags = useMemo(() => mapUserData(following_hashtags, 'hashtag'), [following_hashtags]);
  const normalizedPendingRequests = useMemo(() => mapUserData(pending_requests, 'pending_request'), [pending_requests]);
  const normalizedRecentRequests = useMemo(() => mapUserData(recent_requests, 'recent_request'), [recent_requests]);
  const normalizedUnfollowed = useMemo(() => mapUserData(unfollowed, 'unfollowed'), [unfollowed]);
  const normalizedBlocked = useMemo(() => mapUserData(blocked, 'blocked'), [blocked]);

  const followerUsernames = useMemo(() => new Set(normalizedFollowers.map(u => u.username)), [normalizedFollowers]);
  const followingUsernames = useMemo(() => new Set(normalizedFollowing.map(u => u.username)), [normalizedFollowing]);
  const closeFriendUsernames = useMemo(() => new Set(normalizedCloseFriends.map(u => u.username)), [normalizedCloseFriends]);
  const restrictedUsernames = useMemo(() => new Set(normalizedRestricted.map(u => u.username)), [normalizedRestricted]);

  const tabs = [
    { id: 'followers', label: 'Followers', count: normalizedFollowers.length, icon: Users },
    { id: 'following', label: 'Following', count: normalizedFollowing.length, icon: UserCheck },
    { id: 'close_friends', label: 'Close Friends', count: normalizedCloseFriends.length, icon: Star },
    { id: 'restricted', label: 'Restricted', count: normalizedRestricted.length, icon: UserX },
    { id: 'unfollowed', label: 'Unfollowed', count: normalizedUnfollowed.length, icon: UserX },
    { id: 'recent_requests', label: 'Recent Requests', count: normalizedRecentRequests.length, icon: Inbox },
    { id: 'pending_requests', label: 'Pending Requests', count: normalizedPendingRequests.length, icon: Send },
    { id: 'hide_story_from', label: 'Hide Story From', count: normalizedHideStoryFrom.length, icon: EyeOff },
    { id: 'blocked', label: 'Blocked', count: normalizedBlocked.length, icon: ShieldAlert },
  ];

  const getCurrentData = () => {
    switch (activeTab) {
      case 'followers': return normalizedFollowers;
      case 'following': return [...normalizedFollowing, ...normalizedFollowingHashtags];
      case 'close_friends': return normalizedCloseFriends;
      case 'restricted': return normalizedRestricted;
      case 'unfollowed': return normalizedUnfollowed;
      case 'recent_requests': return normalizedRecentRequests;
      case 'pending_requests': return normalizedPendingRequests;
      case 'hide_story_from': return normalizedHideStoryFrom;
      case 'blocked': return normalizedBlocked;
      default: return [];
    }
  };

  const filteredData = useMemo(() => {
    let data = getCurrentData();
    if (searchQuery) {
      data = data.filter(u => u.username?.toLowerCase().includes(searchQuery.toLowerCase()));
    }
    return [...data].sort((a, b) => {
      if (sortBy === 'recent') return (b.timestamp || 0) - (a.timestamp || 0);
      if (sortBy === 'oldest') return (a.timestamp || 0) - (b.timestamp || 0);
      if (sortBy === 'alpha') return a.username?.localeCompare(b.username);
      return 0;
    });
  }, [activeTab, searchQuery, sortBy, normalizedFollowers, normalizedFollowing, normalizedFollowingHashtags, normalizedCloseFriends, normalizedRestricted, normalizedUnfollowed, normalizedRecentRequests, normalizedPendingRequests, normalizedHideStoryFrom, normalizedBlocked]);

  const handleTabChange = (tabId) => {
    setActiveTab(tabId);
    setSearchQuery('');
    setVisibleCount(20);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-ig-link"></div>
      </div>
    );
  }

  const Avatar = ({ username, type }) => {
    if (type === 'hashtag') {
      return (
        <div className="w-12 h-12 rounded-full bg-gradient-to-tr from-gray-200 to-gray-400 p-0.5 flex items-center justify-center shrink-0">
          <div className="w-full h-full rounded-full bg-ig-bg border-2 border-ig-bg flex items-center justify-center text-lg font-bold overflow-hidden">
            <Hash className="w-5 h-5 text-ig-text-secondary" />
          </div>
        </div >
      );
    }

    return (
      <div className="w-12 h-12 rounded-full bg-gradient-to-tr from-yellow-400 to-fuchsia-600 p-0.5 flex items-center justify-center shrink-0">
        <div className="w-full h-full rounded-full bg-ig-bg border-2 border-ig-bg flex items-center justify-center text-lg font-bold uppercase overflow-hidden">
          {username?.slice(0, 1)}
        </div>
      </div>
    );
  };

  return (
    <div className="flex flex-col max-w-[800px] mx-auto pb-20 px-4 md:px-0">

      {/* Search and Sort Header */}
      <div className="flex flex-col md:flex-row items-center gap-4 mb-4 mt-4">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-ig-text-secondary" />
          <input
            type="text"
            placeholder={`Search ${tabs.find(t => t.id === activeTab)?.label.toLowerCase()}...`}
            value={searchQuery}
            onChange={(e) => { setSearchQuery(e.target.value); setVisibleCount(20); }}
            className="w-full bg-ig-hover border border-transparent focus:border-ig-border rounded-full py-2.5 pl-11 pr-10 text-sm focus:outline-none transition-colors text-ig-text-primary"
          />
          {searchQuery && (
            <button onClick={() => setSearchQuery('')} className="absolute right-4 top-1/2 -translate-y-1/2 text-ig-text-secondary hover:text-ig-text-primary transition-colors">
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex bg-ig-hover rounded-full p-1 border border-transparent w-full md:w-auto">
          {[
            { id: 'recent', label: 'Recent', icon: Clock },
            { id: 'alpha', label: 'A-Z', icon: ArrowUpDown }
          ].map(option => (
            <button
              key={option.id}
              onClick={() => setSortBy(option.id)}
              className={`flex-1 md:flex-none flex items-center justify-center gap-2 px-4 py-1.5 rounded-full text-xs font-semibold transition-all ${sortBy === option.id
                ? 'bg-ig-bg text-ig-text-primary shadow-sm border border-ig-border'
                : 'text-ig-text-secondary hover:text-ig-text-primary'
                }`}
            >
              <option.icon className="w-3.5 h-3.5" />
              {option.label}
            </button>
          ))}
        </div>
      </div>

      {/* Tabs */}
      <ScrollableTabs
        tabs={tabs}
        activeTab={activeTab}
        onTabChange={handleTabChange}
      />

      {/* Horizontal List */}
      <div className="space-y-3">
        {filteredData.length > 0 ? (
          <>
            {filteredData.slice(0, visibleCount).map((user, index) => {
              const isMutual = followerUsernames.has(user.username) && followingUsernames.has(user.username);
              const isCloseFriend = closeFriendUsernames.has(user.username);
              const isRestricted = restrictedUsernames.has(user.username);

              const date = user.timestamp ? new Date(user.timestamp * 1000).toLocaleDateString(undefined, {
                year: 'numeric', month: 'short', day: 'numeric'
              }) : '';

              let actionText = 'Connected';
              if (activeTab === 'blocked') actionText = 'Blocked on';
              else if (activeTab === 'unfollowed') actionText = 'Unfollowed on';
              else if (activeTab === 'pending_requests') actionText = 'Requested on';
              else if (activeTab === 'recent_requests') actionText = 'Received on';
              else if (activeTab === 'hide_story_from') actionText = 'Hidden since';
              else if (user.type === 'hashtag') actionText = 'Followed on';

              const displayName = user.type === 'hashtag' ? `#${user.username}` : user.username;

              return (
                <div
                  key={index}
                  className="group flex items-center justify-between pb-1.5 bg-ig-bg border border-transparent hover:border-ig-border hover:bg-ig-hover/30 rounded-2xl transition-colors"
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <Avatar username={user.username} type={user.type} />

                    <div className="flex flex-col min-w-0">
                      <div className="flex items-center gap-2">
                        <a href={user.href} target="_blank" rel="noreferrer" className="text-sm font-semibold text-ig-text-primary hover:underline truncate">
                          {displayName}
                        </a>

                        {isCloseFriend && activeTab !== 'close_friends' && user.type !== 'hashtag' && (
                          <span className="px-1.5 py-0.5 bg-green-500/10 border border-green-500/20 text-green-500 text-[10px] font-semibold rounded uppercase tracking-wider hidden sm:flex items-center gap-1">
                            <Star className="w-3 h-3" />
                            Close Friend
                          </span>
                        )}

                        {isRestricted && activeTab !== 'restricted' && user.type !== 'hashtag' && (
                          <span className="px-1.5 py-0.5 bg-orange-500/10 border border-orange-500/20 text-orange-500 text-[10px] font-semibold rounded uppercase tracking-wider hidden sm:flex items-center gap-1">
                            <UserX className="w-3 h-3" />
                            Restricted
                          </span>
                        )}

                        {isMutual && activeTab === 'followers' && user.type !== 'hashtag' && (
                          <span className="px-1.5 py-0.5 bg-ig-hover border border-ig-border text-ig-text-secondary text-[10px] font-semibold rounded uppercase tracking-wider hidden sm:block">
                            Mutual
                          </span>
                        )}
                      </div>

                      {date && (
                        <p className="text-xs text-ig-text-secondary mt-0.5">
                          {actionText} {date}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0 ml-4">
                    <a
                      href={user.href}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center justify-center gap-1.5 px-4 py-1.5 bg-ig-hover border border-ig-border text-ig-text-primary text-sm font-semibold rounded-lg hover:opacity-80 transition-opacity"
                    >
                      <span className="hidden sm:inline">View</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
              );
            })}

            {visibleCount < filteredData.length && (
              <div className="flex justify-center pt-6">
                <button
                  onClick={() => setVisibleCount(prev => prev + 20)}
                  className="px-6 py-2 bg-ig-hover border border-ig-border rounded-lg text-sm font-semibold hover:bg-ig-hover/80 transition-colors"
                >
                  Load More
                </button>
              </div>
            )}
          </>
        ) : (
          <div className="py-20 flex flex-col items-center justify-center text-center">
            <Search className="w-12 h-12 text-ig-text-secondary opacity-20 mb-4" />
            <h3 className="text-lg font-semibold text-ig-text-primary">No results found</h3>
            <p className="text-sm text-ig-text-secondary mt-1 max-w-[250px]">
              {searchQuery
                ? `No profiles match "${searchQuery}" in ${tabs.find(t => t.id === activeTab)?.label.toLowerCase()}`
                : "There's nothing to show here yet."}
            </p>
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="mt-4 text-ig-link text-sm font-semibold hover:underline"
              >
                Clear search
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default ConnectionList;
