import React, { createContext, useContext, useState, useEffect } from 'react';
import { fetchData, fetchManifest, getConversationId } from '../utils/dataLoader';

const DataContext = createContext();

export const useData = () => {
  const context = useContext(DataContext);
  if (!context) {
    throw new Error('useData must be used within a DataProvider');
  }
  return context;
};

export const DataProvider = ({ children }) => {
  const [activeProfile, setActiveProfile] = useState(() => localStorage.getItem('active_profile'));
  const [data, setData] = useState({
    profile: null,
    followers: [],
    following: [],
    blocked: [],
    close_friends: [],
    restricted: [],
    hide_story_from: [],
    following_hashtags: [],
    pending_requests: [],
    recent_requests: [],
    unfollowed: [],
    liked_posts: [],
    posts: [],
    archived_posts: [],
    digital_items: [],
    stories: [],
    conversations: [],
    nameMap: {}, 
    loading: true,
    error: null,
  });

  const changeProfile = (profileId) => {
    if (profileId) {
      localStorage.setItem('active_profile', profileId);
    } else {
      localStorage.removeItem('active_profile');
    }
    setActiveProfile(profileId);
  };

  useEffect(() => {
    const loadAllData = async () => {
      if (!activeProfile) {
        setData(prev => ({ ...prev, loading: false, error: null, profile: null }));
        return;
      }

      setData(prev => ({ ...prev, loading: true, error: null }));

      try {
        const manifest = await fetchManifest();
        const convoPaths = manifest.map(path => path.replace(/^your_instagram_activity\//, 'your_instagram_activity/'));

        const [
          profile,
          followers,
          following,
          liked_posts,
          digital_items,
          stories,
          blocked,
          close_friends,
          pending_requests,
          recent_requests,
          unfollowed,
          restricted,
          hide_story_from,
          following_hashtags,
          story_likes,
          posts,
          archived_posts,
          ...convosData
        ] = await Promise.all([
          fetchData('personal_information/personal_information/personal_information.json'),
          fetchData('connections/followers_and_following/followers_1.json'),
          fetchData('connections/followers_and_following/following.json'),
          fetchData('your_instagram_activity/likes/liked_posts.json'),
          fetchData('your_instagram_activity/other_activity/your_ownership_of_digital_items.json'),
          fetchData('your_instagram_activity/media/stories.json'),
          fetchData('connections/followers_and_following/blocked_profiles.json'),
          fetchData('connections/followers_and_following/close_friends.json'),
          fetchData('connections/followers_and_following/pending_follow_requests.json'),
          fetchData('connections/followers_and_following/recent_follow_requests.json'),
          fetchData('connections/followers_and_following/recently_unfollowed_profiles.json'),
          fetchData('connections/followers_and_following/restricted_profiles.json'),
          fetchData('connections/followers_and_following/hide_story_from.json'),
          fetchData('connections/followers_and_following/following_hashtags.json'),
          fetchData('your_instagram_activity/story_interactions/story_likes.json'),
          fetchData('your_instagram_activity/media/posts_1.json'),
          fetchData('your_instagram_activity/media/archived_posts.json'),
          ...convoPaths.map(path => fetchData(path))
        ]);

        if (!profile) {
            throw new Error("Could not load profile data. Profile may be invalid.");
        }

        const conversationsMap = {};
        const nameMap = {};

        // Helper to extract username and potential name from string_list_data
        const processList = (list) => {
          if (!list || !Array.isArray(list)) return;
          list.forEach(item => {
            const username = item.string_list_data?.[0]?.value;
            const fullName = item.title;
            if (username && fullName && username !== fullName) {
              nameMap[username] = fullName;
            }
          });
        };

        processList(followers);
        if (following?.relationships_following) processList(following.relationships_following);
        processList(blocked?.relationships_blocked_users);
        processList(unfollowed?.relationships_unfollowed_users);

        // Scan messages for name mappings (sometimes sender_name is Name, participants has Username)
        convosData.forEach((convo, index) => {
          if (!convo || !convo.participants) return;
          
          const id = getConversationId(convoPaths[index]);
          if (!conversationsMap[id]) {
            conversationsMap[id] = { ...convo, id, path: convoPaths[index], messages: [] };
          }
          if (convo.messages) {
            conversationsMap[id].messages = conversationsMap[id].messages.concat(convo.messages);
          }
        });
        const conversations = Object.values(conversationsMap);

        setData({
          profile: profile?.profile_user?.[0] || null,
          followers: followers || [],
          following: following?.relationships_following || [],
          blocked: blocked?.relationships_blocked_users || [],
          close_friends: close_friends?.relationships_close_friends || [],
          restricted: restricted?.relationships_restricted_users || [],
          hide_story_from: hide_story_from?.relationships_hide_stories_from || [],
          following_hashtags: following_hashtags?.relationships_following_hashtags || [],
          pending_requests: pending_requests?.relationships_follow_requests_sent || [],
          recent_requests: recent_requests?.relationships_permanent_follow_requests || recent_requests?.relationships_follow_requests_received || [],
          unfollowed: unfollowed?.relationships_unfollowed_users || [],
          liked_posts: liked_posts || [],
          posts: posts || [], 
          archived_posts: archived_posts?.ig_archived_post_media || [],
          digital_items: digital_items || [],
          stories: stories || [],
          conversations: conversations,
          nameMap: nameMap,
          loading: false,
          error: null,
        });
      } catch (err) {
        console.error('Error loading data:', err);
        // If critical failure, clear active profile so they can select again
        localStorage.removeItem('active_profile');
        setActiveProfile(null);
        setData(prev => ({ ...prev, loading: false, error: err.message, profile: null }));
      }
    };

    loadAllData();
  }, [activeProfile]);

  return (
    <DataContext.Provider value={{ ...data, activeProfile, changeProfile }}>
      {children}
    </DataContext.Provider>
  );
};
