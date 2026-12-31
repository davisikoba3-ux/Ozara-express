import React, { useMemo, useState } from 'react';
import {
  User,
  ShieldCheck,
  Heart,
  Store,
  MessageSquare,
  Plus,
  Package,
  Truck,
  CheckSquare,
  DollarSign,
  ChevronRight,
  Trash2,
  Pencil,
  Check,
  Shield,
  Eye,
  Clock,
  X,
  ArrowUpRight,
  Moon,
  Sun,
  LogOut,
  Bike,
  Navigation,
} from 'lucide-react';
import { Listing, UserProfilePrefs } from '../types';
import { WORLD_COUNTRIES, getCitiesForCountry } from '../data/locations';
import { formatUGX } from '../utils/format';
import { normalizePhoneInput, validatePhoneNumber } from '../utils/phone';
import { isListingPendingReview, formatRemainingReviewTime } from '../utils/listingStatus';
import { formatProductSpent } from '../utils/presence';
import { SmartImage } from './SmartImage';
import { OzaraLoader } from './OzaraLoader';

interface AccountViewProps {
  userListings: Listing[];
  isLoading?: boolean;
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
  onOpenMyShop: () => void;
  hasMyShop?: boolean;
}

type ListingFilter = 'all' | 'live' | 'pending' | 'suspended';

const EXPERIENCE_OPTIONS = ['5+ yrs', '3-4 yrs', '1-2 yrs', 'New'];

export const AccountView: React.FC<AccountViewProps> = ({
  userListings,
  isLoading = false,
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
  onOpenMyShop,
  hasMyShop = false,
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [showAdsSection, setShowAdsSection] = useState(false);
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

  const pendingCount = useMemo(
    () => userListings.filter((item) => isListingPendingReview(item)).length,
    [userListings]
  );

  const suspendedCount = useMemo(
    () => userListings.filter((item) => item.status === 'suspended').length,
    [userListings]
  );

  const liveCount = useMemo(
    () =>
      userListings.filter(
        (item) => item.status !== 'suspended' && !isListingPendingReview(item)
      ).length,
    [userListings]
  );

  const filteredListings = useMemo(() => {
    if (adsFilter === 'live') {
      return userListings.filter(
        (i) => i.status !== 'suspended' && !isListingPendingReview(i)
      );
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
    : '';

  const cities = getCitiesForCountry(draftCountry);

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

  const openAdsWithFilter = (filter: ListingFilter) => {
    setAdsFilter(filter);
    setShowAdsSection(true);
  };

  return (
    <div className="max-w-2xl mx-auto pb-8 animate-fade-in bg-zinc-100 dark:bg-zinc-950 md:bg-transparent md:dark:bg-transparent md:py-6 md:px-4 space-y-2.5 md:space-y-3.5">
      {/* BAND 1: Clean Identity + 3-Column Outline Shortcuts */}
      <section className="bg-white dark:bg-zinc-900 md:rounded-2xl md:border md:border-zinc-200/80 md:dark:border-zinc-800 px-5 pt-6 pb-5">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-400 dark:text-zinc-500 flex items-center justify-center shrink-0 overflow-hidden">
            {userEmail && displayTitle ? (
              <span className="w-full h-full flex items-center justify-center bg-[#00B53F] text-white font-display font-bold text-xl">
                {displayTitle.charAt(0).toUpperCase()}
              </span>
            ) : (
              <User className="w-7 h-7 fill-zinc-300 text-zinc-300 dark:fill-zinc-600 dark:text-zinc-600" />
            )}
          </div>

          <div className="min-w-0 flex-1">
            {userEmail ? (
              <>
                <div className="flex items-center gap-1.5 min-w-0">
                  <h1 className="font-display text-lg font-extrabold text-zinc-950 dark:text-white truncate">
                    {displayTitle}
                  </h1>
                  <ShieldCheck className="w-4 h-4 text-[#00B53F] shrink-0" />
                </div>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                  {profilePrefs.district || 'Kampala'}
                  {profilePrefs.phone ? ` · ${profilePrefs.phone}` : ''}
                </p>
              </>
            ) : (
              <button
                type="button"
                onClick={onOpenAuth}
                className="font-display text-lg font-extrabold text-zinc-950 dark:text-white hover:text-[#00B53F] transition cursor-pointer text-left"
              >
                Sign In <span className="text-zinc-300 dark:text-zinc-600 font-normal mx-1">/</span> Register
              </button>
            )}
          </div>

          {userEmail && (
            <button
              type="button"
              onClick={() => {
                resetEditDraft();
                setIsEditing((v) => !v);
              }}
              aria-label={isEditing ? 'Close edit profile' : 'Edit profile'}
              className="p-2 rounded-full text-zinc-500 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 transition cursor-pointer"
            >
              {isEditing ? <X className="w-5 h-5" /> : <Pencil className="w-4 h-4" />}
            </button>
          )}
        </div>

        {/* Clean 3-Column Outline-Icon Row (Wish List / Shop / Inbox) */}
        <div className="grid grid-cols-3 gap-2 pt-6 pb-1">
          <button
            type="button"
            onClick={onNavigateSaved}
            className="flex flex-col items-center gap-2 py-1 text-zinc-900 dark:text-zinc-100 hover:text-[#00B53F] transition cursor-pointer"
          >
            <div className="relative">
              <Heart className="w-6 h-6 stroke-[1.75]" />
              {savedIds.length > 0 && (
                <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-[#00B53F] text-white text-[10px] font-bold flex items-center justify-center">
                  {savedIds.length}
                </span>
              )}
            </div>
            <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
              Saved
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenMyShop}
            className="flex flex-col items-center gap-2 py-1 text-zinc-900 dark:text-zinc-100 hover:text-[#0F6FFF] transition cursor-pointer"
          >
            <Store className="w-6 h-6 stroke-[1.75]" />
            <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
              {hasMyShop ? 'My Shop' : 'Open Shop'}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenChat}
            className="flex flex-col items-center gap-2 py-1 text-zinc-900 dark:text-zinc-100 hover:text-[#00B53F] transition cursor-pointer"
          >
            <div className="relative">
              <MessageSquare className="w-6 h-6 stroke-[1.75]" />
              {chatCount > 0 && (
                <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-[#EF4444] text-white text-[10px] font-bold flex items-center justify-center">
                  {chatCount}
                </span>
              )}
            </div>
            <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
              Messages
            </span>
          </button>
        </div>
      </section>

      {/* Inline Edit Profile Form (only shown when tapping pencil) */}
      {isEditing && userEmail && (
        <form
          onSubmit={handleSaveProfile}
          className="bg-white dark:bg-zinc-900 md:rounded-2xl md:border md:border-zinc-200/80 md:dark:border-zinc-800 p-5 space-y-4 animate-fade-in"
        >
          <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800 pb-3">
            <h2 className="font-display text-sm font-bold text-zinc-950 dark:text-white">
              Edit Profile
            </h2>
            <button
              type="button"
              onClick={() => setIsEditing(false)}
              className="text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {profileError && (
            <div className="bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 text-xs px-3.5 py-2.5 rounded-xl">
              {profileError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                Name
              </label>
              <input
                type="text"
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                placeholder="Your full name"
                className="w-full px-3.5 py-2.5 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-sm text-zinc-950 dark:text-white focus:outline-none focus:border-[#00B53F]"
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
                placeholder="+256 7XX XXXXXX"
                className="w-full px-3.5 py-2.5 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-sm font-mono text-zinc-950 dark:text-white focus:outline-none focus:border-[#00B53F]"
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
                className="w-full px-3.5 py-2.5 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-sm font-mono text-zinc-950 dark:text-white focus:outline-none focus:border-[#00B53F]"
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
                  className="w-full px-3.5 py-2.5 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-sm text-zinc-950 dark:text-white focus:outline-none focus:border-[#00B53F]"
                >
                  {WORLD_COUNTRIES.map((c) => (
                    <option key={c.code} value={c.name}>
                      {c.name}
                    </option>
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
                className="w-full px-3.5 py-2.5 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-sm text-zinc-950 dark:text-white focus:outline-none focus:border-[#00B53F]"
              >
                {cities.map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                Experience
              </label>
              <select
                value={draftExp}
                onChange={(e) => setDraftExp(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-sm text-zinc-950 dark:text-white focus:outline-none focus:border-[#00B53F]"
              >
                {EXPERIENCE_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setIsEditing(false)}
              className="px-4 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 text-xs font-semibold text-zinc-700 dark:text-zinc-300 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="bg-[#00B53F] hover:bg-[#009b35] text-white px-5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Save</span>
            </button>
          </div>
        </form>
      )}

      {/* BAND 2: My Ads (AliExpress "My Orders" simple 4-icon strip) */}
      <section className="bg-white dark:bg-zinc-900 md:rounded-2xl md:border md:border-zinc-200/80 md:dark:border-zinc-800 overflow-hidden">
        <div className="px-5 py-4 flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800">
          <h2 className="text-[15px] font-medium text-zinc-950 dark:text-white">
            My Ads
          </h2>
          <button
            type="button"
            onClick={() => setShowAdsSection((v) => !v)}
            className="inline-flex items-center gap-1 text-xs text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 transition cursor-pointer"
          >
            <span>{showAdsSection ? 'Hide' : `View All (${userListings.length})`}</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-4 gap-1 px-2 py-6">
          <button
            type="button"
            onClick={onOpenSell}
            className="flex flex-col items-center gap-2.5 py-1 hover:opacity-80 active:scale-[0.97] transition cursor-pointer"
          >
            <span className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#00C846] to-[#00A037] text-white flex items-center justify-center shadow-xs">
              <Plus className="w-6 h-6 stroke-[2.5]" />
            </span>
            <span className="text-xs text-zinc-700 dark:text-zinc-300 font-normal">
              Sell
            </span>
          </button>

          <button
            type="button"
            onClick={() => openAdsWithFilter('live')}
            className="flex flex-col items-center gap-2.5 py-1 hover:opacity-80 active:scale-[0.97] transition cursor-pointer"
          >
            <span className="relative w-11 h-11 rounded-2xl bg-gradient-to-br from-[#3B82F6] to-[#0F6FFF] text-white flex items-center justify-center shadow-xs">
              <Package className="w-5 h-5" />
              {liveCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-zinc-950 text-white text-[10px] font-bold flex items-center justify-center">
                  {liveCount}
                </span>
              )}
            </span>
            <span className="text-xs text-zinc-700 dark:text-zinc-300 font-normal">
              Live Ads
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenRiderJobs}
            className="flex flex-col items-center gap-2.5 py-1 hover:opacity-80 active:scale-[0.97] transition cursor-pointer"
          >
            <span className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#FF7849] to-[#F94D1E] text-white flex items-center justify-center shadow-xs">
              <Truck className="w-5 h-5" />
            </span>
            <span className="text-xs text-zinc-700 dark:text-zinc-300 font-normal">
              Delivery
            </span>
          </button>

          <button
            type="button"
            onClick={() => openAdsWithFilter('pending')}
            className="flex flex-col items-center gap-2.5 py-1 hover:opacity-80 active:scale-[0.97] transition cursor-pointer"
          >
            <span className="relative w-11 h-11 rounded-2xl bg-gradient-to-br from-[#FBBF24] to-[#F59E0B] text-white flex items-center justify-center shadow-xs">
              <CheckSquare className="w-5 h-5" />
              {pendingCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-zinc-950 text-white text-[10px] font-bold flex items-center justify-center">
                  {pendingCount}
                </span>
              )}
            </span>
            <span className="text-xs text-zinc-700 dark:text-zinc-300 font-normal">
              Review
            </span>
          </button>
        </div>

        {/* Bottom Hairline Action Row inside Band 2 */}
        <button
          type="button"
          onClick={onOpenDropship}
          className="w-full px-5 py-3.5 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between gap-3 hover:bg-zinc-50 dark:hover:bg-zinc-800/40 transition cursor-pointer"
        >
          <span className="inline-flex items-center gap-2.5 text-sm text-zinc-900 dark:text-zinc-100">
            <span className="w-5 h-5 rounded-full border border-zinc-800 dark:border-zinc-300 flex items-center justify-center shrink-0">
              <DollarSign className="w-3.5 h-3.5" />
            </span>
            <span>Earn Money (Dropshipping)</span>
          </span>
          <ChevronRight className="w-4 h-4 text-zinc-400 shrink-0" />
        </button>

        {/* Expandable My Ads List */}
        {showAdsSection && (
          <div className="border-t border-zinc-100 dark:border-zinc-800">
            {!isLoading && userListings.length > 0 && (
              <div className="px-5 pt-3 flex items-center gap-5 overflow-x-auto scrollbar-none border-b border-zinc-100 dark:border-zinc-800">
                {(
                  [
                    { id: 'all', label: 'All', count: userListings.length },
                    { id: 'live', label: 'Live', count: liveCount },
                    { id: 'pending', label: 'Pending', count: pendingCount },
                    { id: 'suspended', label: 'Suspended', count: suspendedCount },
                  ] as const
                )
                  .filter((t) => t.id === 'all' || t.count > 0)
                  .map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setAdsFilter(t.id)}
                      className={`pb-2.5 text-xs font-semibold border-b-2 transition whitespace-nowrap cursor-pointer ${
                        adsFilter === t.id
                          ? 'border-[#00B53F] text-zinc-950 dark:text-white'
                          : 'border-transparent text-zinc-500 dark:text-zinc-400'
                      }`}
                    >
                      {t.label} ({t.count})
                    </button>
                  ))}
              </div>
            )}

            {isLoading ? (
              <OzaraLoader variant="section" size="sm" className="py-8" />
            ) : filteredListings.length === 0 ? (
              <div className="py-8 px-6 text-center space-y-2.5">
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  {userListings.length === 0 ? 'You have no ads yet.' : 'No ads in this tab.'}
                </p>
                <button
                  type="button"
                  onClick={userEmail ? onOpenSell : onOpenAuth}
                  className="bg-[#00B53F] hover:bg-[#009b35] text-white px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
                >
                  {userEmail ? 'Post First Ad' : 'Sign in'}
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
                      className="px-4 py-3 flex items-center gap-3 hover:bg-zinc-50/70 dark:hover:bg-zinc-800/30 transition"
                    >
                      <button
                        type="button"
                        onClick={() => onSelectListing(item)}
                        className="w-14 h-14 rounded-xl overflow-hidden shrink-0 border border-zinc-200/70 dark:border-zinc-800 cursor-pointer"
                      >
                        <SmartImage
                          src={item.imageUrl}
                          alt={item.title}
                          containerClassName="relative w-full h-full overflow-hidden"
                          className="w-full h-full object-cover"
                        />
                      </button>

                      <div className="min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() => onSelectListing(item)}
                          className="text-sm font-semibold text-zinc-950 dark:text-white truncate block w-full text-left cursor-pointer"
                        >
                          {item.title}
                        </button>
                        <div className="font-mono tabular-nums text-xs font-bold text-[#00B53F]">
                          {formatUGX(item.price)}
                        </div>
                        <div className="flex items-center gap-2 text-[11px] text-zinc-500 dark:text-zinc-400">
                          <span
                            className={
                              isSuspended
                                ? 'text-red-500'
                                : isPending
                                ? 'text-amber-500 inline-flex items-center gap-0.5'
                                : 'text-[#00B53F]'
                            }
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
                          <span>·</span>
                          <span>{formatProductSpent(item.productAge, item.condition)}</span>
                          <span>·</span>
                          <span className="inline-flex items-center gap-0.5 font-mono">
                            <Eye className="w-3 h-3" />
                            {item.views || 0}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center shrink-0">
                        <button
                          type="button"
                          onClick={() => onSelectListing(item)}
                          className="p-2 text-zinc-400 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
                          aria-label="View ad"
                        >
                          <ArrowUpRight className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteListing(item.id)}
                          className="p-2 text-zinc-400 hover:text-red-500 cursor-pointer"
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
        )}
      </section>

      {/* BAND 3: Simple Clean Menu Rows (AliExpress style) */}
      <section className="bg-white dark:bg-zinc-900 md:rounded-2xl md:border md:border-zinc-200/80 md:dark:border-zinc-800 divide-y divide-zinc-100 dark:divide-zinc-800 overflow-hidden">
        {isAdmin && (
          <button
            type="button"
            onClick={onOpenAdmin}
            className="w-full min-h-[54px] px-5 py-3.5 flex items-center justify-between hover:bg-zinc-50 dark:hover:bg-zinc-800/40 transition cursor-pointer"
          >
            <span className="inline-flex items-center gap-2.5 text-[15px] font-medium text-[#00B53F]">
              <Shield className="w-4 h-4" />
              <span>Admin Console</span>
            </span>
            <ChevronRight className="w-4 h-4 text-zinc-400" />
          </button>
        )}

        <button
          type="button"
          onClick={onOpenRiderSignup}
          className="w-full min-h-[54px] px-5 py-3.5 flex items-center justify-between hover:bg-zinc-50 dark:hover:bg-zinc-800/40 transition cursor-pointer"
        >
          <span className="inline-flex items-center gap-2.5 text-[15px] text-zinc-900 dark:text-zinc-100">
            <Bike className="w-4 h-4 text-zinc-500 dark:text-zinc-400" />
            <span>Become a Rider</span>
          </span>
          <ChevronRight className="w-4 h-4 text-zinc-400" />
        </button>

        <button
          type="button"
          onClick={onOpenRiderJobs}
          className="w-full min-h-[54px] px-5 py-3.5 flex items-center justify-between hover:bg-zinc-50 dark:hover:bg-zinc-800/40 transition cursor-pointer"
        >
          <span className="inline-flex items-center gap-2.5 text-[15px] text-zinc-900 dark:text-zinc-100">
            <Navigation className="w-4 h-4 text-zinc-500 dark:text-zinc-400" />
            <span>Rider Job Map</span>
          </span>
          <ChevronRight className="w-4 h-4 text-zinc-400" />
        </button>

        <a
          href="https://www.facebook.com/profile.php?id=61597881557976"
          target="_blank"
          rel="noopener noreferrer"
          className="w-full min-h-[54px] px-5 py-3.5 flex items-center justify-between hover:bg-blue-50/50 dark:hover:bg-blue-950/25 transition"
        >
          <span className="inline-flex items-center gap-2.5 text-[15px] text-zinc-900 dark:text-zinc-100">
            <span className="w-5 h-5 rounded-full bg-[#1877F2] text-white flex items-center justify-center shrink-0">
              <svg viewBox="0 0 24 24" fill="currentColor" className="w-3.5 h-3.5" aria-hidden="true">
                <path d="M13.5 22v-8.2h2.75l.41-3.2H13.5V8.56c0-.93.26-1.56 1.59-1.56h1.7V4.14c-.3-.04-1.3-.14-2.47-.14-2.44 0-4.12 1.49-4.12 4.23v2.37H7.43v3.2h2.77V22h3.3z" />
              </svg>
            </span>
            <span>Follow us on Facebook</span>
          </span>
          <ChevronRight className="w-4 h-4 text-zinc-400" />
        </a>

        <div className="min-h-[54px] px-5 py-3.5 flex items-center justify-between">
          <span className="inline-flex items-center gap-2.5 text-[15px] text-zinc-900 dark:text-zinc-100">
            {isDark ? (
              <Moon className="w-4 h-4 text-amber-400" />
            ) : (
              <Sun className="w-4 h-4 text-zinc-500" />
            )}
            <span>Dark mode</span>
          </span>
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

        {userEmail && (
          <button
            type="button"
            onClick={onSignOut}
            className="w-full min-h-[54px] px-5 py-3.5 flex items-center justify-between hover:bg-red-50/50 dark:hover:bg-red-950/20 transition cursor-pointer"
          >
            <span className="inline-flex items-center gap-2.5 text-[15px] text-red-600 dark:text-red-400">
              <LogOut className="w-4 h-4" />
              <span>Sign out</span>
            </span>
            <ChevronRight className="w-4 h-4 text-zinc-300 dark:text-zinc-600" />
          </button>
        )}
      </section>
    </div>
  );
};
