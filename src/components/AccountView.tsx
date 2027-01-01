import React, { useMemo, useRef, useState } from 'react';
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
  Camera,
  Upload,
  Image as ImageIcon,
  Sparkles,
  Coins,
  Bell,
  Star,
  Smartphone,
  ShieldCheck as ShieldCheckIcon,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  Tag,
  BookOpen,
} from 'lucide-react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  updateDoc,
  where,
} from '../firebase';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { AppNotification, Listing, UserProfilePrefs } from '../types';
import { WORLD_COUNTRIES, getCitiesForCountry } from '../data/locations';
import { formatUGX } from '../utils/format';
import { normalizePhoneInput, validatePhoneNumber } from '../utils/phone';
import { isListingPendingReview, formatRemainingReviewTime } from '../utils/listingStatus';
import { formatProductSpent } from '../utils/presence';
import { compressShopImage } from '../data/shopThemes';
import {
  enableFcmPushNotifications,
  isNativeAndroidApk,
} from '../services/fcmNotifications';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { ConfirmDialog } from './ConfirmDialog';
import { PopupTone } from './NotificationPopup';
import { SmartImage } from './SmartImage';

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
  userUid?: string | null;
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
  onOpenBookRide?: () => void;
  onOpenShelfSprout?: () => void;
  onOpenMyShop: () => void;
  hasMyShop?: boolean;
  coinsBalance?: number;
  onOpenCoins?: () => void;
  onShowToast?: (msg: string, opts?: { title?: string; tone?: PopupTone }) => void;
}

type ListingFilter = 'all' | 'live' | 'pending' | 'suspended';

const EXPERIENCE_OPTIONS = ['5+ yrs', '3-4 yrs', '1-2 yrs', 'New'];

const PRESET_DPS = [
  {
    id: 'payet_style',
    label: 'Payet Merchant',
    url: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=400&auto=format&fit=crop&q=80',
  },
  {
    id: 'kampala_trader',
    label: 'Kampala Trader',
    url: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&auto=format&fit=crop&q=80',
  },
  {
    id: 'female_founder',
    label: 'Boutique Owner',
    url: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400&auto=format&fit=crop&q=80',
  },
  {
    id: 'tech_expert',
    label: 'Electronics Pro',
    url: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=400&auto=format&fit=crop&q=80',
  },
  {
    id: 'corporate_exec',
    label: 'Verified Seller',
    url: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=400&auto=format&fit=crop&q=80',
  },
  {
    id: 'friendly_store',
    label: 'Market Stylist',
    url: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=400&auto=format&fit=crop&q=80',
  },
];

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
  userUid = null,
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
  onOpenBookRide,
  onOpenShelfSprout,
  onOpenMyShop,
  hasMyShop = false,
  coinsBalance = 0,
  onOpenCoins,
  onShowToast,
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [showAdsSection, setShowAdsSection] = useState(false);
  const [showAllActions, setShowAllActions] = useState(false);
  const [showNotificationsModal, setShowNotificationsModal] = useState(false);
  const [showApkModal, setShowApkModal] = useState(false);
  const [adsFilter, setAdsFilter] = useState<ListingFilter>('live');
  const [searchAdsQuery, setSearchAdsQuery] = useState('');

  // Real FCM Push & Notification Inbox state
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [fcmStatus, setFcmStatus] = useState<'idle' | 'loading' | 'active' | 'notice' | 'error'>('idle');
  const [fcmMessage, setFcmMessage] = useState<string>('');
  const { isInstallable, isIOS, install: triggerInstall } = usePWAInstall();

  // DP (Display Picture) changer modal state
  const [showDpModal, setShowDpModal] = useState(false);
  const [selectedDp, setSelectedDp] = useState(profilePrefs.avatarUrl || '');
  const [isCompressingDp, setIsCompressingDp] = useState(false);
  const [customDpUrl, setCustomDpUrl] = useState('');
  const dpFileInputRef = useRef<HTMLInputElement>(null);

  // Modals for Selling Tools
  const [showInvoiceModal, setShowInvoiceModal] = useState(false);
  const [showReceiptModal, setShowReceiptModal] = useState(false);
  const [showPerformanceModal, setShowPerformanceModal] = useState(false);
  const [showPayInvoiceModal, setShowPayInvoiceModal] = useState(false);
  const [confirmInvoicePaid, setConfirmInvoicePaid] = useState(false);

  // Invoice form & real local saved ledger
  interface SavedInvoice {
    id: string;
    client: string;
    item: string;
    amount: number;
    due: string;
    paid?: boolean;
    createdAt: number;
  }
  const [savedInvoices, setSavedInvoices] = useState<SavedInvoice[]>(() => {
    try {
      const raw = localStorage.getItem('ozara_invoices_v1');
      return raw ? (JSON.parse(raw) as SavedInvoice[]) : [];
    } catch {
      return [];
    }
  });
  const [invClientName, setInvClientName] = useState('');
  const [invItem, setInvItem] = useState('');
  const [invAmount, setInvAmount] = useState('');
  const [invDueDate, setInvDueDate] = useState('');
  const [createdInvoice, setCreatedInvoice] = useState<SavedInvoice | null>(null);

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

  // Pay invoice real lookup state
  const [payInvQuery, setPayInvQuery] = useState('');
  const [payStatus, setPayStatus] = useState<'idle' | 'found' | 'not_found'>('idle');
  const [foundInvoice, setFoundInvoice] = useState<SavedInvoice | null>(null);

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
    setSelectedDp(profilePrefs.avatarUrl || '');
    setIsEditing(false);
  }, [profilePrefs, userEmail]);

  // Live Firestore notifications listener (powers Bell badge)
  React.useEffect(() => {
    if (!userUid) {
      setNotifications([]);
      return;
    }
    const q = query(
      collection(db, 'notifications'),
      where('userId', 'in', [userUid, 'all']),
      limit(25)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<AppNotification, 'id'>) }))
          .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        setNotifications(list);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'notifications');
      }
    );
    return () => unsub();
  }, [userUid]);

  // Check if user already has phone alerts enabled
  React.useEffect(() => {
    if (!userUid) {
      setFcmStatus('idle');
      return;
    }
    const q = query(
      collection(db, 'fcm_tokens'),
      where('userId', '==', userUid),
      limit(3)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        if (!snap.empty) {
          const first = snap.docs[0].data();
          if (first.enabled) {
            setFcmStatus('active');
          }
        }
      },
      () => {}
    );
    return () => unsub();
  }, [userUid]);

  const unreadNotifCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const handleEnableFcm = async () => {
    if (!userUid) {
      onOpenAuth();
      return;
    }
    setFcmStatus('loading');
    setFcmMessage('');
    const res = await enableFcmPushNotifications(userUid, (title, body) => {
      showToast(`${title}: ${body}`);
    });
    if (res.ok) {
      setFcmStatus('active');
      setFcmMessage(res.message);
      showToast(res.message);
    } else if ((res as any).reason === 'missing_vapid' || (res as any).reason === 'unsupported') {
      setFcmStatus('notice');
      setFcmMessage(res.message);
    } else {
      setFcmStatus('error');
      setFcmMessage(res.message);
    }
  };

  const handleMarkNotifRead = async (notif: AppNotification) => {
    if (notif.read || notif.userId === 'all' || !userUid) return;
    try {
      await updateDoc(doc(db, 'notifications', notif.id), { read: true });
    } catch {}
  };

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

  const showToast = (msg: string, opts?: { title?: string; tone?: PopupTone }) => {
    onShowToast?.(msg, opts);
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
      ...profilePrefs,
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

  const handleUploadDp = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setIsCompressingDp(true);
      const compressed = await compressShopImage(file, 400, 400, 0.82);
      setSelectedDp(compressed);
    } catch {
      showToast('Could not load image. Try another photo.');
    } finally {
      setIsCompressingDp(false);
    }
  };

  const handleSaveDp = () => {
    onUpdateProfilePrefs({
      ...profilePrefs,
      avatarUrl: selectedDp,
    });
    setShowDpModal(false);
    showToast(selectedDp ? 'Display picture updated!' : 'Display picture removed');
  };

  const persistInvoices = (next: SavedInvoice[]) => {
    setSavedInvoices(next);
    try {
      localStorage.setItem('ozara_invoices_v1', JSON.stringify(next));
    } catch {}
  };

  const handleGenerateInvoice = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(invAmount.replace(/[^0-9]/g, '')) || 0;
    if (!invClientName.trim() || !invItem.trim() || amt <= 0) {
      showToast('Please enter client, item, and a valid amount.', { title: 'Missing Details', tone: 'error' });
      return;
    }
    const invId = `INV-${userCode}-${Math.floor(100 + Math.random() * 900)}`;
    const record: SavedInvoice = {
      id: invId,
      client: invClientName.trim(),
      item: invItem.trim(),
      amount: amt,
      due: invDueDate || 'Due on Receipt',
      paid: false,
      createdAt: Date.now(),
    };
    setCreatedInvoice(record);
    persistInvoices([record, ...savedInvoices].slice(0, 50));
    showToast(`Invoice ${invId} saved and ready to share.`, { title: 'Invoice Created', tone: 'success' });
  };

  const handleGenerateReceipt = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(recAmount.replace(/[^0-9]/g, '')) || 0;
    if (!recClientName.trim() || !recItem.trim() || amt <= 0) {
      showToast('Please enter customer, item, and a valid amount.', { title: 'Missing Details', tone: 'error' });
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
    showToast(`Receipt ${recId} created.`, { title: 'Receipt Ready', tone: 'success' });
  };

  const handleLookupInvoice = (e: React.FormEvent) => {
    e.preventDefault();
    const code = payInvQuery.trim().toUpperCase();
    if (!code) return;
    const match = savedInvoices.find((inv) => inv.id.toUpperCase() === code);
    if (match) {
      setFoundInvoice(match);
      setPayStatus('found');
    } else {
      setFoundInvoice(null);
      setPayStatus('not_found');
    }
  };

  const handleMarkInvoicePaid = () => {
    if (!foundInvoice) return;
    const next = savedInvoices.map((inv) =>
      inv.id === foundInvoice.id ? { ...inv, paid: true } : inv
    );
    persistInvoices(next);
    setFoundInvoice({ ...foundInvoice, paid: true });
    setConfirmInvoicePaid(false);
    showToast(`Invoice ${foundInvoice.id} marked as paid.`, { title: 'Payment Recorded', tone: 'success' });
  };

  return (
    <div className="max-w-7xl mx-auto pb-16 animate-fade-in px-3.5 sm:px-6 lg:px-8 pt-3 sm:pt-6">
      <div className="lg:grid lg:grid-cols-12 lg:gap-6 items-start space-y-3.5 lg:space-y-0">
        <div className="lg:col-span-5 space-y-3.5">

      {/* 1. CLEAN TOP HEADER (My Airtel style: Identity left, Action + Bell right) */}
      <header className="flex items-center justify-between gap-3 pt-1">
        <button
          type="button"
          onClick={() => {
            if (userEmail) {
              setSelectedDp(profilePrefs.avatarUrl || '');
              setShowDpModal(true);
            } else {
              onOpenAuth();
            }
          }}
          className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer group"
        >
          <div className="w-10 h-10 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden shrink-0 flex items-center justify-center border border-zinc-200 dark:border-zinc-700 group-hover:border-[#00B53F] transition">
            {profilePrefs.avatarUrl ? (
              <img
                src={profilePrefs.avatarUrl}
                alt={displayTitle || 'Profile'}
                className="w-full h-full object-cover"
              />
            ) : userEmail && displayTitle ? (
              <span className="w-full h-full flex items-center justify-center bg-[#00B53F] text-white font-display font-bold text-base">
                {displayTitle.charAt(0).toUpperCase()}
              </span>
            ) : (
              <User className="w-5 h-5 text-zinc-400" />
            )}
          </div>
          <div className="min-w-0">
            <h1 className="font-display text-lg font-extrabold text-zinc-950 dark:text-white tracking-tight truncate leading-tight">
              {userEmail ? displayTitle : 'Sign in'}
            </h1>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
              {userEmail
                ? `${profilePrefs.district || 'Kampala'} · ID ${userCode}`
                : 'Tap to access your account'}
            </p>
          </div>
        </button>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowApkModal(true)}
            aria-label="Get Ozara Express App"
            title="Get the App"
            className="w-10 h-10 rounded-full bg-zinc-100 dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 flex items-center justify-center text-zinc-800 dark:text-zinc-200 hover:border-[#00B53F]/60 transition cursor-pointer"
          >
            <Smartphone className="w-[18px] h-[18px] stroke-[1.9]" />
          </button>

          <button
            type="button"
            onClick={() => setShowNotificationsModal(true)}
            aria-label="Notifications"
            className="relative w-10 h-10 rounded-full bg-zinc-100 dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 flex items-center justify-center text-zinc-800 dark:text-zinc-200 hover:border-[#00B53F]/60 transition cursor-pointer"
          >
            <Bell className="w-[18px] h-[18px] stroke-[1.9] ozara-icon-wave" />
            {(unreadNotifCount > 0 || fcmStatus !== 'active') && (
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#00B53F] text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-white dark:ring-zinc-950 font-mono">
                {unreadNotifCount > 0 ? (unreadNotifCount > 9 ? '9+' : unreadNotifCount) : '!'}
              </span>
            )}
          </button>
        </div>
      </header>

      {/* 2. SLIM DARK STRIP (mirrors "View your AM Global Pay Card >") */}
      <button
        type="button"
        onClick={() => (onOpenCoins ? onOpenCoins() : onOpenMyShop())}
        className="w-full h-11 px-3.5 rounded-xl bg-zinc-950 dark:bg-zinc-900 dark:border dark:border-zinc-800 text-white flex items-center justify-between gap-3 hover:opacity-95 active:scale-[0.99] transition cursor-pointer"
      >
        <span className="flex items-center gap-2.5 min-w-0">
          <span className="inline-flex items-center shrink-0" aria-hidden="true">
            <span className="w-5 h-5 rounded-full bg-[#00B53F]" />
            <span className="w-5 h-5 rounded-full bg-amber-400/90 -ml-2" />
          </span>
          <span className="text-xs font-semibold truncate">
            {coinsBalance > 0
              ? `View your Ozara Coins · ${coinsBalance.toLocaleString()} Coins`
              : hasMyShop
              ? 'Open your Ozara Shop Storefront'
              : 'Launch your Ozara Wallet & Shop'}
          </span>
        </span>
        <ChevronRight className="w-4 h-4 text-zinc-400 shrink-0" />
      </button>

      {/* 3. QUICK ACTIONS CARD (clean 4x2 grid mirroring My Airtel) */}
      <section className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 p-4 shadow-xs space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-sm font-bold text-zinc-950 dark:text-white">
            Quick Actions
          </h2>
          <button
            type="button"
            onClick={() => setShowAllActions((v) => !v)}
            className="px-3 py-1 rounded-full bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-[11px] font-semibold text-zinc-700 dark:text-zinc-300 transition cursor-pointer"
          >
            {showAllActions ? 'Hide All' : 'View All'}
          </button>
        </div>

        <div className="grid grid-cols-4 gap-y-5 gap-x-2">
          {[
            {
              label: 'My Ads',
              icon: <Package className="w-6 h-6 stroke-[1.6] text-zinc-800 dark:text-zinc-100" />,
              onClick: () => setShowAdsSection((v) => !v),
            },
            {
              label: 'Order Ride',
              badge: 'New',
              icon: <Bike className="w-6 h-6 stroke-[1.6] text-zinc-800 dark:text-zinc-100 ozara-icon-cruise" />,
              onClick: () => (onOpenBookRide ? onOpenBookRide() : onOpenRiderJobs()),
            },
            {
              label: 'Dropship',
              badge: 'New',
              icon: <TrendingUp className="w-6 h-6 stroke-[1.6] text-zinc-800 dark:text-zinc-100 ozara-icon-lift" />,
              onClick: onOpenDropship,
            },
            {
              label: hasMyShop ? 'My Shop' : 'Open Shop',
              icon: <Store className="w-6 h-6 stroke-[1.6] text-zinc-800 dark:text-zinc-100" />,
              onClick: onOpenMyShop,
            },
            {
              label: 'Rider Map',
              icon: <Navigation className="w-6 h-6 stroke-[1.6] text-zinc-800 dark:text-zinc-100 ozara-icon-compass" />,
              onClick: onOpenRiderJobs,
            },
            {
              label: 'Become Rider',
              icon: <ShieldCheckIcon className="w-6 h-6 stroke-[1.6] text-zinc-800 dark:text-zinc-100" />,
              onClick: onOpenRiderSignup,
            },
            {
              label: 'Messages',
              count: chatCount,
              icon: <MessageSquare className="w-6 h-6 stroke-[1.6] text-zinc-800 dark:text-zinc-100" />,
              onClick: onOpenChat,
            },
            {
              label: 'Coins',
              icon: <Coins className="w-6 h-6 stroke-[1.6] text-amber-500 ozara-icon-coin" />,
              onClick: () => (onOpenCoins ? onOpenCoins() : undefined),
            },
          ].map((act) => (
            <button
              key={act.label}
              type="button"
              onClick={act.onClick}
              className="group flex flex-col items-center justify-start gap-1.5 cursor-pointer"
            >
              <span className="relative h-9 flex items-center justify-center group-hover:scale-110 transition-transform duration-150">
                {act.badge && (
                  <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 px-1.5 py-[1px] rounded-full bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-[8px] font-bold tracking-wide leading-tight whitespace-nowrap">
                    {act.badge}
                  </span>
                )}
                {act.count && act.count > 0 ? (
                  <span className="absolute -top-1 -right-2 min-w-[15px] h-[15px] px-1 rounded-full bg-[#00B53F] text-white text-[9px] font-bold flex items-center justify-center font-mono">
                    {act.count > 9 ? '9+' : act.count}
                  </span>
                ) : null}
                {act.icon}
              </span>
              <span className="text-[11px] font-medium text-zinc-700 dark:text-zinc-300 text-center leading-tight">
                {act.label}
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Inline Edit Profile Form (when toggled from View All) */}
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

      {/* 4. COMPACT PROMO BANNER (mirrors horizontal Airtel promo card) */}
      <section className="relative overflow-hidden bg-gradient-to-r from-white via-emerald-50/70 to-emerald-100/70 dark:from-zinc-900 dark:via-emerald-950/35 dark:to-emerald-950/60 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 p-4 flex items-center justify-between gap-3 shadow-xs">
        <div className="space-y-1.5 min-w-0">
          <div className="font-display text-[15px] font-extrabold tracking-tight text-zinc-950 dark:text-white leading-tight">
            EARN DAILY. <span className="text-[#00B53F]">ZERO STOCK.</span>
          </div>
          <p className="text-[11px] text-zinc-600 dark:text-zinc-300 leading-snug">
            Share wholesale items &amp; keep your margin on every delivery.
          </p>
          <button
            type="button"
            onClick={onOpenDropship}
            className="mt-1 inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#00B53F] hover:bg-[#009b35] text-white text-[11px] font-bold tracking-wide transition cursor-pointer"
          >
            <span>START EARNING</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>
        <div className="relative w-14 h-14 rounded-2xl bg-[#00B53F]/10 dark:bg-[#00B53F]/20 text-[#00B53F] flex items-center justify-center shrink-0 overflow-hidden">
          <span className="ozara-tile-sheen" aria-hidden="true" />
          <DollarSign className="w-7 h-7 stroke-[2.2] ozara-icon-glint" />
        </div>
      </section>

      {/* 5. HIGHLIGHTS / BEST OFFERS CARD (mirrors Airtel "Best Offers" card) */}
      <section className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 p-4 shadow-xs space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-sm font-bold text-zinc-950 dark:text-white">
            Your Highlights
          </h2>
          <button
            type="button"
            onClick={() => setShowPerformanceModal(true)}
            className="px-3 py-1 rounded-full bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-[11px] font-semibold text-zinc-700 dark:text-zinc-300 transition cursor-pointer"
          >
            View All
          </button>
        </div>

        <button
          type="button"
          onClick={() => setShowAdsSection((v) => !v)}
          className="w-full p-3.5 rounded-xl border border-zinc-200/90 dark:border-zinc-800 hover:border-[#00B53F]/50 flex items-center justify-between gap-3 text-left transition cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-full bg-zinc-800 dark:bg-zinc-100 text-white dark:text-zinc-950 flex items-center justify-center shrink-0">
              <Tag className="w-4 h-4 stroke-[2]" />
            </span>
            <div className="min-w-0">
              <div className="text-sm font-bold text-zinc-950 dark:text-white truncate">
                {liveCount} Live Ads
              </div>
              <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                {totalListingViews.toLocaleString()} total views · Tap to manage
              </div>
            </div>
          </div>
          <div className="text-right shrink-0">
            <div className="font-mono tabular-nums text-sm font-extrabold text-zinc-950 dark:text-white leading-tight">
              {coinsBalance.toLocaleString()}
            </div>
            <div className="text-[10px] font-bold text-[#00B53F] tracking-wide">
              COINS
            </div>
          </div>
        </button>
      </section>

      {/* 6. 2-COLUMN BOTTOM TILES (mirrors "Manage Your Favourites" | "Add HBB device") */}
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={onNavigateSaved}
          className="group bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 hover:border-[#00B53F]/50 p-3.5 flex items-center justify-between gap-2 text-left shadow-xs transition cursor-pointer"
        >
          <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 leading-snug">
            Manage Saved
            <span className="block text-[10px] font-normal text-zinc-500 dark:text-zinc-400 mt-0.5">
              {savedIds.length} items
            </span>
          </span>
          <span className="w-9 h-9 rounded-full bg-zinc-50 dark:bg-zinc-800 flex items-center justify-center shrink-0">
            <Star className="w-4 h-4 text-[#00B53F] ozara-icon-pop" />
          </span>
        </button>

        <button
          type="button"
          onClick={() => setShowNotificationsModal(true)}
          className="group bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 hover:border-[#00B53F]/50 p-3.5 flex items-center justify-between gap-2 text-left shadow-xs transition cursor-pointer"
        >
          <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 leading-snug">
            Phone Alerts
            <span className="block text-[10px] font-normal text-zinc-500 dark:text-zinc-400 mt-0.5">
              {fcmStatus === 'active' ? 'Alerts are on' : 'Tap to turn on'}
            </span>
          </span>
          <span className="w-9 h-9 rounded-full bg-zinc-50 dark:bg-zinc-800 flex items-center justify-center shrink-0">
            <Bell className={`w-4 h-4 ${fcmStatus === 'active' ? 'text-[#00B53F]' : 'text-zinc-600 dark:text-zinc-300'} ozara-icon-wave`} />
          </span>
        </button>
      </div>
        </div>

        <div className="lg:col-span-7 space-y-4">
      {/* SECTION 3: My Ads / Products Drawer */}
      <section
        className={`${
          showAdsSection ? 'block' : 'hidden lg:block'
        } bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 p-4 sm:p-5 space-y-4 shadow-2xs animate-fade-in`}
      >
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
            <div className="divide-y divide-zinc-100 dark:divide-zinc-800 py-1" aria-busy="true" aria-label="Loading ads">
              {Array.from({ length: 3 }).map((_, idx) => (
                <div key={idx} className="py-3 flex items-center gap-3">
                  <div className="w-14 h-14 rounded-xl ozara-shimmer shrink-0" />
                  <div className="flex-1 space-y-2 max-w-sm">
                    <div className="h-3.5 w-3/4 rounded ozara-shimmer" />
                    <div className="h-3.5 w-1/3 rounded ozara-shimmer" />
                    <div className="h-3 w-1/2 rounded ozara-shimmer" />
                  </div>
                </div>
              ))}
            </div>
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

      {/* SECTION 4: Extra Tools & Account Rows */}
        <section className={`${showAllActions ? 'block' : 'hidden lg:block'} space-y-2.5 animate-fade-in`}>
          <h2 className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 px-1">
            More Tools &amp; Account
          </h2>

          <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 divide-y divide-zinc-100 dark:divide-zinc-800 overflow-hidden shadow-xs">
            {userEmail && (
              <button
                type="button"
                onClick={() => {
                  resetEditDraft();
                  setIsEditing((v) => !v);
                }}
                className="w-full min-h-[50px] px-4 py-3 flex items-center justify-between hover:bg-zinc-50 dark:hover:bg-zinc-800/40 transition cursor-pointer"
              >
                <span className="inline-flex items-center gap-2.5 text-sm text-zinc-900 dark:text-zinc-100">
                  <Pencil className="w-4 h-4 text-zinc-500" />
                  <span>Edit Profile &amp; Photo</span>
                </span>
                <ChevronRight className="w-4 h-4 text-zinc-400" />
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowInvoiceModal(true)}
              className="w-full min-h-[50px] px-4 py-3 flex items-center justify-between hover:bg-zinc-50 dark:hover:bg-zinc-800/40 transition cursor-pointer"
            >
              <span className="inline-flex items-center gap-2.5 text-sm text-zinc-900 dark:text-zinc-100">
                <FileText className="w-4 h-4 text-zinc-500" />
                <span>Make Invoice</span>
              </span>
              <ChevronRight className="w-4 h-4 text-zinc-400" />
            </button>

            <button
              type="button"
              onClick={() => setShowReceiptModal(true)}
              className="w-full min-h-[50px] px-4 py-3 flex items-center justify-between hover:bg-zinc-50 dark:hover:bg-zinc-800/40 transition cursor-pointer"
            >
              <span className="inline-flex items-center gap-2.5 text-sm text-zinc-900 dark:text-zinc-100">
                <ClipboardList className="w-4 h-4 text-zinc-500" />
                <span>Make Receipt</span>
              </span>
              <ChevronRight className="w-4 h-4 text-zinc-400" />
            </button>

            <button
              type="button"
              onClick={() => setShowPayInvoiceModal(true)}
              className="w-full min-h-[50px] px-4 py-3 flex items-center justify-between hover:bg-zinc-50 dark:hover:bg-zinc-800/40 transition cursor-pointer"
            >
              <span className="inline-flex items-center gap-2.5 text-sm text-zinc-900 dark:text-zinc-100">
                <LinkIcon className="w-4 h-4 text-zinc-500" />
                <span>Check Invoice</span>
              </span>
              <ChevronRight className="w-4 h-4 text-zinc-400" />
            </button>

            {isAdmin && (
              <button
                type="button"
                onClick={onOpenAdmin}
                className="w-full min-h-[50px] px-4 py-3 flex items-center justify-between hover:bg-zinc-50 dark:hover:bg-zinc-800/40 transition cursor-pointer"
              >
                <span className="inline-flex items-center gap-2.5 text-sm font-semibold text-[#00B53F]">
                  <Shield className="w-4 h-4" />
                  <span>Admin Console</span>
                </span>
                <ChevronRight className="w-4 h-4 text-zinc-400" />
              </button>
            )}

            {onOpenShelfSprout && (
              <button
                type="button"
                onClick={onOpenShelfSprout}
                className="w-full min-h-[50px] px-4 py-3 flex items-center justify-between hover:bg-rose-50/50 dark:hover:bg-rose-950/20 transition cursor-pointer"
              >
                <span className="inline-flex items-center gap-2.5 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  <BookOpen className="w-4 h-4 text-red-600" />
                  <span>SHELF SPROUT</span>
                  <span className="px-1.5 py-[1px] rounded-md bg-red-600 text-white text-[9px] font-black uppercase tracking-wider">
                    NEW
                  </span>
                </span>
                <ChevronRight className="w-4 h-4 text-zinc-400" />
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowApkModal(true)}
              className="w-full min-h-[50px] px-4 py-3 flex items-center justify-between hover:bg-zinc-50 dark:hover:bg-zinc-800/40 transition cursor-pointer"
            >
              <span className="inline-flex items-center gap-2.5 text-sm text-zinc-900 dark:text-zinc-100">
                <Smartphone className="w-4 h-4 text-[#00B53F]" />
                <span>Get Ozara App</span>
              </span>
              <ChevronRight className="w-4 h-4 text-zinc-400" />
            </button>

            <a
              href="https://www.facebook.com/profile.php?id=61597881557976"
              target="_blank"
              rel="noopener noreferrer"
              className="group w-full min-h-[50px] px-4 py-3 flex items-center justify-between hover:bg-blue-50/50 dark:hover:bg-blue-950/25 transition cursor-pointer"
            >
              <span className="inline-flex items-center gap-2.5 text-sm text-zinc-900 dark:text-zinc-100">
                <span className="ozara-social-badge relative overflow-hidden w-5 h-5 rounded-full bg-[#1877F2] text-white flex items-center justify-center shrink-0">
                  <svg viewBox="0 0 24 24" fill="currentColor" className="w-3 h-3" aria-hidden="true">
                    <path d="M13.5 22v-8.2h2.75l.41-3.2H13.5V8.56c0-.93.26-1.56 1.59-1.56h1.7V4.14c-.3-.04-1.3-.14-2.47-.14-2.44 0-4.12 1.49-4.12 4.23v2.37H7.43v3.2h2.77V22h3.3z" />
                  </svg>
                </span>
                <span>Facebook</span>
              </span>
              <ChevronRight className="w-4 h-4 text-zinc-400" />
            </a>

            <a
              href="https://www.whatsapp.com/channel/0029VbAKy7Z47Xe75NjSlE2P"
              target="_blank"
              rel="noopener noreferrer"
              className="group w-full min-h-[50px] px-4 py-3 flex items-center justify-between hover:bg-emerald-50/50 dark:hover:bg-emerald-950/25 transition cursor-pointer"
            >
              <span className="inline-flex items-center gap-2.5 text-sm text-zinc-900 dark:text-zinc-100">
                <span className="ozara-social-badge relative overflow-hidden w-5 h-5 rounded-full bg-[#25D366] text-white flex items-center justify-center shrink-0">
                  <svg viewBox="0 0 24 24" fill="currentColor" className="w-3 h-3 ozara-icon-wave" aria-hidden="true">
                    <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0 0 12.04 2zm5.79 14.07c-.24.68-1.41 1.3-1.95 1.38-.5.08-1.13.11-1.82-.11-.42-.13-.96-.31-1.65-.61-2.9-1.25-4.79-4.18-4.93-4.38-.15-.19-1.18-1.57-1.18-3 0-1.42.75-2.12 1.01-2.41.27-.29.58-.36.77-.36.19 0 .39 0 .56.01.18.01.42-.07.66.5.24.58.82 2 .9 2.15.07.15.12.32.02.51-.1.19-.15.32-.29.49-.15.17-.31.38-.44.51-.15.15-.3.31-.13.6.17.29.75 1.24 1.62 2.01 1.11.99 2.05 1.3 2.34 1.44.29.15.46.12.63-.07.17-.19.73-.85.92-1.14.19-.29.39-.24.66-.15.27.1 1.71.81 2 .95.29.15.49.22.56.34.07.12.07.7-.17 1.38z" />
                  </svg>
                </span>
                <span>WhatsApp Channel</span>
              </span>
              <ChevronRight className="w-4 h-4 text-zinc-400" />
            </a>

            <a
              href="https://www.tiktok.com/@ozaraexpress"
              target="_blank"
              rel="noopener noreferrer"
              className="group w-full min-h-[50px] px-4 py-3 flex items-center justify-between hover:bg-zinc-100/80 dark:hover:bg-zinc-800/45 transition cursor-pointer"
            >
              <span className="inline-flex items-center gap-2.5 text-sm text-zinc-900 dark:text-zinc-100">
                <span className="ozara-social-badge relative overflow-hidden w-5 h-5 rounded-full bg-zinc-950 text-white flex items-center justify-center shrink-0 ring-1 ring-zinc-200 dark:ring-zinc-700">
                  <svg viewBox="0 0 24 24" fill="currentColor" className="w-3 h-3 ozara-icon-tiktok" aria-hidden="true">
                    <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z" />
                  </svg>
                </span>
                <span>TikTok @ozaraexpress</span>
              </span>
              <ChevronRight className="w-4 h-4 text-zinc-400" />
            </a>

            <div className="min-h-[50px] px-4 py-3 flex items-center justify-between">
              <span className="inline-flex items-center gap-2.5 text-sm text-zinc-900 dark:text-zinc-100">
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
                className="w-full min-h-[50px] px-4 py-3 flex items-center justify-between hover:bg-red-50/50 dark:hover:bg-red-950/20 transition cursor-pointer"
              >
                <span className="inline-flex items-center gap-2.5 text-sm text-red-600 dark:text-red-400">
                  <LogOut className="w-4 h-4" />
                  <span>Sign out</span>
                </span>
                <ChevronRight className="w-4 h-4 text-zinc-300 dark:text-zinc-600" />
              </button>
            )}
          </div>
        </section>
        </div>
      </div>

      {/* MODAL 0: Change DP (Display Picture) Modal */}
      {showDpModal && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-white dark:bg-zinc-900 rounded-3xl max-w-md w-full p-6 shadow-2xl border border-zinc-200 dark:border-zinc-800 space-y-4 animate-scale-up max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-[#00B53F] flex items-center justify-center">
                  <Camera className="w-5 h-5 stroke-[2]" />
                </div>
                <div>
                  <h3 className="font-extrabold text-base text-zinc-950 dark:text-white">Change Display Picture</h3>
                  <p className="text-xs text-zinc-500">Upload your photo or choose an avatar</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowDpModal(false)}
                className="p-1.5 rounded-full text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Current DP Preview */}
            <div className="flex flex-col items-center justify-center py-2 space-y-2">
              <div className="relative">
                <div className="w-24 h-24 rounded-full overflow-hidden border-4 border-[#00B53F] shadow-md bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center">
                  {selectedDp ? (
                    <img src={selectedDp} alt="DP Preview" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                  ) : displayTitle ? (
                    <span className="font-display text-3xl font-black text-[#00B53F]">
                      {displayTitle.charAt(0).toUpperCase()}
                    </span>
                  ) : (
                    <User className="w-12 h-12 text-zinc-400" />
                  )}
                </div>
                {isCompressingDp && (
                  <div className="absolute inset-0 rounded-full bg-black/45 ozara-shimmer" />
                )}
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 font-medium">
                {selectedDp ? 'Display Picture Preview' : 'No photo selected'}
              </p>
            </div>

            {/* Upload Button */}
            <input
              type="file"
              ref={dpFileInputRef}
              accept="image/*"
              className="hidden"
              onChange={handleUploadDp}
            />
            <button
              type="button"
              onClick={() => dpFileInputRef.current?.click()}
              disabled={isCompressingDp}
              className="w-full py-3 px-4 rounded-2xl bg-zinc-50 dark:bg-zinc-800/80 hover:bg-zinc-100 dark:hover:bg-zinc-800 border-2 border-dashed border-zinc-300 dark:border-zinc-700 text-xs font-bold text-zinc-800 dark:text-zinc-200 flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <Upload className="w-4 h-4 text-[#00B53F]" />
              <span>Upload Photo from Camera or Gallery</span>
            </button>

            {/* Preset Avatars Grid */}
            <div className="space-y-2">
              <span className="text-xs font-bold text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#00B53F]" />
                <span>Or Choose a Professional Style</span>
              </span>
              <div className="grid grid-cols-3 gap-2.5">
                {PRESET_DPS.map((preset) => {
                  const isSelected = selectedDp === preset.url;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setSelectedDp(preset.url)}
                      className={`p-2 rounded-2xl border text-center transition flex flex-col items-center gap-1.5 cursor-pointer ${
                        isSelected
                          ? 'border-[#00B53F] bg-emerald-50/50 dark:bg-emerald-950/40 ring-2 ring-[#00B53F]'
                          : 'border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 bg-white dark:bg-zinc-950/50'
                      }`}
                    >
                      <div className="w-12 h-12 rounded-full overflow-hidden border border-zinc-200 dark:border-zinc-700">
                        <img src={preset.url} alt={preset.label} className="w-full h-full object-cover" />
                      </div>
                      <span className="text-[10px] font-semibold text-zinc-700 dark:text-zinc-300 truncate w-full">
                        {preset.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Custom URL Input */}
            <div className="pt-2 border-t border-zinc-100 dark:border-zinc-800 space-y-1.5">
              <label className="block text-[11px] font-medium text-zinc-500">Or paste image web link</label>
              <div className="flex gap-2">
                <input
                  type="url"
                  value={customDpUrl}
                  onChange={(e) => setCustomDpUrl(e.target.value)}
                  placeholder="https://..."
                  className="flex-1 px-3 py-2 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-xs text-zinc-950 dark:text-white focus:outline-none focus:border-[#00B53F]"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (customDpUrl.trim()) {
                      setSelectedDp(customDpUrl.trim());
                      setCustomDpUrl('');
                    }
                  }}
                  className="px-3 py-2 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 rounded-xl text-xs font-bold text-zinc-800 dark:text-zinc-200 cursor-pointer"
                >
                  Use
                </button>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center gap-2 pt-2">
              {selectedDp && (
                <button
                  type="button"
                  onClick={() => setSelectedDp('')}
                  className="px-3.5 py-2.5 rounded-xl border border-red-200 dark:border-red-900/60 text-red-600 dark:text-red-400 text-xs font-bold hover:bg-red-50 dark:hover:bg-red-950/30 transition cursor-pointer"
                >
                  Remove
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowDpModal(false)}
                className="flex-1 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition cursor-pointer text-center"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveDp}
                className="flex-1 py-2.5 rounded-xl bg-[#00B53F] hover:bg-[#009b35] text-white text-xs font-bold transition shadow-xs cursor-pointer text-center"
              >
                Save DP
              </button>
            </div>
          </div>
        </div>
      )}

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
                <span className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">Under Review</span>
                <p className="text-2xl font-mono font-black text-[#F59E0B] mt-1">{pendingCount}</p>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-800 dark:text-blue-300 text-xs">
              Clear photos and accurate prices help your ads sell faster.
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

      {/* MODAL 4: Find & Track Invoice (real saved invoices only) */}
      {showPayInvoiceModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-white dark:bg-zinc-900 rounded-3xl max-w-md w-full p-6 shadow-2xl border border-zinc-200 dark:border-zinc-800 space-y-4 animate-scale-up">
            <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-[#00B53F] flex items-center justify-center">
                  <LinkIcon className="w-5 h-5 stroke-[2]" />
                </div>
                <div>
                  <h3 className="font-extrabold text-base text-zinc-950 dark:text-white">Check Invoice</h3>
                  <p className="text-xs text-zinc-500">Look up and update your saved invoices</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowPayInvoiceModal(false);
                  setPayStatus('idle');
                  setFoundInvoice(null);
                  setPayInvQuery('');
                }}
                className="p-1.5 rounded-full text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {payStatus === 'found' && foundInvoice ? (
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-emerald-50/50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-bold text-zinc-900 dark:text-white">{foundInvoice.id}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        foundInvoice.paid
                          ? 'bg-[#00B53F] text-white'
                          : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                      }`}
                    >
                      {foundInvoice.paid ? 'Paid' : 'Unpaid'}
                    </span>
                  </div>
                  <p className="text-zinc-700 dark:text-zinc-300">
                    Client: <strong>{foundInvoice.client}</strong>
                  </p>
                  <p className="text-zinc-600 dark:text-zinc-300">{foundInvoice.item}</p>
                  <p className="text-base font-mono font-black text-[#00B53F]">
                    {formatUGX(foundInvoice.amount)}
                  </p>
                  <p className="text-[11px] text-zinc-500">Due: {foundInvoice.due}</p>
                </div>

                {!foundInvoice.paid ? (
                  <button
                    type="button"
                    onClick={() => setConfirmInvoicePaid(true)}
                    className="w-full bg-[#00B53F] hover:bg-[#009b35] text-white font-bold py-2.5 rounded-xl text-xs transition cursor-pointer"
                  >
                    Mark as Paid
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setShowPayInvoiceModal(false);
                      setPayStatus('idle');
                      setFoundInvoice(null);
                      setPayInvQuery('');
                    }}
                    className="w-full bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-100 font-bold py-2.5 rounded-xl text-xs transition cursor-pointer"
                  >
                    Done
                  </button>
                )}
              </div>
            ) : (
              <form onSubmit={handleLookupInvoice} className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-500 mb-1">Invoice Number</label>
                  <input
                    type="text"
                    required
                    value={payInvQuery}
                    onChange={(e) => {
                      setPayInvQuery(e.target.value);
                      if (payStatus !== 'idle') setPayStatus('idle');
                    }}
                    placeholder="e.g. INV-8376-101"
                    className="w-full px-3.5 py-2.5 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-xs font-mono font-bold text-zinc-950 dark:text-white focus:outline-none focus:border-[#00B53F]"
                  />
                </div>
                {payStatus === 'not_found' && (
                  <p className="text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-xl px-3 py-2">
                    No saved invoice matches that number on this device.
                  </p>
                )}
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

      <ConfirmDialog
        open={confirmInvoicePaid}
        title="Mark invoice as paid?"
        description="Confirm only after you have actually received payment from the customer."
        itemLabel={foundInvoice ? `${foundInvoice.id} · ${formatUGX(foundInvoice.amount)}` : undefined}
        confirmText="Yes, Mark Paid"
        cancelText="Cancel"
        variant="primary"
        icon="check"
        onCancel={() => setConfirmInvoicePaid(false)}
        onConfirm={handleMarkInvoicePaid}
      />

      {/* MODAL: Notifications & Phone Alerts */}
      {showNotificationsModal && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in"
          onClick={() => setShowNotificationsModal(false)}
        >
          <div
            className="bg-white dark:bg-zinc-900 rounded-2xl max-w-md w-full p-5 space-y-4 border border-zinc-200 dark:border-zinc-800 shadow-2xl max-h-[88vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800 pb-3">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-[#00B53F] flex items-center justify-center">
                  <Bell className="w-4 h-4 ozara-icon-wave" />
                </span>
                <div>
                  <h3 className="font-display text-sm font-bold text-zinc-950 dark:text-white">
                    Notifications
                  </h3>
                  <p className="text-[11px] text-zinc-500">
                    Get updates for your orders, rides &amp; messages
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowNotificationsModal(false)}
                className="p-1.5 rounded-lg text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                aria-label="Close notifications"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Phone Alerts Card */}
            <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 space-y-2.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-zinc-900 dark:text-white">
                  {isNativeAndroidApk() ? 'Phone Alerts' : 'Instant Alerts'}
                </span>
                <span
                  className={`font-semibold text-[11px] ${
                    fcmStatus === 'active'
                      ? 'text-[#00B53F]'
                      : fcmStatus === 'error'
                      ? 'text-red-500'
                      : 'text-zinc-500'
                  }`}
                >
                  {fcmStatus === 'active' ? 'On' : fcmStatus === 'loading' ? 'Turning on...' : 'Off'}
                </span>
              </div>

              {fcmMessage && (
                <div
                  className={`flex items-start gap-2 text-[11px] p-2.5 rounded-lg ${
                    fcmStatus === 'active'
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200'
                      : fcmStatus === 'error'
                      ? 'bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300'
                      : 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200'
                  }`}
                >
                  {fcmStatus === 'active' ? (
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  )}
                  <span>{fcmMessage}</span>
                </div>
              )}

              <button
                type="button"
                disabled={fcmStatus === 'loading'}
                onClick={handleEnableFcm}
                className="w-full py-2.5 rounded-xl bg-[#00B53F] hover:bg-[#009b35] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition disabled:opacity-50 cursor-pointer"
              >
                {fcmStatus === 'loading' ? (
                  <span className="animate-pulse">Turning on alerts...</span>
                ) : fcmStatus === 'active' ? (
                  <span>Keep Alerts Active</span>
                ) : (
                  <span>Turn On Phone Alerts</span>
                )}
              </button>
            </div>

            {/* Live Notification Inbox */}
            <div className="space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                Recent Updates ({notifications.length})
              </div>
              {notifications.length === 0 ? (
                <p className="text-xs text-zinc-500 dark:text-zinc-400 text-center py-6 border border-dashed border-zinc-200 dark:border-zinc-800 rounded-xl">
                  No updates yet. Your orders, rides, messages, and rider approvals will show up here.
                </p>
              ) : (
                <div className="divide-y divide-zinc-100 dark:divide-zinc-800 border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden">
                  {notifications.map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => handleMarkNotifRead(n)}
                      className={`w-full p-3 text-left transition cursor-pointer ${
                        n.read
                          ? 'bg-white dark:bg-zinc-900'
                          : 'bg-emerald-50/50 dark:bg-emerald-950/20'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-zinc-950 dark:text-white truncate">
                          {n.title}
                        </span>
                        <span className="text-[10px] font-mono text-zinc-400 shrink-0">
                          {new Date(n.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                      <p className="text-[11px] text-zinc-600 dark:text-zinc-300 mt-0.5 leading-snug">
                        {n.body}
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Get the Ozara Express App */}
      {showApkModal && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in"
          onClick={() => setShowApkModal(false)}
        >
          <div
            className="bg-white dark:bg-zinc-900 rounded-2xl max-w-md w-full p-5 space-y-4 border border-zinc-200 dark:border-zinc-800 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800 pb-3">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-xl bg-zinc-950 text-white flex items-center justify-center">
                  <Smartphone className="w-4 h-4" />
                </span>
                <div>
                  <h3 className="font-display text-sm font-bold text-zinc-950 dark:text-white">
                    Get the Ozara Express App
                  </h3>
                  <p className="text-[11px] text-zinc-500">
                    Fast access right from your home screen
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowApkModal(false)}
                className="p-1.5 rounded-lg text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                aria-label="Close app install modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5 text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed">
              <p>
                Install <strong>Ozara Express</strong> on your phone to open it in one tap, order rides faster, and get instant alerts.
              </p>
              {isIOS ? (
                <ol className="list-decimal pl-4 space-y-1.5 text-[11px] text-zinc-700 dark:text-zinc-300">
                  <li>Open this page in <strong>Safari</strong>.</li>
                  <li>Tap the <strong>Share</strong> button at the bottom of your screen.</li>
                  <li>Tap <strong>Add to Home Screen</strong>, then tap <strong>Add</strong>.</li>
                </ol>
              ) : (
                <ol className="list-decimal pl-4 space-y-1.5 text-[11px] text-zinc-700 dark:text-zinc-300">
                  <li>Open this page in <strong>Chrome</strong> on your phone.</li>
                  <li>Tap the menu icon (three dots) in the top corner.</li>
                  <li>Choose <strong>Install app</strong> or <strong>Add to Home screen</strong>.</li>
                </ol>
              )}
            </div>

            <div className="flex gap-2">
              {isInstallable ? (
                <button
                  type="button"
                  onClick={async () => {
                    await triggerInstall();
                    setShowApkModal(false);
                  }}
                  className="flex-1 py-2.5 rounded-xl bg-[#00B53F] hover:bg-[#009b35] text-white text-xs font-bold cursor-pointer"
                >
                  Install App Now
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setShowApkModal(false);
                    setShowNotificationsModal(true);
                  }}
                  className="flex-1 py-2.5 rounded-xl bg-[#00B53F] hover:bg-[#009b35] text-white text-xs font-bold cursor-pointer"
                >
                  Turn On Alerts
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowApkModal(false)}
                className="px-4 py-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 text-xs font-semibold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
