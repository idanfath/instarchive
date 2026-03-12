import React, { useState, useEffect } from 'react';
import { fetchData, decodeString } from '../../utils/dataLoader';
import {
  User,
  Shield,
  Bell,
  Search,
  ExternalLink,
  Info,
  ChevronRight,
  MapPin,
  Globe,
  Lock,
  MessageCircle,
  Link as LinkIcon,
  Clock,
  CheckCircle2,
  Send
} from 'lucide-react';

const SettingsViewer = () => {
  const [activeSection, setActiveSection] = useState('account');
  const [data, setData] = useState({
    profile: null,
    adPreferences: null,
    offMeta: [],
    notifications: [],
    privacy: null,
    linkHistory: [],
    crossApp: null,
    consents: null,
    loading: true
  });

  useEffect(() => {
    const loadSettingsData = async () => {
      const [profile, adPreferences, offMeta, notifications, privacy, linkHistory, crossApp, consents] = await Promise.all([
        fetchData('personal_information/personal_information/personal_information.json'),
        fetchData('ads_information/instagram_ads_and_businesses/ad_preferences.json'),
        fetchData('apps_and_websites_off_of_instagram/apps_and_websites/your_activity_off_meta_technologies.json'),
        fetchData('preferences/settings/notification_preferences.json'),
        fetchData('preferences/settings/comments_allowed_from.json'),
        fetchData('logged_information/link_history/link_history.json'),
        fetchData('preferences/settings/use_cross-app_messaging.json'),
        fetchData('preferences/settings/consents.json')
      ]);

      setData({
        profile: profile?.profile_user?.[0]?.string_map_data || null,
        adPreferences: adPreferences?.ad_preferences || [],
        offMeta: offMeta?.apps_and_websites_off_meta_activity || [],
        notifications: notifications?.settings_notification_preferences || [],
        privacy: privacy?.settings_allow_comments_from?.[0]?.string_map_data || null,
        linkHistory: linkHistory || [],
        crossApp: crossApp?.settings_upgraded_to_cross_app_messaging?.[0]?.string_map_data || null,
        consents: consents || null,
        loading: false
      });
    };
    loadSettingsData();
  }, []);

  if (data.loading) return <div className="p-10 text-center text-ig-text-secondary">Loading settings...</div>;

  const menuItems = [
    { id: 'account', label: 'Personal Details', icon: User },
    { id: 'privacy', label: 'Privacy & Controls', icon: Lock },
    { id: 'messaging', label: 'Messaging', icon: Send },
    { id: 'off-meta', label: 'Off-Meta Activity', icon: ExternalLink },
    { id: 'history', label: 'Browser History', icon: Clock },
    // { id: 'ad-prefs', label: 'Ad Preferences', icon: Info },
    { id: 'notifications', label: 'Notifications', icon: Bell },
    { id: 'consents', label: 'Consents', icon: CheckCircle2 },
  ];

  return (
    <div className="max-w-[1000px] mx-auto min-h-[600px] flex border border-ig-border rounded-xl overflow-hidden bg-ig-bg">
      {/* Sidebar Menu */}
      <div className="w-[280px] border-r border-ig-border bg-ig-hover/30 flex flex-col shrink-0">
        <div className="p-6 border-b border-ig-border">
          <h1 className="text-xl font-bold">Settings</h1>
        </div>
        <nav className="flex-1 py-2 overflow-y-auto">
          {menuItems.map(item => (
            <button
              key={item.id}
              onClick={() => setActiveSection(item.id)}
              className={`w-full flex items-center gap-3 px-6 py-4 transition-colors relative ${activeSection === item.id
                  ? 'bg-ig-hover font-bold text-ig-text-primary'
                  : 'text-ig-text-secondary hover:bg-ig-hover/50'
                }`}
            >
              {activeSection === item.id && <div className="absolute left-0 top-0 bottom-0 w-[2px] bg-ig-text-primary" />}
              <item.icon className={`w-5 h-5 ${activeSection === item.id ? 'text-ig-text-primary' : 'text-ig-text-secondary'}`} />
              <span className="text-sm">{item.label}</span>
            </button>
          ))}
        </nav>
      </div>

      {/* Content Area */}
      <div className="flex-1 overflow-y-auto max-h-[800px] bg-ig-bg">
        <div className="p-8">
          {activeSection === 'account' && (
            <div className="space-y-8">
              <header>
                <h2 className="text-2xl font-bold mb-2 text-ig-text-primary">Personal Details</h2>
                <p className="text-sm text-ig-text-secondary">Official contact and identity information.</p>
              </header>
              <div className="bg-ig-hover/20 border border-ig-border rounded-xl divide-y divide-ig-border">
                {Object.entries(data.profile || {}).map(([key, item]) => (
                  <div key={key} className="px-6 py-4 flex justify-between items-center hover:bg-ig-hover/30 transition-colors">
                    <span className="text-sm font-medium text-ig-text-secondary">{key}</span>
                    <span className="text-sm font-bold text-ig-text-primary">{decodeString(item.value) || '—'}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeSection === 'privacy' && (
            <div className="space-y-8">
              <header>
                <h2 className="text-2xl font-bold mb-2 text-ig-text-primary">Privacy & Controls</h2>
                <p className="text-sm text-ig-text-secondary">Manage how you interact with others on Instagram.</p>
              </header>
              <div className="bg-ig-bg border border-ig-border rounded-xl p-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <MessageCircle className="w-5 h-5 text-ig-text-primary" />
                    <div>
                      <p className="text-sm font-bold text-ig-text-primary">Comments Allowed From</p>
                      <p className="text-xs text-ig-text-secondary">Control who can comment on your posts.</p>
                    </div>
                  </div>
                  <span className="text-sm font-bold text-ig-link">{data.privacy?.["Comments Allowed From"]?.value || 'Everyone'}</span>
                </div>
              </div>
            </div>
          )}

          {activeSection === 'messaging' && (
            <div className="space-y-8">
              <header>
                <h2 className="text-2xl font-bold mb-2 text-ig-text-primary">Messaging</h2>
                <p className="text-sm text-ig-text-secondary">Connected messaging services and cross-app features.</p>
              </header>
              <div className="bg-ig-hover/20 border border-ig-border rounded-xl p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-bold text-ig-text-primary">Cross-App Messaging</p>
                    <p className="text-xs text-ig-text-secondary mb-2">Connect with people across Meta apps.</p>
                    <p className="text-[10px] text-ig-text-secondary">
                      Upgraded on {new Date(data.crossApp?.["Time Upgraded"]?.timestamp * 1000).toLocaleDateString()}
                    </p>
                  </div>
                  <span className="bg-green-500/10 text-green-500 text-[10px] font-bold px-2 py-1 rounded-full border border-green-500/20">
                    {data.crossApp?.["Upgraded To Cross-App Messaging"]?.value === "True" ? "ENABLED" : "DISABLED"}
                  </span>
                </div>
              </div>
            </div>
          )}

          {activeSection === 'history' && (
            <div className="space-y-8">
              <header>
                <h2 className="text-2xl font-bold mb-2 text-ig-text-primary">Browser History</h2>
                <p className="text-sm text-ig-text-secondary">A record of links you've visited through the Instagram browser.</p>
              </header>
              <div className="space-y-3">
                {data.linkHistory.slice(0, 50).map((link, i) => {
                  const title = link.label_values?.find(l => l.label === 'Title of website page you visited')?.value;
                  const url = link.label_values?.find(l => l.label === 'Website link you visited')?.value;
                  return (
                    <div key={i} className="px-6 py-4 bg-ig-hover/20 border border-ig-border rounded-xl hover:border-ig-text-secondary transition-colors">
                      <p className="text-sm font-bold truncate text-ig-text-primary">{decodeString(title) || 'External Link'}</p>
                      <p className="text-xs text-ig-link truncate mb-2">{url}</p>
                      <p className="text-[10px] text-ig-text-secondary uppercase font-bold tracking-wider">
                        Visited on {new Date(link.timestamp * 1000).toLocaleString()}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeSection === 'off-meta' && (
            <div className="space-y-8">
              <header>
                <h2 className="text-2xl font-bold mb-2 text-ig-text-primary">Off-Meta Activity</h2>
                <p className="text-sm text-ig-text-secondary">Activity shared with Meta by other apps and websites.</p>
              </header>
              <div className="space-y-3">
                {data.offMeta.slice(0, 50).map((app, i) => (
                  <div key={i} className="px-6 py-4 bg-ig-hover/20 border border-ig-border rounded-xl flex items-center justify-between hover:border-ig-text-secondary transition-colors">
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 rounded-lg bg-ig-hover flex items-center justify-center border border-ig-border shrink-0">
                        <Globe className="w-5 h-5 text-ig-text-secondary" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-bold truncate text-ig-text-primary">{decodeString(app.name)}</p>
                        <p className="text-xs text-ig-text-secondary">{app.events?.length || 0} interaction events</p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-ig-text-secondary shrink-0" />
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeSection === 'ad-prefs' && (
            <div className="space-y-8">
              <header>
                <h2 className="text-2xl font-bold mb-2 text-ig-text-primary">Ad Preferences</h2>
                <p className="text-sm text-ig-text-secondary">Your ad personalization settings.</p>
              </header>
              <div className="bg-ig-bg border border-ig-border rounded-xl divide-y divide-ig-border">
                {data.adPreferences && Object.entries(data.adPreferences).map(([key, value], i) => (
                  <div key={i} className="px-6 py-4 flex items-center justify-between hover:bg-ig-hover/50 transition-colors">
                    <p className="text-sm font-medium text-ig-text-primary capitalize">{key.replace(/_/g, ' ')}</p>
                    <span className="text-sm font-bold text-ig-text-secondary">{String(value)}</span>
                  </div>
                ))}
                {!data.adPreferences && (
                  <div className="p-10 text-center text-ig-text-secondary italic">No ad preferences found.</div>
                )}
              </div>
            </div>
          )}

          {activeSection === 'notifications' && (
            <div className="space-y-8">
              <header>
                <h2 className="text-2xl font-bold mb-2 text-ig-text-primary">Notifications</h2>
                <p className="text-sm text-ig-text-secondary">Historical alert preferences for different channels.</p>
              </header>
              <div className="bg-ig-bg border border-ig-border rounded-xl divide-y divide-ig-border overflow-hidden">
                {data.notifications.length > 0 ? data.notifications.map((notif, i) => (
                  <div key={i} className="px-6 py-4 flex justify-between items-center hover:bg-ig-hover/30 transition-colors">
                    <div>
                      <p className="text-sm font-bold text-ig-text-primary">{notif.string_map_data?.Type?.value.replace(/_/g, ' ')}</p>
                      <p className="text-[10px] text-ig-text-secondary uppercase font-bold tracking-wider">{notif.string_map_data?.Channel?.value}</p>
                    </div>
                    <span className={`text-[10px] font-bold px-2 py-1 rounded border ${notif.string_map_data?.Value?.value === 'OFF'
                        ? 'border-ig-border text-ig-text-secondary'
                        : 'border-ig-link text-ig-link'
                      }`}>
                      {notif.string_map_data?.Value?.value}
                    </span>
                  </div>
                )) : (
                  <div className="p-10 text-center text-ig-text-secondary">No notification preferences found.</div>
                )}
              </div>
            </div>
          )}

          {activeSection === 'consents' && (
            <div className="space-y-8">
              <header>
                <h2 className="text-2xl font-bold mb-2 text-ig-text-primary">Consents</h2>
                <p className="text-sm text-ig-text-secondary">Legal and data processing permissions you've provided.</p>
              </header>
              <div className="bg-ig-bg border border-ig-border rounded-xl p-6 space-y-6">
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 rounded-full bg-green-500/10 flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-6 h-6 text-green-500" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-ig-text-primary mb-1">
                      {data.consents?.label_values?.[0]?.label}
                    </p>
                    <p className="text-sm text-green-500 font-bold mb-4">
                      {data.consents?.label_values?.[0]?.value}
                    </p>
                    <p className="text-xs text-ig-text-secondary leading-relaxed">
                      Updated on {new Date(data.consents?.label_values?.find(l => l.label === 'Update time')?.timestamp_value * 1000).toLocaleString()}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default SettingsViewer;
