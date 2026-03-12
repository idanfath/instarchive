import React, { useState, useEffect, useMemo } from 'react';
import { fetchData, decodeString } from '../../utils/dataLoader';
import {
  Shield,
  MapPin,
  Smartphone,
  UserPlus,
  Lock,
  Key,
  Eye,
  EyeOff,
  ToggleLeft,
  LogIn,
  Plus,
  Navigation,
  Globe,
  Camera,
  User,
  History,
  Info,
  Phone,
  CreditCard,
  Hash,
  Clock,
  CheckCircle2
} from 'lucide-react';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import L from 'leaflet';

// Fix for Leaflet default icon issues in React
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
});

const SecurityInfo = () => {
  const [security, setSecurity] = useState({
    login: null,
    signup: null,
    camera: [],
    devices: [],
    passwordChanges: [],
    privacyHistory: [],
    statusHistory: [],
    loginHistory: [],
    locations: [],
    autofill: null,
    phoneNumbers: [],
    primaryLocation: null,
    profileChanges: [],
    profileInsights: [],
    loading: true
  });

  const [visibleLogins, setVisibleLogins] = useState(24);

  useEffect(() => {
    const loadSecurity = async () => {
      const [
        login, signup, camera, password, privacy,
        status, history, locations, autofill,
        devices, phoneNumbers, primaryLocation,
        profileChanges, profileInsights
      ] = await Promise.all([
        fetchData('security_and_login_information/login_and_profile_creation/last_known_location.json'),
        fetchData('security_and_login_information/login_and_profile_creation/signup_details.json'),
        fetchData('personal_information/device_information/camera_information.json'),
        fetchData('security_and_login_information/login_and_profile_creation/password_change_activity.json'),
        fetchData('security_and_login_information/login_and_profile_creation/profile_privacy_changes.json'),
        fetchData('security_and_login_information/login_and_profile_creation/profile_status_changes.json'),
        fetchData('security_and_login_information/login_and_profile_creation/login_activity.json'),
        fetchData('personal_information/information_about_you/locations_of_interest.json'),
        fetchData('personal_information/autofill_information/autofill_information.json'),
        fetchData('personal_information/device_information/devices.json'),
        fetchData('personal_information/information_about_you/possible_phone_numbers.json'),
        fetchData('personal_information/information_about_you/profile_based_in.json'),
        fetchData('personal_information/personal_information/profile_changes.json'),
        fetchData('personal_information/personal_information/instagram_profile_information.json')
      ]);

      setSecurity({
        login: login || {},
        signup: signup?.account_history_registration_info?.[0]?.string_map_data || {},
        camera: camera || [],
        passwordChanges: (password?.account_history_password_change_history || []).sort((a, b) => (b.string_map_data?.Time?.timestamp || 0) - (a.string_map_data?.Time?.timestamp || 0)),
        privacyHistory: (privacy?.account_history_account_privacy_history || []).sort((a, b) => (b.string_list_data?.[0]?.timestamp || 0) - (a.string_list_data?.[0]?.timestamp || 0)),
        statusHistory: (status?.account_history_account_active_status_changes || []).sort((a, b) => (b.string_map_data?.Time?.timestamp || 0) - (a.string_map_data?.Time?.timestamp || 0)),
        loginHistory: (history?.account_history_login_history || []).sort((a, b) => new Date(b.title) - new Date(a.title)),
        locations: locations?.label_values?.find(l => l.label === 'Locations of interest')?.vec || [],
        autofill: autofill?.ig_autofill_data || null,
        devices: (devices?.devices_devices || []).sort((a, b) => (b.string_map_data?.["Last Login"]?.timestamp || 0) - (a.string_map_data?.["Last Login"]?.timestamp || 0)),
        phoneNumbers: phoneNumbers?.inferred_data_inferred_phone_numbers || [],
        primaryLocation: primaryLocation?.inferred_data_primary_location?.[0]?.string_map_data || null,
        profileChanges: (profileChanges?.profile_profile_change || []).sort((a, b) => (b.string_map_data?.["Change Date"]?.timestamp || 0) - (a.string_map_data?.["Change Date"]?.timestamp || 0)),
        profileInsights: profileInsights?.profile_account_insights || [],
        loading: false
      });
    };
    loadSecurity();
  }, []);

  const loginToShow = useMemo(() => {
    return security.loginHistory.slice(0, visibleLogins);
  }, [security.loginHistory, visibleLogins]);

  const truncateIp = (ip = '') => (ip.length > 13 ? `${ip.slice(0, 13)}...` : ip);

  const copyText = async (text) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // ignore clipboard errors
    }
  };

  if (security.loading) return <div className="p-10 text-center text-ig-text-secondary font-bold animate-pulse">Scanning Security Parameters...</div>;

  const locationData = security.login?.account_history_imprecise_last_known_location?.[0]?.string_map_data;
  const lat = parseFloat(locationData?.["Precise Latitude"]?.value);
  const lng = parseFloat(locationData?.["Precise Longitude"]?.value);
  const gpsTime = locationData?.["GPS Time Uploaded"]?.timestamp;

  const DetailItem = ({ label, value, icon: Icon, color = "text-ig-text-primary" }) => (
    <div className="flex items-center gap-3 p-3 bg-ig-hover/20 border border-ig-border rounded-lg group hover:border-ig-link transition-colors shadow-sm">
      <div className="w-8 h-8 rounded-full bg-ig-hover flex items-center justify-center shrink-0 shadow-inner">
        <Icon className="w-4 h-4 opacity-70 group-hover:text-ig-link transition-colors" />
      </div>
      <div className="min-w-0">
        <p className="text-[9px] uppercase font-black text-ig-text-secondary tracking-widest mb-0.5">{label}</p>
        <p className={`text-sm font-bold truncate ${color}`}>{decodeString(value) || '—'}</p>
      </div>
    </div>
  );

  return (
    <div className="max-w-[1200px] mx-auto pb-20 space-y-10">
      <header className="text-center sm:text-left border-b border-ig-border pb-6 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black mb-2 tracking-tight">Security & Account Footprint</h1>
          <p className="text-ig-text-secondary text-sm font-medium">Deep inspection of your digital identity, locations, and hardware history.</p>
        </div>
        <div className="flex gap-2">
          {security.primaryLocation && (
            <div className="px-4 py-2 bg-ig-link/10 border border-ig-link/20 rounded-full flex items-center gap-2">
              <Globe className="w-3.5 h-3.5 text-ig-link" />
              <span className="text-[10px] font-black text-ig-link uppercase tracking-widest">Base: {decodeString(security.primaryLocation["City Name"]?.value)}</span>
            </div>
          )}
        </div>
      </header>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">

        {/* LEFT COLUMN: Map & Locations */}
        <div className="xl:col-span-2 space-y-8">
          {(lat && lng) && (
            <section className="bg-ig-bg border border-ig-border rounded-3xl overflow-hidden shadow-sm">
              <div className="p-6 border-b border-ig-border flex items-center justify-between bg-ig-hover/10">
                <div className="flex items-center gap-3">
                  <MapPin className="w-5 h-5 text-red-500" />
                  <h2 className="text-xl font-black tracking-tight">Last Known Position</h2>
                </div>
                <span className="text-[10px] text-ig-text-secondary uppercase font-bold tracking-widest bg-ig-hover border border-ig-border px-3 py-1 rounded-full shadow-inner">
                  GPS: {new Date(gpsTime * 1000).toLocaleString()}
                </span>
              </div>
              <div className="h-[400px] w-full relative z-0">
                <MapContainer center={[lat, lng]} zoom={13} scrollWheelZoom={false} style={{ height: '100%', width: '100%' }}>
                  <TileLayer
                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                  />
                  <Marker position={[lat, lng]}>
                    <Popup>
                      <div className="text-xs">
                        <p className="font-bold mb-1 text-ig-text-primary">Last Recorded Point</p>
                        <p className="text-ig-text-secondary">{lat.toFixed(4)}, {lng.toFixed(4)}</p>
                      </div>
                    </Popup>
                  </Marker>
                </MapContainer>
              </div>
              <div className="p-4 bg-ig-hover/30 flex items-center justify-between px-6 border-t border-ig-border">
                <div className="flex gap-10">
                  <div>
                    <p className="text-[9px] uppercase text-ig-text-secondary font-black tracking-widest mb-0.5">Latitude</p>
                    <p className="text-xs font-mono font-bold text-ig-text-primary">{lat}</p>
                  </div>
                  <div>
                    <p className="text-[9px] uppercase text-ig-text-secondary font-black tracking-widest mb-0.5">Longitude</p>
                    <p className="text-xs font-mono font-bold text-ig-text-primary">{lng}</p>
                  </div>
                </div>
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${lat},${lng}`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-2 px-5 py-2 bg-ig-bg border border-ig-border rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-ig-link hover:text-white hover:border-ig-link transition-all"
                >
                  <Navigation className="w-3.5 h-3.5" />
                  Satellite View
                </a>
              </div>
            </section>
          )}

          {/* LOCATIONS OF INTEREST */}
          {security.locations.length > 0 && (
            <section className="bg-ig-bg border border-ig-border rounded-3xl p-8 shadow-sm">
              <div className="flex items-center justify-between mb-8 pb-4 border-b border-ig-border">
                <div className="flex items-center gap-3">
                  <Globe className="w-6 h-6 text-ig-link" />
                  <h2 className="text-xl font-black tracking-tight text-ig-text-primary">Geographical Interests</h2>
                </div>
                <span className="text-xs font-bold text-ig-text-secondary uppercase tracking-widest opacity-50">{security.locations.length} Points</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {security.locations.map((loc, i) => (
                  <div key={i} className="p-4 bg-ig-hover/20 border border-ig-border rounded-2xl flex items-center gap-4 group hover:border-ig-link transition-all hover:translate-y-[-2px]">
                    <div className="w-10 h-10 rounded-full bg-red-500/10 flex items-center justify-center shrink-0 shadow-inner group-hover:scale-110 transition-transform">
                      <MapPin className="w-5 h-5 text-red-500" />
                    </div>
                    <span className="text-xs font-black text-ig-text-primary truncate uppercase tracking-tight">{decodeString(loc.value)}</span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* DEVICES HISTORY */}
          <section className="bg-ig-bg border border-ig-border rounded-3xl p-8 shadow-sm">
            <div className="flex items-center justify-between mb-8 pb-4 border-b border-ig-border">
              <div className="flex items-center gap-3">
                <Smartphone className="w-6 h-6 text-emerald-500" />
                <h2 className="text-xl font-black tracking-tight text-ig-text-primary">Hardware Fingerprint</h2>
              </div>
              <span className="text-xs font-bold text-ig-text-secondary uppercase tracking-widest opacity-50">{security.devices.length} Registered</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {security.devices.map((dev, i) => {
                const ua = dev.string_map_data?.["User Agent"]?.value;
                const last = dev.string_map_data?.["Last Login"]?.timestamp;
                return (
                  <div key={i} className="p-5 bg-ig-hover/20 border border-ig-border rounded-2xl space-y-4 hover:border-ig-link transition-all group">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 rounded-xl bg-emerald-500/10 flex items-center justify-center shrink-0 shadow-inner">
                        {ua?.includes('iPhone') ? <Smartphone className="w-6 h-6 text-emerald-500" /> : <Globe className="w-6 h-6 text-emerald-500" />}
                      </div>
                      <div className="min-w-0">
                        <p className="text-[10px] font-black text-ig-text-secondary uppercase tracking-widest">Last Activity</p>
                        <p className="text-sm font-bold text-ig-text-primary truncate">{last ? new Date(last * 1000).toLocaleString() : 'N/A'}</p>
                      </div>
                    </div>
                    <div className="p-3 bg-ig-bg border border-ig-border rounded-lg shadow-inner">
                      <p className="text-[9px] font-black text-ig-text-secondary uppercase tracking-tighter mb-1">User Agent String</p>
                      <p className="text-[10px] font-mono text-ig-text-primary break-all leading-relaxed opacity-70 group-hover:opacity-100 transition-opacity line-clamp-6">{ua}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        {/* RIGHT COLUMN: Profile Insights, Autofill, History */}
        <div className="space-y-8">

          {/* AUTOFILL & PERSONAL */}
          {security.autofill && (
            <section className="bg-ig-bg border border-ig-border rounded-3xl p-6 shadow-sm">
              <div className="flex items-center gap-3 mb-6">
                <CreditCard className="w-5 h-5 text-orange-500" />
                <h2 className="text-lg font-black tracking-tight uppercase text-ig-text-primary">Identity & Autofill</h2>
              </div>
              <div className="grid grid-cols-1 gap-3">
                <DetailItem label="Full Name" value={security.autofill.full_name} icon={User} />
                <DetailItem label="Primary Email" value={security.autofill.email} icon={Globe} color="text-ig-link" />
                <DetailItem label="Stored Phone" value={security.autofill.tel} icon={Phone} />
                <DetailItem label="Address Level 2" value={security.autofill.address_level2} icon={MapPin} />
                <DetailItem label="Country Code" value={security.autofill.country} icon={Globe} />
                <DetailItem label="Postal Code" value={security.autofill.postal_code} icon={Hash} />
              </div>
            </section>
          )}

          {/* POSSIBLE PHONE NUMBERS */}
          {security.phoneNumbers.length > 0 && (
            <section className="bg-ig-bg border border-ig-border rounded-3xl p-6 shadow-sm">
              <div className="flex items-center gap-3 mb-6">
                <Phone className="w-5 h-5 text-indigo-500" />
                <h2 className="text-lg font-black tracking-tight uppercase text-ig-text-primary">Inferred Contact</h2>
              </div>
              <div className="space-y-2">
                {security.phoneNumbers.map((p, i) => (
                  <div key={i} className="px-4 py-3 bg-ig-hover/20 border border-ig-border rounded-xl flex items-center justify-between group hover:border-ig-link transition-colors">
                    <span className="text-sm font-mono font-bold text-ig-text-primary">{p.string_list_data?.[0]?.value}</span>
                    <span className="text-[9px] font-black text-ig-text-secondary uppercase bg-ig-bg px-2 py-0.5 rounded border border-ig-border shadow-sm">INFERRED</span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* REGISTRATION INFO */}
          <section className="bg-ig-bg border border-ig-border rounded-3xl p-6 shadow-sm">
            <div className="flex items-center gap-3 mb-6">
              <UserPlus className="w-5 h-5 text-ig-link" />
              <h2 className="text-lg font-black tracking-tight uppercase text-ig-text-primary">Registration Data</h2>
            </div>
            <div className="space-y-3">
              <DetailItem label="Original Username" value={security.signup?.Username?.value} icon={User} />
              <DetailItem label="Signup Time" value={security.signup?.Time?.timestamp ? new Date(security.signup?.Time?.timestamp * 1000).toLocaleString() : 'N/A'} icon={Clock} />
              <DetailItem label="Signup IP" value={security.signup?.["IP Address"]?.value} icon={Globe} color="text-emerald-500" />
              <DetailItem label="Signup Email" value={security.signup?.Email?.value} icon={Globe} color="text-ig-link" />
            </div>
          </section>

          {/* PROFILE HISTORY */}
          <section className="bg-ig-bg border border-ig-border rounded-3xl p-6 shadow-sm">
            <div className="flex items-center gap-3 mb-6">
              <History className="w-5 h-5 text-fuchsia-500" />
              <h2 className="text-lg font-black tracking-tight uppercase text-ig-text-primary">Profile Evolution</h2>
            </div>
            <div className="max-h-[400px] overflow-y-auto space-y-3 pr-2 custom-scrollbar">
              {security.profileChanges.map((change, i) => {
                const type = change.string_map_data?.Changed?.value;
                const newVal = change.string_map_data?.["New Value"]?.value;
                const timestamp = change.string_map_data?.["Change Date"]?.timestamp;
                return (
                  <div key={i} className="p-4 bg-ig-hover/30 rounded-2xl border border-ig-border/50 space-y-2 hover:border-fuchsia-500/30 transition-colors">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-black uppercase text-fuchsia-500 tracking-widest">{type}</span>
                      <span className="text-[9px] text-ig-text-secondary font-black uppercase">
                        {timestamp ? new Date(timestamp * 1000).toLocaleDateString() : 'Unknown Date'}
                      </span>
                    </div>
                    <p className="text-sm font-bold text-ig-text-primary break-all leading-tight">{decodeString(newVal) || '—'}</p>
                  </div>
                );
              })}
            </div>
          </section>

          {/* PASSWORD & PRIVACY QUICK LISTS */}
          <div className="grid grid-cols-1 gap-8">
            <section className="bg-ig-bg border border-ig-border rounded-3xl p-6 shadow-sm">
              <div className="flex items-center gap-3 mb-6">
                <Key className="w-5 h-5 text-yellow-500" />
                <h2 className="text-lg font-black tracking-tight uppercase text-ig-text-primary">Passwords</h2>
              </div>
              <div className="max-h-[200px] overflow-y-auto space-y-2 pr-2 custom-scrollbar">
                {security.passwordChanges.length > 0 ? security.passwordChanges.map((item, i) => (
                  <div key={i} className="flex items-center justify-between p-3 bg-ig-hover/30 rounded-xl border border-ig-border/50">
                    <span className="text-[10px] font-black text-ig-text-secondary uppercase tracking-tighter">Updated</span>
                    <span className="text-xs font-bold text-ig-text-primary">{new Date(item.string_map_data?.Time?.timestamp * 1000).toLocaleDateString()}</span>
                  </div>
                )) : <p className="text-xs text-ig-text-secondary italic text-center p-4">No password changes.</p>}
              </div>
            </section>

            <section className="bg-ig-bg border border-ig-border rounded-3xl p-6 shadow-sm">
              <div className="flex items-center gap-3 mb-6">
                <Lock className="w-5 h-5 text-fuchsia-500" />
                <h2 className="text-lg font-black tracking-tight uppercase text-ig-text-primary">Privacy History</h2>
              </div>
              <div className="max-h-[250px] overflow-y-auto space-y-2 pr-2 custom-scrollbar">
                {security.privacyHistory.map((item, i) => (
                  <div key={i} className="flex items-center justify-between p-3 bg-ig-hover/30 rounded-xl border border-ig-border/50 group hover:border-fuchsia-500/20 transition-all">
                    <div className="flex items-center gap-2">
                      {item.title.includes('Private') ? <EyeOff className="w-3.5 h-3.5 text-red-400" /> : <Eye className="w-3.5 h-3.5 text-green-400" />}
                      <span className="text-[10px] font-black uppercase tracking-tight text-ig-text-primary">{item.title}</span>
                    </div>
                    <span className="text-[9px] text-ig-text-secondary font-black uppercase">{new Date(item.string_list_data?.[0]?.timestamp * 1000).toLocaleDateString()}</span>
                  </div>
                ))}
              </div>
            </section>
          </div>

        </div>
      </div>

      {/* LOGIN HISTORY (FULL WIDTH) */}
      <section className="bg-ig-bg border border-ig-border rounded-[40px] p-10 shadow-sm">
        <div className="flex items-center justify-between mb-10 pb-6 border-b-2 border-ig-border">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 flex items-center justify-center shadow-inner">
              <LogIn className="w-5 h-5 text-emerald-500" />
            </div>
            <div>
              <h2 className="text-xl font-black tracking-tight text-ig-text-primary">Access Log</h2>
              <p className="text-sm text-ig-text-secondary font-black uppercase tracking-widest mt-1">{security.loginHistory.length.toLocaleString()} Active Sessions</p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
          {loginToShow.map((login, i) => (
            <div key={i} className="p-6 bg-ig-hover/20 border border-ig-border rounded-3xl hover:border-ig-link transition-all group shadow-sm flex flex-col justify-between h-40">
              <div className="flex items-center justify-between mb-4">
                <div className="w-10 h-10 rounded-full bg-emerald-500/10 flex items-center justify-center group-hover:scale-110 transition-transform">
                  <Smartphone className="w-5 h-5 text-emerald-500" />
                </div>
                {(() => {
                  const fullIp = login.string_map_data?.["IP Address"]?.value || 'Unknown';
                  return (
                    <button
                      type="button"
                      title={fullIp}
                      onClick={() => copyText(fullIp)}
                      className="text-[10px] font-black font-mono text-ig-text-secondary group-hover:text-ig-link transition-colors bg-ig-bg border border-ig-border px-2 py-1 rounded cursor-copy"
                    >
                      {truncateIp(fullIp)}
                    </button>
                  );
                })()}
              </div>
              <div>
                <p className="text-[10px] font-black text-ig-text-secondary uppercase tracking-widest mb-1">Timestamp</p>
                <p className="text-xs font-bold text-ig-text-primary">{new Date(login.title).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</p>
              </div>
            </div>
          ))}
        </div>

        {visibleLogins < security.loginHistory.length && (
          <div className="mt-12 flex flex-col items-center gap-6">
            <button
              onClick={() => setVisibleLogins(prev => prev + 48)}
              className="group flex items-center gap-3 px-12 py-4 bg-ig-text-primary text-ig-bg rounded-2xl font-black uppercase tracking-widest text-xs hover:scale-105 transition-all shadow-xl active:scale-95"
            >
              <Plus className="w-5 h-5" />
              Analyze {security.loginHistory.length - visibleLogins} More Sessions
            </button>
          </div>
        )}
      </section>
    </div>
  );
};

export default SecurityInfo;
