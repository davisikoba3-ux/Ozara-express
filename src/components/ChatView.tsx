import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Send, Phone, MessageSquare, ArrowLeft, Video, Lock, Headphones, Search, MessageCircle, ShoppingBag } from 'lucide-react';
import { Listing } from '../types';
import { db, auth } from '../firebase';
import { playNotificationSound } from '../utils/sound';
import { formatLastSeen, formatProductSpent } from '../utils/presence';
import { isPresenceOnline, UserPresenceRecord } from '../hooks/useUserPresence';
import {
  collection,
  doc,
  setDoc,
  addDoc,
  onSnapshot,
  query,
  where,
  orderBy,
  limit,
} from 'firebase/firestore';

interface ChatViewProps {
  activeListing: Listing | null;
  allListings: Listing[];
  userUid: string | null;
  userEmail?: string | null;
  initialSupportMode?: boolean;
  onStartCall: (listing: Listing) => void;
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

interface FirestoreMsg {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  createdAt: number;
}

const QUICK_BUYER_CHIPS = [
  'Is this still available?',
  "What's your last price?",
  'Where is your location?',
  'Can I inspect it today?',
];

const QUICK_SELLER_CHIPS = [
  'Yes, still available!',
  'My last price is slightly negotiable.',
  'Call me so we arrange pickup.',
  'Still in great condition.',
];

const formatUgx = (amount: number): string => {
  if (!amount || amount <= 0) return 'Contact for price';
  return `UGX ${Math.round(amount).toLocaleString()}`;
};

export const ChatView: React.FC<ChatViewProps> = ({
  activeListing,
  allListings,
  userUid,
  userEmail,
  initialSupportMode = false,
  onStartCall,
  onOpenAuth,
  onChatsCountChange,
  onBrowseMarketplace,
  onBack,
}) => {
  const [threads, setThreads] = useState<ChatThread[]>([]);
  const [selectedChatId, setSelectedChatId] = useState<string | null>(null);
  const [createdChatIds, setCreatedChatIds] = useState<Set<string>>(() => new Set());
  const [threadMessages, setThreadMessages] = useState<FirestoreMsg[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [searchChatQuery, setSearchChatQuery] = useState('');
  const [chatFilter, setChatFilter] = useState<'all' | 'buying' | 'selling'>('all');
  const [adminOnlineCount, setAdminOnlineCount] = useState<number>(0);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  // Real-time check if any Admin is online (used only inside an explicit Support chat)
  useEffect(() => {
    if (!initialSupportMode && !(selectedChatId && selectedChatId.startsWith('chat_support_'))) {
      return;
    }
    const q = query(
      collection(db, 'presence'),
      where('isAdmin', '==', true),
      limit(20)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        let count = 0;
        snap.forEach((d) => {
          const data = d.data() as Partial<UserPresenceRecord>;
          if (isPresenceOnline(data)) count += 1;
        });
        setAdminOnlineCount(count);
      },
      () => {}
    );
    return () => unsub();
  }, [initialSupportMode, selectedChatId]);

  const isAdminOnline = adminOnlineCount > 0;
  const currentUserName = userEmail ? userEmail.split('@')[0] : 'Customer';

  // Keep buyer-seller inbox purely Jiji-style (support threads only shown if opened via Support)
  const marketplaceThreads = useMemo(
    () => threads.filter((t) => !t.id.startsWith('chat_support_') && t.listingId !== 'support'),
    [threads]
  );

  const filteredThreads = useMemo(() => {
    let list = initialSupportMode ? threads : marketplaceThreads;
    if (!initialSupportMode && userUid) {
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
          t.listingTitle.toLowerCase().includes(q) ||
          t.sellerName.toLowerCase().includes(q) ||
          t.buyerName.toLowerCase().includes(q) ||
          t.lastMessage.toLowerCase().includes(q)
      );
    }
    return list;
  }, [threads, marketplaceThreads, initialSupportMode, chatFilter, userUid, searchChatQuery]);

  // Reset state immediately when account changes or signs out
  useEffect(() => {
    setThreads([]);
    setThreadMessages([]);
    setCreatedChatIds(new Set());
    setChatInput('');
    setChatError(null);
    if (!userUid) {
      setSelectedChatId(null);
      return;
    }
    if (initialSupportMode) {
      setSelectedChatId(`chat_support_${userUid}`.replace(/[^a-zA-Z0-9_-]/g, '_'));
    } else if (activeListing && activeListing.ownerId !== userUid) {
      const chatId = `chat_${activeListing.id}_${userUid}`.replace(/[^a-zA-Z0-9_-]/g, '_');
      setSelectedChatId(chatId);
    } else {
      setSelectedChatId(null);
    }
  }, [activeListing, initialSupportMode, userUid]);

  // Listen ONLY to chat threads belonging to the currently signed-in account
  useEffect(() => {
    if (!userUid) {
      setThreads([]);
      return;
    }

    const q = query(
      collection(db, 'chats'),
      where('participantIds', 'array-contains', userUid),
      limit(30)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: ChatThread[] = [];
        snap.forEach((d) => {
          const data = d.data();
          list.push({
            id: d.id,
            listingId: data.listingId,
            listingTitle: data.listingTitle,
            listingPrice: data.listingPrice || 0,
            listingImage: data.listingImage || '',
            sellerName: data.sellerName || 'Seller',
            sellerOwnerId: data.sellerOwnerId || null,
            buyerName: data.buyerName || 'Customer',
            buyerId: data.buyerId || '',
            participantIds: Array.isArray(data.participantIds) ? data.participantIds : [],
            lastMessage: data.lastMessage || '',
            updatedAt: data.updatedAt || '',
          });
        });
        setThreads(list);
        const buyerSellerCount = list.filter(
          (t) => !t.id.startsWith('chat_support_') && t.listingId !== 'support'
        ).length;
        onChatsCountChange?.(buyerSellerCount);
      },
      () => {
        setChatError('Unable to load your conversations right now.');
      }
    );
    return () => unsub();
  }, [userUid, onChatsCountChange]);

  const activeThread = threads.find((t) => t.id === selectedChatId) || null;
  const threadDocReady = Boolean(
    selectedChatId && (activeThread || createdChatIds.has(selectedChatId))
  );

  // Attach messages listener ONLY once the parent /chats/{selectedChatId} doc exists
  // (avoids permission-denied listener crash before the first message creates the thread)
  useEffect(() => {
    if (!userUid || !selectedChatId || !threadDocReady) {
      setThreadMessages([]);
      return;
    }

    const msgsQuery = query(
      collection(db, 'chats', selectedChatId, 'messages'),
      orderBy('createdAt', 'asc'),
      limit(50)
    );
    const unsub = onSnapshot(
      msgsQuery,
      (snap) => {
        const msgs: FirestoreMsg[] = [];
        let hasNewIncoming = false;
        snap.forEach((d) => {
          const data = d.data();
          const senderId = data.senderId;
          if (senderId && userUid && senderId !== userUid) {
            hasNewIncoming = true;
          }
          msgs.push({
            id: d.id,
            senderId,
            senderName: data.senderName,
            text: data.text,
            createdAt: data.createdAt,
          });
        });
        if (hasNewIncoming && threadMessages.length > 0 && msgs.length > threadMessages.length) {
          playNotificationSound();
        }
        setThreadMessages(msgs);
        setChatError(null);
      },
      () => {
        setChatError('Could not refresh messages. Please try again.');
      }
    );
    return () => unsub();
  }, [selectedChatId, userUid, threadDocReady]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [threadMessages]);

  if (!userUid) {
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
          <div className="w-14 h-14 rounded-2xl bg-emerald-50 dark:bg-emerald-950 text-[#00B53F] flex items-center justify-center mx-auto mb-4">
            <Lock className="w-7 h-7" />
          </div>
          <h1 className="text-lg font-bold text-gray-900 dark:text-white mb-2">
            Sign In for Messages
          </h1>
          <p className="text-xs text-gray-500 dark:text-gray-400 mb-6">
            Chat directly with buyers and sellers.
          </p>
          <button
            type="button"
            onClick={onOpenAuth}
            className="bg-[#00B53F] hover:bg-[#009b35] text-white px-5 py-2.5 rounded-xl text-xs font-bold transition shadow-xs"
          >
            Sign In / Create Account
          </button>
        </div>
      </div>
    );
  }

  const isSupportChat = Boolean(selectedChatId && selectedChatId.startsWith('chat_support_'));
  const targetListing: Listing | null = isSupportChat
    ? null
    : (activeThread ? allListings.find((l) => l.id === activeThread.listingId) || null : null) ||
      activeListing;

  const isSellerInThread = Boolean(
    !isSupportChat &&
      userUid &&
      ((targetListing?.ownerId && targetListing.ownerId === userUid) ||
        (activeThread?.sellerOwnerId && activeThread.sellerOwnerId === userUid))
  );

  const sendCustomerText = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || !selectedChatId || !auth.currentUser || isSending) return;

    const uid = auth.currentUser.uid;
    const chatTitle = isSupportChat
      ? 'Ozara Express Customer Support'
      : targetListing?.title || activeThread?.listingTitle || 'Product Inquiry';
    const chatPrice = isSupportChat
      ? 0
      : targetListing?.price || activeThread?.listingPrice || 0;
    const chatImage = isSupportChat
      ? ''
      : targetListing?.imageUrl || activeThread?.listingImage || '';
    const sellerName = isSupportChat
      ? 'Ozara Support'
      : targetListing?.seller.name || activeThread?.sellerName || 'Seller';
    const listingId = isSupportChat
      ? 'support'
      : targetListing?.id || activeThread?.listingId || 'general';
    const sellerOwnerId = isSupportChat
      ? null
      : activeThread?.sellerOwnerId ??
        (targetListing?.ownerId && targetListing.ownerId !== uid ? targetListing.ownerId : null);

    const participantIds =
      activeThread?.participantIds && activeThread.participantIds.length > 0
        ? activeThread.participantIds
        : Array.from(new Set([uid, ...(sellerOwnerId ? [sellerOwnerId] : [])]));

    const buyerId = activeThread?.buyerId || uid;
    const buyerName = activeThread?.buyerName || currentUserName;
    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    setIsSending(true);
    setChatError(null);

    try {
      const threadPayload: Omit<ChatThread, 'id'> = {
        listingId: listingId.slice(0, 128),
        listingTitle: chatTitle.slice(0, 150),
        listingPrice: chatPrice,
        listingImage: chatImage,
        sellerName: sellerName.slice(0, 100),
        sellerOwnerId,
        buyerName: buyerName.slice(0, 100),
        buyerId,
        participantIds,
        lastMessage: trimmed.slice(0, 500),
        updatedAt: nowTime,
      };

      await setDoc(doc(db, 'chats', selectedChatId), threadPayload, { merge: true });

      setCreatedChatIds((prev) => {
        if (prev.has(selectedChatId)) return prev;
        const next = new Set(prev);
        next.add(selectedChatId);
        return next;
      });

      const msgTime = Date.now();
      const msgRef = await addDoc(collection(db, 'chats', selectedChatId, 'messages'), {
        senderId: uid,
        senderName: currentUserName.slice(0, 100),
        text: trimmed.slice(0, 1000),
        createdAt: msgTime,
      });

      // Immediately reflect the message & updated thread locally while live listener syncs
      setThreadMessages((prev) =>
        prev.some((m) => m.id === msgRef.id)
          ? prev
          : [
              ...prev,
              {
                id: msgRef.id,
                senderId: uid,
                senderName: currentUserName.slice(0, 100),
                text: trimmed.slice(0, 1000),
                createdAt: msgTime,
              },
            ]
      );
      setThreads((prev) => {
        const updated: ChatThread = { id: selectedChatId, ...threadPayload };
        const next = [updated, ...prev.filter((t) => t.id !== selectedChatId)];
        onChatsCountChange?.(
          next.filter((t) => !t.id.startsWith('chat_support_') && t.listingId !== 'support').length
        );
        return next;
      });
      setChatInput('');
    } catch {
      setChatError('Message could not be sent. Please check your connection and try again.');
    } finally {
      setIsSending(false);
    }
  };

  const handleSendCustomerMessage = (e: React.FormEvent) => {
    e.preventDefault();
    sendCustomerText(chatInput);
  };

  const activeChips = isSellerInThread ? QUICK_SELLER_CHIPS : QUICK_BUYER_CHIPS;

  return (
    <div className="max-w-5xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6 animate-fade-in">
      {/* Clean Single-Row Top Bar */}
      <div className="flex items-center justify-between gap-3 mb-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-zinc-700 dark:text-zinc-200 hover:text-[#00B53F] transition cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>
          <span className="h-4 w-px bg-zinc-200 dark:bg-zinc-800 shrink-0" aria-hidden="true" />
          <h1 className="font-display text-sm sm:text-base font-bold text-zinc-950 dark:text-white flex items-center gap-1.5 truncate">
            {initialSupportMode ? (
              <>
                <Headphones className="w-4 h-4 text-[#00B53F] shrink-0" />
                <span>Ozara Support</span>
              </>
            ) : (
              <>
                <MessageSquare className="w-4 h-4 text-[#00B53F] shrink-0" />
                <span>Messages</span>
              </>
            )}
          </h1>
        </div>

        {!initialSupportMode && (
          <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 shrink-0">
            Buyer &amp; Seller Chats
          </span>
        )}
      </div>

      {/* Main Container */}
      <div className="bg-white dark:bg-zinc-900 rounded-2xl overflow-hidden shadow-xs border border-zinc-200 dark:border-zinc-800 flex flex-col h-[calc(100dvh-210px)] min-h-[460px] max-h-[680px]">
        <div className="flex-1 flex overflow-hidden">
          {/* Left Inbox List (Jiji-style Buyer / Seller threads) */}
          <div
            className={`w-full md:w-80 border-r border-zinc-200 dark:border-zinc-800 flex-col overflow-hidden bg-zinc-50/50 dark:bg-zinc-950/30 ${
              selectedChatId ? 'hidden md:flex' : 'flex'
            }`}
          >
            {/* Search & Real Working Buyer/Seller Filters */}
            <div className="p-3 border-b border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 space-y-2.5">
              <div className="relative">
                <input
                  type="text"
                  value={searchChatQuery}
                  onChange={(e) => setSearchChatQuery(e.target.value)}
                  placeholder="Search sellers, buyers, or items..."
                  className="w-full pl-8 pr-3 py-2 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-full text-xs text-zinc-950 dark:text-white placeholder:text-zinc-400 focus:outline-none focus:border-[#00B53F]"
                />
                <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-2.5 pointer-events-none" />
              </div>

              {!initialSupportMode && (
                <div className="flex items-center gap-1.5">
                  {(['all', 'buying', 'selling'] as const).map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => setChatFilter(chip)}
                      className={`px-3 py-1 rounded-full text-[11px] font-bold transition cursor-pointer capitalize ${
                        chatFilter === chip
                          ? 'bg-[#00B53F] text-white shadow-2xs'
                          : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-700'
                      }`}
                    >
                      {chip === 'all' ? 'All' : chip === 'buying' ? 'Buying' : 'Selling'}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="flex-1 overflow-y-auto p-2.5 space-y-1.5">
              {filteredThreads.length === 0 ? (
                <div className="text-center py-12 px-4 space-y-3">
                  <div className="w-14 h-14 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center mx-auto text-zinc-400 dark:text-zinc-500">
                    <MessageCircle className="w-7 h-7 stroke-[1.75]" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-zinc-900 dark:text-white mb-1">
                      {chatFilter === 'selling'
                        ? 'No buyer inquiries yet'
                        : chatFilter === 'buying'
                        ? 'No seller chats yet'
                        : 'No messages yet'}
                    </h4>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-4 max-w-[210px] mx-auto">
                      {searchChatQuery.trim()
                        ? 'No matching chats.'
                        : 'Tap Message Seller on any item.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => (onBrowseMarketplace ? onBrowseMarketplace() : onBack())}
                    className="bg-[#00B53F] hover:bg-[#009b35] text-white px-4 py-2 rounded-xl text-xs font-bold transition shadow-2xs inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    <span>Browse Marketplace</span>
                  </button>
                </div>
              ) : (
                filteredThreads.map((t) => {
                  const amSeller = Boolean(userUid && t.sellerOwnerId === userUid);
                  const otherName = t.id.startsWith('chat_support_')
                    ? 'Ozara Support'
                    : amSeller
                    ? t.buyerName
                    : t.sellerName;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        setChatError(null);
                        setSelectedChatId(t.id);
                      }}
                      className={`w-full text-left rounded-xl p-2.5 flex items-center gap-3 transition border cursor-pointer ${
                        selectedChatId === t.id
                          ? 'bg-emerald-50/80 dark:bg-emerald-950/40 border-[#00B53F]'
                          : 'bg-white dark:bg-zinc-900 hover:bg-zinc-50 dark:hover:bg-zinc-800/70 border-zinc-200/80 dark:border-zinc-800'
                      }`}
                    >
                      {t.listingImage ? (
                        <img
                          src={t.listingImage}
                          alt={t.listingTitle}
                          className="w-12 h-12 rounded-xl object-cover shrink-0 bg-zinc-100 dark:bg-zinc-800"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-xl bg-emerald-50 dark:bg-emerald-950 text-[#00B53F] flex items-center justify-center font-bold text-sm shrink-0">
                          {otherName.charAt(0).toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-zinc-950 dark:text-white truncate">
                            {otherName}
                          </span>
                          <span className="text-[10px] text-zinc-400 shrink-0 tabular-nums">
                            {t.updatedAt}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-1.5 mt-0.5">
                          <span className="text-[11px] font-medium text-zinc-700 dark:text-zinc-300 truncate">
                            {t.listingTitle}
                          </span>
                          {!t.id.startsWith('chat_support_') && t.listingPrice > 0 && (
                            <span className="text-[10px] font-bold text-[#00B53F] font-mono tabular-nums shrink-0">
                              {Math.round(t.listingPrice).toLocaleString()}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                          {t.lastMessage || (amSeller ? 'New buyer inquiry' : 'Start chatting...')}
                        </p>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Right Active Conversation */}
          <div
            className={`flex-1 flex-col overflow-hidden ${
              selectedChatId ? 'flex' : 'hidden md:flex'
            }`}
          >
            {selectedChatId ? (
              <>
                {/* Subheader */}
                <div className="px-4 py-3 bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <button
                      type="button"
                      onClick={() => setSelectedChatId(null)}
                      className="md:hidden p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-600 dark:text-gray-300"
                      title="Back to Inbox"
                    >
                      <ArrowLeft className="w-4 h-4" />
                    </button>
                    {targetListing ? (
                      <img
                        src={targetListing.imageUrl}
                        alt={targetListing.title}
                        className="w-10 h-10 rounded-lg object-cover shrink-0"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-lg bg-emerald-50 dark:bg-emerald-950 text-[#00B53F] flex items-center justify-center shrink-0">
                        <Headphones className="w-5 h-5" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <h4 className="text-xs sm:text-sm font-bold text-gray-900 dark:text-white truncate">
                        {isSupportChat
                          ? 'Ozara Express Customer Support'
                          : targetListing?.title || activeThread?.listingTitle || 'Customer Chat'}
                      </h4>
                      <p className="text-[11px] text-[#00B53F] font-semibold truncate flex items-center gap-1.5">
                        {isSupportChat ? (
                          <span className="inline-flex items-center gap-1.5">
                            <span
                              className={`w-2 h-2 rounded-full shrink-0 ${
                                isAdminOnline ? 'bg-[#00B53F] animate-pulse' : 'bg-zinc-400'
                              }`}
                            />
                            <span
                              className={
                                isAdminOnline
                                  ? 'text-[#00B53F]'
                                  : 'text-zinc-500 dark:text-zinc-400 font-normal'
                              }
                            >
                              {isAdminOnline
                                ? 'Admin Online · Live replies'
                                : 'Admin Away · Leave a message'}
                            </span>
                          </span>
                        ) : isSellerInThread ? (
                          <span>Buyer: {activeThread?.buyerName || 'Customer'}</span>
                        ) : (
                          <>
                            <span>
                              {targetListing?.seller.name || activeThread?.sellerName || 'Verified Seller'}
                            </span>
                            {targetListing && (
                              <>
                                <span aria-hidden="true" className="text-gray-400">·</span>
                                <span className="text-gray-500 dark:text-gray-400 font-normal">
                                  {formatLastSeen(targetListing.sellerLastSeen, targetListing.seller.isVerified).label}
                                  {' · '}
                                  {formatProductSpent(targetListing.productAge, targetListing.condition)}
                                  {' · '}
                                  {targetListing.createdAt}
                                </span>
                              </>
                            )}
                          </>
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {isSupportChat ? (
                      <a
                        href="tel:+256747943247"
                        className="bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-200 px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 hover:bg-gray-200 dark:hover:bg-gray-700 transition"
                        title="Call Ozara Support"
                      >
                        <Phone className="w-3.5 h-3.5 text-[#00B53F]" />
                        <span className="hidden sm:inline">+256 747 943247</span>
                      </a>
                    ) : (
                      targetListing &&
                      targetListing.ownerId !== userUid && (
                        <>
                          <button
                            type="button"
                            onClick={() => onStartCall(targetListing)}
                            className="bg-emerald-50 dark:bg-emerald-950 text-[#00B53F] hover:bg-emerald-100 dark:hover:bg-emerald-900 px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition"
                            title="Start Voice or Video Call"
                          >
                            <Video className="w-3.5 h-3.5" />
                            <span>Call</span>
                          </button>
                          <a
                            href={`tel:${targetListing.seller.phone.replace(/\s+/g, '')}`}
                            className="bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-200 px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 hover:bg-gray-200 dark:hover:bg-gray-700 transition"
                            title={`Call ${targetListing.seller.phone}`}
                          >
                            <Phone className="w-3.5 h-3.5 text-[#00B53F]" />
                            <span className="hidden sm:inline">{targetListing.seller.phone}</span>
                          </a>
                        </>
                      )
                    )}
                  </div>
                </div>

                {/* Jiji-style Pinned Item Summary Strip (buyer-seller chats only) */}
                {!isSupportChat && (targetListing || activeThread) && (
                  <div className="px-4 py-2 bg-zinc-50 dark:bg-zinc-950/70 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {(targetListing?.imageUrl || activeThread?.listingImage) && (
                        <img
                          src={targetListing?.imageUrl || activeThread?.listingImage}
                          alt={targetListing?.title || activeThread?.listingTitle || 'Item'}
                          className="w-9 h-9 rounded-lg object-cover shrink-0 bg-zinc-200 dark:bg-zinc-800"
                        />
                      )}
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-zinc-900 dark:text-white truncate">
                          {targetListing?.title || activeThread?.listingTitle}
                        </p>
                        <p className="text-xs font-bold font-mono tabular-nums text-[#00B53F]">
                          {formatUgx(targetListing?.price ?? activeThread?.listingPrice ?? 0)}
                        </p>
                      </div>
                    </div>
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 shrink-0">
                      {isSellerInThread ? 'Your Item' : 'Direct Chat'}
                    </span>
                  </div>
                )}

                {chatError && (
                  <div className="px-4 py-2 bg-red-50 dark:bg-red-950/60 border-b border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-xs">
                    {chatError}
                  </div>
                )}

                {/* Messages */}
                <div
                  ref={scrollRef}
                  className="flex-1 overflow-y-auto p-4 space-y-3 bg-gray-50/50 dark:bg-gray-950/50"
                >
                  {threadMessages.length === 0 ? (
                    <div className="text-center py-10 px-4">
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        Start the conversation below. Messages sync directly with this thread.
                      </p>
                    </div>
                  ) : (
                    threadMessages.map((m) => {
                      const isMe = m.senderId === userUid;
                      const timeLabel = m.createdAt
                        ? new Date(m.createdAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })
                        : '';
                      return (
                        <div
                          key={m.id}
                          className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
                        >
                          <span className="text-[10px] text-gray-400 mb-0.5 px-1">
                            {isMe ? 'You' : m.senderName}
                            {timeLabel ? ` • ${timeLabel}` : ''}
                          </span>
                          <div
                            className={`max-w-[85%] rounded-2xl px-4 py-2 text-xs shadow-2xs leading-relaxed ${
                              isMe
                                ? 'bg-[#00B53F] text-white rounded-br-xs'
                                : 'bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-100 border border-gray-200 dark:border-gray-700 rounded-bl-xs'
                            }`}
                          >
                            {m.text}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Context-aware Quick Chips */}
                <div className="px-3 py-2 bg-white dark:bg-gray-900 border-t border-gray-100 dark:border-gray-800 flex items-center gap-1.5 overflow-x-auto">
                  {activeChips.map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      disabled={isSending}
                      onClick={() => sendCustomerText(chip)}
                      className="text-[11px] bg-gray-100 dark:bg-gray-800 hover:bg-emerald-50 dark:hover:bg-emerald-950 hover:text-[#00B53F] text-gray-700 dark:text-gray-200 px-2.5 py-1 rounded-full whitespace-nowrap transition border border-gray-200 dark:border-gray-700 disabled:opacity-50"
                    >
                      {chip}
                    </button>
                  ))}
                </div>

                {/* Input */}
                <form
                  onSubmit={handleSendCustomerMessage}
                  className="p-3 bg-white dark:bg-gray-900 border-t border-gray-200 dark:border-gray-800 flex items-center gap-2"
                >
                  <input
                    type="text"
                    placeholder="Write a message..."
                    value={chatInput}
                    disabled={isSending}
                    onChange={(e) => setChatInput(e.target.value)}
                    className="flex-1 bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl px-3.5 py-2.5 text-xs text-gray-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#00B53F] disabled:opacity-60"
                  />
                  <button
                    type="submit"
                    disabled={!chatInput.trim() || isSending}
                    className="bg-[#00B53F] hover:bg-[#009b35] disabled:opacity-50 text-white p-2.5 rounded-xl transition shadow-2xs"
                    aria-label="Send message"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </form>
              </>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
                <MessageSquare className="w-12 h-12 text-zinc-300 dark:text-zinc-700 mb-3" />
                <h3 className="text-sm font-bold text-zinc-900 dark:text-white">
                  Select a conversation
                </h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 max-w-xs mb-4">
                  Pick a chat on the left.
                </p>
                <button
                  type="button"
                  onClick={() => (onBrowseMarketplace ? onBrowseMarketplace() : onBack())}
                  className="bg-[#00B53F] hover:bg-[#009b35] text-white px-4 py-2 rounded-xl text-xs font-bold transition shadow-2xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  <span>Browse Marketplace</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
