import React, { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { useTheme } from '../../context/ThemeContext';
import { useData } from '../../context/DataContext';
import { 
  Home, 
  MessageSquare, 
  Users, 
  Activity, 
  Search, 
  PieChart, 
  Settings, 
  Hash, 
  ShoppingBag,
  Menu,
  Moon,
  Sun,
  ShieldCheck,
  LogOut,
  Instagram
} from 'lucide-react';

const Sidebar = () => {
  const { isDarkMode, toggleTheme } = useTheme();
  const { changeProfile } = useData();
  const [showMore, setShowMore] = useState(false);

  const navItems = [
    { to: "/", icon: Home, label: "Profile" },
    { to: "/search", icon: Search, label: "Search" },
    { to: "/messages", icon: MessageSquare, label: "Messages" },
    { to: "/connections", icon: Users, label: "Connections" },
    { to: "/activity", icon: Activity, label: "Activity" },
    { to: "/ads", icon: ShoppingBag, label: "Ads & Topics" },
    { to: "/threads", icon: Hash, label: "Threads" },
    { to: "/insights", icon: PieChart, label: "Insights" },
    { to: "/security", icon: ShieldCheck, label: "Security" },
    { to: "/settings", icon: Settings, label: "Settings" },
  ];

  return (
    <div className="flex flex-col h-full border-r border-ig-border w-[244px] px-3 pt-2 pb-5 bg-ig-sidebar fixed left-0 top-0 z-50">
      <div className="px-3 pt-6 pb-9">
        <h1 className="text-xl font-bold tracking-tight">Instagram Archive</h1>
      </div>
      
      <nav className="flex-1">
        <ul className="space-y-1">
          {navItems.map((item) => (
            <li key={item.to}>
              <NavLink
                to={item.to}
                className={({ isActive }) => 
                  `flex items-center gap-4 px-3 py-3 rounded-lg hover:bg-ig-hover transition-colors group ${
                    isActive ? "font-bold text-ig-text-primary bg-ig-hover/40" : "text-ig-text-primary"
                  }`
                }
              >
                <item.icon className={`w-6 h-6 group-hover:scale-105 transition-transform ${item.to === window.location.pathname ? 'stroke-[2.5px]' : 'stroke-[2px]'}`} />
                <span className="text-base hidden xl:inline">{item.label}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      <div className="mt-auto relative">
        {showMore && (
          <div className="absolute bottom-full left-0 w-full mb-2 bg-ig-bg rounded-xl shadow-2xl border border-ig-border overflow-hidden z-50 py-2">
            <button 
              onClick={() => {
                toggleTheme();
                setShowMore(false);
              }}
              className="w-full flex items-center gap-3 px-4 py-3 hover:bg-ig-hover transition-colors text-sm"
            >
              {isDarkMode ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
              <span>Switch appearance</span>
            </button>
            <div className="h-[1px] bg-ig-border mx-4 my-1" />
            <NavLink 
              to="/settings" 
              onClick={() => setShowMore(false)}
              className="w-full flex items-center gap-3 px-4 py-3 hover:bg-ig-hover transition-colors text-sm"
            >
              <Settings className="w-5 h-5" />
              <span>Settings</span>
            </NavLink>
            <div className="h-[1px] bg-ig-border mx-4 my-1" />
            <button 
              onClick={() => {
                changeProfile(null);
                setShowMore(false);
              }}
              className="w-full flex items-center gap-3 px-4 py-3 hover:bg-ig-hover transition-colors text-sm text-red-500"
            >
              <LogOut className="w-5 h-5" />
              <span>Change Profile</span>
            </button>
          </div>
        )}
        <button 
          onClick={() => setShowMore(!showMore)}
          className={`flex items-center gap-4 px-3 py-3 w-full rounded-lg hover:bg-ig-hover transition-colors ${showMore ? 'bg-ig-hover' : ''}`}
        >
          <Menu className="w-6 h-6" />
          <span className="text-base hidden xl:inline">More</span>
        </button>
      </div>
    </div>
  );
};

export default Sidebar;
