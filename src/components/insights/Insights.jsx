import React, { useState, useEffect, useMemo } from 'react';
import { fetchData, decodeString } from '../../utils/dataLoader';
import { BarChart3, Users, MousePointer2, Award, TrendingUp, Calendar, MapPin, Globe, User, AlertCircle } from 'lucide-react';

const Insights = () => {
  const [insights, setInsights] = useState({
    audience: null,
    interactions: null,
    reach: null,
    professional: null,
    monetization: null,
    loading: true
  });

  useEffect(() => {
    const loadInsights = async () => {
      const [audience, interactions, reach, professional, monetization] = await Promise.all([
        fetchData('logged_information/past_instagram_insights/audience_insights.json'),
        fetchData('logged_information/past_instagram_insights/content_interactions.json'),
        fetchData('logged_information/past_instagram_insights/profiles_reached.json'),
        fetchData('personal_information/personal_information/professional_information.json'),
        fetchData('your_instagram_activity/monetization/eligibility.json')
      ]);

      setInsights({
        audience: audience?.organic_insights_audience?.[0]?.string_map_data || null,
        interactions: interactions?.organic_insights_interactions?.[0]?.string_map_data || null,
        reach: reach?.organic_insights_reach?.[0]?.string_map_data || null,
        professional: professional?.profile_business?.[0]?.string_map_data || null,
        monetization: monetization?.monetization_eligibility?.[0]?.string_map_data || null,
        loading: false
      });
    };
    loadInsights();
  }, []);

  const parseLocationData = (str) => {
    if (!str) return [];
    return str.split(', ').map(item => {
      const [name, value] = item.split(': ');
      return { name, percentage: parseFloat(value) || 0, displayValue: value };
    });
  };

  const topCities = useMemo(() => parseLocationData(insights.audience?.["Follower Percentage by City"]?.value), [insights.audience]);
  const topCountries = useMemo(() => parseLocationData(insights.audience?.["Follower Percentage by Country"]?.value), [insights.audience]);

  if (insights.loading) return <div className="p-10 text-center">Loading insights...</div>;

  const hasInsights = insights.reach || insights.interactions || insights.audience;

  const renderStatCard = (title, valueObj, deltaStrObj, Icon, colorClass) => {
    const value = valueObj?.value || "N/A";
    const deltaStr = deltaStrObj?.value;
    const [delta, comparisonDate] = deltaStr ? deltaStr.split(' vs ') : [null, null];
    const isPositive = delta?.startsWith('+');
    const isNegative = delta?.startsWith('-');

    return (
      <div className="bg-ig-bg border border-ig-border rounded-xl p-6 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <Icon className={`w-6 h-6 ${colorClass}`} />
          {delta && (
            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-0.5 ${isPositive ? 'bg-green-500/10 text-green-500' :
              isNegative ? 'bg-red-500/10 text-red-500' : 'bg-ig-hover text-ig-text-secondary'
              }`}>
              {isPositive && <TrendingUp className="w-2.5 h-3" />}
              {delta}
            </span>
          )}
        </div>
        <p className="text-sm text-ig-text-secondary font-medium mb-1">{title}</p>
        <div className="flex flex-col">
          <h3 className={`text-2xl font-bold ${value === "N/A" ? 'text-ig-text-secondary opacity-50' : ''}`}>{value}</h3>
          {comparisonDate && (
            <span className="text-[10px] text-ig-text-secondary mt-1 bg-ig-hover px-1.5 py-0.5 rounded w-fit border border-ig-border/50">
              vs {comparisonDate}
            </span>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-[1000px] mx-auto pb-20 space-y-10">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-ig-border pb-6">
        <div>
          <h1 className="text-2xl font-bold mb-2">Insights & Analytics</h1>
          <p className="text-ig-text-secondary">Historical data summary from your Instagram archive.</p>
        </div>
        {insights.reach?.["Date Range"] && (
          <div className="flex items-center gap-2 text-sm font-semibold bg-ig-hover px-4 py-2 rounded-lg border border-ig-border">
            <Calendar className="w-4 h-4 text-ig-link" />
            {insights.reach["Date Range"].value}
          </div>
        )}
      </header>

      {!hasInsights && (
        <div className="bg-ig-hover/50 border border-dashed border-ig-border rounded-xl p-8 flex flex-col items-center text-center space-y-3">
          <AlertCircle className="w-10 h-10 text-ig-text-secondary opacity-60" />
          <h3 className="font-bold">Historical Insights Not Available</h3>
          <p className="text-sm text-ig-text-secondary max-w-[500px]">
            We couldn't find detailed historical insights (reach, interactions, audience data) in this archive profile.
            This data is usually located in the <code className="text-[10px] bg-ig-bg px-1 py-0.5 rounded">logged_information/past_instagram_insights</code> folder.
          </p>
        </div>
      )}

      {/* Main Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {renderStatCard(
          "Accounts Reached",
          insights.reach?.["Accounts Reached"],
          insights.reach?.["Accounts Reached Delta"],
          TrendingUp,
          "text-ig-link"
        )}
        {renderStatCard(
          "Content Interactions",
          insights.interactions?.["Content Interactions"],
          insights.interactions?.["Content Interactions Delta"],
          MousePointer2,
          "text-fuchsia-500"
        )}
        {renderStatCard(
          "Total Followers",
          insights.audience?.["Followers"],
          insights.audience?.["Followers Delta"],
          Users,
          "text-orange-500"
        )}
        {renderStatCard(
          "Profile Visits",
          insights.reach?.["Profile visits"],
          insights.reach?.["Profile Visits Delta"],
          User,
          "text-emerald-500"
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
        {/* Interaction Breakdown */}
        <section className="space-y-4">
          <h2 className="text-lg font-bold flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-fuchsia-500" />
            Interactions Breakdown
          </h2>
          <div className="bg-ig-bg border border-ig-border rounded-xl divide-y divide-ig-border overflow-hidden">
            {[
              { label: 'Story Interactions', key: 'Story Interactions' },
              { label: 'Story Replies', key: 'Story Replies' },
              { label: 'Reels Likes', key: 'Reels Likes' },
              { label: 'Post Interactions', key: 'Post Interactions' },
              { label: 'Live Video Interactions', key: 'Live Video Interactions' }
            ].map((item, i) => (
              <div key={i} className="px-6 py-4 flex justify-between items-center hover:bg-ig-hover/50 transition-colors">
                <span className="text-sm font-medium">{item.label}</span>
                <span className={`text-sm font-bold ${!insights.interactions?.[item.key] ? 'text-ig-text-secondary opacity-50' : ''}`}>
                  {insights.interactions?.[item.key]?.value || "N/A"}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* Audience Demographics */}
        <section className="space-y-4">
          <h2 className="text-lg font-bold flex items-center gap-2">
            <Globe className="w-5 h-5 text-orange-500" />
            Audience Demographics
          </h2>
          <div className="bg-ig-bg border border-ig-border rounded-xl p-6 space-y-8">
            {/* Top Cities Visual */}
            <div>
              <p className="text-xs text-ig-text-secondary uppercase font-bold tracking-wider mb-4">Top Cities</p>
              <div className="space-y-4">
                {topCities.length > 0 ? topCities.map((city, i) => (
                  <div key={i} className="space-y-1.5">
                    <div className="flex justify-between text-xs font-medium">
                      <span>{city.name}</span>
                      <span className="text-ig-text-secondary">{city.displayValue}</span>
                    </div>
                    <div className="h-2 w-full bg-ig-hover rounded-full overflow-hidden">
                      <div
                        className="h-full bg-blue-500 rounded-full"
                        style={{ width: `${city.percentage}%` }}
                      ></div>
                    </div>
                  </div>
                )) : <p className="text-sm text-ig-text-secondary italic">No city data available</p>}
              </div>
            </div>

            {/* Gender Distribution */}
            <div>
              <p className="text-xs text-ig-text-secondary uppercase font-bold tracking-wider mb-4">Gender Distribution</p>
              {insights.audience?.["Total Follower Percentage for Men"] ? (
                <>
                  <div className="flex items-center gap-4 mb-2">
                    <div className="flex-1 h-8 flex rounded-lg overflow-hidden bg-ig-hover">
                      <div
                        className="h-full bg-blue-500 flex items-center justify-center text-[10px] font-bold text-white transition-all"
                        style={{ width: insights.audience?.["Total Follower Percentage for Men"]?.value || "0%" }}
                      >
                        {insights.audience?.["Total Follower Percentage for Men"]?.value}
                      </div>
                      <div
                        className="h-full bg-fuchsia-500 flex items-center justify-center text-[10px] font-bold text-white transition-all"
                        style={{ width: insights.audience?.["Total Follower Percentage for Women"]?.value || "0%" }}
                      >
                        {insights.audience?.["Total Follower Percentage for Women"]?.value}
                      </div>
                    </div>
                  </div>
                  <div className="flex justify-between text-[10px] uppercase font-bold text-ig-text-secondary px-1">
                    <span className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-blue-500"></div> Men</span>
                    <span className="flex items-center gap-1">Women <div className="w-2 h-2 rounded-full bg-fuchsia-500"></div></span>
                  </div>
                </>
              ) : (
                <p className="text-sm text-ig-text-secondary italic">No gender data available</p>
              )}
            </div>
          </div>
        </section>

        {/* Weekly Activity */}
        <section className="md:col-span-2 space-y-4">
          <h2 className="text-lg font-bold flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-emerald-500" />
            Follower Activity by Day
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-4">
            {[
              "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"
            ].map((day, i) => (
              <div key={i} className="bg-ig-bg border border-ig-border rounded-xl p-4 text-center group hover:border-ig-link transition-colors">
                <p className="text-xs text-ig-text-secondary font-bold mb-2 group-hover:text-ig-link">{day.slice(0, 3)}</p>
                <p className={`text-lg font-bold ${!insights.audience?.[`${day} Follower Activity`] ? 'text-ig-text-secondary opacity-50' : ''}`}>
                  {insights.audience?.[`${day} Follower Activity`]?.value || "N/A"}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Reach & Engagement */}
        <section className="space-y-4">
          <h2 className="text-lg font-bold">Engagement Insights</h2>
          <div className="bg-ig-bg border border-ig-border rounded-xl p-6 space-y-4">
            <div className="flex justify-between items-center">
              <span className="text-sm text-ig-text-secondary">Impressions</span>
              <span className={`text-sm font-bold ${!insights.reach?.["Impressions"] ? 'text-ig-text-secondary opacity-50' : ''}`}>
                {insights.reach?.["Impressions"]?.value || "N/A"}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-ig-text-secondary">Accounts Engaged</span>
              <span className={`text-sm font-bold ${!insights.interactions?.["Accounts engaged"] ? 'text-ig-text-secondary opacity-50' : ''}`}>
                {insights.interactions?.["Accounts engaged"]?.value || "N/A"}
              </span>
            </div>
            {insights.reach?.["Non-Followers Delta"] && (
              <div className="pt-4 border-t border-ig-border">
                <p className="text-xs text-ig-text-secondary italic">
                  {insights.reach?.["Non-Followers Delta"]?.value}
                </p>
              </div>
            )}
          </div>
        </section>

        {/* Monetization & Professional */}
        <section className="space-y-4">
          <h2 className="text-lg font-bold flex items-center gap-2">
            <Award className="w-5 h-5 text-yellow-500" />
            Eligibility & Professional
          </h2>
          <div className="bg-ig-bg border border-ig-border rounded-xl p-6 space-y-4">
            <div className="flex justify-between items-center">
              <span className="text-sm text-ig-text-secondary">Status</span>
              <span className={`text-sm font-bold ${insights.monetization?.["Decision"]?.value === 'Eligible' ? 'text-green-500' : 'text-ig-text-secondary'}`}>
                {insights.monetization?.["Decision"]?.value || "Unknown"}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-ig-text-secondary">Product</span>
              <span className="text-sm font-bold">{insights.monetization?.["Product Name"]?.value || "N/A"}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-ig-text-secondary">Category</span>
              <span className="text-sm font-bold">{insights.professional?.["Category Name"]?.value || "N/A"}</span>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};

export default Insights;

