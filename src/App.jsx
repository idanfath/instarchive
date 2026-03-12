import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/layout/Layout';
import { useData } from './context/DataContext';

import ProfileHeader from './components/profile/ProfileHeader';
import GlobalSearch from './components/search/GlobalSearch';
import ConversationList from './components/messages/ConversationList';
import ConnectionList from './components/connections/ConnectionList';
import ActivityViewer from './components/activity/ActivityViewer';
import AdsActivity from './components/ads/AdsActivity';
import ThreadsOverview from './components/threads/ThreadsOverview';
import SettingsViewer from './components/settings/SettingsViewer';
import SecurityInfo from './components/security/SecurityInfo';
import Insights from './components/insights/Insights';
import ProfileSelector from './components/ProfileSelector';

function App() {
  const { activeProfile } = useData();

  if (!activeProfile) {
    return <ProfileSelector />;
  }

  return (
    <Router>
      <Routes>
        <Route path="/" element={<Layout />}>
          <Route index element={<ProfileHeader />} />
          <Route path="search" element={<GlobalSearch />} />
          <Route path="messages" element={<ConversationList />} />
          <Route path="connections" element={<ConnectionList />} />
          <Route path="activity" element={<ActivityViewer />} />
          <Route path="ads" element={<AdsActivity />} />
          <Route path="threads" element={<ThreadsOverview />} />
          <Route path="insights" element={<Insights />} />
          <Route path="settings" element={<SettingsViewer />} />
          <Route path="security" element={<SecurityInfo />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </Router>
  );
}

export default App;
