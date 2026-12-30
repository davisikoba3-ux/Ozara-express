import React, { useMemo, useState } from 'react';
import {
  User,
  ShieldCheck,
  MapPin,
  Plus,
  Package,
  LogOut,
  Moon,
  Sun,
  MessageSquare,
  Bookmark,
  Trash2,
  Pencil,
  Check,
  Shield,
  Eye,
  Phone,
  Clock,
  DollarSign,
  ChevronRight,
  X,
  ArrowUpRight,
  Bike,
  Navigation,
} from 'lucide-react';
import { Listing, UserProfilePrefs } from '../types';
import { WORLD_COUNTRIES, getCitiesForCountry } from '../data/locations';
import { formatUGX } from '../utils/format';
import { normalizePhoneInput, validatePhoneNumber } from '../utils/phone';
import { isListingPendingReview, formatRemainingReviewTime } from '../utils/listingStatus';
import { formatProductSpent } from '../utils/presence';

interface AccountViewProps {
  userListings: Listing[];
  savedIds: string[];
  chatCount: number;
  onSelectListing: (listing: Listing) => void;
  onDeleteListing: (id: string) => void;
  onOpenSell: () => void;
  onOpenChat: () => void;
  onOpenAdmin: () => void;
  onNavigateSaved: () => void;
  userEmail: string | null;
  isAdmin: boolean;
  onSignOut: () => void;
  onOpenAuth: () => void;
  isDark: boolean;
  onToggleDark: () => void;
  profilePrefs: UserProfilePrefs;
  onUpdateProfilePrefs: (prefs: UserProfilePrefs) => void;
  onOpenDropship: () => void;
  onOpenRiderSignup: () => void;
  onOpenRiderJobs: () => void;
}

type ListingFilter = 'all' | 'live' | 'pending' | 'suspended';

const EXPERIENCE_OPTIONS = ['5+ yrs', '3-4 yrs', '1-2 yrs', 'New'];

export const AccountView: React.FC<AccountViewProps> = ({
  userListings,
  savedIds,
  chatCount,
  onSelectListing,
  onDeleteListing,
  onOpenSell,
  onOpenChat,
  onOpenAdmin,
  onNavigateSaved,
  userEmail,
  isAdmin,
  onSignOut,
  onOpenAuth,
  isDark,
  onToggleDark,
  profilePrefs,
  onUpdateProfilePrefs,
  onOpenDropship,
  onOpenRiderSignup,
  onOpenRiderJobs,
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [adsFilter, setAdsFilter] = useState<ListingFilter>('all');
  const [draftName, setDraftName] = useState(profilePrefs.displayName);
  const [draftPhone, setDraftPhone] = useState(profilePrefs.phone);
  const [draftWhatsapp, setDraftWhatsapp] = useState(profilePrefs.whatsapp || '');
  const [draftCountry, setDraftCountry] = useState(profilePrefs.country || 'Uganda');
  const [draftDistrict, setDraftDistrict] = useState(profilePrefs.district || 'Kampala');
  const [draftExp, setDraftExp] = useState(profilePrefs.experience);
  const [profileError, setProfileError] = useState('');

  React.useEffect(() => {
    setDraftName(profilePrefs.displayName);
    setDraftPhone(profilePrefs.phone);
    setDraftWhatsapp(profilePrefs.whatsapp || '');
    setDraftCountry(profilePrefs.country || 'Uganda');
    setDraftDistrict(profilePrefs.district || 'Kampala');
    setDraftExp(profilePrefs.experience);
    setIsEditing(false);
  }, [profilePrefs, userEmail]);

  const totalViews = useMemo(
    () => userListings.reduce((sum, item) => sum + (item.views || 0), 0),
    [userListings]
  );

  const pendingCount = useMemo(
    () => userListings.filter((item) => isListingPendingReview(item)).length,
    [userListings]
  );

  const suspendedCount = useMemo(
    () => userListings.filter((item) => item.status === 'suspended').length,
    [userListings]
  );

  const liveCount = useMemo(
    () => userListings.filter((item) => item.status !== 'suspended' && !isListingPendingReview(item)).length,
    [userListings]
  );

  const filteredListings = useMemo(() => {
    if (adsFilter === 'live') {
      return userListings.filter((i) => i.status !== 'suspended' && !isListingPendingReview(i));
    }
    if (adsFilter === 'pending') {
      return userListings.filter((i) => isListingPendingReview(i));
    }
    if (adsFilter === 'suspended') {
      return userListings.filter((i) => i.status === 'suspended');
    }
    return userListings;
  }, [userListings, adsFilter]);

  const displayTitle = userEmail
    ? profilePrefs.displayName || userEmail.split('@')[0]
    : 'Guest';

  const cities = getCitiesForCountry(draftCountry);

  const locationLabel =
    profilePrefs.district && profilePrefs.district !== 'All Cities'
      ? `${profilePrefs.district}, ${profilePrefs.country || 'Uganda'}`
      : profilePrefs.country || 'Uganda';

  const resetEditDraft = () => {
    setDraftName(profilePrefs.displayName);
    setDraftPhone(profilePrefs.phone);
    setDraftWhatsapp(profilePrefs.whatsapp || '');
    setDraftCountry(profilePrefs.country || 'Uganda');
    setDraftDistrict(profilePrefs.district || 'Kampala');
    setDraftExp(profilePrefs.experience);
    setProfileError('');
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError('');
    const phoneErr = validatePhoneNumber(draftPhone, true);
    if (phoneErr) {
      setProfileError(phoneErr);
      return;
    }
    const altErr = validatePhoneNumber(draftWhatsapp, false);
    if (altErr) {
      setProfileError(`WhatsApp: ${altErr}`);
      return;
    }
    onUpdateProfilePrefs({
      displayName: draftName.trim(),
      phone: normalizePhoneInput(draftPhone),
      whatsapp: normalizePhoneInput(draftWhatsapp),
      country: draftCountry,
      district: draftDistrict,
      experience: draftExp,
    });
    setIsEditing(false);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 animate-fade-in">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Profile Rail */}
        <aside className="lg:col-span-4 space-y-4">
          {/* Identity Card */}
          <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 overflow-hidden">
            <div className="h-14 bg-zinc-50 dark:bg-zinc-800/60 border-b border-zinc-100 dark:border-zinc-800" />
            <div className="px-5 pb-5 -mt-8">
              <div className="flex items-end justify-between gap-3">
                <div className="w-16 h-16 rounded-2xl bg-[#00B53F] text-white font-display font-bold text-2xl flex items-center justify-center ring-4 ring-white dark:ring-zinc-900 shrink-0">
                  {userEmail && displayTitle !== 'Guest' ? (
                    displayTitle.charAt(0).toUpperCase()
                  ) : (
                    <User className="w-7 h-7" />
                  )}
                </div>

                {userEmail ? (
                  <button
                    type="button"
                    onClick={() => {
                      resetEditDraft();
                      setIsEditing((v) => !v);
                    }}
                    className="mb-1 px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-200 text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
                  >
                    {isEditing ? <X className="w-3.5 h-3.5" /> : <Pencil className="w-3.5 h-3.5" />}
                    <span>{isEditing ? 'Close' : 'Edit'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onOpenAuth}
                    className="mb-1 px-3.5 py-1.5 rounded-lg bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-xs font-semibold transition cursor-pointer whitespace-nowrap"
                  >
                    Sign in
                  </button>
                )}
              </div>

              <div className="mt-3.5">
                <div className="flex items-center gap-1.5 min-w-0">
                  <h1 className="font-display text-lg font-bold tracking-tight text-zinc-950 dark:text-white truncate">
                    {displayTitle}
                  </h1>
                  {userEmail && (
                    <ShieldCheck className="w-4 h-4 text-[#00B53F] shrink-0" />
                  )}
                </div>

                {userEmail && (
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                    {userEmail}
                  </p>
                )}

                <div className="mt-3 pt-3 border-t border-zinc-100 dark:border-zinc-800 space-y-2 text-xs text-zinc-600 dark:text-zinc-300">
                  <div className="flex items-center gap-2">
                    <MapPin className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                    <span className="truncate">{locationLabel}</span>
                    {profilePrefs.experience && (
                      <>
                        <span className="text-zinc-300 dark:text-zinc-700" aria-hidden="true">·</span>
                        <span className="text-zinc-500 dark:text-zinc-400 shrink-0">
                          {profilePrefs.experience}
                        </span>
                      </>
                    )}
                  </div>

                  {profilePrefs.phone && (
                    <div className="flex items-center gap-2">
                      <Phone className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                      <a
                        href={`tel:${profilePrefs.phone.replace(/\s+/g, '')}`}
                        className="font-mono tabular-nums font-medium text-zinc-900 dark:text-zinc-100 hover:text-[#00B53F] transition"
                      >
                        {profilePrefs.phone}
                      </a>
                      {profilePrefs.whatsapp && profilePrefs.whatsapp !== profilePrefs.phone && (
                        <>
                          <span className="text-zinc-300 dark:text-zinc-700" aria-hidden="true">·</span>
                          <a
                            href={`tel:${profilePrefs.whatsapp.replace(/\s+/g, '')}`}
                            className="font-mono tabular-nums text-zinc-500 dark:text-zinc-400 hover:text-[#00B53F] transition truncate"
                          >
                            {profilePrefs.whatsapp}
                          </a>
                        </>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div className="mt-4 flex items-center gap-2">
                <button
                  type="button"
                  onClick={onOpenSell}
                  className="flex-1 bg-[#00B53F] hover:bg-[#009b35] text-white py-2.5 px-4 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Post Ad</span>
                </button>
                {userEmail && (
                  <button
                    type="button"
                    onClick={onSignOut}
                    aria-label="Sign out"
                    title="Sign out"
                    className="py-2.5 px-3.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-300 text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign out</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Account Menu */}
          <nav
            aria-label="Account navigation"
            className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 divide-y divide-zinc-100 dark:divide-zinc-800 overflow-hidden"
          >
            {isAdmin && (
              <button
                type="button"
                onClick={onOpenAdmin}
                className="w-full px-4 py-3.5 flex items-center justify-between gap-3 bg-emerald-50/40 dark:bg-emerald-950/20 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition text-left cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-[#00B53F] text-white flex items-center justify-center shrink-0">
                    <Shield className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-zinc-950 dark:text-white leading-tight">
                      Admin Console
                    </div>
                    <div className="text-[11px] text-[#00B53F] font-medium">
                      Moderation & live data
                    </div>
                  </div>
                </div>
                <ArrowUpRight className="w-4 h-4 text-[#00B53F] shrink-0" />
              </button>
            )}

            <button
              type="button"
              onClick={onOpenDropship}
              className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition text-left cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-[#00B53F] flex items-center justify-center shrink-0">
                  <DollarSign className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-zinc-950 dark:text-white leading-tight">
                    Earn Money
                  </div>
                  <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    Dropshipping · Optional
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-zinc-400 shrink-0" />
            </button>

            <button
              type="button"
              onClick={onOpenRiderSignup}
              className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition text-left cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-[#00B53F] flex items-center justify-center shrink-0">
                  <Bike className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-zinc-950 dark:text-white leading-tight">
                    Delivery Rider
                  </div>
                  <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    Register · Earn per drop
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-zinc-400 shrink-0" />
            </button>

            <button
              type="button"
              onClick={onOpenRiderJobs}
              className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition text-left cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 flex items-center justify-center shrink-0">
                  <Navigation className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-zinc-950 dark:text-white leading-tight">
                    Rider Job Board
                  </div>
                  <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    Live Kampala map & payouts
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-zinc-400 shrink-0" />
            </button>

            <button
              type="button"
              onClick={onOpenChat}
              className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition text-left cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 flex items-center justify-center shrink-0">
                  <MessageSquare className="w-4 h-4" />
                </div>
                <span className="text-sm font-semibold text-zinc-950 dark:text-white">
                  Messages
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {chatCount > 0 && (
                  <span className="font-mono tabular-nums text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                    {chatCount}
                  </span>
                )}
                <ChevronRight className="w-4 h-4 text-zinc-400" />
              </div>
            </button>

            <button
              type="button"
              onClick={onNavigateSaved}
              className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition text-left cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 flex items-center justify-center shrink-0">
                  <Bookmark className="w-4 h-4" />
                </div>
                <span className="text-sm font-semibold text-zinc-950 dark:text-white">
                  Saved
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {savedIds.length > 0 && (
                  <span className="font-mono tabular-nums text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                    {savedIds.length}
                  </span>
                )}
                <ChevronRight className="w-4 h-4 text-zinc-400" />
              </div>
            </button>

            <div className="px-4 py-3.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-amber-400 flex items-center justify-center shrink-0">
                  {isDark ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
                </div>
                <span className="text-sm font-semibold text-zinc-950 dark:text-white">
                  Dark mode
                </span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={isDark}
                aria-label="Toggle dark mode"
                onClick={onToggleDark}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ${
                  isDark ? 'bg-[#00B53F]' : 'bg-zinc-300 dark:bg-zinc-700'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition duration-200 ${
                    isDark ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </nav>
        </aside>

        {/* Right Main Content */}
        <section className="lg:col-span-8 space-y-5 min-w-0">
          {/* Edit Profile Panel */}
          {isEditing && (
            <form
              onSubmit={handleSaveProfile}
              className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 overflow-hidden"
            >
              <div className="px-5 py-3.5 border-b border-zinc-100 dark:border-zinc-800 flex items-center justify-between">
                <h2 className="font-display text-sm font-bold text-zinc-950 dark:text-white">
                  Edit Profile
                </h2>
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="p-1 rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 transition cursor-pointer"
                  aria-label="Close edit form"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 space-y-4">
                {profileError && (
                  <div className="bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 text-xs px-3.5 py-2.5 rounded-xl">
                    {profileError}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                      Display name
                    </label>
                    <input
                      type="text"
                      value={draftName}
                      onChange={(e) => setDraftName(e.target.value)}
                      placeholder="Shop or full name"
                      className="w-full px-3.5 py-2.5 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-sm text-zinc-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00B53F]/25 focus:border-[#00B53F] transition"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                      Phone
                    </label>
                    <input
                      type="tel"
                      value={draftPhone}
                      onChange={(e) => setDraftPhone(e.target.value)}
                      placeholder="+256 747 943247"
                      className="w-full px-3.5 py-2.5 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-sm font-mono text-zinc-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00B53F]/25 focus:border-[#00B53F] transition"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                      WhatsApp
                    </label>
                    <input
                      type="tel"
                      value={draftWhatsapp}
                      onChange={(e) => setDraftWhatsapp(e.target.value)}
                      placeholder="Optional"
                      className="w-full px-3.5 py-2.5 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-sm font-mono text-zinc-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00B53F]/25 focus:border-[#00B53F] transition"
                    />
                  </div>

                  {isAdmin && (
                    <div>
                      <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                        Country
                      </label>
                      <select
                        value={draftCountry}
                        onChange={(e) => {
                          const nextCountry = e.target.value;
                          setDraftCountry(nextCountry);
                          const nextCities = getCitiesForCountry(nextCountry);
                          if (nextCities.length > 0) setDraftDistrict(nextCities[0].name);
                        }}
                        className="w-full px-3.5 py-2.5 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-sm text-zinc-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00B53F]/25 focus:border-[#00B53F] transition"
                      >
                        {WORLD_COUNTRIES.map((c) => (
                          <option key={c.code} value={c.name}>{c.name}</option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                      City
                    </label>
                    <select
                      value={draftDistrict}
                      onChange={(e) => setDraftDistrict(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-sm text-zinc-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00B53F]/25 focus:border-[#00B53F] transition"
                    >
                      {cities.map((c) => (
                        <option key={c.name} value={c.name}>{c.name}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                      Experience
                    </label>
                    <select
                      value={draftExp}
                      onChange={(e) => setDraftExp(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-sm text-zinc-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00B53F]/25 focus:border-[#00B53F] transition"
                    >
                      {EXPERIENCE_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>{opt}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-zinc-100 dark:border-zinc-800">
                  <button
                    type="button"
                    onClick={() => setIsEditing(false)}
                    className="px-4 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="bg-[#00B53F] hover:bg-[#009b35] text-white px-5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Save changes</span>
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* Unified Metrics Bar */}
          <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-zinc-100 dark:divide-zinc-800 overflow-hidden">
            <div className="p-4 sm:p-5">
              <div className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                Listings
              </div>
              <div className="mt-1 font-mono tabular-nums text-2xl font-bold text-[#00B53F]">
                {userListings.length}
              </div>
            </div>

            <div className="p-4 sm:p-5 border-l border-zinc-100 dark:border-zinc-800 sm:border-l-0">
              <div className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                Total Views
              </div>
              <div className="mt-1 font-mono tabular-nums text-2xl font-bold text-zinc-950 dark:text-white">
                {totalViews.toLocaleString()}
              </div>
            </div>

            <button
              type="button"
              onClick={onNavigateSaved}
              className="p-4 sm:p-5 text-left hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition cursor-pointer"
            >
              <div className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                Saved
              </div>
              <div className="mt-1 font-mono tabular-nums text-2xl font-bold text-zinc-950 dark:text-white">
                {savedIds.length}
              </div>
            </button>

            <button
              type="button"
              onClick={onOpenChat}
              className="p-4 sm:p-5 text-left border-l border-zinc-100 dark:border-zinc-800 sm:border-l-0 hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition cursor-pointer"
            >
              <div className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                Messages
              </div>
              <div className="mt-1 font-mono tabular-nums text-2xl font-bold text-zinc-950 dark:text-white">
                {chatCount}
              </div>
            </button>
          </div>

          {/* My Ads Workspace */}
          <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 overflow-hidden">
            <div className="px-5 pt-4 border-b border-zinc-100 dark:border-zinc-800">
              <div className="flex items-center justify-between gap-3 pb-3">
                <h2 className="font-display text-base font-bold text-zinc-950 dark:text-white inline-flex items-center gap-2">
                  <Package className="w-4 h-4 text-[#00B53F]" />
                  <span>My Ads</span>
                </h2>
                <button
                  type="button"
                  onClick={onOpenSell}
                  className="text-xs font-semibold text-[#00B53F] hover:text-[#009b35] inline-flex items-center gap-1 transition cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New</span>
                </button>
              </div>

              {userListings.length > 0 && (
                <div className="flex items-center gap-5 overflow-x-auto -mb-px">
                  {(
                    [
                      { id: 'all', label: 'All', count: userListings.length },
                      { id: 'live', label: 'Live', count: liveCount },
                      { id: 'pending', label: 'Pending', count: pendingCount },
                      { id: 'suspended', label: 'Suspended', count: suspendedCount },
                    ] as const
                  )
                    .filter((t) => t.id === 'all' || t.count > 0)
                    .map((t) => {
                      const active = adsFilter === t.id;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setAdsFilter(t.id)}
                          className={`pb-3 text-xs font-semibold border-b-2 transition whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer ${
                            active
                              ? 'border-[#00B53F] text-zinc-950 dark:text-white'
                              : 'border-transparent text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200'
                          }`}
                        >
                          <span>{t.label}</span>
                          <span className="font-mono tabular-nums text-[11px] text-zinc-400">
                            {t.count}
                          </span>
                        </button>
                      );
                    })}
                </div>
              )}
            </div>

            {filteredListings.length === 0 ? (
              <div className="py-12 px-6 text-center space-y-3">
                <div className="w-11 h-11 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-zinc-400 flex items-center justify-center mx-auto">
                  <Package className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-zinc-900 dark:text-white">
                    {userListings.length === 0 ? 'No ads yet' : 'No ads in this filter'}
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    {userEmail
                      ? 'Post your first item to reach buyers nearby.'
                      : 'Sign in to post and manage your ads.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={userEmail ? onOpenSell : onOpenAuth}
                  className="bg-[#00B53F] hover:bg-[#009b35] text-white px-5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer"
                >
                  {userEmail ? 'Post Ad' : 'Sign in'}
                </button>
              </div>
            ) : (
              <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {filteredListings.map((item) => {
                  const isPending = isListingPendingReview(item);
                  const isSuspended = item.status === 'suspended';
                  return (
                    <div
                      key={item.id}
                      className="px-4 sm:px-5 py-3.5 flex items-center gap-3.5 hover:bg-zinc-50/70 dark:hover:bg-zinc-800/30 transition"
                    >
                      <button
                        type="button"
                        onClick={() => onSelectListing(item)}
                        className="shrink-0 cursor-pointer"
                      >
                        <img
                          src={item.imageUrl}
                          alt={item.title}
                          className="w-16 h-16 rounded-xl object-cover bg-zinc-100 dark:bg-zinc-800 border border-zinc-200/70 dark:border-zinc-800"
                        />
                      </button>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => onSelectListing(item)}
                            className="text-sm font-semibold text-zinc-950 dark:text-white hover:text-[#00B53F] transition truncate text-left cursor-pointer"
                          >
                            {item.title}
                          </button>
                          <span className="font-mono tabular-nums text-sm font-bold text-[#00B53F] shrink-0">
                            {formatUGX(item.price)}
                          </span>
                        </div>

                        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                          <span
                            className={`inline-flex items-center gap-1 font-medium ${
                              isSuspended
                                ? 'text-red-600 dark:text-red-400'
                                : isPending
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-[#00B53F]'
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                isSuspended
                                  ? 'bg-red-500'
                                  : isPending
                                  ? 'bg-amber-500'
                                  : 'bg-[#00B53F]'
                              }`}
                            />
                            {isSuspended ? (
                              'Suspended'
                            ) : isPending ? (
                              <span className="inline-flex items-center gap-1">
                                <Clock className="w-3 h-3" />
                                {formatRemainingReviewTime(item.autoApproveAt)}
                              </span>
                            ) : (
                              'Live'
                            )}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{item.district}</span>
                          <span aria-hidden="true">·</span>
                          <span>{formatProductSpent(item.productAge, item.condition)}</span>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                            <Eye className="w-3 h-3" />
                            {(item.views || 0).toLocaleString()}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => onSelectListing(item)}
                          className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 transition cursor-pointer"
                          title="View"
                          aria-label="View ad"
                        >
                          <ArrowUpRight className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteListing(item.id)}
                          className="p-2 rounded-lg text-zinc-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition cursor-pointer"
                          title="Delete"
                          aria-label="Delete ad"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
