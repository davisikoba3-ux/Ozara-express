import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Send,
  Phone,
  MessageSquare,
  ArrowLeft,
  Video,
  Lock,
  Headphones,
  Search,
  MessageCircle,
  ShoppingBag,
  Bot,
} from 'lucide-react';
import { Listing } from '../types';
import { db, auth } from '../firebase';
import { playNotificationSound } from '../utils/sound';
import { OzaraSpinnerRing } from './OzaraLoader';
import { formatLastSeen, formatProductSpent } from '../utils/presence';
import { isPresenceOnline, UserPresenceRecord } from '../hooks/useUserPresence';
import {
  collection,
  doc,
  setDoc,
  addDoc,
  getDocs,
  onSnapshot,
  query,
  where,
  orderBy,
  limit,
} from '../firebase';

interface ChatViewProps {
  activeListing: Listing | null;
  allListings: Listing[];
  userUid: string | null;
  userEmail?: string | null;
  userCity?: string;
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

const QUICK_SUPPORT_CHIPS = [
  'How do I sell an item?',
  'How do I earn Ozara Coins?',
  'How do I book an Ozara Ride?',
  'Safety tips for buyers',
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
  userCity,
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
  const [guestSupportMessages, setGuestSupportMessages] = useState<FirestoreMsg[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [isEmmaReplying, setIsEmmaReplying] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [searchChatQuery, setSearchChatQuery] = useState('');
  const [chatFilter, setChatFilter] = useState<'all' | 'buying' | 'selling'>('all');
  const [adminOnlineCount, setAdminOnlineCount] = useState<number>(0);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const prevMsgCountRef = useRef<number>(0);
  const lastUserUidRef = useRef<string | null>(null);

  const supportThreadId = userUid
    ? `chat_support_${userUid}`.replace(/[^a-zA-Z0-9_-]/g, '_')
    : 'chat_support_guest';

  // Real-time check if any Admin is online (used inside Support chat)
  useEffect(() => {
    if (!initialSupportMode && !(selectedChatId && selectedChatId.startsWith('chat_support_'))) {
      return;
    }
    const q = query(collection(db, 'presence'), where('isAdmin', '==', true), limit(20));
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

  // Keep buyer-seller inbox purely marketplace-focused (support threads shown in Support mode or via pinned EMMA AI card)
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
          (t.listingTitle || '').toLowerCase().includes(q) ||
          (t.sellerName || '').toLowerCase().includes(q) ||
          (t.buyerName || '').toLowerCase().includes(q) ||
          (t.lastMessage || '').toLowerCase().includes(q)
      );
    }
    return list;
  }, [threads, marketplaceThreads, initialSupportMode, chatFilter, userUid, searchChatQuery]);

  // Reset threads ONLY when the signed-in account changes; update selectedChatId when mode/listing changes
  useEffect(() => {
    const accountChanged = lastUserUidRef.current !== userUid;
    lastUserUidRef.current = userUid;
    if (accountChanged) {
      setThreads([]);
      setCreatedChatIds(new Set());
    }
    setThreadMessages([]);
    prevMsgCountRef.current = 0;
    setChatInput('');
    setChatError(null);
    if (initialSupportMode) {
      setSelectedChatId(userUid ? `chat_support_${userUid}`.replace(/[^a-zA-Z0-9_-]/g, '_') : 'chat_support_guest');
      return;
    }
    if (!userUid) {
      setSelectedChatId(null);
      return;
    }
    if (activeListing && activeListing.ownerId !== userUid) {
      const chatId = `chat_${activeListing.id}_${userUid}`.replace(/[^a-zA-Z0-9_-]/g, '_');
      setSelectedChatId(chatId);
    } else if (accountChanged) {
      setSelectedChatId(null);
    }
  }, [activeListing, initialSupportMode, userUid]);

  // Listen ONLY to chat threads belonging to the currently signed-in account (with fallback sync)
  useEffect(() => {
    if (!userUid) {
      setThreads([]);
      return;
    }

    const q = query(
      collection(db, 'chats'),
      where('participantIds', 'array-contains', userUid),
      limit(40)
    );

    const mapSnap = (snap: any) => {
      const list: ChatThread[] = [];
      snap.forEach((d: any) => {
        const data = d.data() || {};
        list.push({
          id: d.id,
          listingId: String(data.listingId || 'general'),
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
        });
      });
      setThreads(list);
      const buyerSellerCount = list.filter(
        (t) => !t.id.startsWith('chat_support_') && t.listingId !== 'support'
      ).length;
      onChatsCountChange?.(buyerSellerCount);
    };

    const unsub = onSnapshot(
      q,
      mapSnap,
      () => {
        setChatError('Unable to load your conversations right now.');
      }
    );

    const refreshInterval = window.setInterval(() => {
      getDocs(q).then(mapSnap).catch(() => {});
    }, 8000);

    return () => {
      unsub();
      window.clearInterval(refreshInterval);
    };
  }, [userUid, onChatsCountChange]);

  const activeThread = threads.find((t) => t.id === selectedChatId) || null;
  const threadDocReady = Boolean(
    selectedChatId && (activeThread || createdChatIds.has(selectedChatId))
  );

  // Listen to messages for the active thread (with fallback polling so replies always appear)
  useEffect(() => {
    prevMsgCountRef.current = 0;
    if (!userUid || !selectedChatId || !threadDocReady || selectedChatId === 'chat_support_guest') {
      setThreadMessages([]);
      return;
    }

    const msgsQuery = query(
      collection(db, 'chats', selectedChatId, 'messages'),
      orderBy('createdAt', 'asc'),
      limit(80)
    );

    const handleMsgsSnap = (snap: any) => {
      const msgs: FirestoreMsg[] = [];
      let hasNewIncoming = false;
      snap.forEach((d: any) => {
        const data = d.data() || {};
        const senderId = String(data.senderId || '');
        if (senderId && userUid && senderId !== userUid) {
          hasNewIncoming = true;
        }
        msgs.push({
          id: d.id,
          senderId,
          senderName: String(data.senderName || 'User'),
          text: String(data.text || ''),
          createdAt: typeof data.createdAt === 'number' ? data.createdAt : Number(data.createdAt) || 0,
        });
      });
      if (hasNewIncoming && prevMsgCountRef.current > 0 && msgs.length > prevMsgCountRef.current) {
        playNotificationSound('message');
      }
      prevMsgCountRef.current = msgs.length;
      setThreadMessages(msgs);
      setChatError(null);
    };

    const unsub = onSnapshot(
      msgsQuery,
      handleMsgsSnap,
      () => {
        setChatError('Could not refresh messages. Please try again.');
      }
    );

    const pollInterval = window.setInterval(() => {
      getDocs(msgsQuery).then(handleMsgsSnap).catch(() => {});
    }, 4000);

    return () => {
      unsub();
      window.clearInterval(pollInterval);
    };
  }, [selectedChatId, userUid, threadDocReady]);

  const isSupportChat = Boolean(selectedChatId && selectedChatId.startsWith('chat_support_'));
  const displayedMessages =
    !userUid && isSupportChat ? guestSupportMessages : threadMessages;

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [displayedMessages, isEmmaReplying]);

  // Require login ONLY for buyer-seller marketplace messages; EMMA AI Support works for everyone!
  if (!userUid && !initialSupportMode && !isSupportChat) {
    return (
      <div className="max-w-lg mx-auto px-4 py-10 animate-fade-in space-y-4">
        <div>
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 text-sm font-bold text-gray-700 dark:text-gray-200 hover:text-[#00B53F] transition cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Marketplace</span>
          </button>
        </div>

        <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-6 text-center shadow-2xs space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950 text-[#00B53F] flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6" />
          </div>
          <h1 className="text-base font-bold text-zinc-950 dark:text-white">
            Sign In for Messages
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Chat directly with buyers and sellers, or ask EMMA AI Support right now.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={onOpenAuth}
              className="bg-[#00B53F] hover:bg-[#009b35] text-white px-4 py-2.5 rounded-xl text-xs font-bold transition shadow-xs cursor-pointer"
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => setSelectedChatId('chat_support_guest')}
              className="bg-[#0F6FFF] hover:bg-blue-700 text-white px-4 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition shadow-xs cursor-pointer"
            >
              <Bot className="w-3.5 h-3.5" />
              <span>Chat with EMMA AI</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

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

  const askEmmaAiSupport = async (
    customerText: string,
    priorMessages: FirestoreMsg[],
    activeThreadPayload?: Omit<ChatThread, 'id'>
  ) => {
    if (!selectedChatId) return;
    setIsEmmaReplying(true);
    try {
      const history = priorMessages.slice(-8).map((m) => ({
        role: m.senderId === 'emma_ai' ? 'assistant' : 'user',
        text: m.text,
      }));

      const response = await fetch('/api/support/emma', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: customerText,
          history,
          userName: currentUserName,
          city: userCity || 'Uganda',
        }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        reply?: string;
        error?: string;
      };

      if (!response.ok || !data.reply) {
        setChatError(data.error || 'EMMA AI could not reply right now.');
        return;
      }

      const replyText = data.reply.trim();
      const replyTime = Date.now();
      const localReplyId = `emma_${replyTime}`;

      if (userUid && selectedChatId !== 'chat_support_guest') {
        // Always show the reply immediately so slow/blocked database writes never hide EMMA AI's answer
        setThreadMessages((prev) =>
          prev.some((m) => m.id === localReplyId)
            ? prev
            : [
                ...prev,
                {
                  id: localReplyId,
                  senderId: 'emma_ai',
                  senderName: 'EMMA AI',
                  text: replyText,
                  createdAt: replyTime,
                },
              ]
        );
        playNotificationSound('message');

        try {
          const replyRef = await addDoc(collection(db, 'chats', selectedChatId, 'messages'), {
            senderId: 'emma_ai',
            senderName: 'EMMA AI',
            text: replyText.slice(0, 2000),
            createdAt: replyTime,
          });

          if (replyRef?.id && replyRef.id !== localReplyId) {
            setThreadMessages((prev) => {
              if (prev.some((m) => m.id === replyRef.id)) {
                return prev.filter((m) => m.id !== localReplyId);
              }
              return prev.map((m) => (m.id === localReplyId ? { ...m, id: replyRef.id } : m));
            });
          }

          if (activeThreadPayload) {
            await setDoc(
              doc(db, 'chats', selectedChatId),
              {
                ...activeThreadPayload,
                lastMessage: replyText.slice(0, 500),
                updatedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
              },
              { merge: true }
            );
          }
        } catch {
          // Keep the reply visible even if database persistence fails
        }
      } else {
        setGuestSupportMessages((prev) => [
          ...prev,
          {
            id: localReplyId,
            senderId: 'emma_ai',
            senderName: 'EMMA AI',
            text: replyText,
            createdAt: replyTime,
          },
        ]);
        playNotificationSound('message');
      }
    } catch {
      setChatError('Unable to reach EMMA AI Support right now. Please check your connection.');
    } finally {
      setIsEmmaReplying(false);
    }
  };

  const sendCustomerText = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || !selectedChatId || isSending) return;

    // Guest EMMA AI Support flow (no login required)
    const activeUid = auth.currentUser?.uid || userUid;
    if (!activeUid) {
      if (!isSupportChat) return;
      const msgTime = Date.now();
      const guestMsg: FirestoreMsg = {
        id: `guest_${msgTime}`,
        senderId: 'guest_customer',
        senderName: 'You',
        text: trimmed.slice(0, 1000),
        createdAt: msgTime,
      };
      const nextHistory = [...guestSupportMessages, guestMsg];
      setGuestSupportMessages(nextHistory);
      setChatInput('');
      setChatError(null);
      await askEmmaAiSupport(trimmed, guestSupportMessages);
      return;
    }

    const uid = activeUid;
    const chatTitle = isSupportChat
      ? 'EMMA AI · Ozara Support'
      : targetListing?.title || activeThread?.listingTitle || 'Product Inquiry';
    const chatPrice = isSupportChat
      ? 0
      : targetListing?.price || activeThread?.listingPrice || 0;
    const chatImage = isSupportChat
      ? ''
      : targetListing?.imageUrl || activeThread?.listingImage || '';
    const sellerName = isSupportChat
      ? 'EMMA AI'
      : targetListing?.seller?.name || activeThread?.sellerName || 'Seller';
    const listingId = isSupportChat
      ? 'support'
      : targetListing?.id || activeThread?.listingId || 'general';
    const sellerOwnerId = isSupportChat
      ? null
      : activeThread?.sellerOwnerId ??
        (targetListing?.ownerId && targetListing.ownerId !== uid ? targetListing.ownerId : null);

    const buyerId = activeThread?.buyerId || uid;
    const buyerName = activeThread?.buyerName || currentUserName;
    const participantIds = Array.from(
      new Set([
        ...(activeThread?.participantIds || []),
        uid,
        buyerId,
        ...(sellerOwnerId ? [sellerOwnerId] : []),
      ].filter(Boolean))
    );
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

      const newUserMsg: FirestoreMsg = {
        id: msgRef.id,
        senderId: uid,
        senderName: currentUserName.slice(0, 100),
        text: trimmed.slice(0, 1000),
        createdAt: msgTime,
      };

      const nextMessages = threadMessages.some((m) => m.id === msgRef.id)
        ? threadMessages
        : [...threadMessages, newUserMsg];
      prevMsgCountRef.current = nextMessages.length;
      setThreadMessages(nextMessages);
      setThreads((prev) => {
        const updated: ChatThread = { id: selectedChatId, ...threadPayload };
        const next = [updated, ...prev.filter((t) => t.id !== selectedChatId)];
        onChatsCountChange?.(
          next.filter((t) => !t.id.startsWith('chat_support_') && t.listingId !== 'support').length
        );
        return next;
      });
      setChatInput('');
      setIsSending(false);

      if (isSupportChat) {
        await askEmmaAiSupport(trimmed, nextMessages, threadPayload);
      }
    } catch (err) {
      console.error('Chat send failed:', err);
      const detail = err instanceof Error ? err.message : '';
      setChatError(
        detail
          ? `Could not send message: ${detail}`
          : 'Message could not be sent. Please check your connection and try again.'
      );
      setIsSending(false);
    }
  };

  const handleSendCustomerMessage = (e: React.FormEvent) => {
    e.preventDefault();
    sendCustomerText(chatInput);
  };

  const activeChips = isSupportChat
    ? QUICK_SUPPORT_CHIPS
    : isSellerInThread
    ? QUICK_SELLER_CHIPS
    : QUICK_BUYER_CHIPS;

  const isInputDisabled = isSending || isEmmaReplying;

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6 animate-fade-in">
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
            {isSupportChat || initialSupportMode ? (
              <>
                <Bot className="w-4 h-4 text-[#0F6FFF] shrink-0" />
                <span>EMMA AI Support</span>
              </>
            ) : (
              <>
                <MessageSquare className="w-4 h-4 text-[#00B53F] shrink-0" />
                <span>Messages</span>
              </>
            )}
          </h1>
        </div>

        {!isSupportChat && !initialSupportMode && (
          <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 shrink-0">
            Buyer &amp; Seller Chats
          </span>
        )}
      </div>

      {/* Main Container */}
      <div className="bg-white dark:bg-zinc-900 rounded-2xl overflow-hidden shadow-xs border border-zinc-200 dark:border-zinc-800 flex flex-col h-[calc(100dvh-180px)] min-h-[380px] md:h-[calc(100dvh-195px)] md:max-h-[700px]">
        <div className="flex-1 flex overflow-hidden">
          {/* Left Inbox List */}
          <div
            className={`w-full md:w-80 border-r border-zinc-200 dark:border-zinc-800 flex-col overflow-hidden bg-zinc-50/50 dark:bg-zinc-950/30 ${
              selectedChatId ? 'hidden md:flex' : 'flex'
            }`}
          >
            {/* Search & Filters */}
            <div className="p-3 border-b border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 space-y-2.5">
              {/* Pinned EMMA AI Support Shortcut */}
              <button
                type="button"
                onClick={() => {
                  setChatError(null);
                  setSelectedChatId(supportThreadId);
                }}
                className={`w-full p-2.5 rounded-xl border text-left flex items-center gap-2.5 transition cursor-pointer ${
                  isSupportChat
                    ? 'bg-blue-50/80 dark:bg-blue-950/40 border-[#0F6FFF]'
                    : 'bg-zinc-50 dark:bg-zinc-950/60 border-zinc-200 dark:border-zinc-800 hover:border-[#0F6FFF]'
                }`}
              >
                <span className="w-9 h-9 rounded-xl bg-[#0F6FFF] text-white flex items-center justify-center shrink-0">
                  <Bot className="w-4 h-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-zinc-950 dark:text-white truncate">
                    EMMA AI Support
                  </div>
                  <div className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                    Ask EMMA AI anytime
                  </div>
                </div>
              </button>

              {userUid && !initialSupportMode && (
                <>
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
                </>
              )}
            </div>

            <div className="flex-1 overflow-y-auto p-2.5 space-y-1.5">
              {filteredThreads.length === 0 ? (
                <div className="text-center py-10 px-4 space-y-3">
                  <div className="w-12 h-12 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center mx-auto text-zinc-400 dark:text-zinc-500">
                    <MessageCircle className="w-6 h-6 stroke-[1.75]" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-zinc-900 dark:text-white mb-1">
                      {chatFilter === 'selling'
                        ? 'No buyer inquiries yet'
                        : chatFilter === 'buying'
                        ? 'No seller chats yet'
                        : 'No seller messages yet'}
                    </h4>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mb-3 max-w-[210px] mx-auto">
                      {searchChatQuery.trim()
                        ? 'No matching chats.'
                        : 'Tap EMMA AI above for help or message any seller.'}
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
                    ? 'EMMA AI Support'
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
                <div className="px-4 py-3 bg-white dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <button
                      type="button"
                      onClick={() => setSelectedChatId(null)}
                      className="md:hidden p-1.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-300 cursor-pointer"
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
                      <div className="w-10 h-10 rounded-xl bg-[#0F6FFF] text-white flex items-center justify-center shrink-0">
                        {isSupportChat ? (
                          <Bot className="w-5 h-5" />
                        ) : (
                          <Headphones className="w-5 h-5" />
                        )}
                      </div>
                    )}
                    <div className="min-w-0">
                      <h4 className="text-xs sm:text-sm font-bold text-zinc-950 dark:text-white truncate">
                        {isSupportChat
                          ? 'EMMA AI · Customer Support Agent'
                          : targetListing?.title || activeThread?.listingTitle || 'Customer Chat'}
                      </h4>
                      <p className="text-[11px] font-semibold truncate flex items-center gap-1.5">
                        {isSupportChat ? (
                          <span className="text-[#0F6FFF] dark:text-blue-400">
                            Powered by Google Gemini
                            {isAdminOnline ? ' · Human Admin Online' : ''}
                          </span>
                        ) : isSellerInThread ? (
                          <span className="text-[#00B53F]">
                            Buyer: {activeThread?.buyerName || 'Customer'}
                          </span>
                        ) : (
                          <>
                            <span className="text-[#00B53F]">
                              {targetListing?.seller.name || activeThread?.sellerName || 'Verified Seller'}
                            </span>
                            {targetListing && (
                              <>
                                <span aria-hidden="true" className="text-zinc-400">·</span>
                                <span className="text-zinc-500 dark:text-zinc-400 font-normal">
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
                        className="bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 hover:bg-zinc-200 dark:hover:bg-zinc-700 transition"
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
                            className="bg-emerald-50 dark:bg-emerald-950 text-[#00B53F] hover:bg-emerald-100 dark:hover:bg-emerald-900 px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
                            title="Start Voice or Video Call"
                          >
                            <Video className="w-3.5 h-3.5" />
                            <span>Call</span>
                          </button>
                          {targetListing.seller?.phone && (
                            <a
                              href={`tel:${targetListing.seller.phone.replace(/\s+/g, '')}`}
                              className="bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 hover:bg-zinc-200 dark:hover:bg-zinc-700 transition"
                              title={`Call ${targetListing.seller.phone}`}
                            >
                              <Phone className="w-3.5 h-3.5 text-[#00B53F]" />
                              <span className="hidden sm:inline">{targetListing.seller.phone}</span>
                            </a>
                          )}
                        </>
                      )
                    )}
                  </div>
                </div>

                {/* Pinned Item Summary Strip (buyer-seller chats only) */}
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
                  className="flex-1 overflow-y-auto p-4 space-y-3 bg-zinc-50/50 dark:bg-zinc-950/50"
                >
                  {isSupportChat && displayedMessages.length === 0 && (
                    <div className="flex flex-col items-start">
                      <span className="text-[10px] text-[#0F6FFF] dark:text-blue-400 font-semibold mb-0.5 px-1">
                        EMMA AI
                      </span>
                      <div className="max-w-[85%] rounded-2xl rounded-bl-xs px-4 py-2.5 text-xs bg-white dark:bg-zinc-800 text-zinc-800 dark:text-zinc-100 border border-blue-200/80 dark:border-blue-900/60 shadow-2xs leading-relaxed">
                        Hi {currentUserName}! I am <strong>EMMA AI</strong>, your Ozara Express support agent. Ask me anything about buying, selling, verified shops, Ozara Ride delivery, or earning Ozara Coins.
                      </div>
                    </div>
                  )}

                  {!isSupportChat && displayedMessages.length === 0 ? (
                    <div className="text-center py-10 px-4">
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        Start the conversation below. Messages sync directly with this thread.
                      </p>
                    </div>
                  ) : (
                    displayedMessages.map((m) => {
                      const isMe =
                        m.senderId === userUid || m.senderId === 'guest_customer';
                      const isEmma = m.senderId === 'emma_ai';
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
                          <span
                            className={`text-[10px] mb-0.5 px-1 ${
                              isEmma
                                ? 'text-[#0F6FFF] dark:text-blue-400 font-semibold'
                                : 'text-zinc-400'
                            }`}
                          >
                            {isMe ? 'You' : m.senderName}
                            {timeLabel ? ` · ${timeLabel}` : ''}
                          </span>
                          <div
                            className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-xs shadow-2xs leading-relaxed whitespace-pre-wrap ${
                              isMe
                                ? 'bg-[#00B53F] text-white rounded-br-xs'
                                : isEmma
                                ? 'bg-white dark:bg-zinc-800 text-zinc-800 dark:text-zinc-100 border border-blue-200/80 dark:border-blue-900/60 rounded-bl-xs'
                                : 'bg-white dark:bg-zinc-800 text-zinc-800 dark:text-zinc-100 border border-zinc-200 dark:border-zinc-700 rounded-bl-xs'
                            }`}
                          >
                            {m.text}
                          </div>
                        </div>
                      );
                    })
                  )}

                  {isEmmaReplying && (
                    <div className="flex flex-col items-start">
                      <span className="text-[10px] text-[#0F6FFF] dark:text-blue-400 font-semibold mb-0.5 px-1">
                        EMMA AI
                      </span>
                      <div className="inline-flex items-center gap-2.5 bg-white dark:bg-zinc-800 border border-blue-200/80 dark:border-blue-900/60 rounded-2xl rounded-bl-xs px-3.5 py-2.5 text-xs text-zinc-600 dark:text-zinc-300 shadow-2xs">
                        <OzaraSpinnerRing size="xs" />
                        <span>EMMA AI is replying...</span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Context-aware Quick Chips */}
                <div className="px-3 py-2 bg-white dark:bg-zinc-900 border-t border-zinc-100 dark:border-zinc-800 flex items-center gap-1.5 overflow-x-auto scrollbar-none">
                  {activeChips.map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      disabled={isInputDisabled}
                      onClick={() => sendCustomerText(chip)}
                      className="text-[11px] bg-zinc-100 dark:bg-zinc-800 hover:bg-blue-50 dark:hover:bg-blue-950/60 hover:text-[#0F6FFF] text-zinc-700 dark:text-zinc-200 px-2.5 py-1 rounded-full whitespace-nowrap transition border border-zinc-200 dark:border-zinc-700 disabled:opacity-50 cursor-pointer"
                    >
                      {chip}
                    </button>
                  ))}
                </div>

                {/* Input */}
                <form
                  onSubmit={handleSendCustomerMessage}
                  className="p-3 bg-white dark:bg-zinc-900 border-t border-zinc-200 dark:border-zinc-800 flex items-center gap-2"
                >
                  <input
                    type="text"
                    placeholder={isSupportChat ? 'Ask EMMA AI anything...' : 'Write a message...'}
                    value={chatInput}
                    disabled={isInputDisabled}
                    onChange={(e) => setChatInput(e.target.value)}
                    className="flex-1 bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl px-3.5 py-2.5 text-xs text-zinc-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#0F6FFF] disabled:opacity-60"
                  />
                  <button
                    type="submit"
                    disabled={!chatInput.trim() || isInputDisabled}
                    className={`disabled:opacity-50 text-white p-2.5 rounded-xl transition shadow-2xs cursor-pointer ${
                      isSupportChat
                        ? 'bg-[#0F6FFF] hover:bg-blue-700'
                        : 'bg-[#00B53F] hover:bg-[#009b35]'
                    }`}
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
                  Pick a chat on the left, or open EMMA AI Support for instant help.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedChatId(supportThreadId)}
                    className="bg-[#0F6FFF] hover:bg-blue-700 text-white px-4 py-2 rounded-xl text-xs font-bold transition shadow-2xs inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Bot className="w-3.5 h-3.5" />
                    <span>Ask EMMA AI</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => (onBrowseMarketplace ? onBrowseMarketplace() : onBack())}
                    className="bg-[#00B53F] hover:bg-[#009b35] text-white px-4 py-2 rounded-xl text-xs font-bold transition shadow-2xs inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    <span>Browse Marketplace</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
