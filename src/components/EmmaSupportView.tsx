import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bot,
  CheckCheck,
  MessageSquare,
  Phone,
  Send,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {
  addDoc,
  auth,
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
import { isPresenceOnline, UserPresenceRecord } from '../hooks/useUserPresence';
import { formatMessageClockTime, getMessageDayLabel } from '../utils/chatTime';
import { playNotificationSound } from '../utils/sound';
import { OzaraSpinnerRing } from './OzaraLoader';

interface SupportMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  createdAt: number;
}

interface EmmaSupportViewProps {
  userUid: string | null;
  userEmail?: string | null;
  userName?: string | null;
  userCity?: string;
  onOpenMessages: () => void;
  onOpenAuth: () => void;
  onBack: () => void;
}

const QUICK_SUPPORT_CHIPS = [
  'How do I sell an item?',
  'How do I earn Ozara Coins?',
  'How do I book an Ozara Ride?',
  'Safety tips for buyers & sellers',
];

export const EmmaSupportView: React.FC<EmmaSupportViewProps> = ({
  userUid,
  userEmail,
  userName,
  userCity,
  onOpenMessages,
  onOpenAuth,
  onBack,
}) => {
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [guestMessages, setGuestMessages] = useState<SupportMessage[]>([]);
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [isEmmaReplying, setIsEmmaReplying] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [adminOnlineCount, setAdminOnlineCount] = useState(0);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const initialLoadedRef = useRef(false);
  const seenIdsRef = useRef<Set<string>>(new Set());

  const currentUserName =
    (userName && userName.trim()) ||
    (userEmail ? userEmail.split('@')[0] : 'Guest');
  const supportThreadId = userUid
    ? `chat_support_${userUid}`.replace(/[^a-zA-Z0-9_-]/g, '_')
    : 'chat_support_guest';

  // Monitor live admin availability
  useEffect(() => {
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
  }, []);

  // Load persisted support messages for signed-in users (shares history with AdminLiveChatPanel)
  useEffect(() => {
    initialLoadedRef.current = false;
    seenIdsRef.current = new Set();

    if (!userUid) {
      setMessages([]);
      return;
    }

    const msgsQuery = query(
      collection(db, 'chats', supportThreadId, 'messages'),
      orderBy('createdAt', 'asc'),
      limit(100)
    );

    const handleSnap = (snap: any) => {
      const next: SupportMessage[] = [];
      let hasNewExternal = false;
      snap.forEach((d: any) => {
        const data = d.data() || {};
        const senderId = String(data.senderId || '');
        const createdAt =
          typeof data.createdAt === 'number'
            ? data.createdAt
            : Number(data.createdAt) || Date.parse(String(data.createdAt || '')) || 0;
        if (initialLoadedRef.current && !seenIdsRef.current.has(d.id) && senderId !== userUid) {
          hasNewExternal = true;
        }
        seenIdsRef.current.add(d.id);
        next.push({
          id: d.id,
          senderId,
          senderName: String(data.senderName || 'Support'),
          text: String(data.text || ''),
          createdAt,
        });
      });

      next.sort((a, b) => a.createdAt - b.createdAt);
      if (hasNewExternal) {
        playNotificationSound('message');
      }
      initialLoadedRef.current = true;
      setMessages(next);
      setErrorMsg(null);
    };

    getDocs(msgsQuery).then(handleSnap).catch(() => {});
    const unsub = onSnapshot(msgsQuery, handleSnap, () => {});
    const pollId = window.setInterval(() => {
      getDocs(msgsQuery).then(handleSnap).catch(() => {});
    }, 6000);

    return () => {
      unsub();
      window.clearInterval(pollId);
    };
  }, [userUid, supportThreadId]);

  const displayedMessages = userUid ? messages : guestMessages;

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [displayedMessages, isEmmaReplying]);

  const askEmma = async (question: string, prior: SupportMessage[], activeUid: string | null) => {
    setIsEmmaReplying(true);
    try {
      const history = prior.slice(-8).map((m) => ({
        role: m.senderId === 'emma_ai' ? 'assistant' : 'user',
        text: m.text,
      }));

      const res = await fetch('/api/support/emma', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: question,
          history,
          userName: currentUserName,
          city: userCity || 'Uganda',
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        reply?: string;
        error?: string;
      };

      if (!res.ok || !data.reply) {
        setErrorMsg(data.error || 'EMMA AI could not respond right now. Please try again.');
        return;
      }

      const replyText = data.reply.trim();
      const replyTime = Date.now();
      const localReplyId = `emma_${replyTime}`;

      if (activeUid) {
        seenIdsRef.current.add(localReplyId);
        setMessages((prev) =>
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
          const replyRef = await addDoc(collection(db, 'chats', supportThreadId, 'messages'), {
            senderId: 'emma_ai',
            senderName: 'EMMA AI',
            text: replyText.slice(0, 2000),
            createdAt: replyTime,
          });
          if (replyRef?.id) {
            seenIdsRef.current.add(replyRef.id);
            setMessages((prev) => {
              if (prev.some((m) => m.id === replyRef.id)) {
                return prev.filter((m) => m.id !== localReplyId);
              }
              return prev.map((m) => (m.id === localReplyId ? { ...m, id: replyRef.id } : m));
            });
          }

          await setDoc(
            doc(db, 'chats', supportThreadId),
            {
              listingId: 'support',
              listingTitle: 'EMMA AI · Ozara Support',
              listingPrice: 0,
              listingImage: '',
              sellerName: 'EMMA AI',
              sellerOwnerId: null,
              buyerName: currentUserName.slice(0, 100),
              buyerId: activeUid,
              participantIds: [activeUid],
              lastMessage: replyText.slice(0, 500),
              updatedAt: new Date().toISOString(),
            },
            { merge: true }
          );
        } catch {
          // Reply remains visible locally even if DB write fails
        }
      } else {
        setGuestMessages((prev) => [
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
      setErrorMsg('Unable to reach EMMA AI Support right now. Check your connection.');
    } finally {
      setIsEmmaReplying(false);
    }
  };

  const handleSend = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || isSending || isEmmaReplying) return;

    const activeUid = auth.currentUser?.uid || userUid;
    const msgTime = Date.now();
    setInput('');
    setErrorMsg(null);

    if (!activeUid) {
      const guestMsg: SupportMessage = {
        id: `guest_${msgTime}`,
        senderId: 'guest_customer',
        senderName: 'You',
        text: trimmed.slice(0, 1000),
        createdAt: msgTime,
      };
      const prior = guestMessages;
      setGuestMessages((prev) => [...prev, guestMsg]);
      await askEmma(trimmed, prior, null);
      return;
    }

    const tempId = `local_${msgTime}`;
    const userMsg: SupportMessage = {
      id: tempId,
      senderId: activeUid,
      senderName: currentUserName.slice(0, 100),
      text: trimmed.slice(0, 1000),
      createdAt: msgTime,
    };

    const prior = messages;
    seenIdsRef.current.add(tempId);
    setMessages((prev) => [...prev, userMsg]);
    setIsSending(true);

    try {
      await setDoc(
        doc(db, 'chats', supportThreadId),
        {
          listingId: 'support',
          listingTitle: 'EMMA AI · Ozara Support',
          listingPrice: 0,
          listingImage: '',
          sellerName: 'EMMA AI',
          sellerOwnerId: null,
          buyerName: currentUserName.slice(0, 100),
          buyerId: activeUid,
          participantIds: [activeUid],
          lastMessage: trimmed.slice(0, 500),
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      );

      const ref = await addDoc(collection(db, 'chats', supportThreadId, 'messages'), {
        senderId: activeUid,
        senderName: currentUserName.slice(0, 100),
        text: trimmed.slice(0, 1000),
        createdAt: msgTime,
      });

      if (ref?.id) {
        seenIdsRef.current.add(ref.id);
        setMessages((prev) => {
          if (prev.some((m) => m.id === ref.id)) {
            return prev.filter((m) => m.id !== tempId);
          }
          return prev.map((m) => (m.id === tempId ? { ...m, id: ref.id } : m));
        });
      }
    } catch {
      // Still allow EMMA AI to reply immediately
    } finally {
      setIsSending(false);
    }

    await askEmma(trimmed, [...prior, userMsg], activeUid);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleSend(input);
  };

  const isDisabled = isSending || isEmmaReplying;

  return (
    <div className="max-w-4xl mx-auto px-3 sm:px-6 py-4 sm:py-6 animate-fade-in">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-3 mb-3">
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
            <Bot className="w-4 h-4 text-[#0F6FFF] shrink-0" />
            <span className="truncate">EMMA AI Support</span>
          </h1>
        </div>

        <button
          type="button"
          onClick={userUid ? onOpenMessages : onOpenAuth}
          className="h-9 px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:border-[#00B53F] text-xs font-semibold text-zinc-700 dark:text-zinc-200 inline-flex items-center gap-1.5 transition cursor-pointer shrink-0"
        >
          <MessageSquare className="w-3.5 h-3.5 text-[#00B53F]" />
          <span>{userUid ? 'User Messages' : 'Sign In for Chats'}</span>
        </button>
      </div>

      {/* Dedicated EMMA AI Support Card */}
      <div className="bg-white dark:bg-zinc-900 rounded-2xl overflow-hidden border border-zinc-200 dark:border-zinc-800 shadow-sm flex flex-col h-[calc(100dvh-175px)] min-h-[420px] md:max-h-[720px]">
        {/* Support Agent Header */}
        <div className="px-4 py-3 bg-white dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="relative w-10 h-10 rounded-2xl bg-[#0F6FFF] text-white flex items-center justify-center shrink-0">
              <Bot className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h2 className="text-sm font-bold text-zinc-950 dark:text-white truncate">
                  EMMA AI Assistant
                </h2>
                <Sparkles className="w-3.5 h-3.5 text-[#0F6FFF] shrink-0" />
              </div>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                24/7 Automated Help{adminOnlineCount > 0 ? ' · Human Admin Online' : ''}
              </p>
            </div>
          </div>

          <a
            href="tel:+256747943247"
            className="h-9 px-3 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-100 text-xs font-semibold inline-flex items-center gap-1.5 transition shrink-0"
            title="Call Ozara Support"
          >
            <Phone className="w-3.5 h-3.5 text-[#00B53F]" />
            <span className="hidden sm:inline">+256 747 943247</span>
          </a>
        </div>

        {/* Info Banner */}
        <div className="px-4 py-2 bg-blue-50/70 dark:bg-blue-950/25 border-b border-blue-100 dark:border-blue-900/40 flex items-center justify-between gap-2 text-[11px] text-blue-800 dark:text-blue-300">
          <span className="inline-flex items-center gap-1.5 truncate">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            <span>Separate from your buyer &amp; seller WhatsApp-style Messenger.</span>
          </span>
        </div>

        {errorMsg && (
          <div className="px-4 py-2 bg-red-50 dark:bg-red-950/60 border-b border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-xs">
            {errorMsg}
          </div>
        )}

        {/* Messages Feed */}
        <div
          ref={scrollRef}
          className="flex-1 overflow-y-auto p-4 space-y-3 bg-zinc-50/70 dark:bg-zinc-950/60"
        >
          {displayedMessages.length === 0 && (
            <div className="flex flex-col items-start">
              <span className="text-[10px] text-[#0F6FFF] dark:text-blue-400 font-semibold mb-1 px-1">
                EMMA AI
              </span>
              <div className="max-w-[85%] rounded-2xl rounded-tl-xs px-4 py-3 text-xs sm:text-[13px] bg-white dark:bg-zinc-800 text-zinc-800 dark:text-zinc-100 border border-blue-200/80 dark:border-blue-900/50 shadow-2xs leading-relaxed">
                Hi {currentUserName}! I am <strong>EMMA AI</strong>, your dedicated Ozara Express assistant. Ask me anything about posting ads, verified shops, Ozara Ride delivery, Shelf Sprout books, or Ozara Coins.
              </div>
            </div>
          )}

          {displayedMessages.map((m, idx) => {
            const isMe = Boolean(
              (userUid && m.senderId === userUid) || m.senderId === 'guest_customer'
            );
            const isEmma = m.senderId === 'emma_ai';
            const dayLabel = getMessageDayLabel(m.createdAt);
            const prevDayLabel =
              idx > 0 ? getMessageDayLabel(displayedMessages[idx - 1].createdAt) : null;
            const showDayDivider = idx === 0 || dayLabel !== prevDayLabel;

            return (
              <React.Fragment key={m.id}>
                {showDayDivider && (
                  <div className="flex justify-center my-2">
                    <span className="px-3 py-0.5 rounded-lg bg-zinc-200/70 dark:bg-zinc-800 text-[10px] font-semibold text-zinc-600 dark:text-zinc-300">
                      {dayLabel}
                    </span>
                  </div>
                )}

                <div className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
                  {!isMe && (
                    <span
                      className={`text-[10px] mb-0.5 px-1 font-semibold ${
                        isEmma ? 'text-[#0F6FFF] dark:text-blue-400' : 'text-[#00B53F]'
                      }`}
                    >
                      {isEmma ? 'EMMA AI' : m.senderName}
                    </span>
                  )}
                  <div
                    className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs sm:text-[13px] shadow-2xs leading-relaxed whitespace-pre-wrap break-words ${
                      isMe
                        ? 'bg-[#0F6FFF] text-white rounded-tr-xs'
                        : 'bg-white dark:bg-zinc-800 text-zinc-800 dark:text-zinc-100 border border-zinc-200/90 dark:border-zinc-700/70 rounded-tl-xs'
                    }`}
                  >
                    <span>{m.text}</span>
                    <div
                      className={`mt-1 flex items-center justify-end gap-1 text-[10px] tabular-nums ${
                        isMe ? 'text-blue-100' : 'text-zinc-400 dark:text-zinc-500'
                      }`}
                    >
                      <span>{formatMessageClockTime(m.createdAt)}</span>
                      {isMe && <CheckCheck className="w-3 h-3" />}
                    </div>
                  </div>
                </div>
              </React.Fragment>
            );
          })}

          {isEmmaReplying && (
            <div className="flex flex-col items-start">
              <span className="text-[10px] text-[#0F6FFF] dark:text-blue-400 font-semibold mb-1 px-1">
                EMMA AI
              </span>
              <div className="inline-flex items-center gap-2.5 bg-white dark:bg-zinc-800 border border-blue-200/80 dark:border-blue-900/50 rounded-2xl rounded-tl-xs px-3.5 py-2.5 text-xs text-zinc-600 dark:text-zinc-300 shadow-2xs">
                <OzaraSpinnerRing size="xs" />
                <span>EMMA AI is typing...</span>
              </div>
            </div>
          )}
        </div>

        {/* Quick Questions */}
        <div className="px-3 py-2 bg-white dark:bg-zinc-900 border-t border-zinc-100 dark:border-zinc-800 flex items-center gap-1.5 overflow-x-auto scrollbar-none">
          {QUICK_SUPPORT_CHIPS.map((chip) => (
            <button
              key={chip}
              type="button"
              disabled={isDisabled}
              onClick={() => handleSend(chip)}
              className="text-[11px] bg-zinc-100 dark:bg-zinc-800 hover:bg-blue-50 dark:hover:bg-blue-950/60 hover:text-[#0F6FFF] text-zinc-700 dark:text-zinc-200 px-3 py-1.5 rounded-lg whitespace-nowrap transition border border-zinc-200 dark:border-zinc-700 disabled:opacity-50 cursor-pointer shrink-0"
            >
              {chip}
            </button>
          ))}
        </div>

        {/* Composer */}
        <form
          onSubmit={handleSubmit}
          className="p-3 bg-white dark:bg-zinc-900 border-t border-zinc-200 dark:border-zinc-800 flex items-center gap-2"
        >
          <input
            type="text"
            placeholder="Ask EMMA AI anything about Ozara Express..."
            value={input}
            disabled={isDisabled}
            onChange={(e) => setInput(e.target.value)}
            className="flex-1 h-11 bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-full px-4 text-xs sm:text-sm text-zinc-900 dark:text-white placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-[#0F6FFF]/40 disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={!input.trim() || isDisabled}
            className="w-11 h-11 rounded-full bg-[#0F6FFF] hover:bg-blue-700 disabled:opacity-45 text-white flex items-center justify-center transition shadow-xs cursor-pointer shrink-0"
            aria-label="Send question to EMMA AI"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
};
