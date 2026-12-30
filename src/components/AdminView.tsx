import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Package,
  Flag,
  Users,
  UserPlus,
  Ban,
  CheckCircle,
  Trash2,
  Eye,
  Star,
  PlusCircle,
  MessageSquare,
  PhoneCall,
  Activity,
  Search,
  Pencil,
  X,
  Phone,
  RefreshCw,
  Clock,
  Zap,
  CheckCheck,
  Database,
  Radio,
  BarChart3,
  DollarSign,
} from 'lucide-react';
import {
  AdReport,
  AdminUser,
  CategoryId,
  Condition,
  Listing,
  SuspendedSeller,
  DropshippingApplication,
} from '../types';
import { WORLD_COUNTRIES, getCitiesForCountry, getCityCoords } from '../data/locations';
import { CATEGORY_LIST } from '../data/categories';
import { formatUGX } from '../utils/format';
import {
  formatRemainingReviewTime,
  isListingLive,
  isListingPendingReview,
} from '../utils/listingStatus';
import { db, handleFirestoreError, OperationType } from '../firebase';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  collection,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  getCountFromServer,
  onSnapshot,
  query,
  where,
  limit,
  orderBy,
} from 'firebase/firestore';

interface AdminViewProps {
  isAdmin: boolean;
  userEmail: string | null;
  allListings: Listing[];
  suspendedSellers: SuspendedSeller[];
  autoApproveListings: boolean;
  onToggleAutoApprove: (enabled: boolean) => Promise<void>;
  onApproveAllPending: () => Promise<void>;
  onBack: () => void;
  onOpenAuth: () => void;
  onOpenSell: () => void;
  onSelectListing: (listing: Listing) => void;
  onAdminUpdateListing: (updated: Listing) => void;
  onAdminDeleteListing: (id: string) => void;
  onSyncFirestoreListings?: (liveListings: Listing[]) => void;
  onShowToast: (msg: string) => void;
}

type AdminTab = 'monitor' | 'listings' | 'reports' | 'sellers' | 'admins' | 'dropship';

interface MonitorChat {
  id: string;
  listingTitle: string;
  sellerName: string;
  buyerName: string;
  lastMessage: string;
  updatedAt: string;
}

interface MonitorCall {
  id: string;
  listingTitle: string;
  callerName: string;
  status: string;
  createdAt: number;
}

export const PRIMARY_ADMIN_EMAIL = 'davisikoba3@gmail.com';

export function emailToAdminDocId(email: string): string {
  return email.toLowerCase().trim().replace(/[^a-z0-9]/g, '_');
}

export const AdminView: React.FC<AdminViewProps> = ({
  isAdmin,
  userEmail,
  allListings,
  suspendedSellers,
  autoApproveListings,
  onToggleAutoApprove,
  onApproveAllPending,
  onBack,
  onOpenAuth,
  onOpenSell,
  onSelectListing,
  onAdminUpdateListing,
  onAdminDeleteListing,
  onSyncFirestoreListings,
  onShowToast,
}) => {
  const [tab, setTab] = useState<AdminTab>('monitor');
  const [liveListings, setLiveListings] = useState<Listing[]>([]);
  const [liveSuspendedSellers, setLiveSuspendedSellers] = useState<SuspendedSeller[]>(suspendedSellers);
  const [liveAutoApprove, setLiveAutoApprove] = useState<boolean>(autoApproveListings);
  const [reports, setReports] = useState<AdReport[]>([]);
  const [admins, setAdmins] = useState<AdminUser[]>([]);
  const [dropshipApps, setDropshipApps] = useState<DropshippingApplication[]>([]);
  const [chats, setChats] = useState<MonitorChat[]>([]);
  const [calls, setCalls] = useState<MonitorCall[]>([]);
  const [serverCounts, setServerCounts] = useState<{
    listings: number | null;
    chats: number | null;
    calls: number | null;
    openReports: number | null;
    suspendedSellers: number | null;
    admins: number | null;
    dropship: number | null;
  }>({
    listings: null,
    chats: null,
    calls: null,
    openReports: null,
    suspendedSellers: null,
    admins: null,
    dropship: null,
  });
  const [firestoreStatus, setFirestoreStatus] = useState<'connecting' | 'live' | 'error'>('connecting');
  const [firestoreErrorMsg, setFirestoreErrorMsg] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isUpdatingAutoPass, setIsUpdatingAutoPass] = useState(false);

  // Filters & forms
  const [listingSearch, setListingSearch] = useState('');
  const [listingCountryFilter, setListingCountryFilter] = useState<string>('All Countries');
  const [listingStatusFilter, setListingStatusFilter] = useState<'all' | 'pending' | 'active' | 'suspended'>('all');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminRole, setNewAdminRole] = useState<'moderator' | 'super_admin'>('moderator');
  const [suspendTargetName, setSuspendTargetName] = useState('');
  const [suspendTargetPhone, setSuspendTargetPhone] = useState('');
  const [suspendReason, setSuspendReason] = useState('Violation of Ozara Express safety guidelines');
  const [busyId, setBusyId] = useState<string | null>(null);

  // Admin full-control chat inspector state
  const [inspectedChatId, setInspectedChatId] = useState<string | null>(null);
  const [inspectedMessages, setInspectedMessages] = useState<
    { id: string; senderName: string; text: string; createdAt: number }[]
  >([]);

  // Admin inline listing editor state
  const [editingListing, setEditingListing] = useState<Listing | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editPrice, setEditPrice] = useState('');
  const [editCategory, setEditCategory] = useState<CategoryId>('phones');
  const [editCountry, setEditCountry] = useState('Uganda');
  const [editDistrict, setEditDistrict] = useState('Kampala');
  const [editCondition, setEditCondition] = useState<Condition>('New');
  const [editStatus, setEditStatus] = useState<'active' | 'pending' | 'suspended'>('active');
  const [editIsTopAd, setEditIsTopAd] = useState(false);
  const [editSellerName, setEditSellerName] = useState('');
  const [editSellerPhone, setEditSellerPhone] = useState('');
  const [editSellerWhatsapp, setEditSellerWhatsapp] = useState('');
  const [editDescription, setEditDescription] = useState('');

  const onSyncListingsRef = React.useRef(onSyncFirestoreListings);
  useEffect(() => {
    onSyncListingsRef.current = onSyncFirestoreListings;
  }, [onSyncFirestoreListings]);

  useEffect(() => {
    setLiveAutoApprove(autoApproveListings);
  }, [autoApproveListings]);

  const refreshServerCounts = React.useCallback(async () => {
    if (!isAdmin) return;
    setIsRefreshing(true);
    try {
      const [
        listingsCountSnap,
        chatsCountSnap,
        callsCountSnap,
        openReportsCountSnap,
        suspendedCountSnap,
        adminsCountSnap,
        dropshipCountSnap,
      ] = await Promise.all([
        getCountFromServer(collection(db, 'listings')).catch(() => null),
        getCountFromServer(collection(db, 'chats')).catch(() => null),
        getCountFromServer(collection(db, 'calls')).catch(() => null),
        getCountFromServer(query(collection(db, 'reports'), where('status', '==', 'open'))).catch(() => null),
        getCountFromServer(collection(db, 'suspendedSellers')).catch(() => null),
        getCountFromServer(collection(db, 'admins')).catch(() => null),
        getCountFromServer(collection(db, 'dropshippingApplications')).catch(() => null),
      ]);

      setServerCounts({
        listings: listingsCountSnap ? listingsCountSnap.data().count : null,
        chats: chatsCountSnap ? chatsCountSnap.data().count : null,
        calls: callsCountSnap ? callsCountSnap.data().count : null,
        openReports: openReportsCountSnap ? openReportsCountSnap.data().count : null,
        suspendedSellers: suspendedCountSnap ? suspendedCountSnap.data().count : null,
        admins: adminsCountSnap ? adminsCountSnap.data().count : null,
        dropship: dropshipCountSnap ? dropshipCountSnap.data().count : null,
      });
      setLastSyncedAt(Date.now());
    } finally {
      setIsRefreshing(false);
    }
  }, [isAdmin]);

  // Real-time Firestore onSnapshot subscriptions for Live Dashboard readings
  useEffect(() => {
    if (!isAdmin) return;
    setFirestoreStatus('connecting');
    setFirestoreErrorMsg(null);
    refreshServerCounts();

    const markSynced = () => {
      setFirestoreStatus('live');
      setFirestoreErrorMsg(null);
      setLastSyncedAt(Date.now());
    };

    const markError = (err: unknown) => {
      setFirestoreStatus('error');
      setFirestoreErrorMsg(err instanceof Error ? err.message : 'Firestore stream interrupted');
    };

    const unsubListings = onSnapshot(
      query(collection(db, 'listings'), limit(50)),
      (snap) => {
        const docs: Listing[] = [];
        snap.forEach((docSnap) => {
          const data = docSnap.data();
          const itemCountry = data.country || 'Uganda';
          const fallbackCoords = getCityCoords(itemCountry, data.district || '');
          docs.push({
            id: docSnap.id,
            title: data.title || 'Untitled Ad',
            category: (data.category || 'phones') as CategoryId,
            price: typeof data.price === 'number' ? data.price : 0,
            country: itemCountry,
            district: data.district || 'Kampala',
            latitude: typeof data.latitude === 'number' ? data.latitude : fallbackCoords?.lat,
            longitude: typeof data.longitude === 'number' ? data.longitude : fallbackCoords?.lng,
            condition: (data.condition || 'Used') as Condition,
            productAge: data.productAge || (data.condition === 'New' ? 'Brand New' : '1-2 yrs'),
            isNegotiable: data.isNegotiable ?? true,
            status: data.status || 'active',
            autoApproveAt: typeof data.autoApproveAt === 'number' ? data.autoApproveAt : undefined,
            imageUrl: data.imageUrl || '',
            additionalImages: data.additionalImages || [],
            description: data.description || '',
            isTopAd: Boolean(data.isTopAd),
            createdAt: data.createdAt || 'Recently',
            sellerLastSeen: typeof data.sellerLastSeen === 'number' ? data.sellerLastSeen : undefined,
            seller: {
              name: data.sellerName || 'Seller',
              phone: data.sellerPhone || '',
              whatsapp: data.sellerWhatsapp || undefined,
              joinedDate: data.sellerExperience || '5+ yrs on Ozara',
              experience: data.sellerExperience || '5+ yrs on Ozara',
              isVerified: data.sellerIsVerified ?? true,
              rating: typeof data.sellerRating === 'number' ? data.sellerRating : 4.8,
              responseRate: 'Within 10 mins',
            },
            views: typeof data.views === 'number' ? data.views : 0,
            ownerId: data.ownerId || null,
          });
        });
        setLiveListings(docs);
        setServerCounts((prev) => ({ ...prev, listings: prev.listings === null ? docs.length : Math.max(prev.listings, docs.length) }));
        onSyncListingsRef.current?.(docs);
        markSynced();
      },
      markError
    );

    const unsubChats = onSnapshot(
      query(collection(db, 'chats'), limit(25)),
      (snap) => {
        const list: MonitorChat[] = [];
        snap.forEach((d) => {
          const data = d.data();
          list.push({
            id: d.id,
            listingTitle: data.listingTitle || 'Listing Chat',
            sellerName: data.sellerName || 'Seller',
            buyerName: data.buyerName || 'Customer',
            lastMessage: data.lastMessage || '',
            updatedAt: data.updatedAt || '',
          });
        });
        setChats(list);
        markSynced();
      },
      markError
    );

    const unsubCalls = onSnapshot(
      query(collection(db, 'calls'), limit(25)),
      (snap) => {
        const list: MonitorCall[] = [];
        snap.forEach((d) => {
          const data = d.data();
          list.push({
            id: d.id,
            listingTitle: data.listingTitle || 'Product Call',
            callerName: data.callerName || 'Customer',
            status: data.status || 'ended',
            createdAt: typeof data.createdAt === 'number' ? data.createdAt : 0,
          });
        });
        list.sort((a, b) => b.createdAt - a.createdAt);
        setCalls(list);
        markSynced();
      },
      markError
    );

    const unsubReports = onSnapshot(
      query(collection(db, 'reports'), limit(30)),
      (snap) => {
        const list: AdReport[] = [];
        snap.forEach((d) => {
          const data = d.data();
          list.push({
            id: d.id,
            listingId: data.listingId,
            listingTitle: data.listingTitle,
            reason: data.reason,
            details: data.details || '',
            reporterId: data.reporterId || 'anonymous',
            status: data.status || 'open',
            createdAt: typeof data.createdAt === 'number' ? data.createdAt : Date.now(),
          });
        });
        list.sort((a, b) => b.createdAt - a.createdAt);
        setReports(list);
        markSynced();
      },
      markError
    );

    const unsubSuspended = onSnapshot(
      query(collection(db, 'suspendedSellers'), limit(30)),
      (snap) => {
        const list: SuspendedSeller[] = [];
        snap.forEach((d) => {
          const data = d.data();
          list.push({
            id: d.id,
            sellerName: data.sellerName || '',
            sellerPhone: data.sellerPhone || '',
            ownerId: data.ownerId || null,
            reason: data.reason || '',
            suspendedBy: data.suspendedBy || PRIMARY_ADMIN_EMAIL,
            createdAt: typeof data.createdAt === 'number' ? data.createdAt : 0,
          });
        });
        setLiveSuspendedSellers(list);
        markSynced();
      },
      () => {}
    );

    const unsubAdmins = onSnapshot(
      query(collection(db, 'admins'), limit(25)),
      (snap) => {
        const list: AdminUser[] = [];
        snap.forEach((d) => {
          const data = d.data();
          list.push({
            id: d.id,
            email: data.email,
            role: data.role || 'moderator',
            addedBy: data.addedBy || PRIMARY_ADMIN_EMAIL,
            createdAt: typeof data.createdAt === 'number' ? data.createdAt : 0,
          });
        });
        setAdmins(list);
        markSynced();
      },
      () => {}
    );

    const unsubSettings = onSnapshot(
      doc(db, 'settings', 'marketplace'),
      (snap) => {
        if (snap.exists()) {
          setLiveAutoApprove(Boolean(snap.data().autoApproveListings));
        }
        markSynced();
      },
      () => {}
    );

    const unsubDropship = onSnapshot(
      query(collection(db, 'dropshippingApplications'), limit(30)),
      (snap) => {
        const list: DropshippingApplication[] = [];
        snap.forEach((d) => {
          const data = d.data();
          list.push({
            id: d.id,
            userEmail: data.userEmail || '',
            userName: data.userName || 'Agent',
            ninNumber: data.ninNumber || '',
            idImageUrl: data.idImageUrl || '',
            status: data.status || 'pending',
            createdAt: typeof data.createdAt === 'number' ? data.createdAt : 0,
          });
        });
        list.sort((a, b) => b.createdAt - a.createdAt);
        setDropshipApps(list);
        markSynced();
      },
      () => {}
    );

    return () => {
      unsubListings();
      unsubChats();
      unsubCalls();
      unsubReports();
      unsubSuspended();
      unsubAdmins();
      unsubSettings();
      unsubDropship();
    };
  }, [isAdmin, refreshServerCounts]);

  useEffect(() => {
    if (!isAdmin || !inspectedChatId) {
      setInspectedMessages([]);
      return;
    }
    const q = query(
      collection(db, 'chats', inspectedChatId, 'messages'),
      orderBy('createdAt', 'asc'),
      limit(30)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: { id: string; senderName: string; text: string; createdAt: number }[] = [];
        snap.forEach((d) => {
          const data = d.data();
          list.push({
            id: d.id,
            senderName: data.senderName || 'User',
            text: data.text || '',
            createdAt: data.createdAt || 0,
          });
        });
        setInspectedMessages(list);
      },
      () => {}
    );
    return () => unsub();
  }, [isAdmin, inspectedChatId]);

  const effectiveSuspendedSellers = liveSuspendedSellers.length > 0 ? liveSuspendedSellers : suspendedSellers;
  const effectiveListings = firestoreStatus === 'live' ? liveListings : allListings;

  const pendingListings = useMemo(
    () => effectiveListings.filter((l) => isListingPendingReview(l)),
    [effectiveListings]
  );
  const activeListingsCount = useMemo(
    () => effectiveListings.filter((l) => isListingLive(l)).length,
    [effectiveListings]
  );
  const suspendedListingsCount = useMemo(
    () => effectiveListings.filter((l) => l.status === 'suspended').length,
    [effectiveListings]
  );
  const totalViewsCount = useMemo(
    () => effectiveListings.reduce((sum, l) => sum + (l.views || 0), 0),
    [effectiveListings]
  );
  const openReportsCount = useMemo(
    () => reports.filter((r) => r.status === 'open').length,
    [reports]
  );
  const ringingCallsCount = useMemo(
    () => calls.filter((c) => c.status === 'ringing').length,
    [calls]
  );
  const pendingDropshipCount = useMemo(
    () => dropshipApps.filter((a) => a.status === 'pending').length,
    [dropshipApps]
  );

  const categoryBreakdown = useMemo(() => {
    const counts = new Map<CategoryId, { count: number; views: number }>();
    liveListings.forEach((item) => {
      const prev = counts.get(item.category) || { count: 0, views: 0 };
      counts.set(item.category, {
        count: prev.count + 1,
        views: prev.views + (item.views || 0),
      });
    });
    const total = liveListings.length || 1;
    return CATEGORY_LIST.map((cat) => {
      const stats = counts.get(cat.id) || { count: 0, views: 0 };
      return {
        id: cat.id,
        name: cat.name,
        count: stats.count,
        views: stats.views,
        pct: Math.round((stats.count / total) * 100),
      };
    })
      .filter((c) => c.count > 0)
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);
  }, [liveListings]);

  const filteredListings = useMemo(() => {
    return effectiveListings.filter((item) => {
      if (listingStatusFilter === 'pending' && !isListingPendingReview(item)) return false;
      if (listingStatusFilter === 'active' && !isListingLive(item)) return false;
      if (listingStatusFilter === 'suspended' && item.status !== 'suspended') return false;
      const itemCountry = item.country || 'Uganda';
      if (
        listingCountryFilter !== 'All Countries' &&
        itemCountry.toLowerCase() !== listingCountryFilter.toLowerCase()
      ) {
        return false;
      }
      if (
        listingSearch.trim() &&
        !item.title.toLowerCase().includes(listingSearch.toLowerCase()) &&
        !item.seller.name.toLowerCase().includes(listingSearch.toLowerCase()) &&
        !item.district.toLowerCase().includes(listingSearch.toLowerCase()) &&
        !itemCountry.toLowerCase().includes(listingSearch.toLowerCase())
      ) {
        return false;
      }
      return true;
    });
  }, [effectiveListings, listingSearch, listingCountryFilter, listingStatusFilter]);

  const uniqueSellers = useMemo(() => {
    const map = new Map<
      string,
      { name: string; phone: string; ownerId?: string | null; count: number; district: string }
    >();
    effectiveListings.forEach((l) => {
      const key = l.seller.name.toLowerCase();
      const existing = map.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(key, {
          name: l.seller.name,
          phone: l.seller.phone,
          ownerId: l.ownerId,
          count: 1,
          district: l.district,
        });
      }
    });
    return Array.from(map.values());
  }, [effectiveListings]);

  if (!isAdmin) {
    return (
      <div className="max-w-lg mx-auto px-4 py-10 animate-fade-in">
        <div className="mb-4">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 text-sm font-bold text-gray-700 dark:text-gray-200 hover:text-[#00B53F] transition"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Marketplace</span>
          </button>
        </div>

        <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 p-8 text-center shadow-2xs">
          <div className="w-14 h-14 rounded-2xl bg-amber-50 dark:bg-amber-950 text-amber-600 flex items-center justify-center mx-auto mb-4">
            <ShieldAlert className="w-7 h-7" />
          </div>
          <h1 className="text-lg font-bold text-gray-900 dark:text-white mb-2">
            Admin Access Required
          </h1>
          <p className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed mb-6">
            This control center is restricted to authorized Ozara Express administrators ({PRIMARY_ADMIN_EMAIL} and approved moderators).
            {userEmail ? ` You are currently signed in as ${userEmail}.` : ''}
          </p>
          <button
            type="button"
            onClick={onOpenAuth}
            className="bg-[#00B53F] hover:bg-[#009b35] text-white px-5 py-2.5 rounded-xl text-xs font-bold transition shadow-xs"
          >
            Sign In with Admin Google Account
          </button>
        </div>
      </div>
    );
  }

  const openEditListingModal = (item: Listing) => {
    setEditingListing(item);
    setEditTitle(item.title);
    setEditPrice(String(item.price));
    setEditCategory(item.category);
    setEditCountry(item.country || 'Uganda');
    setEditDistrict(item.district);
    setEditCondition(item.condition);
    setEditStatus(
      item.status === 'suspended'
        ? 'suspended'
        : isListingPendingReview(item)
        ? 'pending'
        : 'active'
    );
    setEditIsTopAd(Boolean(item.isTopAd));
    setEditSellerName(item.seller.name);
    setEditSellerPhone(item.seller.phone);
    setEditSellerWhatsapp(item.seller.whatsapp || '');
    setEditDescription(item.description);
  };

  const handleSaveListingEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingListing) return;
    setBusyId(editingListing.id);
    const coords = getCityCoords(editCountry, editDistrict);
    const payload: Record<string, unknown> = {
      title: editTitle.trim().slice(0, 150) || editingListing.title,
      price: Math.max(0, Number(editPrice) || 0),
      category: editCategory,
      country: editCountry.slice(0, 60),
      district: editDistrict.trim().slice(0, 50) || 'Kampala',
      condition: editCondition,
      status: editStatus,
      isTopAd: editIsTopAd,
      sellerName: editSellerName.trim().slice(0, 100) || editingListing.seller.name,
      sellerPhone: editSellerPhone.trim().slice(0, 40) || editingListing.seller.phone,
      sellerWhatsapp: editSellerWhatsapp.trim().slice(0, 40),
      description: editDescription.trim().slice(0, 1000) || editingListing.description,
    };
    if (coords) {
      payload.latitude = coords.lat;
      payload.longitude = coords.lng;
    }

    const updatedLocal: Listing = {
      ...editingListing,
      title: String(payload.title),
      price: Number(payload.price),
      category: editCategory,
      country: String(payload.country),
      district: String(payload.district),
      latitude: coords?.lat ?? editingListing.latitude,
      longitude: coords?.lng ?? editingListing.longitude,
      condition: editCondition,
      status: editStatus,
      isTopAd: editIsTopAd,
      description: String(payload.description),
      seller: {
        ...editingListing.seller,
        name: String(payload.sellerName),
        phone: String(payload.sellerPhone),
        whatsapp: String(payload.sellerWhatsapp) || undefined,
      },
    };

    try {
      await updateDoc(doc(db, 'listings', editingListing.id), payload);
      onAdminUpdateListing(updatedLocal);
      onShowToast('Listing updated by admin');
      setEditingListing(null);
    } catch (err: any) {
      if (err?.code === 'not-found') {
        try {
          await setDoc(doc(db, 'listings', editingListing.id), {
            ...payload,
            imageUrl: editingListing.imageUrl,
            additionalImages: editingListing.additionalImages || [],
            isNegotiable: editingListing.isNegotiable ?? true,
            productAge: editingListing.productAge || 'Brand New',
            createdAt: editingListing.createdAt,
            sellerIsVerified: editingListing.seller.isVerified,
            sellerRating: editingListing.seller.rating,
            sellerExperience: editingListing.seller.experience || '5+ yrs on Ozara',
            views: editingListing.views || 1,
            ownerId: editingListing.ownerId || null,
          });
          onAdminUpdateListing(updatedLocal);
          onShowToast('Listing saved & updated by admin');
          setEditingListing(null);
        } catch (nestedErr) {
          handleFirestoreError(nestedErr, OperationType.WRITE, `listings/${editingListing.id}`);
        }
      } else {
        handleFirestoreError(err, OperationType.UPDATE, `listings/${editingListing.id}`);
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleListingStatus = async (listing: Listing) => {
    const nextStatus = listing.status === 'suspended' ? 'active' : 'suspended';
    setBusyId(listing.id);
    try {
      await updateDoc(doc(db, 'listings', listing.id), { status: nextStatus });
      onAdminUpdateListing({ ...listing, status: nextStatus });
      onShowToast(nextStatus === 'suspended' ? 'Ad suspended' : 'Ad restored to marketplace');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `listings/${listing.id}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleApproveListing = async (listing: Listing) => {
    setBusyId(listing.id);
    try {
      await updateDoc(doc(db, 'listings', listing.id), { status: 'active' });
      onAdminUpdateListing({ ...listing, status: 'active' });
      onShowToast('Ad confirmed and now live on Ozara Express');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `listings/${listing.id}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleAutoPassToggleClick = async () => {
    setIsUpdatingAutoPass(true);
    try {
      await onToggleAutoApprove(!autoApproveListings);
    } finally {
      setIsUpdatingAutoPass(false);
    }
  };

  const handleApproveAllClick = async () => {
    setIsUpdatingAutoPass(true);
    try {
      await onApproveAllPending();
    } finally {
      setIsUpdatingAutoPass(false);
    }
  };

  const handleToggleTopAd = async (listing: Listing) => {
    setBusyId(listing.id);
    try {
      await updateDoc(doc(db, 'listings', listing.id), { isTopAd: !listing.isTopAd });
      onAdminUpdateListing({ ...listing, isTopAd: !listing.isTopAd });
      onShowToast(!listing.isTopAd ? 'Marked as Top Ad' : 'Removed Top Ad badge');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `listings/${listing.id}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteListing = async (id: string) => {
    setBusyId(id);
    try {
      await deleteDoc(doc(db, 'listings', id));
      onAdminDeleteListing(id);
      onShowToast('Listing permanently deleted');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `listings/${id}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleUpdateReportStatus = async (
    report: AdReport,
    status: 'open' | 'resolved' | 'dismissed'
  ) => {
    setBusyId(report.id);
    try {
      await updateDoc(doc(db, 'reports', report.id), { status });
      setReports((prev) => prev.map((r) => (r.id === report.id ? { ...r, status } : r)));
      onShowToast(`Report marked ${status}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `reports/${report.id}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleUpdateDropshipStatus = async (appId: string, status: 'approved' | 'rejected') => {
    setBusyId(appId);
    try {
      await updateDoc(doc(db, 'dropshippingApplications', appId), { status });
      setDropshipApps((prev) => prev.map((a) => (a.id === appId ? { ...a, status } : a)));
      onShowToast(`Dropshipping application ${status}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `dropshippingApplications/${appId}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleSuspendFromReport = async (report: AdReport) => {
    setBusyId(report.id);
    try {
      await updateDoc(doc(db, 'listings', report.listingId), { status: 'suspended' });
      await updateDoc(doc(db, 'reports', report.id), { status: 'resolved' });
      const target = allListings.find((l) => l.id === report.listingId);
      if (target) onAdminUpdateListing({ ...target, status: 'suspended' });
      setReports((prev) => prev.map((r) => (r.id === report.id ? { ...r, status: 'resolved' } : r)));
      onShowToast('Reported ad suspended & report resolved');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `listings/${report.listingId}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteReport = async (id: string) => {
    setBusyId(id);
    try {
      await deleteDoc(doc(db, 'reports', id));
      setReports((prev) => prev.filter((r) => r.id !== id));
      onShowToast('Report deleted');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `reports/${id}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleSuspendSeller = async (
    sellerName: string,
    sellerPhone = '',
    ownerId?: string | null,
    reasonText = suspendReason
  ) => {
    const cleanName = sellerName.trim();
    if (!cleanName) return;
    const docId = emailToAdminDocId(cleanName);
    setBusyId(docId);
    try {
      await setDoc(doc(db, 'suspendedSellers', docId), {
        sellerName: cleanName.slice(0, 100),
        sellerPhone: sellerPhone.slice(0, 40),
        ownerId: ownerId || null,
        reason: (reasonText || 'Suspended by administrator').slice(0, 300),
        suspendedBy: userEmail || PRIMARY_ADMIN_EMAIL,
        createdAt: Date.now(),
      });
      setSuspendTargetName('');
      setSuspendTargetPhone('');
      onShowToast(`Suspended seller: ${cleanName}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `suspendedSellers/${docId}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleUnsuspendSeller = async (id: string) => {
    setBusyId(id);
    try {
      await deleteDoc(doc(db, 'suspendedSellers', id));
      onShowToast('Seller suspension lifted');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `suspendedSellers/${id}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleAddAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = newAdminEmail.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) return;
    const docId = emailToAdminDocId(cleanEmail);
    setBusyId('add-admin');
    try {
      await setDoc(doc(db, 'admins', docId), {
        email: cleanEmail.slice(0, 150),
        role: newAdminRole,
        addedBy: userEmail || PRIMARY_ADMIN_EMAIL,
        createdAt: Date.now(),
      });
      setAdmins((prev) => [
        ...prev.filter((a) => a.id !== docId),
        {
          id: docId,
          email: cleanEmail.slice(0, 150),
          role: newAdminRole,
          addedBy: userEmail || PRIMARY_ADMIN_EMAIL,
          createdAt: Date.now(),
        },
      ]);
      setNewAdminEmail('');
      onShowToast(`Added ${cleanEmail} as admin`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `admins/${docId}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleAdminRole = async (admin: AdminUser) => {
    if (admin.email.toLowerCase() === PRIMARY_ADMIN_EMAIL) return;
    const nextRole = admin.role === 'super_admin' ? 'moderator' : 'super_admin';
    setBusyId(admin.id);
    try {
      await updateDoc(doc(db, 'admins', admin.id), { role: nextRole });
      setAdmins((prev) => prev.map((a) => (a.id === admin.id ? { ...a, role: nextRole } : a)));
      onShowToast(`Updated ${admin.email} to ${nextRole === 'super_admin' ? 'Super Admin' : 'Moderator'}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `admins/${admin.id}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleRemoveAdmin = async (admin: AdminUser) => {
    if (admin.email.toLowerCase() === PRIMARY_ADMIN_EMAIL) return;
    setBusyId(admin.id);
    try {
      await deleteDoc(doc(db, 'admins', admin.id));
      setAdmins((prev) => prev.filter((a) => a.id !== admin.id));
      onShowToast(`Removed admin: ${admin.email}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `admins/${admin.id}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteChat = async (chatId: string) => {
    setBusyId(chatId);
    try {
      await deleteDoc(doc(db, 'chats', chatId));
      setChats((prev) => prev.filter((c) => c.id !== chatId));
      if (inspectedChatId === chatId) setInspectedChatId(null);
      onShowToast('Chat thread removed');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `chats/${chatId}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleEndOrDeleteCall = async (callId: string) => {
    setBusyId(callId);
    try {
      await deleteDoc(doc(db, 'calls', callId));
      setCalls((prev) => prev.filter((c) => c.id !== callId));
      onShowToast('Call log removed');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `calls/${callId}`);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7 space-y-6 animate-fade-in">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-gray-200 dark:border-gray-800">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="p-2 rounded-xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 text-gray-700 dark:text-gray-200 hover:border-[#00B53F] transition"
            title="Back to Marketplace"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <Shield className="w-5 h-5 text-[#00B53F]" />
              <h1 className="text-lg sm:text-xl font-black text-gray-900 dark:text-white">
                Ozara Express Admin Center
              </h1>
            </div>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Signed in as {userEmail} • Global Marketplace Moderation
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={isRefreshing}
            onClick={refreshServerCounts}
            className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 hover:border-[#00B53F] text-gray-700 dark:text-gray-200 px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition disabled:opacity-50"
            title="Refresh Firestore server totals"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-[#00B53F]' : ''}`} />
            <span>Sync Counts</span>
          </button>

          <button
            type="button"
            onClick={onOpenSell}
            className="bg-[#00B53F] hover:bg-[#009b35] text-white px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-xs transition"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Add New Ad</span>
          </button>
        </div>
      </div>

      {/* Live Firestore Stream Connection Strip */}
      <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Radio
            className={`w-4 h-4 shrink-0 ${
              firestoreStatus === 'live'
                ? 'text-[#00B53F]'
                : firestoreStatus === 'error'
                ? 'text-red-500'
                : 'text-amber-500'
            }`}
          />
          <div className="text-xs">
            <span className="font-bold text-gray-900 dark:text-white">
              {firestoreStatus === 'live'
                ? 'Firestore Live Stream Active'
                : firestoreStatus === 'error'
                ? 'Firestore Stream Error'
                : 'Connecting to Cloud Firestore...'}
            </span>
            <span className="text-gray-400 mx-1.5">·</span>
            <span className="font-mono text-[11px] text-gray-500 dark:text-gray-400">
              DB: {firebaseConfig.firestoreDatabaseId}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-3 text-[11px] font-mono tabular-nums text-gray-500 dark:text-gray-400">
          {firestoreErrorMsg && (
            <span className="text-red-500 font-sans font-semibold">{firestoreErrorMsg}</span>
          )}
          <span>
            Last sync: {lastSyncedAt ? new Date(lastSyncedAt).toLocaleTimeString() : '—'}
          </span>
        </div>
      </div>

      {/* Listing Confirmation & Auto-Pass Control Panel */}
      <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-2xs">
        <div className="flex items-start gap-3">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
              liveAutoApprove
                ? 'bg-emerald-50 dark:bg-emerald-950 text-[#00B53F]'
                : 'bg-amber-50 dark:bg-amber-950 text-amber-600 dark:text-amber-400'
            }`}
          >
            {liveAutoApprove ? <Zap className="w-5 h-5" /> : <Clock className="w-5 h-5" />}
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-sm font-bold text-gray-900 dark:text-white">
                Product Confirmation Mode
              </h2>
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase ${
                  liveAutoApprove
                    ? 'bg-emerald-100 dark:bg-emerald-950 text-[#00B53F]'
                    : 'bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300'
                }`}
              >
                {liveAutoApprove ? 'Auto-Pass Active' : '2-Hour Review Queue'}
              </span>
            </div>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 leading-relaxed">
              {liveAutoApprove
                ? 'Auto-Pass is ON: all new seller products publish instantly without waiting 2 hours.'
                : 'New seller products arrive here for admin confirmation and go live automatically after 2 hours if not reviewed earlier.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {pendingListings.length > 0 && (
            <>
              <button
                type="button"
                onClick={() => {
                  setTab('listings');
                  setListingStatusFilter('pending');
                }}
                className="px-3 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-xs font-bold flex items-center gap-1.5 hover:bg-amber-100 transition"
              >
                <Clock className="w-3.5 h-3.5" />
                <span>Review Queue ({pendingListings.length})</span>
              </button>

              <button
                type="button"
                disabled={isUpdatingAutoPass}
                onClick={handleApproveAllClick}
                className="px-3.5 py-2 rounded-xl bg-[#00B53F] hover:bg-[#009b35] text-white text-xs font-bold flex items-center gap-1.5 shadow-xs transition disabled:opacity-50"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span>Approve All Pending</span>
              </button>
            </>
          )}

          <button
            type="button"
            disabled={isUpdatingAutoPass}
            onClick={handleAutoPassToggleClick}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 border transition disabled:opacity-50 ${
              liveAutoApprove
                ? 'bg-emerald-50 dark:bg-emerald-950/70 border-[#00B53F] text-[#00B53F]'
                : 'bg-gray-100 dark:bg-gray-800 border-gray-200 dark:border-gray-700 text-gray-800 dark:text-gray-200 hover:border-[#00B53F]'
            }`}
          >
            <span
              className={`w-8 h-4 rounded-full p-0.5 transition flex items-center ${
                liveAutoApprove ? 'bg-[#00B53F] justify-end' : 'bg-gray-400 justify-start'
              }`}
            >
              <span className="w-3 h-3 rounded-full bg-white shadow-2xs" />
            </span>
            <span>{liveAutoApprove ? 'Auto-Pass: ON' : 'Auto-Pass All'}</span>
          </button>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {(
          [
            { id: 'monitor', label: 'Live Dashboard', icon: <Activity className="w-4 h-4" /> },
            {
              id: 'listings',
              label:
                pendingListings.length > 0
                  ? `Ads (${effectiveListings.length} · ${pendingListings.length} pending)`
                  : `Ads (${serverCounts.listings ?? effectiveListings.length})`,
              icon: <Package className="w-4 h-4" />,
            },
            { id: 'reports', label: `Reports (${serverCounts.openReports ?? openReportsCount})`, icon: <Flag className="w-4 h-4" /> },
            { id: 'sellers', label: `Sellers (${effectiveSuspendedSellers.length} susp.)`, icon: <Users className="w-4 h-4" /> },
            { id: 'admins', label: `Admins (${(serverCounts.admins ?? admins.length) + 1})`, icon: <UserPlus className="w-4 h-4" /> },
            { id: 'dropship', label: `Dropship Apps (${serverCounts.dropship ?? pendingDropshipCount})`, icon: <DollarSign className="w-4 h-4" /> },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 whitespace-nowrap border transition ${
              tab === item.id
                ? 'bg-[#00B53F] text-white border-[#00B53F] shadow-xs'
                : 'bg-white dark:bg-gray-900 text-gray-700 dark:text-gray-300 border-gray-200 dark:border-gray-800 hover:border-[#00B53F]'
            }`}
          >
            {item.icon}
            <span>{item.label}</span>
          </button>
        ))}
      </div>

      {/* MONITOR TAB (LIVE FIRESTORE DASHBOARD) */}
      {tab === 'monitor' && (
        <div className="space-y-6">
          {/* Real Firestore KPI Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
            <div className="bg-white dark:bg-gray-900 p-4 rounded-xl border border-gray-200 dark:border-gray-800">
              <span className="text-[11px] font-semibold text-gray-500 dark:text-gray-400">Firestore Ads</span>
              <div className="text-2xl font-mono tabular-nums font-black text-gray-900 dark:text-white mt-1">
                {serverCounts.listings ?? liveListings.length}
              </div>
              <span className="text-[10px] font-mono text-gray-400">live docs</span>
            </div>

            <button
              type="button"
              onClick={() => {
                setTab('listings');
                setListingStatusFilter('pending');
              }}
              className={`text-left p-4 rounded-xl border transition ${
                pendingListings.length > 0
                  ? 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-300 dark:border-amber-800 hover:border-amber-500'
                  : 'bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-800 hover:border-[#00B53F]'
              }`}
            >
              <span className="text-[11px] font-semibold text-gray-500 dark:text-gray-400">Pending Review</span>
              <div className={`text-2xl font-mono tabular-nums font-black mt-1 ${pendingListings.length > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-gray-900 dark:text-white'}`}>
                {pendingListings.length}
              </div>
              <span className="text-[10px] font-mono text-gray-400">2h queue</span>
            </button>

            <div className="bg-white dark:bg-gray-900 p-4 rounded-xl border border-gray-200 dark:border-gray-800">
              <span className="text-[11px] font-semibold text-gray-500 dark:text-gray-400">Active Ads</span>
              <div className="text-2xl font-mono tabular-nums font-black text-[#00B53F] mt-1">{activeListingsCount}</div>
              <span className="text-[10px] font-mono text-gray-400">public live</span>
            </div>

            <div className="bg-white dark:bg-gray-900 p-4 rounded-xl border border-gray-200 dark:border-gray-800">
              <span className="text-[11px] font-semibold text-gray-500 dark:text-gray-400">Real Ad Views</span>
              <div className="text-2xl font-mono tabular-nums font-black text-gray-900 dark:text-white mt-1">
                {totalViewsCount.toLocaleString()}
              </div>
              <span className="text-[10px] font-mono text-gray-400">tracked</span>
            </div>

            <div className="bg-white dark:bg-gray-900 p-4 rounded-xl border border-gray-200 dark:border-gray-800">
              <span className="text-[11px] font-semibold text-gray-500 dark:text-gray-400">Live Chats</span>
              <div className="text-2xl font-mono tabular-nums font-black text-blue-600 mt-1">
                {serverCounts.chats ?? chats.length}
              </div>
              <span className="text-[10px] font-mono text-gray-400">threads</span>
            </div>

            <div className="bg-white dark:bg-gray-900 p-4 rounded-xl border border-gray-200 dark:border-gray-800">
              <span className="text-[11px] font-semibold text-gray-500 dark:text-gray-400">Calls Logged</span>
              <div className="text-2xl font-mono tabular-nums font-black text-gray-900 dark:text-white mt-1">
                {serverCounts.calls ?? calls.length}
              </div>
              <span className={`text-[10px] font-mono ${ringingCallsCount > 0 ? 'text-[#00B53F] font-bold' : 'text-gray-400'}`}>
                {ringingCallsCount > 0 ? `${ringingCallsCount} ringing` : 'signaling'}
              </span>
            </div>

            <div className="bg-white dark:bg-gray-900 p-4 rounded-xl border border-gray-200 dark:border-gray-800">
              <span className="text-[11px] font-semibold text-gray-500 dark:text-gray-400">Open Reports</span>
              <div className="text-2xl font-mono tabular-nums font-black text-red-500 mt-1">
                {serverCounts.openReports ?? openReportsCount}
              </div>
              <span className="text-[10px] font-mono text-gray-400">{reports.length} total</span>
            </div>

            <div className="bg-white dark:bg-gray-900 p-4 rounded-xl border border-gray-200 dark:border-gray-800">
              <span className="text-[11px] font-semibold text-gray-500 dark:text-gray-400">Susp. Sellers</span>
              <div className="text-2xl font-mono tabular-nums font-black text-amber-500 mt-1">
                {serverCounts.suspendedSellers ?? effectiveSuspendedSellers.length}
              </div>
              <span className="text-[10px] font-mono text-gray-400">{(serverCounts.admins ?? admins.length) + 1} admins</span>
            </div>
          </div>

          {/* Real Firestore Collection Inventory & Category Breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 overflow-hidden">
              <div className="px-5 py-3.5 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Database className="w-4 h-4 text-[#00B53F]" />
                  <h2 className="text-sm font-bold text-gray-900 dark:text-white">
                    Firestore Collections Live Readout
                  </h2>
                </div>
                <span className="text-[11px] font-mono text-gray-400">onSnapshot</span>
              </div>
              <div className="divide-y divide-gray-100 dark:divide-gray-800 text-xs">
                {[
                  { path: '/listings', count: serverCounts.listings ?? liveListings.length, detail: `${activeListingsCount} live · ${pendingListings.length} pending · ${suspendedListingsCount} susp.` },
                  { path: '/chats', count: serverCounts.chats ?? chats.length, detail: `${chats.length} synced threads` },
                  { path: '/calls', count: serverCounts.calls ?? calls.length, detail: `${ringingCallsCount} active ringing` },
                  { path: '/reports', count: reports.length, detail: `${openReportsCount} open awaiting action` },
                  { path: '/suspendedSellers', count: serverCounts.suspendedSellers ?? effectiveSuspendedSellers.length, detail: 'Seller restriction records' },
                  { path: '/admins', count: (serverCounts.admins ?? admins.length) + 1, detail: 'Authorized accounts (incl. owner)' },
                ].map((row) => (
                  <div key={row.path} className="px-5 py-3 flex items-center justify-between gap-3">
                    <div>
                      <div className="font-mono font-bold text-gray-900 dark:text-white">{row.path}</div>
                      <div className="text-[11px] text-gray-500 dark:text-gray-400">{row.detail}</div>
                    </div>
                    <div className="font-mono tabular-nums text-sm font-black text-[#00B53F]">
                      {row.count}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-7 bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 overflow-hidden">
              <div className="px-5 py-3.5 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-[#00B53F]" />
                  <h2 className="text-sm font-bold text-gray-900 dark:text-white">
                    Live Firestore Ads by Category
                  </h2>
                </div>
                <span className="text-[11px] font-mono tabular-nums text-gray-400">
                  {liveListings.length} docs sampled
                </span>
              </div>
              <div className="p-5 space-y-3">
                {categoryBreakdown.length === 0 ? (
                  <div className="py-6 text-center space-y-2">
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      No listing documents currently stored in Cloud Firestore `/listings`.
                    </p>
                    <button
                      type="button"
                      onClick={onOpenSell}
                      className="inline-flex items-center gap-1.5 bg-[#00B53F] hover:bg-[#009b35] text-white px-3.5 py-2 rounded-xl text-xs font-bold transition"
                    >
                      <PlusCircle className="w-3.5 h-3.5" />
                      <span>Publish First Firestore Ad</span>
                    </button>
                  </div>
                ) : (
                  categoryBreakdown.map((cat) => (
                    <div key={cat.id} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-gray-800 dark:text-gray-200">{cat.name}</span>
                        <span className="font-mono tabular-nums text-[11px] text-gray-500 dark:text-gray-400">
                          {cat.count} {cat.count === 1 ? 'ad' : 'ads'} ({cat.pct}%) · {cat.views.toLocaleString()} views
                        </span>
                      </div>
                      <div className="h-2 bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#00B53F] rounded-full transition-all duration-300"
                          style={{ width: `${Math.max(4, cat.pct)}%` }}
                        />
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Live Chats Monitor */}
            <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 overflow-hidden">
              <div className="px-5 py-3.5 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-[#00B53F]" />
                  <h2 className="text-sm font-bold text-gray-900 dark:text-white">
                    Live Customer Chats Monitor
                  </h2>
                </div>
                <span className="text-[11px] text-gray-400">{chats.length} active</span>
              </div>
              <div className="divide-y divide-gray-100 dark:divide-gray-800 max-h-96 overflow-y-auto">
                {chats.length === 0 ? (
                  <p className="p-6 text-xs text-center text-gray-500">No active customer chats right now.</p>
                ) : (
                  chats.map((c) => {
                    const isInspecting = inspectedChatId === c.id;
                    return (
                      <div key={c.id} className="px-5 py-3 space-y-2">
                        <div className="flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-gray-900 dark:text-white truncate">
                              {c.listingTitle}
                            </p>
                            <p className="text-[11px] text-[#00B53F] font-semibold">
                              {c.buyerName} → {c.sellerName} ({c.updatedAt})
                            </p>
                            <p className="text-xs text-gray-500 dark:text-gray-400 truncate mt-0.5">
                              {c.lastMessage}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => setInspectedChatId(isInspecting ? null : c.id)}
                              className="px-2.5 py-1 rounded-lg bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-[11px] font-bold text-gray-700 dark:text-gray-200 transition"
                            >
                              {isInspecting ? 'Hide' : 'Inspect'}
                            </button>
                            <button
                              type="button"
                              disabled={busyId === c.id}
                              onClick={() => handleDeleteChat(c.id)}
                              className="p-1.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/50 rounded-lg transition"
                              title="Remove chat thread"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        {isInspecting && (
                          <div className="bg-gray-50 dark:bg-gray-800/80 rounded-xl p-3 border border-gray-200 dark:border-gray-700 space-y-1.5 max-h-44 overflow-y-auto">
                            {inspectedMessages.length === 0 ? (
                              <p className="text-[11px] text-gray-400">No messages in thread.</p>
                            ) : (
                              inspectedMessages.map((m) => (
                                <div key={m.id} className="text-[11px] leading-snug">
                                  <span className="font-bold text-gray-900 dark:text-white">
                                    {m.senderName}:{' '}
                                  </span>
                                  <span className="text-gray-700 dark:text-gray-300">{m.text}</span>
                                </div>
                              ))
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Live Calls Monitor */}
            <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 overflow-hidden">
              <div className="px-5 py-3.5 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <PhoneCall className="w-4 h-4 text-[#00B53F]" />
                  <h2 className="text-sm font-bold text-gray-900 dark:text-white">
                    Voice & Video Calls Monitor
                  </h2>
                </div>
                <span className="text-[11px] text-gray-400">{calls.length} logged</span>
              </div>
              <div className="divide-y divide-gray-100 dark:divide-gray-800 max-h-80 overflow-y-auto">
                {calls.length === 0 ? (
                  <p className="p-6 text-xs text-center text-gray-500">No recent call sessions.</p>
                ) : (
                  calls.map((c) => (
                    <div key={c.id} className="px-5 py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-gray-900 dark:text-white truncate">
                          {c.listingTitle}
                        </p>
                        <p className="text-[11px] text-gray-500 dark:text-gray-400">
                          Caller: <span className="font-semibold">{c.callerName}</span> • Status:{' '}
                          <span className={c.status === 'ringing' ? 'text-[#00B53F] font-bold' : ''}>
                            {c.status}
                          </span>
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={busyId === c.id}
                        onClick={() => handleEndOrDeleteCall(c.id)}
                        className="p-1.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/50 rounded-lg transition shrink-0"
                        title="Clear call log"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* LISTINGS MODERATION TAB */}
      {tab === 'listings' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-gray-900 p-3.5 rounded-2xl border border-gray-200 dark:border-gray-800">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={listingSearch}
                onChange={(e) => setListingSearch(e.target.value)}
                placeholder="Search ads by title, seller, or location..."
                className="w-full pl-9 pr-3 py-2 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-xs text-gray-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#00B53F]"
              />
            </div>

            <select
              value={listingCountryFilter}
              onChange={(e) => setListingCountryFilter(e.target.value)}
              aria-label="Filter listings by country"
              className="px-3 py-2 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-xs font-bold text-gray-800 dark:text-gray-200 focus:outline-none focus:ring-1 focus:ring-[#00B53F]"
            >
              <option value="All Countries">All Countries</option>
              {WORLD_COUNTRIES.map((c) => (
                <option key={c.code} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-1 bg-gray-100 dark:bg-gray-800 p-1 rounded-xl overflow-x-auto">
              {(
                [
                  { id: 'all', label: `All (${effectiveListings.length})` },
                  { id: 'pending', label: `Pending (${pendingListings.length})` },
                  { id: 'active', label: `Active (${activeListingsCount})` },
                  { id: 'suspended', label: `Suspended (${suspendedListingsCount})` },
                ] as const
              ).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setListingStatusFilter(s.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition ${
                    listingStatusFilter === s.id
                      ? 'bg-white dark:bg-gray-900 text-[#00B53F] shadow-2xs'
                      : 'text-gray-600 dark:text-gray-400'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          {filteredListings.length === 0 ? (
            <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 p-8 text-center">
              <p className="text-xs font-semibold text-gray-500 dark:text-gray-400">
                No products match the selected filter.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredListings.map((item) => {
                const isSuspended = item.status === 'suspended';
                const isPending = isListingPendingReview(item);
                const remainingStr = isPending ? formatRemainingReviewTime(item.autoApproveAt) : '';
                return (
                  <div
                    key={item.id}
                    className={`bg-white dark:bg-gray-900 rounded-2xl border p-4 flex flex-col justify-between gap-3 ${
                      isSuspended
                        ? 'border-red-300 dark:border-red-800 bg-red-50/20 dark:bg-red-950/10'
                        : isPending
                        ? 'border-amber-300 dark:border-amber-800 bg-amber-50/30 dark:bg-amber-950/10'
                        : 'border-gray-200 dark:border-gray-800'
                    }`}
                  >
                    <div className="flex gap-3">
                      <img
                        src={item.imageUrl}
                        alt={item.title}
                        className="w-20 h-20 rounded-xl object-cover shrink-0 bg-gray-100 dark:bg-gray-800"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase ${
                              isSuspended
                                ? 'bg-red-500 text-white'
                                : isPending
                                ? 'bg-amber-500 text-white'
                                : 'bg-emerald-100 dark:bg-emerald-950 text-[#00B53F]'
                            }`}
                          >
                            {isSuspended
                              ? 'Suspended'
                              : isPending
                              ? `Pending • Live in ${remainingStr}`
                              : 'Active'}
                          </span>
                          {item.isTopAd && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-800 uppercase">
                              Top Ad
                            </span>
                          )}
                          <span className="text-[11px] text-gray-500 dark:text-gray-400">
                            {item.district}, {item.country || 'Uganda'}
                          </span>
                        </div>
                        <h3 className="text-sm font-bold text-gray-900 dark:text-white line-clamp-1 mt-1">
                          {item.title}
                        </h3>
                        <p className="text-xs font-black text-[#00B53F] mt-0.5">
                          {formatUGX(item.price)}
                        </p>
                        <div className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5 flex flex-wrap items-center gap-2">
                          <span>Seller: {item.seller.name}</span>
                          <a
                            href={`tel:${item.seller.phone.replace(/\s+/g, '')}`}
                            className="inline-flex items-center gap-1 text-[#00B53F] font-bold hover:underline"
                          >
                            <Phone className="w-3 h-3" />
                            <span>{item.seller.phone}</span>
                          </a>
                          <span>• {(item.views || 0).toLocaleString()} views</span>
                        </div>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-gray-100 dark:border-gray-800 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        {isPending && (
                          <button
                            type="button"
                            disabled={busyId === item.id}
                            onClick={() => handleApproveListing(item)}
                            className="px-3 py-1.5 rounded-lg bg-[#00B53F] hover:bg-[#009b35] text-white text-xs font-bold flex items-center gap-1 transition"
                          >
                            <CheckCircle className="w-3.5 h-3.5" />
                            <span>Approve Now</span>
                          </button>
                        )}

                        <button
                          type="button"
                          disabled={busyId === item.id}
                          onClick={() => handleToggleListingStatus(item)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 transition ${
                            isSuspended
                              ? 'bg-[#00B53F] hover:bg-[#009b35] text-white'
                              : 'bg-amber-100 dark:bg-amber-950 hover:bg-amber-200 text-amber-800 dark:text-amber-200'
                          }`}
                        >
                          {isSuspended ? (
                            <>
                              <CheckCircle className="w-3.5 h-3.5" />
                              <span>Restore Ad</span>
                            </>
                          ) : (
                            <>
                              <Ban className="w-3.5 h-3.5" />
                              <span>Suspend</span>
                            </>
                          )}
                        </button>

                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => handleToggleTopAd(item)}
                        className="px-3 py-1.5 rounded-lg bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-xs font-bold text-gray-700 dark:text-gray-200 flex items-center gap-1 transition"
                      >
                        <Star className={`w-3.5 h-3.5 ${item.isTopAd ? 'fill-amber-500 text-amber-500' : ''}`} />
                        <span>{item.isTopAd ? 'Unfeature' : 'Top Ad'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => openEditListingModal(item)}
                        className="px-3 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 text-xs font-bold text-blue-700 dark:text-blue-300 flex items-center gap-1 transition"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onSelectListing(item)}
                        className="p-1.5 rounded-lg text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition"
                        title="View Ad"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => handleDeleteListing(item.id)}
                        className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-950/50 transition"
                        title="Delete Ad"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
            </div>
          )}
        </div>
      )}

      {/* REPORTS TAB */}
      {tab === 'reports' && (
        <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100 dark:border-gray-800">
            <h2 className="text-sm font-bold text-gray-900 dark:text-white">
              Reported Ads & Safety Queue ({reports.length})
            </h2>
          </div>

          {reports.length === 0 ? (
            <div className="p-10 text-center text-xs text-gray-500 dark:text-gray-400">
              No reports submitted yet. When users report an ad, it appears here for review.
            </div>
          ) : (
            <div className="divide-y divide-gray-100 dark:divide-gray-800">
              {reports.map((r) => (
                <div key={r.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase ${
                          r.status === 'open'
                            ? 'bg-red-100 dark:bg-red-950 text-red-700 dark:text-red-300'
                            : 'bg-emerald-100 dark:bg-emerald-950 text-[#00B53F]'
                        }`}
                      >
                        {r.status}
                      </span>
                      <span className="text-xs font-bold text-amber-600 dark:text-amber-400">
                        {r.reason}
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-gray-900 dark:text-white">
                      {r.listingTitle}
                    </h3>
                    {r.details && (
                      <p className="text-xs text-gray-600 dark:text-gray-400">{r.details}</p>
                    )}
                    <p className="text-[11px] text-gray-400">
                      Ad ID: {r.listingId} • {new Date(r.createdAt).toLocaleString()}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {r.status === 'open' && (
                      <>
                        <button
                          type="button"
                          disabled={busyId === r.id}
                          onClick={() => handleSuspendFromReport(r)}
                          className="bg-amber-600 hover:bg-amber-700 text-white px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 transition"
                        >
                          <Ban className="w-3.5 h-3.5" />
                          <span>Suspend Ad</span>
                        </button>
                        <button
                          type="button"
                          disabled={busyId === r.id}
                          onClick={() => handleUpdateReportStatus(r, 'resolved')}
                          className="bg-[#00B53F] hover:bg-[#009b35] text-white px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 transition"
                        >
                          <CheckCircle className="w-3.5 h-3.5" />
                          <span>Resolve</span>
                        </button>
                        <button
                          type="button"
                          disabled={busyId === r.id}
                          onClick={() => handleUpdateReportStatus(r, 'dismissed')}
                          className="bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200 px-3 py-1.5 rounded-lg text-xs font-bold transition"
                        >
                          Dismiss
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      disabled={busyId === r.id}
                      onClick={() => handleDeleteReport(r.id)}
                      className="p-1.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/50 rounded-lg transition"
                      title="Delete report"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* SELLERS & SUSPENSIONS TAB */}
      {tab === 'sellers' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Manual Suspend Form + Active Suspensions */}
          <div className="lg:col-span-5 space-y-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSuspendSeller(suspendTargetName, suspendTargetPhone, null, suspendReason);
              }}
              className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 p-5 space-y-3"
            >
              <h2 className="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-2">
                <Ban className="w-4 h-4 text-amber-500" />
                <span>Suspend a Seller</span>
              </h2>
              <input
                type="text"
                required
                placeholder="Seller name or shop name..."
                value={suspendTargetName}
                onChange={(e) => setSuspendTargetName(e.target.value)}
                className="w-full px-3 py-2 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-xs text-gray-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#00B53F]"
              />
              <input
                type="text"
                placeholder="Phone (optional)"
                value={suspendTargetPhone}
                onChange={(e) => setSuspendTargetPhone(e.target.value)}
                className="w-full px-3 py-2 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-xs text-gray-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#00B53F]"
              />
              <input
                type="text"
                required
                placeholder="Suspension reason..."
                value={suspendReason}
                onChange={(e) => setSuspendReason(e.target.value)}
                className="w-full px-3 py-2 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-xs text-gray-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#00B53F]"
              />
              <button
                type="submit"
                disabled={!suspendTargetName.trim()}
                className="w-full bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white py-2.5 rounded-xl text-xs font-bold transition"
              >
                Suspend Seller
              </button>
            </form>

            <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 overflow-hidden">
              <div className="px-5 py-3.5 border-b border-gray-100 dark:border-gray-800">
                <h3 className="text-sm font-bold text-gray-900 dark:text-white">
                  Suspended Sellers ({effectiveSuspendedSellers.length})
                </h3>
              </div>
              {effectiveSuspendedSellers.length === 0 ? (
                <p className="p-6 text-xs text-center text-gray-500">No sellers currently suspended.</p>
              ) : (
                <div className="divide-y divide-gray-100 dark:divide-gray-800">
                  {effectiveSuspendedSellers.map((s) => (
                    <div key={s.id} className="p-4 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-gray-900 dark:text-white truncate">
                          {s.sellerName}
                        </p>
                        <p className="text-[11px] text-amber-600 dark:text-amber-400 truncate">
                          {s.reason}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleUnsuspendSeller(s.id)}
                        className="bg-[#00B53F] hover:bg-[#009b35] text-white px-3 py-1.5 rounded-lg text-xs font-bold shrink-0 transition"
                      >
                        Restore
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Directory of Marketplace Sellers */}
          <div className="lg:col-span-7 bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-gray-100 dark:border-gray-800">
              <h2 className="text-sm font-bold text-gray-900 dark:text-white">
                Marketplace Sellers ({uniqueSellers.length})
              </h2>
            </div>
            <div className="divide-y divide-gray-100 dark:divide-gray-800 max-h-[520px] overflow-y-auto">
              {uniqueSellers.map((seller) => {
                const isSusp = effectiveSuspendedSellers.some(
                  (s) => s.sellerName.toLowerCase() === seller.name.toLowerCase()
                );
                return (
                  <div key={seller.name} className="px-5 py-3.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-gray-900 dark:text-white truncate">
                        {seller.name}
                      </p>
                      <p className="text-[11px] text-gray-500 dark:text-gray-400 flex flex-wrap items-center gap-1.5">
                        <a
                          href={`tel:${seller.phone.replace(/\s+/g, '')}`}
                          className="inline-flex items-center gap-1 text-[#00B53F] font-bold hover:underline"
                        >
                          <Phone className="w-3 h-3" />
                          <span>{seller.phone}</span>
                        </a>
                        <span>• {seller.district} • {seller.count} ad(s)</span>
                      </p>
                    </div>
                    {isSusp ? (
                      <span className="text-[11px] font-bold text-amber-600 bg-amber-50 dark:bg-amber-950 px-2.5 py-1 rounded-lg">
                        Suspended
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleSuspendSeller(seller.name, seller.phone, seller.ownerId)}
                        className="px-3 py-1.5 rounded-lg bg-gray-100 dark:bg-gray-800 hover:bg-amber-100 dark:hover:bg-amber-950 text-xs font-bold text-gray-700 dark:text-gray-200 hover:text-amber-700 transition shrink-0"
                      >
                        Suspend
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ADMINS MANAGEMENT TAB ("can add more") */}
      {tab === 'admins' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5">
            <form
              onSubmit={handleAddAdmin}
              className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 p-5 space-y-4"
            >
              <div>
                <h2 className="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-2">
                  <UserPlus className="w-4 h-4 text-[#00B53F]" />
                  <span>Add New Administrator</span>
                </h2>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                  Grant admin dashboard access to another Google account email.
                </p>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-gray-600 dark:text-gray-300 uppercase mb-1">
                  Admin Email *
                </label>
                <input
                  type="email"
                  required
                  placeholder="moderator@gmail.com"
                  value={newAdminEmail}
                  onChange={(e) => setNewAdminEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-xs text-gray-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#00B53F]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-gray-600 dark:text-gray-300 uppercase mb-1">
                  Role
                </label>
                <select
                  value={newAdminRole}
                  onChange={(e) => setNewAdminRole(e.target.value as 'moderator' | 'super_admin')}
                  className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-xs text-gray-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#00B53F]"
                >
                  <option value="moderator">Moderator (Monitor, Suspend, Reports)</option>
                  <option value="super_admin">Super Admin (Full Access + Add Admins)</option>
                </select>
              </div>

              <button
                type="submit"
                disabled={busyId === 'add-admin' || !newAdminEmail.trim()}
                className="w-full bg-[#00B53F] hover:bg-[#009b35] disabled:opacity-50 text-white py-2.5 rounded-xl text-xs font-bold transition"
              >
                {busyId === 'add-admin' ? 'Adding Admin...' : 'Add Admin Access'}
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-gray-100 dark:border-gray-800">
              <h2 className="text-sm font-bold text-gray-900 dark:text-white">
                Authorized Admins ({admins.length + 1})
              </h2>
            </div>

            <div className="divide-y divide-gray-100 dark:divide-gray-800">
              {/* Primary Super Admin (always protected) */}
              <div className="px-5 py-4 flex items-center justify-between gap-3 bg-emerald-50/40 dark:bg-emerald-950/20">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-full bg-[#00B53F] text-white font-bold flex items-center justify-center shrink-0">
                    D
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-gray-900 dark:text-white truncate">
                      {PRIMARY_ADMIN_EMAIL}
                    </p>
                    <p className="text-[11px] text-[#00B53F] font-semibold flex items-center gap-1">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>Primary Super Admin</span>
                    </p>
                  </div>
                </div>
                <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950 text-[#00B53F]">
                  Owner
                </span>
              </div>

              {admins
                .filter((a) => a.email.toLowerCase() !== PRIMARY_ADMIN_EMAIL)
                .map((a) => (
                  <div key={a.id} className="px-5 py-4 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-gray-900 dark:text-white truncate">
                        {a.email}
                      </p>
                      <p className="text-[11px] text-gray-500 dark:text-gray-400">
                        Role: <span className="font-semibold">{a.role === 'super_admin' ? 'Super Admin' : 'Moderator'}</span> • Added by {a.addedBy}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={busyId === a.id}
                        onClick={() => handleToggleAdminRole(a)}
                        className="px-2.5 py-1.5 rounded-lg bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-[11px] font-bold text-gray-700 dark:text-gray-200 transition"
                      >
                        {a.role === 'super_admin' ? 'Make Moderator' : 'Make Super Admin'}
                      </button>
                      <button
                        type="button"
                        disabled={busyId === a.id}
                        onClick={() => handleRemoveAdmin(a)}
                        className="text-red-500 hover:bg-red-50 dark:hover:bg-red-950/50 px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 transition"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Remove</span>
                      </button>
                    </div>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* DROPSHIP APPLICATIONS TAB */}
      {tab === 'dropship' && (
        <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 p-6 space-y-4 shadow-2xs">
          <div className="flex items-center justify-between pb-4 border-b border-gray-100 dark:border-gray-800">
            <div>
              <h2 className="text-base font-bold text-gray-900 dark:text-white flex items-center gap-2">
                <DollarSign className="w-5 h-5 text-[#00B53F]" />
                <span>Dropshipping Agent Applications ({dropshipApps.length})</span>
              </h2>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                Review ID pictures and NIN numbers submitted by users. Once approved, users unlock the Earn Money dropshipping dashboard.
              </p>
            </div>
          </div>

          {dropshipApps.length === 0 ? (
            <div className="py-12 text-center text-xs text-gray-500 dark:text-gray-400">
              No dropshipping applications submitted yet.
            </div>
          ) : (
            <div className="space-y-4">
              {dropshipApps.map((app) => (
                <div key={app.id} className="p-4 bg-gray-50 dark:bg-gray-800/50 rounded-xl border border-gray-200 dark:border-gray-700 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                  <div className="flex items-start gap-4">
                    {app.idImageUrl ? (
                      <img src={app.idImageUrl} alt="National ID" className="w-24 h-16 rounded-lg object-cover border border-gray-200 dark:border-gray-700 shrink-0 bg-gray-100" />
                    ) : (
                      <div className="w-24 h-16 rounded-lg bg-gray-200 dark:bg-gray-700 flex items-center justify-center text-xs text-gray-400 shrink-0">
                        No ID Photo
                      </div>
                    )}
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-sm font-bold text-gray-900 dark:text-white">
                          {app.userName} ({app.userEmail})
                        </h3>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase ${
                          app.status === 'approved' ? 'bg-emerald-100 dark:bg-emerald-950 text-[#00B53F]' : app.status === 'rejected' ? 'bg-red-100 dark:bg-red-950 text-red-600' : 'bg-amber-100 dark:bg-amber-950 text-amber-800'
                        }`}>
                          {app.status}
                        </span>
                      </div>
                      <p className="text-xs font-mono text-gray-700 dark:text-gray-300 mt-1">
                        NIN Number: <span className="font-bold text-[#00B53F]">{app.ninNumber}</span>
                      </p>
                      <p className="text-[11px] text-gray-400 mt-0.5">
                        Submitted: {new Date(app.createdAt).toLocaleString()}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {app.status !== 'approved' && (
                      <button
                        type="button"
                        disabled={busyId === app.id}
                        onClick={() => handleUpdateDropshipStatus(app.id, 'approved')}
                        className="bg-[#00B53F] hover:bg-[#009b35] text-white px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer"
                      >
                        Approve Agent
                      </button>
                    )}
                    {app.status !== 'rejected' && (
                      <button
                        type="button"
                        disabled={busyId === app.id}
                        onClick={() => handleUpdateDropshipStatus(app.id, 'rejected')}
                        className="bg-red-500 hover:bg-red-600 text-white px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer"
                      >
                        Reject
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Admin Full-Control Inline Listing Editor Modal */}
      {editingListing && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-xl">
            <div className="px-5 py-4 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Pencil className="w-4 h-4 text-[#00B53F]" />
                <h2 className="text-sm font-black text-gray-900 dark:text-white">
                  Admin Edit Listing
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setEditingListing(null)}
                className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveListingEdit} className="p-5 space-y-4">
              <div>
                <label className="block text-[11px] font-bold text-gray-600 dark:text-gray-300 uppercase mb-1">
                  Title
                </label>
                <input
                  type="text"
                  required
                  maxLength={150}
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full px-3 py-2 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-xs text-gray-900 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-gray-600 dark:text-gray-300 uppercase mb-1">
                    Price (UGX)
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={editPrice}
                    onChange={(e) => setEditPrice(e.target.value)}
                    className="w-full px-3 py-2 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-xs text-gray-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-600 dark:text-gray-300 uppercase mb-1">
                    Category
                  </label>
                  <select
                    value={editCategory}
                    onChange={(e) => setEditCategory(e.target.value as CategoryId)}
                    className="w-full px-3 py-2 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-xs text-gray-900 dark:text-white"
                  >
                    {CATEGORY_LIST.map((cat) => (
                      <option key={cat.id} value={cat.id}>{cat.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-600 dark:text-gray-300 uppercase mb-1">
                    Condition
                  </label>
                  <select
                    value={editCondition}
                    onChange={(e) => setEditCondition(e.target.value as Condition)}
                    className="w-full px-3 py-2 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-xs text-gray-900 dark:text-white"
                  >
                    <option value="New">New</option>
                    <option value="Used">Used</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-gray-600 dark:text-gray-300 uppercase mb-1">
                    Country
                  </label>
                  <select
                    value={editCountry}
                    onChange={(e) => {
                      const nextCountry = e.target.value;
                      setEditCountry(nextCountry);
                      const nextCities = getCitiesForCountry(nextCountry);
                      if (nextCities.length > 0) setEditDistrict(nextCities[0].name);
                    }}
                    className="w-full px-3 py-2 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-xs text-gray-900 dark:text-white"
                  >
                    {WORLD_COUNTRIES.map((c) => (
                      <option key={c.code} value={c.name}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-600 dark:text-gray-300 uppercase mb-1">
                    City / District
                  </label>
                  <input
                    type="text"
                    required
                    value={editDistrict}
                    onChange={(e) => setEditDistrict(e.target.value)}
                    className="w-full px-3 py-2 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-xs text-gray-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-600 dark:text-gray-300 uppercase mb-1">
                    Status
                  </label>
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as 'active' | 'pending' | 'suspended')}
                    className="w-full px-3 py-2 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-xs text-gray-900 dark:text-white"
                  >
                    <option value="active">Active (Live)</option>
                    <option value="pending">Pending Review (2h Queue)</option>
                    <option value="suspended">Suspended</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-gray-600 dark:text-gray-300 uppercase mb-1">
                    Seller Name
                  </label>
                  <input
                    type="text"
                    required
                    value={editSellerName}
                    onChange={(e) => setEditSellerName(e.target.value)}
                    className="w-full px-3 py-2 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-xs text-gray-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-600 dark:text-gray-300 uppercase mb-1">
                    Primary Phone
                  </label>
                  <input
                    type="tel"
                    required
                    value={editSellerPhone}
                    onChange={(e) => setEditSellerPhone(e.target.value)}
                    className="w-full px-3 py-2 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-xs text-gray-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-600 dark:text-gray-300 uppercase mb-1">
                    Alt / WhatsApp Phone
                  </label>
                  <input
                    type="tel"
                    value={editSellerWhatsapp}
                    onChange={(e) => setEditSellerWhatsapp(e.target.value)}
                    className="w-full px-3 py-2 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-xs text-gray-900 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-gray-600 dark:text-gray-300 uppercase mb-1">
                  Description
                </label>
                <textarea
                  rows={3}
                  required
                  maxLength={1000}
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  className="w-full px-3 py-2 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-xs text-gray-900 dark:text-white"
                />
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-semibold text-gray-700 dark:text-gray-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editIsTopAd}
                  onChange={(e) => setEditIsTopAd(e.target.checked)}
                  className="w-4 h-4 accent-[#00B53F]"
                />
                <span>Feature as Top Ad</span>
              </label>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100 dark:border-gray-800">
                <button
                  type="button"
                  onClick={() => setEditingListing(null)}
                  className="px-4 py-2 rounded-xl bg-gray-100 dark:bg-gray-800 text-xs font-bold text-gray-700 dark:text-gray-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busyId === editingListing.id}
                  className="px-5 py-2 rounded-xl bg-[#00B53F] hover:bg-[#009b35] text-white text-xs font-bold transition"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
