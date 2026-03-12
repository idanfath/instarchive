import React, { useState, useEffect } from 'react';
import { fetchProfilesList } from '../utils/dataLoader';
import { useData } from '../context/DataContext';
import { ChevronDown, ChevronRight, User, Archive, Info } from 'lucide-react';

const ProfileSelector = () => {
  const [groups, setGroups] = useState([]);
  const [expandedGroups, setExpandedGroups] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const { changeProfile } = useData();

  useEffect(() => {
    const loadProfiles = async () => {
      try {
        const list = await fetchProfilesList();
        setGroups(list);
      } catch (err) {
        setError('Failed to load profiles list. Make sure the profiles directory is properly set up.');
      } finally {
        setLoading(false);
      }
    };
    loadProfiles();
  }, []);

  const toggleGroup = (username) => {
    setExpandedGroups(prev => ({
      ...prev,
      [username]: !prev[username]
    }));
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-ig-bg text-ig-text-primary">
        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-ig-link"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-ig-bg text-ig-text-primary flex-col p-4 text-center">
        <div className="text-red-500 mb-4 font-bold">{error}</div>
        <p className="text-sm text-ig-text-secondary max-w-md">
          Ensure you have the <code className="bg-ig-hover px-1 rounded">profiles</code> folder at the root and have run the build or dev script.
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-ig-bg flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8">
        <div className="text-center">
          <h2 className="text-3xl font-black text-ig-text-primary tracking-tight">
            Instagram Archive
          </h2>
          <p className="mt-2 text-sm text-ig-text-secondary">
            Select an account to view its historical data
          </p>
        </div>

        {groups.length === 0 ? (
          <div className="text-center text-ig-text-secondary p-12 border border-dashed border-ig-border rounded-3xl bg-ig-hover/10">
            No profiles found in the profiles directory.
          </div>
        ) : (
          <div className="mt-8 space-y-4">
            {groups.map((group) => {
              const hasMultiple = group.archives.length > 1;
              const isExpanded = expandedGroups[group.username];

              return (
                <div key={group.username} className="bg-ig-bg border border-ig-border rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition-shadow">
                  {/* Account Header / Card */}
                  <div
                    onClick={() => hasMultiple ? toggleGroup(group.username) : changeProfile(group.archives[0].folderName)}
                    className="flex items-center p-5 cursor-pointer hover:bg-ig-hover transition-colors group"
                  >
                    <div className="w-14 h-14 rounded-full bg-gradient-to-tr from-yellow-400 to-fuchsia-600 p-0.5 shrink-0">
                      <div className="w-full h-full rounded-full bg-ig-bg border-2 border-ig-bg flex items-center justify-center text-xl font-black uppercase text-ig-text-primary">
                        {group.name ? group.name.slice(0, 1) : group.username.slice(0, 1)}
                      </div>
                    </div>

                    <div className="ml-4 flex-1 min-w-0">
                      <span className="block text-base font-bold text-ig-text-primary truncate">
                        {group.name || group.username}
                      </span>
                      <span className="block text-xs text-ig-text-secondary font-medium tracking-widest">
                        @{group.username.toLowerCase()}
                      </span>
                    </div>

                    <div className="ml-2 text-ig-text-secondary opacity-40 group-hover:opacity-100 transition-opacity">
                      {hasMultiple ? (
                        isExpanded ? <ChevronDown className="w-5 h-5" /> : <ChevronRight className="w-5 h-5" />
                      ) : (
                        <ChevronRight className="w-5 h-5" />
                      )}
                    </div>
                  </div>

                  {/* Archives List (Dropdown) */}
                  {hasMultiple && isExpanded && (
                    <div className="bg-ig-hover/30 border-t border-ig-border py-2 animate-in slide-in-from-top-2 duration-200">
                      <p className="px-6 py-2 text-[10px] font-black text-ig-text-secondary uppercase tracking-[0.2em]">Available Archives</p>
                      {group.archives.map((archive) => (
                        <button
                          key={archive.folderName}
                          onClick={() => changeProfile(archive.folderName)}
                          className="w-full flex items-center gap-3 px-6 py-3 hover:bg-ig-hover hover:pl-8 transition-all text-sm text-ig-text-primary text-left border-l-2 border-transparent hover:border-ig-link group/archive"
                        >
                          <Archive className="w-4 h-4 text-ig-text-secondary group-hover/archive:text-ig-link transition-colors" />
                          <div className="flex flex-col">
                            <span className="font-bold">{archive.label}</span>
                            <span className="text-[10px] opacity-50 font-mono">dir: {archive.folderName}</span>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        <div className="mt-10 pt-6 border-t border-ig-border/50 flex flex-col items-center gap-1 text-center">
          <p className="text-[11px] font-medium text-ig-text-secondary">
            Don't see your new profile? <span className="text-ig-text-primary font-bold">Restart the app</span> or run <code className="bg-ig-hover px-1 rounded">./profiles/update-profiles.sh</code>
          </p>
          <p className="text-[10px] text-ig-text-secondary opacity-60">
            Then refresh this page in your browser.
          </p>
        </div>
      </div>
    </div>
  );
};

export default ProfileSelector;
