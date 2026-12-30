import React, { useState } from 'react';
import {
  User,
  ShieldCheck,
  MapPin,
  PlusCircle,
  Package,
  LogOut,
  Moon,
  Sun,
  MessageSquare,
  Bookmark,
  Trash2,
  Award,
  Pencil,
  Check,
  Shield,
  Eye,
  Phone,
  Clock,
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
}

const EXPERIENCE_OPTIONS = [
  '5+ yrs on Ozara',
  '3-4 yrs on Ozara',
  '1-2 yrs on Ozara',
  'New Member',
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
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [draftName, setDraftName] = useState(profilePrefs.displayName);
  const [draftPhone, setDraftPhone] = useState(profilePrefs.phone);
  const [draftWhatsapp, setDraftWhatsapp] = useState(profilePrefs.whatsapp || '');
  const [draftCountry, setDraftCountry] = useState(profilePrefs.country || 'Uganda');
  const [draftDistrict, setDraftDistrict] = useState(profilePrefs.district || 'Kampala');
  const [draftExp, setDraftExp] = useState(profilePrefs.experience);

  React.useEffect(() => {
    setDraftName(profilePrefs.displayName);
    setDraftPhone(profilePrefs.phone);
    setDraftWhatsapp(profilePrefs.whatsapp || '');
    setDraftCountry(profilePrefs.country || 'Uganda');
    setDraftDistrict(profilePrefs.district || 'Kampala');
    setDraftExp(profilePrefs.experience);
    setIsEditing(false);
  }, [profilePrefs, userEmail]);

  const [profileError, setProfileError] = useState('');

  const totalViews = userListings.reduce((sum, item) => sum + (item.views || 0), 0);

  const displayTitle = userEmail
    ? profilePrefs.displayName || userEmail.split('@')[0]
    : 'Guest Account';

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
      setProfileError(`Alternate number: ${altErr}`);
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
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6 animate-fade-in">
      {/* Profile Identity Card */}
      <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 p-5 sm:p-6 shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-full bg-[#00B53F] text-white font-black text-2xl flex items-center justify-center shadow-sm shrink-0">
              {userEmail && displayTitle !== 'Guest Account' ? (
                displayTitle.charAt(0).toUpperCase()
              ) : (
                <User className="w-7 h-7" />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg sm:text-xl font-bold text-gray-900 dark:text-white truncate">
                  {displayTitle}
                </h1>
                {userEmail && (
                  <span className="bg-emerald-50 dark:bg-emerald-950 text-[#00B53F] text-[11px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1 border border-emerald-200 dark:border-emerald-800">
                    <ShieldCheck className="w-3.5 h-3.5" /> Verified
                  </span>
                )}
                {userEmail && (
                  <span className="bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 text-[11px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1 border border-amber-200 dark:border-amber-800">
                    <Award className="w-3.5 h-3.5" /> {profilePrefs.experience || '5+ yrs on Ozara'}
                  </span>
                )}
              </div>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-[#00B53F]" />
                  {profilePrefs.district !== 'All Cities' ? `${profilePrefs.district}, ` : ''}
                  {profilePrefs.country || 'Uganda'}
                </span>
                {userEmail ? <span>• {userEmail}</span> : <span>• Sign in to manage your account</span>}
              </p>
              {(profilePrefs.phone || profilePrefs.whatsapp) && (
                <div className="flex flex-wrap items-center gap-2 mt-1.5">
                  {profilePrefs.phone && (
                    <a
                      href={`tel:${profilePrefs.phone.replace(/\s+/g, '')}`}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-[#00B53F] bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded-lg border border-emerald-200 dark:border-emerald-800 hover:underline"
                    >
                      <Phone className="w-3 h-3" />
                      <span>{profilePrefs.phone}</span>
                    </a>
                  )}
                  {profilePrefs.whatsapp && profilePrefs.whatsapp !== profilePrefs.phone && (
                    <a
                      href={`tel:${profilePrefs.whatsapp.replace(/\s+/g, '')}`}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-gray-700 dark:text-gray-200 bg-gray-100 dark:bg-gray-800 px-2 py-0.5 rounded-lg border border-gray-200 dark:border-gray-700 hover:underline"
                    >
                      <Phone className="w-3 h-3 text-[#00B53F]" />
                      <span>Alt: {profilePrefs.whatsapp}</span>
                    </a>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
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
                className="bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200 px-3.5 py-2.5 rounded-xl font-bold text-xs flex items-center gap-1.5 transition"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>{isEditing ? 'Cancel' : 'Edit Profile'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenSell}
              className="bg-[#00B53F] hover:bg-[#009b35] text-white px-4 py-2.5 rounded-xl font-bold text-xs flex items-center gap-1.5 shadow-xs transition"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Post Ad</span>
            </button>

            {userEmail ? (
              <button
                type="button"
                onClick={onSignOut}
                className="bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200 px-4 py-2.5 rounded-xl font-bold text-xs flex items-center gap-1.5 transition"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenAuth}
                className="bg-gray-900 dark:bg-gray-800 hover:bg-black dark:hover:bg-gray-700 text-white px-4 py-2.5 rounded-xl font-bold text-xs transition"
              >
                Sign In / Google
              </button>
            )}
          </div>
        </div>

        {isEditing && (
          <form
            onSubmit={handleSaveProfile}
            className="pt-4 border-t border-gray-100 dark:border-gray-800 space-y-3"
          >
            {profileError && (
              <div className="bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-xs p-2.5 rounded-xl">
                {profileError}
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div>
              <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">
                Display / Shop Name
              </label>
              <input
                type="text"
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                placeholder="e.g. Kampala Gadgets"
                className="w-full px-3 py-2 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-xs text-gray-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#00B53F]"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">
                Primary Phone Number
              </label>
              <input
                type="tel"
                value={draftPhone}
                onChange={(e) => setDraftPhone(e.target.value)}
                placeholder="+256 747 943247"
                className="w-full px-3 py-2 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-xs text-gray-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#00B53F]"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">
                Alt / WhatsApp Phone (Optional)
              </label>
              <input
                type="tel"
                value={draftWhatsapp}
                onChange={(e) => setDraftWhatsapp(e.target.value)}
                placeholder="+256 700 000000"
                className="w-full px-3 py-2 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-xs text-gray-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#00B53F]"
              />
            </div>
            {isAdmin && (
              <div>
                <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">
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
                  className="w-full px-3 py-2 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-xs text-gray-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#00B53F]"
                >
                  {WORLD_COUNTRIES.map((c) => (
                    <option key={c.code} value={c.name}>{c.name}</option>
                  ))}
                </select>
              </div>
            )}
            <div>
              <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">
                City / District
              </label>
              <select
                value={draftDistrict}
                onChange={(e) => setDraftDistrict(e.target.value)}
                className="w-full px-3 py-2 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-xs text-gray-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#00B53F]"
              >
                {cities.map((c) => (
                  <option key={c.name} value={c.name}>{c.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">
                Experience
              </label>
              <div className="flex gap-2">
                <select
                  value={draftExp}
                  onChange={(e) => setDraftExp(e.target.value)}
                  className="flex-1 px-3 py-2 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-xs text-gray-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#00B53F]"
                >
                  {EXPERIENCE_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>{opt}</option>
                  ))}
                </select>
                <button
                  type="submit"
                  className="bg-[#00B53F] hover:bg-[#009b35] text-white px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1"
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

      {/* Quick Stats Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-4 text-center">
          <div className="text-xl font-black text-[#00B53F]">{userListings.length}</div>
          <div className="text-[11px] font-semibold text-gray-500 dark:text-gray-400 mt-0.5">
            My Ads
          </div>
        </div>

        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-4 text-center">
          <div className="text-xl font-black text-gray-900 dark:text-white flex items-center justify-center gap-1.5">
            <Eye className="w-4 h-4 text-[#00B53F]" />
            <span>{totalViews.toLocaleString()}</span>
          </div>
          <div className="text-[11px] font-semibold text-gray-500 dark:text-gray-400 mt-0.5">
            Total Ad Views
          </div>
        </div>

        <button
          type="button"
          onClick={onNavigateSaved}
          className="bg-white dark:bg-gray-900 hover:border-[#00B53F] rounded-xl border border-gray-200 dark:border-gray-800 p-4 text-center transition"
        >
          <div className="text-xl font-black text-gray-900 dark:text-white flex items-center justify-center gap-1.5">
            <Bookmark className="w-4 h-4 text-[#00B53F]" />
            <span>{savedIds.length}</span>
          </div>
          <div className="text-[11px] font-semibold text-gray-500 dark:text-gray-400 mt-0.5">
            Saved Ads
          </div>
        </button>

        <button
          type="button"
          onClick={onOpenChat}
          className="bg-white dark:bg-gray-900 hover:border-[#00B53F] rounded-xl border border-gray-200 dark:border-gray-800 p-4 text-center transition"
        >
          <div className="text-xl font-black text-gray-900 dark:text-white flex items-center justify-center gap-1.5">
            <MessageSquare className="w-4 h-4 text-[#00B53F]" />
            <span>{chatCount}</span>
          </div>
          <div className="text-[11px] font-semibold text-gray-500 dark:text-gray-400 mt-0.5">
            Chats
          </div>
        </button>
      </div>

      {/* Profile Settings & Appearance */}
      <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 overflow-hidden shadow-2xs">
        <div className="px-5 py-3.5 border-b border-gray-100 dark:border-gray-800">
          <h2 className="text-sm font-bold text-gray-900 dark:text-white">
            Profile Preferences & Tools
          </h2>
        </div>

        <div className="divide-y divide-gray-100 dark:divide-gray-800">
          {isAdmin && (
            <button
              type="button"
              onClick={onOpenAdmin}
              className="w-full px-5 py-4 flex items-center justify-between gap-4 bg-emerald-50/50 dark:bg-emerald-950/30 hover:bg-emerald-100/60 dark:hover:bg-emerald-950/50 transition text-left"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-[#00B53F] text-white flex items-center justify-center">
                  <Shield className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-sm font-bold text-gray-900 dark:text-white">
                    Admin Control Center
                  </p>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    Monitor activity across all countries, suspend ads or sellers, and add admins
                  </p>
                </div>
              </div>
              <span className="text-xs font-bold text-[#00B53F]">Manage →</span>
            </button>
          )}

          {/* Dark Mode Row */}
          <div className="px-5 py-4 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-gray-100 dark:bg-gray-800 flex items-center justify-center text-gray-700 dark:text-amber-400">
                {isDark ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
              </div>
              <div>
                <p className="text-sm font-semibold text-gray-900 dark:text-white">Dark Mode</p>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  Switch between light and dark theme
                </p>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={isDark}
              onClick={onToggleDark}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out ${
                isDark ? 'bg-[#00B53F]' : 'bg-gray-300 dark:bg-gray-700'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition duration-200 ease-in-out ${
                  isDark ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenChat}
            className="w-full px-5 py-4 flex items-center justify-between gap-4 hover:bg-gray-50 dark:hover:bg-gray-800/50 transition text-left"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950 flex items-center justify-center text-[#00B53F]">
                <MessageSquare className="w-4 h-4" />
              </div>
              <div>
                <p className="text-sm font-semibold text-gray-900 dark:text-white">
                  Customer & Seller Chats
                </p>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  Reply to buyers and message sellers directly
                </p>
              </div>
            </div>
            <span className="text-xs font-bold text-[#00B53F]">Open</span>
          </button>
        </div>
      </div>

      {/* My Posted Ads Section */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <Package className="w-5 h-5 text-[#00B53F]" />
            <span>My Posted Ads ({userListings.length})</span>
          </h2>
        </div>

        {userListings.length === 0 ? (
          <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 p-10 text-center shadow-2xs">
            <Package className="w-10 h-10 text-gray-300 dark:text-gray-700 mx-auto mb-3" />
            <h3 className="text-sm font-bold text-gray-900 dark:text-white mb-1">
              No active ads posted yet
            </h3>
            <p className="text-xs text-gray-500 dark:text-gray-400 mb-4">
              Post phones, cars, electronics, or property to reach nearby buyers in your country.
            </p>
            <button
              type="button"
              onClick={onOpenSell}
              className="bg-[#00B53F] hover:bg-[#009b35] text-white px-5 py-2.5 rounded-xl text-xs font-bold transition shadow-xs"
            >
              Post Your First Ad
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {userListings.map((item) => {
              const isPending = isListingPendingReview(item);
              const isSuspended = item.status === 'suspended';
              return (
              <div
                key={item.id}
                className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 overflow-hidden shadow-2xs flex flex-col"
              >
                <div
                  onClick={() => onSelectListing(item)}
                  className="flex gap-3 p-3 cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800/50 transition"
                >
                  <img
                    src={item.imageUrl}
                    alt={item.title}
                    className="w-20 h-20 rounded-lg object-cover shrink-0 bg-gray-100 dark:bg-gray-800"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1.5 flex-wrap">
                      <div className="text-sm font-black text-[#00B53F]">
                        {formatUGX(item.price)}
                      </div>
                      {isSuspended ? (
                        <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-red-100 dark:bg-red-950 text-red-700 dark:text-red-300">
                          Suspended
                        </span>
                      ) : isPending ? (
                        <span className="inline-flex items-center gap-1 text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-200">
                          <Clock className="w-2.5 h-2.5" />
                          <span>Pending • Live in {formatRemainingReviewTime(item.autoApproveAt)}</span>
                        </span>
                      ) : (
                        <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950 text-[#00B53F]">
                          Live
                        </span>
                      )}
                    </div>
                    <h3 className="text-xs font-semibold text-gray-900 dark:text-white line-clamp-2 mt-0.5">
                      {item.title}
                    </h3>
                    <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-1">
                      {item.district}, {item.country} · {formatProductSpent(item.productAge, item.condition)} · {item.createdAt}
                    </p>
                  </div>
                </div>
                <div className="px-3 py-2 border-t border-gray-100 dark:border-gray-800 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-3">
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-gray-600 dark:text-gray-300">
                      <Eye className="w-3.5 h-3.5 text-[#00B53F]" />
                      <span>{(item.views || 0).toLocaleString()} views</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => onSelectListing(item)}
                      className="font-semibold text-[#00B53F] hover:underline"
                    >
                      View Ad
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteListing(item.id)}
                    className="text-red-500 hover:text-red-600 flex items-center gap-1 font-semibold"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Remove</span>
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
