import React, { useState } from 'react';
import { useData } from '../../context/DataContext';
import { Heart, MessageCircle, Grid as GridIcon, Layers, Play, X, ChevronLeft, ChevronRight, MessageSquare, Bookmark, Share2 } from 'lucide-react';
import { decodeString, getBasePath } from '../../utils/dataLoader';

const ProfilePosts = ({ data: overrideData }) => {
  const { posts: globalPosts, profile } = useData();
  const [selectedPost, setSelectedPost] = useState(null);
  const [carouselIndex, setCarouselIndex] = useState(0);

  const posts = overrideData || globalPosts;

  if (!posts || posts.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-ig-text-secondary border-t border-ig-border mt-[-1px]">
        <div className="w-16 h-16 rounded-full border border-ig-text-secondary flex items-center justify-center mb-4">
          <GridIcon className="w-8 h-8 text-ig-text-primary" />
        </div>
        <h3 className="text-2xl font-bold text-ig-text-primary">No Posts Yet</h3>
        <p className="text-sm mt-2 text-center max-w-xs">When you share photos and videos, they'll appear on your profile.</p>
      </div>
    );
  }

  const BASE_URL = `${getBasePath()}/`;
  const username = profile?.string_map_data?.Username?.value || "user";

  const openPost = (post) => {
    setSelectedPost(post);
    setCarouselIndex(0);
  };

  const nextMedia = (e) => {
    e.stopPropagation();
    if (selectedPost && carouselIndex < selectedPost.media.length - 1) {
      setCarouselIndex(prev => prev + 1);
    }
  };

  const prevMedia = (e) => {
    e.stopPropagation();
    if (selectedPost && carouselIndex > 0) {
      setCarouselIndex(prev => prev - 1);
    }
  };

  return (
    <div className="relative">
      <div className="grid grid-cols-3 gap-1 px-1">
        {posts.map((post, index) => {
          const firstMedia = post.media?.[0];
          if (!firstMedia || !firstMedia.uri) return null;

          const isCarousel = post.media.length > 1;
          const isVideo = firstMedia.uri.endsWith('.mp4');

          return (
            <div
              key={index}
              className="aspect-square relative group cursor-pointer overflow-hidden bg-ig-hover rounded-sm md:rounded-none"
              onClick={() => openPost(post)}
            >
              {isVideo ? (
                <video
                  src={`${BASE_URL}${firstMedia.uri}`}
                  className="w-full h-full object-cover transition-opacity group-hover:opacity-80"
                />
              ) : (
                <img
                  src={`${BASE_URL}${firstMedia.uri}`}
                  alt={firstMedia.title || `Post ${index}`}
                  className="w-full h-full object-cover transition-opacity group-hover:opacity-80"
                />
              )}

              <div className="absolute top-2 right-2 text-white drop-shadow-md">
                {isCarousel && <Layers className="w-4 h-4" />}
                {isVideo && !isCarousel && <Play className="w-4 h-4 fill-current" />}
              </div>

              <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-6 text-white font-bold">
                <div className="flex items-center gap-2">
                  <Heart className="w-6 h-6 fill-white" />
                  <span>{firstMedia.media_metadata?.like_count || 0}</span>
                </div>
                <div className="flex items-center gap-2">
                  <MessageCircle className="w-6 h-6 fill-white" />
                  <span>0</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Post Modal */}
      {selectedPost && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 md:p-10" onClick={() => setSelectedPost(null)}>
          <button className="absolute top-4 right-4 text-white hover:opacity-70 transition-opacity z-[110]" onClick={() => setSelectedPost(null)}>
            <X className="w-8 h-8" />
          </button>

          <div className="bg-ig-bg max-w-6xl w-full max-h-[90vh] aspect-square flex flex-col md:flex-row overflow-hidden rounded-r-md md:rounded-l-md shadow-2xl" onClick={e => e.stopPropagation()}>
            {/* Media Column */}
            <div className="flex-1 bg-black flex items-center justify-center relative min-h-[300px] md:min-h-0">
              {selectedPost.media[carouselIndex].uri.endsWith('.mp4') ? (
                <video
                  src={`${BASE_URL}${selectedPost.media[carouselIndex].uri}`}
                  controls
                  autoPlay
                  className="max-w-full w-full object-contain"
                />
              ) : (
                <img
                  src={`${BASE_URL}${selectedPost.media[carouselIndex].uri}`}
                  alt="Post media"
                  className="max-w-full w-full object-contain"
                />
              )}

              {selectedPost.media.length > 1 && (
                <>
                  {carouselIndex > 0 && (
                    <button
                      onClick={prevMedia}
                      className="absolute left-4 top-1/2 -translate-y-1/2 bg-white/20 hover:bg-white/40 p-2 rounded-full text-white transition-all backdrop-blur-md z-10"
                    >
                      <ChevronLeft className="w-6 h-6" />
                    </button>
                  )}
                  {carouselIndex < selectedPost.media.length - 1 && (
                    <button
                      onClick={nextMedia}
                      className="absolute right-4 top-1/2 -translate-y-1/2 bg-white/20 hover:bg-white/40 p-2 rounded-full text-white transition-all backdrop-blur-md z-10"
                    >
                      <ChevronRight className="w-6 h-6" />
                    </button>
                  )}
                  <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-1.5 z-10">
                    {selectedPost.media.map((_, i) => (
                      <div
                        key={i}
                        className={`w-1.5 h-1.5 rounded-full transition-all ${i === carouselIndex ? 'bg-white scale-125' : 'bg-white/40'}`}
                      />
                    ))}
                  </div>
                </>
              )}
            </div>

            {/* Content Column */}
            <div className="w-full md:w-[400px] flex flex-col bg-ig-bg border-l border-ig-border">
              {/* Header */}
              <div className="p-4 flex items-center gap-3 border-b border-ig-border">
                <div className="w-8 h-8 rounded-full bg-ig-hover border border-ig-border flex items-center justify-center font-bold text-xs uppercase">
                  {username.slice(0, 1)}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold truncate">@{username}</p>
                  <p className="text-[10px] text-ig-text-secondary uppercase tracking-widest font-bold">
                    {new Date(selectedPost.media[carouselIndex].creation_timestamp * 1000).toLocaleDateString(undefined, { dateStyle: 'long' })}
                  </p>
                </div>
              </div>

              {/* Scrollable Area (Caption & Comments) */}
              <div className="flex-1 overflow-y-auto p-4 space-y-4 no-scrollbar">
                {selectedPost.title && (
                  <div className="flex gap-3">
                    <div className="w-8 h-8 rounded-full bg-ig-hover border border-ig-border flex items-center justify-center font-bold text-[10px] uppercase shrink-0">
                      {username.slice(0, 1)}
                    </div>
                    <div className="text-sm">
                      <span className="font-bold mr-2">@{username}</span>
                      <span className="whitespace-pre-wrap leading-relaxed">
                        {`\n` + decodeString(selectedPost.title)}
                      </span>
                    </div>
                  </div>
                )}

                {/* Empty Comments state */}
                <div className="flex flex-col items-center justify-center py-10 text-ig-text-secondary opacity-40">
                  <MessageSquare className="w-10 h-10 mb-2" />
                  <p className="text-xs font-bold uppercase tracking-widest text-center">No comments yet</p>
                </div>
              </div>

              {/* Actions & Stats */}
              <div className="p-4 border-t border-ig-border space-y-3">
                <div className="flex justify-between items-center">
                  <div className="flex gap-4 items-center">
                    <Heart className="w-6 h-6 cursor-pointer hover:text-ig-text-secondary" />
                    <MessageCircle className="w-6 h-6 cursor-pointer hover:text-ig-text-secondary" />
                    <Share2 className="w-6 h-6 cursor-pointer hover:text-ig-text-secondary" />
                  </div>
                  <Bookmark className="w-6 h-6 cursor-pointer hover:text-ig-text-secondary" />
                </div>
                <div>
                  <p className="text-sm font-bold">{selectedPost.media[carouselIndex].media_metadata?.like_count || 0} likes</p>
                  <p className="text-[10px] text-ig-text-secondary uppercase mt-1">
                    {new Date(selectedPost.media[carouselIndex].creation_timestamp * 1000).toLocaleDateString()}
                  </p>
                </div>
              </div>

              {/* Fake Comment Input */}
              <div className="p-4 border-t border-ig-border flex items-center gap-3">
                <input
                  type="text"
                  placeholder="Add a comment..."
                  disabled
                  className="flex-1 bg-transparent text-sm focus:outline-none opacity-50 cursor-not-allowed"
                />
                <button className="text-ig-link font-bold text-sm opacity-50 cursor-not-allowed">Post</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProfilePosts;
