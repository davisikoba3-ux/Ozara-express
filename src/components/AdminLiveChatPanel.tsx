import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  MessageSquare,
  Send,
  Users,
  ShieldCheck,
  Bike,
  Search,
  Headphones,
  ArrowLeft,
} from 'lucide-react';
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
import { db } from '../firebase';
import {
  UserPresenceRecord,
  formatPresenceTime,
  isPresenceOnline,
} from '../hooks/useUserPresence';
import { playNotificationSound } from '../utils/sound';
import { formatChatListTime, parseChatTimestamp } from '../utils/chatTime';

interface SupportThread {
  id: string;
  listingId: string;
  listingTitle: string;
  sellerName: string;
  buyerName: string;
  buyerId: string;
  participantIds: string[];
  lastMessage: string;
  updatedAt: string;
}

interface ChatMsg {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  createdAt: number;
}

interface AdminLiveChatPanelProps {
  adminUid: string | null;
  adminEmail: string | null;
  onShowToast: (msg: string) => void;
}

const ADMIN_QUICK_REPLIES = [
  'Hi! How can I help you today?',
  'We are checking your order right now.',
  'A rider is on the way to your location.',
  'Your issue has been resolved.',
];

export const AdminLiveChatPanel: React.FC<AdminLiveChatPanelProps> = ({
  adminUid,
  adminEmail,
  onShowToast,
}) => {
  const [presenceList, setPresenceList] = useState<UserPresenceRecord[]>([]);
  const [threads, setThreads] = useState<SupportThread[]>([]);
  const [selectedChatId, setSelectedChatId] = useState<string | null>(null);
  const [selectedUserTarget, setSelectedUserTarget] = useState<{
    userId: string;
    displayName: string;
  } | null>(null);
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [replyText, setReplyText] = useState('');
  const [sending, setSending] = useState(false);
  const [userSearch, setUserSearch] = useState('');
  const [chatError, setChatError] = useState<string | null>(null);
  const [presenceFilter, setPresenceFilter] = useState<'online' | 'all'>('online');
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const prevMsgCountRef = useRef<number>(0);

  const adminName = adminEmail ? `Admin (${adminEmail.split('@')[0]})` : 'Ozara Admin';

  // Real-time online users & admins presence listener
  useEffect(() => {
    const q = query(collection(db, 'presence'), limit(100));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: UserPresenceRecord[] = [];
        snap.forEach((d) => {
          const data = d.data();
          list.push({
            id: d.id,
            userId: String(data.userId || d.id),
            displayName: String(data.displayName || 'Ozara Member'),
            isAdmin: Boolean(data.isAdmin),
            isRider: Boolean(data.isRider),
            isOnline: Boolean(data.isOnline),
            lastSeenAt: typeof data.lastSeenAt === 'number' ? data.lastSeenAt : 0,
            updatedAt: typeof data.updatedAt === 'number' ? data.updatedAt : 0,
          });
        });
        list.sort((a, b) => {
          const aOn = isPresenceOnline(a) ? 1 : 0;
          const bOn = isPresenceOnline(b) ? 1 : 0;
          if (aOn !== bOn) return bOn - aOn;
          return (b.lastSeenAt || 0) - (a.lastSeenAt || 0);
        });
        setPresenceList(list);
      },
      () => {}
    );
    return () => unsub();
  }, []);

  // Real-time support threads listener
  useEffect(() => {
    const q = query(
      collection(db, 'chats'),
      where('listingId', '==', 'support'),
      limit(50)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: SupportThread[] = [];
        snap.forEach((d) => {
          const data = d.data();
          list.push({
            id: d.id,
            listingId: String(data.listingId || 'support'),
            listingTitle: String(data.listingTitle || 'Ozara Express Customer Support'),
            sellerName: String(data.sellerName || 'Ozara Support'),
            buyerName: String(data.buyerName || 'Customer'),
            buyerId: String(data.buyerId || ''),
            participantIds: Array.isArray(data.participantIds) ? data.participantIds : [],
            lastMessage: String(data.lastMessage || ''),
            updatedAt: String(data.updatedAt || ''),
          });
        });
        list.sort((a, b) => parseChatTimestamp(b.updatedAt) - parseChatTimestamp(a.updatedAt));
        setThreads(list);
      },
      () => {
        setChatError('Unable to load live support chats right now.');
      }
    );
    return () => unsub();
  }, []);

  const activeThread = useMemo(
    () => threads.find((t) => t.id === selectedChatId) || null,
    [threads, selectedChatId]
  );

  // Real-time messages for selected support thread
  useEffect(() => {
    prevMsgCountRef.current = 0;
    if (!selectedChatId || !activeThread) {
      setMessages([]);
      return;
    }
    const q = query(
      collection(db, 'chats', selectedChatId, 'messages'),
      orderBy('createdAt', 'asc'),
      limit(80)
    );
    const handleSnap = (snap: any) => {
      const list: ChatMsg[] = [];
      let hasIncoming = false;
      snap.forEach((d: any) => {
        const data = d.data() || {};
        if (adminUid && data.senderId && data.senderId !== adminUid) {
          hasIncoming = true;
        }
        list.push({
          id: d.id,
          senderId: String(data.senderId || ''),
          senderName: String(data.senderName || 'User'),
          text: String(data.text || ''),
          createdAt: typeof data.createdAt === 'number' ? data.createdAt : Number(data.createdAt) || 0,
        });
      });
      if (hasIncoming && prevMsgCountRef.current > 0 && list.length > prevMsgCountRef.current) {
        playNotificationSound('message');
      }
      prevMsgCountRef.current = list.length;
      setMessages(list);
      setChatError(null);
    };

    const unsub = onSnapshot(
      q,
      handleSnap,
      () => {
        setChatError('Could not load messages for this chat.');
      }
    );
    const poll = window.setInterval(() => {
      getDocs(q).then(handleSnap).catch(() => {});
    }, 5000);
    return () => {
      unsub();
      window.clearInterval(poll);
    };
  }, [selectedChatId, activeThread, adminUid]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const onlineUsers = useMemo(
    () => presenceList.filter((p) => isPresenceOnline(p)),
    [presenceList]
  );
  const onlineAdmins = useMemo(
    () => onlineUsers.filter((p) => p.isAdmin),
    [onlineUsers]
  );
  const onlineMembersCount = onlineUsers.filter((p) => !p.isAdmin).length;

  const filteredPresence = useMemo(() => {
    const base = presenceFilter === 'online' ? onlineUsers : presenceList;
    const q = userSearch.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (u) =>
        u.displayName.toLowerCase().includes(q) ||
        (u.isAdmin && 'admin'.includes(q)) ||
        (u.isRider && 'rider'.includes(q))
    );
  }, [presenceFilter, onlineUsers, presenceList, userSearch]);

  const presenceById = useMemo(() => {
    const map = new Map<string, UserPresenceRecord>();
    presenceList.forEach((p) => map.set(p.userId, p));
    return map;
  }, [presenceList]);

  const handleOpenChatWithUser = (user: UserPresenceRecord) => {
    const chatId = `chat_support_${user.userId}`.replace(/[^a-zA-Z0-9_-]/g, '_');
    setSelectedChatId(chatId);
    setSelectedUserTarget({ userId: user.userId, displayName: user.displayName });
    setChatError(null);
  };

  const handleSelectThread = (thread: SupportThread) => {
    setSelectedChatId(thread.id);
    setSelectedUserTarget({ userId: thread.buyerId, displayName: thread.buyerName });
    setChatError(null);
  };

  const handleSend = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || !selectedChatId || !adminUid || sending) return;

    const targetUid = activeThread?.buyerId || selectedUserTarget?.userId || '';
    const targetName = activeThread?.buyerName || selectedUserTarget?.displayName || 'Customer';
    if (!targetUid) return;

    const nowTime = new Date().toISOString();
    setSending(true);
    setChatError(null);

    try {
      const participantIds =
        activeThread?.participantIds && activeThread.participantIds.length > 0
          ? activeThread.participantIds
          : [targetUid];

      const payload = {
        listingId: 'support',
        listingTitle: 'Ozara Express Customer Support',
        listingPrice: 0,
        listingImage: '',
        sellerName: 'Ozara Support',
        sellerOwnerId: null,
        buyerName: targetName.slice(0, 100),
        buyerId: targetUid,
        participantIds,
        lastMessage: trimmed.slice(0, 500),
        updatedAt: nowTime,
      };

      await setDoc(doc(db, 'chats', selectedChatId), payload, { merge: true });

      const msgTime = Date.now();
      await addDoc(collection(db, 'chats', selectedChatId, 'messages'), {
        senderId: adminUid,
        senderName: adminName.slice(0, 100),
        text: trimmed.slice(0, 1000),
        createdAt: msgTime,
      });

      setReplyText('');
    } catch {
      setChatError('Message could not be sent. Please check your connection.');
      onShowToast('Failed to send message');
    } finally {
      setSending(false);
    }
  };

  const activeTargetPresence = selectedUserTarget
    ? presenceById.get(selectedUserTarget.userId)
    : undefined;
  const activeTargetOnline = isPresenceOnline(activeTargetPresence);

  return (
    <div className="space-y-4">
      {/* Live Status Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 px-4 py-3.5 flex items-center justify-between">
          <div>
            <div className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
              Admins Online
            </div>
            <div className="font-mono tabular-nums text-xl font-bold text-[#00B53F] mt-0.5">
              {onlineAdmins.length}
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#00B53F]">
            <span className="w-2.5 h-2.5 rounded-full bg-[#00B53F] animate-pulse" />
            <span>Live</span>
          </span>
        </div>

        <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 px-4 py-3.5 flex items-center justify-between">
          <div>
            <div className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
              Users Online Now
            </div>
            <div className="font-mono tabular-nums text-xl font-bold text-zinc-950 dark:text-white mt-0.5">
              {onlineMembersCount}
            </div>
          </div>
          <Users className="w-5 h-5 text-[#0F6FFF]" />
        </div>

        <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 px-4 py-3.5 flex items-center justify-between">
          <div>
            <div className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
              Support Chats
            </div>
            <div className="font-mono tabular-nums text-xl font-bold text-zinc-950 dark:text-white mt-0.5">
              {threads.length}
            </div>
          </div>
          <Headphones className="w-5 h-5 text-[#00B53F]" />
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
        {/* Left: Online Users + Support Threads */}
        <div
          className={`xl:col-span-5 flex flex-col gap-4 ${
            selectedChatId ? 'hidden xl:flex' : 'flex'
          }`}
        >
          {/* Online Users Card */}
          <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 overflow-hidden">
            <div className="px-4 py-3 border-b border-zinc-100 dark:border-zinc-800 flex items-center justify-between gap-2">
              <h2 className="font-display text-sm font-bold text-zinc-950 dark:text-white inline-flex items-center gap-2">
                <Users className="w-4 h-4 text-[#00B53F]" />
                <span>Online Users</span>
              </h2>
              <div className="flex items-center gap-1 bg-zinc-100 dark:bg-zinc-800 p-0.5 rounded-lg">
                <button
                  type="button"
                  onClick={() => setPresenceFilter('online')}
                  className={`px-2 py-1 rounded-md text-[10px] font-semibold transition cursor-pointer ${
                    presenceFilter === 'online'
                      ? 'bg-white dark:bg-zinc-900 text-zinc-950 dark:text-white shadow-2xs'
                      : 'text-zinc-500 dark:text-zinc-400'
                  }`}
                >
                  Online ({onlineUsers.length})
                </button>
                <button
                  type="button"
                  onClick={() => setPresenceFilter('all')}
                  className={`px-2 py-1 rounded-md text-[10px] font-semibold transition cursor-pointer ${
                    presenceFilter === 'all'
                      ? 'bg-white dark:bg-zinc-900 text-zinc-950 dark:text-white shadow-2xs'
                      : 'text-zinc-500 dark:text-zinc-400'
                  }`}
                >
                  All ({presenceList.length})
                </button>
              </div>
            </div>

            <div className="p-3 border-b border-zinc-100 dark:border-zinc-800">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Search user, rider, or admin..."
                  className="w-full pl-8 pr-3 py-1.5 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-xs text-zinc-900 dark:text-white focus:outline-none focus:border-[#00B53F]"
                />
              </div>
            </div>

            <div className="max-h-56 overflow-y-auto divide-y divide-zinc-100 dark:divide-zinc-800">
              {filteredPresence.length === 0 ? (
                <div className="py-8 px-4 text-center text-xs text-zinc-500 dark:text-zinc-400">
                  No users found in this view right now.
                </div>
              ) : (
                filteredPresence.map((u) => {
                  const online = isPresenceOnline(u);
                  return (
                    <div
                      key={u.id}
                      className="px-4 py-2.5 flex items-center justify-between gap-2.5 hover:bg-zinc-50 dark:hover:bg-zinc-800/40 transition"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="relative shrink-0">
                          <div className="w-8 h-8 rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-100 text-xs font-bold flex items-center justify-center">
                            {u.displayName.charAt(0).toUpperCase()}
                          </div>
                          <span
                            className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-white dark:border-zinc-900 ${
                              online ? 'bg-[#00B53F]' : 'bg-zinc-400'
                            }`}
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-semibold text-zinc-950 dark:text-white truncate">
                              {u.displayName}
                            </span>
                            {u.isAdmin && (
                              <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-[#00B53F]">
                                <ShieldCheck className="w-3 h-3" />
                                <span>Admin</span>
                              </span>
                            )}
                            {!u.isAdmin && u.isRider && (
                              <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-[#0F6FFF]">
                                <Bike className="w-3 h-3" />
                                <span>Rider</span>
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-zinc-500 dark:text-zinc-400">
                            {online ? 'Online now' : `Last seen ${formatPresenceTime(u.lastSeenAt)}`}
                          </div>
                        </div>
                      </div>

                      {u.userId !== adminUid && (
                        <button
                          type="button"
                          onClick={() => handleOpenChatWithUser(u)}
                          className="px-2.5 py-1.5 rounded-lg bg-[#00B53F] hover:bg-[#009b35] text-white text-[11px] font-semibold shrink-0 transition cursor-pointer"
                        >
                          Chat
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Active Support Threads Card */}
          <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 overflow-hidden flex-1">
            <div className="px-4 py-3 border-b border-zinc-100 dark:border-zinc-800 flex items-center justify-between">
              <h2 className="font-display text-sm font-bold text-zinc-950 dark:text-white inline-flex items-center gap-2">
                <Headphones className="w-4 h-4 text-[#00B53F]" />
                <span>Support Inbox</span>
              </h2>
              <span className="text-[11px] font-mono text-zinc-400">{threads.length}</span>
            </div>

            <div className="max-h-72 overflow-y-auto divide-y divide-zinc-100 dark:divide-zinc-800">
              {threads.length === 0 ? (
                <div className="py-10 px-4 text-center text-xs text-zinc-500 dark:text-zinc-400">
                  No support chats yet. Click <strong>Chat</strong> next to any online user to start messaging.
                </div>
              ) : (
                threads.map((t) => {
                  const userOnline = isPresenceOnline(presenceById.get(t.buyerId));
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => handleSelectThread(t)}
                      className={`w-full text-left px-4 py-3 flex items-center gap-3 transition cursor-pointer ${
                        selectedChatId === t.id
                          ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-l-2 border-[#00B53F]'
                          : 'hover:bg-zinc-50 dark:hover:bg-zinc-800/40'
                      }`}
                    >
                      <div className="relative shrink-0">
                        <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-[#00B53F] font-bold text-xs flex items-center justify-center">
                          {t.buyerName.charAt(0).toUpperCase()}
                        </div>
                        <span
                          className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-white dark:border-zinc-900 ${
                            userOnline ? 'bg-[#00B53F]' : 'bg-zinc-400'
                          }`}
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-zinc-950 dark:text-white truncate">
                            {t.buyerName}
                          </span>
                          <span className="text-[10px] text-zinc-400 shrink-0 tabular-nums">
                            {formatChatListTime(t.updatedAt)}
                          </span>
                        </div>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                          {t.lastMessage || 'New conversation'}
                        </p>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Right: Live Admin Text Chat Window */}
        <div
          className={`xl:col-span-7 bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 overflow-hidden flex flex-col min-h-[480px] max-h-[680px] ${
            selectedChatId ? 'flex' : 'hidden xl:flex'
          }`}
        >
          {selectedChatId && selectedUserTarget ? (
            <>
              <div className="px-4 py-3 border-b border-zinc-100 dark:border-zinc-800 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => setSelectedChatId(null)}
                    className="xl:hidden p-1.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-300 cursor-pointer"
                    aria-label="Back to users list"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <div className="relative shrink-0">
                    <div className="w-9 h-9 rounded-xl bg-[#00B53F] text-white font-bold text-xs flex items-center justify-center">
                      {selectedUserTarget.displayName.charAt(0).toUpperCase()}
                    </div>
                    <span
                      className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-white dark:border-zinc-900 ${
                        activeTargetOnline ? 'bg-[#00B53F]' : 'bg-zinc-400'
                      }`}
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-zinc-950 dark:text-white truncate">
                      {selectedUserTarget.displayName}
                    </div>
                    <div className="text-[11px] flex items-center gap-1.5">
                      <span
                        className={`font-semibold ${
                          activeTargetOnline
                            ? 'text-[#00B53F]'
                            : 'text-zinc-500 dark:text-zinc-400'
                        }`}
                      >
                        {activeTargetOnline
                          ? 'Online now'
                          : activeTargetPresence
                          ? `Last seen ${formatPresenceTime(activeTargetPresence.lastSeenAt)}`
                          : 'Offline'}
                      </span>
                    </div>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#00B53F] shrink-0">
                  <span className="w-2 h-2 rounded-full bg-[#00B53F] animate-pulse" />
                  <span>Admin Live</span>
                </span>
              </div>

              {chatError && (
                <div className="px-4 py-2 bg-red-50 dark:bg-red-950/50 border-b border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
                  {chatError}
                </div>
              )}

              <div
                ref={scrollRef}
                className="flex-1 overflow-y-auto p-4 space-y-3 bg-zinc-50/60 dark:bg-zinc-950/50"
              >
                {messages.length === 0 ? (
                  <div className="py-12 text-center text-xs text-zinc-500 dark:text-zinc-400">
                    Send a message below to start chatting live with{' '}
                    <strong className="text-zinc-900 dark:text-white">
                      {selectedUserTarget.displayName}
                    </strong>
                    .
                  </div>
                ) : (
                  messages.map((m) => {
                    const isMe = adminUid ? m.senderId === adminUid : false;
                    const timeStr = m.createdAt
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
                        <span className="text-[10px] text-zinc-400 mb-0.5 px-1">
                          {isMe ? 'You (Admin)' : m.senderName}
                          {timeStr ? ` • ${timeStr}` : ''}
                        </span>
                        <div
                          className={`max-w-[85%] rounded-2xl px-4 py-2 text-xs leading-relaxed shadow-2xs ${
                            isMe
                              ? 'bg-[#00B53F] text-white rounded-br-xs'
                              : 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 border border-zinc-200 dark:border-zinc-700 rounded-bl-xs'
                          }`}
                        >
                          {m.text}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <div className="px-3 py-2 border-t border-zinc-100 dark:border-zinc-800 flex items-center gap-1.5 overflow-x-auto bg-white dark:bg-zinc-900">
                {ADMIN_QUICK_REPLIES.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    disabled={sending}
                    onClick={() => handleSend(chip)}
                    className="text-[11px] bg-zinc-100 dark:bg-zinc-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/60 hover:text-[#00B53F] text-zinc-700 dark:text-zinc-200 px-2.5 py-1 rounded-full whitespace-nowrap transition border border-zinc-200 dark:border-zinc-700 cursor-pointer shrink-0"
                  >
                    {chip}
                  </button>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSend(replyText);
                }}
                className="p-3 border-t border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 flex items-center gap-2"
              >
                <input
                  type="text"
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  disabled={sending}
                  placeholder={`Reply to ${selectedUserTarget.displayName}...`}
                  className="flex-1 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl px-3.5 py-2.5 text-xs text-zinc-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00B53F]/25 focus:border-[#00B53F]"
                />
                <button
                  type="submit"
                  disabled={!replyText.trim() || sending}
                  className="bg-[#00B53F] hover:bg-[#009b35] disabled:opacity-50 text-white p-2.5 rounded-xl transition cursor-pointer"
                  aria-label="Send reply"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 text-[#00B53F] flex items-center justify-center mb-3">
                <MessageSquare className="w-6 h-6" />
              </div>
              <h3 className="text-sm font-bold text-zinc-950 dark:text-white">
                Admin Live Chat
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 max-w-xs">
                Pick any online user or open a support thread on the left to chat live in real time.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
