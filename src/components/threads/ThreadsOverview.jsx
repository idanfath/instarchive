import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useData } from '../../context/DataContext';
import { fetchData, decodeString, getBasePath } from '../../utils/dataLoader';
import { 
  Hash, 
  Users, 
  Heart, 
  MessageSquare, 
  Bookmark, 
  Eye, 
  UserMinus, 
  UserPlus, 
  ShieldAlert, 
  Info,
  Calendar,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  Clock,
  MessageCircle,
  Zap,
  MoreHorizontal,
  AtSign
} from 'lucide-react';
// COLOR UTILS
const getThreadsColor = (id) => {
  const map = {
    profile: 'ig-text-primary',
    posts: 'sky-500',
    liked: 'red-500',
    saved: 'indigo-500',
    followers: 'fuchsia-500',
    following: 'blue-500',
    viewed: 'emerald-500',
    blocked: 'red-600',
    unfollowed: 'orange-500',
    restricted: 'purple-500'
  };
  return map[id] || 'ig-link';
};

const ScrollableTabs = ({ tabs, activeId, onTabClick, scrollRef }) => {
  const internalRef = useRef(null);
  const targetRef = scrollRef || internalRef;

  const scroll = (direction) => {
    if (targetRef.current) {
      targetRef.current.scrollBy({
        left: direction === 'left' ? -400 : 400,
        behavior: 'smooth'
      });
    }
  };

  return (
    <div className="relative group/scroll w-full max-w-4xl mx-auto px-4 mb-8">
      <button
        onClick={() => scroll('left')}
        className="absolute top-1/2 -translate-y-1/2 -left-12 z-10 p-2.5 bg-ig-bg/95 backdrop-blur-md border border-ig-border rounded-full shadow-xl opacity-0 group-hover/scroll:opacity-100 transition-all hover:scale-110 active:scale-90"
      >
        <ChevronLeft className="w-5 h-5 text-ig-text-primary" />
      </button>

      <div
        ref={targetRef}
        className="overflow-x-auto no-scrollbar scroll-smooth flex items-center gap-10 border-b border-ig-border justify-start"
      >
        {tabs.map(tab => {
          const color = getThreadsColor(tab.id);
          const isActive = activeId === tab.id;

          return (
            <button
              key={tab.id}
              onClick={() => onTabClick(tab.id)}
              className={`flex items-center gap-2.5 py-4 transition-all border-b-2 -mb-[2px] shrink-0 whitespace-nowrap ${isActive
                ? `border-${color} text-${color}`
                : 'border-transparent text-ig-text-secondary hover:text-ig-text-primary'
                }`}
            >
              <tab.icon className="w-4 h-4" />
              <span className="uppercase tracking-[0.15em] text-[10px] sm:text-xs font-medium">{tab.label}</span>
              <span className="opacity-40 text-[12px] font-mono">({tab.count.toLocaleString()})</span>
            </button>
          );
        })}
      </div>

      <button
        onClick={() => scroll('right')}
        className="absolute top-1/2 -translate-y-1/2 -right-12 z-10 p-2.5 bg-ig-bg/95 backdrop-blur-md border border-ig-border rounded-full shadow-xl opacity-0 group-hover/scroll:opacity-100 transition-all hover:scale-110 active:scale-90"
      >
        <ChevronRight className="w-5 h-5 text-ig-text-primary" />
      </button>
    </div>
  );
};

const ThreadsOverview = () => {
  const { profile: mainProfile, loading: mainLoading } = useData();
  const [activeTab, setActiveTab] = useState('posts');
  const [extraData, setExtraData] = useState({
    profile: null,
    posts: [],
    liked: [],
    saved: [],
    followers: [],
    following: [],
    viewed: [],
    blocked: [],
    unfollowed: [],
    restricted: [],
    loading: true
  });

  const scrollRef = useRef(null);

  useEffect(() => {
    const loadThreadsData = async () => {
      const [
        profile,
        posts,
        liked,
        saved,
        followers,
        following,
        viewed,
        blocked,
        unfollowed,
        restricted
      ] = await Promise.all([
        fetchData('your_instagram_activity/threads/personal_information.json'),
        fetchData('your_instagram_activity/threads/threads_and_replies.json'),
        fetchData('your_instagram_activity/threads/liked_threads.json'),
        fetchData('your_instagram_activity/threads/saved_threads.json'),
        fetchData('your_instagram_activity/threads/followers.json'),
        fetchData('your_instagram_activity/threads/following.json'),
        fetchData('your_instagram_activity/threads/threads_viewed.json'),
        fetchData('your_instagram_activity/threads/blocked_profiles.json'),
        fetchData('your_instagram_activity/threads/recently_unfollowed_profiles.json'),
        fetchData('your_instagram_activity/threads/restricted_profiles.json')
      ]);

      setExtraData({
        profile: profile?.text_post_app_text_post_app_profile?.[0] || null,
        posts: posts?.text_post_app_text_posts?.flatMap(p => p.media || []) || [],
        liked: liked?.text_post_app_text_post_app_liked_posts || [],
        saved: saved?.text_post_app_text_post_app_saved_posts || [],
        followers: followers?.text_post_app_text_post_app_followers || (Array.isArray(followers) ? followers : []),
        following: following?.text_post_app_text_post_app_following || (Array.isArray(following) ? following : []),
        viewed: viewed?.text_post_app_text_post_app_posts_seen || viewed?.text_post_app_text_post_app_posts_viewed || [],
        blocked: blocked?.text_post_app_text_post_app_blocked_profiles || [],
        unfollowed: unfollowed?.text_post_app_text_post_app_recently_unfollowed_profiles || [],
        restricted: restricted?.text_post_app_text_post_app_restricted_profiles || [],
        loading: false
      });

      // Default to profile tab if data exists, otherwise posts
      if (profile?.text_post_app_text_post_app_profile?.[0]) {
        setActiveTab('profile');
      }
    };
    loadThreadsData();
  }, []);

  const tabs = useMemo(() => [
    { id: 'profile', label: 'Profile', icon: Info, count: extraData.profile ? 1 : 0 },
    { id: 'posts', label: 'Threads & Replies', icon: MessageSquare, count: extraData.posts.length },
    { id: 'liked', label: 'Likes', icon: Heart, count: extraData.liked.length },
    { id: 'saved', label: 'Saved', icon: Bookmark, count: extraData.saved.length },
    { id: 'followers', label: 'Followers', icon: Users, count: extraData.followers.length },
    { id: 'following', label: 'Following', icon: UserPlus, count: extraData.following.length },
    { id: 'viewed', label: 'Viewed', icon: Eye, count: extraData.viewed.length },
    { id: 'unfollowed', label: 'Unfollowed', icon: UserMinus, count: extraData.unfollowed.length },
    { id: 'blocked', label: 'Blocked', icon: ShieldAlert, count: extraData.blocked.length },
  ], [extraData]);

  if (extraData.loading || mainLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-ig-link"></div>
      </div>
    );
  }

  const threadsProfileInfo = extraData.profile?.string_map_data || {};
  const instagramInfo = mainProfile?.string_map_data || {};

  const username = threadsProfileInfo.Username?.value || instagramInfo.Username?.value || "User";
  const fullName = threadsProfileInfo.Name?.value || instagramInfo.Name?.value || username;
  const bio = threadsProfileInfo.Bio?.value || instagramInfo.Bio?.value || "";

  return (
    <div className="max-w-[1200px] mx-auto pb-20">
      <header className="flex flex-col md:flex-row gap-10 md:gap-16 mb-12 px-4 md:px-10 items-center md:items-start text-center md:text-left">
        <div className="shrink-0">
          <div className="w-24 h-24 md:w-36 md:h-36 rounded-full border-2 border-ig-border p-1 bg-ig-bg flex items-center justify-center relative shadow-sm group">
            <div className="w-full h-full rounded-full bg-ig-hover flex items-center justify-center overflow-hidden">
              <Hash className="w-12 h-12 md:w-16 md:h-16 text-ig-text-primary opacity-20" />
            </div>
            <div className="absolute -bottom-1 -right-1 bg-black text-white p-2 rounded-full border-4 border-ig-bg shadow-lg">
              <AtSign className="w-4 h-4 md:w-5 md:h-5" />
            </div>
          </div>
        </div>

        <section className="flex-1 pt-2">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2 mb-2 mt-4 justify-center md:justify-start">
            <h2 className="text-2xl font-bold tracking-tight">{username}</h2>
          </div>

          <div className="flex justify-center md:justify-start gap-4 mb-2 text-sm">
            <div className="flex flex-col md:flex-row gap-1 items-center">
              <span className="font-black text-lg md:text-base">{extraData.posts.length}</span>
              <span className="text-ig-text-secondary font-medium uppercase text-[10px] tracking-widest">threads</span>
            </div>
            <div className="flex flex-col md:flex-row gap-1 items-center">
              <span className="font-black text-lg md:text-base">{extraData.followers.length}</span>
              <span className="text-ig-text-secondary font-medium uppercase text-[10px] tracking-widest">followers</span>
            </div>
            <div className="flex flex-col md:flex-row gap-1 items-center">
              <span className="font-black text-lg md:text-base">{extraData.following.length}</span>
              <span className="text-ig-text-secondary font-medium uppercase text-[10px] tracking-widest">following</span>
            </div>
          </div>

          <div className=" max-w-[500px]">
            <h1 className="font-bold text-base">{fullName}</h1>
            <p className="text-sm leading-relaxed text-ig-text-primary opacity-90">{bio}</p>
            {threadsProfileInfo["Onboarding Time"]?.timestamp > 0 && (
              <p className="text-[10px] font-bold text-ig-text-secondary bg-ig-hover w-fit px-3 py-1 rounded-md border border-ig-border flex items-center gap-1.5 mt-4 mx-auto md:mx-0">
                <Calendar className="w-3 h-3" />
                JOINED THREADS ON {new Date(threadsProfileInfo["Onboarding Time"].timestamp * 1000).toLocaleDateString(undefined, { dateStyle: 'long' }).toUpperCase()}
              </p>
            )}
          </div>
        </section>
      </header>

      <ScrollableTabs
        tabs={tabs.filter(t => t.count > 0 || t.id === 'profile')}
        activeId={activeTab}
        onTabClick={setActiveTab}
        scrollRef={scrollRef}
      />

      <div className="px-4">
        {activeTab === 'profile' && (
          <div className="max-w-[600px] mx-auto bg-ig-hover/20 border border-ig-border rounded-2xl p-8 space-y-6 shadow-sm">
            <h3 className="text-lg font-bold flex items-center gap-2">
              <Info className="w-5 h-5 text-ig-link" />
              Account Information
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              {Object.entries(threadsProfileInfo).map(([key, data]) => {
                if (!data.value && data.timestamp === 0) return null;
                return (
                  <div key={key}>
                    <p className="text-[10px] text-ig-text-secondary uppercase font-bold tracking-widest mb-1">{key}</p>
                    <p className="text-sm font-semibold text-ig-text-primary">
                      {data.value || (data.timestamp > 0 ? new Date(data.timestamp * 1000).toLocaleString() : 'N/A')}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {activeTab === 'posts' && (
          <div className="max-w-[700px] mx-auto space-y-6">
            {extraData.posts.map((post, i) => (
              <div key={i} className="bg-ig-bg border border-ig-border rounded-2xl p-6 hover:bg-ig-hover/20 transition-all shadow-sm group">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-ig-hover border border-ig-border flex items-center justify-center font-bold text-xs uppercase">
                      {username.slice(0, 1)}
                    </div>
                    <div>
                      <p className="text-sm font-bold">@{username}</p>
                      <p className="text-[10px] text-ig-text-secondary flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {new Date(post.creation_timestamp * 1000).toLocaleString()}
                      </p>
                    </div>
                  </div>
                  {post.text_app_post?.in_reply_to_username && (
                    <span className="text-[10px] bg-ig-hover px-2 py-0.5 rounded-full border border-ig-border font-bold text-ig-text-secondary">
                      REPLY TO @{post.text_app_post.in_reply_to_username}
                    </span>
                  )}
                </div>
                <div className="space-y-4">
                  <p className="text-sm leading-relaxed whitespace-pre-wrap">{decodeString(post.title)}</p>
                  {post.uri && (
                    <div className="rounded-xl overflow-hidden border border-ig-border bg-black max-h-[400px] flex items-center justify-center">
                      <img src={`${getBasePath()}/${post.uri}`} className="max-h-full object-contain" alt="Thread content" />
                    </div>
                  )}
                </div>
                <div className="mt-6 pt-4 border-t border-ig-border/50 flex items-center gap-6 text-ig-text-secondary opacity-60 group-hover:opacity-100 transition-opacity">
                  <div className="flex items-center gap-1.5"><Heart className="w-4 h-4" /><span className="text-xs">Like</span></div>
                  <div className="flex items-center gap-1.5"><MessageCircle className="w-4 h-4" /><span className="text-xs">Reply</span></div>
                  <div className="flex items-center gap-1.5"><Zap className="w-4 h-4" /><span className="text-xs">Repost</span></div>
                </div>
              </div>
            ))}
          </div>
        )}

        {activeTab === 'liked' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {extraData.liked.map((like, i) => {
              const author = like.string_list_data?.[0]?.value || like.string_map_data?.Author?.value;
              const timestamp = like.string_list_data?.[0]?.timestamp || like.string_map_data?.Time?.timestamp;
              return (
                <div key={i} className="bg-ig-hover/20 border border-ig-border rounded-xl p-5 flex flex-col justify-between hover:border-red-500/30 transition-all group">
                  <div className="flex justify-between items-start mb-4">
                    <div className="w-9 h-9 rounded-full bg-ig-hover border border-ig-border flex items-center justify-center">
                      <Heart className="w-4 h-4 text-red-500 opacity-60 group-hover:opacity-100 group-hover:fill-red-500 transition-all" />
                    </div>
                    <span className="text-[10px] text-ig-text-secondary font-bold bg-ig-hover px-2 py-0.5 rounded-full border border-ig-border/50">
                      {new Date(timestamp * 1000).toLocaleDateString()}
                    </span>
                  </div>
                  <div className="flex-1">
                    <p className="text-xs text-ig-text-secondary font-medium uppercase tracking-widest mb-1">Liked thread from</p>
                    <p className="text-sm font-bold text-ig-text-primary">@{author}</p>
                  </div>
                  <div className="mt-4 pt-4 border-t border-ig-border/30 flex justify-between items-center text-red-500 opacity-0 group-hover:opacity-100 transition-all">
                    <span className="text-[10px] font-bold uppercase tracking-widest">View Post</span>
                    <ExternalLink className="w-3 h-3" />
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {activeTab === 'saved' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {extraData.saved.map((save, i) => {
              const author = save.string_map_data?.Author?.value;
              const timestamp = save.string_map_data?.["Saved At"]?.timestamp;
              return (
                <div key={i} className="bg-ig-hover/20 border border-ig-border rounded-xl p-5 flex flex-col justify-between hover:border-indigo-500/30 transition-all group">
                  <div className="flex justify-between items-start mb-4">
                    <div className="w-9 h-9 rounded-full bg-ig-hover border border-ig-border flex items-center justify-center">
                      <Bookmark className="w-4 h-4 text-indigo-500 opacity-60 group-hover:opacity-100 group-hover:fill-indigo-500 transition-all" />
                    </div>
                    <span className="text-[10px] text-ig-text-secondary font-bold bg-ig-hover px-2 py-0.5 rounded-full border border-ig-border/50">
                      {new Date(timestamp * 1000).toLocaleDateString()}
                    </span>
                  </div>
                  <div className="flex-1">
                    <p className="text-xs text-ig-text-secondary font-medium uppercase tracking-widest mb-1">Saved thread from</p>
                    <p className="text-sm font-bold text-ig-text-primary">@{author}</p>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {['followers', 'following', 'blocked', 'unfollowed'].includes(activeTab) && (
          <div className="max-w-[600px] mx-auto bg-ig-bg border border-ig-border rounded-2xl overflow-hidden divide-y divide-ig-border">
            {extraData[activeTab].map((user, i) => {
              const uName = user.string_list_data?.[0]?.value || user.title || "Unknown";
              const ts = user.string_list_data?.[0]?.timestamp || user.timestamp || 0;
              const label = activeTab === 'followers' ? 'Follower' : activeTab === 'following' ? 'Following' : activeTab === 'blocked' ? 'Blocked' : 'Unfollowed';
              const color = getThreadsColor(activeTab);

              return (
                <div key={i} className="px-6 py-4 flex items-center justify-between hover:bg-ig-hover transition-colors group">
                  <div className="flex items-center gap-4">
                    <div className={`w-10 h-10 rounded-full bg-ig-hover border border-ig-border flex items-center justify-center text-${color} font-bold`}>
                      {uName.slice(0, 1).toUpperCase()}
                    </div>
                    <div>
                      <p className="text-sm font-bold">@{uName}</p>
                      {ts > 0 && (
                        <p className="text-[10px] text-ig-text-secondary uppercase font-bold tracking-widest">
                          {label} Since {new Date(ts * 1000).toLocaleDateString()}
                        </p>
                      )}
                    </div>
                  </div>
                  <button className={`text-[10px] font-black uppercase tracking-widest px-4 py-1.5 rounded-full border border-ig-border bg-ig-hover text-ig-text-secondary group-hover:text-${color} group-hover:border-${color}/40 transition-all`}>
                    {label}
                  </button>
                </div>
              );
            })}
            {extraData[activeTab].length === 0 && (
              <div className="p-10 text-center text-ig-text-secondary italic">No {activeTab} data found.</div>
            )}
          </div>
        )}

        {activeTab === 'viewed' && (
          <div className="max-w-[800px] mx-auto space-y-4">
            {extraData.viewed.map((view, i) => {
              const author = view.string_map_data?.Author?.value;
              const ts = view.string_map_data?.Time?.timestamp;
              const url = view.string_map_data?.URL?.href;
              return (
                <div key={i} className="flex items-center justify-between p-4 bg-ig-bg border border-ig-border rounded-xl hover:bg-ig-hover/50 transition-colors">
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 rounded-full bg-ig-hover border border-ig-border flex items-center justify-center text-emerald-500 shrink-0">
                      <Eye className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-ig-text-primary">Viewed thread by @{author}</p>
                      <p className="text-[10px] text-ig-text-secondary uppercase font-bold tracking-wider mt-0.5">
                        {new Date(ts * 1000).toLocaleString()}
                      </p>
                    </div>
                  </div>
                  {url && (
                    <a href={url} target="_blank" rel="noreferrer" className="text-xs font-bold text-ig-link hover:underline flex items-center gap-1">
                      OPEN <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default ThreadsOverview;
