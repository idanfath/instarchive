import React, { useState } from 'react';
import { useData } from '../../context/DataContext';
import { useNavigate } from 'react-router-dom';
import { Settings, Grid, Bookmark, UserSquare2, Archive } from 'lucide-react';
import ProfilePosts from './ProfilePosts';

const ProfileHeader = () => {
  const { profile, followers, following, posts, archived_posts, loading } = useData();
  const [activeTab, setActiveTab] = useState('posts');
  const navigate = useNavigate();

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-ig-link"></div>
      </div>
    );
  }

  if (!profile) {
    return <div>No profile data found.</div>;
  }

  const username = profile.string_map_data.Username.value;
  const bio = profile.string_map_data.Bio.value;
  const email = profile.string_map_data.Email.value;
  const dob = profile.string_map_data["Date of birth"].value;

  const followerCount = followers?.length || 0;
  const followingCount = following?.length || 0;
  const postCount = posts?.length || 0;

  return (
    <div className="flex flex-col">
      <header className="flex flex-col md:flex-row gap-10 md:gap-20 mb-12 px-4 md:px-10">
        <div className="flex justify-center md:block shrink-0">
          <div className="w-20 h-20 md:w-40 md:h-40 rounded-full bg-gradient-to-tr from-yellow-400 to-fuchsia-600 p-0.5 md:p-1 flex items-center justify-center">
            <div className="w-full h-full rounded-full bg-ig-bg border-2 border-ig-bg flex items-center justify-center text-2xl md:text-4xl font-bold uppercase overflow-hidden">
              {username.slice(0, 1)}
            </div>
          </div>
        </div>

        <section className="flex-1">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-5 mb-6">
            <h2 className="text-xl font-normal">{username}</h2>
            <div className="flex gap-2">
              <button className="bg-ig-hover px-4 py-1.5 rounded-lg text-sm font-semibold hover:opacity-80 transition-opacity">
                Edit profile
              </button>
              <button className="bg-ig-hover px-4 py-1.5 rounded-lg text-sm font-semibold hover:opacity-80 transition-opacity">
                View archive
              </button>
              <button className="p-2 hover:bg-ig-hover rounded-full transition-colors hidden sm:block">
                <Settings className="w-6 h-6" />
              </button>
            </div>
          </div>

          <div className="flex gap-6 sm:gap-10 mb-6 border-y sm:border-none border-ig-border py-3 sm:py-0">
            <div className="flex flex-col sm:flex-row gap-1 items-center sm:items-baseline">
              <span className="font-semibold">{postCount}</span>
              <span className="text-ig-text-secondary sm:text-ig-text-primary text-sm sm:text-base">posts</span>
            </div>
            <div
              className="flex flex-col sm:flex-row gap-1 items-center sm:items-baseline cursor-pointer hover:opacity-70 transition-opacity"
              onClick={() => navigate('/connections')}
            >
              <span className="font-semibold">{followerCount}</span>
              <span className="text-ig-text-secondary sm:text-ig-text-primary text-sm sm:text-base">followers</span>
            </div>
            <div
              className="flex flex-col sm:flex-row gap-1 items-center sm:items-baseline cursor-pointer hover:opacity-70 transition-opacity"
              onClick={() => navigate('/connections')}
            >
              <span className="font-semibold">{followingCount}</span>
              <span className="text-ig-text-secondary sm:text-ig-text-primary text-sm sm:text-base">following</span>
            </div>
          </div>

          <div className="space-y-1">
            <h1 className="font-semibold text-sm">Idan</h1>
            <p className="text-sm whitespace-pre-wrap">{bio}</p>
            <div className="flex flex-col gap-0.5 mt-2">
              <p className="text-xs text-ig-text-secondary">Email: {email}</p>
              <p className="text-xs text-ig-text-secondary">Birthday: {dob}</p>
            </div>
          </div>
        </section>
      </header>


      <div className="border-t border-ig-border flex justify-center gap-16 uppercase tracking-widest text-xs font-semibold">
        <button 
          className={`flex items-center gap-1.5 py-4 border-t -mt-[1px] transition-colors ${activeTab === 'posts' ? 'border-ig-text-primary text-ig-text-primary' : 'border-transparent text-ig-text-secondary hover:text-ig-text-primary'}`}
          onClick={() => setActiveTab('posts')}
        >
          <Grid className="w-3 h-3" />
          Posts
        </button>
        <button 
          className={`flex items-center gap-1.5 py-4 border-t -mt-[1px] transition-colors ${activeTab === 'archived' ? 'border-ig-text-primary text-ig-text-primary' : 'border-transparent text-ig-text-secondary hover:text-ig-text-primary'}`}
          onClick={() => setActiveTab('archived')}
        >
          <Archive className="w-3 h-3" />
          Archived
        </button>
        <button
          className="flex items-center gap-1.5 py-4 text-ig-text-secondary hover:text-ig-text-primary transition-colors border-t border-transparent -mt-[1px]"
          onClick={() => navigate('/activity?tab=saved')}
        >
          <Bookmark className="w-3 h-3" />
          Saved
        </button>
      </div>

      <ProfilePosts data={activeTab === 'posts' ? posts : archived_posts} />
    </div>
  );
};

export default ProfileHeader;
