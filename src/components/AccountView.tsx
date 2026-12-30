import React, { useState } from 'react';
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
}

const EXPERIENCE_OPTIONS = [
  '5+ yrs',
  '3-4 yrs',
  '1-2 yrs',
  'New',
];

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
}) => {
  const [isEditing, setIsEditing] = useState(false);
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

  const totalViews = userListings.reduce((sum, item) => sum + (item.views || 0), 0);

  const displayTitle = userEmail
    ? profilePrefs.displayName || userEmail.split('@')[0]
    : 'Guest';

  const cities = getCitiesForCountry(draftCountry);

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
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5 animate-fade-in">
      {/* Identity Card */}
      <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-14 h-14 rounded-full bg-[#00B53F] text-white font-bold text-xl flex items-center justify-center shrink-0">
              {userEmail && displayTitle !== 'Guest' ? (
                displayTitle.charAt(0).toUpperCase()
              ) : (
                <User className="w-6 h-6" />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h1 className="font-display text-lg font-bold text-zinc-950 dark:text-white truncate">
                  {displayTitle}
                </h1>
                {userEmail && <ShieldCheck className="w-4 h-4 text-[#00B53F] shrink-0" />}
              </div>
              <div className="flex flex-wrap items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-[#00B53F]" />
                  {profilePrefs.district !== 'All Cities' ? `${profilePrefs.district}, ` : ''}
                  {profilePrefs.country || 'Uganda'}
                </span>
                {userEmail && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="truncate">{userEmail}</span>
                  </>
                )}
              </div>
              {(profilePrefs.phone || profilePrefs.whatsapp) && (
                <div className="flex flex-wrap items-center gap-3 mt-1 text-xs">
                  {profilePrefs.phone && (
                    <a
                      href={`tel:${profilePrefs.phone.replace(/\s+/g, '')}`}
                      className="inline-flex items-center gap-1 font-mono tabular-nums font-semibold text-[#00B53F] hover:underline"
                    >
                      <Phone className="w-3 h-3" />
                      <span>{profilePrefs.phone}</span>
                    </a>
                  )}
                  {profilePrefs.whatsapp && profilePrefs.whatsapp !== profilePrefs.phone && (
                    <a
                      href={`tel:${profilePrefs.whatsapp.replace(/\s+/g, '')}`}
                      className="inline-flex items-center gap-1 font-mono tabular-nums text-zinc-600 dark:text-zinc-300 hover:underline"
                    >
                      <span>{profilePrefs.whatsapp}</span>
                    </a>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {userEmail && (
              <button
                type="button"
                onClick={() => {
                  setDraftName(profilePrefs.displayName);
                  setDraftPhone(profilePrefs.phone);
                  setDraftWhatsapp(profilePrefs.whatsapp || '');
                  setDraftCountry(profilePrefs.country || 'Uganda');
                  setDraftDistrict(profilePrefs.district || 'Kampala');
                  setDraftExp(profilePrefs.experience);
                  setIsEditing((v) => !v);
                }}
                className="bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-100 px-3.5 py-2 rounded-xl font-semibold text-xs inline-flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>{isEditing ? 'Close' : 'Edit'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenSell}
              className="bg-[#00B53F] hover:bg-[#009b35] text-white px-4 py-2 rounded-xl font-semibold text-xs inline-flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Post</span>
            </button>

            {userEmail ? (
              <button
                type="button"
                onClick={onSignOut}
                aria-label="Sign out"
                title="Sign out"
                className="bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200 px-3.5 py-2 rounded-xl font-semibold text-xs inline-flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Out</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenAuth}
                className="bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 px-4 py-2 rounded-xl font-semibold text-xs transition cursor-pointer whitespace-nowrap"
              >
                Sign in
              </button>
            )}
          </div>
        </div>

        {isEditing && (
          <form
            onSubmit={handleSaveProfile}
            className="pt-4 border-t border-zinc-100 dark:border-zinc-800 space-y-3"
          >
            {profileError && (
              <div className="bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-xs px-3 py-2 rounded-xl">
                {profileError}
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                  Name
                </label>
                <input
                  type="text"
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  placeholder="Shop or full name"
                  className="w-full px-3 py-2 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-xs text-zinc-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#00B53F]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                  Phone
                </label>
                <input
                  type="tel"
                  value={draftPhone}
                  onChange={(e) => setDraftPhone(e.target.value)}
                  placeholder="+256 747 943247"
                  className="w-full px-3 py-2 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-xs text-zinc-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#00B53F]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                  WhatsApp
                </label>
                <input
                  type="tel"
                  value={draftWhatsapp}
                  onChange={(e) => setDraftWhatsapp(e.target.value)}
                  placeholder="Optional"
                  className="w-full px-3 py-2 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-xs text-zinc-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#00B53F]"
                />
              </div>
              {isAdmin && (
                <div>
                  <label className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1">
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
                    className="w-full px-3 py-2 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-xs text-zinc-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#00B53F]"
                  >
                    {WORLD_COUNTRIES.map((c) => (
                      <option key={c.code} value={c.name}>{c.name}</option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                  City
                </label>
                <select
                  value={draftDistrict}
                  onChange={(e) => setDraftDistrict(e.target.value)}
                  className="w-full px-3 py-2 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-xs text-zinc-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#00B53F]"
                >
                  {cities.map((c) => (
                    <option key={c.name} value={c.name}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                  Experience
                </label>
                <div className="flex gap-2">
                  <select
                    value={draftExp}
                    onChange={(e) => setDraftExp(e.target.value)}
                    className="flex-1 px-3 py-2 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-xs text-zinc-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#00B53F]"
                  >
                    {EXPERIENCE_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>{opt}</option>
                    ))}
                  </select>
                  <button
                    type="submit"
                    className="bg-[#00B53F] hover:bg-[#009b35] text-white px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Save</span>
                  </button>
                </div>
              </div>
            </div>
          </form>
        )}
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-4 gap-2.5 sm:gap-3">
        <div className="bg-white dark:bg-zinc-900 rounded-xl border border-zinc-200 dark:border-zinc-800 py-3.5 px-2 text-center">
          <div className="font-mono tabular-nums text-lg font-bold text-[#00B53F]">
            {userListings.length}
          </div>
          <div className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">Ads</div>
        </div>

        <div className="bg-white dark:bg-zinc-900 rounded-xl border border-zinc-200 dark:border-zinc-800 py-3.5 px-2 text-center">
          <div className="font-mono tabular-nums text-lg font-bold text-zinc-950 dark:text-white">
            {totalViews.toLocaleString()}
          </div>
          <div className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">Views</div>
        </div>

        <button
          type="button"
          onClick={onNavigateSaved}
          className="bg-white dark:bg-zinc-900 hover:border-[#00B53F] rounded-xl border border-zinc-200 dark:border-zinc-800 py-3.5 px-2 text-center transition cursor-pointer"
        >
          <div className="font-mono tabular-nums text-lg font-bold text-zinc-950 dark:text-white inline-flex items-center gap-1">
            <Bookmark className="w-3.5 h-3.5 text-[#00B53F]" />
            <span>{savedIds.length}</span>
          </div>
          <div className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">Saved</div>
        </button>

        <button
          type="button"
          onClick={onOpenChat}
          className="bg-white dark:bg-zinc-900 hover:border-[#00B53F] rounded-xl border border-zinc-200 dark:border-zinc-800 py-3.5 px-2 text-center transition cursor-pointer"
        >
          <div className="font-mono tabular-nums text-lg font-bold text-zinc-950 dark:text-white inline-flex items-center gap-1">
            <MessageSquare className="w-3.5 h-3.5 text-[#00B53F]" />
            <span>{chatCount}</span>
          </div>
          <div className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">Chats</div>
        </button>
      </div>

      {/* Compact Menu */}
      <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 divide-y divide-zinc-100 dark:divide-zinc-800 overflow-hidden">
        {isAdmin && (
          <button
            type="button"
            onClick={onOpenAdmin}
            className="w-full px-5 py-3.5 flex items-center justify-between gap-3 bg-emerald-50/40 dark:bg-emerald-950/20 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition text-left cursor-pointer"
          >
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-[#00B53F] text-white flex items-center justify-center shrink-0">
                <Shield className="w-4 h-4" />
              </div>
              <span className="text-sm font-semibold text-zinc-950 dark:text-white">Admin</span>
            </div>
            <ChevronRight className="w-4 h-4 text-zinc-400" />
          </button>
        )}

        <button
          type="button"
          onClick={onOpenDropship}
          className="w-full px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition text-left cursor-pointer"
        >
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-950 text-[#00B53F] flex items-center justify-center shrink-0">
              <DollarSign className="w-4 h-4" />
            </div>
            <span className="text-sm font-semibold text-zinc-950 dark:text-white">Earn Money</span>
          </div>
          <div className="flex items-center gap-2 text-xs text-zinc-400">
            <span>Optional</span>
            <ChevronRight className="w-4 h-4" />
          </div>
        </button>

        <button
          type="button"
          onClick={onOpenChat}
          className="w-full px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition text-left cursor-pointer"
        >
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-950 text-[#00B53F] flex items-center justify-center shrink-0">
              <MessageSquare className="w-4 h-4" />
            </div>
            <span className="text-sm font-semibold text-zinc-950 dark:text-white">Chats</span>
          </div>
          <ChevronRight className="w-4 h-4 text-zinc-400" />
        </button>

        <div className="px-5 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-amber-400 flex items-center justify-center shrink-0">
              {isDark ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </div>
            <span className="text-sm font-semibold text-zinc-950 dark:text-white">Dark mode</span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={isDark}
            onClick={onToggleDark}
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ${
              isDark ? 'bg-[#00B53F]' : 'bg-zinc-300 dark:bg-zinc-700'
            }`}
          >
            <span
              className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition duration-200 ${
                isDark ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>
      </div>

      {/* My Ads */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base font-bold text-zinc-950 dark:text-white inline-flex items-center gap-2">
            <Package className="w-4 h-4 text-[#00B53F]" />
            <span>My Ads</span>
            <span className="font-mono tabular-nums text-xs font-medium text-zinc-400">
              ({userListings.length})
            </span>
          </h2>
        </div>

        {userListings.length === 0 ? (
          <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 py-8 px-4 text-center space-y-3">
            <p className="text-sm font-medium text-zinc-500 dark:text-zinc-400">No ads yet</p>
            <button
              type="button"
              onClick={onOpenSell}
              className="bg-[#00B53F] hover:bg-[#009b35] text-white px-5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer"
            >
              Post Ad
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {userListings.map((item) => {
              const isPending = isListingPendingReview(item);
              const isSuspended = item.status === 'suspended';
              return (
                <div
                  key={item.id}
                  className="bg-white dark:bg-zinc-900 rounded-xl border border-zinc-200 dark:border-zinc-800 overflow-hidden flex flex-col"
                >
                  <div
                    onClick={() => onSelectListing(item)}
                    className="flex gap-3 p-3 cursor-pointer hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition"
                  >
                    <img
                      src={item.imageUrl}
                      alt={item.title}
                      className="w-18 h-18 rounded-lg object-cover shrink-0 bg-zinc-100 dark:bg-zinc-800"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-1.5">
                        <span className="font-mono tabular-nums text-sm font-bold text-[#00B53F]">
                          {formatUGX(item.price)}
                        </span>
                        <span
                          className={`text-[11px] font-medium shrink-0 inline-flex items-center gap-1 ${
                            isSuspended
                              ? 'text-red-500'
                              : isPending
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-[#00B53F]'
                          }`}
                        >
                          {isSuspended ? (
                            'Suspended'
                          ) : isPending ? (
                            <>
                              <Clock className="w-3 h-3" />
                              {formatRemainingReviewTime(item.autoApproveAt)}
                            </>
                          ) : (
                            'Live'
                          )}
                        </span>
                      </div>
                      <h3 className="text-xs font-semibold text-zinc-950 dark:text-white line-clamp-1 mt-0.5">
                        {item.title}
                      </h3>
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-1 truncate">
                        {item.district} · {formatProductSpent(item.productAge, item.condition)}
                      </p>
                    </div>
                  </div>
                  <div className="px-3 py-2 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-3">
                      <span className="inline-flex items-center gap-1 text-[11px] font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
                        <Eye className="w-3.5 h-3.5 text-[#00B53F]" />
                        {(item.views || 0).toLocaleString()}
                      </span>
                      <button
                        type="button"
                        onClick={() => onSelectListing(item)}
                        className="font-semibold text-[#00B53F] hover:underline cursor-pointer"
                      >
                        View
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteListing(item.id)}
                      className="text-red-500 hover:text-red-600 inline-flex items-center gap-1 font-medium cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
