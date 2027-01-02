import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCheck,
  Clock,
  ExternalLink,
  Lock,
  MessageCircle,
  MessageSquare,
  Phone,
  RotateCw,
  Search,
  Send,
  ShoppingBag,
  Video,
  X,
} from 'lucide-react';
import { Listing } from '../types';
import { auth, db } from '../firebase';
import {
  addDoc,
  collection,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  where,
} from '../firebase';
import { playNotificationSound } from '../utils/sound';
import { OzaraSpinnerRing } from './OzaraLoader';
import { formatLastSeen, formatProductSpent } from '../utils/presence';
import { isPresenceOnline, UserPresenceRecord } from '../hooks/useUserPresence';
import {
  formatChatListTime,
  formatMessageClockTime,
  getMessageDayLabel,
  isSupportThreadId,
  parseChatTimestamp,
} from '../utils/chatTime';

interface ChatViewProps {
  activeListing: Listing | null;
  allListings: Listing[];
  userUid: string | null;
  userEmail?: string | null;
  userDisplayName?: string | null;
  onStartCall: (listing: Listing) => void;
  onViewListing?: (listing: Listing) => void;
  onOpenAuth: () => void;
  onChatsCountChange?: (count: number) => void;
  onBrowseMarketplace?: () => void;
  onBack: () => void;
}

interface ChatThread {
  id: string;
  listingId: string;
  listingTitle: string;
  listingPrice: number;
  listingImage: string;
  sellerName: string;
  sellerOwnerId?: string | null;
  buyerName: string;
  buyerId: string;
  participantIds: string[];
  lastMessage: string;
  updatedAt: string;
}

interface ChatMessageItem {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  createdAt: number;
  status?: 'sending' | 'sent' | 'failed';
  serverId?: string;
}

const QUICK_BUYER_CHIPS = [
  'Is this still available?',
  "What's your last price?",
  'Where is your location?',
  'Can I inspect it today?',
];

const QUICK_SELLER_CHIPS = [
  'Yes, still available!',
  'Price is slightly negotiable.',
  'Call me so we arrange pickup.',
  'Still in great condition.',
];

const formatUgx = (amount: number): string => {
  if (!amount || amount <= 0) return 'Contact for price';
  return `UGX ${Math.round(amount).toLocaleString()}`;
};

const normalizeCreatedAt = (val: unknown): number => {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string') {
    const num = Number(val);
    if (Number.isFinite(num) && num > 0) return num;
    const parsed = Date.parse(val);
    if (!Number.isNaN(parsed)) return parsed;
  }
  return 0;
};

const mapThreadDoc = (d: any): ChatThread | null => {
  const data = d.data() || {};
  const id = String(d.id || data.id || '');
  const listingId = String(data.listingId || 'general');
  if (!id || isSupportThreadId(id, listingId)) return null;

  return {
    id,
    listingId,
    listingTitle: String(data.listingTitle || 'Product Inquiry'),
    listingPrice: Number(data.listingPrice) || 0,
    listingImage: typeof data.listingImage === 'string' ? data.listingImage : '',
    sellerName: String(data.sellerName || 'Seller'),
    sellerOwnerId: typeof data.sellerOwnerId === 'string' ? data.sellerOwnerId : null,
    buyerName: String(data.buyerName || 'Customer'),
    buyerId: String(data.buyerId || ''),
    participantIds: Array.isArray(data.participantIds) ? data.participantIds : [],
    lastMessage: String(data.lastMessage || ''),
    updatedAt: String(data.updatedAt || ''),
  };
};

export const ChatView: React.FC<ChatViewProps> = ({
  activeListing,
  allListings,
  userUid,
  userEmail,
  userDisplayName,
  onStartCall,
  onViewListing,
  onOpenAuth,
  onChatsCountChange,
  onBrowseMarketplace,
  onBack,
}) => {
  const [threads, setThreads] = useState<ChatThread[]>([]);
  const [isLoadingThreads, setIsLoadingThreads] = useState<boolean>(false);
  const [selectedChatId, setSelectedChatId] = useState<string | null>(null);
  const [serverMessages, setServerMessages] = useState<ChatMessageItem[]>([]);
  const [pendingMessages, setPendingMessages] = useState<ChatMessageItem[]>([]);
  const [isLoadingMessages, setIsLoadingMessages] = useState<boolean>(false);
  const [chatInput, setChatInput] = useState('');
  const [chatError, setChatError] = useState<string | null>(null);
  const [searchChatQuery, setSearchChatQuery] = useState('');
  const [chatFilter, setChatFilter] = useState<'all' | 'buying' | 'selling'>('all');
  const [otherPresence, setOtherPresence] = useState<Partial<UserPresenceRecord> | null>(null);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const loadedThreadIdRef = useRef<string | null>(null);
  const seenMsgIdsRef = useRef<Set<string>>(new Set());
  const lastUserUidRef = useRef<string | null>(null);
  const lastActiveListingIdRef = useRef<string | null>(null);

  const currentUserName = useMemo(() => {
    if (userDisplayName && userDisplayName.trim()) return userDisplayName.trim();
    if (userEmail) return userEmail.split('@')[0];
    return 'Customer';
  }, [userDisplayName, userEmail]);

  const mergeThreads = useCallback(
    (incomingList: ChatThread[]) => {
      if (incomingList.length === 0) return;
      setThreads((prev) => {
        const map = new Map<string, ChatThread>();
        for (const t of prev) {
          if (!isSupportThreadId(t.id, t.listingId)) map.set(t.id, t);
        }
        for (const t of incomingList) {
          map.set(t.id, t);
        }
        const sorted = Array.from(map.values()).sort(
          (a, b) => parseChatTimestamp(b.updatedAt) - parseChatTimestamp(a.updatedAt)
        );
        onChatsCountChange?.(sorted.length);
        return sorted;
      });
    },
    [onChatsCountChange]
  );

  // Sync user-to-user chat threads reliably (participantIds + buyerId + sellerOwnerId)
  useEffect(() => {
    if (!userUid) {
      setThreads([]);
      setIsLoadingThreads(false);
      onChatsCountChange?.(0);
      return;
    }

    let active = true;
    setIsLoadingThreads(true);

    const participantQuery = query(
      collection(db, 'chats'),
      where('participantIds', 'array-contains', userUid),
      limit(60)
    );
    const buyerQuery = query(
      collection(db, 'chats'),
      where('buyerId', '==', userUid),
      limit(60)
    );
    const sellerQuery = query(
      collection(db, 'chats'),
      where('sellerOwnerId', '==', userUid),
      limit(60)
    );

    const syncAllThreadQueries = async () => {
      try {
        const results = await Promise.allSettled([
          getDocs(participantQuery),
          getDocs(buyerQuery),
          getDocs(sellerQuery),
        ]);
        if (!active) return;

        const collected = new Map<string, ChatThread>();
        for (const res of results) {
          if (res.status === 'fulfilled') {
            res.value.forEach((docSnap: any) => {
              const mapped = mapThreadDoc(docSnap);
              if (mapped) collected.set(mapped.id, mapped);
            });
          }
        }

        const sorted = Array.from(collected.values()).sort(
          (a, b) => parseChatTimestamp(b.updatedAt) - parseChatTimestamp(a.updatedAt)
        );
        setThreads(sorted);
        onChatsCountChange?.(sorted.length);
        setIsLoadingThreads(false);
        setChatError(null);
      } catch {
        if (active) setIsLoadingThreads(false);
      }
    };

    syncAllThreadQueries();

    const unsubParticipant = onSnapshot(
      participantQuery,
      (snap) => {
        const list: ChatThread[] = [];
        snap.forEach((d: any) => {
          const mapped = mapThreadDoc(d);
          if (mapped) list.push(mapped);
        });
        if (list.length > 0) {
          mergeThreads(list);
        }
        setIsLoadingThreads(false);
        setChatError(null);
      },
      () => {
        // Keep silent if polling succeeds
      }
    );

    const unsubSeller = onSnapshot(
      sellerQuery,
      (snap) => {
        const list: ChatThread[] = [];
        snap.forEach((d: any) => {
          const mapped = mapThreadDoc(d);
          if (mapped) list.push(mapped);
        });
        if (list.length > 0) {
          mergeThreads(list);
        }
      },
      () => {}
    );

    const refreshInterval = window.setInterval(syncAllThreadQueries, 7000);

    return () => {
      active = false;
      unsubParticipant();
      unsubSeller();
      window.clearInterval(refreshInterval);
    };
  }, [userUid, mergeThreads, onChatsCountChange]);

  // Select target thread when account or activeListing changes (reuses existing thread if one exists)
  useEffect(() => {
    const accountChanged = lastUserUidRef.current !== userUid;
    lastUserUidRef.current = userUid;

    if (accountChanged) {
      setThreads([]);
      setServerMessages([]);
      setPendingMessages([]);
      setChatInput('');
      setChatError(null);
      lastActiveListingIdRef.current = null;
    }

    if (!userUid) {
      setSelectedChatId(null);
      return;
    }

    if (activeListing && activeListing.ownerId !== userUid) {
      const existing = threads.find(
        (t) =>
          t.listingId === activeListing.id &&
          (t.buyerId === userUid || t.sellerOwnerId === userUid)
      );
      if (existing) {
        setSelectedChatId(existing.id);
      } else if (lastActiveListingIdRef.current !== activeListing.id || accountChanged) {
        const generatedId = `chat_${activeListing.id}_${userUid}`.replace(/[^a-zA-Z0-9_-]/g, '_');
        setSelectedChatId(generatedId);
      }
      lastActiveListingIdRef.current = activeListing.id;
    } else if (accountChanged) {
      setSelectedChatId(null);
    }
  }, [activeListing, userUid, threads]);

  const activeThread = useMemo(
    () => threads.find((t) => t.id === selectedChatId) || null,
    [threads, selectedChatId]
  );

  // Subscribe & fetch messages immediately whenever a thread is selected (no blocking gate!)
  useEffect(() => {
    setServerMessages([]);
    setPendingMessages([]);
    setChatError(null);
    loadedThreadIdRef.current = null;
    seenMsgIdsRef.current = new Set();

    if (!userUid || !selectedChatId) {
      setIsLoadingMessages(false);
      return;
    }

    let active = true;
    const currentChatId = selectedChatId;
    setIsLoadingMessages(true);

    const msgsQuery = query(
      collection(db, 'chats', currentChatId, 'messages'),
      orderBy('createdAt', 'asc'),
      limit(120)
    );

    const handleMsgsSnap = (snap: any) => {
      if (!active) return;
      const msgs: ChatMessageItem[] = [];
      let hasNewIncoming = false;
      const isInitialForThread = loadedThreadIdRef.current !== currentChatId;

      snap.forEach((d: any) => {
        const data = d.data() || {};
        const senderId = String(data.senderId || '');
        const createdAt = normalizeCreatedAt(data.createdAt);

        if (!isInitialForThread && !seenMsgIdsRef.current.has(d.id) && senderId && senderId !== userUid) {
          hasNewIncoming = true;
        }
        seenMsgIdsRef.current.add(d.id);

        msgs.push({
          id: d.id,
          senderId,
          senderName: String(data.senderName || 'User'),
          text: String(data.text || ''),
          createdAt,
          status: 'sent',
        });
      });

      msgs.sort((a, b) => a.createdAt - b.createdAt);

      if (hasNewIncoming) {
        playNotificationSound('message');
      }

      loadedThreadIdRef.current = currentChatId;
      setServerMessages(msgs);

      // Reconcile optimistic messages that are now persisted on the server
      const serverIdSet = new Set(msgs.map((m) => m.id));
      setPendingMessages((prev) =>
        prev.filter((pm) => !(pm.serverId && serverIdSet.has(pm.serverId)))
      );

      setIsLoadingMessages(false);
      setChatError(null);
    };

    getDocs(msgsQuery)
      .then(handleMsgsSnap)
      .catch(() => {
        if (active) setIsLoadingMessages(false);
      });

    const unsub = onSnapshot(
      msgsQuery,
      handleMsgsSnap,
      () => {
        if (active) setIsLoadingMessages(false);
      }
    );

    const pollInterval = window.setInterval(() => {
      getDocs(msgsQuery).then(handleMsgsSnap).catch(() => {});
    }, 3500);

    return () => {
      active = false;
      unsub();
      window.clearInterval(pollInterval);
    };
  }, [selectedChatId, userUid]);

  const targetListing: Listing | null = useMemo(() => {
    if (activeThread) {
      const fromCatalog = allListings.find((l) => l.id === activeThread.listingId);
      if (fromCatalog) return fromCatalog;
    }
    if (activeListing) {
      const expectedId = `chat_${activeListing.id}_${userUid}`.replace(/[^a-zA-Z0-9_-]/g, '_');
      if (
        !activeThread ||
        activeThread.listingId === activeListing.id ||
        selectedChatId === expectedId
      ) {
        return activeListing;
      }
    }
    return null;
  }, [activeThread, allListings, activeListing, userUid, selectedChatId]);

  const isSellerInThread = Boolean(
    userUid &&
      ((activeThread?.sellerOwnerId && activeThread.sellerOwnerId === userUid) ||
        (targetListing?.ownerId && targetListing.ownerId === userUid))
  );

  const otherPartyId = useMemo(() => {
    if (!selectedChatId || !userUid) return null;
    if (isSellerInThread) {
      return activeThread?.buyerId && activeThread.buyerId !== userUid ? activeThread.buyerId : null;
    }
    return (
      (activeThread?.sellerOwnerId && activeThread.sellerOwnerId !== userUid
        ? activeThread.sellerOwnerId
        : null) ||
      (targetListing?.ownerId && targetListing.ownerId !== userUid ? targetListing.ownerId : null)
    );
  }, [selectedChatId, userUid, isSellerInThread, activeThread, targetListing]);

  // Listen to live presence for the other user in the open WhatsApp chat
  useEffect(() => {
    setOtherPresence(null);
    if (!otherPartyId) return;

    const unsub = onSnapshot(
      doc(db, 'presence', otherPartyId),
      (snap) => {
        if (snap.exists()) {
          setOtherPresence(snap.data() as Partial<UserPresenceRecord>);
        } else {
          setOtherPresence(null);
        }
      },
      () => {}
    );
    return () => unsub();
  }, [otherPartyId]);

  const displayedMessages = useMemo(() => {
    const serverIds = new Set(serverMessages.map((m) => m.id));
    const unresolvedPending = pendingMessages.filter(
      (pm) => !(pm.serverId && serverIds.has(pm.serverId))
    );
    return [...serverMessages, ...unresolvedPending].sort((a, b) => a.createdAt - b.createdAt);
  }, [serverMessages, pendingMessages]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [displayedMessages.length, selectedChatId]);

  const filteredThreads = useMemo(() => {
    let list = threads;
    if (userUid) {
      if (chatFilter === 'buying') {
        list = list.filter((t) => t.buyerId === userUid);
      } else if (chatFilter === 'selling') {
        list = list.filter((t) => t.sellerOwnerId === userUid);
      }
    }
    if (searchChatQuery.trim()) {
      const q = searchChatQuery.toLowerCase();
      list = list.filter(
        (t) =>
          (t.listingTitle || '').toLowerCase().includes(q) ||
          (t.sellerName || '').toLowerCase().includes(q) ||
          (t.buyerName || '').toLowerCase().includes(q) ||
          (t.lastMessage || '').toLowerCase().includes(q)
      );
    }
    return list;
  }, [threads, chatFilter, userUid, searchChatQuery]);

  const deliverMessage = async (
    textToSend: string,
    existingFailedTempId?: string
  ) => {
    const trimmed = textToSend.trim();
    if (!trimmed || !selectedChatId) return;

    const uid = auth.currentUser?.uid || userUid;
    if (!uid) {
      onOpenAuth();
      return;
    }

    const tempId =
      existingFailedTempId ||
      `opt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const msgTime = Date.now();

    const optimisticMsg: ChatMessageItem = {
      id: tempId,
      senderId: uid,
      senderName: currentUserName.slice(0, 100),
      text: trimmed.slice(0, 1000),
      createdAt: msgTime,
      status: 'sending',
    };

    if (existingFailedTempId) {
      setPendingMessages((prev) =>
        prev.map((m) => (m.id === existingFailedTempId ? { ...m, status: 'sending' } : m))
      );
    } else {
      setChatInput('');
      setPendingMessages((prev) => [...prev, optimisticMsg]);
    }
    setChatError(null);

    const chatTitle =
      activeThread?.listingTitle || targetListing?.title || 'Product Inquiry';
    const chatPrice =
      activeThread?.listingPrice ?? targetListing?.price ?? 0;
    const chatImage =
      activeThread?.listingImage || targetListing?.imageUrl || '';
    const listingId =
      activeThread?.listingId || targetListing?.id || 'general';

    const sellerOwnerId =
      activeThread?.sellerOwnerId ??
      (targetListing?.ownerId && targetListing.ownerId !== uid ? targetListing.ownerId : null);
    const sellerName =
      isSellerInThread && currentUserName !== 'Customer'
        ? currentUserName
        : activeThread?.sellerName || targetListing?.seller?.name || 'Seller';

    const buyerId =
      activeThread?.buyerId ||
      (sellerOwnerId === uid ? '' : uid);
    const buyerName =
      !isSellerInThread
        ? (activeThread?.buyerName && activeThread.buyerName !== 'Customer'
            ? activeThread.buyerName
            : currentUserName)
        : activeThread?.buyerName || 'Customer';

    const participantIds = Array.from(
      new Set(
        [
          ...(activeThread?.participantIds || []),
          uid,
          buyerId,
          ...(sellerOwnerId ? [sellerOwnerId] : []),
        ].filter(Boolean)
      )
    );

    const nowIso = new Date().toISOString();

    const threadPayload: Omit<ChatThread, 'id'> = {
      listingId: listingId.slice(0, 128),
      listingTitle: chatTitle.slice(0, 150),
      listingPrice: Number(chatPrice) || 0,
      listingImage: chatImage,
      sellerName: sellerName.slice(0, 100),
      sellerOwnerId,
      buyerName: buyerName.slice(0, 100),
      buyerId,
      participantIds,
      lastMessage: trimmed.slice(0, 500),
      updatedAt: nowIso,
    };

    try {
      await setDoc(doc(db, 'chats', selectedChatId), threadPayload, { merge: true });

      const msgRef = await addDoc(collection(db, 'chats', selectedChatId, 'messages'), {
        senderId: uid,
        senderName: currentUserName.slice(0, 100),
        text: trimmed.slice(0, 1000),
        createdAt: msgTime,
      });

      seenMsgIdsRef.current.add(msgRef.id);

      const persistedMsg: ChatMessageItem = {
        id: msgRef.id,
        senderId: uid,
        senderName: currentUserName.slice(0, 100),
        text: trimmed.slice(0, 1000),
        createdAt: msgTime,
        status: 'sent',
      };

      setServerMessages((prev) =>
        prev.some((m) => m.id === msgRef.id)
          ? prev
          : [...prev, persistedMsg].sort((a, b) => a.createdAt - b.createdAt)
      );
      setPendingMessages((prev) => prev.filter((m) => m.id !== tempId));

      mergeThreads([{ id: selectedChatId, ...threadPayload }]);
    } catch (err) {
      console.error('Chat send failed:', err);
      setPendingMessages((prev) =>
        prev.map((m) => (m.id === tempId ? { ...m, status: 'failed' } : m))
      );
      setChatError('Some messages could not be delivered. Tap retry on the message.');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    deliverMessage(chatInput);
    inputRef.current?.focus();
  };

  if (!userUid) {
    return (
      <div className="max-w-lg mx-auto px-4 py-10 animate-fade-in space-y-4">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[40px] inline-flex items-center gap-2 text-sm font-semibold text-zinc-700 dark:text-zinc-200 hover:text-[#00B53F] transition cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Marketplace</span>
        </button>

        <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-7 text-center shadow-xs space-y-3.5">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-[#00B53F] flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6" />
          </div>
          <h1 className="font-display text-lg font-bold text-zinc-950 dark:text-white">
            Sign In to Open Messages
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-xs mx-auto leading-relaxed">
            Chat directly with buyers and sellers in real time, negotiate prices, and arrange pickup.
          </p>
          <button
            type="button"
            onClick={onOpenAuth}
            className="h-11 px-6 rounded-xl bg-[#00B53F] hover:bg-[#009b35] text-white text-xs font-bold transition shadow-xs cursor-pointer"
          >
            Sign In to Messages
          </button>
        </div>
      </div>
    );
  }

  const otherDisplayName = isSellerInThread
    ? activeThread?.buyerName || 'Buyer'
    : activeThread?.sellerName || targetListing?.seller?.name || 'Seller';

  const isOtherOnline = otherPresence
    ? isPresenceOnline(otherPresence)
    : Boolean(targetListing?.sellerLastSeen && Date.now() - targetListing.sellerLastSeen < 180000);

  const presenceSubtitle = isOtherOnline
    ? 'online'
    : otherPresence?.lastSeenAt
    ? formatLastSeen(otherPresence.lastSeenAt, true).label
    : targetListing
    ? formatLastSeen(targetListing.sellerLastSeen, targetListing.seller.isVerified).label
    : isSellerInThread
    ? 'Buyer'
    : 'Seller';

  const activeChips = isSellerInThread ? QUICK_SELLER_CHIPS : QUICK_BUYER_CHIPS;

  return (
    <div className="max-w-7xl mx-auto px-2 sm:px-6 lg:px-8 py-3 sm:py-5 animate-fade-in">
      {/* Compact Page Breadcrumb */}
      <div className="flex items-center justify-between gap-3 mb-2.5 px-1">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[40px] inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-zinc-700 dark:text-zinc-200 hover:text-[#00B53F] transition cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>
          <span className="h-4 w-px bg-zinc-200 dark:bg-zinc-800 shrink-0" aria-hidden="true" />
          <h1 className="font-display text-sm sm:text-base font-bold text-zinc-950 dark:text-white flex items-center gap-2 truncate">
            <MessageSquare className="w-4 h-4 text-[#00a884] shrink-0" />
            <span>Messages</span>
          </h1>
        </div>
        <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 tabular-nums shrink-0">
          {threads.length} {threads.length === 1 ? 'chat' : 'chats'}
        </span>
      </div>

      {/* WhatsApp-Style 2-Pane Messenger Container */}
      <div className="bg-white dark:bg-[#111b21] rounded-2xl overflow-hidden shadow-sm border border-zinc-200 dark:border-zinc-800 flex h-[calc(100dvh-165px)] min-h-[420px] md:h-[calc(100dvh-180px)] md:max-h-[760px]">
        {/* Left Pane: Chats Inbox */}
        <aside
          className={`w-full md:w-[340px] lg:w-[370px] border-r border-zinc-200 dark:border-zinc-800 flex-col overflow-hidden bg-white dark:bg-[#111b21] ${
            selectedChatId ? 'hidden md:flex' : 'flex'
          }`}
        >
          {/* Inbox Top Header & Search */}
          <div className="px-3.5 pt-3.5 pb-2.5 border-b border-zinc-200/80 dark:border-zinc-800 space-y-2.5 bg-zinc-50/70 dark:bg-[#202c33]">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold text-zinc-950 dark:text-white tracking-tight">
                Chats
              </h2>

              <div className="flex items-center gap-1 p-0.5 rounded-lg bg-zinc-200/70 dark:bg-[#111b21]">
                {(['all', 'buying', 'selling'] as const).map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => setChatFilter(chip)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition cursor-pointer ${
                      chatFilter === chip
                        ? 'bg-white dark:bg-[#00a884] text-zinc-950 dark:text-white shadow-2xs'
                        : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                    }`}
                  >
                    {chip === 'all' ? 'All' : chip === 'buying' ? 'Buying' : 'Selling'}
                  </button>
                ))}
              </div>
            </div>

            <div className="relative flex items-center">
              <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 pointer-events-none" />
              <input
                type="text"
                value={searchChatQuery}
                onChange={(e) => setSearchChatQuery(e.target.value)}
                placeholder="Search contacts or items..."
                className="w-full h-9 pl-8 pr-8 bg-white dark:bg-[#111b21] border border-zinc-200 dark:border-zinc-700/70 rounded-lg text-xs text-zinc-950 dark:text-white placeholder:text-zinc-400 focus:outline-none focus:border-[#00a884]"
              />
              {searchChatQuery && (
                <button
                  type="button"
                  onClick={() => setSearchChatQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Threads List */}
          <div className="flex-1 overflow-y-auto divide-y divide-zinc-100 dark:divide-zinc-800/70">
            {isLoadingThreads && threads.length === 0 ? (
              <div className="py-12 flex flex-col items-center justify-center gap-2.5">
                <OzaraSpinnerRing size="sm" />
                <span className="text-xs text-zinc-500 dark:text-zinc-400">Loading chats...</span>
              </div>
            ) : filteredThreads.length === 0 ? (
              <div className="text-center py-12 px-5 space-y-3">
                <div className="w-12 h-12 rounded-full bg-zinc-100 dark:bg-[#202c33] flex items-center justify-center mx-auto text-zinc-400 dark:text-zinc-500">
                  <MessageCircle className="w-6 h-6 stroke-[1.75]" />
                </div>
                <div>
                  <h3 className="text-xs font-bold text-zinc-900 dark:text-white mb-1">
                    {chatFilter === 'selling'
                      ? 'No buyer inquiries yet'
                      : chatFilter === 'buying'
                      ? 'No seller chats yet'
                      : searchChatQuery.trim()
                      ? 'No matching chats'
                      : 'No conversations yet'}
                  </h3>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400 max-w-[220px] mx-auto">
                    {searchChatQuery.trim()
                      ? 'Try searching a different seller name or product title.'
                      : 'Open any product and tap Message Seller to start chatting.'}
                  </p>
                </div>
                {!searchChatQuery.trim() && (
                  <button
                    type="button"
                    onClick={() => (onBrowseMarketplace ? onBrowseMarketplace() : onBack())}
                    className="h-10 px-4 rounded-xl bg-[#00a884] hover:bg-[#008f72] text-white text-xs font-bold transition shadow-2xs inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    <span>Browse Marketplace</span>
                  </button>
                )}
              </div>
            ) : (
              filteredThreads.map((t) => {
                const amSeller = Boolean(userUid && t.sellerOwnerId === userUid);
                const otherName = amSeller ? t.buyerName : t.sellerName;
                const isSelected = selectedChatId === t.id;

                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setChatError(null);
                      setSelectedChatId(t.id);
                    }}
                    className={`w-full min-h-[68px] text-left px-3.5 py-3 flex items-center gap-3 transition cursor-pointer ${
                      isSelected
                        ? 'bg-emerald-50/90 dark:bg-[#2a3942]'
                        : 'hover:bg-zinc-50 dark:hover:bg-[#202c33]/70'
                    }`}
                  >
                    {/* Circular Avatar + Item Badge */}
                    <div className="relative shrink-0">
                      {t.listingImage ? (
                        <img
                          src={t.listingImage}
                          alt={t.listingTitle}
                          className="w-12 h-12 rounded-full object-cover bg-zinc-100 dark:bg-zinc-800 border border-zinc-200/70 dark:border-zinc-700"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-full bg-[#00a884]/15 text-[#00a884] flex items-center justify-center font-bold text-base">
                          {otherName.charAt(0).toUpperCase()}
                        </div>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[13px] font-bold text-zinc-950 dark:text-zinc-100 truncate">
                          {otherName}
                        </span>
                        <span
                          className={`text-[10px] shrink-0 tabular-nums ${
                            isSelected
                              ? 'text-[#00a884] font-semibold'
                              : 'text-zinc-400 dark:text-zinc-500'
                          }`}
                        >
                          {formatChatListTime(t.updatedAt)}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 text-[11px] text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                        <span className="truncate font-medium text-zinc-700 dark:text-zinc-300">
                          {t.listingTitle}
                        </span>
                        {t.listingPrice > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums text-[#00a884] font-semibold shrink-0">
                              {Math.round(t.listingPrice).toLocaleString()}
                            </span>
                          </>
                        )}
                      </div>

                      <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                        {t.lastMessage || (amSeller ? 'New buyer inquiry' : 'Tap to message')}
                      </p>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Right Pane: WhatsApp Active Conversation */}
        <section
          className={`flex-1 flex-col overflow-hidden ${
            selectedChatId ? 'flex' : 'hidden md:flex'
          }`}
        >
          {selectedChatId ? (
            <>
              {/* WhatsApp-Style Chat Header */}
              <div className="px-3 sm:px-4 py-2.5 bg-zinc-50 dark:bg-[#202c33] border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => setSelectedChatId(null)}
                    className="md:hidden min-w-[40px] min-h-[40px] -ml-1 rounded-full hover:bg-zinc-200/70 dark:hover:bg-zinc-700/60 text-zinc-700 dark:text-zinc-200 flex items-center justify-center cursor-pointer shrink-0"
                    aria-label="Back to chats"
                  >
                    <ArrowLeft className="w-5 h-5" />
                  </button>

                  {/* Contact Avatar */}
                  <div className="relative shrink-0">
                    {targetListing?.imageUrl || activeThread?.listingImage ? (
                      <img
                        src={targetListing?.imageUrl || activeThread?.listingImage}
                        alt={otherDisplayName}
                        className="w-10 h-10 rounded-full object-cover bg-zinc-200 dark:bg-zinc-700"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-full bg-[#00a884] text-white flex items-center justify-center font-bold text-sm">
                        {otherDisplayName.charAt(0).toUpperCase()}
                      </div>
                    )}
                    {isOtherOnline && (
                      <span
                        title="Online now"
                        className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-[#00B53F] ring-2 ring-zinc-50 dark:ring-[#202c33]"
                      />
                    )}
                  </div>

                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-zinc-950 dark:text-zinc-100 truncate">
                      {otherDisplayName}
                    </h3>
                    <p className="text-[11px] truncate flex items-center gap-1.5">
                      <span
                        className={
                          isOtherOnline
                            ? 'text-[#00a884] font-semibold'
                            : 'text-zinc-500 dark:text-zinc-400'
                        }
                      >
                        {presenceSubtitle}
                      </span>
                      {targetListing && (
                        <>
                          <span aria-hidden="true" className="text-zinc-400">·</span>
                          <span className="text-zinc-500 dark:text-zinc-400 truncate">
                            {formatProductSpent(targetListing.productAge, targetListing.condition)}
                          </span>
                        </>
                      )}
                    </p>
                  </div>
                </div>

                {/* Call & Phone Actions */}
                <div className="flex items-center gap-1.5 shrink-0">
                  {targetListing && targetListing.ownerId !== userUid && (
                    <>
                      <button
                        type="button"
                        onClick={() => onStartCall(targetListing)}
                        className="h-9 px-3 rounded-full bg-[#00a884]/12 hover:bg-[#00a884]/20 text-[#00a884] text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer"
                        title="Start Voice or Video Call"
                      >
                        <Video className="w-4 h-4" />
                        <span className="hidden sm:inline">Call</span>
                      </button>
                      {targetListing.seller?.phone && (
                        <a
                          href={`tel:${targetListing.seller.phone.replace(/\s+/g, '')}`}
                          className="h-9 px-2.5 rounded-full bg-zinc-200/70 dark:bg-[#2a3942] hover:bg-zinc-300/70 dark:hover:bg-[#374751] text-zinc-800 dark:text-zinc-100 text-xs font-semibold inline-flex items-center gap-1.5 transition"
                          title={`Dial ${targetListing.seller.phone}`}
                        >
                          <Phone className="w-3.5 h-3.5 text-[#00a884]" />
                          <span className="hidden lg:inline">{targetListing.seller.phone}</span>
                        </a>
                      )}
                    </>
                  )}
                </div>
              </div>

              {/* Compact Item Context Bar */}
              {(targetListing || activeThread) && (
                <div className="px-3 sm:px-4 py-2 bg-white/95 dark:bg-[#111b21] border-b border-zinc-200/80 dark:border-zinc-800 flex items-center justify-between gap-3 shrink-0">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {(targetListing?.imageUrl || activeThread?.listingImage) && (
                      <img
                        src={targetListing?.imageUrl || activeThread?.listingImage}
                        alt={targetListing?.title || activeThread?.listingTitle || 'Item'}
                        className="w-9 h-9 rounded-lg object-cover shrink-0 bg-zinc-200 dark:bg-zinc-800"
                      />
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                        {targetListing?.title || activeThread?.listingTitle}
                      </p>
                      <p className="text-xs font-bold font-mono tabular-nums text-[#00a884]">
                        {formatUgx(targetListing?.price ?? activeThread?.listingPrice ?? 0)}
                      </p>
                    </div>
                  </div>

                  {targetListing && onViewListing ? (
                    <button
                      type="button"
                      onClick={() => onViewListing(targetListing)}
                      className="h-8 px-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 hover:border-[#00a884] text-[11px] font-semibold text-zinc-700 dark:text-zinc-200 inline-flex items-center gap-1 transition cursor-pointer shrink-0"
                    >
                      <span>View Item</span>
                      <ExternalLink className="w-3 h-3" />
                    </button>
                  ) : (
                    <span className="text-[11px] text-zinc-500 dark:text-zinc-400 shrink-0">
                      {isSellerInThread ? 'Your Item' : 'Direct Chat'}
                    </span>
                  )}
                </div>
              )}

              {chatError && (
                <div className="px-4 py-2 bg-red-50 dark:bg-red-950/60 border-b border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-xs flex items-center justify-between gap-2 shrink-0">
                  <span>{chatError}</span>
                  <button
                    type="button"
                    onClick={() => setChatError(null)}
                    className="text-red-600 dark:text-red-300 hover:underline font-semibold cursor-pointer"
                  >
                    Dismiss
                  </button>
                </div>
              )}

              {/* WhatsApp Message Canvas */}
              <div
                ref={scrollRef}
                className="flex-1 overflow-y-auto px-3 sm:px-6 py-4 space-y-2 bg-[#efeae2] dark:bg-[#0b141a]"
              >
                {isLoadingMessages && displayedMessages.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center gap-2.5 py-10">
                    <OzaraSpinnerRing size="sm" />
                    <span className="text-xs text-zinc-600 dark:text-zinc-400">
                      Syncing messages...
                    </span>
                  </div>
                ) : displayedMessages.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center py-10 px-4">
                    <div className="max-w-xs rounded-xl bg-white/90 dark:bg-[#1f2c34] border border-zinc-200/70 dark:border-zinc-700/40 px-4 py-3 shadow-2xs space-y-1">
                      <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                        Say hello to {otherDisplayName}
                      </p>
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400 leading-relaxed">
                        Send a quick message or tap a reply below to start chatting.
                      </p>
                    </div>
                  </div>
                ) : (
                  displayedMessages.map((m, idx) => {
                    const isMe = m.senderId === userUid;
                    const dayLabel = getMessageDayLabel(m.createdAt);
                    const prevDayLabel =
                      idx > 0 ? getMessageDayLabel(displayedMessages[idx - 1].createdAt) : null;
                    const showDayDivider = idx === 0 || dayLabel !== prevDayLabel;

                    return (
                      <React.Fragment key={m.id}>
                        {showDayDivider && (
                          <div className="flex justify-center py-2">
                            <span className="px-3 py-1 rounded-lg bg-white/85 dark:bg-[#182229] text-[11px] font-medium text-zinc-600 dark:text-zinc-300 shadow-2xs">
                              {dayLabel}
                            </span>
                          </div>
                        )}

                        <div className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                          <div
                            className={`max-w-[82%] sm:max-w-[70%] rounded-2xl px-3.5 py-2 text-[13px] shadow-2xs leading-relaxed whitespace-pre-wrap break-words ${
                              isMe
                                ? 'bg-[#d9fdd3] text-zinc-900 dark:bg-[#005c4b] dark:text-zinc-50 rounded-tr-xs'
                                : 'bg-white text-zinc-900 dark:bg-[#202c33] dark:text-zinc-100 rounded-tl-xs'
                            }`}
                          >
                            {!isMe &&
                              (idx === 0 || displayedMessages[idx - 1].senderId !== m.senderId) && (
                                <p className="text-[11px] font-semibold text-[#00a884] mb-0.5">
                                  {m.senderName || otherDisplayName}
                                </p>
                              )}

                            <span>{m.text}</span>

                            <div className="mt-1 flex items-center justify-end gap-1.5 text-[10px] tabular-nums text-zinc-500 dark:text-zinc-300/75">
                              <span>{formatMessageClockTime(m.createdAt)}</span>
                              {isMe &&
                                (m.status === 'sending' ? (
                                  <Clock className="w-3 h-3 opacity-80" aria-label="Sending" />
                                ) : m.status === 'failed' ? (
                                  <button
                                    type="button"
                                    onClick={() => deliverMessage(m.text, m.id)}
                                    className="inline-flex items-center gap-1 text-red-600 dark:text-red-300 font-semibold hover:underline cursor-pointer"
                                    title="Tap to retry sending"
                                  >
                                    <AlertCircle className="w-3 h-3" />
                                    <RotateCw className="w-2.5 h-2.5" />
                                    <span>Retry</span>
                                  </button>
                                ) : (
                                  <CheckCheck
                                    className="w-3.5 h-3.5 text-[#53bdeb]"
                                    aria-label="Delivered"
                                  />
                                ))}
                            </div>
                          </div>
                        </div>
                      </React.Fragment>
                    );
                  })
                )}
              </div>

              {/* Quick Replies Strip */}
              <div className="px-3 py-2 bg-zinc-50 dark:bg-[#111b21] border-t border-zinc-200/80 dark:border-zinc-800 flex items-center gap-1.5 overflow-x-auto scrollbar-none shrink-0">
                {activeChips.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => deliverMessage(chip)}
                    className="h-7 px-3 rounded-lg bg-white dark:bg-[#202c33] hover:bg-emerald-50 dark:hover:bg-[#2a3942] border border-zinc-200 dark:border-zinc-700/70 text-[11px] font-medium text-zinc-700 dark:text-zinc-200 whitespace-nowrap transition cursor-pointer shrink-0"
                  >
                    {chip}
                  </button>
                ))}
              </div>

              {/* WhatsApp Rounded Composer Bar */}
              <form
                onSubmit={handleSubmit}
                className="px-3 py-2.5 bg-[#f0f2f5] dark:bg-[#202c33] border-t border-zinc-200 dark:border-zinc-800 flex items-center gap-2 shrink-0"
              >
                <input
                  ref={inputRef}
                  type="text"
                  placeholder="Type a message..."
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  className="flex-1 h-11 bg-white dark:bg-[#2a3942] border border-zinc-200/80 dark:border-zinc-700/50 rounded-full px-4 text-xs sm:text-sm text-zinc-900 dark:text-white placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-[#00a884]/35"
                />
                <button
                  type="submit"
                  disabled={!chatInput.trim()}
                  className="w-11 h-11 rounded-full bg-[#00a884] hover:bg-[#008f72] disabled:opacity-45 text-white flex items-center justify-center transition shadow-xs cursor-pointer shrink-0"
                  aria-label="Send message"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center bg-[#efeae2]/50 dark:bg-[#0b141a]">
              <div className="w-16 h-16 rounded-full bg-[#00a884]/12 text-[#00a884] flex items-center justify-center mb-4">
                <MessageSquare className="w-8 h-8 stroke-[1.6]" />
              </div>
              <h3 className="font-display text-base font-bold text-zinc-900 dark:text-zinc-100">
                Ozara Express Messenger
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1.5 max-w-xs leading-relaxed">
                Select any conversation on the left to chat directly with buyers and sellers in real time.
              </p>
              <button
                type="button"
                onClick={() => (onBrowseMarketplace ? onBrowseMarketplace() : onBack())}
                className="mt-5 h-10 px-4 rounded-xl bg-[#00a884] hover:bg-[#008f72] text-white text-xs font-bold inline-flex items-center gap-1.5 transition shadow-xs cursor-pointer"
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                <span>Browse Marketplace</span>
              </button>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
