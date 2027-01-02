import React, { useState, useEffect, useMemo } from 'react';
import { ShoppingBag, HandCoins, ArrowRight } from 'lucide-react';
import { INITIAL_LISTINGS } from './data/mockListings';
import { CATEGORY_LIST } from './data/categories';
import {
  Listing,
  CategoryId,
  FilterState,
  PageView,
  UserProfilePrefs,
  SuspendedSeller,
  ShopProfile,
  CoinWallet,
  CoinTransaction,
  BuyerRequest,
  BuyerRequestStatus,
  DropshipCampaign,
  AppNotification,
} from './types';
import { Header } from './components/Header';
import { FilterBar } from './components/FilterBar';
import { ProductGrid } from './components/ProductGrid';
import { ProductDetailView } from './components/ProductDetailView';
import { SellView } from './components/SellView';
import { ChatView } from './components/ChatView';
import { EmmaSupportView } from './components/EmmaSupportView';
import { CallView } from './components/CallView';
import { ReportView } from './components/ReportView';
import { SavedView } from './components/SavedView';
import { AccountView } from './components/AccountView';
import { AuthView } from './components/AuthView';
import { AdminView, PRIMARY_ADMIN_EMAIL, emailToAdminDocId } from './components/AdminView';
import { BottomNav } from './components/BottomNav';
import { Footer } from './components/Footer';
import { CategorySlider } from './components/CategorySlider';
import { CategoryGlyph } from './utils/categoryIcons';
import { TermsView } from './components/TermsView';
import { CoinsDashboardView } from './components/CoinsDashboardView';
import { DropshippingView } from './components/DropshippingView';
import { RiderSignupView } from './components/RiderSignupView';
import { RiderJobsView } from './components/RiderJobsView';
import { ShopsDirectoryView } from './components/ShopsDirectoryView';
import { ShopProfileView } from './components/ShopProfileView';
import { ShopSetupView } from './components/ShopSetupView';
import { PostRequestView } from './components/PostRequestView';
import { BuyerRequestsFeed } from './components/BuyerRequestsFeed';
import { MakeOfferModal } from './components/MakeOfferModal';
import { BookRideView } from './components/BookRideView';
import { OfflineIndicator } from './components/PWAInstallButton';
import { ConfirmDialog, ConfirmVariant } from './components/ConfirmDialog';
import {
  NotificationPopupStack,
  NotificationPopupItem,
  PopupTone,
  inferPopupTone,
} from './components/NotificationPopup';
import { playNotificationSound } from './utils/sound';
import { HomeBannerSlider } from './components/HomeBannerSlider';
import { ShelfSproutView } from './components/ShelfSproutView';
import { CountryCurrencyBar } from './components/CountryCurrencyBar';
import { MenuDrawer } from './components/MenuDrawer';
import {
  SocialFollowModal,
  SocialPlatformId,
  SocialPlatformOption,
  OZARA_SOCIAL_PLATFORMS,
} from './components/SocialFollowModal';
import { useGlobalRiderTracking } from './hooks/useGlobalRiderTracking';
import { useUserPresence } from './hooks/useUserPresence';
import {
  EXTRA_SHOP_COIN_COST,
  getShopHandleFromPath,
  getShopPathSegment,
  isReservedShopHandle,
  sanitizeShopHandle,
} from './data/shopThemes';

import { db, auth, testConnection, handleFirestoreError, OperationType } from './firebase';
import {
  collection,
  doc,
  setDoc,
  updateDoc,
  getDoc,
  deleteDoc,
  increment,
  getCountFromServer,
  query,
  where,
  limit,
  getDocs,
  onSnapshot,
  orderBy,
  writeBatch,
} from './firebase';
import { onAuthStateChanged, signOut } from './firebase';
import { getCityCoords } from './data/locations';
import {
  detectTimezoneLocation,
  detectVisitorLocation,
  detectGpsLocation,
  haversineKm,
} from './utils/locationDetect';
import {
  applySeoMetadata,
  buildListingStructuredData,
  buildMarketplaceStructuredData,
} from './utils/seo';
import { isListingLive, isListingPendingReview } from './utils/listingStatus';
import { isSupportThreadId } from './utils/chatTime';
import {
  CURRENCY_STORAGE_KEY,
  CurrencyCode,
  getCountryDisplayName,
  getCountryFlag,
  isLocalUganda,
  normalizeCountryKey,
} from './utils/shipping';

const INITIAL_TZ_LOC = detectTimezoneLocation();

const createCleanProfilePrefs = (
  country = INITIAL_TZ_LOC.country,
  district = INITIAL_TZ_LOC.city
): UserProfilePrefs => ({
  displayName: '',
  phone: '',
  whatsapp: '',
  country,
  district,
  experience: '5+ yrs on Ozara',
  avatarUrl: '',
});

export default function App() {
  const [listings, setListings] = useState<Listing[]>(INITIAL_LISTINGS);
  const [isLoadingListings, setIsLoadingListings] = useState<boolean>(true);
  const [shops, setShops] = useState<ShopProfile[]>([]);
  const [isLoadingShops, setIsLoadingShops] = useState<boolean>(true);
  const [selectedShop, setSelectedShop] = useState<ShopProfile | null>(null);
  const [editingShop, setEditingShop] = useState<ShopProfile | null>(null);
  const [feedMode, setFeedMode] = useState<'items' | 'requests'>('items');
  const [buyerRequests, setBuyerRequests] = useState<BuyerRequest[]>([]);
  const [isLoadingRequests, setIsLoadingRequests] = useState<boolean>(true);
  const [offerModalState, setOfferModalState] = useState<{
    request: BuyerRequest;
    mode: 'offer' | 'view';
  } | null>(null);
  const [suspendedSellers, setSuspendedSellers] = useState<SuspendedSeller[]>([]);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [userUid, setUserUid] = useState<string | null>(null);
  const globalRiderTracking = useGlobalRiderTracking(userUid);
  const [isAdmin, setIsAdmin] = useState<boolean>(false);
  const [autoApproveListings, setAutoApproveListings] = useState<boolean>(true);
  const [officialApkUrl, setOfficialApkUrl] = useState<string>(
    'https://github.com/user-attachments/assets/ac8201dd-f4f8-4d95-b541-d76274e7bff2'
  );
  const [chatCount, setChatCount] = useState<number>(0);
  const [headerNotifications, setHeaderNotifications] = useState<AppNotification[]>([]);
  const [callAlerts, setCallAlerts] = useState<
    Array<{ id: string; listingId: string; listingTitle?: string; callerName: string; status: string; createdAt?: number }>
  >([]);
  const [popups, setPopups] = useState<NotificationPopupItem[]>([]);
  const seenNotifIdsRef = React.useRef<Set<string> | null>(null);
  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    title: string;
    description: string;
    itemLabel?: string;
    confirmText?: string;
    cancelText?: string;
    variant?: ConfirmVariant;
    icon?: 'trash' | 'logout' | 'warning' | 'check' | 'info';
    loading?: boolean;
    onConfirm: () => void | Promise<void>;
  } | null>(null);
  const [confirmLoading, setConfirmLoading] = useState(false);

  // Real Ozara Coins wallet & ledger state
  const [coinWallet, setCoinWallet] = useState<CoinWallet>({
    userId: '',
    coinsBalance: 0,
    totalEarned: 0,
    totalReceived: 0,
    totalGifted: 0,
    sharesCount: 0,
    updatedAt: 0,
  });
  const [coinTransactions, setCoinTransactions] = useState<CoinTransaction[]>([]);
  const [isLoadingCoins, setIsLoadingCoins] = useState<boolean>(false);
  const claimingGiftsRef = React.useRef<boolean>(false);
  const [showFollowPrompt, setShowFollowPrompt] = useState<boolean>(false);
  const [followedPlatforms, setFollowedPlatforms] = useState<SocialPlatformId[]>(() => {
    try {
      const raw = localStorage.getItem('ozara_social_followed_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed as SocialPlatformId[];
      }
    } catch {
      // ignore storage errors
    }
    return [];
  });

  // Automatic location & country discovery state
  const [detectedCountry, setDetectedCountry] = useState<string>(INITIAL_TZ_LOC.country);
  const [detectedCity, setDetectedCity] = useState<string>(INITIAL_TZ_LOC.city);
  const [userLat, setUserLat] = useState<number>(INITIAL_TZ_LOC.lat);
  const [userLng, setUserLng] = useState<number>(INITIAL_TZ_LOC.lng);
  const [isLocating, setIsLocating] = useState<boolean>(false);
  const manualCountryRef = React.useRef<boolean>(false);
  const isAdminRef = React.useRef<boolean>(false);
  const firestoreListingIdsRef = React.useRef<Set<string>>(new Set());
  const lastAuthUidRef = React.useRef<string | null>(null);

  const dismissPopup = React.useCallback((id: string) => {
    setPopups((prev) => prev.filter((p) => p.id !== id));
  }, []);

  const showToast = React.useCallback(
    (
      msg: string,
      opts?: {
        title?: string;
        tone?: PopupTone;
        durationMs?: number;
        actionLabel?: string;
        onAction?: () => void;
      }
    ) => {
      const id = `pop_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const tone = opts?.tone ?? inferPopupTone(msg);
      const durationMs = opts?.durationMs ?? (tone === 'alert' ? 6000 : 3800);
      playNotificationSound(tone);
      setPopups((prev) => [
        ...prev.slice(-2),
        {
          id,
          title: opts?.title,
          message: msg,
          tone,
          durationMs,
          actionLabel: opts?.actionLabel,
          onAction: opts?.onAction,
        },
      ]);
      window.setTimeout(() => {
        setPopups((prev) => prev.filter((p) => p.id !== id));
      }, durationMs + 60);
    },
    []
  );

  const openConfirm = React.useCallback(
    (cfg: {
      title: string;
      description: string;
      itemLabel?: string;
      confirmText?: string;
      cancelText?: string;
      variant?: ConfirmVariant;
      icon?: 'trash' | 'logout' | 'warning' | 'check' | 'info';
      onConfirm: () => void | Promise<void>;
    }) => {
      setConfirmState({ open: true, ...cfg });
    },
    []
  );

  const handleRunConfirm = async () => {
    if (!confirmState) return;
    setConfirmLoading(true);
    try {
      await confirmState.onConfirm();
      setConfirmState(null);
    } finally {
      setConfirmLoading(false);
    }
  };

  // Dark mode by default (with clear Light Mode switch in both Header & Menu)
  const [isDark, setIsDark] = useState<boolean>(() => {
    if (!localStorage.getItem('ozara_dark_default_v3')) {
      localStorage.setItem('ozara_dark_default_v3', '1');
      localStorage.setItem('ozara_dark_mode', 'true');
      return true;
    }
    const saved = localStorage.getItem('ozara_dark_mode');
    return saved === null ? true : saved === 'true';
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    localStorage.setItem('ozara_dark_mode', String(isDark));
  }, [isDark]);

  // Display currency toggle (persisted locally; database prices remain UGX)
  const [currency, setCurrency] = useState<CurrencyCode>(() => {
    try {
      return localStorage.getItem(CURRENCY_STORAGE_KEY) === 'USD' ? 'USD' : 'UGX';
    } catch {
      return 'UGX';
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(CURRENCY_STORAGE_KEY, currency);
    } catch {
      // ignore storage errors
    }
  }, [currency]);

  // Dedicated catalog origin filter ('all' | 'local' | canonical lowercase country name)
  const [originFilter, setOriginFilter] = useState<string>('all');

  // Purge legacy un-scoped browser keys that could leak previous account details
  useEffect(() => {
    localStorage.removeItem('ozara_saved');
    localStorage.removeItem('ozara_profile_prefs');
    localStorage.removeItem('ozara_guest_id');
  }, []);

  // Account-scoped profile preferences (never shared across accounts or while signed out)
  const [profilePrefs, setProfilePrefs] = useState<UserProfilePrefs>(() =>
    createCleanProfilePrefs()
  );

  // Real-time online presence for Live Admin Chat & "Admin Online" indicator
  useUserPresence({
    userUid,
    displayName:
      profilePrefs.displayName ||
      (userEmail ? userEmail.split('@')[0] : 'Ozara Member'),
    isAdmin,
    isRider: Boolean(globalRiderTracking.rider),
  });

  // Account-scoped Saved / Bookmarked IDs
  const [savedIds, setSavedIds] = useState<string[]>([]);

  const persistUserProfileToCloud = async (
    uid: string,
    prefs: UserProfilePrefs,
    saved: string[]
  ) => {
    try {
      await setDoc(doc(db, 'users', uid), {
        displayName: prefs.displayName.slice(0, 100),
        phone: prefs.phone.slice(0, 40),
        whatsapp: (prefs.whatsapp || '').slice(0, 40),
        country: prefs.country.slice(0, 60),
        district: prefs.district.slice(0, 50),
        experience: prefs.experience.slice(0, 50),
        avatarUrl: prefs.avatarUrl || '',
        savedIds: saved.slice(0, 200),
        updatedAt: Date.now(),
      });
    } catch {
      // local per-UID storage still keeps state if offline
    }
  };

  const handleUpdateProfilePrefs = (prefs: UserProfilePrefs) => {
    setProfilePrefs(prefs);
    if (userUid) {
      localStorage.setItem(`ozara_profile_prefs_${userUid}`, JSON.stringify(prefs));
      persistUserProfileToCloud(userUid, prefs, savedIds);
    }
    showToast('Profile details updated');
  };

  // Auth & Admin observer — strictly loads/resets user-owned profile, saved ads, and admin status
  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, async (user) => {
      if (user) {
        const email = user.email || user.displayName || 'Google Member';
        const switchedAccount =
          Boolean(lastAuthUidRef.current) && lastAuthUidRef.current !== user.uid;
        lastAuthUidRef.current = user.uid;
        setUserEmail(email);
        setUserUid(user.uid);
        if (switchedAccount) {
          setChatListing(null);
        }

        // Load per-UID profile & saved ads immediately (clean default if never set for this UID)
        const fallbackPrefs = createCleanProfilePrefs(detectedCountry, detectedCity);
        fallbackPrefs.displayName = user.displayName || '';
        fallbackPrefs.avatarUrl = user.photoURL || '';
        let resolvedPrefs = fallbackPrefs;
        let resolvedSaved: string[] = [];

        try {
          const rawPrefs = localStorage.getItem(`ozara_profile_prefs_${user.uid}`);
          if (rawPrefs) {
            resolvedPrefs = { ...fallbackPrefs, ...JSON.parse(rawPrefs) };
          }
          const rawSaved = localStorage.getItem(`ozara_saved_${user.uid}`);
          if (rawSaved) {
            const parsed = JSON.parse(rawSaved);
            if (Array.isArray(parsed)) resolvedSaved = parsed;
          }
        } catch {
          // keep clean defaults
        }

        setProfilePrefs(resolvedPrefs);
        setSavedIds(resolvedSaved);

        // Sync once per session from private Firestore /users/{uid} document if not yet synced this session
        const sessionSyncedKey = `ozara_profile_synced_${user.uid}`;
        if (!sessionStorage.getItem(sessionSyncedKey)) {
          try {
            const userSnap = await getDoc(doc(db, 'users', user.uid));
            sessionStorage.setItem(sessionSyncedKey, 'true');
            if (userSnap.exists() && auth.currentUser?.uid === user.uid) {
              const data = userSnap.data();
              const cloudPrefs: UserProfilePrefs = {
                displayName: typeof data.displayName === 'string' ? data.displayName : resolvedPrefs.displayName,
                phone: typeof data.phone === 'string' ? data.phone : resolvedPrefs.phone,
                whatsapp: typeof data.whatsapp === 'string' ? data.whatsapp : resolvedPrefs.whatsapp || '',
                country: typeof data.country === 'string' ? data.country : resolvedPrefs.country,
                district: typeof data.district === 'string' ? data.district : resolvedPrefs.district,
                experience: typeof data.experience === 'string' ? data.experience : resolvedPrefs.experience,
                avatarUrl: typeof data.avatarUrl === 'string' ? data.avatarUrl : resolvedPrefs.avatarUrl,
              };
              const cloudSaved = Array.isArray(data.savedIds) ? data.savedIds : resolvedSaved;
              setProfilePrefs(cloudPrefs);
              setSavedIds(cloudSaved);
              localStorage.setItem(`ozara_profile_prefs_${user.uid}`, JSON.stringify(cloudPrefs));
              localStorage.setItem(`ozara_saved_${user.uid}`, JSON.stringify(cloudSaved));
            } else if (!userSnap.exists() && auth.currentUser?.uid === user.uid) {
              await persistUserProfileToCloud(user.uid, resolvedPrefs, resolvedSaved);
            }
          } catch {
            // non-blocking
          }
        }

        if (user.email?.toLowerCase() === PRIMARY_ADMIN_EMAIL) {
          isAdminRef.current = true;
          setIsAdmin(true);
        } else if (user.email) {
          try {
            const adminSnap = await getDoc(doc(db, 'admins', emailToAdminDocId(user.email)));
            const adminFlag = adminSnap.exists();
            isAdminRef.current = adminFlag;
            setIsAdmin(adminFlag);
          } catch {
            isAdminRef.current = false;
            setIsAdmin(false);
          }
        } else {
          isAdminRef.current = false;
          setIsAdmin(false);
        }
      } else {
        lastAuthUidRef.current = null;
        setUserEmail(null);
        setUserUid(null);
        isAdminRef.current = false;
        setIsAdmin(false);
        setSavedIds([]);
        setProfilePrefs(createCleanProfilePrefs(detectedCountry, detectedCity));
        setChatCount(0);
        setChatListing(null);
        setCoinWallet({
          userId: '',
          coinsBalance: 0,
          totalEarned: 0,
          totalReceived: 0,
          totalGifted: 0,
          sharesCount: 0,
          updatedAt: 0,
        });
        setCoinTransactions([]);
      }
    });
    return () => unsubscribeAuth();
  }, []);

  // Real-time Ozara Coins Wallet & CoinTransactions sync + automatic gift claiming
  useEffect(() => {
    if (!userUid) {
      setIsLoadingCoins(false);
      return;
    }

    setIsLoadingCoins(true);
    let sentMap = new Map<string, CoinTransaction>();
    let receivedMap = new Map<string, CoinTransaction>();

    const mergeAndSetTransactions = () => {
      const merged = new Map<string, CoinTransaction>();
      sentMap.forEach((v, k) => merged.set(k, v));
      receivedMap.forEach((v, k) => merged.set(k, v));
      const sorted = Array.from(merged.values()).sort((a, b) => b.createdAt - a.createdAt);
      setCoinTransactions(sorted);
    };

    const unsubWallet = onSnapshot(
      doc(db, 'wallets', userUid),
      (snap) => {
        if (snap.exists()) {
          const d = snap.data();
          setCoinWallet({
            userId: d.userId || userUid,
            coinsBalance: Number(d.coinsBalance) || 0,
            totalEarned: Number(d.totalEarned) || 0,
            totalReceived: Number(d.totalReceived) || 0,
            totalGifted: Number(d.totalGifted) || 0,
            sharesCount: Number(d.sharesCount) || 0,
            updatedAt: Number(d.updatedAt) || 0,
          });
        } else {
          setCoinWallet({
            userId: userUid,
            coinsBalance: 0,
            totalEarned: 0,
            totalReceived: 0,
            totalGifted: 0,
            sharesCount: 0,
            updatedAt: 0,
          });
        }
        setIsLoadingCoins(false);
      },
      () => {
        setIsLoadingCoins(false);
      }
    );

    const parseTxDoc = (id: string, d: Record<string, any>): CoinTransaction => ({
      id,
      type: d.type === 'gift' ? 'gift' : 'share_reward',
      senderId: String(d.senderId || ''),
      senderName: String(d.senderName || 'Member'),
      recipientId: String(d.recipientId || ''),
      recipientName: String(d.recipientName || 'Seller'),
      targetType: d.targetType || 'listing',
      targetId: String(d.targetId || ''),
      targetTitle: String(d.targetTitle || ''),
      amount: Number(d.amount) || 0,
      note: typeof d.note === 'string' ? d.note : undefined,
      claimed: Boolean(d.claimed),
      createdAt: Number(d.createdAt) || 0,
    });

    const unsubSent = onSnapshot(
      query(collection(db, 'coinTransactions'), where('senderId', '==', userUid), limit(40)),
      (snap) => {
        const next = new Map<string, CoinTransaction>();
        snap.forEach((docSnap) => next.set(docSnap.id, parseTxDoc(docSnap.id, docSnap.data())));
        sentMap = next;
        mergeAndSetTransactions();
      },
      () => {}
    );

    const unsubReceived = onSnapshot(
      query(collection(db, 'coinTransactions'), where('recipientId', '==', userUid), limit(40)),
      async (snap) => {
        const next = new Map<string, CoinTransaction>();
        const unclaimed: CoinTransaction[] = [];
        snap.forEach((docSnap) => {
          const parsed = parseTxDoc(docSnap.id, docSnap.data());
          next.set(docSnap.id, parsed);
          if (parsed.type === 'gift' && parsed.recipientId === userUid && !parsed.claimed) {
            unclaimed.push(parsed);
          }
        });
        receivedMap = next;
        mergeAndSetTransactions();

        // Atomically claim any newly received Coins into this user's wallet
        if (unclaimed.length > 0 && !claimingGiftsRef.current) {
          claimingGiftsRef.current = true;
          try {
            const walletRef = doc(db, 'wallets', userUid);
            const walletSnap = await getDoc(walletRef);
            const w = walletSnap.exists() ? walletSnap.data() : {};
            const baseEarned = Math.max(0, Math.round(Number(w.totalEarned) || 0));
            const baseReceived = Math.max(0, Math.round(Number(w.totalReceived) || 0));
            const baseGifted = Math.max(0, Math.round(Number(w.totalGifted) || 0));
            const baseShares = Math.max(0, Math.round(Number(w.sharesCount) || 0));
            const added = unclaimed.reduce((sum, tx) => sum + Math.max(0, Math.round(tx.amount)), 0);

            if (added > 0) {
              const nextReceived = baseReceived + added;
              const nextBalance = Math.max(0, baseEarned + nextReceived - baseGifted);
              const batch = writeBatch(db);
              unclaimed.forEach((tx) => {
                batch.update(doc(db, 'coinTransactions', tx.id), { claimed: true });
              });
              batch.set(walletRef, {
                userId: userUid,
                coinsBalance: nextBalance,
                totalEarned: baseEarned,
                totalReceived: nextReceived,
                totalGifted: baseGifted,
                sharesCount: baseShares,
                updatedAt: Date.now(),
              });
              await batch.commit();
              showToast(`You received +${added} Ozara Coins!`);
            }
          } catch {
            // retry on next update if offline
          } finally {
            claimingGiftsRef.current = false;
          }
        }
      },
      () => {}
    );

    return () => {
      unsubWallet();
      unsubSent();
      unsubReceived();
    };
  }, [userUid]);

  // Automatic country/city detection on mount
  useEffect(() => {
    let active = true;
    detectVisitorLocation().then((loc) => {
      if (!active) return;
      setDetectedCountry(loc.country);
      setDetectedCity(loc.city);
      setUserLat(loc.lat);
      setUserLng(loc.lng);
      if (!manualCountryRef.current && !isAdminRef.current) {
        setFilters((prev) => ({
          ...prev,
          country: loc.country,
          district: 'All Cities',
        }));
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Admins automatically get All Countries global view; non-admins are locked to their detected country
  useEffect(() => {
    if (isAdmin) {
      setFilters((prev) => ({
        ...prev,
        country: 'All Countries',
        district: 'All Cities',
      }));
    } else {
      manualCountryRef.current = false;
      setFilters((prev) => ({
        ...prev,
        country: detectedCountry,
        district: 'All Cities',
      }));
    }
  }, [isAdmin, detectedCountry]);

  // Clean Single-Page Flow Navigation (supports #admin, /rider/signup, /rider/jobs, /shops, /shop/:id, /:shopHandle)
  const [activePage, setActivePage] = useState<PageView>(() => {
    const path = window.location.pathname;
    const hash = window.location.hash;
    const viewParam = new URLSearchParams(window.location.search).get('view');
    if (hash === '#admin') return 'admin';
    if (path === '/rider/signup' || hash === '#rider/signup') return 'rider_signup';
    if (path === '/rider/jobs' || hash === '#rider/jobs') return 'rider_jobs';
    if (path === '/ride' || hash === '#ride') return 'book_ride';
    if (path === '/shops' || hash === '#shops') return 'shops';
    if (path === '/shelf-sprout' || hash === '#shelf-sprout') return 'shelf_sprout';
    if (path === '/support' || hash === '#support') return 'support';
    if (viewParam === 'categories') return 'categories';
    if (path.startsWith('/shop/')) return 'shop_profile';
    if (getShopHandleFromPath(path)) return 'shop_profile';
    return 'home';
  });
  const [returnPage, setReturnPage] = useState<PageView>('home');
  const [menuOpen, setMenuOpen] = useState<boolean>(false);
  const [selectedListing, setSelectedListing] = useState<Listing | null>(null);
  const [activeDropshipCampaign, setActiveDropshipCampaign] = useState<DropshipCampaign | null>(null);
  const [chatListing, setChatListing] = useState<Listing | null>(null);
  const [pendingCallId, setPendingCallId] = useState<string | null>(() =>
    new URLSearchParams(window.location.search).get('call')
  );

  // Live incoming notifications + calls listeners -> feed Red Bell, BottomNav Menu dot & popups
  useEffect(() => {
    if (!userUid) {
      seenNotifIdsRef.current = null;
      setHeaderNotifications([]);
      setCallAlerts([]);
      return;
    }
    const q = query(
      collection(db, 'notifications'),
      where('userId', 'in', [userUid, 'all']),
      limit(20)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const docs = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<AppNotification, 'id'>) }))
          .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        setHeaderNotifications(docs);
        if (seenNotifIdsRef.current === null) {
          seenNotifIdsRef.current = new Set(docs.map((d) => d.id));
          return;
        }
        const seen = seenNotifIdsRef.current;
        for (const notif of docs) {
          if (!seen.has(notif.id)) {
            seen.add(notif.id);
            if (!notif.read) {
              showToast(notif.body || 'You have a new update.', {
                title: notif.title || 'Ozara Express',
                tone: 'alert',
                durationMs: 6000,
                actionLabel: 'View',
                onAction: () => setActivePage('account'),
              });
            }
          }
        }
      },
      () => {}
    );

    const callsQuery = query(
      collection(db, 'calls'),
      where('status', '==', 'ringing'),
      limit(10)
    );
    const unsubCalls = onSnapshot(
      callsQuery,
      (snap) => {
        const list = snap.docs.map((d) => {
          const data = d.data() as Record<string, unknown>;
          return {
            id: d.id,
            listingId: typeof data.listingId === 'string' ? data.listingId : '',
            listingTitle: typeof data.listingTitle === 'string' ? data.listingTitle : undefined,
            callerName: typeof data.callerName === 'string' ? data.callerName : 'Buyer',
            status: typeof data.status === 'string' ? data.status : 'ringing',
            createdAt: typeof data.createdAt === 'number' ? data.createdAt : undefined,
          };
        });
        setCallAlerts(list);
      },
      () => {}
    );

    return () => {
      unsub();
      unsubCalls();
    };
  }, [userUid, showToast]);

  // Confirm-to-exit guard when pressing back button from the Home screen
  const activePageRef = React.useRef<PageView>('home');
  const exitConfirmedRef = React.useRef<boolean>(false);
  useEffect(() => {
    activePageRef.current = activePage;
    if (activePage === 'home' && !window.history.state?.ozaraHomeGuard) {
      window.history.pushState({ ozaraHomeGuard: true }, '', window.location.href);
    }
  }, [activePage]);

  useEffect(() => {
    const syncRoute = () => {
      if (exitConfirmedRef.current) return;
      const path = window.location.pathname;
      const hash = window.location.hash;
      if (hash === '#admin') {
        setActivePage('admin');
      } else if (path === '/rider/signup' || hash === '#rider/signup') {
        setActivePage('rider_signup');
      } else if (path === '/rider/jobs' || hash === '#rider/jobs') {
        setActivePage('rider_jobs');
      } else if (path === '/ride' || hash === '#ride') {
        setActivePage('book_ride');
      } else if (path === '/shops' || hash === '#shops') {
        setActivePage('shops');
      } else if (path === '/shelf-sprout' || hash === '#shelf-sprout') {
        setActivePage('shelf_sprout');
      } else if (path === '/support' || hash === '#support') {
        setActivePage('support');
      } else if (path.startsWith('/shop/')) {
        const sid = decodeURIComponent(path.replace('/shop/', '').split('/')[0]);
        const match = shops.find((s) => s.id === sid || s.handle.toLowerCase() === sid.toLowerCase());
        if (match) {
          setSelectedShop(match);
          setActivePage('shop_profile');
        }
      } else if (getShopHandleFromPath(path)) {
        const slug = getShopHandleFromPath(path)!;
        const match = shops.find((s) => s.handle.toLowerCase() === slug || s.id === slug);
        if (match) {
          setSelectedShop(match);
          setActivePage('shop_profile');
        }
      } else if (activePageRef.current === 'home') {
        // Re-arm sentinel and prompt user to confirm before exiting Ozara Express
        window.history.pushState({ ozaraHomeGuard: true }, '', window.location.href);
        openConfirm({
          title: 'Exit Ozara Express?',
          description: 'Are you sure you want to leave the app right now?',
          confirmText: 'Exit App',
          cancelText: 'Stay',
          variant: 'warning',
          icon: 'logout',
          onConfirm: () => {
            exitConfirmedRef.current = true;
            window.history.go(-2);
          },
        });
      }
    };
    window.addEventListener('hashchange', syncRoute);
    window.addEventListener('popstate', syncRoute);
    return () => {
      window.removeEventListener('hashchange', syncRoute);
      window.removeEventListener('popstate', syncRoute);
    };
  }, [shops, openConfirm]);

  const PROTECTED_PAGES = useMemo(
    () =>
      new Set<PageView>([
        'sell',
        'chats',
        'saved',
        'account',
        'call',
        'report',
        'dropship',
        'rider_signup',
        'rider_jobs',
        'shop_create',
        'post_request',
      ]),
    []
  );

  const navigateTo = (page: PageView, backTarget?: PageView) => {
    setMenuOpen(false);
    if (PROTECTED_PAGES.has(page) && !userUid && !auth.currentUser) {
      const labels: Partial<Record<PageView, string>> = {
        sell: 'Sign in to post an ad',
        post_request: 'Sign in to post a buyer request',
        chats: 'Sign in to view messages',
        saved: 'Sign in to view saved ads',
        account: 'Sign in to view your profile',
        call: 'Sign in to call sellers',
        report: 'Sign in to report a listing',
        dropship: 'Sign in to start earning',
        rider_signup: 'Sign in to become a rider',
        rider_jobs: 'Sign in to open the rider map',
        shop_create: 'Sign in to create your shop',
      };
      setReturnPage(page);
      setActivePage('auth');
      showToast(labels[page] || 'Sign in to continue');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (backTarget) {
      setReturnPage(backTarget);
    } else if (
      activePage === 'home' ||
      activePage === 'categories' ||
      activePage === 'saved' ||
      activePage === 'account' ||
      activePage === 'shops'
    ) {
      setReturnPage(activePage);
    }
    setActivePage(page);
    if (page === 'admin') {
      window.history.replaceState(null, '', '#admin');
    } else if (page === 'rider_signup') {
      window.history.pushState(null, '', '/rider/signup');
    } else if (page === 'rider_jobs') {
      window.history.pushState(null, '', '/rider/jobs');
    } else if (page === 'book_ride') {
      window.history.pushState(null, '', '/ride');
    } else if (page === 'shops') {
      window.history.pushState(null, '', '/shops');
    } else if (page === 'shelf_sprout') {
      window.history.pushState(null, '', '/shelf-sprout');
    } else if (page === 'support') {
      window.history.pushState(null, '', '/support');
    } else if (page === 'categories') {
      window.history.pushState(null, '', '/?view=categories');
    } else if (page !== 'shop_profile' && (
      window.location.hash === '#admin' ||
      window.location.pathname === '/rider/signup' ||
      window.location.pathname === '/rider/jobs' ||
      window.location.pathname === '/ride' ||
      window.location.pathname === '/shops' ||
      window.location.pathname === '/shelf-sprout' ||
      window.location.pathname === '/support' ||
      window.location.search.includes('view=categories') ||
      window.location.pathname.startsWith('/shop/') ||
      Boolean(getShopHandleFromPath(window.location.pathname))
    )) {
      window.history.replaceState(null, '', '/');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Filters (initialized with URL query parameters for Google Search & deep links)
  const [filters, setFilters] = useState<FilterState>(() => {
    const params = new URLSearchParams(window.location.search);
    const catParam = params.get('category') as CategoryId | null;
    const isValidCat =
      catParam && (catParam === 'all' || CATEGORY_LIST.some((c) => c.id === catParam));
    return {
      searchQuery: params.get('q') || '',
      category: isValidCat ? catParam : 'all',
      country: INITIAL_TZ_LOC.country,
      district: 'All Cities',
      condition: 'all',
      minPrice: '',
      maxPrice: '',
      sortBy: 'nearby',
    };
  });

  const handleDetectGps = async () => {
    setIsLocating(true);
    try {
      const loc = await detectGpsLocation();
      manualCountryRef.current = true;
      setDetectedCountry(loc.country);
      setDetectedCity(loc.city);
      setUserLat(loc.lat);
      setUserLng(loc.lng);
      setFilters((prev) => ({
        ...prev,
        country: isAdmin ? prev.country : loc.country,
        district: 'All Cities',
        sortBy: 'nearby',
      }));
      showToast(`Location updated: ${loc.city}, ${loc.country}`);
    } catch (err: any) {
      showToast(err?.message || 'Could not access device location');
    } finally {
      setIsLocating(false);
    }
  };

  // Firestore One-Time Load (avoids unnecessary real-time snapshot broadcasts on every view increment)
  useEffect(() => {
    let active = true;

    const loadServerCatalogFallback = async () => {
      try {
        const resp = await fetch('/api/catalog');
        if (!resp.ok || !active) return;
        const data = (await resp.json()) as {
          items?: Array<{
            id: string;
            title: string;
            category: CategoryId;
            price: number;
            country: string;
            district: string;
            condition: 'New' | 'Used';
            description: string;
            imageUrl: string;
            sellerName: string;
            sellerPhone?: string;
          }>;
        };
        if (!Array.isArray(data.items) || data.items.length === 0 || !active) return;
        setListings((prev) => {
          const prevById = new Map(prev.map((l) => [l.id, l]));
          return data.items!.map((item) => {
            const existing = prevById.get(item.id);
            if (existing) return existing;
            const coords = getCityCoords(item.country || 'Uganda', item.district || '');
            return {
              id: item.id,
              title: item.title,
              category: item.category,
              price: item.price,
              country: item.country || 'Uganda',
              district: item.district || 'Kampala',
              latitude: coords?.lat,
              longitude: coords?.lng,
              condition: item.condition || 'Used',
              productAge: item.condition === 'New' ? 'Brand New' : '1-2 yrs',
              isNegotiable: true,
              status: 'active',
              imageUrl: item.imageUrl || '',
              description: item.description,
              createdAt: 'Recently',
              seller: {
                name: item.sellerName || 'Ozara Seller',
                phone: item.sellerPhone || '+256 700 000000',
                joinedDate: 'Verified Seller',
                experience: '5+ yrs on Ozara',
                isVerified: true,
                rating: 4.8,
                responseRate: 'Within 10 mins',
              },
              views: 1,
            };
          });
        });
      } catch {
        // keep current listings
      } finally {
        if (active) setIsLoadingListings(false);
      }
    };

    testConnection().then(async (isConnected) => {
      if (!active) return;
      if (!isConnected) {
        await loadServerCatalogFallback();
        return;
      }
      const colRef = collection(db, 'listings');
      const listingsQuery = query(colRef, limit(30));

      try {
        const seededFlag = localStorage.getItem('ozara_seeded_v3');
        if (!seededFlag && auth.currentUser) {
          const snapshot = await getDocs(listingsQuery);
          const existingMap = new Map(snapshot.docs.map((d) => [d.id, d.data()]));
          const toUpsert = INITIAL_LISTINGS.filter((item) => {
            const existing = existingMap.get(item.id);
            return !existing || !(existing as any).country;
          });
          if (toUpsert.length > 0) {
            await Promise.all(
              toUpsert.map((item) => {
                const existing = existingMap.get(item.id);
                if (existing) {
                  return setDoc(
                    doc(db, 'listings', item.id),
                    {
                      country: item.country,
                      latitude: item.latitude ?? userLat,
                      longitude: item.longitude ?? userLng,
                    },
                    { merge: true }
                  );
                }
                return setDoc(doc(db, 'listings', item.id), {
                  title: item.title,
                  category: item.category,
                  price: item.price,
                  country: item.country,
                  district: item.district,
                  latitude: item.latitude ?? userLat,
                  longitude: item.longitude ?? userLng,
                  condition: item.condition,
                  productAge: item.productAge || (item.condition === 'New' ? 'Brand New' : '1-2 yrs'),
                  isNegotiable: item.isNegotiable ?? true,
                  status: 'active',
                  imageUrl: item.imageUrl,
                  additionalImages: item.additionalImages || [],
                  description: item.description,
                  isTopAd: item.isTopAd || false,
                  createdAt: item.createdAt,
                  sellerName: item.seller.name,
                  sellerPhone: item.seller.phone,
                  sellerWhatsapp: item.seller.whatsapp || '',
                  sellerIsVerified: item.seller.isVerified,
                  sellerRating: item.seller.rating,
                  sellerExperience: item.seller.experience || '5+ yrs on Ozara',
                  views: item.views,
                  ownerId: null,
                });
              })
            );
          }
          localStorage.setItem('ozara_seeded_v3', 'true');
        }
      } catch (err) {
        console.warn('Initial seed check skipped:', err);
      }

      try {
        const [snapshot, suspSnap, settingsSnap, apkSnap] = await Promise.all([
          getDocs(listingsQuery),
          getDocs(query(collection(db, 'suspendedSellers'), limit(30))).catch(() => null),
          getDoc(doc(db, 'settings', 'marketplace')).catch(() => null),
          getDoc(doc(db, 'settings', 'apk')).catch(() => null),
        ]);
        if (!active) return;

        if (settingsSnap?.exists()) {
          setAutoApproveListings(Boolean(settingsSnap.data().autoApproveListings));
        }
        if (apkSnap?.exists()) {
          const savedUrl = String(apkSnap.data().updatedBy || '').trim();
          if (/^https:\/\/\S+/i.test(savedUrl)) {
            setOfficialApkUrl(savedUrl);
          }
        }

        const items: Listing[] = [];
        const idSet = new Set<string>();
        snapshot.forEach((docSnap) => {
          idSet.add(docSnap.id);
          const data = docSnap.data();
          const itemCountry = data.country || 'Uganda';
          const fallbackCoords = getCityCoords(itemCountry, data.district || '');
          items.push({
            id: docSnap.id,
            title: data.title,
            category: data.category as CategoryId,
            price: data.price,
            country: itemCountry,
            district: data.district,
            latitude: typeof data.latitude === 'number' ? data.latitude : fallbackCoords?.lat,
            longitude: typeof data.longitude === 'number' ? data.longitude : fallbackCoords?.lng,
            condition: data.condition as 'New' | 'Used',
            productAge: data.productAge || (data.condition === 'New' ? 'Brand New' : '1-2 yrs'),
            isNegotiable: data.isNegotiable ?? true,
            status: data.status || 'active',
            autoApproveAt: typeof data.autoApproveAt === 'number' ? data.autoApproveAt : undefined,
            imageUrl: data.imageUrl,
            additionalImages: data.additionalImages,
            description: data.description,
            isTopAd: data.isTopAd,
            createdAt: data.createdAt,
            sellerLastSeen: typeof data.sellerLastSeen === 'number' ? data.sellerLastSeen : undefined,
            seller: {
              name: data.sellerName,
              phone: data.sellerPhone,
              whatsapp: data.sellerWhatsapp || undefined,
              joinedDate: data.sellerExperience || '5+ yrs on Ozara',
              experience: data.sellerExperience || '5+ yrs on Ozara',
              isVerified: data.sellerIsVerified ?? true,
              rating: data.sellerRating ?? 4.8,
              responseRate: 'Within 10 mins',
            },
            views: data.views || 1,
            ownerId: data.ownerId || null,
          });
        });
        firestoreListingIdsRef.current = idSet;
        if (items.length > 0) {
          setListings(items);
        }

        if (suspSnap) {
          const list: SuspendedSeller[] = [];
          suspSnap.forEach((d) => {
            const data = d.data();
            list.push({
              id: d.id,
              sellerName: data.sellerName || '',
              sellerPhone: data.sellerPhone || '',
              ownerId: data.ownerId || null,
              reason: data.reason || '',
              suspendedBy: data.suspendedBy || PRIMARY_ADMIN_EMAIL,
              createdAt: data.createdAt || 0,
            });
          });
          setSuspendedSellers(list);
        }
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        if (msg.includes('offline') || msg.includes('unavailable')) {
          await loadServerCatalogFallback();
          return;
        }
        handleFirestoreError(error, OperationType.LIST, 'listings');
      } finally {
        if (active) setIsLoadingListings(false);
      }
    });

    return () => {
      active = false;
    };
  }, []);

  // Load public Shops from Firestore once on mount
  useEffect(() => {
    let active = true;
    setIsLoadingShops(true);
    getDocs(query(collection(db, 'shops'), limit(50)))
      .then((snap) => {
        if (!active) return;
        const list: ShopProfile[] = [];
        snap.forEach((docSnap) => {
          const data = docSnap.data();
          list.push({
            id: docSnap.id,
            ownerId: data.ownerId || docSnap.id,
            name: data.name || 'Shop',
            handle: data.handle || 'shop',
            bio: data.bio || '',
            category: data.category || 'general',
            city: data.city || 'Kampala',
            country: data.country || 'Uganda',
            phone: data.phone,
            whatsapp: data.whatsapp,
            avatarUrl: data.avatarUrl,
            bannerUrl: data.bannerUrl,
            themeColor: data.themeColor || 'blue',
            isVerified: Boolean(data.isVerified),
            followersCount: Number(data.followersCount) || 0,
            likesCount: Number(data.likesCount) || 0,
            ratingSum: Number(data.ratingSum) || 0,
            ratingCount: Number(data.ratingCount) || 0,
            createdAt: Number(data.createdAt) || 0,
            updatedAt: Number(data.updatedAt) || 0,
          });
        });
        setShops(list);

        if (window.location.pathname.startsWith('/shop/')) {
          const sid = decodeURIComponent(window.location.pathname.replace('/shop/', '').split('/')[0]);
          const found = list.find((s) => s.id === sid || s.handle.toLowerCase() === sid.toLowerCase());
          if (found) {
            setSelectedShop(found);
            setActivePage('shop_profile');
          } else {
            setActivePage('shops');
          }
        } else {
          const slug = getShopHandleFromPath(window.location.pathname);
          if (slug) {
            const found = list.find((s) => s.handle.toLowerCase() === slug || s.id === slug);
            if (found) {
              setSelectedShop(found);
              setActivePage('shop_profile');
            } else {
              setActivePage('home');
            }
          }
        }
      })
      .catch(() => {
        if (active) setShops([]);
      })
      .finally(() => {
        if (active) setIsLoadingShops(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Live Buyer Requests from Firestore
  useEffect(() => {
    setIsLoadingRequests(true);
    const q = query(
      collection(db, 'buyer_requests'),
      orderBy('createdAt', 'desc'),
      limit(50)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const items: BuyerRequest[] = snap.docs.map((docSnap) => {
          const d = docSnap.data() as Record<string, unknown>;
          return {
            id: docSnap.id,
            title: String(d.title || ''),
            category: (d.category as CategoryId) || 'phones',
            description: String(d.description || ''),
            minBudget: Number(d.minBudget) || 0,
            maxBudget: Number(d.maxBudget) || 0,
            locationLat: Number(d.locationLat) || 0.3136,
            locationLng: Number(d.locationLng) || 32.5811,
            neighborhood: String(d.neighborhood || 'Kampala'),
            urgency:
              d.urgency === 'Needed Today' || d.urgency === 'This Week' || d.urgency === 'Flexible'
                ? d.urgency
                : 'Flexible',
            status:
              d.status === 'active' || d.status === 'fulfilled' || d.status === 'closed'
                ? d.status
                : 'active',
            createdAt: Number(d.createdAt) || Date.now(),
            updatedAt: Number(d.updatedAt) || Number(d.createdAt) || Date.now(),
            buyerId: String(d.buyerId || ''),
            buyerName: String(d.buyerName || 'Ozara Buyer'),
            contactPreference:
              d.contactPreference === 'in_app_message' ? 'in_app_message' : 'phone_whatsapp',
            buyerPhone: typeof d.buyerPhone === 'string' ? d.buyerPhone : undefined,
            buyerWhatsapp: typeof d.buyerWhatsapp === 'string' ? d.buyerWhatsapp : undefined,
            offersCount: Number(d.offersCount) || 0,
          };
        });
        setBuyerRequests(items);
        setIsLoadingRequests(false);
      },
      () => {
        setIsLoadingRequests(false);
      }
    );
    return () => unsub();
  }, []);

  const myShops = useMemo(() => {
    if (!userUid) return [];
    return shops.filter((s) => s.ownerId === userUid);
  }, [shops, userUid]);

  const myShop = useMemo(() => myShops[0] || null, [myShops]);

  const handleOpenShop = (shop: ShopProfile) => {
    setSelectedShop(shop);
    setActivePage('shop_profile');
    setReturnPage(activePage === 'shop_profile' ? returnPage : activePage);
    window.history.pushState(null, '', `/${encodeURIComponent(getShopPathSegment(shop))}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleStartNewShop = (fromPage: PageView = activePage) => {
    setEditingShop(null);
    navigateTo('shop_create', fromPage);
  };

  const handleStartEditShop = (shop: ShopProfile, fromPage: PageView = activePage) => {
    setEditingShop(shop);
    navigateTo('shop_create', fromPage);
  };

  const handleShopUpdated = (updated: ShopProfile) => {
    setShops((prev) => {
      const exists = prev.some((s) => s.id === updated.id);
      return exists ? prev.map((s) => (s.id === updated.id ? updated : s)) : [updated, ...prev];
    });
    setSelectedShop((curr) => (curr && curr.id === updated.id ? updated : curr));
  };

  const handleSaveShop = async (
    payload: Omit<
      ShopProfile,
      | 'id'
      | 'ownerId'
      | 'isVerified'
      | 'followersCount'
      | 'likesCount'
      | 'ratingSum'
      | 'ratingCount'
      | 'createdAt'
      | 'updatedAt'
    >
  ) => {
    const uid = userUid || auth.currentUser?.uid;
    if (!uid) {
      navigateTo('auth', 'shop_create');
      return;
    }

    const cleanHandle = sanitizeShopHandle(payload.handle || payload.name);
    if (!cleanHandle || cleanHandle.length < 2) {
      throw new Error('Please choose a valid shop website link name.');
    }
    if (isReservedShopHandle(cleanHandle)) {
      throw new Error(`"${cleanHandle}" is reserved by Ozara Express. Please pick another name.`);
    }

    const existing = editingShop && editingShop.ownerId === uid ? editingShop : null;
    const handleTaken = shops.some(
      (s) => s.id !== existing?.id && s.handle.toLowerCase() === cleanHandle.toLowerCase()
    );
    if (handleTaken) {
      throw new Error(`ozaraexpress.online/${cleanHandle} is already taken. Try a different link name.`);
    }

    const now = Date.now();
    const isExtraShop = !existing && myShops.length >= 1;
    const targetShopId = existing
      ? existing.id
      : myShops.length === 0 && !shops.some((s) => s.id === uid)
      ? uid
      : `${uid}_shop_${now}`;
    const shopRef = doc(db, 'shops', targetShopId);

    const savedShop: ShopProfile = {
      id: targetShopId,
      ownerId: uid,
      name: payload.name,
      handle: cleanHandle,
      bio: payload.bio,
      category: payload.category,
      city: payload.city,
      country: payload.country,
      phone: payload.phone || '',
      whatsapp: payload.whatsapp || '',
      avatarUrl: payload.avatarUrl || '',
      bannerUrl: payload.bannerUrl || '',
      themeColor: payload.themeColor,
      isVerified: existing?.isVerified ?? false,
      followersCount: existing?.followersCount ?? 0,
      likesCount: existing?.likesCount ?? 0,
      ratingSum: existing?.ratingSum ?? 0,
      ratingCount: existing?.ratingCount ?? 0,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };

    if (existing) {
      await updateDoc(shopRef, {
        name: savedShop.name,
        handle: savedShop.handle,
        bio: savedShop.bio,
        category: savedShop.category,
        city: savedShop.city,
        country: savedShop.country,
        phone: savedShop.phone,
        whatsapp: savedShop.whatsapp,
        avatarUrl: savedShop.avatarUrl,
        bannerUrl: savedShop.bannerUrl,
        themeColor: savedShop.themeColor,
        updatedAt: now,
      });
    } else if (isExtraShop) {
      // Check live wallet balance and atomically deduct 5,000 OZC for additional shop
      const walletRef = doc(db, 'wallets', uid);
      const walletSnap = await getDoc(walletRef);
      const w = walletSnap.exists() ? walletSnap.data() : {};
      const currentEarned = Math.max(0, Math.round(Number(w.totalEarned) || 0));
      const currentReceived = Math.max(0, Math.round(Number(w.totalReceived) || 0));
      const currentGifted = Math.max(0, Math.round(Number(w.totalGifted) || 0));
      const currentShares = Math.max(0, Math.round(Number(w.sharesCount) || 0));
      const currentBalance = Math.max(0, currentEarned + currentReceived - currentGifted);

      if (currentBalance < EXTRA_SHOP_COIN_COST) {
        throw new Error(
          `You need ${EXTRA_SHOP_COIN_COST.toLocaleString()} Ozara Coins to open an extra shop (current balance: ${currentBalance.toLocaleString()} OZC).`
        );
      }

      const nextGifted = currentGifted + EXTRA_SHOP_COIN_COST;
      const nextBalance = Math.max(0, currentEarned + currentReceived - nextGifted);
      const senderName = (
        profilePrefs.displayName ||
        (userEmail ? userEmail.split('@')[0] : '') ||
        'Ozara Member'
      ).slice(0, 100);
      const txId = `shop_unlock_${uid.slice(0, 8)}_${now}`;

      const batch = writeBatch(db);
      batch.set(shopRef, {
        ownerId: savedShop.ownerId,
        name: savedShop.name,
        handle: savedShop.handle,
        bio: savedShop.bio,
        category: savedShop.category,
        city: savedShop.city,
        country: savedShop.country,
        phone: savedShop.phone,
        whatsapp: savedShop.whatsapp,
        avatarUrl: savedShop.avatarUrl,
        bannerUrl: savedShop.bannerUrl,
        themeColor: savedShop.themeColor,
        isVerified: false,
        followersCount: 0,
        likesCount: 0,
        ratingSum: 0,
        ratingCount: 0,
        createdAt: now,
        updatedAt: now,
      });
      batch.set(walletRef, {
        userId: uid,
        coinsBalance: nextBalance,
        totalEarned: currentEarned,
        totalReceived: currentReceived,
        totalGifted: nextGifted,
        sharesCount: currentShares,
        updatedAt: now,
      });
      batch.set(doc(db, 'coinTransactions', txId), {
        type: 'gift',
        senderId: uid,
        senderName,
        recipientId: 'ozara_platform',
        recipientName: 'Ozara Express',
        targetType: 'shop',
        targetId: targetShopId,
        targetTitle: `Extra Shop: ${savedShop.name}`.slice(0, 150),
        amount: EXTRA_SHOP_COIN_COST,
        note: `Unlocked ozaraexpress.online/${savedShop.handle}`.slice(0, 200),
        claimed: true,
        createdAt: now,
      });
      await batch.commit();
    } else {
      await setDoc(shopRef, {
        ownerId: savedShop.ownerId,
        name: savedShop.name,
        handle: savedShop.handle,
        bio: savedShop.bio,
        category: savedShop.category,
        city: savedShop.city,
        country: savedShop.country,
        phone: savedShop.phone,
        whatsapp: savedShop.whatsapp,
        avatarUrl: savedShop.avatarUrl,
        bannerUrl: savedShop.bannerUrl,
        themeColor: savedShop.themeColor,
        isVerified: savedShop.isVerified,
        followersCount: 0,
        likesCount: 0,
        ratingSum: 0,
        ratingCount: 0,
        createdAt: now,
        updatedAt: now,
      });
    }

    setEditingShop(null);
    handleShopUpdated(savedShop);
    showToast(
      existing
        ? 'Shop updated!'
        : isExtraShop
        ? `New shop launched! ${EXTRA_SHOP_COIN_COST.toLocaleString()} OZC used.`
        : `Free shop live at ozaraexpress.online/${savedShop.handle}!`
    );
    handleOpenShop(savedShop);
  };

  // Lightweight buyer-seller chat count (strictly excludes EMMA AI support threads)
  useEffect(() => {
    if (!userUid) {
      setChatCount(0);
      return;
    }

    let active = true;
    const qParticipant = query(
      collection(db, 'chats'),
      where('participantIds', 'array-contains', userUid),
      limit(60)
    );
    const qBuyer = query(collection(db, 'chats'), where('buyerId', '==', userUid), limit(60));
    const qSeller = query(collection(db, 'chats'), where('sellerOwnerId', '==', userUid), limit(60));

    Promise.allSettled([getDocs(qParticipant), getDocs(qBuyer), getDocs(qSeller)])
      .then((results) => {
        if (!active) return;
        const ids = new Set<string>();
        for (const res of results) {
          if (res.status === 'fulfilled') {
            res.value.forEach((d: any) => {
              const data = d.data() || {};
              if (!isSupportThreadId(d.id, data.listingId)) {
                ids.add(d.id);
              }
            });
          }
        }
        setChatCount(ids.size);
      })
      .catch(() => {
        if (active) setChatCount(0);
      });
    return () => {
      active = false;
    };
  }, [userUid]);

  const handleFilterChange = (updates: Partial<FilterState>) => {
    setFilters((prev) => {
      const next = { ...prev, ...updates };
      if (!isAdmin) {
        next.country = detectedCountry;
      }
      return next;
    });
    if (updates.searchQuery !== undefined && activePage !== 'home') {
      setActivePage('home');
    }
  };

  const resetFilters = () => {
    setOriginFilter('all');
    setFilters({
      searchQuery: '',
      category: 'all',
      country: isAdmin ? 'All Countries' : detectedCountry,
      district: 'All Cities',
      condition: 'all',
      minPrice: '',
      maxPrice: '',
      sortBy: 'nearby',
    });
  };

  const handleToggleSave = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!userUid && !auth.currentUser) {
      showToast('Please sign in to save ads to your account');
      navigateTo('auth');
      return;
    }
    const uid = userUid || auth.currentUser?.uid;
    setSavedIds((prev) => {
      const exists = prev.includes(id);
      const next = exists ? prev.filter((item) => item !== id) : [...prev, id];
      if (uid) {
        localStorage.setItem(`ozara_saved_${uid}`, JSON.stringify(next));
        persistUserProfileToCloud(uid, profilePrefs, next);
      }
      showToast(exists ? 'Removed from Saved Ads' : 'Saved to your account');
      return next;
    });
  };

  const handleSelectListing = (listing: Listing) => {
    const uid = userUid || auth.currentUser?.uid;
    const isOwnListing = Boolean(uid && listing.ownerId && listing.ownerId === uid);
    const isFirestoreDoc = firestoreListingIdsRef.current.has(listing.id);
    const viewStorageKey = `ozara_viewed_ids_${uid || 'anon'}`;

    let viewedIds: string[] = [];
    try {
      const raw = localStorage.getItem(viewStorageKey);
      if (raw) viewedIds = JSON.parse(raw);
    } catch {
      viewedIds = [];
    }

    // Count views only when necessary: real Firestore ad, not owner, not admin moderation, not already viewed
    const shouldIncrement =
      !isOwnListing &&
      !isAdmin &&
      isFirestoreDoc &&
      listing.status !== 'suspended' &&
      !viewedIds.includes(listing.id);

    const updated = shouldIncrement ? { ...listing, views: (listing.views || 0) + 1 } : listing;

    if (shouldIncrement) {
      try {
        localStorage.setItem(viewStorageKey, JSON.stringify([...viewedIds, listing.id].slice(-100)));
      } catch {
        // ignore storage quota errors
      }
      setListings((prev) => prev.map((l) => (l.id === listing.id ? updated : l)));
      updateDoc(doc(db, 'listings', listing.id), { views: increment(1) }).catch(() => {});
    }

    setSelectedListing(updated);
    navigateTo('product', activePage === 'product' ? returnPage : activePage);
  };

  const isSellerSuspended = (sellerName: string, sellerPhone?: string, ownerId?: string | null) => {
    return suspendedSellers.some(
      (s) =>
        (s.sellerName && s.sellerName.toLowerCase() === sellerName.toLowerCase()) ||
        (sellerPhone && s.sellerPhone && s.sellerPhone === sellerPhone) ||
        (ownerId && s.ownerId && s.ownerId === ownerId)
    );
  };

  const handleAddListing = async (newListing: Listing) => {
    if (!auth.currentUser) {
      showToast('Please sign in or create an account to post an ad');
      navigateTo('auth', 'sell');
      return;
    }

    if (isSellerSuspended(newListing.seller.name, newListing.seller.phone, newListing.ownerId)) {
      showToast('This seller account is currently suspended by an administrator.');
      return;
    }

    const listingCountry = newListing.country || detectedCountry;
    const coords =
      typeof newListing.latitude === 'number' && typeof newListing.longitude === 'number'
        ? { lat: newListing.latitude, lng: newListing.longitude }
        : getCityCoords(listingCountry, newListing.district) || { lat: userLat, lng: userLng };

    const resolvedStatus = newListing.status === 'suspended' ? 'suspended' : 'active';
    const listingPayload: Record<string, unknown> = {
      title: newListing.title,
      category: newListing.category,
      price: newListing.price,
      country: listingCountry,
      district: newListing.district,
      latitude: coords.lat,
      longitude: coords.lng,
      condition: newListing.condition,
      productAge: newListing.productAge || 'Brand New',
      isNegotiable: newListing.isNegotiable ?? true,
      status: resolvedStatus,
      imageUrl: newListing.imageUrl,
      additionalImages: newListing.additionalImages || [],
      description: newListing.description,
      isTopAd: newListing.isTopAd || false,
      createdAt: newListing.createdAt,
      sellerLastSeen: typeof newListing.sellerLastSeen === 'number' ? newListing.sellerLastSeen : Date.now(),
      sellerName: newListing.seller.name,
      sellerPhone: newListing.seller.phone,
      sellerWhatsapp: (newListing.seller.whatsapp || '').slice(0, 40),
      sellerIsVerified: true,
      sellerRating: newListing.seller.rating,
      sellerExperience: newListing.seller.experience || '5+ yrs on Ozara',
      views: newListing.views,
      ownerId: auth.currentUser.uid,
    };

    const path = `listings/${newListing.id}`;
    try {
      await setDoc(doc(db, 'listings', newListing.id), listingPayload);
      const savedListing: Listing = {
        ...newListing,
        status: resolvedStatus,
        autoApproveAt: undefined,
        country: listingCountry,
        latitude: coords.lat,
        longitude: coords.lng,
        ownerId: auth.currentUser.uid,
      };
      firestoreListingIdsRef.current.add(savedListing.id);
      setListings((prev) => [savedListing, ...prev.filter((l) => l.id !== savedListing.id)]);
      showToast('Your ad is now live on Ozara Express');
      navigateTo('home');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  };

  const handleAddBuyerRequest = async (newReq: BuyerRequest) => {
    if (!auth.currentUser) {
      showToast('Please sign in to post a buyer request');
      navigateTo('auth', 'post_request');
      return;
    }

    const payload: Record<string, unknown> = {
      title: newReq.title,
      category: newReq.category,
      description: newReq.description,
      minBudget: newReq.minBudget,
      maxBudget: newReq.maxBudget,
      locationLat: newReq.locationLat,
      locationLng: newReq.locationLng,
      neighborhood: newReq.neighborhood,
      urgency: newReq.urgency,
      status: 'active',
      createdAt: newReq.createdAt,
      updatedAt: newReq.updatedAt,
      buyerId: auth.currentUser.uid,
      buyerName: newReq.buyerName,
      contactPreference: newReq.contactPreference,
      offersCount: 0,
    };
    if (newReq.contactPreference === 'phone_whatsapp') {
      if (newReq.buyerPhone) payload.buyerPhone = newReq.buyerPhone;
      if (newReq.buyerWhatsapp) payload.buyerWhatsapp = newReq.buyerWhatsapp;
    }

    const path = `buyer_requests/${newReq.id}`;
    try {
      await setDoc(doc(db, 'buyer_requests', newReq.id), payload);
      setFeedMode('requests');
      showToast('Your buyer request is live! Sellers can now send offers.');
      navigateTo('home');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  };

  const handleUpdateRequestStatus = async (requestId: string, status: BuyerRequestStatus) => {
    try {
      await updateDoc(doc(db, 'buyer_requests', requestId), {
        status,
        updatedAt: Date.now(),
      });
      showToast(status === 'fulfilled' ? 'Request marked as fulfilled' : 'Request closed');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `buyer_requests/${requestId}`);
    }
  };

  const handleMessageRequestBuyer = (req: BuyerRequest) => {
    const syntheticListing: Listing = {
      id: req.id,
      title: `Buyer Request: ${req.title}`,
      category: req.category,
      price: req.maxBudget,
      district: req.neighborhood,
      country: detectedCountry || 'Uganda',
      latitude: req.locationLat,
      longitude: req.locationLng,
      condition: 'Used',
      imageUrl: '',
      description: req.description,
      createdAt: new Date(req.createdAt).toLocaleDateString(),
      seller: {
        name: req.buyerName,
        phone: req.buyerPhone || '',
        whatsapp: req.buyerWhatsapp,
        joinedDate: '2026',
        isVerified: true,
        rating: 5,
        responseRate: 'Fast',
      },
      views: 0,
      ownerId: req.buyerId,
    };
    setOfferModalState(null);
    handleStartChat(syntheticListing);
  };

  const handleApproveAllPending = async () => {
    const pendingItems = listings.filter((l) => isListingPendingReview(l));
    if (pendingItems.length === 0) {
      showToast('No pending products to approve');
      return;
    }
    try {
      const firestoreTargets = pendingItems.filter((l) => firestoreListingIdsRef.current.has(l.id));
      await Promise.all(
        firestoreTargets.map((item) =>
          updateDoc(doc(db, 'listings', item.id), { status: 'active' })
        )
      );
      const targetIds = new Set(pendingItems.map((p) => p.id));
      setListings((prev) =>
        prev.map((l) => (targetIds.has(l.id) ? { ...l, status: 'active' } : l))
      );
      showToast(`Approved ${pendingItems.length} pending product(s) — now live`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, 'listings');
    }
  };

  const handleToggleAutoApprove = async (enabled: boolean) => {
    try {
      await setDoc(doc(db, 'settings', 'marketplace'), {
        autoApproveListings: enabled,
        reviewWindowMinutes: 120,
        updatedBy: (userEmail || PRIMARY_ADMIN_EMAIL).slice(0, 150),
        updatedAt: Date.now(),
      });
      setAutoApproveListings(enabled);

      if (enabled) {
        const pendingItems = listings.filter((l) => isListingPendingReview(l));
        if (pendingItems.length > 0) {
          const firestoreTargets = pendingItems.filter((l) =>
            firestoreListingIdsRef.current.has(l.id)
          );
          await Promise.all(
            firestoreTargets.map((item) =>
              updateDoc(doc(db, 'listings', item.id), { status: 'active' })
            )
          );
          const targetIds = new Set(pendingItems.map((p) => p.id));
          setListings((prev) =>
            prev.map((l) => (targetIds.has(l.id) ? { ...l, status: 'active' } : l))
          );
          showToast(`Auto-Pass enabled & ${pendingItems.length} pending product(s) published live`);
          return;
        }
      }
      showToast(
        enabled
          ? 'Auto-Pass ON — all new products now publish instantly'
          : 'Auto-Pass OFF — new products require confirmation or go live in 2 hours'
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'settings/marketplace');
    }
  };

  const handleSaveApkUrl = async (url: string) => {
    const trimmed = url.trim();
    if (trimmed && !/^https:\/\/\S+/i.test(trimmed)) {
      showToast('Please enter a valid https:// GitHub APK download URL.', { tone: 'error' });
      return;
    }
    try {
      await setDoc(doc(db, 'settings', 'apk'), {
        autoApproveListings: false,
        reviewWindowMinutes: 0,
        updatedBy: trimmed,
        updatedAt: Date.now(),
      });
      setOfficialApkUrl(trimmed);
      showToast(trimmed ? 'Official APK download link saved!' : 'Official APK download link cleared.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'settings/apk');
    }
  };

  const handleDeleteListing = (id: string) => {
    const target = listings.find((l) => l.id === id);
    openConfirm({
      title: 'Delete this ad?',
      description: 'This listing will be permanently removed from Ozara Express. This cannot be undone.',
      itemLabel: target?.title,
      confirmText: 'Delete Ad',
      cancelText: 'Keep Ad',
      variant: 'danger',
      icon: 'trash',
      onConfirm: async () => {
        try {
          await deleteDoc(doc(db, 'listings', id));
          firestoreListingIdsRef.current.delete(id);
          setListings((prev) => prev.filter((l) => l.id !== id));
          showToast('Ad permanently deleted.', { title: 'Deleted', tone: 'info' });
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, `listings/${id}`);
          showToast('Could not delete this ad. Please try again.', { title: 'Error', tone: 'error' });
        }
      },
    });
  };

  const handleStartChat = (listing: Listing) => {
    if (!userUid && !auth.currentUser) {
      setSelectedListing(listing);
      setChatListing(listing);
      showToast('Please sign in to message the seller');
      navigateTo('auth', 'chats');
      return;
    }
    const uid = userUid || auth.currentUser?.uid;
    if (uid && listing.ownerId && listing.ownerId === uid) {
      showToast('You cannot message yourself on your own listing');
      return;
    }
    setSelectedListing(listing);
    setChatListing(listing);
    navigateTo('chats', 'product');
  };

  const handleStartCall = (listing: Listing) => {
    if (!userUid && !auth.currentUser) {
      setSelectedListing(listing);
      showToast('Sign in to call the seller');
      navigateTo('auth', 'product');
      return;
    }
    const uid = userUid || auth.currentUser?.uid;
    if (uid && listing.ownerId && listing.ownerId === uid) {
      showToast('You cannot call yourself on your own listing');
      return;
    }
    setSelectedListing(listing);
    navigateTo('call', activePage);
  };

  const handleReportListing = (listing: Listing) => {
    if (!userUid && !auth.currentUser) {
      setSelectedListing(listing);
      showToast('Sign in to report a listing');
      navigateTo('auth', 'product');
      return;
    }
    setSelectedListing(listing);
    navigateTo('report', 'product');
  };

  const handleAwardShareCoins = async ({
    targetType,
    targetId,
    targetTitle,
    amount = 10,
  }: {
    targetType: 'listing' | 'shop' | 'invite';
    targetId: string;
    targetTitle: string;
    amount?: number;
  }): Promise<boolean> => {
    if (!userUid || !auth.currentUser) {
      showToast('Link shared! Sign in to earn Ozara Coins when you share.');
      return false;
    }

    const safeAmount = Math.min(25, Math.max(1, Math.round(amount)));
    const today = new Date().toISOString().slice(0, 10);
    const dedupStorageKey = `ozara_share_rewards_${userUid}_${today}`;
    const itemKey = `${targetType}:${targetId}`;
    let rewardedToday: string[] = [];
    try {
      const raw = localStorage.getItem(dedupStorageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) rewardedToday = parsed;
      }
    } catch {
      rewardedToday = [];
    }

    if (rewardedToday.includes(itemKey)) {
      showToast('Shared! Share another product or store to earn more Coins today.');
      return false;
    }

    try {
      const walletRef = doc(db, 'wallets', userUid);
      const walletSnap = await getDoc(walletRef);
      const w = walletSnap.exists() ? walletSnap.data() : {};
      const currentEarned = Math.max(0, Math.round(Number(w.totalEarned) || 0));
      const currentReceived = Math.max(0, Math.round(Number(w.totalReceived) || 0));
      const currentGifted = Math.max(0, Math.round(Number(w.totalGifted) || 0));
      const currentShares = Math.max(0, Math.round(Number(w.sharesCount) || 0));

      const nextEarned = currentEarned + safeAmount;
      const nextBalance = Math.max(0, nextEarned + currentReceived - currentGifted);
      const nextShares = currentShares + 1;

      const senderName = (
        profilePrefs.displayName ||
        (userEmail ? userEmail.split('@')[0] : '') ||
        'Ozara Member'
      ).slice(0, 100);
      const cleanTargetId = (targetId || 'item').replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 128) || 'item';
      const cleanTitle = (targetTitle || 'Ozara Item').slice(0, 150);
      const txId = `share_${userUid.slice(0, 8)}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

      const batch = writeBatch(db);
      batch.set(doc(db, 'coinTransactions', txId), {
        type: 'share_reward',
        senderId: userUid,
        senderName,
        recipientId: userUid,
        recipientName: senderName,
        targetType,
        targetId: cleanTargetId,
        targetTitle: cleanTitle,
        amount: safeAmount,
        claimed: true,
        createdAt: Date.now(),
      });
      batch.set(walletRef, {
        userId: userUid,
        coinsBalance: nextBalance,
        totalEarned: nextEarned,
        totalReceived: currentReceived,
        totalGifted: currentGifted,
        sharesCount: nextShares,
        updatedAt: Date.now(),
      });
      await batch.commit();

      try {
        localStorage.setItem(dedupStorageKey, JSON.stringify([...rewardedToday, itemKey]));
      } catch {
        // non-blocking
      }

      showToast(`Shared! +${safeAmount} Ozara Coins earned`);
      return true;
    } catch {
      showToast('Could not credit share Coins right now. Please try again.');
      return false;
    }
  };

  const creditSocialFollowReward = React.useCallback(
    async (
      uid: string,
      platform: SocialPlatformOption,
      silentIfAlreadyClaimed = false
    ): Promise<boolean> => {
      const claimKey = `ozara_social_claimed_${uid}`;
      let claimedIds: string[] = [];
      try {
        const raw = localStorage.getItem(claimKey);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) claimedIds = parsed;
        }
      } catch {
        claimedIds = [];
      }

      if (claimedIds.includes(platform.id)) {
        if (!silentIfAlreadyClaimed) {
          showToast(`You already earned +${platform.rewardCoins} Coins for ${platform.name}!`);
        }
        return false;
      }

      try {
        const walletRef = doc(db, 'wallets', uid);
        const walletSnap = await getDoc(walletRef);
        const w = walletSnap.exists() ? walletSnap.data() : {};
        const currentEarned = Math.max(0, Math.round(Number(w.totalEarned) || 0));
        const currentReceived = Math.max(0, Math.round(Number(w.totalReceived) || 0));
        const currentGifted = Math.max(0, Math.round(Number(w.totalGifted) || 0));
        const currentShares = Math.max(0, Math.round(Number(w.sharesCount) || 0));

        const nextEarned = currentEarned + platform.rewardCoins;
        const nextBalance = Math.max(0, nextEarned + currentReceived - currentGifted);

        const senderName = (
          profilePrefs.displayName ||
          (userEmail ? userEmail.split('@')[0] : '') ||
          'Ozara Member'
        ).slice(0, 100);
        const txId = `social_${platform.id}_${uid.slice(0, 8)}_${Date.now()}`;

        const batch = writeBatch(db);
        batch.set(doc(db, 'coinTransactions', txId), {
          type: 'share_reward',
          senderId: uid,
          senderName,
          recipientId: uid,
          recipientName: senderName,
          targetType: 'social',
          targetId: `social_${platform.id}`,
          targetTitle: `Followed Ozara on ${platform.name}`,
          amount: platform.rewardCoins,
          claimed: true,
          createdAt: Date.now(),
        });
        batch.set(walletRef, {
          userId: uid,
          coinsBalance: nextBalance,
          totalEarned: nextEarned,
          totalReceived: currentReceived,
          totalGifted: currentGifted,
          sharesCount: currentShares,
          updatedAt: Date.now(),
        });
        await batch.commit();

        try {
          localStorage.setItem(claimKey, JSON.stringify([...claimedIds, platform.id]));
        } catch {
          // non-blocking
        }

        showToast(`Thanks for following ${platform.name}! +${platform.rewardCoins} Ozara Coins added`);
        return true;
      } catch {
        if (!silentIfAlreadyClaimed) {
          showToast('Could not credit follow Coins right now. Please try again.');
        }
        return false;
      }
    },
    [profilePrefs.displayName, userEmail, showToast]
  );

  // Auto-show Follow Platforms & Earn Coins prompt gently if not disabled with "Never ask again"
  useEffect(() => {
    if (activePage !== 'home') return;
    if (followedPlatforms.length >= OZARA_SOCIAL_PLATFORMS.length) return;
    try {
      if (localStorage.getItem('ozara_follow_prompt_never_ask') === 'true') return;
      if (sessionStorage.getItem('ozara_follow_prompt_seen_session') === 'true') return;
    } catch {
      return;
    }
    const timer = window.setTimeout(() => {
      setShowFollowPrompt(true);
    }, 6000);
    return () => window.clearTimeout(timer);
  }, [activePage, followedPlatforms.length]);

  // Auto-credit any pending social follow Coins once a guest signs in
  useEffect(() => {
    if (!userUid || !auth.currentUser) return;
    let pending: SocialPlatformId[] = [];
    try {
      const raw = localStorage.getItem('ozara_pending_social_claims');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) pending = parsed;
      }
    } catch {
      pending = [];
    }
    if (pending.length === 0) return;

    (async () => {
      for (const pid of pending) {
        const plat = OZARA_SOCIAL_PLATFORMS.find((p) => p.id === pid);
        if (plat) {
          await creditSocialFollowReward(userUid, plat, true);
        }
      }
      try {
        localStorage.removeItem('ozara_pending_social_claims');
      } catch {
        // ignore
      }
    })();
  }, [userUid, creditSocialFollowReward]);

  const handleFollowSocialPlatform = (platform: SocialPlatformOption) => {
    setFollowedPlatforms((prev) => {
      const next = prev.includes(platform.id) ? prev : [...prev, platform.id];
      try {
        localStorage.setItem('ozara_social_followed_v1', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });

    if (userUid && auth.currentUser) {
      void creditSocialFollowReward(userUid, platform);
    } else {
      try {
        const raw = localStorage.getItem('ozara_pending_social_claims');
        const current: SocialPlatformId[] = raw ? JSON.parse(raw) : [];
        if (Array.isArray(current) && !current.includes(platform.id)) {
          localStorage.setItem(
            'ozara_pending_social_claims',
            JSON.stringify([...current, platform.id])
          );
        }
      } catch {
        // ignore
      }
      showToast(`Followed ${platform.name}! Sign in anytime to receive +${platform.rewardCoins} Coins.`);
    }
  };

  const handleContinueFollowPrompt = () => {
    try {
      sessionStorage.setItem('ozara_follow_prompt_seen_session', 'true');
    } catch {
      // ignore
    }
    setShowFollowPrompt(false);
  };

  const handleNeverAskFollowPrompt = () => {
    try {
      localStorage.setItem('ozara_follow_prompt_never_ask', 'true');
      sessionStorage.setItem('ozara_follow_prompt_seen_session', 'true');
    } catch {
      // ignore
    }
    setShowFollowPrompt(false);
  };

  const handleGiftCoins = async ({
    recipientId,
    recipientName,
    targetType,
    targetId,
    targetTitle,
    amount,
    note,
  }: {
    recipientId: string;
    recipientName: string;
    targetType: 'listing' | 'shop' | 'user';
    targetId: string;
    targetTitle: string;
    amount: number;
    note?: string;
  }): Promise<boolean> => {
    if (!userUid || !auth.currentUser) {
      showToast('Sign in to gift Ozara Coins');
      navigateTo('auth', activePage);
      return false;
    }

    const cleanRecipientId = (recipientId || '').replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 128);
    if (!cleanRecipientId || cleanRecipientId === userUid) {
      showToast('You cannot gift Coins to yourself');
      return false;
    }

    const safeAmount = Math.min(5000, Math.max(1, Math.round(amount)));

    try {
      const walletRef = doc(db, 'wallets', userUid);
      const walletSnap = await getDoc(walletRef);
      const w = walletSnap.exists() ? walletSnap.data() : {};
      const currentEarned = Math.max(0, Math.round(Number(w.totalEarned) || 0));
      const currentReceived = Math.max(0, Math.round(Number(w.totalReceived) || 0));
      const currentGifted = Math.max(0, Math.round(Number(w.totalGifted) || 0));
      const currentShares = Math.max(0, Math.round(Number(w.sharesCount) || 0));
      const currentBalance = Math.max(0, currentEarned + currentReceived - currentGifted);

      if (currentBalance < safeAmount) {
        showToast('Not enough Coins. Share products or stores to earn more!');
        return false;
      }

      const nextGifted = currentGifted + safeAmount;
      const nextBalance = Math.max(0, currentEarned + currentReceived - nextGifted);

      const senderName = (
        profilePrefs.displayName ||
        (userEmail ? userEmail.split('@')[0] : '') ||
        'Ozara Member'
      ).slice(0, 100);
      const cleanRecipientName = (recipientName || 'Store').slice(0, 100);
      const cleanTargetId = (targetId || 'target').replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 128) || 'target';
      const cleanTitle = (targetTitle || cleanRecipientName).slice(0, 150);
      const txId = `gift_${userUid.slice(0, 8)}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

      const batch = writeBatch(db);
      batch.set(doc(db, 'coinTransactions', txId), {
        type: 'gift',
        senderId: userUid,
        senderName,
        recipientId: cleanRecipientId,
        recipientName: cleanRecipientName,
        targetType,
        targetId: cleanTargetId,
        targetTitle: cleanTitle,
        amount: safeAmount,
        ...(note && note.trim() ? { note: note.trim().slice(0, 200) } : {}),
        claimed: false,
        createdAt: Date.now(),
      });
      batch.set(walletRef, {
        userId: userUid,
        coinsBalance: nextBalance,
        totalEarned: currentEarned,
        totalReceived: currentReceived,
        totalGifted: nextGifted,
        sharesCount: currentShares,
        updatedAt: Date.now(),
      });
      await batch.commit();

      showToast(`Gifted ${safeAmount} Coins to ${cleanRecipientName}!`);
      return true;
    } catch {
      showToast('Could not send Coin gift right now. Please try again.');
      return false;
    }
  };

  const handleShareListing = async (listing: Listing) => {
    const url = `${window.location.origin}/?item=${encodeURIComponent(listing.id)}`;
    const shareText = `${listing.title} - UGX ${listing.price.toLocaleString()} (${listing.district}, ${listing.country || 'Uganda'}) on Ozara Express`;
    if (navigator.share) {
      try {
        await navigator.share({ title: listing.title, text: shareText, url });
        await handleAwardShareCoins({
          targetType: 'listing',
          targetId: listing.id,
          targetTitle: listing.title,
          amount: 10,
        });
      } catch {
        // user dismissed share sheet
      }
    } else if (navigator.clipboard) {
      await navigator.clipboard.writeText(`${shareText} - ${url}`);
      const awarded = await handleAwardShareCoins({
        targetType: 'listing',
        targetId: listing.id,
        targetTitle: listing.title,
        amount: 10,
      });
      if (!awarded && !userUid) {
        // toast already shown by handleAwardShareCoins
      }
    }
  };

  // Public visible listings (excludes suspended & 2-hour pending listings & suspended sellers) + nearby distance
  const publicListings = useMemo(() => {
    return listings
      .filter(
        (item) =>
          isListingLive(item) &&
          !isSellerSuspended(item.seller.name, item.seller.phone, item.ownerId)
      )
      .map((item) => {
        const coords =
          typeof item.latitude === 'number' && typeof item.longitude === 'number'
            ? { lat: item.latitude, lng: item.longitude }
            : getCityCoords(item.country || 'Uganda', item.district);
        const distanceKm = coords ? haversineKm(userLat, userLng, coords.lat, coords.lng) : undefined;
        return {
          ...item,
          country: item.country || 'Uganda',
          distanceKm,
        };
      });
  }, [listings, suspendedSellers, userLat, userLng]);

  const filteredListings = useMemo(() => {
    const adminCountryFilter =
      isAdmin && filters.country && filters.country !== 'All Countries'
        ? normalizeCountryKey(filters.country)
        : null;

    return publicListings
      .filter((item) => {
        if (originFilter === 'local') {
          if (!isLocalUganda(item.country)) return false;
        } else if (originFilter !== 'all') {
          if (normalizeCountryKey(item.country) !== originFilter) return false;
        } else if (adminCountryFilter) {
          if (normalizeCountryKey(item.country) !== adminCountryFilter) return false;
        }
        if (
          filters.searchQuery.trim() &&
          !item.title.toLowerCase().includes(filters.searchQuery.toLowerCase()) &&
          !item.description.toLowerCase().includes(filters.searchQuery.toLowerCase())
        ) {
          return false;
        }
        if (filters.category !== 'all' && item.category !== filters.category) return false;
        if (
          filters.district !== 'All Cities' &&
          item.district.toLowerCase() !== filters.district.toLowerCase()
        ) {
          return false;
        }
        if (filters.condition !== 'all' && item.condition !== filters.condition) return false;
        if (filters.minPrice !== '' && item.price < Number(filters.minPrice)) return false;
        if (filters.maxPrice !== '' && item.price > Number(filters.maxPrice)) return false;
        return true;
      })
      .sort((a, b) => {
        if (filters.sortBy === 'nearby') {
          return (a.distanceKm ?? 99999) - (b.distanceKm ?? 99999);
        }
        if (filters.sortBy === 'price_low') return a.price - b.price;
        if (filters.sortBy === 'price_high') return b.price - a.price;
        return 0;
      });
  }, [publicListings, filters, isAdmin, originFilter]);

  const filteredBuyerRequests = useMemo(() => {
    const q = filters.searchQuery.trim().toLowerCase();
    return buyerRequests.filter((req) => {
      if (filters.category !== 'all' && req.category !== filters.category) return false;
      if (
        q &&
        !req.title.toLowerCase().includes(q) &&
        !req.description.toLowerCase().includes(q) &&
        !req.neighborhood.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [buyerRequests, filters.category, filters.searchQuery]);

  const activeBuyerRequestsCount = useMemo(
    () => filteredBuyerRequests.filter((r) => r.status === 'active').length,
    [filteredBuyerRequests]
  );

  const savedListings = useMemo(() => {
    return publicListings.filter((item) => savedIds.includes(item.id));
  }, [publicListings, savedIds]);

  const userListings = useMemo(() => {
    if (!userUid) return [];
    return listings.filter((item) => item.ownerId === userUid);
  }, [listings, userUid]);

  const similarListings = useMemo(() => {
    if (!selectedListing) return [];
    return publicListings
      .filter((l) => l.id !== selectedListing.id && l.category === selectedListing.category)
      .slice(0, 4);
  }, [publicListings, selectedListing]);

  // Open ?ad=<id> (and optional ?call=<callId> or ?camp=<campaignId>) deep link on initial load when listings arrive
  const deepLinkAppliedRef = React.useRef(false);
  useEffect(() => {
    if (deepLinkAppliedRef.current) return;
    const params = new URLSearchParams(window.location.search);
    const adId = params.get('ad');
    const callParam = params.get('call');
    const campParam = params.get('camp');
    if (!adId) {
      deepLinkAppliedRef.current = true;
      return;
    }
    const found = listings.find(
      (l) => l.id === adId && (isListingLive(l) || isAdmin || (userUid && l.ownerId === userUid))
    );
    if (found) {
      deepLinkAppliedRef.current = true;
      setSelectedListing(found);
      if (campParam && /^[a-zA-Z0-9_-]{3,128}$/.test(campParam)) {
        getDoc(doc(db, 'dropship_campaigns', campParam))
          .then((snap) => {
            if (!snap.exists()) return;
            const data = snap.data() as Omit<DropshipCampaign, 'id'>;
            if (data.status !== 'active' || data.listingId !== found.id) return;
            setActiveDropshipCampaign({ id: snap.id, ...data });
            const clickKey = `ozara_camp_click_${snap.id}`;
            try {
              if (!sessionStorage.getItem(clickKey) && data.agentId !== userUid) {
                sessionStorage.setItem(clickKey, '1');
                updateDoc(doc(db, 'dropship_campaigns', snap.id), {
                  clicksCount: increment(1),
                  updatedAt: Date.now(),
                }).catch(() => {});
              }
            } catch {}
          })
          .catch(() => {});
      }
      if (callParam) {
        setPendingCallId(callParam);
        setActivePage('call');
      } else {
        setActivePage('product');
      }
    }
  }, [listings, isAdmin, userUid]);

  // Update sellerLastSeen once per session on user's own Firestore listings
  const presenceSyncedRef = React.useRef<string | null>(null);
  useEffect(() => {
    if (!userUid || presenceSyncedRef.current === userUid) return;
    const ownedFirestoreIds = listings
      .filter((l) => l.ownerId === userUid && firestoreListingIdsRef.current.has(l.id))
      .map((l) => l.id)
      .slice(0, 10);
    if (ownedFirestoreIds.length === 0) return;

    presenceSyncedRef.current = userUid;
    const now = Date.now();
    ownedFirestoreIds.forEach((id) => {
      updateDoc(doc(db, 'listings', id), { sellerLastSeen: now }).catch(() => {});
    });
    setListings((prev) =>
      prev.map((l) => (l.ownerId === userUid ? { ...l, sellerLastSeen: now } : l))
    );
  }, [userUid, listings]);

  // Dynamic SEO metadata, canonical URL & Schema.org structured data for Google Search
  useEffect(() => {
    const origin = window.location.origin;
    const baseUrl = `${origin}${window.location.pathname}`;

    if (activePage === 'product' && selectedListing) {
      const adUrl = `${origin}/?ad=${encodeURIComponent(selectedListing.id)}`;
      if (window.location.hash !== '#admin') {
        window.history.replaceState(null, '', `/?ad=${encodeURIComponent(selectedListing.id)}`);
      }
      applySeoMetadata({
        title: `${selectedListing.title.slice(0, 45)} – Ozara Express`,
        description: `${selectedListing.condition} in ${selectedListing.district}, ${selectedListing.country || 'Uganda'} for UGX ${selectedListing.price.toLocaleString()}. ${selectedListing.description}`.slice(0, 158),
        image: selectedListing.imageUrl,
        canonicalUrl: adUrl,
        structuredData: buildListingStructuredData(selectedListing, adUrl),
      });
      return;
    }

    if (activePage === 'categories') {
      const catUrl = `${origin}/?view=categories`;
      applySeoMetadata({
        title: 'All Categories — Ozara Express Marketplace',
        description:
          'Explore phones, vehicles, property, electronics, fashion, appliances, agriculture, and services near you on Ozara Express.',
        canonicalUrl: catUrl,
        structuredData: buildMarketplaceStructuredData(publicListings, origin),
      });
      return;
    }

    if (activePage === 'shelf_sprout') {
      applySeoMetadata({
        title: 'Shelf Sprout Digital Book Store — Ozara Express',
        description:
          'Discover, publish, and download free or author-approved PDF eBooks on Ozara Express Shelf Sprout.',
        canonicalUrl: `${origin}/shelf-sprout`,
        structuredData: buildMarketplaceStructuredData(publicListings, origin),
      });
      return;
    }

    if (activePage === 'book_ride') {
      applySeoMetadata({
        title: 'Ozara Ride & Express Delivery — Ozara Express',
        description:
          'Book fast boda and express parcel delivery rides across Kampala and nearby cities on Ozara Express.',
        canonicalUrl: `${origin}/ride`,
        structuredData: buildMarketplaceStructuredData(publicListings, origin),
      });
      return;
    }

    if (activePage === 'support') {
      applySeoMetadata({
        title: 'EMMA AI Support — Ozara Express',
        description:
          'Get instant 24/7 customer support from EMMA AI on Ozara Express.',
        canonicalUrl: `${origin}/support`,
        structuredData: buildMarketplaceStructuredData(publicListings, origin),
      });
      return;
    }

    if (activePage === 'chats') {
      applySeoMetadata({
        title: 'Messages — Ozara Express Messenger',
        description:
          'Chat directly with buyers and sellers on Ozara Express Messenger.',
        canonicalUrl: baseUrl,
        structuredData: buildMarketplaceStructuredData(publicListings, origin),
      });
      return;
    }

    if (activePage === 'terms') {
      applySeoMetadata({
        title: 'Terms & Conditions — Ozara Express Marketplace',
        description:
          'Read Ozara Express marketplace rules, listing review policy, safe trading guidelines, and privacy terms.',
        canonicalUrl: baseUrl,
        structuredData: buildMarketplaceStructuredData(publicListings, origin),
      });
      return;
    }

    if (activePage === 'referrals' || activePage === 'coins') {
      applySeoMetadata({
        title: 'Ozara Coins Dashboard — Earn & Gift Coins | Ozara Express',
        description: 'Share products or stores on Ozara Express to earn real Coins and gift them directly to sellers and stores.',
        canonicalUrl: baseUrl,
        structuredData: buildMarketplaceStructuredData(publicListings, origin),
      });
      return;
    }

    if (activePage === 'dropship') {
      applySeoMetadata({
        title: 'Verified Dropshipping & Earnings — Ozara Express',
        description: 'Upload your ID and NIN number to verify your agent account and start making money with dropshipping.',
        canonicalUrl: baseUrl,
        structuredData: buildMarketplaceStructuredData(publicListings, origin),
      });
      return;
    }

    if (activePage === 'rider_signup' || activePage === 'rider_jobs') {
      applySeoMetadata({
        title: activePage === 'rider_signup' ? 'Delivery Rider Registration — Ozara Express' : 'Rider Job Board — Ozara Express',
        description: 'Deliver orders across Kampala with Ozara Express, track live drops on OpenStreetMap, and earn UGX per delivery.',
        canonicalUrl: baseUrl,
        structuredData: buildMarketplaceStructuredData(publicListings, origin),
      });
      return;
    }

    if (activePage === 'shops') {
      applySeoMetadata({
        title: 'Verified Seller Storefronts — Ozara Express',
        description: 'Discover trusted local shops and brands on Ozara Express. Follow sellers, read customer reviews, and shop directly.',
        canonicalUrl: `${origin}/shops`,
        structuredData: buildMarketplaceStructuredData(publicListings, origin),
      });
      return;
    }

    if (activePage === 'shop_profile' && selectedShop) {
      const shopHandleLabel = selectedShop.handle ? ` (@${selectedShop.handle})` : '';
      applySeoMetadata({
        title: `${selectedShop.name.slice(0, 40)}${shopHandleLabel} — Ozara Express Storefront`,
        description: `${selectedShop.bio || `Shop from ${selectedShop.name} in ${selectedShop.city}, ${selectedShop.country}.`} ${selectedShop.followersCount} followers on Ozara Express.`.slice(0, 158),
        image: selectedShop.bannerUrl || selectedShop.avatarUrl,
        canonicalUrl: `${origin}/${encodeURIComponent(getShopPathSegment(selectedShop))}`,
        structuredData: buildMarketplaceStructuredData(
          publicListings.filter((l) => l.ownerId === selectedShop.ownerId),
          origin
        ),
      });
      return;
    }

    const activeCatObj =
      filters.category !== 'all'
        ? CATEGORY_LIST.find((c) => c.id === filters.category)
        : null;
    const querySuffix =
      filters.category !== 'all' ? `?category=${encodeURIComponent(filters.category)}` : '';
    const canonical = `${origin}${querySuffix || '/'}`;

    if (activePage === 'home' && window.location.hash !== '#admin') {
      window.history.replaceState(null, '', querySuffix || '/');
    }

    applySeoMetadata({
      title: activeCatObj
        ? `${activeCatObj.name} — Ozara Express | Local & Global Marketplace`
        : 'Ozara Express — Local & Global Online Marketplace',
      description: activeCatObj
        ? `Browse ${activeCatObj.name.toLowerCase()} in ${detectedCity}, ${detectedCountry}. Contact verified sellers directly on Ozara Express.`
        : 'Ozara Express by OZARA+ Technologies (Ozara Technologies, 2027) — your local & global online marketplace for phones, cars, property, fashion, eBooks, and fast delivery.',
      canonicalUrl: activePage === 'home' ? canonical : baseUrl,
      structuredData: buildMarketplaceStructuredData(filteredListings, origin),
    });
  }, [activePage, selectedListing, selectedShop, filters.category, detectedCity, detectedCountry, publicListings, filteredListings]);

  const bottomNavActive =
    activePage === 'categories' || activePage === 'saved'
      ? activePage
      : 'home';

  const handleRequestSignOut = () => {
    openConfirm({
      title: 'Sign out of Ozara Express?',
      description: 'You will need to sign in again to manage your ads, orders, chats, and rider account.',
      confirmText: 'Sign Out',
      cancelText: 'Stay Signed In',
      variant: 'danger',
      icon: 'logout',
      onConfirm: async () => {
        setSavedIds([]);
        setProfilePrefs(createCleanProfilePrefs(detectedCountry, detectedCity));
        setChatCount(0);
        setChatListing(null);
        await signOut(auth);
        showToast('You have signed out safely.', { title: 'Signed Out', tone: 'info' });
      },
    });
  };

  const isFullPageMap = activePage === 'rider_jobs' || activePage === 'book_ride';

  const unreadNotifCount = useMemo(
    () => headerNotifications.filter((n) => !n.read).length,
    [headerNotifications]
  );
  const hasAnyAlert = unreadNotifCount > 0 || chatCount > 0 || callAlerts.length > 0;

  const handleMarkNotificationsRead = async () => {
    const unread = headerNotifications.filter((n) => !n.read);
    if (unread.length === 0) return;
    setHeaderNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    await Promise.all(
      unread.map((n) => updateDoc(doc(db, 'notifications', n.id), { read: true }).catch(() => {}))
    );
  };

  const handleOpenNotification = (notif: AppNotification) => {
    if (!notif.read) {
      setHeaderNotifications((prev) =>
        prev.map((n) => (n.id === notif.id ? { ...n, read: true } : n))
      );
      updateDoc(doc(db, 'notifications', notif.id), { read: true }).catch(() => {});
    }
    if (notif.type === 'chat') {
      setChatListing(null);
      navigateTo('chats');
    } else if (notif.type === 'ride') {
      navigateTo('book_ride');
    } else if (notif.type === 'dropship') {
      navigateTo('dropship');
    } else {
      navigateTo('account');
    }
  };

  const handleOpenCallAlert = (call: { id: string; listingId: string }) => {
    const match = listings.find((l) => l.id === call.listingId) || listings[0] || null;
    if (match) {
      setSelectedListing(match);
      setPendingCallId(call.id);
      navigateTo('call');
    } else {
      navigateTo('chats');
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#09090B] text-zinc-950 dark:text-zinc-100 flex flex-col font-sans selection:bg-[#00B53F] selection:text-white transition-colors">
      {/* Sticky Top Header */}
      {!isFullPageMap && (
        <Header
          searchQuery={filters.searchQuery}
          onSearchChange={(q) => handleFilterChange({ searchQuery: q })}
          selectedCountry={isAdmin ? filters.country : detectedCountry}
          onCountryChange={(country) => {
            if (!isAdmin) return;
            manualCountryRef.current = true;
            handleFilterChange({ country, district: 'All Cities' });
            if (activePage !== 'home') navigateTo('home');
          }}
          selectedDistrict={filters.district}
          onDistrictChange={(d) => {
            handleFilterChange({ district: d });
            if (activePage !== 'home') navigateTo('home');
          }}
          onDetectGps={handleDetectGps}
          isLocating={isLocating}
          onOpenSell={() => navigateTo('sell')}
          onNavigatePage={(page) => navigateTo(page)}
          activePage={activePage}
          onOpenChat={() => {
            setChatListing(null);
            navigateTo('chats');
          }}
          chatCount={chatCount}
          notifications={headerNotifications}
          unreadNotifCount={unreadNotifCount}
          callAlerts={callAlerts}
          onMarkNotificationsRead={handleMarkNotificationsRead}
          onOpenNotification={handleOpenNotification}
          onOpenCallAlert={handleOpenCallAlert}
          onToggleMenu={() => setMenuOpen((prev) => !prev)}
          hasMenuNotification={hasAnyAlert}
          userEmail={userEmail}
          isAdmin={isAdmin}
          isDark={isDark}
          onToggleDark={() => setIsDark((prev) => !prev)}
          onOpenAuth={() => navigateTo('auth')}
        />
      )}

      {/* Single Clean Active Page Flow */}
      <main className={isFullPageMap ? 'flex-1' : 'flex-1 pb-20 md:pb-12'}>
        {activePage === 'admin' ? (
          <AdminView
            isAdmin={isAdmin}
            userUid={userUid}
            userEmail={userEmail}
            allListings={listings}
            suspendedSellers={suspendedSellers}
            autoApproveListings={autoApproveListings}
            onToggleAutoApprove={handleToggleAutoApprove}
            onApproveAllPending={handleApproveAllPending}
            officialApkUrl={officialApkUrl}
            onSaveApkUrl={handleSaveApkUrl}
            onBack={() => navigateTo('home')}
            onOpenAuth={() => navigateTo('auth', 'admin')}
            onOpenSell={() => navigateTo('sell', 'admin')}
            onSelectListing={handleSelectListing}
            onAdminUpdateListing={(updated) => {
              firestoreListingIdsRef.current.add(updated.id);
              setListings((prev) => prev.map((l) => (l.id === updated.id ? updated : l)));
            }}
            onAdminDeleteListing={(id) => {
              firestoreListingIdsRef.current.delete(id);
              setListings((prev) => prev.filter((l) => l.id !== id));
            }}
            onSyncFirestoreListings={(liveDocs) => {
              const idSet = new Set(liveDocs.map((d) => d.id));
              firestoreListingIdsRef.current = idSet;
              if (liveDocs.length > 0) {
                setListings((prev) => {
                  const nonFirestore = prev.filter((l) => !idSet.has(l.id) && l.id.startsWith('ug-'));
                  return [...liveDocs, ...nonFirestore];
                });
              }
            }}
            onShowToast={showToast}
          />
        ) : activePage === 'product' && selectedListing ? (
          <ProductDetailView
            listing={selectedListing}
            similarListings={similarListings}
            savedIds={savedIds}
            currentUserUid={userUid}
            profilePrefs={profilePrefs}
            coinsBalance={coinWallet.coinsBalance}
            currency={currency}
            onChangeCurrency={setCurrency}
            activeDropshipCampaign={activeDropshipCampaign}
            onBack={() => navigateTo(returnPage === 'product' ? 'home' : returnPage)}
            onOpenAccount={() => navigateTo('account')}
            onOpenAuth={() => navigateTo('auth', 'product')}
            onOpenCoinsDashboard={() => navigateTo('coins', 'product')}
            onGiftCoins={handleGiftCoins}
            onShowToast={showToast}
            onSelectListing={handleSelectListing}
            onToggleSave={handleToggleSave}
            onStartChat={handleStartChat}
            onStartCall={handleStartCall}
            onReportListing={handleReportListing}
            onShareListing={handleShareListing}
            onOpenShop={handleOpenShop}
            onOpenSell={() => navigateTo('sell', 'product')}
          />
        ) : activePage === 'call' && selectedListing ? (
          <CallView
            listing={selectedListing}
            callerName={profilePrefs.displayName || (userEmail ? userEmail.split('@')[0] : 'Ozara Customer')}
            initialCallId={pendingCallId}
            onBack={() => {
              setPendingCallId(null);
              navigateTo('product', 'home');
            }}
          />
        ) : activePage === 'terms' ? (
          <TermsView
            onBack={() => navigateTo(returnPage === 'terms' ? 'home' : returnPage)}
          />
        ) : activePage === 'referrals' || activePage === 'coins' ? (
          <CoinsDashboardView
            userUid={userUid}
            userEmail={userEmail}
            wallet={coinWallet}
            transactions={coinTransactions}
            isLoading={isLoadingCoins}
            shops={shops}
            listings={publicListings}
            onBack={() => navigateTo(returnPage === 'coins' || returnPage === 'referrals' ? 'home' : returnPage)}
            onOpenAuth={() => navigateTo('auth', 'coins')}
            onShowToast={showToast}
            onAwardShareCoins={handleAwardShareCoins}
            onGiftCoins={handleGiftCoins}
            onOpenShop={handleOpenShop}
            onSelectListing={handleSelectListing}
            onOpenFollowModal={() => setShowFollowPrompt(true)}
            followedPlatformsCount={followedPlatforms.length}
          />
        ) : activePage === 'dropship' ? (
          <DropshippingView
            userUid={userUid}
            userEmail={userEmail}
            allListings={publicListings}
            profilePrefs={profilePrefs}
            onBack={() => navigateTo('home')}
            onShowToast={showToast}
            onOpenAuth={() => navigateTo('auth', 'dropship')}
            onSelectListing={handleSelectListing}
          />
        ) : activePage === 'rider_signup' ? (
          <RiderSignupView
            userUid={userUid}
            userEmail={userEmail}
            profilePrefs={profilePrefs}
            onBack={() => navigateTo(returnPage === 'rider_signup' ? 'account' : returnPage)}
            onOpenAuth={() => navigateTo('auth', 'rider_signup')}
            onOpenJobs={() => navigateTo('rider_jobs', 'rider_signup')}
            onShowToast={showToast}
          />
        ) : activePage === 'rider_jobs' ? (
          <RiderJobsView
            userUid={userUid}
            onBack={() => navigateTo(returnPage === 'rider_jobs' ? 'account' : returnPage)}
            onOpenAuth={() => navigateTo('auth', 'rider_jobs')}
            onOpenSignup={() => navigateTo('rider_signup', 'rider_jobs')}
            onShowToast={showToast}
          />
        ) : activePage === 'book_ride' ? (
          <BookRideView
            userUid={userUid}
            userEmail={userEmail}
            profilePrefs={profilePrefs}
            initialLat={userLat}
            initialLng={userLng}
            initialCity={detectedCity}
            onBack={() => navigateTo(returnPage === 'book_ride' ? 'home' : returnPage)}
            onOpenAuth={() => navigateTo('auth', 'book_ride')}
            onOpenRiderJobs={() => navigateTo('rider_jobs', 'book_ride')}
            onShowToast={showToast}
          />
        ) : activePage === 'shelf_sprout' ? (
          <ShelfSproutView
            userUid={userUid}
            userEmail={userEmail}
            userName={profilePrefs.displayName || userEmail?.split('@')[0] || ''}
            userPhone={profilePrefs.phone || ''}
            isAdmin={isAdmin}
            onBack={() => navigateTo(returnPage === 'shelf_sprout' ? 'home' : returnPage)}
            onOpenAuth={() => navigateTo('auth', 'shelf_sprout')}
            onShowToast={showToast}
          />
        ) : activePage === 'shops' ? (
          <ShopsDirectoryView
            shops={shops}
            listings={publicListings}
            isLoading={isLoadingShops}
            currentUserUid={userUid}
            myShop={myShop}
            myShops={myShops}
            onBack={() => navigateTo('home')}
            onSelectShop={handleOpenShop}
            onCreateOrEditShop={() => {
              if (myShop) {
                handleOpenShop(myShop);
              } else {
                handleStartNewShop('shops');
              }
            }}
            onCreateNewShop={() => handleStartNewShop('shops')}
          />
        ) : activePage === 'shop_create' ? (
          <ShopSetupView
            key={editingShop?.id || `new_${myShops.length}`}
            existingShop={editingShop}
            myShopsCount={myShops.length}
            coinsBalance={coinWallet.coinsBalance}
            extraShopCost={EXTRA_SHOP_COIN_COST}
            userUid={userUid}
            profilePrefs={profilePrefs}
            detectedCountry={detectedCountry}
            onBack={() => {
              const target = editingShop ? 'shop_profile' : myShop ? 'shops' : 'shops';
              setEditingShop(null);
              navigateTo(target);
            }}
            onSaveShop={handleSaveShop}
            onOpenAuth={() => navigateTo('auth', 'shop_create')}
            onOpenCoins={() => navigateTo('coins', 'shop_create')}
          />
        ) : activePage === 'shop_profile' && selectedShop ? (
          <ShopProfileView
            shop={selectedShop}
            shopListings={publicListings.filter(
              (l) =>
                (selectedShop.ownerId && l.ownerId === selectedShop.ownerId) ||
                (l.seller && l.seller.name && l.seller.name.toLowerCase() === selectedShop.name.toLowerCase())
            )}
            savedIds={savedIds}
            currentUserUid={userUid}
            currentUserName={profilePrefs.displayName || (userEmail ? userEmail.split('@')[0] : 'Customer')}
            coinsBalance={coinWallet.coinsBalance}
            onBack={() => navigateTo('shops')}
            onEditShop={() => handleStartEditShop(selectedShop, 'shop_profile')}
            onCreateNewShop={() => handleStartNewShop('shop_profile')}
            onOpenAuth={() => navigateTo('auth', 'shop_profile')}
            onToggleSave={handleToggleSave}
            onSelectListing={handleSelectListing}
            onShopUpdated={handleShopUpdated}
            onShowToast={showToast}
            onOpenSell={() => navigateTo('sell', 'shop_profile')}
            onAwardShareCoins={handleAwardShareCoins}
            onGiftCoins={handleGiftCoins}
            onOpenCoinsDashboard={() => navigateTo('coins', 'shop_profile')}
          />
        ) : activePage === 'report' && selectedListing ? (
          <ReportView
            listing={selectedListing}
            onBack={() => navigateTo('product', 'home')}
          />
        ) : activePage === 'chats' ? (
          <ChatView
            activeListing={chatListing}
            allListings={publicListings}
            userUid={userUid}
            userEmail={userEmail}
            userDisplayName={profilePrefs.displayName}
            onStartCall={handleStartCall}
            onViewListing={handleSelectListing}
            onOpenAuth={() => navigateTo('auth', 'chats')}
            onChatsCountChange={setChatCount}
            onBrowseMarketplace={() => navigateTo('home')}
            onBack={() => navigateTo(returnPage === 'chats' ? 'home' : returnPage)}
          />
        ) : activePage === 'support' ? (
          <EmmaSupportView
            userUid={userUid}
            userEmail={userEmail}
            userName={profilePrefs.displayName}
            userCity={detectedCity}
            onOpenMessages={() => {
              setChatListing(null);
              navigateTo('chats', 'support');
            }}
            onOpenAuth={() => navigateTo('auth', 'support')}
            onBack={() => navigateTo(returnPage === 'support' ? 'home' : returnPage)}
          />
        ) : activePage === 'sell' ? (
          <SellView
            onBack={() => navigateTo(returnPage === 'sell' ? 'home' : returnPage)}
            onAddListing={handleAddListing}
            onOpenAuth={() => navigateTo('auth', 'sell')}
            onOpenTerms={() => navigateTo('terms', 'sell')}
            userEmail={userEmail}
            isAdmin={isAdmin}
            autoApproveListings={autoApproveListings}
            profilePrefs={profilePrefs}
            detectedCountry={detectedCountry}
            myShop={myShop}
          />
        ) : activePage === 'post_request' ? (
          <PostRequestView
            onBack={() => navigateTo(returnPage === 'post_request' ? 'home' : returnPage)}
            onAddRequest={handleAddBuyerRequest}
            onOpenAuth={() => navigateTo('auth', 'post_request')}
            userEmail={userEmail}
            profilePrefs={profilePrefs}
            initialLat={userLat}
            initialLng={userLng}
            initialCity={detectedCity}
          />
        ) : activePage === 'auth' ? (
          <AuthView
            detectedCountry={detectedCountry}
            detectedCity={detectedCity}
            onBack={() =>
              navigateTo(
                returnPage === 'auth' || returnPage === 'sell' || returnPage === 'post_request'
                  ? 'home'
                  : returnPage
              )
            }
            onOpenTerms={() => navigateTo('terms', 'auth')}
            onSuccess={(email, contact) => {
              setUserEmail(email);
              if (contact) {
                setProfilePrefs((prev) => ({
                  ...prev,
                  displayName: contact.displayName || prev.displayName,
                  phone: contact.phone || prev.phone,
                  whatsapp: contact.whatsapp ?? prev.whatsapp,
                }));
              }
              showToast('Signed in successfully');
              navigateTo(
                returnPage === 'admin' ||
                  returnPage === 'sell' ||
                  returnPage === 'post_request' ||
                  returnPage === 'chats' ||
                  returnPage === 'saved' ||
                  returnPage === 'product' ||
                  returnPage === 'call' ||
                  returnPage === 'report' ||
                  returnPage === 'referrals' ||
                  returnPage === 'coins' ||
                  returnPage === 'dropship' ||
                  returnPage === 'rider_signup' ||
                  returnPage === 'rider_jobs' ||
                  returnPage === 'book_ride' ||
                  returnPage === 'shop_create' ||
                  returnPage === 'shop_profile' ||
                  returnPage === 'shops' ||
                  returnPage === 'support' ||
                  returnPage === 'shelf_sprout'
                  ? returnPage
                  : 'account'
              );
            }}
          />
        ) : activePage === 'saved' ? (
          <SavedView
            savedListings={savedListings}
            savedIds={savedIds}
            currentUserUid={userUid}
            currency={currency}
            onToggleSave={handleToggleSave}
            onSelectListing={handleSelectListing}
            onExplore={() => navigateTo('home')}
          />
        ) : activePage === 'account' ? (
          <AccountView
            userListings={userListings}
            isLoading={isLoadingListings}
            savedIds={savedIds}
            chatCount={chatCount}
            onSelectListing={handleSelectListing}
            onDeleteListing={handleDeleteListing}
            onOpenSell={() => navigateTo('sell', 'account')}
            onOpenChat={() => {
              setChatListing(null);
              navigateTo('chats', 'account');
            }}
            onOpenAdmin={() => navigateTo('admin', 'account')}
            onNavigateSaved={() => navigateTo('saved')}
            userUid={userUid}
            userEmail={userEmail}
            isAdmin={isAdmin}
            onSignOut={handleRequestSignOut}
            onShowToast={showToast}
            onOpenAuth={() => navigateTo('auth', 'account')}
            profilePrefs={profilePrefs}
            onUpdateProfilePrefs={handleUpdateProfilePrefs}
            onOpenDropship={() => navigateTo('dropship', 'account')}
            onOpenRiderSignup={() => navigateTo('rider_signup', 'account')}
            onOpenRiderJobs={() => navigateTo('rider_jobs', 'account')}
            onOpenBookRide={() => navigateTo('book_ride', 'account')}
            onOpenShelfSprout={() => navigateTo('shelf_sprout', 'account')}
            onOpenMyShop={() => {
              if (myShop) {
                handleOpenShop(myShop);
              } else {
                handleStartNewShop('account');
              }
            }}
            hasMyShop={Boolean(myShop)}
            coinsBalance={coinWallet.coinsBalance}
            onOpenCoins={() => navigateTo('coins', 'account')}
            officialApkUrl={officialApkUrl}
          />
        ) : activePage === 'categories' ? (
          <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-5 sm:py-7 animate-fade-in">
            <div className="mb-4 pb-3 border-b border-zinc-200 dark:border-zinc-800 flex items-baseline justify-between gap-2">
              <h1 className="font-display text-xl sm:text-2xl font-bold text-zinc-950 dark:text-white tracking-tight">
                All Categories
              </h1>
              <span className="text-xs font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
                {CATEGORY_LIST.length} categories
              </span>
            </div>
            <CategorySlider
              variant="grid"
              listings={publicListings}
              selectedCategory={filters.category}
              onSelectCategory={(cat) => {
                handleFilterChange({ category: cat });
                navigateTo('home');
              }}
            />
          </div>
        ) : (
          <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6 space-y-5">
            {filters.category === 'all' && !filters.searchQuery.trim() && (
              <>
                <HomeBannerSlider
                  onInternalAction={(path) => {
                    const clean = path.toLowerCase();
                    if (clean.includes('ride')) navigateTo('book_ride', 'home');
                    else if (clean.includes('dropship')) navigateTo('dropship', 'home');
                    else if (clean.includes('shop')) navigateTo('shops', 'home');
                    else if (clean.includes('sell')) navigateTo('sell', 'home');
                    else if (clean.includes('rider/signup')) navigateTo('rider_signup', 'home');
                    else if (clean.includes('rider')) navigateTo('rider_jobs', 'home');
                    else if (clean.includes('coin')) navigateTo('coins', 'home');
                    else if (clean.includes('shelf') || clean.includes('book')) navigateTo('shelf_sprout', 'home');
                  }}
                />

                {/* Mobile & Tablet Category Slider (Desktop uses persistent sidebar below) */}
                <div className="lg:hidden">
                  <CategorySlider
                    variant="slider"
                    listings={publicListings}
                    selectedCategory={filters.category}
                    onSelectCategory={(cat) => handleFilterChange({ category: cat })}
                    onSeeAll={() => navigateTo('categories')}
                  />
                </div>
              </>
            )}

            {/* Desktop Split Workspace: Sticky Left Category Sidebar + Main Marketplace Feed */}
            <div className="lg:grid lg:grid-cols-12 lg:gap-6 items-start">
              <aside
                aria-label="Desktop Categories"
                className="hidden lg:block lg:col-span-3 sticky top-20 bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 p-3 shadow-xs space-y-2"
              >
                <div className="flex items-center justify-between px-2 pt-1 pb-1.5 border-b border-zinc-100 dark:border-zinc-800">
                  <h2 className="font-display text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    Categories
                  </h2>
                  <button
                    type="button"
                    onClick={() => navigateTo('categories')}
                    className="text-[11px] font-semibold text-[#00B53F] hover:underline cursor-pointer"
                  >
                    See all
                  </button>
                </div>

                <div className="space-y-0.5 max-h-[calc(100vh-180px)] overflow-y-auto pr-0.5">
                  <button
                    type="button"
                    onClick={() => handleFilterChange({ category: 'all' })}
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                      filters.category === 'all'
                        ? 'bg-[#00B53F] text-white shadow-xs'
                        : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800/70'
                    }`}
                  >
                    <span className="truncate">All Categories</span>
                    <span
                      className={`font-mono tabular-nums text-[11px] ${
                        filters.category === 'all' ? 'text-emerald-100' : 'text-zinc-400 dark:text-zinc-500'
                      }`}
                    >
                      {publicListings.length}
                    </span>
                  </button>

                  {CATEGORY_LIST.map((cat) => {
                    const isSelected = filters.category === cat.id;
                    const count = publicListings.filter((l) => l.category === cat.id).length;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => handleFilterChange({ category: isSelected ? 'all' : cat.id })}
                        className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl text-xs font-medium transition cursor-pointer ${
                          isSelected
                            ? 'bg-emerald-50 dark:bg-emerald-950/60 text-[#00B53F] font-semibold'
                            : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800/70'
                        }`}
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <span className={`w-6 h-6 rounded-lg ${cat.tintBg} flex items-center justify-center shrink-0`}>
                            <CategoryGlyph categoryId={cat.id} className="w-3.5 h-3.5" selected={isSelected} />
                          </span>
                          <span className="truncate">{cat.name}</span>
                        </span>
                        {count > 0 && (
                          <span className="font-mono tabular-nums text-[10px] text-zinc-400 dark:text-zinc-500 shrink-0">
                            {count}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </aside>

              <div className="lg:col-span-9 min-w-0 space-y-4">
                {filters.category === 'all' && !filters.searchQuery.trim() ? (
                  <>
                    {/* Main Feed Mode Toggle: Items for Sale vs Buyer Requests */}
                    <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1 lg:pt-0">
                      <div
                        role="tablist"
                        aria-label="Marketplace Feed Mode"
                        className="inline-flex p-1 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800"
                      >
                        <button
                          type="button"
                          role="tab"
                          aria-selected={feedMode === 'items'}
                          onClick={() => setFeedMode('items')}
                          className={`h-9 px-3.5 rounded-lg text-xs sm:text-sm font-bold transition inline-flex items-center gap-1.5 cursor-pointer ${
                            feedMode === 'items'
                              ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-xs'
                              : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                          }`}
                        >
                          <span>
                            <ShoppingBag className="w-3.5 h-3.5 text-[#00B53F] ozara-icon-float inline mr-1.5 -mt-0.5" />
                            Items for Sale
                          </span>
                          {!isLoadingListings && (
                            <span className="font-mono tabular-nums text-[11px] text-[#00B53F]">
                              {filteredListings.length}
                            </span>
                          )}
                        </button>
                        <button
                          type="button"
                          role="tab"
                          aria-selected={feedMode === 'requests'}
                          onClick={() => setFeedMode('requests')}
                          className={`h-9 px-3.5 rounded-lg text-xs sm:text-sm font-bold transition inline-flex items-center gap-1.5 cursor-pointer ${
                            feedMode === 'requests'
                              ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-xs'
                              : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                          }`}
                        >
                          <span>
                            <HandCoins className="w-3.5 h-3.5 text-[#0F6FFF] ozara-icon-coin inline mr-1.5 -mt-0.5" />
                            Buyer Requests
                          </span>
                          {!isLoadingRequests && (
                            <span className="font-mono tabular-nums text-[11px] text-[#0F6FFF]">
                              {activeBuyerRequestsCount}
                            </span>
                          )}
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => navigateTo('post_request', 'home')}
                        className="md:hidden h-9 px-3.5 rounded-xl bg-[#0F6FFF] hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs transition cursor-pointer"
                      >
                        + Post Request
                      </button>
                    </div>

                    {feedMode === 'items' && (
                      <CountryCurrencyBar
                        listings={publicListings}
                        selectedOrigin={originFilter}
                        currency={currency}
                        onSelectOrigin={setOriginFilter}
                        onChangeCurrency={setCurrency}
                      />
                    )}

                    {feedMode === 'requests' ? (
                      <section className="space-y-3">
                        <BuyerRequestsFeed
                          requests={filteredBuyerRequests}
                          isLoading={isLoadingRequests}
                          userLat={userLat}
                          userLng={userLng}
                          currentUserUid={userUid}
                          onPostRequest={() => navigateTo('post_request', 'home')}
                          onMakeOffer={(req) => setOfferModalState({ request: req, mode: 'offer' })}
                          onViewOffers={(req) => setOfferModalState({ request: req, mode: 'view' })}
                          onUpdateStatus={handleUpdateRequestStatus}
                        />
                      </section>
                    ) : (
                      <section className="space-y-3">
                        <div className="flex items-center justify-between px-0.5">
                          <div className="flex items-baseline gap-2">
                            <h2 className="font-display text-base sm:text-lg font-bold text-zinc-950 dark:text-white">
                              {originFilter === 'local'
                                ? '🇺🇬 Local Items · Uganda (Ozara Ride)'
                                : originFilter === 'all'
                                ? 'Latest Listings'
                                : `Global Items · ${getCountryFlag(originFilter)} ${getCountryDisplayName(originFilter)}`}
                            </h2>
                            {!isLoadingListings && (
                              <span className="text-xs font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
                                {filteredListings.length}
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => navigateTo('shops')}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F6FFF] hover:underline cursor-pointer"
                          >
                            <span>Explore Shops</span>
                            <ArrowRight className="w-3.5 h-3.5 ozara-arrow-nudge" />
                          </button>
                        </div>
                        <ProductGrid
                          listings={filteredListings}
                          isLoading={isLoadingListings}
                          savedIds={savedIds}
                          currentUserUid={userUid}
                          currency={currency}
                          onToggleSave={handleToggleSave}
                          onSelectListing={handleSelectListing}
                          onResetFilters={resetFilters}
                        />
                      </section>
                    )}
                  </>
                ) : (
                  <div className="space-y-4 animate-fade-in">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={resetFilters}
                        className="text-xs sm:text-sm font-semibold text-zinc-700 dark:text-zinc-200 hover:text-[#00B53F] transition cursor-pointer"
                      >
                        ← Back
                      </button>
                      <div className="inline-flex p-1 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800">
                        <button
                          type="button"
                          onClick={() => setFeedMode('items')}
                          className={`h-8 px-3 rounded-lg text-xs font-bold transition cursor-pointer ${
                            feedMode === 'items'
                              ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-xs'
                              : 'text-zinc-500 dark:text-zinc-400'
                          }`}
                        >
                          Items ({filteredListings.length})
                        </button>
                        <button
                          type="button"
                          onClick={() => setFeedMode('requests')}
                          className={`h-8 px-3 rounded-lg text-xs font-bold transition cursor-pointer ${
                            feedMode === 'requests'
                              ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-xs'
                              : 'text-zinc-500 dark:text-zinc-400'
                          }`}
                        >
                          Requests ({activeBuyerRequestsCount})
                        </button>
                      </div>
                      <h2 className="font-display text-sm sm:text-base font-bold text-zinc-950 dark:text-white truncate">
                        {filters.category !== 'all'
                          ? CATEGORY_LIST.find((c) => c.id === filters.category)?.name || 'Category'
                          : `"${filters.searchQuery}"`}
                      </h2>
                    </div>

                    {feedMode === 'requests' ? (
                      <BuyerRequestsFeed
                        requests={filteredBuyerRequests}
                        isLoading={isLoadingRequests}
                        userLat={userLat}
                        userLng={userLng}
                        currentUserUid={userUid}
                        onPostRequest={() => navigateTo('post_request', 'home')}
                        onMakeOffer={(req) => setOfferModalState({ request: req, mode: 'offer' })}
                        onViewOffers={(req) => setOfferModalState({ request: req, mode: 'view' })}
                        onUpdateStatus={handleUpdateRequestStatus}
                      />
                    ) : (
                      <>
                        <CountryCurrencyBar
                          listings={publicListings}
                          selectedOrigin={originFilter}
                          currency={currency}
                          onSelectOrigin={setOriginFilter}
                          onChangeCurrency={setCurrency}
                        />

                        <FilterBar
                          filters={filters}
                          detectedCity={detectedCity}
                          isAdmin={isAdmin}
                          isLocating={isLocating}
                          onDetectGps={handleDetectGps}
                          onFilterChange={handleFilterChange}
                          onResetFilters={resetFilters}
                          totalCount={filteredListings.length}
                        />

                        <ProductGrid
                          listings={filteredListings}
                          isLoading={isLoadingListings}
                          savedIds={savedIds}
                          currentUserUid={userUid}
                          currency={currency}
                          onToggleSave={handleToggleSave}
                          onSelectListing={handleSelectListing}
                          onResetFilters={resetFilters}
                        />
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </main>

      {offerModalState && (
        <MakeOfferModal
          request={offerModalState.request}
          initialMode={offerModalState.mode}
          currentUserUid={userUid}
          profilePrefs={profilePrefs}
          sellerLat={userLat}
          sellerLng={userLng}
          onClose={() => setOfferModalState(null)}
          onOpenAuth={() => {
            setOfferModalState(null);
            navigateTo('auth', 'home');
          }}
          onMessageBuyer={handleMessageRequestBuyer}
          onShowToast={showToast}
        />
      )}

      {/* Footer */}
      {!isFullPageMap && (
        <Footer
          isAdmin={isAdmin}
          currentCountry={detectedCountry}
          onNavigatePage={(page) => navigateTo(page)}
          onSelectCountry={(country, city) => {
            if (!isAdmin) return;
            manualCountryRef.current = true;
            handleFilterChange({ country, district: city || 'All Cities' });
            navigateTo('home');
          }}
          onSelectDistrict={(city) => {
            handleFilterChange({ district: city });
            navigateTo('home');
          }}
          onSelectCategory={(cat) => {
            handleFilterChange({ category: cat });
            navigateTo('home');
          }}
          onOpenSupport={() => {
            navigateTo('support', activePage);
          }}
          onOpenTerms={() => navigateTo('terms')}
          onOpenReferrals={() => navigateTo('coins')}
          onOpenDropship={() => navigateTo('dropship')}
        />
      )}

      {/* Sticky Mobile Bottom Navigation Bar */}
      {!isFullPageMap && (
        <BottomNav
          activeTab={bottomNavActive}
          menuOpen={menuOpen}
          onNavigateTab={(tab) => {
            setMenuOpen(false);
            navigateTo(tab);
          }}
          onOpenSell={() => {
            setMenuOpen(false);
            navigateTo('sell');
          }}
          onToggleMenu={() => setMenuOpen((prev) => !prev)}
          savedCount={savedIds.length}
          hasNotification={hasAnyAlert}
        />
      )}

      {/* Organized Full-Screen Menu Drawer */}
      <MenuDrawer
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        activePage={activePage}
        userEmail={userEmail}
        isAdmin={isAdmin}
        hasMyShop={Boolean(myShop)}
        savedCount={savedIds.length}
        chatCount={chatCount}
        unreadNotifCount={unreadNotifCount}
        coinsBalance={coinWallet.coinsBalance}
        currency={currency}
        isDark={isDark}
        onNavigate={(page) => {
          if (page === 'chats') {
            setChatListing(null);
          }
          navigateTo(page, activePage);
        }}
        onOpenMyShop={() => {
          if (myShop) {
            handleOpenShop(myShop);
          } else {
            navigateTo('shop_create', activePage);
          }
        }}
        onOpenSupport={() => {
          navigateTo('support', activePage);
        }}
        onChangeCurrency={setCurrency}
        onToggleDark={() => setIsDark((prev) => !prev)}
        onOpenAuth={() => navigateTo('auth', activePage)}
        onSignOut={handleRequestSignOut}
        officialApkUrl={officialApkUrl}
      />

      {/* Offline connectivity badge */}
      <OfflineIndicator />

      {/* Always-on Rider GPS beacon pill across non-map pages */}
      {!isFullPageMap && globalRiderTracking.isApprovedRider && globalRiderTracking.rider?.isAvailable && (
        <button
          type="button"
          onClick={() => navigateTo('rider_jobs', activePage)}
          title="Your rider GPS is streaming everywhere in Ozara — tap to open Rider Map"
          className="fixed bottom-20 left-3 md:bottom-5 md:left-5 z-40 px-3 py-1.5 rounded-full bg-zinc-950/92 dark:bg-white/95 text-white dark:text-zinc-950 shadow-lg border border-white/10 dark:border-zinc-200 inline-flex items-center gap-2 text-[11px] font-semibold cursor-pointer hover:scale-[1.02] transition"
        >
          <span
            className={`w-2 h-2 rounded-full ${
              globalRiderTracking.isTrackingLive
                ? 'bg-[#00B53F] animate-pulse'
                : 'bg-amber-400'
            }`}
          />
          <span>
            {globalRiderTracking.gpsError
              ? 'Rider GPS Paused'
              : 'Rider GPS Live'}
          </span>
        </button>
      )}

      {/* Store-grade Floating Notification Popups */}
      <NotificationPopupStack items={popups} onDismiss={dismissPopup} />

      {/* Reusable Confirmation Dialog (Exit, Sign Out, Delete Ad) */}
      <ConfirmDialog
        open={Boolean(confirmState?.open)}
        title={confirmState?.title || ''}
        description={confirmState?.description || ''}
        itemLabel={confirmState?.itemLabel}
        confirmText={confirmState?.confirmText}
        cancelText={confirmState?.cancelText}
        variant={confirmState?.variant}
        icon={confirmState?.icon}
        loading={confirmLoading}
        onCancel={() => {
          if (!confirmLoading) setConfirmState(null);
        }}
        onConfirm={handleRunConfirm}
      />

      {/* Follow Platforms & Earn Ozara Coins Prompt */}
      <SocialFollowModal
        open={showFollowPrompt}
        followedPlatforms={followedPlatforms}
        coinsBalance={coinWallet.coinsBalance}
        isSignedIn={Boolean(userUid)}
        onFollowPlatform={handleFollowSocialPlatform}
        onContinue={handleContinueFollowPrompt}
        onNeverAskAgain={handleNeverAskFollowPrompt}
      />
    </div>
  );
}
