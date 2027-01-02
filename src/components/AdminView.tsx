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
  Plus,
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
  BarChart3,
  DollarSign,
  Maximize2,
  Bike,
  MapPin,
  IdCard,
  UserCheck,
  Image as ImageIcon,
  Download,
  ExternalLink,
} from 'lucide-react';
import {
  AdReport,
  AdminUser,
  CategoryId,
  Condition,
  Listing,
  SuspendedSeller,
  DropshippingApplication,
  RiderProfile,
  RiderVehicleType,
  RiderVerificationStatus,
  RiderBeacon,
} from '../types';
import { ConfirmDialog } from './ConfirmDialog';
import { AdminHomeBannersPanel } from './AdminHomeBannersPanel';
import { AdminLiveChatPanel } from './AdminLiveChatPanel';
import { DeliveryMap } from './DeliveryMap';
import { WORLD_COUNTRIES, getCitiesForCountry, getCityCoords } from '../data/locations';
import { CATEGORY_LIST } from '../data/categories';
import { formatUGX } from '../utils/format';
import {
  formatRemainingReviewTime,
  isListingLive,
  isListingPendingReview,
} from '../utils/listingStatus';
import { db, handleFirestoreError, OperationType } from '../firebase';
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
} from '../firebase';

interface AdminViewProps {
  isAdmin: boolean;
  userUid?: string | null;
  userEmail: string | null;
  allListings: Listing[];
  suspendedSellers: SuspendedSeller[];
  autoApproveListings: boolean;
  onToggleAutoApprove: (enabled: boolean) => Promise<void>;
  onApproveAllPending: () => Promise<void>;
  officialApkUrl?: string;
  onSaveApkUrl?: (url: string) => Promise<void>;
  onBack: () => void;
  onOpenAuth: () => void;
  onOpenSell: () => void;
  onSelectListing: (listing: Listing) => void;
  onAdminUpdateListing: (updated: Listing) => void;
  onAdminDeleteListing: (id: string) => void;
  onSyncFirestoreListings?: (liveListings: Listing[]) => void;
  onShowToast: (msg: string) => void;
}

type AdminTab = 'monitor' | 'live_chat' | 'banners' | 'listings' | 'reports' | 'sellers' | 'dropship' | 'riders' | 'admins';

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

const INPUT_CLASS =
  'w-full px-3.5 py-2.5 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-xs text-zinc-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00B53F]/25 focus:border-[#00B53F] transition';

export const AdminView: React.FC<AdminViewProps> = ({
  isAdmin,
  userUid = null,
  userEmail,
  allListings,
  suspendedSellers,
  autoApproveListings,
  onToggleAutoApprove,
  onApproveAllPending,
  officialApkUrl = '',
  onSaveApkUrl,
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
  const [apkLinkDraft, setApkLinkDraft] = useState<string>(officialApkUrl);
  const [isSavingApk, setIsSavingApk] = useState<boolean>(false);
  const [liveListings, setLiveListings] = useState<Listing[]>([]);
  const [liveSuspendedSellers, setLiveSuspendedSellers] = useState<SuspendedSeller[]>(suspendedSellers);
  const [liveAutoApprove, setLiveAutoApprove] = useState<boolean>(autoApproveListings);
  const [reports, setReports] = useState<AdReport[]>([]);

  useEffect(() => {
    setApkLinkDraft(officialApkUrl);
  }, [officialApkUrl]);

  const handleSaveApkClick = async () => {
    if (!onSaveApkUrl) return;
    const trimmed = apkLinkDraft.trim();
    if (trimmed && !/^https:\/\/\S+/i.test(trimmed)) {
      onShowToast('Please paste a valid https:// GitHub APK download link.');
      return;
    }
    setIsSavingApk(true);
    try {
      await onSaveApkUrl(trimmed);
    } finally {
      setIsSavingApk(false);
    }
  };
  const [admins, setAdmins] = useState<AdminUser[]>([]);
  const [dropshipApps, setDropshipApps] = useState<DropshippingApplication[]>([]);
  const [riders, setRiders] = useState<RiderProfile[]>([]);
  const [liveBeacons, setLiveBeacons] = useState<RiderBeacon[]>([]);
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
    riders: number | null;
  }>({
    listings: null,
    chats: null,
    calls: null,
    openReports: null,
    suspendedSellers: null,
    admins: null,
    dropship: null,
    riders: null,
  });
  const [firestoreStatus, setFirestoreStatus] = useState<'connecting' | 'live' | 'error'>('connecting');
  const [firestoreErrorMsg, setFirestoreErrorMsg] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isUpdatingAutoPass, setIsUpdatingAutoPass] = useState(false);
  const [adminConfirm, setAdminConfirm] = useState<{
    title: string;
    description: string;
    itemLabel?: string;
    confirmText: string;
    onConfirm: () => Promise<void>;
  } | null>(null);
  const [adminConfirmBusy, setAdminConfirmBusy] = useState(false);

  // Filters & forms
  const [listingSearch, setListingSearch] = useState('');
  const [listingCountryFilter, setListingCountryFilter] = useState<string>('All Countries');
  const [listingStatusFilter, setListingStatusFilter] = useState<'all' | 'pending' | 'active' | 'suspended'>('all');
  const [dropshipFilter, setDropshipFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [riderFilter, setRiderFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [previewIdImage, setPreviewIdImage] = useState<{ url: string; name: string; nin: string } | null>(null);
  const [inspectRider, setInspectRider] = useState<RiderProfile | null>(null);
  const [riderRejectTarget, setRiderRejectTarget] = useState<RiderProfile | null>(null);
  const [riderRejectReason, setRiderRejectReason] = useState(
    'ID or passport photo is blurry or incomplete. Retake crisp front ID, back ID, and passport photos.'
  );
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminRole, setNewAdminRole] = useState<'moderator' | 'super_admin'>('moderator');
  const [suspendTargetName, setSuspendTargetName] = useState('');
  const [suspendTargetPhone, setSuspendTargetPhone] = useState('');
  const [suspendReason, setSuspendReason] = useState('Violation of Ozara Express safety guidelines');
  const [busyId, setBusyId] = useState<string | null>(null);

  // Admin chat inspector
  const [inspectedChatId, setInspectedChatId] = useState<string | null>(null);
  const [inspectedMessages, setInspectedMessages] = useState<
    { id: string; senderName: string; text: string; createdAt: number }[]
  >([]);

  // Admin inline listing editor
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
        ridersCountSnap,
      ] = await Promise.all([
        getCountFromServer(collection(db, 'listings')).catch(() => null),
        getCountFromServer(collection(db, 'chats')).catch(() => null),
        getCountFromServer(collection(db, 'calls')).catch(() => null),
        getCountFromServer(query(collection(db, 'reports'), where('status', '==', 'open'))).catch(() => null),
        getCountFromServer(collection(db, 'suspendedSellers')).catch(() => null),
        getCountFromServer(collection(db, 'admins')).catch(() => null),
        getCountFromServer(collection(db, 'dropshippingApplications')).catch(() => null),
        getCountFromServer(collection(db, 'riders')).catch(() => null),
      ]);

      setServerCounts({
        listings: listingsCountSnap ? listingsCountSnap.data().count : null,
        chats: chatsCountSnap ? chatsCountSnap.data().count : null,
        calls: callsCountSnap ? callsCountSnap.data().count : null,
        openReports: openReportsCountSnap ? openReportsCountSnap.data().count : null,
        suspendedSellers: suspendedCountSnap ? suspendedCountSnap.data().count : null,
        admins: adminsCountSnap ? adminsCountSnap.data().count : null,
        dropship: dropshipCountSnap ? dropshipCountSnap.data().count : null,
        riders: ridersCountSnap ? ridersCountSnap.data().count : null,
      });
      setLastSyncedAt(Date.now());
    } finally {
      setIsRefreshing(false);
    }
  }, [isAdmin]);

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
        setServerCounts((prev) => ({
          ...prev,
          listings: prev.listings === null ? docs.length : Math.max(prev.listings, docs.length),
        }));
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

    const unsubRiders = onSnapshot(
      query(collection(db, 'riders'), limit(50)),
      (snap) => {
        const list: RiderProfile[] = [];
        snap.forEach((d) => {
          const data = d.data();
          const verificationStatus: RiderVerificationStatus =
            data.verificationStatus === 'approved' || data.verificationStatus === 'rejected'
              ? data.verificationStatus
              : 'pending';
          list.push({
            id: d.id,
            userId: data.userId || d.id,
            fullName: data.fullName || 'Rider',
            phoneNumber: data.phoneNumber || '',
            secondaryPhone: typeof data.secondaryPhone === 'string' ? data.secondaryPhone : '',
            ninNumber: typeof data.ninNumber === 'string' ? data.ninNumber : '',
            vehicleType: (data.vehicleType || 'Boda Boda') as RiderVehicleType,
            plateNumber: data.plateNumber || '',
            idFrontUrl: typeof data.idFrontUrl === 'string' ? data.idFrontUrl : '',
            idBackUrl: typeof data.idBackUrl === 'string' ? data.idBackUrl : '',
            passportPhotoUrl: typeof data.passportPhotoUrl === 'string' ? data.passportPhotoUrl : '',
            verificationStatus,
            rejectionReason: typeof data.rejectionReason === 'string' ? data.rejectionReason : undefined,
            reviewedBy: typeof data.reviewedBy === 'string' ? data.reviewedBy : undefined,
            reviewedAt: typeof data.reviewedAt === 'number' ? data.reviewedAt : undefined,
            isAvailable: Boolean(data.isAvailable),
            currentLat: typeof data.currentLat === 'number' ? data.currentLat : undefined,
            currentLng: typeof data.currentLng === 'number' ? data.currentLng : undefined,
            lastGpsAt: typeof data.lastGpsAt === 'number' ? data.lastGpsAt : undefined,
            completedDeliveries: typeof data.completedDeliveries === 'number' ? data.completedDeliveries : 0,
            totalEarned: typeof data.totalEarned === 'number' ? data.totalEarned : 0,
            createdAt: typeof data.createdAt === 'number' ? data.createdAt : 0,
            updatedAt: typeof data.updatedAt === 'number' ? data.updatedAt : 0,
          });
        });
        list.sort((a, b) => {
          const rank = (s: RiderVerificationStatus) => (s === 'pending' ? 0 : s === 'rejected' ? 1 : 2);
          if (rank(a.verificationStatus) !== rank(b.verificationStatus)) {
            return rank(a.verificationStatus) - rank(b.verificationStatus);
          }
          return (b.updatedAt || b.createdAt) - (a.updatedAt || a.createdAt);
        });
        setRiders(list);
        markSynced();
      },
      () => {}
    );

    const unsubBeacons = onSnapshot(
      query(collection(db, 'rider_beacons'), where('isOnline', '==', true), limit(100)),
      (snap) => {
        const list: RiderBeacon[] = snap.docs.map((d) => {
          const data = d.data() as Record<string, unknown>;
          return {
            id: d.id,
            riderId: String(data.riderId || d.id),
            name: String(data.name || 'Rider'),
            vehicleType: (data.vehicleType as RiderVehicleType) || 'Boda Boda',
            plateNumber: typeof data.plateNumber === 'string' ? data.plateNumber : undefined,
            lat: Number(data.lat) || 0.3136,
            lng: Number(data.lng) || 32.5811,
            isOnline: Boolean(data.isOnline),
            updatedAt: Number(data.updatedAt) || Date.now(),
          };
        });
        setLiveBeacons(list);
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
      unsubRiders();
      unsubBeacons();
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

  const effectiveSuspendedSellers =
    liveSuspendedSellers.length > 0 ? liveSuspendedSellers : suspendedSellers;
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

  const filteredDropshipApps = useMemo(() => {
    if (dropshipFilter === 'all') return dropshipApps;
    return dropshipApps.filter((a) => a.status === dropshipFilter);
  }, [dropshipApps, dropshipFilter]);

  const pendingRidersCount = useMemo(
    () => riders.filter((r) => r.verificationStatus === 'pending').length,
    [riders]
  );

  const filteredRiders = useMemo(() => {
    if (riderFilter === 'all') return riders;
    return riders.filter((r) => r.verificationStatus === riderFilter);
  }, [riders, riderFilter]);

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
      <div className="max-w-md mx-auto px-4 py-12 animate-fade-in">
        <button
          type="button"
          onClick={onBack}
          className="mb-5 inline-flex items-center gap-2 text-xs font-semibold text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white transition cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back</span>
        </button>

        <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-8 text-center">
          <div className="w-12 h-12 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto mb-4">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h1 className="font-display text-lg font-bold text-zinc-950 dark:text-white">
            Admin access required
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed mt-2 mb-6">
            Restricted to authorized Ozara Express administrators.
            {userEmail ? ` Signed in as ${userEmail}.` : ''}
          </p>
          <button
            type="button"
            onClick={onOpenAuth}
            className="w-full bg-[#00B53F] hover:bg-[#009b35] text-white px-5 py-2.5 rounded-xl text-xs font-semibold transition cursor-pointer"
          >
            Sign in with admin account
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

  const handleDeleteListing = (id: string) => {
    const item = allListings.find((l) => l.id === id);
    setAdminConfirm({
      title: 'Delete this listing?',
      description: 'This ad will be permanently removed from the marketplace. This cannot be undone.',
      itemLabel: item?.title,
      confirmText: 'Delete Listing',
      onConfirm: async () => {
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
      },
    });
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

  const handleVerifyRider = async (
    rider: RiderProfile,
    status: 'approved' | 'rejected',
    reason = ''
  ) => {
    setBusyId(rider.id);
    const now = Date.now();
    const cleanReason =
      status === 'rejected'
        ? (reason.trim() || 'Paused by administrator').slice(0, 300)
        : '';
    try {
      if (status === 'approved') {
        await updateDoc(doc(db, 'riders', rider.id), {
          verificationStatus: 'approved',
          rejectionReason: '',
          reviewedBy: userEmail || PRIMARY_ADMIN_EMAIL,
          reviewedAt: now,
          updatedAt: now,
        });
      } else {
        await updateDoc(doc(db, 'riders', rider.id), {
          verificationStatus: 'rejected',
          rejectionReason: cleanReason,
          reviewedBy: userEmail || PRIMARY_ADMIN_EMAIL,
          reviewedAt: now,
          isAvailable: false,
          updatedAt: now,
        });
        await deleteDoc(doc(db, 'rider_beacons', rider.id)).catch(() => {});
      }

      setInspectRider((curr) =>
        curr && curr.id === rider.id
          ? {
              ...curr,
              verificationStatus: status,
              rejectionReason: cleanReason,
              reviewedBy: userEmail || PRIMARY_ADMIN_EMAIL,
              reviewedAt: now,
              isAvailable: status === 'approved' ? curr.isAvailable : false,
            }
          : curr
      );
      setRiderRejectTarget(null);
      onShowToast(
        status === 'approved'
          ? `Approved rider: ${rider.fullName}`
          : `Rejected & grounded: ${rider.fullName}`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `riders/${rider.id}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleRemoveRider = (rider: RiderProfile) => {
    setAdminConfirm({
      title: 'Remove rider record?',
      description: 'This permanently deletes the rider profile and live tracking beacon.',
      itemLabel: rider.fullName,
      confirmText: 'Remove Rider',
      onConfirm: async () => {
        setBusyId(rider.id);
        try {
          await deleteDoc(doc(db, 'riders', rider.id));
          await deleteDoc(doc(db, 'rider_beacons', rider.id)).catch(() => {});
          setInspectRider((curr) => (curr?.id === rider.id ? null : curr));
          onShowToast(`Removed rider record: ${rider.fullName}`);
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, `riders/${rider.id}`);
        } finally {
          setBusyId(null);
        }
      },
    });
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

  const handleDeleteReport = (id: string) => {
    setAdminConfirm({
      title: 'Delete this report?',
      description: 'This report will be permanently removed from your queue.',
      confirmText: 'Delete Report',
      onConfirm: async () => {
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
      },
    });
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
      onShowToast(
        `Updated ${admin.email} to ${nextRole === 'super_admin' ? 'Super Admin' : 'Moderator'}`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `admins/${admin.id}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleRemoveAdmin = (admin: AdminUser) => {
    if (admin.email.toLowerCase() === PRIMARY_ADMIN_EMAIL) return;
    setAdminConfirm({
      title: 'Remove administrator?',
      description: 'This user will immediately lose access to the Admin Console.',
      itemLabel: admin.email,
      confirmText: 'Remove Admin',
      onConfirm: async () => {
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
      },
    });
  };

  const handleDeleteChat = (chatId: string) => {
    setAdminConfirm({
      title: 'Remove chat thread?',
      description: 'This conversation will be permanently deleted.',
      confirmText: 'Delete Chat',
      onConfirm: async () => {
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
      },
    });
  };

  const handleEndOrDeleteCall = (callId: string) => {
    setAdminConfirm({
      title: 'Remove call record?',
      description: 'This call log will be permanently removed.',
      confirmText: 'Remove Log',
      onConfirm: async () => {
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
      },
    });
  };

  const navItems: {
    id: AdminTab;
    label: string;
    icon: React.ReactNode;
    count?: number;
    alert?: boolean;
  }[] = [
    { id: 'monitor', label: 'Overview', icon: <Activity className="w-4 h-4" /> },
    { id: 'live_chat', label: 'Live Chat', icon: <MessageSquare className="w-4 h-4" /> },
    { id: 'banners', label: 'Home Banner', icon: <ImageIcon className="w-4 h-4" /> },
    {
      id: 'listings',
      label: 'Listings',
      icon: <Package className="w-4 h-4" />,
      count: pendingListings.length > 0 ? pendingListings.length : (serverCounts.listings ?? effectiveListings.length),
      alert: pendingListings.length > 0,
    },
    {
      id: 'reports',
      label: 'Reports',
      icon: <Flag className="w-4 h-4" />,
      count: serverCounts.openReports ?? openReportsCount,
      alert: (serverCounts.openReports ?? openReportsCount) > 0,
    },
    {
      id: 'sellers',
      label: 'Sellers',
      icon: <Users className="w-4 h-4" />,
      count: effectiveSuspendedSellers.length > 0 ? effectiveSuspendedSellers.length : undefined,
    },
    {
      id: 'dropship',
      label: 'Dropship',
      icon: <DollarSign className="w-4 h-4" />,
      count: pendingDropshipCount > 0 ? pendingDropshipCount : (serverCounts.dropship ?? dropshipApps.length),
      alert: pendingDropshipCount > 0,
    },
    {
      id: 'riders',
      label: 'Riders',
      icon: <Bike className="w-4 h-4" />,
      count: liveBeacons.length > 0 ? liveBeacons.length : (serverCounts.riders ?? riders.length),
    },
    {
      id: 'admins',
      label: 'Admins',
      icon: <UserPlus className="w-4 h-4" />,
      count: (serverCounts.admins ?? admins.length) + 1,
    },
  ];

  const activeNavMeta = navItems.find((n) => n.id === tab);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7 animate-fade-in">
      {/* Top Bar */}
      <header className="flex flex-wrap items-center justify-between gap-3 pb-5 border-b border-zinc-200 dark:border-zinc-800">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="w-9 h-9 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300 hover:border-zinc-400 dark:hover:border-zinc-600 hover:text-zinc-950 dark:hover:text-white flex items-center justify-center transition shrink-0 cursor-pointer"
            title="Back"
            aria-label="Back to marketplace"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="font-display text-lg sm:text-xl font-bold tracking-tight text-zinc-950 dark:text-white truncate">
                Admin Console
              </h1>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-zinc-500 dark:text-zinc-400 shrink-0">
                <span
                  className={`w-2 h-2 rounded-full ${
                    firestoreStatus === 'live'
                      ? 'bg-[#00B53F]'
                      : firestoreStatus === 'error'
                      ? 'bg-red-500'
                      : 'bg-amber-500'
                  }`}
                />
                <span className="hidden sm:inline">
                  {firestoreStatus === 'live'
                    ? 'Live'
                    : firestoreStatus === 'error'
                    ? 'Error'
                    : 'Syncing'}
                </span>
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-zinc-500 dark:text-zinc-400">
              <span className="truncate">{userEmail}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {activeNavMeta?.label}
              </span>
              {lastSyncedAt && (
                <>
                  <span aria-hidden="true" className="hidden sm:inline">·</span>
                  <span className="hidden sm:inline font-mono tabular-nums">
                    {new Date(lastSyncedAt).toLocaleTimeString()}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={isRefreshing}
            onClick={refreshServerCounts}
            className="h-9 px-3 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700 text-zinc-700 dark:text-zinc-200 text-xs font-semibold inline-flex items-center gap-1.5 transition disabled:opacity-50 cursor-pointer whitespace-nowrap"
            title="Refresh server counts"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-[#00B53F]' : ''}`} />
            <span className="hidden sm:inline">Sync</span>
          </button>

          <button
            type="button"
            onClick={onOpenSell}
            className="h-9 px-3.5 rounded-xl bg-[#00B53F] hover:bg-[#009b35] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Post Ad</span>
          </button>
        </div>
      </header>

      {firestoreErrorMsg && (
        <div className="mt-4 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-xl px-4 py-2.5 text-xs text-red-700 dark:text-red-300">
          {firestoreErrorMsg}
        </div>
      )}

      {/* Mobile Underline Navigation */}
      <nav
        aria-label="Admin sections"
        className="lg:hidden flex items-center gap-5 overflow-x-auto border-b border-zinc-200 dark:border-zinc-800 mt-2 -mx-1 px-1"
      >
        {navItems.map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`py-3 border-b-2 text-xs font-semibold whitespace-nowrap inline-flex items-center gap-1.5 transition cursor-pointer ${
                active
                  ? 'border-[#00B53F] text-zinc-950 dark:text-white'
                  : 'border-transparent text-zinc-500 dark:text-zinc-400'
              }`}
            >
              <span>{item.label}</span>
              {typeof item.count === 'number' && (
                <span
                  className={`font-mono tabular-nums text-[11px] ${
                    item.alert
                      ? 'text-amber-600 dark:text-amber-400 font-bold'
                      : 'text-zinc-400'
                  }`}
                >
                  {item.count}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Main Workspace with Desktop Sidebar */}
      <div className="mt-6 flex flex-col lg:flex-row gap-6 items-start">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:flex w-56 shrink-0 flex-col gap-5 sticky top-20">
          <nav
            aria-label="Admin sidebar"
            className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-2 space-y-0.5"
          >
            {navItems.map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`w-full px-3 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-between gap-2 transition cursor-pointer ${
                    active
                      ? 'bg-emerald-50 dark:bg-emerald-950/50 text-[#00B53F]'
                      : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-50 dark:hover:bg-zinc-800/60 hover:text-zinc-950 dark:hover:text-white'
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5">
                    {item.icon}
                    <span>{item.label}</span>
                  </span>
                  {typeof item.count === 'number' && (
                    <span
                      className={`font-mono tabular-nums text-[11px] ${
                        active
                          ? 'text-[#00B53F] font-bold'
                          : item.alert
                          ? 'text-amber-600 dark:text-amber-400 font-bold'
                          : 'text-zinc-400'
                      }`}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Compact Auto-Pass Card in Sidebar */}
          <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-zinc-950 dark:text-white">
                {liveAutoApprove ? (
                  <Zap className="w-3.5 h-3.5 text-[#00B53F]" />
                ) : (
                  <Clock className="w-3.5 h-3.5 text-amber-500" />
                )}
                <span>Auto-Pass</span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={liveAutoApprove}
                aria-label="Toggle auto-pass mode"
                disabled={isUpdatingAutoPass}
                onClick={handleAutoPassToggleClick}
                className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 disabled:opacity-50 ${
                  liveAutoApprove ? 'bg-[#00B53F]' : 'bg-zinc-300 dark:bg-zinc-700'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition duration-200 ${
                    liveAutoApprove ? 'translate-x-4' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 leading-relaxed">
              {liveAutoApprove
                ? 'New ads publish instantly.'
                : '2-hour review queue active.'}
            </p>
            {pendingListings.length > 0 && (
              <button
                type="button"
                disabled={isUpdatingAutoPass}
                onClick={handleApproveAllClick}
                className="w-full py-2 px-3 rounded-lg bg-[#00B53F] hover:bg-[#009b35] text-white text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 transition disabled:opacity-50 cursor-pointer"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span>Approve all ({pendingListings.length})</span>
              </button>
            )}
          </div>

          {/* Database Meta */}
          <div className="px-2 space-y-1 text-[11px] text-zinc-400">
            <div className="font-medium flex items-center gap-1.5">
              <Shield className="w-3 h-3 text-[#00B53F]" />
              <span>Supabase Connected</span>
            </div>
            <div className="font-mono text-[10px] truncate" title="https://qmhriazoyrqvlchwwiru.supabase.co">
              Supabase RDBMS
            </div>
          </div>
        </aside>

        {/* Main Content Viewport */}
        <main className="flex-1 min-w-0 w-full space-y-5">
          {/* Mobile Auto-Pass Strip */}
          <div className="lg:hidden bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              {liveAutoApprove ? (
                <Zap className="w-4 h-4 text-[#00B53F] shrink-0" />
              ) : (
                <Clock className="w-4 h-4 text-amber-500 shrink-0" />
              )}
              <div className="text-xs">
                <span className="font-semibold text-zinc-950 dark:text-white">
                  {liveAutoApprove ? 'Auto-Pass On' : '2h Review Queue'}
                </span>
                {pendingListings.length > 0 && (
                  <span className="text-amber-600 dark:text-amber-400 font-mono tabular-nums ml-2">
                    {pendingListings.length} pending
                  </span>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {pendingListings.length > 0 && (
                <button
                  type="button"
                  disabled={isUpdatingAutoPass}
                  onClick={handleApproveAllClick}
                  className="px-2.5 py-1.5 rounded-lg bg-[#00B53F] text-white text-[11px] font-semibold cursor-pointer"
                >
                  Approve all
                </button>
              )}
              <button
                type="button"
                role="switch"
                aria-checked={liveAutoApprove}
                disabled={isUpdatingAutoPass}
                onClick={handleAutoPassToggleClick}
                className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ${
                  liveAutoApprove ? 'bg-[#00B53F]' : 'bg-zinc-300 dark:bg-zinc-700'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition duration-200 ${
                    liveAutoApprove ? 'translate-x-4' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </div>

          {/* OVERVIEW TAB */}
          {tab === 'monitor' && (
            <div className="space-y-5">
              {/* Primary 4-Column KPI Grid */}
              <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
                <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-4 sm:p-5">
                  <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                    Total Ads
                  </div>
                  <div className="mt-1.5 font-mono tabular-nums text-2xl sm:text-3xl font-bold text-zinc-950 dark:text-white">
                    {serverCounts.listings ?? liveListings.length}
                  </div>
                  <div className="mt-1 text-[11px] text-[#00B53F] font-mono tabular-nums">
                    {activeListingsCount} live
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setTab('listings');
                    setListingStatusFilter('pending');
                  }}
                  className={`text-left rounded-2xl border p-4 sm:p-5 transition cursor-pointer ${
                    pendingListings.length > 0
                      ? 'bg-amber-50/50 dark:bg-amber-950/20 border-amber-300 dark:border-amber-800 hover:border-amber-400'
                      : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700'
                  }`}
                >
                  <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                    Pending Review
                  </div>
                  <div
                    className={`mt-1.5 font-mono tabular-nums text-2xl sm:text-3xl font-bold ${
                      pendingListings.length > 0
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-zinc-950 dark:text-white'
                    }`}
                  >
                    {pendingListings.length}
                  </div>
                  <div className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400">
                    2-hour queue
                  </div>
                </button>

                <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-4 sm:p-5">
                  <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                    Total Views
                  </div>
                  <div className="mt-1.5 font-mono tabular-nums text-2xl sm:text-3xl font-bold text-zinc-950 dark:text-white">
                    {totalViewsCount.toLocaleString()}
                  </div>
                  <div className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400">
                    Across listings
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setTab('reports')}
                  className="text-left bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700 p-4 sm:p-5 transition cursor-pointer"
                >
                  <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                    Open Reports
                  </div>
                  <div
                    className={`mt-1.5 font-mono tabular-nums text-2xl sm:text-3xl font-bold ${
                      (serverCounts.openReports ?? openReportsCount) > 0
                        ? 'text-red-600 dark:text-red-400'
                        : 'text-zinc-950 dark:text-white'
                    }`}
                  >
                    {serverCounts.openReports ?? openReportsCount}
                  </div>
                  <div className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400 font-mono tabular-nums">
                    {reports.length} total
                  </div>
                </button>
              </div>

              {/* Official Android APK (GitHub Link) Manager */}
              {onSaveApkUrl && (
                <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-4 sm:p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="w-9 h-9 rounded-xl bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 flex items-center justify-center shrink-0">
                        <Download className="w-4 h-4" />
                      </span>
                      <div>
                        <h3 className="text-sm font-bold text-zinc-950 dark:text-white">
                          Official Android APK (GitHub Link)
                        </h3>
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                          Paste the GitHub release or direct .apk link so users can download Ozara Express from Account → Get App.
                        </p>
                      </div>
                    </div>
                    {officialApkUrl && (
                      <a
                        href={officialApkUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F6FFF] hover:underline"
                      >
                        <span>Test Link</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="url"
                      value={apkLinkDraft}
                      onChange={(e) => setApkLinkDraft(e.target.value)}
                      placeholder="https://github.com/your-org/ozara-express/releases/download/v1.0/ozara.apk"
                      className={INPUT_CLASS}
                    />
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={isSavingApk}
                        onClick={handleSaveApkClick}
                        className="px-4 py-2.5 rounded-xl bg-[#00B53F] hover:bg-[#009b35] text-white text-xs font-bold transition disabled:opacity-60 cursor-pointer whitespace-nowrap"
                      >
                        {isSavingApk ? 'Saving...' : 'Save APK Link'}
                      </button>
                      {officialApkUrl && (
                        <button
                          type="button"
                          disabled={isSavingApk}
                          onClick={async () => {
                            setApkLinkDraft('');
                            setIsSavingApk(true);
                            try {
                              await onSaveApkUrl('');
                            } finally {
                              setIsSavingApk(false);
                            }
                          }}
                          className="px-3 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 text-xs font-semibold text-zinc-600 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition cursor-pointer"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Secondary Operational Strip */}
              <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-zinc-100 dark:divide-zinc-800 overflow-hidden">
                <div className="px-4 py-3 flex items-center justify-between gap-2">
                  <span className="text-xs text-zinc-500 dark:text-zinc-400">Chats</span>
                  <span className="font-mono tabular-nums text-sm font-bold text-zinc-950 dark:text-white">
                    {serverCounts.chats ?? chats.length}
                  </span>
                </div>
                <div className="px-4 py-3 flex items-center justify-between gap-2 border-l border-zinc-100 dark:border-zinc-800 sm:border-l-0">
                  <span className="text-xs text-zinc-500 dark:text-zinc-400">Calls</span>
                  <span className="font-mono tabular-nums text-sm font-bold text-zinc-950 dark:text-white">
                    {serverCounts.calls ?? calls.length}
                    {ringingCallsCount > 0 && (
                      <span className="text-[#00B53F] text-[11px] ml-1.5">
                        ({ringingCallsCount} live)
                      </span>
                    )}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setTab('dropship')}
                  className="px-4 py-3 flex items-center justify-between gap-2 hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition cursor-pointer"
                >
                  <span className="text-xs text-zinc-500 dark:text-zinc-400">Dropship Pending</span>
                  <span
                    className={`font-mono tabular-nums text-sm font-bold ${
                      pendingDropshipCount > 0
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-zinc-950 dark:text-white'
                    }`}
                  >
                    {pendingDropshipCount}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setTab('sellers')}
                  className="px-4 py-3 flex items-center justify-between gap-2 border-l border-zinc-100 dark:border-zinc-800 sm:border-l-0 hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition cursor-pointer"
                >
                  <span className="text-xs text-zinc-500 dark:text-zinc-400">Suspended</span>
                  <span className="font-mono tabular-nums text-sm font-bold text-zinc-950 dark:text-white">
                    {serverCounts.suspendedSellers ?? effectiveSuspendedSellers.length}
                  </span>
                </button>
              </div>

              {/* Collections & Category Distribution */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
                <div className="xl:col-span-5 bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 overflow-hidden">
                  <div className="px-5 py-3.5 border-b border-zinc-100 dark:border-zinc-800 flex items-center justify-between">
                    <h2 className="font-display text-sm font-bold text-zinc-950 dark:text-white inline-flex items-center gap-2">
                      <Database className="w-4 h-4 text-[#00B53F]" />
                      <span>Collections</span>
                    </h2>
                    <span className="text-[11px] font-mono text-zinc-400">realtime</span>
                  </div>
                  <div className="divide-y divide-zinc-100 dark:divide-zinc-800 text-xs">
                    {[
                      {
                        path: '/listings',
                        count: serverCounts.listings ?? liveListings.length,
                        detail: `${activeListingsCount} live · ${pendingListings.length} pending · ${suspendedListingsCount} susp.`,
                      },
                      {
                        path: '/dropshippingApplications',
                        count: serverCounts.dropship ?? dropshipApps.length,
                        detail: `${pendingDropshipCount} awaiting verification`,
                      },
                      {
                        path: '/chats',
                        count: serverCounts.chats ?? chats.length,
                        detail: `${chats.length} active threads`,
                      },
                      {
                        path: '/calls',
                        count: serverCounts.calls ?? calls.length,
                        detail: `${ringingCallsCount} ringing`,
                      },
                      {
                        path: '/reports',
                        count: reports.length,
                        detail: `${openReportsCount} open`,
                      },
                      {
                        path: '/suspendedSellers',
                        count: serverCounts.suspendedSellers ?? effectiveSuspendedSellers.length,
                        detail: 'Restricted accounts',
                      },
                      {
                        path: '/admins',
                        count: (serverCounts.admins ?? admins.length) + 1,
                        detail: 'Authorized staff',
                      },
                    ].map((row) => (
                      <div key={row.path} className="px-5 py-3 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="font-mono font-semibold text-zinc-900 dark:text-white truncate">
                            {row.path}
                          </div>
                          <div className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                            {row.detail}
                          </div>
                        </div>
                        <div className="font-mono tabular-nums text-sm font-bold text-[#00B53F] shrink-0">
                          {row.count}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="xl:col-span-7 bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 overflow-hidden">
                  <div className="px-5 py-3.5 border-b border-zinc-100 dark:border-zinc-800 flex items-center justify-between">
                    <h2 className="font-display text-sm font-bold text-zinc-950 dark:text-white inline-flex items-center gap-2">
                      <BarChart3 className="w-4 h-4 text-[#00B53F]" />
                      <span>By Category</span>
                    </h2>
                    <span className="text-[11px] font-mono tabular-nums text-zinc-400">
                      {liveListings.length} ads
                    </span>
                  </div>
                  <div className="p-5 space-y-3.5">
                    {categoryBreakdown.length === 0 ? (
                      <div className="py-10 text-center space-y-3">
                        <p className="text-xs text-zinc-500 dark:text-zinc-400">
                          No listings yet in Firestore.
                        </p>
                        <button
                          type="button"
                          onClick={onOpenSell}
                          className="inline-flex items-center gap-1.5 bg-[#00B53F] hover:bg-[#009b35] text-white px-4 py-2 rounded-xl text-xs font-semibold transition cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Post first ad</span>
                        </button>
                      </div>
                    ) : (
                      categoryBreakdown.map((cat) => (
                        <div key={cat.id} className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs gap-2">
                            <span className="font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                              {cat.name}
                            </span>
                            <span className="font-mono tabular-nums text-[11px] text-zinc-500 dark:text-zinc-400 shrink-0">
                              {cat.count} · {cat.pct}% · {cat.views.toLocaleString()} views
                            </span>
                          </div>
                          <div className="h-1.5 bg-zinc-100 dark:bg-zinc-800 rounded-full overflow-hidden">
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

              {/* Chats & Calls Monitors */}
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
                <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 overflow-hidden">
                  <div className="px-5 py-3.5 border-b border-zinc-100 dark:border-zinc-800 flex items-center justify-between">
                    <h2 className="font-display text-sm font-bold text-zinc-950 dark:text-white inline-flex items-center gap-2">
                      <MessageSquare className="w-4 h-4 text-[#00B53F]" />
                      <span>Live Chats</span>
                    </h2>
                    <span className="text-[11px] font-mono tabular-nums text-zinc-400">
                      {chats.length}
                    </span>
                  </div>
                  <div className="divide-y divide-zinc-100 dark:divide-zinc-800 max-h-96 overflow-y-auto">
                    {chats.length === 0 ? (
                      <p className="p-8 text-xs text-center text-zinc-500 dark:text-zinc-400">
                        No active chats.
                      </p>
                    ) : (
                      chats.map((c) => {
                        const isInspecting = inspectedChatId === c.id;
                        return (
                          <div key={c.id} className="px-5 py-3 space-y-2">
                            <div className="flex items-center justify-between gap-3">
                              <div className="min-w-0">
                                <p className="text-xs font-semibold text-zinc-950 dark:text-white truncate">
                                  {c.listingTitle}
                                </p>
                                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                                  <span className="text-[#00B53F] font-medium">
                                    {c.buyerName} → {c.sellerName}
                                  </span>
                                  {c.updatedAt && ` · ${c.updatedAt}`}
                                </p>
                                {c.lastMessage && (
                                  <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                                    {c.lastMessage}
                                  </p>
                                )}
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => setInspectedChatId(isInspecting ? null : c.id)}
                                  className="px-2.5 py-1 rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-[11px] font-semibold text-zinc-700 dark:text-zinc-200 transition cursor-pointer"
                                >
                                  {isInspecting ? 'Hide' : 'Open'}
                                </button>
                                <button
                                  type="button"
                                  disabled={busyId === c.id}
                                  onClick={() => handleDeleteChat(c.id)}
                                  className="p-1.5 text-zinc-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg transition cursor-pointer"
                                  title="Delete thread"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>

                            {isInspecting && (
                              <div className="bg-zinc-50 dark:bg-zinc-950 rounded-xl p-3 border border-zinc-200 dark:border-zinc-800 space-y-1.5 max-h-44 overflow-y-auto">
                                {inspectedMessages.length === 0 ? (
                                  <p className="text-[11px] text-zinc-400">No messages.</p>
                                ) : (
                                  inspectedMessages.map((m) => (
                                    <div key={m.id} className="text-[11px] leading-snug">
                                      <span className="font-semibold text-zinc-900 dark:text-white">
                                        {m.senderName}:{' '}
                                      </span>
                                      <span className="text-zinc-600 dark:text-zinc-300">
                                        {m.text}
                                      </span>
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

                <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 overflow-hidden">
                  <div className="px-5 py-3.5 border-b border-zinc-100 dark:border-zinc-800 flex items-center justify-between">
                    <h2 className="font-display text-sm font-bold text-zinc-950 dark:text-white inline-flex items-center gap-2">
                      <PhoneCall className="w-4 h-4 text-[#00B53F]" />
                      <span>Call Logs</span>
                    </h2>
                    <span className="text-[11px] font-mono tabular-nums text-zinc-400">
                      {calls.length}
                    </span>
                  </div>
                  <div className="divide-y divide-zinc-100 dark:divide-zinc-800 max-h-96 overflow-y-auto">
                    {calls.length === 0 ? (
                      <p className="p-8 text-xs text-center text-zinc-500 dark:text-zinc-400">
                        No recent calls.
                      </p>
                    ) : (
                      calls.map((c) => (
                        <div key={c.id} className="px-5 py-3 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-zinc-950 dark:text-white truncate">
                              {c.listingTitle}
                            </p>
                            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                              <span>{c.callerName}</span>
                              <span aria-hidden="true"> · </span>
                              <span
                                className={
                                  c.status === 'ringing' ? 'text-[#00B53F] font-semibold' : ''
                                }
                              >
                                {c.status}
                              </span>
                            </p>
                          </div>
                          <button
                            type="button"
                            disabled={busyId === c.id}
                            onClick={() => handleEndOrDeleteCall(c.id)}
                            className="p-1.5 text-zinc-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg transition shrink-0 cursor-pointer"
                            title="Clear log"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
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
            <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 overflow-hidden">
              {/* Filter Toolbar */}
              <div className="p-4 border-b border-zinc-100 dark:border-zinc-800 flex flex-wrap items-center gap-3">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={listingSearch}
                    onChange={(e) => setListingSearch(e.target.value)}
                    placeholder="Search title, seller, or city..."
                    className="w-full pl-9 pr-3 py-2 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-xs text-zinc-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00B53F]/25 focus:border-[#00B53F] transition"
                  />
                </div>

                <select
                  value={listingCountryFilter}
                  onChange={(e) => setListingCountryFilter(e.target.value)}
                  aria-label="Filter listings by country"
                  className="px-3 py-2 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-xs font-medium text-zinc-800 dark:text-zinc-200 focus:outline-none focus:ring-2 focus:ring-[#00B53F]/25 focus:border-[#00B53F]"
                >
                  <option value="All Countries">All Countries</option>
                  {WORLD_COUNTRIES.map((c) => (
                    <option key={c.code} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>

                <div className="flex items-center gap-1 bg-zinc-100 dark:bg-zinc-800 p-1 rounded-xl overflow-x-auto">
                  {(
                    [
                      { id: 'all', label: `All (${effectiveListings.length})` },
                      { id: 'pending', label: `Pending (${pendingListings.length})` },
                      { id: 'active', label: `Live (${activeListingsCount})` },
                      { id: 'suspended', label: `Susp. (${suspendedListingsCount})` },
                    ] as const
                  ).map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setListingStatusFilter(s.id)}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold whitespace-nowrap transition cursor-pointer ${
                        listingStatusFilter === s.id
                          ? 'bg-white dark:bg-zinc-900 text-zinc-950 dark:text-white shadow-2xs'
                          : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>

              {filteredListings.length === 0 ? (
                <div className="py-12 px-6 text-center text-xs text-zinc-500 dark:text-zinc-400">
                  No listings match this filter.
                </div>
              ) : (
                <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {filteredListings.map((item) => {
                    const isSuspended = item.status === 'suspended';
                    const isPending = isListingPendingReview(item);
                    const remainingStr = isPending ? formatRemainingReviewTime(item.autoApproveAt) : '';
                    return (
                      <div
                        key={item.id}
                        className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-zinc-50/70 dark:hover:bg-zinc-800/30 transition"
                      >
                        <div className="flex items-start gap-3.5 min-w-0 flex-1">
                          <img
                            src={item.imageUrl}
                            alt={item.title}
                            className="w-16 h-16 rounded-xl object-cover shrink-0 bg-zinc-100 dark:bg-zinc-800 border border-zinc-200/70 dark:border-zinc-800"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px]">
                              <span
                                className={`inline-flex items-center gap-1 font-semibold ${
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
                                {isSuspended
                                  ? 'Suspended'
                                  : isPending
                                  ? `Pending · ${remainingStr}`
                                  : 'Live'}
                              </span>
                              {item.isTopAd && (
                                <>
                                  <span aria-hidden="true" className="text-zinc-300 dark:text-zinc-700">·</span>
                                  <span className="font-semibold text-amber-600 dark:text-amber-400">
                                    Top Ad
                                  </span>
                                </>
                              )}
                              <span aria-hidden="true" className="text-zinc-300 dark:text-zinc-700">·</span>
                              <span className="text-zinc-500 dark:text-zinc-400">
                                {item.district}, {item.country || 'Uganda'}
                              </span>
                            </div>

                            <h3 className="text-sm font-semibold text-zinc-950 dark:text-white truncate mt-0.5">
                              {item.title}
                            </h3>

                            <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                              <span className="font-mono tabular-nums font-bold text-[#00B53F]">
                                {formatUGX(item.price)}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>{item.seller.name}</span>
                              <a
                                href={`tel:${item.seller.phone.replace(/\s+/g, '')}`}
                                className="inline-flex items-center gap-1 font-mono tabular-nums text-zinc-700 dark:text-zinc-300 hover:text-[#00B53F]"
                              >
                                <Phone className="w-3 h-3" />
                                <span>{item.seller.phone}</span>
                              </a>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">
                                {(item.views || 0).toLocaleString()} views
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          {isPending && (
                            <button
                              type="button"
                              disabled={busyId === item.id}
                              onClick={() => handleApproveListing(item)}
                              className="px-3 py-1.5 rounded-lg bg-[#00B53F] hover:bg-[#009b35] text-white text-xs font-semibold inline-flex items-center gap-1 transition cursor-pointer"
                            >
                              <CheckCircle className="w-3.5 h-3.5" />
                              <span>Approve</span>
                            </button>
                          )}

                          <button
                            type="button"
                            disabled={busyId === item.id}
                            onClick={() => handleToggleListingStatus(item)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 border transition cursor-pointer ${
                              isSuspended
                                ? 'bg-[#00B53F] border-[#00B53F] hover:bg-[#009b35] text-white'
                                : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-700 hover:border-amber-400 text-amber-700 dark:text-amber-400'
                            }`}
                          >
                            {isSuspended ? (
                              <>
                                <CheckCircle className="w-3.5 h-3.5" />
                                <span>Restore</span>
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
                            className="p-2 rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-300 transition cursor-pointer"
                            title={item.isTopAd ? 'Remove Top Ad' : 'Feature as Top Ad'}
                          >
                            <Star
                              className={`w-3.5 h-3.5 ${
                                item.isTopAd ? 'fill-amber-500 text-amber-500' : ''
                              }`}
                            />
                          </button>

                          <button
                            type="button"
                            onClick={() => openEditListingModal(item)}
                            className="p-2 rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-300 transition cursor-pointer"
                            title="Edit listing"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => onSelectListing(item)}
                            className="p-2 rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-300 transition cursor-pointer"
                            title="Preview listing"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            disabled={busyId === item.id}
                            onClick={() => handleDeleteListing(item.id)}
                            className="p-2 rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-red-50 dark:hover:bg-red-950/40 hover:border-red-200 dark:hover:border-red-900 text-zinc-400 hover:text-red-600 transition cursor-pointer"
                            title="Delete listing"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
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
            <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 overflow-hidden">
              <div className="px-5 py-4 border-b border-zinc-100 dark:border-zinc-800 flex items-center justify-between">
                <h2 className="font-display text-sm font-bold text-zinc-950 dark:text-white inline-flex items-center gap-2">
                  <Flag className="w-4 h-4 text-[#00B53F]" />
                  <span>Reports Queue</span>
                </h2>
                <span className="text-[11px] font-mono tabular-nums text-zinc-400">
                  {openReportsCount} open · {reports.length} total
                </span>
              </div>

              {reports.length === 0 ? (
                <div className="py-12 px-6 text-center text-xs text-zinc-500 dark:text-zinc-400">
                  No reports submitted.
                </div>
              ) : (
                <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {reports.map((r) => (
                    <div
                      key={r.id}
                      className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-zinc-50/70 dark:hover:bg-zinc-800/30 transition"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-[11px]">
                          <span
                            className={`inline-flex items-center gap-1 font-semibold capitalize ${
                              r.status === 'open'
                                ? 'text-red-600 dark:text-red-400'
                                : 'text-[#00B53F]'
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                r.status === 'open' ? 'bg-red-500' : 'bg-[#00B53F]'
                              }`}
                            />
                            {r.status}
                          </span>
                          <span aria-hidden="true" className="text-zinc-300 dark:text-zinc-700">·</span>
                          <span className="font-medium text-amber-600 dark:text-amber-400">
                            {r.reason}
                          </span>
                        </div>
                        <h3 className="text-sm font-semibold text-zinc-950 dark:text-white truncate">
                          {r.listingTitle}
                        </h3>
                        {r.details && (
                          <p className="text-xs text-zinc-600 dark:text-zinc-400">
                            {r.details}
                          </p>
                        )}
                        <p className="text-[11px] font-mono tabular-nums text-zinc-400">
                          {r.listingId} · {new Date(r.createdAt).toLocaleString()}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {r.status === 'open' && (
                          <>
                            <button
                              type="button"
                              disabled={busyId === r.id}
                              onClick={() => handleSuspendFromReport(r)}
                              className="bg-amber-600 hover:bg-amber-700 text-white px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 transition cursor-pointer"
                            >
                              <Ban className="w-3.5 h-3.5" />
                              <span>Suspend</span>
                            </button>
                            <button
                              type="button"
                              disabled={busyId === r.id}
                              onClick={() => handleUpdateReportStatus(r, 'resolved')}
                              className="bg-[#00B53F] hover:bg-[#009b35] text-white px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 transition cursor-pointer"
                            >
                              <CheckCircle className="w-3.5 h-3.5" />
                              <span>Resolve</span>
                            </button>
                            <button
                              type="button"
                              disabled={busyId === r.id}
                              onClick={() => handleUpdateReportStatus(r, 'dismissed')}
                              className="border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-200 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer"
                            >
                              Dismiss
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          disabled={busyId === r.id}
                          onClick={() => handleDeleteReport(r.id)}
                          className="p-2 text-zinc-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg transition cursor-pointer"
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

          {/* SELLERS TAB */}
          {tab === 'sellers' && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
              <div className="xl:col-span-5 space-y-5">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleSuspendSeller(
                      suspendTargetName,
                      suspendTargetPhone,
                      null,
                      suspendReason
                    );
                  }}
                  className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-5 space-y-3.5"
                >
                  <h2 className="font-display text-sm font-bold text-zinc-950 dark:text-white inline-flex items-center gap-2">
                    <Ban className="w-4 h-4 text-amber-500" />
                    <span>Suspend Seller</span>
                  </h2>
                  <input
                    type="text"
                    required
                    placeholder="Seller or shop name"
                    value={suspendTargetName}
                    onChange={(e) => setSuspendTargetName(e.target.value)}
                    className={INPUT_CLASS}
                  />
                  <input
                    type="text"
                    placeholder="Phone (optional)"
                    value={suspendTargetPhone}
                    onChange={(e) => setSuspendTargetPhone(e.target.value)}
                    className={INPUT_CLASS}
                  />
                  <input
                    type="text"
                    required
                    placeholder="Reason"
                    value={suspendReason}
                    onChange={(e) => setSuspendReason(e.target.value)}
                    className={INPUT_CLASS}
                  />
                  <button
                    type="submit"
                    disabled={!suspendTargetName.trim()}
                    className="w-full bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white py-2.5 rounded-xl text-xs font-semibold transition cursor-pointer"
                  >
                    Suspend Seller
                  </button>
                </form>

                <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 overflow-hidden">
                  <div className="px-5 py-3.5 border-b border-zinc-100 dark:border-zinc-800 flex items-center justify-between">
                    <h3 className="font-display text-sm font-bold text-zinc-950 dark:text-white">
                      Suspended
                    </h3>
                    <span className="text-[11px] font-mono tabular-nums text-zinc-400">
                      {effectiveSuspendedSellers.length}
                    </span>
                  </div>
                  {effectiveSuspendedSellers.length === 0 ? (
                    <p className="p-6 text-xs text-center text-zinc-500 dark:text-zinc-400">
                      No suspended sellers.
                    </p>
                  ) : (
                    <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
                      {effectiveSuspendedSellers.map((s) => (
                        <div key={s.id} className="p-4 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-zinc-950 dark:text-white truncate">
                              {s.sellerName}
                            </p>
                            <p className="text-[11px] text-amber-600 dark:text-amber-400 truncate mt-0.5">
                              {s.reason}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleUnsuspendSeller(s.id)}
                            className="bg-[#00B53F] hover:bg-[#009b35] text-white px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 transition cursor-pointer"
                          >
                            Restore
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="xl:col-span-7 bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 overflow-hidden">
                <div className="px-5 py-3.5 border-b border-zinc-100 dark:border-zinc-800 flex items-center justify-between">
                  <h2 className="font-display text-sm font-bold text-zinc-950 dark:text-white inline-flex items-center gap-2">
                    <Users className="w-4 h-4 text-[#00B53F]" />
                    <span>Seller Directory</span>
                  </h2>
                  <span className="text-[11px] font-mono tabular-nums text-zinc-400">
                    {uniqueSellers.length}
                  </span>
                </div>
                {uniqueSellers.length === 0 ? (
                  <p className="p-8 text-xs text-center text-zinc-500 dark:text-zinc-400">
                    No active sellers yet.
                  </p>
                ) : (
                  <div className="divide-y divide-zinc-100 dark:divide-zinc-800 max-h-[540px] overflow-y-auto">
                    {uniqueSellers.map((seller) => {
                      const isSusp = effectiveSuspendedSellers.some(
                        (s) => s.sellerName.toLowerCase() === seller.name.toLowerCase()
                      );
                      return (
                        <div
                          key={seller.name}
                          className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-zinc-50/70 dark:hover:bg-zinc-800/30 transition"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-zinc-950 dark:text-white truncate">
                              {seller.name}
                            </p>
                            <div className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                              {seller.phone && (
                                <a
                                  href={`tel:${seller.phone.replace(/\s+/g, '')}`}
                                  className="inline-flex items-center gap-1 font-mono tabular-nums text-[#00B53F] hover:underline"
                                >
                                  <Phone className="w-3 h-3" />
                                  <span>{seller.phone}</span>
                                </a>
                              )}
                              <span>{seller.district}</span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">
                                {seller.count} {seller.count === 1 ? 'ad' : 'ads'}
                              </span>
                            </div>
                          </div>
                          {isSusp ? (
                            <span className="text-[11px] font-semibold text-amber-600 dark:text-amber-400 shrink-0">
                              Suspended
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                handleSuspendSeller(seller.name, seller.phone, seller.ownerId)
                              }
                              className="px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 hover:border-amber-400 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:text-amber-700 dark:hover:text-amber-400 transition shrink-0 cursor-pointer"
                            >
                              Suspend
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* DROPSHIP APPLICATIONS TAB */}
          {tab === 'dropship' && (
            <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 overflow-hidden">
              <div className="px-5 py-4 border-b border-zinc-100 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-sm font-bold text-zinc-950 dark:text-white inline-flex items-center gap-2">
                    <DollarSign className="w-4 h-4 text-[#00B53F]" />
                    <span>Dropship Applications</span>
                  </h2>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                    Verify ID photo and NIN before approving Earn Money access.
                  </p>
                </div>

                <div className="flex items-center gap-1 bg-zinc-100 dark:bg-zinc-800 p-1 rounded-xl overflow-x-auto">
                  {(['all', 'pending', 'approved', 'rejected'] as const).map((statusKey) => (
                    <button
                      key={statusKey}
                      type="button"
                      onClick={() => setDropshipFilter(statusKey)}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold capitalize whitespace-nowrap transition cursor-pointer ${
                        dropshipFilter === statusKey
                          ? 'bg-white dark:bg-zinc-900 text-zinc-950 dark:text-white shadow-2xs'
                          : 'text-zinc-600 dark:text-zinc-400'
                      }`}
                    >
                      {statusKey}
                    </button>
                  ))}
                </div>
              </div>

              {filteredDropshipApps.length === 0 ? (
                <div className="py-12 px-6 text-center text-xs text-zinc-500 dark:text-zinc-400">
                  No applications in this view.
                </div>
              ) : (
                <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {filteredDropshipApps.map((app) => (
                    <div
                      key={app.id}
                      className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-zinc-50/70 dark:hover:bg-zinc-800/30 transition"
                    >
                      <div className="flex items-start gap-4 min-w-0">
                        {app.idImageUrl ? (
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewIdImage({
                                url: app.idImageUrl,
                                name: app.userName,
                                nin: app.ninNumber,
                              })
                            }
                            className="group relative w-24 h-16 rounded-xl overflow-hidden border border-zinc-200 dark:border-zinc-700 shrink-0 bg-zinc-100 dark:bg-zinc-800 cursor-pointer"
                            title="Inspect ID photo"
                          >
                            <img
                              src={app.idImageUrl}
                              alt="National ID"
                              className="w-full h-full object-cover"
                            />
                            <span className="absolute inset-0 bg-black/0 group-hover:bg-black/40 flex items-center justify-center transition">
                              <Maximize2 className="w-4 h-4 text-white opacity-0 group-hover:opacity-100 transition" />
                            </span>
                          </button>
                        ) : (
                          <div className="w-24 h-16 rounded-xl bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 flex items-center justify-center text-[11px] text-zinc-400 shrink-0">
                            No ID
                          </div>
                        )}

                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-sm font-semibold text-zinc-950 dark:text-white truncate">
                              {app.userName}
                            </h3>
                            <span
                              className={`inline-flex items-center gap-1 text-[11px] font-semibold capitalize ${
                                app.status === 'approved'
                                  ? 'text-[#00B53F]'
                                  : app.status === 'rejected'
                                  ? 'text-red-600 dark:text-red-400'
                                  : 'text-amber-600 dark:text-amber-400'
                              }`}
                            >
                              <span
                                className={`w-1.5 h-1.5 rounded-full ${
                                  app.status === 'approved'
                                    ? 'bg-[#00B53F]'
                                    : app.status === 'rejected'
                                    ? 'bg-red-500'
                                    : 'bg-amber-500'
                                }`}
                              />
                              {app.status}
                            </span>
                          </div>
                          <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                            {app.userEmail}
                          </p>
                          <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px]">
                            <span className="font-mono tabular-nums font-semibold text-zinc-900 dark:text-white">
                              NIN: <span className="text-[#00B53F]">{app.ninNumber}</span>
                            </span>
                            <span aria-hidden="true" className="text-zinc-300 dark:text-zinc-700">·</span>
                            <span className="font-mono tabular-nums text-zinc-400">
                              {new Date(app.createdAt).toLocaleDateString()}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {app.status !== 'approved' && (
                          <button
                            type="button"
                            disabled={busyId === app.id}
                            onClick={() => handleUpdateDropshipStatus(app.id, 'approved')}
                            className="bg-[#00B53F] hover:bg-[#009b35] disabled:opacity-50 text-white px-4 py-2 rounded-xl text-xs font-semibold transition cursor-pointer"
                          >
                            Approve
                          </button>
                        )}
                        {app.status !== 'rejected' && (
                          <button
                            type="button"
                            disabled={busyId === app.id}
                            onClick={() => handleUpdateDropshipStatus(app.id, 'rejected')}
                            className="border border-zinc-200 dark:border-zinc-700 hover:border-red-300 hover:text-red-600 dark:hover:border-red-800 dark:hover:text-red-400 text-zinc-700 dark:text-zinc-300 px-4 py-2 rounded-xl text-xs font-semibold transition cursor-pointer"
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

          {/* RIDERS & LIVE FLEET MAP TAB */}
          {tab === 'riders' && (
            <div className="space-y-4">
              <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 overflow-hidden">
                <div className="px-5 py-3.5 border-b border-zinc-100 dark:border-zinc-800 flex items-center justify-between gap-2">
                  <h2 className="font-display text-sm font-bold text-zinc-950 dark:text-white inline-flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-[#00B53F]" />
                    <span>All Online Riders (Live Map)</span>
                  </h2>
                  <span className="text-xs font-mono font-bold text-[#00B53F]">
                    {liveBeacons.length} online
                  </span>
                </div>
                <div className="p-3">
                  <DeliveryMap
                    liveBeacons={liveBeacons}
                    enable3DToggle={false}
                    heightClassName="h-72"
                  />
                </div>
              </div>

              <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 overflow-hidden">
                <div className="px-5 py-4 border-b border-zinc-100 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-sm font-bold text-zinc-950 dark:text-white inline-flex items-center gap-2">
                      <Bike className="w-4 h-4 text-[#00B53F]" />
                      <span>Registered Riders</span>
                    </h2>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                      Riders activate automatically upon signup. Pause or remove any rider anytime.
                    </p>
                  </div>

                <div className="flex items-center gap-1 bg-zinc-100 dark:bg-zinc-800 p-1 rounded-xl overflow-x-auto">
                  {(['all', 'pending', 'approved', 'rejected'] as const).map((statusKey) => (
                    <button
                      key={statusKey}
                      type="button"
                      onClick={() => setRiderFilter(statusKey)}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold capitalize whitespace-nowrap transition cursor-pointer ${
                        riderFilter === statusKey
                          ? 'bg-white dark:bg-zinc-900 text-zinc-950 dark:text-white shadow-2xs'
                          : 'text-zinc-600 dark:text-zinc-400'
                      }`}
                    >
                      {statusKey}
                    </button>
                  ))}
                </div>
              </div>

              {filteredRiders.length === 0 ? (
                <div className="py-12 px-6 text-center text-xs text-zinc-500 dark:text-zinc-400">
                  No rider applications in this view.
                </div>
              ) : (
                <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {filteredRiders.map((rider) => {
                    const hasAllPhotos = Boolean(
                      rider.idFrontUrl && rider.idBackUrl && rider.passportPhotoUrl
                    );
                    return (
                      <div
                        key={rider.id}
                        className="p-5 space-y-4 hover:bg-zinc-50/70 dark:hover:bg-zinc-800/30 transition"
                      >
                        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                          <div className="flex items-start gap-3.5 min-w-0">
                            {rider.passportPhotoUrl ? (
                              <button
                                type="button"
                                onClick={() => setInspectRider(rider)}
                                className="group relative w-16 h-16 rounded-xl overflow-hidden border border-zinc-200 dark:border-zinc-700 shrink-0 bg-zinc-100 cursor-pointer"
                                title="Inspect KYC photos"
                              >
                                <img
                                  src={rider.passportPhotoUrl}
                                  alt={`${rider.fullName} driver portrait`}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover object-top"
                                />
                                <span className="absolute inset-0 bg-black/0 group-hover:bg-black/40 flex items-center justify-center transition">
                                  <Maximize2 className="w-4 h-4 text-white opacity-0 group-hover:opacity-100 transition" />
                                </span>
                              </button>
                            ) : (
                              <div className="w-16 h-16 rounded-xl bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 flex items-center justify-center text-[10px] text-zinc-400 shrink-0 text-center px-1">
                                No Portrait
                              </div>
                            )}

                            <div className="min-w-0 space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <h3 className="text-sm font-bold text-zinc-950 dark:text-white truncate">
                                  {rider.fullName}
                                </h3>
                                <span
                                  className={`inline-flex items-center gap-1 text-[11px] font-semibold capitalize px-2 py-0.5 rounded-md ${
                                    rider.verificationStatus === 'approved'
                                      ? 'bg-emerald-50 dark:bg-emerald-950/60 text-[#00B53F]'
                                      : rider.verificationStatus === 'rejected'
                                      ? 'bg-red-50 dark:bg-red-950/60 text-red-600 dark:text-red-400'
                                      : 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300'
                                  }`}
                                >
                                  {rider.verificationStatus}
                                </span>
                                {rider.isAvailable && rider.verificationStatus === 'approved' && (
                                  <span className="text-[10px] font-mono font-bold text-[#00B53F]">
                                    ● LIVE GPS
                                  </span>
                                )}
                                {!hasAllPhotos && (
                                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-red-50 dark:bg-red-950/60 text-red-600 dark:text-red-400">
                                    Missing ID / Photos
                                  </span>
                                )}
                              </div>

                              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-zinc-600 dark:text-zinc-300">
                                <span className="font-mono font-semibold text-zinc-900 dark:text-white">
                                  {rider.vehicleType} · {rider.plateNumber || 'N/A'}
                                </span>
                                <span className="font-mono">
                                  NIN:{' '}
                                  <strong className="text-[#00B53F]">
                                    {rider.ninNumber || 'Missing'}
                                  </strong>
                                </span>
                              </div>

                              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px]">
                                {rider.phoneNumber && (
                                  <a
                                    href={`tel:${rider.phoneNumber.replace(/\s+/g, '')}`}
                                    className="inline-flex items-center gap-1 font-mono text-[#00B53F] hover:underline"
                                  >
                                    <Phone className="w-3 h-3" />
                                    <span>Primary: {rider.phoneNumber}</span>
                                  </a>
                                )}
                                {rider.secondaryPhone && (
                                  <a
                                    href={`tel:${rider.secondaryPhone.replace(/\s+/g, '')}`}
                                    className="inline-flex items-center gap-1 font-mono text-zinc-700 dark:text-zinc-300 hover:text-[#00B53F] hover:underline"
                                  >
                                    <Phone className="w-3 h-3" />
                                    <span>Backup: {rider.secondaryPhone}</span>
                                  </a>
                                )}
                              </div>

                              {typeof rider.currentLat === 'number' &&
                                typeof rider.currentLng === 'number' && (
                                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-zinc-500 dark:text-zinc-400">
                                    <a
                                      href={`https://www.google.com/maps?q=${rider.currentLat},${rider.currentLng}`}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 font-mono text-[#0F6FFF] hover:underline"
                                    >
                                      <MapPin className="w-3 h-3" />
                                      <span>
                                        GPS: {rider.currentLat.toFixed(4)}, {rider.currentLng.toFixed(4)}
                                      </span>
                                    </a>
                                    {rider.lastGpsAt && (
                                      <span className="font-mono text-[10px]">
                                        · Updated {new Date(rider.lastGpsAt).toLocaleString()}
                                      </span>
                                    )}
                                  </div>
                                )}

                              {rider.rejectionReason && rider.verificationStatus === 'rejected' && (
                                <p className="text-[11px] text-red-600 dark:text-red-400">
                                  Reason: {rider.rejectionReason}
                                </p>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            {(rider.idFrontUrl || rider.idBackUrl || rider.passportPhotoUrl) && (
                              <button
                                type="button"
                                onClick={() => setInspectRider(rider)}
                                className="px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 hover:border-[#00B53F] text-xs font-semibold text-zinc-800 dark:text-zinc-200 inline-flex items-center gap-1.5 transition cursor-pointer"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>View Photos</span>
                              </button>
                            )}
                            {rider.verificationStatus !== 'approved' && (
                              <button
                                type="button"
                                disabled={busyId === rider.id || !hasAllPhotos}
                                onClick={() => handleVerifyRider(rider, 'approved')}
                                title={
                                  hasAllPhotos
                                    ? 'Approve and activate rider'
                                    : 'Rider must upload driver photo and ID/Passport photos first'
                                }
                                className="bg-[#00B53F] hover:bg-[#009b35] disabled:opacity-45 text-white px-4 py-2 rounded-xl text-xs font-semibold transition cursor-pointer"
                              >
                                Activate
                              </button>
                            )}
                            {rider.verificationStatus !== 'rejected' && (
                              <button
                                type="button"
                                disabled={busyId === rider.id}
                                onClick={() => {
                                  setRiderRejectTarget(rider);
                                  setRiderRejectReason(
                                    'Account paused by administrator. Contact support for details.'
                                  );
                                }}
                                className="border border-zinc-200 dark:border-zinc-700 hover:border-red-300 hover:text-red-600 dark:hover:border-red-800 dark:hover:text-red-400 text-zinc-700 dark:text-zinc-300 px-3.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer"
                              >
                                Pause
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={busyId === rider.id}
                              onClick={() => handleRemoveRider(rider)}
                              className="p-2 text-zinc-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-xl transition cursor-pointer"
                              title="Delete rider record"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        {hasAllPhotos && (
                          <div className="grid grid-cols-3 gap-2.5 max-w-md">
                            {[
                              { label: rider.ninNumber?.startsWith('PP:') ? 'Passport Bio' : 'ID Front', url: rider.idFrontUrl },
                              { label: rider.ninNumber?.startsWith('PP:') ? 'Selfie + Passport' : 'ID Back', url: rider.idBackUrl },
                              { label: 'Driver Photo', url: rider.passportPhotoUrl },
                            ].map((docImg) => (
                              <button
                                key={docImg.label}
                                type="button"
                                onClick={() => setInspectRider(rider)}
                                className="group text-left rounded-xl border border-zinc-200 dark:border-zinc-700 overflow-hidden bg-zinc-100 dark:bg-zinc-800 cursor-pointer"
                              >
                                <div className="aspect-[16/10] relative overflow-hidden">
                                  <img
                                    src={docImg.url}
                                    alt={`${rider.fullName} ${docImg.label}`}
                                    referrerPolicy="no-referrer"
                                    className="w-full h-full object-cover group-hover:scale-105 transition"
                                  />
                                </div>
                                <div className="px-2 py-1 text-[10px] font-semibold text-zinc-700 dark:text-zinc-300 bg-white dark:bg-zinc-900 truncate">
                                  {docImg.label}
                                </div>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
              </div>
            </div>
          )}

          {tab === 'live_chat' && (
            <AdminLiveChatPanel
              adminUid={userUid}
              adminEmail={userEmail}
              onShowToast={onShowToast}
            />
          )}

          {/* ADMINS TAB */}
          {tab === 'admins' && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
              <div className="xl:col-span-5">
                <form
                  onSubmit={handleAddAdmin}
                  className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-5 space-y-4"
                >
                  <div>
                    <h2 className="font-display text-sm font-bold text-zinc-950 dark:text-white inline-flex items-center gap-2">
                      <UserPlus className="w-4 h-4 text-[#00B53F]" />
                      <span>Add Admin</span>
                    </h2>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-1">
                      Grant dashboard access to a Google email.
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                      Email
                    </label>
                    <input
                      type="email"
                      required
                      placeholder="moderator@gmail.com"
                      value={newAdminEmail}
                      onChange={(e) => setNewAdminEmail(e.target.value)}
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                      Role
                    </label>
                    <select
                      value={newAdminRole}
                      onChange={(e) =>
                        setNewAdminRole(e.target.value as 'moderator' | 'super_admin')
                      }
                      className={INPUT_CLASS}
                    >
                      <option value="moderator">Moderator</option>
                      <option value="super_admin">Super Admin</option>
                    </select>
                  </div>

                  <button
                    type="submit"
                    disabled={busyId === 'add-admin' || !newAdminEmail.trim()}
                    className="w-full bg-[#00B53F] hover:bg-[#009b35] disabled:opacity-50 text-white py-2.5 rounded-xl text-xs font-semibold transition cursor-pointer"
                  >
                    {busyId === 'add-admin' ? 'Adding...' : 'Add Admin'}
                  </button>
                </form>
              </div>

              <div className="xl:col-span-7 bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 overflow-hidden">
                <div className="px-5 py-3.5 border-b border-zinc-100 dark:border-zinc-800 flex items-center justify-between">
                  <h2 className="font-display text-sm font-bold text-zinc-950 dark:text-white">
                    Authorized Admins
                  </h2>
                  <span className="text-[11px] font-mono tabular-nums text-zinc-400">
                    {admins.length + 1}
                  </span>
                </div>

                <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  <div className="px-5 py-4 flex items-center justify-between gap-3 bg-emerald-50/40 dark:bg-emerald-950/20">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-[#00B53F] text-white font-display font-bold flex items-center justify-center shrink-0">
                        D
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-zinc-950 dark:text-white truncate">
                          {PRIMARY_ADMIN_EMAIL}
                        </p>
                        <p className="text-[11px] text-[#00B53F] font-medium inline-flex items-center gap-1 mt-0.5">
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span>Primary Owner</span>
                        </p>
                      </div>
                    </div>
                  </div>

                  {admins
                    .filter((a) => a.email.toLowerCase() !== PRIMARY_ADMIN_EMAIL)
                    .map((a) => (
                      <div
                        key={a.id}
                        className="px-5 py-4 flex flex-wrap items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-zinc-950 dark:text-white truncate">
                            {a.email}
                          </p>
                          <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                            {a.role === 'super_admin' ? 'Super Admin' : 'Moderator'}
                            <span aria-hidden="true"> · </span>
                            <span>Added by {a.addedBy}</span>
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            disabled={busyId === a.id}
                            onClick={() => handleToggleAdminRole(a)}
                            className="px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-[11px] font-semibold text-zinc-700 dark:text-zinc-200 transition cursor-pointer"
                          >
                            {a.role === 'super_admin' ? 'Set Moderator' : 'Set Super Admin'}
                          </button>
                          <button
                            type="button"
                            disabled={busyId === a.id}
                            onClick={() => handleRemoveAdmin(a)}
                            className="p-2 text-zinc-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg transition cursor-pointer"
                            title="Remove admin"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'banners' && (
            <AdminHomeBannersPanel
              adminEmail={userEmail || 'admin'}
              onShowToast={onShowToast}
            />
          )}
        </main>
      </div>

      {/* National ID Preview Modal */}
      {previewIdImage && (
        <div
          className="fixed inset-0 z-[700] bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setPreviewIdImage(null)}
        >
          <div
            className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 max-w-2xl w-full overflow-hidden shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-zinc-100 dark:border-zinc-800 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h3 className="font-display text-sm font-bold text-zinc-950 dark:text-white truncate">
                  {previewIdImage.name}
                </h3>
                <p className="font-mono text-xs text-[#00B53F]">
                  NIN: {previewIdImage.nin}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewIdImage(null)}
                className="p-1.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-500 cursor-pointer"
                aria-label="Close ID preview"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="bg-zinc-950 flex items-center justify-center max-h-[75vh] overflow-auto">
              <img
                src={previewIdImage.url}
                alt={`ID for ${previewIdImage.name}`}
                className="max-w-full max-h-[75vh] object-contain"
              />
            </div>
          </div>
        </div>
      )}

      {/* Rider 3-Photo KYC Inspector Modal */}
      {inspectRider && (
        <div
          className="fixed inset-0 z-[700] bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setInspectRider(null)}
        >
          <div
            className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 max-w-4xl w-full max-h-[92vh] overflow-y-auto shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-zinc-100 dark:border-zinc-800 flex items-center justify-between gap-3 sticky top-0 bg-white dark:bg-zinc-900 z-10">
              <div className="min-w-0">
                <h3 className="font-display text-base font-bold text-zinc-950 dark:text-white truncate">
                  {inspectRider.fullName} — Rider KYC Inspection
                </h3>
                <p className="font-mono text-xs text-zinc-500 dark:text-zinc-400">
                  NIN: <span className="text-[#00B53F] font-semibold">{inspectRider.ninNumber || 'Missing'}</span> · {inspectRider.vehicleType} ({inspectRider.plateNumber}) · Status: {inspectRider.verificationStatus.toUpperCase()}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectRider(null)}
                className="p-2 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-500 cursor-pointer"
                aria-label="Close rider KYC modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {[
                  {
                    label: inspectRider.ninNumber?.startsWith('PP:')
                      ? 'Passport Bio Page'
                      : 'National ID — Front Side',
                    url: inspectRider.idFrontUrl,
                    icon: <IdCard className="w-3.5 h-3.5" />,
                  },
                  {
                    label: inspectRider.ninNumber?.startsWith('PP:')
                      ? 'Selfie Holding Passport'
                      : 'National ID — Back Side',
                    url: inspectRider.idBackUrl,
                    icon: <IdCard className="w-3.5 h-3.5" />,
                  },
                  {
                    label: 'Driver Face / Portrait',
                    url: inspectRider.passportPhotoUrl,
                    icon: <UserCheck className="w-3.5 h-3.5" />,
                  },
                ].map((photo) => (
                  <div
                    key={photo.label}
                    className="rounded-xl border border-zinc-200 dark:border-zinc-800 overflow-hidden bg-zinc-950"
                  >
                    <div className="px-3 py-2 bg-zinc-50 dark:bg-zinc-800/80 text-[11px] font-bold text-zinc-900 dark:text-white inline-flex items-center gap-1.5 w-full">
                      {photo.icon}
                      <span>{photo.label}</span>
                    </div>
                    <div className="aspect-[4/3] flex items-center justify-center bg-zinc-950">
                      {photo.url ? (
                        <img
                          src={photo.url}
                          alt={photo.label}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-contain"
                        />
                      ) : (
                        <span className="text-xs text-zinc-400">Not uploaded</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800">
                  <div className="text-[10px] text-zinc-500">Primary Phone</div>
                  <a
                    href={`tel:${inspectRider.phoneNumber.replace(/\s+/g, '')}`}
                    className="font-mono font-bold text-[#00B53F] hover:underline"
                  >
                    {inspectRider.phoneNumber || 'Missing'}
                  </a>
                </div>
                <div className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800">
                  <div className="text-[10px] text-zinc-500">Secondary / Emergency Phone</div>
                  {inspectRider.secondaryPhone ? (
                    <a
                      href={`tel:${inspectRider.secondaryPhone.replace(/\s+/g, '')}`}
                      className="font-mono font-bold text-zinc-900 dark:text-white hover:underline"
                    >
                      {inspectRider.secondaryPhone}
                    </a>
                  ) : (
                    <span className="font-mono text-red-500">Missing</span>
                  )}
                </div>
                <div className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800">
                  <div className="text-[10px] text-zinc-500">Last Recorded GPS</div>
                  {typeof inspectRider.currentLat === 'number' &&
                  typeof inspectRider.currentLng === 'number' ? (
                    <a
                      href={`https://www.google.com/maps?q=${inspectRider.currentLat},${inspectRider.currentLng}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-mono font-bold text-[#0F6FFF] hover:underline inline-flex items-center gap-1"
                    >
                      <MapPin className="w-3 h-3" />
                      <span>
                        {inspectRider.currentLat.toFixed(5)}, {inspectRider.currentLng.toFixed(5)}
                      </span>
                    </a>
                  ) : (
                    <span className="text-zinc-400">No GPS yet</span>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-zinc-100 dark:border-zinc-800">
                <button
                  type="button"
                  disabled={busyId === inspectRider.id}
                  onClick={() => {
                    setRiderRejectTarget(inspectRider);
                    setRiderRejectReason(
                      'ID or passport photo is blurry or unreadable. Please retake clear photos.'
                    );
                  }}
                  className="px-4 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 hover:border-red-400 text-xs font-semibold text-red-600 dark:text-red-400 transition cursor-pointer"
                >
                  Reject Rider
                </button>
                <button
                  type="button"
                  disabled={
                    busyId === inspectRider.id ||
                    !inspectRider.idFrontUrl ||
                    !inspectRider.idBackUrl ||
                    !inspectRider.passportPhotoUrl
                  }
                  onClick={() => handleVerifyRider(inspectRider, 'approved')}
                  className="px-5 py-2 rounded-xl bg-[#00B53F] hover:bg-[#009b35] disabled:opacity-45 text-white text-xs font-semibold transition cursor-pointer"
                >
                  Approve Rider Account
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Rider Rejection Reason Modal */}
      {riderRejectTarget && (
        <div
          className="fixed inset-0 z-[720] bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setRiderRejectTarget(null)}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleVerifyRider(riderRejectTarget, 'rejected', riderRejectReason);
            }}
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 max-w-md w-full p-5 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-sm font-bold text-zinc-950 dark:text-white">
                Reject {riderRejectTarget.fullName}
              </h3>
              <button
                type="button"
                onClick={() => setRiderRejectTarget(null)}
                className="p-1 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                Reason shown to rider
              </label>
              <textarea
                rows={3}
                required
                maxLength={300}
                value={riderRejectReason}
                onChange={(e) => setRiderRejectReason(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setRiderRejectTarget(null)}
                className="px-4 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 text-xs font-semibold text-zinc-700 dark:text-zinc-300 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyId === riderRejectTarget.id}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer"
              >
                Confirm Rejection
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Admin Edit Listing Modal */}
      {editingListing && (
        <div className="fixed inset-0 z-[700] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-xl">
            <div className="px-5 py-4 border-b border-zinc-100 dark:border-zinc-800 flex items-center justify-between">
              <h2 className="font-display text-sm font-bold text-zinc-950 dark:text-white inline-flex items-center gap-2">
                <Pencil className="w-4 h-4 text-[#00B53F]" />
                <span>Edit Listing</span>
              </h2>
              <button
                type="button"
                onClick={() => setEditingListing(null)}
                className="p-1.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-500 cursor-pointer"
                aria-label="Close edit modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveListingEdit} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                  Title
                </label>
                <input
                  type="text"
                  required
                  maxLength={150}
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                    Price (UGX)
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={editPrice}
                    onChange={(e) => setEditPrice(e.target.value)}
                    className={`${INPUT_CLASS} font-mono`}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                    Category
                  </label>
                  <select
                    value={editCategory}
                    onChange={(e) => setEditCategory(e.target.value as CategoryId)}
                    className={INPUT_CLASS}
                  >
                    {CATEGORY_LIST.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                    Condition
                  </label>
                  <select
                    value={editCondition}
                    onChange={(e) => setEditCondition(e.target.value as Condition)}
                    className={INPUT_CLASS}
                  >
                    <option value="New">New</option>
                    <option value="Used">Used</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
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
                    className={INPUT_CLASS}
                  >
                    {WORLD_COUNTRIES.map((c) => (
                      <option key={c.code} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                    City
                  </label>
                  <input
                    type="text"
                    required
                    value={editDistrict}
                    onChange={(e) => setEditDistrict(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                    Status
                  </label>
                  <select
                    value={editStatus}
                    onChange={(e) =>
                      setEditStatus(e.target.value as 'active' | 'pending' | 'suspended')
                    }
                    className={INPUT_CLASS}
                  >
                    <option value="active">Active (Live)</option>
                    <option value="pending">Pending Review</option>
                    <option value="suspended">Suspended</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                    Seller Name
                  </label>
                  <input
                    type="text"
                    required
                    value={editSellerName}
                    onChange={(e) => setEditSellerName(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                    Phone
                  </label>
                  <input
                    type="tel"
                    required
                    value={editSellerPhone}
                    onChange={(e) => setEditSellerPhone(e.target.value)}
                    className={`${INPUT_CLASS} font-mono`}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                    WhatsApp
                  </label>
                  <input
                    type="tel"
                    value={editSellerWhatsapp}
                    onChange={(e) => setEditSellerWhatsapp(e.target.value)}
                    className={`${INPUT_CLASS} font-mono`}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                  Description
                </label>
                <textarea
                  rows={3}
                  required
                  maxLength={1000}
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-medium text-zinc-700 dark:text-zinc-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editIsTopAd}
                  onChange={(e) => setEditIsTopAd(e.target.checked)}
                  className="w-4 h-4 accent-[#00B53F] rounded"
                />
                <span>Feature as Top Ad</span>
              </label>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-zinc-100 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => setEditingListing(null)}
                  className="px-4 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busyId === editingListing.id}
                  className="px-5 py-2 rounded-xl bg-[#00B53F] hover:bg-[#009b35] disabled:opacity-50 text-white text-xs font-semibold transition cursor-pointer"
                >
                  Save changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(adminConfirm)}
        title={adminConfirm?.title || ''}
        description={adminConfirm?.description || ''}
        itemLabel={adminConfirm?.itemLabel}
        confirmText={adminConfirm?.confirmText}
        cancelText="Cancel"
        variant="danger"
        icon="trash"
        loading={adminConfirmBusy}
        onCancel={() => {
          if (!adminConfirmBusy) setAdminConfirm(null);
        }}
        onConfirm={async () => {
          if (!adminConfirm) return;
          setAdminConfirmBusy(true);
          try {
            await adminConfirm.onConfirm();
            setAdminConfirm(null);
          } finally {
            setAdminConfirmBusy(false);
          }
        }}
      />
    </div>
  );
};
