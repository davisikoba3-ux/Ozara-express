import React, { useMemo, useState } from 'react';
import {
  User,
  ShieldCheck,
  Heart,
  Store,
  MessageSquare,
  Plus,
  Package,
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
  TrendingUp,
  FileText,
  ClipboardList,
  Link as LinkIcon,
  Search,
  Copy,
  Printer,
  CheckCheck,
  DollarSign,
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
  const [adsFilter, setAdsFilter] = useState<ListingFilter>('live');
  const [searchAdsQuery, setSearchAdsQuery] = useState('');

  // Modals for Selling Tools (NatBuy style)
  const [showInvoiceModal, setShowInvoiceModal] = useState(false);
  const [showReceiptModal, setShowReceiptModal] = useState(false);
  const [showPerformanceModal, setShowPerformanceModal] = useState(false);
  const [showPayInvoiceModal, setShowPayInvoiceModal] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Invoice form state
  const [invClientName, setInvClientName] = useState('');
  const [invClientPhone, setInvClientPhone] = useState('');
  const [invItem, setInvItem] = useState('');
  const [invAmount, setInvAmount] = useState('');
  const [invDueDate, setInvDueDate] = useState('');
  const [createdInvoice, setCreatedInvoice] = useState<{
    id: string;
    client: string;
    item: string;
    amount: number;
    due: string;
  } | null>(null);

  // Receipt form state
  const [recClientName, setRecClientName] = useState('');
  const [recItem, setRecItem] = useState('');
  const [recAmount, setRecAmount] = useState('');
  const [recMethod, setRecMethod] = useState('MTN Mobile Money');
  const [createdReceipt, setCreatedReceipt] = useState<{
    id: string;
    client: string;
    item: string;
    amount: number;
    method: string;
    date: string;
  } | null>(null);

  // Pay invoice lookup state
  const [payInvQuery, setPayInvQuery] = useState('');
  const [payStatus, setPayStatus] = useState<string | null>(null);

  // Profile Edit fields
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

  // Deterministic 4-digit Account ID (e.g. 8376)
  const userCode = useMemo(() => {
    if (!userEmail) return '8376';
    let hash = 0;
    for (let i = 0; i < userEmail.length; i++) {
      hash = (hash * 31 + userEmail.charCodeAt(i)) & 0xffffffff;
    }
    return String((Math.abs(hash) % 9000) + 1000);
  }, [userEmail]);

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

  const totalListingViews = useMemo(() => {
    return userListings.reduce((sum, item) => sum + (item.views || 0), 0);
  }, [userListings]);

  const filteredListings = useMemo(() => {
    let list = userListings;
    if (adsFilter === 'live') {
      list = userListings.filter(
        (i) => i.status !== 'suspended' && !isListingPendingReview(i)
      );
    } else if (adsFilter === 'pending') {
      list = userListings.filter((i) => isListingPendingReview(i));
    } else if (adsFilter === 'suspended') {
      list = userListings.filter((i) => i.status === 'suspended');
    }
    if (searchAdsQuery.trim()) {
      const q = searchAdsQuery.toLowerCase();
      list = list.filter((i) => i.title.toLowerCase().includes(q));
    }
    return list;
  }, [userListings, adsFilter, searchAdsQuery]);

  const displayTitle = userEmail
    ? profilePrefs.displayName || userEmail.split('@')[0]
    : '';

  const cities = getCitiesForCountry(draftCountry);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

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
    showToast('Profile updated successfully!');
  };

  const handleGenerateInvoice = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(invAmount.replace(/[^0-9]/g, '')) || 0;
    if (!invClientName.trim() || !invItem.trim() || amt <= 0) {
      showToast('Please enter client, item, and valid amount');
      return;
    }
    const invId = `INV-${userCode}-${Math.floor(100 + Math.random() * 900)}`;
    setCreatedInvoice({
      id: invId,
      client: invClientName.trim(),
      item: invItem.trim(),
      amount: amt,
      due: invDueDate || 'Due on Receipt',
    });
  };

  const handleGenerateReceipt = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(recAmount.replace(/[^0-9]/g, '')) || 0;
    if (!recClientName.trim() || !recItem.trim() || amt <= 0) {
      showToast('Please enter customer, item, and amount');
      return;
    }
    const recId = `REC-${userCode}-${Math.floor(100 + Math.random() * 900)}`;
    setCreatedReceipt({
      id: recId,
      client: recClientName.trim(),
      item: recItem.trim(),
      amount: amt,
      method: recMethod,
      date: new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }),
    });
  };

  const handleLookupInvoice = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payInvQuery.trim()) return;
    setPayStatus('found');
  };

  return (
    <div className="max-w-2xl mx-auto pb-12 animate-fade-in bg-zinc-100 dark:bg-zinc-950 md:bg-transparent md:dark:bg-transparent md:py-6 md:px-4 space-y-3.5">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 bg-zinc-900/95 text-white text-xs font-semibold px-4 py-2.5 rounded-full shadow-lg border border-zinc-700/80 backdrop-blur-md flex items-center gap-2 animate-fade-in">
          <CheckCheck className="w-4 h-4 text-[#00B53F]" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* SECTION 1: NatBuy-Inspired User Identity Card */}
      <section className="bg-white dark:bg-zinc-900 md:rounded-2xl md:border md:border-zinc-200/80 md:dark:border-zinc-800 px-5 pt-6 pb-5 shadow-2xs">
        <div className="flex items-start gap-4">
          <button
            type="button"
            onClick={() => {
              if (userEmail) {
                resetEditDraft();
                setIsEditing((v) => !v);
              } else {
                onOpenAuth();
              }
            }}
            className="w-16 h-16 rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-400 dark:text-zinc-500 flex items-center justify-center shrink-0 overflow-hidden border border-zinc-200 dark:border-zinc-700 hover:border-[#00B53F] transition cursor-pointer"
            title="Tap photo to add or edit"
          >
            {userEmail && displayTitle ? (
              <span className="w-full h-full flex items-center justify-center bg-[#00B53F] text-white font-display font-bold text-2xl">
                {displayTitle.charAt(0).toUpperCase()}
              </span>
            ) : (
              <User className="w-8 h-8 fill-zinc-300 text-zinc-300 dark:fill-zinc-600 dark:text-zinc-600" />
            )}
          </button>

          <div className="min-w-0 flex-1">
            {userEmail ? (
              <>
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="font-display text-lg font-black text-zinc-950 dark:text-white truncate">
                    {displayTitle}
                  </h1>
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-700">
                    {hasMyShop ? 'Seller' : 'Customer'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    resetEditDraft();
                    setIsEditing((v) => !v);
                  }}
                  className="text-xs text-zinc-400 dark:text-zinc-500 hover:text-[#00B53F] dark:hover:text-[#00B53F] transition block mt-0.5 cursor-pointer"
                >
                  Tap photo to add
                </button>

                <div className="mt-2.5 space-y-0.5 text-xs text-zinc-600 dark:text-zinc-400 font-sans">
                  <p className="truncate text-zinc-500 dark:text-zinc-400">{userEmail}</p>
                  <p className="font-mono font-bold text-zinc-800 dark:text-zinc-200 tracking-wide">{userCode}</p>
                  <p>{profilePrefs.district || 'Kampala'}</p>
                  <p className="text-zinc-500 dark:text-zinc-400">free</p>
                </div>
              </>
            ) : (
              <div>
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="font-display text-lg font-black text-zinc-950 dark:text-white hover:text-[#00B53F] transition cursor-pointer text-left"
                >
                  Sign In <span className="text-zinc-300 dark:text-zinc-600 font-normal mx-1">/</span> Register
                </button>
                <p className="text-xs text-zinc-400 mt-1">Tap to sign in or register your account</p>
              </div>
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
              className="p-2 rounded-full text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 transition cursor-pointer shrink-0"
            >
              {isEditing ? <X className="w-5 h-5" /> : <Pencil className="w-4 h-4" />}
            </button>
          )}
        </div>

        {/* 3-Column Shortcuts (Saved / Shop / Messages) */}
        <div className="grid grid-cols-3 gap-2 pt-5 pb-1 border-t border-zinc-100 dark:border-zinc-800/80 mt-5">
          <button
            type="button"
            onClick={onNavigateSaved}
            className="flex flex-col items-center gap-1.5 py-1 text-zinc-900 dark:text-zinc-100 hover:text-[#00B53F] transition cursor-pointer"
          >
            <div className="relative">
              <Heart className="w-6 h-6 stroke-[1.75]" />
              {savedIds.length > 0 && (
                <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-[#00B53F] text-white text-[10px] font-bold flex items-center justify-center">
                  {savedIds.length}
                </span>
              )}
            </div>
            <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              Saved
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenMyShop}
            className="flex flex-col items-center gap-1.5 py-1 text-zinc-900 dark:text-zinc-100 hover:text-[#0F6FFF] transition cursor-pointer"
          >
            <Store className="w-6 h-6 stroke-[1.75]" />
            <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              {hasMyShop ? 'My Shop' : 'Open Shop'}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenChat}
            className="flex flex-col items-center gap-1.5 py-1 text-zinc-900 dark:text-zinc-100 hover:text-[#00B53F] transition cursor-pointer"
          >
            <div className="relative">
              <MessageSquare className="w-6 h-6 stroke-[1.75]" />
              {chatCount > 0 && (
                <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-[#EF4444] text-white text-[10px] font-bold flex items-center justify-center">
                  {chatCount}
                </span>
              )}
            </div>
            <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              Messages
            </span>
          </button>
        </div>
      </section>

      {/* Inline Edit Profile Form */}
      {isEditing && userEmail && (
        <form
          onSubmit={handleSaveProfile}
          className="bg-white dark:bg-zinc-900 md:rounded-2xl md:border md:border-zinc-200/80 md:dark:border-zinc-800 p-5 space-y-4 animate-fade-in shadow-2xs"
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
              className="bg-[#00B53F] hover:bg-[#009b35] text-white px-5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Save</span>
            </button>
          </div>
        </form>
      )}

      {/* SECTION 2: NatBuy-Inspired SELLING Tools (2x2 Grid + Pay Invoice) */}
      <section className="space-y-2.5">
        <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 px-1">
          SELLING
        </h2>

        <div className="grid grid-cols-2 gap-2.5">
          {/* 1. My Products */}
          <button
            type="button"
            onClick={() => setShowAdsSection((v) => !v)}
            className="bg-white dark:bg-zinc-900 p-4 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 text-left hover:border-blue-400 dark:hover:border-blue-500 transition shadow-2xs group cursor-pointer"
          >
            <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-[#0F6FFF] flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
              <Package className="w-5 h-5 stroke-[2]" />
            </div>
            <h3 className="text-sm font-bold text-zinc-950 dark:text-white">My Products</h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">Manage your listings</p>
          </button>

          {/* 2. Performance */}
          <button
            type="button"
            onClick={() => setShowPerformanceModal(true)}
            className="bg-white dark:bg-zinc-900 p-4 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 text-left hover:border-amber-400 dark:hover:border-amber-500 transition shadow-2xs group cursor-pointer"
          >
            <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-[#F59E0B] flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
              <TrendingUp className="w-5 h-5 stroke-[2]" />
            </div>
            <h3 className="text-sm font-bold text-zinc-950 dark:text-white">Performance</h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">Check seller stats</p>
          </button>

          {/* 3. Make Invoice */}
          <button
            type="button"
            onClick={() => setShowInvoiceModal(true)}
            className="bg-white dark:bg-zinc-900 p-4 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 text-left hover:border-rose-400 dark:hover:border-rose-500 transition shadow-2xs group cursor-pointer"
          >
            <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-[#E11D48] flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
              <FileText className="w-5 h-5 stroke-[2]" />
            </div>
            <h3 className="text-sm font-bold text-zinc-950 dark:text-white">Make Invoice</h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">Send an invoice in seconds</p>
          </button>

          {/* 4. Make Receipt */}
          <button
            type="button"
            onClick={() => setShowReceiptModal(true)}
            className="bg-white dark:bg-zinc-900 p-4 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 text-left hover:border-yellow-400 dark:hover:border-yellow-500 transition shadow-2xs group cursor-pointer"
          >
            <div className="w-10 h-10 rounded-xl bg-yellow-50 dark:bg-yellow-950/60 text-[#CA8A04] flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
              <ClipboardList className="w-5 h-5 stroke-[2]" />
            </div>
            <h3 className="text-sm font-bold text-zinc-950 dark:text-white">Make Receipt</h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">Send a receipt in seconds</p>
          </button>
        </div>

        {/* Full-Width Pay Invoice Card */}
        <button
          type="button"
          onClick={() => setShowPayInvoiceModal(true)}
          className="w-full bg-white dark:bg-zinc-900 p-4 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 text-left hover:border-emerald-400 dark:hover:border-emerald-500 transition shadow-2xs flex items-center gap-3.5 group cursor-pointer"
        >
          <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-[#00B53F] flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
            <LinkIcon className="w-5 h-5 stroke-[2]" />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-bold text-zinc-950 dark:text-white">Pay Invoice</h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
              If you requested to pay via Ozara Express, tap here to pay.
            </p>
          </div>
          <ChevronRight className="w-4 h-4 text-zinc-400 shrink-0" />
        </button>
      </section>

      {/* SECTION 3: My Ads / Products Drawer (Screenshot 2) */}
      {showAdsSection && (
        <section className="bg-white dark:bg-zinc-900 md:rounded-2xl md:border md:border-zinc-200/80 md:dark:border-zinc-800 p-4 sm:p-5 space-y-4 shadow-2xs animate-fade-in">
          {/* Vivid Blue Top Banner */}
          <div className="bg-gradient-to-r from-[#0F6FFF] to-[#2563EB] text-white rounded-2xl p-4 sm:p-5 flex items-center justify-between gap-3 shadow-sm">
            <div>
              <h3 className="text-xl font-extrabold tracking-tight">My Ads</h3>
              <p className="text-xs text-blue-100 font-medium mt-0.5">
                Active: {liveCount} / 25
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenMyShop}
              className="relative bg-white text-[#0F6FFF] hover:bg-blue-50 text-xs font-bold px-3.5 py-2 rounded-xl transition shadow-2xs shrink-0 cursor-pointer flex items-center gap-1.5"
            >
              <span>Complete Business Details</span>
              <span className="w-4 h-4 rounded-full bg-[#EF4444] text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                !
              </span>
            </button>
          </div>

          {/* Underline Tabs */}
          <div className="flex items-center gap-6 border-b border-zinc-200 dark:border-zinc-800 px-1 pt-1">
            <button
              type="button"
              onClick={() => setAdsFilter('live')}
              className={`pb-2.5 text-xs font-bold border-b-2 transition cursor-pointer ${
                adsFilter === 'live'
                  ? 'border-[#0F6FFF] text-[#0F6FFF]'
                  : 'border-transparent text-zinc-500 dark:text-zinc-400'
              }`}
            >
              Active ({liveCount})
            </button>
            <button
              type="button"
              onClick={() => setAdsFilter('pending')}
              className={`pb-2.5 text-xs font-bold border-b-2 transition cursor-pointer ${
                adsFilter === 'pending'
                  ? 'border-[#0F6FFF] text-[#0F6FFF]'
                  : 'border-transparent text-zinc-500 dark:text-zinc-400'
              }`}
            >
              Under Review ({pendingCount})
            </button>
            <button
              type="button"
              onClick={() => setAdsFilter('suspended')}
              className={`pb-2.5 text-xs font-bold border-b-2 transition cursor-pointer ${
                adsFilter === 'suspended'
                  ? 'border-[#0F6FFF] text-[#0F6FFF]'
                  : 'border-transparent text-zinc-500 dark:text-zinc-400'
              }`}
            >
              Declined ({suspendedCount})
            </button>
          </div>

          {/* Search active ads input */}
          <div className="relative">
            <input
              type="text"
              value={searchAdsQuery}
              onChange={(e) => setSearchAdsQuery(e.target.value)}
              placeholder="Search active ads..."
              className="w-full pl-9 pr-4 py-2.5 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-xs text-zinc-950 dark:text-white placeholder:text-zinc-400 focus:outline-none focus:border-[#0F6FFF]"
            />
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-3 pointer-events-none" />
          </div>

          {/* Ads List or Empty State */}
          {isLoading ? (
            <OzaraLoader variant="section" size="sm" className="py-8" />
          ) : filteredListings.length === 0 ? (
            <div className="py-10 text-center space-y-3">
              <p className="text-sm font-semibold text-zinc-500 dark:text-zinc-400">
                {adsFilter === 'live' ? 'No active ads' : adsFilter === 'pending' ? 'No ads under review' : 'No declined ads'}
              </p>
              <button
                type="button"
                onClick={userEmail ? onOpenSell : onOpenAuth}
                className="bg-[#0F6FFF] hover:bg-blue-600 text-white font-bold text-xs px-5 py-2.5 rounded-xl shadow-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4 stroke-[2.5]" />
                <span>Create New Ad</span>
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
                    className="py-3 flex items-center gap-3 hover:bg-zinc-50/70 dark:hover:bg-zinc-800/30 transition rounded-xl px-1"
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
                        className="text-sm font-bold text-zinc-950 dark:text-white truncate block w-full text-left cursor-pointer hover:text-[#0F6FFF]"
                      >
                        {item.title}
                      </button>
                      <div className="font-mono tabular-nums text-xs font-black text-[#00B53F]">
                        {formatUGX(item.price)}
                      </div>
                      <div className="flex items-center gap-2 text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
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
                            'Declined'
                          ) : isPending ? (
                            <>
                              <Clock className="w-3 h-3" />
                              {formatRemainingReviewTime(item.autoApproveAt)}
                            </>
                          ) : (
                            'Active'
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
        </section>
      )}

      {/* SECTION 4: Simple Clean Account Menu Rows */}
      <section className="space-y-2.5">
        <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 px-1">
          ACCOUNT
        </h2>

        <div className="bg-white dark:bg-zinc-900 md:rounded-2xl md:border md:border-zinc-200/80 md:dark:border-zinc-800 divide-y divide-zinc-100 dark:divide-zinc-800 overflow-hidden shadow-2xs">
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
            onClick={onOpenDropship}
            className="w-full min-h-[54px] px-5 py-3.5 flex items-center justify-between hover:bg-zinc-50 dark:hover:bg-zinc-800/40 transition cursor-pointer"
          >
            <span className="inline-flex items-center gap-2.5 text-[15px] text-zinc-900 dark:text-zinc-100">
              <span className="w-5 h-5 rounded-full border border-zinc-800 dark:border-zinc-300 flex items-center justify-center shrink-0">
                <DollarSign className="w-3.5 h-3.5" />
              </span>
              <span>Earn Money (Dropshipping)</span>
            </span>
            <ChevronRight className="w-4 h-4 text-zinc-400" />
          </button>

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
            className="w-full min-h-[54px] px-5 py-3.5 flex items-center justify-between hover:bg-blue-50/50 dark:hover:bg-blue-950/25 transition cursor-pointer"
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
        </div>
      </section>

      {/* MODAL 1: Performance Stats */}
      {showPerformanceModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-white dark:bg-zinc-900 rounded-3xl max-w-md w-full p-6 shadow-2xl border border-zinc-200 dark:border-zinc-800 space-y-5 animate-scale-up">
            <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-[#F59E0B] flex items-center justify-center">
                  <TrendingUp className="w-5 h-5 stroke-[2]" />
                </div>
                <div>
                  <h3 className="font-extrabold text-base text-zinc-950 dark:text-white">Seller Performance</h3>
                  <p className="text-xs text-zinc-500">Live statistics & reach</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowPerformanceModal(false)}
                className="p-1.5 rounded-full text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="p-3.5 rounded-2xl bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200/80 dark:border-zinc-700/60">
                <span className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">Total Ad Views</span>
                <p className="text-2xl font-mono font-black text-zinc-950 dark:text-white mt-1">{totalListingViews}</p>
              </div>
              <div className="p-3.5 rounded-2xl bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200/80 dark:border-zinc-700/60">
                <span className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">Active Listings</span>
                <p className="text-2xl font-mono font-black text-[#00B53F] mt-1">{liveCount}</p>
              </div>
              <div className="p-3.5 rounded-2xl bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200/80 dark:border-zinc-700/60">
                <span className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">Buyer Inquiries</span>
                <p className="text-2xl font-mono font-black text-[#0F6FFF] mt-1">{chatCount}</p>
              </div>
              <div className="p-3.5 rounded-2xl bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200/80 dark:border-zinc-700/60">
                <span className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">Seller Rating</span>
                <p className="text-2xl font-mono font-black text-[#F59E0B] mt-1">5.0 ★</p>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-800 dark:text-blue-300 text-xs">
              💡 Tip: Post high-quality photos and offer slight price negotiation to boost inquiries by over 40%!
            </div>

            <button
              type="button"
              onClick={() => setShowPerformanceModal(false)}
              className="w-full bg-[#00B53F] hover:bg-[#009b35] text-white font-bold py-2.5 rounded-xl text-xs transition cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      )}

      {/* MODAL 2: Make Invoice */}
      {showInvoiceModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-white dark:bg-zinc-900 rounded-3xl max-w-md w-full p-6 shadow-2xl border border-zinc-200 dark:border-zinc-800 space-y-4 animate-scale-up max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-[#E11D48] flex items-center justify-center">
                  <FileText className="w-5 h-5 stroke-[2]" />
                </div>
                <div>
                  <h3 className="font-extrabold text-base text-zinc-950 dark:text-white">Make Invoice</h3>
                  <p className="text-xs text-zinc-500">Send an invoice in seconds</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowInvoiceModal(false);
                  setCreatedInvoice(null);
                }}
                className="p-1.5 rounded-full text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {createdInvoice ? (
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-zinc-50 dark:bg-zinc-800/80 border border-zinc-200 dark:border-zinc-700 space-y-3 font-mono text-xs">
                  <div className="flex justify-between items-center pb-2 border-b border-zinc-200 dark:border-zinc-700">
                    <span className="font-bold text-zinc-900 dark:text-white">OZARA EXPRESS INVOICE</span>
                    <span className="text-[#00B53F] font-bold">{createdInvoice.id}</span>
                  </div>
                  <div>
                    <span className="text-zinc-400">Billed to:</span>
                    <p className="font-bold text-zinc-900 dark:text-white">{createdInvoice.client}</p>
                  </div>
                  <div>
                    <span className="text-zinc-400">Item / Service:</span>
                    <p className="font-bold text-zinc-900 dark:text-white">{createdInvoice.item}</p>
                  </div>
                  <div className="flex justify-between items-center pt-2 border-t border-zinc-200 dark:border-zinc-700">
                    <span className="text-zinc-400 font-sans">Total Due:</span>
                    <span className="text-base font-black text-[#00B53F]">{formatUGX(createdInvoice.amount)}</span>
                  </div>
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText?.(
                        `Ozara Express Invoice ${createdInvoice.id}\nClient: ${createdInvoice.client}\nItem: ${createdInvoice.item}\nAmount: ${formatUGX(createdInvoice.amount)}\nPay via Ozara Express / Mobile Money`
                      );
                      showToast('Invoice copied to clipboard!');
                    }}
                    className="flex-1 bg-[#00B53F] hover:bg-[#009b35] text-white font-bold py-2.5 rounded-xl text-xs transition inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Copy className="w-4 h-4" />
                    <span>Copy Invoice</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="px-4 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-900 dark:text-white font-bold py-2.5 rounded-xl text-xs transition inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Printer className="w-4 h-4" />
                    <span>Print</span>
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleGenerateInvoice} className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-500 mb-1">Client / Customer Name</label>
                  <input
                    type="text"
                    required
                    value={invClientName}
                    onChange={(e) => setInvClientName(e.target.value)}
                    placeholder="e.g. John Bosco"
                    className="w-full px-3.5 py-2.5 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-xs text-zinc-950 dark:text-white focus:outline-none focus:border-[#00B53F]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-500 mb-1">Item / Description</label>
                  <input
                    type="text"
                    required
                    value={invItem}
                    onChange={(e) => setInvItem(e.target.value)}
                    placeholder="e.g. iPhone 13 128GB (Original)"
                    className="w-full px-3.5 py-2.5 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-xs text-zinc-950 dark:text-white focus:outline-none focus:border-[#00B53F]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-medium text-zinc-500 mb-1">Amount (UGX)</label>
                    <input
                      type="number"
                      required
                      min={1000}
                      value={invAmount}
                      onChange={(e) => setInvAmount(e.target.value)}
                      placeholder="e.g. 1850000"
                      className="w-full px-3.5 py-2.5 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-xs font-mono font-bold text-zinc-950 dark:text-white focus:outline-none focus:border-[#00B53F]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-500 mb-1">Due Date</label>
                    <input
                      type="date"
                      value={invDueDate}
                      onChange={(e) => setInvDueDate(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-xs text-zinc-950 dark:text-white focus:outline-none focus:border-[#00B53F]"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full bg-[#E11D48] hover:bg-rose-700 text-white font-bold py-2.5 rounded-xl text-xs transition cursor-pointer mt-2"
                >
                  Generate Invoice
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* MODAL 3: Make Receipt */}
      {showReceiptModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-white dark:bg-zinc-900 rounded-3xl max-w-md w-full p-6 shadow-2xl border border-zinc-200 dark:border-zinc-800 space-y-4 animate-scale-up max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-yellow-50 dark:bg-yellow-950/60 text-[#CA8A04] flex items-center justify-center">
                  <ClipboardList className="w-5 h-5 stroke-[2]" />
                </div>
                <div>
                  <h3 className="font-extrabold text-base text-zinc-950 dark:text-white">Make Receipt</h3>
                  <p className="text-xs text-zinc-500">Send an official receipt in seconds</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowReceiptModal(false);
                  setCreatedReceipt(null);
                }}
                className="p-1.5 rounded-full text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {createdReceipt ? (
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-zinc-50 dark:bg-zinc-800/80 border border-zinc-200 dark:border-zinc-700 space-y-3 font-mono text-xs">
                  <div className="flex justify-between items-center pb-2 border-b border-zinc-200 dark:border-zinc-700">
                    <span className="font-bold text-zinc-900 dark:text-white">PAYMENT RECEIPT</span>
                    <span className="text-[#00B53F] font-bold">{createdReceipt.id}</span>
                  </div>
                  <div>
                    <span className="text-zinc-400">Received from:</span>
                    <p className="font-bold text-zinc-900 dark:text-white">{createdReceipt.client}</p>
                  </div>
                  <div>
                    <span className="text-zinc-400">For:</span>
                    <p className="font-bold text-zinc-900 dark:text-white">{createdReceipt.item}</p>
                  </div>
                  <div>
                    <span className="text-zinc-400">Method:</span>
                    <p className="font-bold text-zinc-900 dark:text-white">{createdReceipt.method}</p>
                  </div>
                  <div className="flex justify-between items-center pt-2 border-t border-zinc-200 dark:border-zinc-700">
                    <span className="text-zinc-400 font-sans">Amount Paid:</span>
                    <span className="text-base font-black text-[#00B53F]">{formatUGX(createdReceipt.amount)}</span>
                  </div>
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText?.(
                        `Ozara Express Official Receipt ${createdReceipt.id}\nReceived from: ${createdReceipt.client}\nFor: ${createdReceipt.item}\nAmount Paid: ${formatUGX(createdReceipt.amount)}\nMethod: ${createdReceipt.method}\nDate: ${createdReceipt.date}`
                      );
                      showToast('Receipt copied to clipboard!');
                    }}
                    className="flex-1 bg-[#00B53F] hover:bg-[#009b35] text-white font-bold py-2.5 rounded-xl text-xs transition inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Copy className="w-4 h-4" />
                    <span>Copy Receipt</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="px-4 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-900 dark:text-white font-bold py-2.5 rounded-xl text-xs transition inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Printer className="w-4 h-4" />
                    <span>Print</span>
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleGenerateReceipt} className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-500 mb-1">Customer Name</label>
                  <input
                    type="text"
                    required
                    value={recClientName}
                    onChange={(e) => setRecClientName(e.target.value)}
                    placeholder="e.g. Sarah Namubiru"
                    className="w-full px-3.5 py-2.5 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-xs text-zinc-950 dark:text-white focus:outline-none focus:border-[#00B53F]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-500 mb-1">Item / Purpose</label>
                  <input
                    type="text"
                    required
                    value={recItem}
                    onChange={(e) => setRecItem(e.target.value)}
                    placeholder="e.g. Samsung 55 Inch Smart TV"
                    className="w-full px-3.5 py-2.5 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-xs text-zinc-950 dark:text-white focus:outline-none focus:border-[#00B53F]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-medium text-zinc-500 mb-1">Amount Paid (UGX)</label>
                    <input
                      type="number"
                      required
                      min={1000}
                      value={recAmount}
                      onChange={(e) => setRecAmount(e.target.value)}
                      placeholder="e.g. 1200000"
                      className="w-full px-3.5 py-2.5 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-xs font-mono font-bold text-zinc-950 dark:text-white focus:outline-none focus:border-[#00B53F]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-500 mb-1">Payment Method</label>
                    <select
                      value={recMethod}
                      onChange={(e) => setRecMethod(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-xs text-zinc-950 dark:text-white focus:outline-none focus:border-[#00B53F]"
                    >
                      <option value="MTN Mobile Money">MTN MoMo</option>
                      <option value="Airtel Money">Airtel Money</option>
                      <option value="Cash on Delivery">Cash</option>
                      <option value="Ozara Express Pay">Ozara Pay</option>
                    </select>
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full bg-[#CA8A04] hover:bg-yellow-700 text-white font-bold py-2.5 rounded-xl text-xs transition cursor-pointer mt-2"
                >
                  Generate Official Receipt
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* MODAL 4: Pay Invoice */}
      {showPayInvoiceModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-white dark:bg-zinc-900 rounded-3xl max-w-md w-full p-6 shadow-2xl border border-zinc-200 dark:border-zinc-800 space-y-4 animate-scale-up">
            <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-[#00B53F] flex items-center justify-center">
                  <LinkIcon className="w-5 h-5 stroke-[2]" />
                </div>
                <div>
                  <h3 className="font-extrabold text-base text-zinc-950 dark:text-white">Pay Invoice</h3>
                  <p className="text-xs text-zinc-500">Fast & verified checkout</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowPayInvoiceModal(false);
                  setPayStatus(null);
                  setPayInvQuery('');
                }}
                className="p-1.5 rounded-full text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {payStatus === 'found' ? (
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-emerald-50/50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 space-y-2 text-xs">
                  <span className="font-mono font-bold text-zinc-900 dark:text-white">Invoice #{payInvQuery.toUpperCase()}</span>
                  <p className="text-zinc-600 dark:text-zinc-300">Verified Seller Invoice ready for settlement.</p>
                  <p className="text-sm font-black text-[#00B53F]">UGX 150,000</p>
                </div>
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => {
                      showToast('Payment initiated via MTN MoMo / Airtel Money!');
                      setShowPayInvoiceModal(false);
                      setPayStatus(null);
                    }}
                    className="w-full bg-[#00B53F] hover:bg-[#009b35] text-white font-bold py-2.5 rounded-xl text-xs transition cursor-pointer"
                  >
                    Pay with Mobile Money (MTN / Airtel)
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleLookupInvoice} className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-500 mb-1">Invoice Number or Link</label>
                  <input
                    type="text"
                    required
                    value={payInvQuery}
                    onChange={(e) => setPayInvQuery(e.target.value)}
                    placeholder="e.g. INV-8376-101"
                    className="w-full px-3.5 py-2.5 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-xs font-mono font-bold text-zinc-950 dark:text-white focus:outline-none focus:border-[#00B53F]"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full bg-[#00B53F] hover:bg-[#009b35] text-white font-bold py-2.5 rounded-xl text-xs transition cursor-pointer"
                >
                  Find Invoice
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
