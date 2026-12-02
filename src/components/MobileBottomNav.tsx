import React, { useState, useEffect } from 'react';
import {
  Home,
  Briefcase,
  PlusCircle,
  GraduationCap,
  UserCircle2,
  X,
  BookOpen,
  FileSearch,
  Info,
  Mail,
  Users,
  ChevronRight,
  Smartphone,
  MapPin,
  Check,
} from 'lucide-react';
import { SRI_LANKA_DISTRICTS } from '../data/sriLankanData';

interface MobileBottomNavProps {
  currentPath: string;
  onNavigate: (path: string) => void;
  onOpenReferralPopup: () => void;
}

interface DeviceCookieProfile {
  deviceId: string;
  preferredDistrict: string;
  displayLabel: string;
  firstSeen: string;
}

const COOKIE_DEVICE_ID = 'jobsmart_device_id';
const COOKIE_DEVICE_PREFS = 'jobsmart_device_prefs';

function getCookieValue(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(new RegExp('(^| )' + name + '=([^;]+)'));
  return match ? decodeURIComponent(match[2]) : null;
}

function setCookieValue(name: string, value: string, maxAgeDays = 365) {
  if (typeof document === 'undefined') return;
  const maxAge = maxAgeDays * 24 * 60 * 60;
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=${maxAge}; SameSite=Lax`;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  currentPath,
  onNavigate,
  onOpenReferralPopup,
}) => {
  const [sheetOpen, setSheetOpen] = useState(false);
  const [deviceProfile, setDeviceProfile] = useState<DeviceCookieProfile>({
    deviceId: 'JS-DEV-0000',
    preferredDistrict: 'all',
    displayLabel: 'Job Seeker Device',
    firstSeen: new Date().toISOString().slice(0, 10),
  });
  const [savedToast, setSavedToast] = useState(false);

  // Initialize or read device profile from browser cookies
  useEffect(() => {
    let devId = getCookieValue(COOKIE_DEVICE_ID);
    if (!devId) {
      const randomHex = Math.random().toString(36).substring(2, 8).toUpperCase();
      devId = `JS-${randomHex}`;
      setCookieValue(COOKIE_DEVICE_ID, devId, 365);
    }

    const rawPrefs = getCookieValue(COOKIE_DEVICE_PREFS);
    if (rawPrefs) {
      try {
        const parsed = JSON.parse(rawPrefs);
        setDeviceProfile({
          deviceId: devId,
          preferredDistrict: parsed.preferredDistrict || 'all',
          displayLabel: parsed.displayLabel || 'Job Seeker Device',
          firstSeen: parsed.firstSeen || new Date().toISOString().slice(0, 10),
        });
        return;
      } catch {
        // Fallback if malformed
      }
    }

    const initialProfile: DeviceCookieProfile = {
      deviceId: devId,
      preferredDistrict: 'all',
      displayLabel: 'Job Seeker Device',
      firstSeen: new Date().toISOString().slice(0, 10),
    };
    setDeviceProfile(initialProfile);
    setCookieValue(COOKIE_DEVICE_PREFS, JSON.stringify(initialProfile), 365);
  }, []);

  const handleSaveDevicePrefs = (updated: Partial<DeviceCookieProfile>) => {
    const next: DeviceCookieProfile = {
      ...deviceProfile,
      ...updated,
    };
    setDeviceProfile(next);
    setCookieValue(COOKIE_DEVICE_PREFS, JSON.stringify(next), 365);
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 1800);
  };

  const pathname = currentPath.split('?')[0];

  const isHomeActive = pathname === '/';
  const isJobsActive =
    pathname === '/jobs' ||
    pathname.startsWith('/jobs/') ||
    pathname === '/search' ||
    pathname.startsWith('/categories') ||
    pathname.startsWith('/locations');
  const isPostActive = pathname === '/advertise' || pathname === '/advertise/apply' || pathname === '/post-job';
  const isPrepActive = pathname === '/interview-prep';
  const isMoreActive =
    sheetOpen ||
    pathname === '/blog' ||
    pathname.startsWith('/blog/') ||
    pathname === '/about' ||
    pathname === '/contact' ||
    pathname === '/track' ||
    pathname === '/ceo' ||
    pathname === '/founder' ||
    pathname === '/md';

  const handleTabNavigate = (path: string) => {
    setSheetOpen(false);
    onNavigate(path);
  };

  return (
    <>
      {/* Fixed Bottom Navigation Bar (Mobile Only < 768px) */}
      <nav
        aria-label="Mobile Web-App Navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 shadow-lg"
      >
        <div className="grid grid-cols-5 items-center h-16 px-1 max-w-md mx-auto">
          {/* Tab 1: Home */}
          <button
            type="button"
            onClick={() => handleTabNavigate('/')}
            className={`min-h-[44px] min-w-[44px] flex flex-col items-center justify-center py-1 rounded-xl transition-colors cursor-pointer ${
              isHomeActive ? 'text-blue-700 font-semibold' : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            <Home className={`w-5 h-5 ${isHomeActive ? 'stroke-[2.5]' : 'stroke-[1.8]'}`} />
            <span className="text-[10px] tracking-tight mt-1 whitespace-nowrap">Home</span>
          </button>

          {/* Tab 2: Jobs */}
          <button
            type="button"
            onClick={() =>
              handleTabNavigate(
                deviceProfile.preferredDistrict !== 'all'
                  ? `/jobs?location=${deviceProfile.preferredDistrict}`
                  : '/jobs'
              )
            }
            className={`min-h-[44px] min-w-[44px] flex flex-col items-center justify-center py-1 rounded-xl transition-colors cursor-pointer ${
              isJobsActive ? 'text-blue-700 font-semibold' : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            <Briefcase className={`w-5 h-5 ${isJobsActive ? 'stroke-[2.5]' : 'stroke-[1.8]'}`} />
            <span className="text-[10px] tracking-tight mt-1 whitespace-nowrap">Jobs</span>
          </button>

          {/* Tab 3: Post Job */}
          <button
            type="button"
            onClick={() => handleTabNavigate('/advertise')}
            className="min-h-[44px] min-w-[44px] flex flex-col items-center justify-center py-1 cursor-pointer group"
          >
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shadow-sm transition-transform group-active:scale-95 ${
                isPostActive
                  ? 'bg-blue-800 text-white'
                  : 'bg-blue-700 text-white group-hover:bg-blue-800'
              }`}
            >
              <PlusCircle className="w-5 h-5" />
            </div>
            <span
              className={`text-[10px] tracking-tight mt-0.5 whitespace-nowrap ${
                isPostActive ? 'text-blue-700 font-semibold' : 'text-slate-600 font-medium'
              }`}
            >
              Post Job
            </span>
          </button>

          {/* Tab 4: Interview Prep */}
          <button
            type="button"
            onClick={() => handleTabNavigate('/interview-prep')}
            className={`min-h-[44px] min-w-[44px] flex flex-col items-center justify-center py-1 rounded-xl transition-colors cursor-pointer ${
              isPrepActive ? 'text-blue-700 font-semibold' : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            <GraduationCap className={`w-5 h-5 ${isPrepActive ? 'stroke-[2.5]' : 'stroke-[1.8]'}`} />
            <span className="text-[10px] tracking-tight mt-1 whitespace-nowrap">Prep</span>
          </button>

          {/* Tab 5: Account & More Menu */}
          <button
            type="button"
            onClick={() => setSheetOpen((prev) => !prev)}
            className={`min-h-[44px] min-w-[44px] flex flex-col items-center justify-center py-1 rounded-xl transition-colors cursor-pointer ${
              isMoreActive ? 'text-blue-700 font-semibold' : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            <UserCircle2 className={`w-5 h-5 ${isMoreActive ? 'stroke-[2.5]' : 'stroke-[1.8]'}`} />
            <span className="text-[10px] tracking-tight mt-1 whitespace-nowrap">Account</span>
          </button>
        </div>
      </nav>

      {/* Slide-Up Mobile Account (Browser Cookie Device Session) & More Navigation Sheet */}
      {sheetOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex flex-col justify-end bg-slate-900/50 backdrop-blur-xs">
          <div
            className="flex-1"
            onClick={() => setSheetOpen(false)}
            aria-label="Close menu backdrop"
          />

          <div className="bg-white rounded-t-3xl border-t border-slate-200 px-4 pt-3 pb-20 max-h-[82vh] overflow-y-auto shadow-2xl space-y-5">
            {/* Drag Handle & Close Header */}
            <div className="flex items-center justify-between">
              <div className="w-10 h-1.5 bg-slate-300 rounded-full mx-auto" />
              <button
                type="button"
                onClick={() => setSheetOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
                aria-label="Close account and navigation drawer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Browser-Cookie Recognized Device Session Card */}
            <div className="bg-slate-900 text-white rounded-2xl p-4 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-blue-600/20 border border-blue-500/30 flex items-center justify-center text-blue-400 shrink-0">
                    <Smartphone className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-sm font-bold text-white leading-tight">
                      {deviceProfile.displayLabel}
                    </div>
                    <div className="text-[11px] text-slate-400 font-mono tabular-nums mt-0.5">
                      Cookie ID: {deviceProfile.deviceId} · Active Since {deviceProfile.firstSeen}
                    </div>
                  </div>
                </div>
                {savedToast && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-400">
                    <Check className="w-3.5 h-3.5" />
                    Saved
                  </span>
                )}
              </div>

              <p className="text-[11px] text-slate-300 leading-relaxed">
                Your device is automatically recognized using browser cookies. Full Job Seeker account sign-in will sync directly with this device profile in a future update.
              </p>

              {/* Device Cookie District Filter Preference */}
              <div className="pt-2 border-t border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[10px] font-medium text-slate-400 mb-1">
                    Device Profile Name
                  </label>
                  <input
                    type="text"
                    value={deviceProfile.displayLabel}
                    maxLength={40}
                    onChange={(e) =>
                      handleSaveDevicePrefs({ displayLabel: e.target.value || 'Job Seeker Device' })
                    }
                    placeholder="Your Name or Device Label"
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-medium text-slate-400 mb-1">
                    Default District Filter (Cookie)
                  </label>
                  <div className="relative flex items-center">
                    <MapPin className="w-3.5 h-3.5 text-slate-400 absolute left-3 pointer-events-none" />
                    <select
                      value={deviceProfile.preferredDistrict}
                      onChange={(e) =>
                        handleSaveDevicePrefs({ preferredDistrict: e.target.value })
                      }
                      className="w-full bg-slate-800 border border-slate-700 rounded-xl pl-8 pr-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500 cursor-pointer"
                    >
                      <option value="all">All 25 Districts</option>
                      {SRI_LANKA_DISTRICTS.map((d) => (
                        <option key={d.id} value={d.slug}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            </div>

            {/* More Navigation Links */}
            <div className="space-y-1">
              <div className="px-2 pb-1 text-[11px] font-semibold text-slate-400">
                Explore &amp; Resources
              </div>

              <button
                type="button"
                onClick={() => handleTabNavigate('/blog')}
                className="w-full min-h-[48px] flex items-center justify-between px-3 py-2.5 rounded-xl hover:bg-slate-50 text-left transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
                    <BookOpen className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-slate-900">Career Blog &amp; FAQs</div>
                    <div className="text-[11px] text-slate-500">
                      Hiring guides, salary insights, and interview tips
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => handleTabNavigate('/track')}
                className="w-full min-h-[48px] flex items-center justify-between px-3 py-2.5 rounded-xl hover:bg-slate-50 text-left transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                    <FileSearch className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-slate-900">Track Vacancy Request</div>
                    <div className="text-[11px] text-slate-500">
                      Check approval status of your submitted job ad
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setSheetOpen(false);
                  onOpenReferralPopup();
                }}
                className="w-full min-h-[48px] flex items-center justify-between px-3 py-2.5 rounded-xl hover:bg-slate-50 text-left transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-indigo-50 text-indigo-700 flex items-center justify-center shrink-0">
                    <Users className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-slate-900">Referral Partner Program</div>
                    <div className="text-[11px] text-slate-500">
                      Refer paid employer vacancies &amp; earn commissions
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => handleTabNavigate('/about')}
                className="w-full min-h-[48px] flex items-center justify-between px-3 py-2.5 rounded-xl hover:bg-slate-50 text-left transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                    <Info className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-slate-900">About Jobsmart.lk</div>
                    <div className="text-[11px] text-slate-500">
                      Mission, executive leadership, and platform overview
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => handleTabNavigate('/contact')}
                className="w-full min-h-[48px] flex items-center justify-between px-3 py-2.5 rounded-xl hover:bg-slate-50 text-left transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                    <Mail className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-slate-900">Contact Support</div>
                    <div className="text-[11px] text-slate-500">
                      Direct inquiries via WhatsApp or official email
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
