import React, { useState, useEffect, useMemo } from 'react';
import { fetchData, decodeString } from '../../utils/dataLoader';
import { ShoppingBag, Eye, Info, Tag, ChevronDown, ChevronUp, Search, Plus } from 'lucide-react';

const AdsActivity = () => {
  const [adsData, setAdsData] = useState({
    clicked: [],
    viewed: [],
    topics: [],
    advertisers: [],
    adPreferences: null,
    adsAboutMeta: null,
    notInterestedPosts: [],
    notInterestedProfiles: [],
    loading: true
  });

  // Search states
  const [topicSearch, setTopicSearch] = useState('');
  const [advSearch, setAdvSearch] = useState('');
  const [adSearchQuery, setAdSearchQuery] = useState('');

  // Pagination states
  const [visibleTopicsCount, setVisibleTopicsCount] = useState(30);
  const [visibleAdvCount, setVisibleAdvCount] = useState(20);
  const [visibleAdsCount, setVisibleAdsCount] = useState(12);

  useEffect(() => {
    const loadAds = async () => {
      const [
        clicked, viewed, topics, advertisers,
        prefs, aboutMeta, notIntPosts, notIntProfs
      ] = await Promise.all([
        fetchData('ads_information/ads_and_topics/ads_clicked.json'),
        fetchData('ads_information/ads_and_topics/ads_viewed.json'),
        fetchData('preferences/your_topics/recommended_topics.json'),
        fetchData('ads_information/instagram_ads_and_businesses/advertisers_using_your_activity_or_information.json'),
        fetchData('ads_information/instagram_ads_and_businesses/ad_preferences.json'),
        fetchData('ads_information/instagram_ads_and_businesses/ads_about_meta.json'),
        fetchData("ads_information/ads_and_topics/posts_you're_not_interested_in.json"),
        fetchData("ads_information/ads_and_topics/profiles_you're_not_interested_in.json")
      ]);

      setAdsData({
        clicked: Array.isArray(clicked) ? clicked : [],
        viewed: Array.isArray(viewed) ? viewed : [],
        topics: topics?.topics_your_topics || [],
        advertisers: advertisers?.ig_custom_audiences_all_types || [],
        adPreferences: prefs?.ad_preferences || null,
        adsAboutMeta: aboutMeta || null,
        notInterestedPosts: notIntPosts?.impressions_history_posts_not_interested || [],
        notInterestedProfiles: notIntProfs?.impressions_history_recs_hidden_authors || [],
        loading: false
      });
    };
    loadAds();
  }, []);

  // Filtered Data
  const filteredTopics = useMemo(() => {
    if (!topicSearch) return adsData.topics;
    const q = topicSearch.toLowerCase();
    return adsData.topics.filter(t => {
      const name = t.string_map_data?.Name?.value || t.string_map_data?.Topic?.value;
      return decodeString(name).toLowerCase().includes(q);
    });
  }, [adsData.topics, topicSearch]);

  const filteredAdvertisers = useMemo(() => {
    if (!advSearch) return adsData.advertisers;
    const q = advSearch.toLowerCase();
    return adsData.advertisers.filter(a =>
      decodeString(a.advertiser_name).toLowerCase().includes(q)
    );
  }, [adsData.advertisers, advSearch]);

  const filteredHistoryAds = useMemo(() => {
    const allAds = [
      ...adsData.viewed.map(ad => ({ ...ad, type: 'viewed' })),
      ...adsData.clicked.map(ad => ({ ...ad, type: 'clicked' }))
    ].sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));

    if (!adSearchQuery) return allAds;
    const q = adSearchQuery.toLowerCase();
    return allAds.filter(ad => {
      const titleLabel = ad.label_values?.find(l => l.label === 'Title')?.value;
      const ownerLabel = ad.label_values?.find(l => l.title === 'Owner');
      const username = ownerLabel?.dict?.[0]?.dict?.find(d => d.label === 'Username')?.value;
      const displayTitle = titleLabel || username || "Advertisement";
      return decodeString(displayTitle).toLowerCase().includes(q);
    });
  }, [adsData.viewed, adsData.clicked, adSearchQuery]);

  if (adsData.loading) return <div className="p-10 text-center">Loading ads data...</div>;

  return (
    <div className="max-w-[1000px] mx-auto space-y-10 pb-20">
      <header>
        <h1 className="text-2xl font-bold mb-2">Ads & Topics</h1>
        <p className="text-ig-text-secondary">Information about the ads you've seen, your topic preferences, and businesses that reach you.</p>
      </header>

      {/* Stats Overview */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-6">
        <div className="bg-ig-hover p-6 rounded-xl border border-ig-border">
          <Eye className="w-8 h-8 mb-4 text-ig-link" />
          <h3 className="text-2xl font-bold">{adsData.viewed.length}</h3>
          <p className="text-sm text-ig-text-secondary font-medium">Ads Viewed</p>
        </div>
        <div className="bg-ig-hover p-6 rounded-xl border border-ig-border">
          <ShoppingBag className="w-8 h-8 mb-4 text-fuchsia-500" />
          <h3 className="text-2xl font-bold">{adsData.clicked.length}</h3>
          <p className="text-sm text-ig-text-secondary font-medium">Ads Clicked</p>
        </div>
        <div className="bg-ig-hover p-6 rounded-xl border border-ig-border">
          <Tag className="w-8 h-8 mb-4 text-orange-500" />
          <h3 className="text-2xl font-bold">{adsData.topics.length}</h3>
          <p className="text-sm text-ig-text-secondary font-medium">Interests Topics</p>
        </div>
        <div className="bg-ig-hover p-6 rounded-xl border border-ig-border">
          <Info className="w-8 h-8 mb-4 text-rose-500" />
          <h3 className="text-2xl font-bold">{adsData.notInterestedPosts.length + adsData.notInterestedProfiles.length}</h3>
          <p className="text-sm text-ig-text-secondary font-medium">Not Interested</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
        {/* Ad Preferences & Settings */}
        <section className="space-y-4">
          <h2 className="text-lg font-bold">Ad Preferences & Settings</h2>
          <div className="bg-ig-bg border border-ig-border rounded-xl divide-y divide-ig-border">
            {adsData.adPreferences && Object.entries(adsData.adPreferences).map(([key, value], i) => (
              <div key={i} className="px-5 py-4 flex items-center justify-between hover:bg-ig-hover transition-colors">
                <span className="text-sm font-medium capitalize">{key.replace(/_/g, ' ')}</span>
                <span className="text-sm font-bold text-ig-text-secondary">{String(value)}</span>
              </div>
            ))}
            {adsData.adsAboutMeta?.label_values?.map((item, i) => (
              <div key={`meta-${i}`} className="px-5 py-4 flex items-center justify-between hover:bg-ig-hover transition-colors">
                <span className="text-sm font-medium">{item.label}</span>
                <span className="text-sm font-bold text-ig-text-secondary">{item.value || (item.timestamp_value ? new Date(item.timestamp_value * 1000).toLocaleDateString() : 'N/A')}</span>
              </div>
            ))}
          </div>
        </section>

        {/* Not Interested Content */}
        <section className="space-y-4">
          <h2 className="text-lg font-bold">Not Interested</h2>
          <div className="bg-ig-bg border border-ig-border rounded-xl overflow-hidden max-h-[400px] overflow-y-auto divide-y divide-ig-border">
            <div className="p-3 bg-ig-hover text-xs font-bold text-ig-text-secondary uppercase tracking-wider">Posts</div>
            {adsData.notInterestedPosts.slice(0, 10).map((post, i) => (
              <div key={`post-${i}`} className="px-5 py-3 flex items-center justify-between hover:bg-ig-hover transition-colors">
                <a href={post.string_list_data?.[0]?.href} target="_blank" rel="noreferrer" className="text-sm font-medium text-ig-link hover:underline truncate mr-4">
                  {post.string_list_data?.[0]?.href}
                </a>
                <span className="text-[10px] text-ig-text-secondary whitespace-nowrap">
                  {new Date(post.string_list_data?.[1]?.timestamp * 1000).toLocaleDateString()}
                </span>
              </div>
            ))}
            {adsData.notInterestedPosts.length === 0 && <div className="p-4 text-xs text-ig-text-secondary italic">No posts marked as not interested.</div>}

            <div className="p-3 bg-ig-hover text-xs font-bold text-ig-text-secondary uppercase tracking-wider ">Profiles</div>
            {adsData.notInterestedProfiles.slice(0, 10).map((prof, i) => (
              <div key={`prof-${i}`} className="px-5 py-3 flex items-center  justify-between hover:bg-ig-hover transition-colors">
                <a href={`https://www.instagram.com/${prof.string_map_data?.Username?.value}/`} target="_blank" rel="noreferrer" className="text-sm cursor-pointer !text-black cursor-pointer font-medium text-ig-link hover:underline truncate mr-4">
                  {prof.string_map_data?.Username?.value}
                </a>
                <span className="text-[10px] text-ig-text-secondary whitespace-nowrap">
                  {new Date(prof.string_map_data?.Time?.timestamp * 1000).toLocaleDateString()}
                </span>
              </div>
            ))}
            {adsData.notInterestedProfiles.length === 0 && <div className="p-4 text-xs text-ig-text-secondary italic">No profiles marked as not interested.</div>}
          </div>
        </section>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
        {/* Ad Topics */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold">Your Ad Topics</h2>
            <div className="relative w-40">
              <Search className="w-3 h-3 absolute left-2 top-1/2 -translate-y-1/2 text-ig-text-secondary" />
              <input
                type="text"
                placeholder="Search topics..."
                value={topicSearch}
                onChange={(e) => { setTopicSearch(e.target.value); setVisibleTopicsCount(30); }}
                className="w-full bg-ig-hover border border-ig-border rounded-md py-1 pl-7 pr-2 text-xs focus:outline-none"
              />
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {filteredTopics.slice(0, visibleTopicsCount).map((topic, i) => {
              const name = topic.string_map_data?.Name?.value || topic.string_map_data?.Topic?.value;
              return (
                <span key={i} className="bg-ig-hover border border-ig-border px-3 py-1.5 rounded-full text-sm font-medium">
                  {decodeString(name)}
                </span>
              );
            })}
          </div>
          {filteredTopics.length > visibleTopicsCount && (
            <button
              onClick={() => setVisibleTopicsCount(prev => prev + 50)}
              className="text-xs text-ig-link font-semibold hover:underline flex items-center gap-1"
            >
              <Plus className="w-3 h-3" /> Show more topics ({filteredTopics.length - visibleTopicsCount} left)
            </button>
          )}
        </section>

        {/* Advertisers */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold">Advertisers Using Your Info</h2>
            <div className="relative w-40">
              <Search className="w-3 h-3 absolute left-2 top-1/2 -translate-y-1/2 text-ig-text-secondary" />
              <input
                type="text"
                placeholder="Search advertisers..."
                value={advSearch}
                onChange={(e) => { setAdvSearch(e.target.value); setVisibleAdvCount(20); }}
                className="w-full bg-ig-hover border border-ig-border rounded-md py-1 pl-7 pr-2 text-xs focus:outline-none"
              />
            </div>
          </div>
          <div className="bg-ig-bg border border-ig-border rounded-xl overflow-hidden max-h-[400px] overflow-y-auto divide-y divide-ig-border">
            {filteredAdvertisers.slice(0, visibleAdvCount).map((adv, i) => (
              <div key={i} className="px-5 py-3 flex items-center justify-between hover:bg-ig-hover transition-colors">
                <span className="text-sm font-medium">{decodeString(adv.advertiser_name)}</span>
                <div className="flex gap-2 shrink-0 ml-4">
                  {adv.has_data_file_custom_audience && <span className="text-[10px] bg-ig-hover px-1.5 py-0.5 rounded border border-ig-border">File</span>}
                  {adv.has_remarketing_custom_audience && <span className="text-[10px] bg-ig-hover px-1.5 py-0.5 rounded border border-ig-border">Remarketing</span>}
                </div>
              </div>
            ))}
            {filteredAdvertisers.length > visibleAdvCount && (
              <button
                onClick={() => setVisibleAdvCount(prev => prev + 50)}
                className="w-full py-3 text-xs font-bold text-ig-link hover:bg-ig-hover transition-colors"
              >
                Show {Math.min(50, filteredAdvertisers.length - visibleAdvCount)} more advertisers...
              </button>
            )}
            {filteredAdvertisers.length === 0 && (
              <div className="p-10 text-center text-ig-text-secondary text-sm italic">No advertisers found.</div>
            )}
          </div>
        </section>
      </div>

      {/* Recent Ad History */}
      <section className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <h2 className="text-lg font-bold">Recent Ad History</h2>
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-ig-text-secondary" />
            <input
              type="text"
              placeholder="Search viewed or clicked ads..."
              value={adSearchQuery}
              onChange={(e) => {
                setAdSearchQuery(e.target.value);
                setVisibleAdsCount(12);
              }}
              className="w-full bg-ig-hover border border-ig-border rounded-lg py-2 pl-10 pr-4 text-sm focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredHistoryAds.slice(0, visibleAdsCount).map((ad, i) => {
            const titleLabel = ad.label_values?.find(l => l.label === 'Title')?.value;
            const urlLabel = ad.label_values?.find(l => l.label === 'URL')?.value;
            const ownerLabel = ad.label_values?.find(l => l.title === 'Owner');
            const username = ownerLabel?.dict?.[0]?.dict?.find(d => d.label === 'Username')?.value;
            const displayTitle = titleLabel || username || "Advertisement";

            return (
              <div key={i} className={`bg-ig-hover p-4 rounded-xl border flex flex-col justify-between h-32 hover:border-ig-text-secondary transition-colors cursor-pointer group ${ad.type === 'clicked' ? 'border-fuchsia-500/30' : 'border-ig-border'}`}>
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-semibold line-clamp-2 group-hover:text-ig-link transition-colors">{decodeString(displayTitle)}</p>
                    {ad.type === 'clicked' && <span className="text-[9px] bg-fuchsia-500/10 text-fuchsia-500 font-bold px-1.5 py-0.5 rounded border border-fuchsia-500/20 uppercase tracking-widest shrink-0">Clicked</span>}
                  </div>
                  <p className="text-[10px] text-ig-text-secondary mt-1">
                    {ad.timestamp ? new Date(ad.timestamp * 1000).toLocaleString() : 'Recent'}
                  </p>
                </div>
                {urlLabel && (
                  <a href={urlLabel} target="_blank" rel="noreferrer" className="text-[10px] text-ig-link font-bold uppercase tracking-wider">
                    View Ad
                  </a>
                )}
              </div>
            );
          })}
        </div>

        {filteredHistoryAds.length > visibleAdsCount && (
          <div className="flex justify-center mt-8">
            <button
              onClick={() => setVisibleAdsCount(prev => prev + 18)}
              className="flex items-center gap-2 px-6 py-2 bg-ig-bg border border-ig-border rounded-lg text-sm font-semibold hover:bg-ig-hover transition-colors"
            >
              <Plus className="w-4 h-4" />
              Show more ({filteredHistoryAds.length - visibleAdsCount} remaining)
            </button>
          </div>
        )}
      </section>
    </div>
  );
};

export default AdsActivity;
