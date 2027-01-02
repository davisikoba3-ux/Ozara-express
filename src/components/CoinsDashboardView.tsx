import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  Copy,
  Search,
  Send,
  Share2,
  Store,
  Users,
} from 'lucide-react';
import { CoinTransaction, CoinWallet, Listing, ShopProfile } from '../types';
import { SmartImage } from './SmartImage';
import { OzaraCoin } from './OzaraCoin';

interface CoinsDashboardViewProps {
  userUid: string | null;
  userEmail: string | null;
  wallet: CoinWallet;
  transactions: CoinTransaction[];
  isLoading: boolean;
  shops: ShopProfile[];
  listings: Listing[];
  onBack: () => void;
  onOpenAuth: () => void;
  onShowToast: (msg: string) => void;
  onAwardShareCoins: (params: {
    targetType: 'listing' | 'shop' | 'invite';
    targetId: string;
    targetTitle: string;
    amount?: number;
  }) => Promise<boolean>;
  onGiftCoins: (params: {
    recipientId: string;
    recipientName: string;
    targetType: 'listing' | 'shop' | 'user';
    targetId: string;
    targetTitle: string;
    amount: number;
    note?: string;
  }) => Promise<boolean>;
  onOpenShop: (shop: ShopProfile) => void;
  onSelectListing: (listing: Listing) => void;
  onOpenFollowModal?: () => void;
  followedPlatformsCount?: number;
}

type LedgerFilter = 'all' | 'earned' | 'received' | 'gifted';

interface GiftRecipient {
  id: string;
  name: string;
  subtitle: string;
  targetType: 'shop' | 'listing' | 'user';
  targetId: string;
  targetTitle: string;
  avatarUrl?: string;
}

export const CoinsDashboardView: React.FC<CoinsDashboardViewProps> = ({
  userUid,
  userEmail,
  wallet,
  transactions,
  isLoading,
  shops,
  listings,
  onBack,
  onOpenAuth,
  onShowToast,
  onAwardShareCoins,
  onGiftCoins,
  onOpenShop,
  onSelectListing,
  onOpenFollowModal,
  followedPlatformsCount = 0,
}) => {
  const [ledgerFilter, setLedgerFilter] = useState<LedgerFilter>('all');
  const [copiedInvite, setCopiedInvite] = useState(false);

  // Gift Coins form state
  const [recipientQuery, setRecipientQuery] = useState('');
  const [selectedRecipient, setSelectedRecipient] = useState<GiftRecipient | null>(null);
  const [giftAmount, setGiftAmount] = useState<string>('10');
  const [giftNote, setGiftNote] = useState<string>('');
  const [isSendingGift, setIsSendingGift] = useState(false);

  const inviteCode = userUid ? `OZARA-${userUid.slice(0, 6).toUpperCase()}` : 'OZARA-GUEST';
  const inviteLink = `${window.location.origin}/?ref=${inviteCode}`;

  // Build unique giftable shops & sellers excluding current user
  const giftRecipients = useMemo<GiftRecipient[]>(() => {
    const map = new Map<string, GiftRecipient>();

    shops.forEach((shop) => {
      if (!shop.ownerId || shop.ownerId === userUid) return;
      map.set(shop.ownerId, {
        id: shop.ownerId,
        name: shop.name,
        subtitle: `@${shop.handle} · ${shop.city}`,
        targetType: 'shop',
        targetId: shop.id,
        targetTitle: shop.name,
        avatarUrl: shop.avatarUrl,
      });
    });

    listings.forEach((item) => {
      const ownerId =
        item.ownerId ||
        `seller_${(item.seller.name || 'store').toLowerCase().replace(/[^a-z0-9_-]/g, '_').slice(0, 30)}`;
      if (ownerId === userUid) return;
      if (!map.has(ownerId)) {
        map.set(ownerId, {
          id: ownerId,
          name: item.seller.name,
          subtitle: `${item.district} · ${item.title}`,
          targetType: 'listing',
          targetId: item.id,
          targetTitle: item.title,
        });
      }
    });

    return Array.from(map.values());
  }, [shops, listings, userUid]);

  const filteredRecipients = useMemo(() => {
    const q = recipientQuery.trim().toLowerCase();
    if (!q) return giftRecipients.slice(0, 8);
    return giftRecipients
      .filter(
        (r) =>
          r.name.toLowerCase().includes(q) || r.subtitle.toLowerCase().includes(q)
      )
      .slice(0, 10);
  }, [giftRecipients, recipientQuery]);

  const shareableShops = useMemo(() => shops.slice(0, 2), [shops]);
  const shareableListings = useMemo(() => listings.slice(0, 4), [listings]);

  const filteredTransactions = useMemo(() => {
    if (!userUid) return [];
    return transactions.filter((tx) => {
      if (ledgerFilter === 'earned') return tx.type === 'share_reward';
      if (ledgerFilter === 'received') return tx.type === 'gift' && tx.recipientId === userUid;
      if (ledgerFilter === 'gifted') return tx.type === 'gift' && tx.senderId === userUid;
      return true;
    });
  }, [transactions, ledgerFilter, userUid]);

  const handleShareInvite = async () => {
    const shareText = `Buy, sell, and visit local stores on Ozara Express! Join with my link: ${inviteLink}`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Join Ozara Express',
          text: shareText,
          url: inviteLink,
        });
        await onAwardShareCoins({
          targetType: 'invite',
          targetId: inviteCode,
          targetTitle: 'Ozara Express Invite Link',
          amount: 25,
        });
      } catch {
        // user dismissed share sheet
      }
      return;
    }

    if (navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(inviteLink);
        setCopiedInvite(true);
        setTimeout(() => setCopiedInvite(false), 2400);
        const earned = await onAwardShareCoins({
          targetType: 'invite',
          targetId: inviteCode,
          targetTitle: 'Ozara Express Invite Link',
          amount: 25,
        });
        if (!earned) {
          onShowToast('Invite link copied!');
        }
      } catch {
        onShowToast('Could not copy invite link');
      }
    }
  };

  const handleQuickShareListing = async (listing: Listing) => {
    const url = `${window.location.origin}/?item=${encodeURIComponent(listing.id)}`;
    const shareText = `${listing.title} - UGX ${listing.price.toLocaleString()} (${listing.district}) on Ozara Express`;
    if (navigator.share) {
      try {
        await navigator.share({ title: listing.title, text: shareText, url });
        await onAwardShareCoins({
          targetType: 'listing',
          targetId: listing.id,
          targetTitle: listing.title,
          amount: 10,
        });
      } catch {
        // cancelled
      }
      return;
    }
    if (navigator.clipboard) {
      await navigator.clipboard.writeText(`${shareText} - ${url}`);
      const earned = await onAwardShareCoins({
        targetType: 'listing',
        targetId: listing.id,
        targetTitle: listing.title,
        amount: 10,
      });
      if (!earned) {
        onShowToast('Product link copied!');
      }
    }
  };

  const handleQuickShareShop = async (shop: ShopProfile) => {
    const cleanHandle = (shop.handle || '').toLowerCase().trim().replace(/[^a-z0-9_-]/g, '_');
    const url = `${window.location.origin}/${encodeURIComponent(cleanHandle || shop.id)}`;
    const shareText = `Visit ${shop.name} (@${shop.handle}) on Ozara Express`;
    if (navigator.share) {
      try {
        await navigator.share({ title: shop.name, text: shareText, url });
        await onAwardShareCoins({
          targetType: 'shop',
          targetId: shop.id,
          targetTitle: shop.name,
          amount: 10,
        });
      } catch {
        // cancelled
      }
      return;
    }
    if (navigator.clipboard) {
      await navigator.clipboard.writeText(`${shareText} - ${url}`);
      const earned = await onAwardShareCoins({
        targetType: 'shop',
        targetId: shop.id,
        targetTitle: shop.name,
        amount: 10,
      });
      if (!earned) {
        onShowToast('Store link copied!');
      }
    }
  };

  const parsedGiftAmount = Math.max(0, Math.floor(Number(giftAmount) || 0));

  const handleSendGift = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRecipient) {
      onShowToast('Select a store or seller to gift Coins to');
      return;
    }
    if (parsedGiftAmount < 1) {
      onShowToast('Enter at least 1 Coin to gift');
      return;
    }
    if (wallet.coinsBalance < parsedGiftAmount) {
      onShowToast('Not enough Coins. Share products or stores to earn more!');
      return;
    }
    setIsSendingGift(true);
    try {
      const ok = await onGiftCoins({
        recipientId: selectedRecipient.id,
        recipientName: selectedRecipient.name,
        targetType: selectedRecipient.targetType,
        targetId: selectedRecipient.targetId,
        targetTitle: selectedRecipient.targetTitle,
        amount: parsedGiftAmount,
        note: giftNote.trim() || undefined,
      });
      if (ok) {
        setGiftNote('');
        setSelectedRecipient(null);
      }
    } finally {
      setIsSendingGift(false);
    }
  };

  const formatTime = (ts: number) => {
    try {
      return new Date(ts).toLocaleString(undefined, {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return '';
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-7 animate-fade-in space-y-6">
      {/* Top Header */}
      <div className="space-y-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-zinc-700 dark:text-zinc-200 hover:text-[#00B53F] transition cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back</span>
        </button>

        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-zinc-200 dark:border-zinc-800">
          <div className="flex items-center gap-3">
            <OzaraCoin size={42} />
            <div>
              <h1 className="font-display text-lg sm:text-2xl font-bold text-zinc-950 dark:text-white leading-tight">
                Ozara Coins
              </h1>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Share to earn. Gift to sellers.
              </p>
            </div>
          </div>
          {userUid && (
            <span className="text-xs font-semibold text-zinc-600 dark:text-zinc-300 truncate max-w-[180px]">
              {userEmail || userUid.slice(0, 10)}
            </span>
          )}
        </div>
      </div>

      {!userUid ? (
        <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-6 text-center space-y-3.5 max-w-md mx-auto">
          <OzaraCoin size={48} className="mx-auto" />
          <div className="space-y-1">
            <h2 className="font-display text-base font-bold text-zinc-950 dark:text-white">
              Sign in for Ozara Coins
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Earn coins when you share links and gift them to any shop.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenAuth}
            className="bg-[#00B53F] hover:bg-[#009b35] text-white px-5 py-2.5 rounded-xl text-xs font-bold transition cursor-pointer inline-flex items-center gap-1.5"
          >
            <Users className="w-3.5 h-3.5" />
            <span>Sign In</span>
          </button>
        </div>
      ) : (
        <>
          {/* Compact Ozara Coin Wallet Summary */}
          <section className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 overflow-hidden shadow-xs">
            <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <OzaraCoin size={46} />
                <div>
                  <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 block">
                    Available Balance
                  </span>
                  <div className="flex items-baseline gap-1.5">
                    <span className="font-mono tabular-nums text-2xl sm:text-3xl font-extrabold text-zinc-950 dark:text-white tracking-tight">
                      {wallet.coinsBalance.toLocaleString()}
                    </span>
                    <span className="text-xs font-bold text-amber-600 dark:text-amber-400">
                      OZC
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleShareInvite}
                  className="bg-[#00B53F] hover:bg-[#009b35] text-white px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition whitespace-nowrap cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Share (+25)</span>
                </button>
                <a
                  href="#gift-coins-section"
                  className="bg-amber-400 hover:bg-amber-300 text-zinc-950 px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition whitespace-nowrap"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Gift Coins</span>
                </a>
              </div>
            </div>

            {/* 4-Column Metric Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 border-t border-zinc-200 dark:border-zinc-800 divide-y sm:divide-y-0 sm:divide-x divide-zinc-200 dark:divide-zinc-800 bg-zinc-50/60 dark:bg-zinc-950/40">
              <div className="p-3 sm:p-4">
                <span className="text-[11px] text-zinc-500 dark:text-zinc-400 block">
                  Earned
                </span>
                <span className="font-mono tabular-nums text-base sm:text-lg font-bold text-[#00B53F] mt-0.5 block">
                  +{wallet.totalEarned.toLocaleString()}
                </span>
              </div>
              <div className="p-4 sm:p-5">
                <span className="text-xs text-zinc-500 dark:text-zinc-400 block">
                  Received
                </span>
                <span className="font-mono tabular-nums text-xl font-extrabold text-amber-600 dark:text-amber-400 mt-1 block">
                  +{wallet.totalReceived.toLocaleString()}
                </span>
              </div>
              <div className="p-4 sm:p-5">
                <span className="text-xs text-zinc-500 dark:text-zinc-400 block">
                  Gifted
                </span>
                <span className="font-mono tabular-nums text-xl font-extrabold text-zinc-900 dark:text-zinc-100 mt-1 block">
                  {wallet.totalGifted.toLocaleString()}
                </span>
              </div>
              <div className="p-4 sm:p-5">
                <span className="text-xs text-zinc-500 dark:text-zinc-400 block">
                  Shares
                </span>
                <span className="font-mono tabular-nums text-xl font-extrabold text-[#0F6FFF] mt-1 block">
                  {wallet.sharesCount.toLocaleString()}
                </span>
              </div>
            </div>
          </section>

          {/* 2-Column Workspace: Earn Coins + Gift Coins */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left: Earn Coins */}
            <section className="lg:col-span-6 bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-5 sm:p-6 space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="font-display text-base font-bold text-zinc-950 dark:text-white">
                    Earn Coins
                  </h2>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                    Invite +25 · Follow +15 · Share +10
                  </p>
                </div>
                {onOpenFollowModal && (
                  <button
                    type="button"
                    onClick={onOpenFollowModal}
                    className="px-3 py-1.5 rounded-lg bg-[#0F6FFF] hover:bg-blue-700 text-white text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition"
                  >
                    {followedPlatformsCount >= 3 ? 'Socials Followed' : 'Follow & Earn +45'}
                  </button>
                )}
              </div>

              {/* Invite Link Bar */}
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  readOnly
                  value={inviteLink}
                  className="flex-1 px-3.5 py-2.5 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-xs font-mono text-zinc-800 dark:text-zinc-200 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleShareInvite}
                  className="bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 hover:opacity-90 px-4 py-2.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
                >
                  {copiedInvite ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#00B53F]" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedInvite ? 'Shared & Earned!' : 'Share Invite'}</span>
                </button>
              </div>

              {/* Quick Share Stores & Listings */}
              <div className="space-y-3 pt-2 border-t border-zinc-100 dark:border-zinc-800">
                <div className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  Quick Share (+10 each)
                </div>

                <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {shareableShops.map((shop) => (
                    <div
                      key={shop.id}
                      className="py-2.5 flex items-center justify-between gap-3"
                    >
                      <button
                        type="button"
                        onClick={() => onOpenShop(shop)}
                        className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer group"
                      >
                        <div className="w-9 h-9 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-[#0F6FFF] flex items-center justify-center shrink-0 overflow-hidden">
                          {shop.avatarUrl ? (
                            <SmartImage
                              src={shop.avatarUrl}
                              alt={shop.name}
                              containerClassName="relative w-full h-full overflow-hidden"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <Store className="w-4 h-4" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-zinc-900 dark:text-white truncate group-hover:text-[#0F6FFF]">
                            {shop.name}
                          </p>
                          <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                            Store · {shop.city}
                          </p>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleQuickShareShop(shop)}
                        className="px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 hover:border-[#00B53F] text-xs font-semibold text-zinc-800 dark:text-zinc-200 hover:text-[#00B53F] inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap cursor-pointer transition"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                        <span>+10 Coins</span>
                      </button>
                    </div>
                  ))}

                  {shareableListings.map((item) => (
                    <div
                      key={item.id}
                      className="py-2.5 flex items-center justify-between gap-3"
                    >
                      <button
                        type="button"
                        onClick={() => onSelectListing(item)}
                        className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer group"
                      >
                        <div className="w-9 h-9 rounded-lg bg-zinc-100 dark:bg-zinc-800 overflow-hidden shrink-0">
                          <SmartImage
                            src={item.imageUrl}
                            alt={item.title}
                            containerClassName="relative w-full h-full overflow-hidden"
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-zinc-900 dark:text-white truncate group-hover:text-[#00B53F]">
                            {item.title}
                          </p>
                          <p className="text-[11px] font-mono tabular-nums text-zinc-500 dark:text-zinc-400 truncate">
                            UGX {item.price.toLocaleString()} · {item.district}
                          </p>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleQuickShareListing(item)}
                        className="px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 hover:border-[#00B53F] text-xs font-semibold text-zinc-800 dark:text-zinc-200 hover:text-[#00B53F] inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap cursor-pointer transition"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                        <span>+10 Coins</span>
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* Right: Gift Coins to Others */}
            <section
              id="gift-coins-section"
              className="lg:col-span-6 bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-5 sm:p-6 space-y-4"
            >
              <div>
                <h2 className="font-display text-base font-bold text-zinc-950 dark:text-white">
                  Gift Coins
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  Send to any shop or seller
                </p>
              </div>

              <form onSubmit={handleSendGift} className="space-y-4">
                {/* Search Recipient */}
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    Choose a Store or Seller
                  </label>
                  <div className="relative">
                    <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-2.5 pointer-events-none" />
                    <input
                      type="text"
                      value={recipientQuery}
                      onChange={(e) => setRecipientQuery(e.target.value)}
                      placeholder="Search store name or seller..."
                      className="w-full pl-9 pr-3 py-2 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-xs text-zinc-950 dark:text-white placeholder:text-zinc-400 focus:outline-none focus:border-amber-500"
                    />
                  </div>

                  <div className="max-h-44 overflow-y-auto divide-y divide-zinc-100 dark:divide-zinc-800 border border-zinc-200 dark:border-zinc-800 rounded-xl">
                    {filteredRecipients.length === 0 ? (
                      <div className="p-4 text-center text-xs text-zinc-500 dark:text-zinc-400">
                        No matching stores or sellers found.
                      </div>
                    ) : (
                      filteredRecipients.map((rec) => {
                        const isSelected = selectedRecipient?.id === rec.id;
                        return (
                          <button
                            key={rec.id}
                            type="button"
                            onClick={() => setSelectedRecipient(rec)}
                            className={`w-full px-3 py-2.5 flex items-center justify-between gap-2 text-left transition cursor-pointer ${
                              isSelected
                                ? 'bg-amber-50 dark:bg-amber-950/40'
                                : 'hover:bg-zinc-50 dark:hover:bg-zinc-800/50'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className="w-8 h-8 rounded-lg bg-zinc-900 dark:bg-zinc-800 text-white flex items-center justify-center text-xs font-bold shrink-0 overflow-hidden">
                                {rec.avatarUrl ? (
                                  <img
                                    src={rec.avatarUrl}
                                    alt={rec.name}
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  rec.name.charAt(0).toUpperCase()
                                )}
                              </div>
                              <div className="min-w-0">
                                <p className="text-xs font-bold text-zinc-950 dark:text-white truncate">
                                  {rec.name}
                                </p>
                                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                                  {rec.subtitle}
                                </p>
                              </div>
                            </div>
                            {isSelected && (
                              <CheckCircle2 className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                            )}
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>

                {/* Amount Presets */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-zinc-700 dark:text-zinc-300">
                      Amount (Coins)
                    </span>
                    <span className="font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
                      Balance: {wallet.coinsBalance.toLocaleString()} Coins
                    </span>
                  </div>
                  <div className="grid grid-cols-5 gap-2">
                    {[5, 10, 25, 50].map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => setGiftAmount(String(amt))}
                        className={`py-2 rounded-xl text-xs font-mono tabular-nums font-bold border transition cursor-pointer ${
                          parsedGiftAmount === amt
                            ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300'
                            : 'border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200 hover:border-zinc-400'
                        }`}
                      >
                        {amt}
                      </button>
                    ))}
                    <input
                      type="number"
                      min={1}
                      max={5000}
                      value={giftAmount}
                      onChange={(e) => setGiftAmount(e.target.value)}
                      aria-label="Custom Coins amount"
                      className="px-2 py-2 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-xs font-mono tabular-nums font-bold text-center text-zinc-950 dark:text-white focus:outline-none focus:border-amber-500"
                    />
                  </div>
                </div>

                <div>
                  <input
                    type="text"
                    maxLength={160}
                    value={giftNote}
                    onChange={(e) => setGiftNote(e.target.value)}
                    placeholder="Add a note (optional)..."
                    className="w-full px-3.5 py-2 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-xs text-zinc-950 dark:text-white placeholder:text-zinc-400 focus:outline-none focus:border-amber-500"
                  />
                </div>

                <button
                  type="submit"
                  disabled={
                    isSendingGift ||
                    !selectedRecipient ||
                    parsedGiftAmount < 1 ||
                    wallet.coinsBalance < parsedGiftAmount
                  }
                  className="w-full py-3 px-4 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  <span>
                    {isSendingGift
                      ? 'Sending Coins...'
                      : selectedRecipient
                      ? `Gift ${parsedGiftAmount} Coins to ${selectedRecipient.name}`
                      : 'Select a Store or Seller Above'}
                  </span>
                </button>
              </form>
            </section>
          </div>

          {/* Real Coin Activity Ledger */}
          <section className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-bold text-zinc-950 dark:text-white">
                  History
                </h2>
              </div>

              <div className="flex items-center gap-1 p-1 bg-zinc-100 dark:bg-zinc-950 rounded-xl border border-zinc-200/70 dark:border-zinc-800">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'earned', label: 'Earned' },
                    { id: 'received', label: 'Received' },
                    { id: 'gifted', label: 'Gifted' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setLedgerFilter(tab.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                      ledgerFilter === tab.id
                        ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-2xs'
                        : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {isLoading ? (
              <div className="divide-y divide-zinc-100 dark:divide-zinc-800 border-t border-zinc-100 dark:border-zinc-800 py-2">
                {Array.from({ length: 3 }).map((_, idx) => (
                  <div key={idx} className="py-3.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 flex-1">
                      <div className="w-9 h-9 rounded-xl ozara-shimmer shrink-0" />
                      <div className="space-y-1.5 flex-1 max-w-xs">
                        <div className="h-3.5 w-3/4 rounded ozara-shimmer" />
                        <div className="h-3 w-1/2 rounded ozara-shimmer" />
                      </div>
                    </div>
                    <div className="h-4 w-16 rounded ozara-shimmer" />
                  </div>
                ))}
              </div>
            ) : filteredTransactions.length === 0 ? (
              <div className="py-10 text-center space-y-3 border-t border-zinc-100 dark:border-zinc-800">
                <OzaraCoin size={48} className="mx-auto" />
                <p className="text-sm font-bold text-zinc-900 dark:text-white">
                  No activity yet
                </p>
                <button
                  type="button"
                  onClick={handleShareInvite}
                  className="bg-[#00B53F] hover:bg-[#009b35] text-white text-xs font-bold px-4 py-2 rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Share (+25)</span>
                </button>
              </div>
            ) : (
              <div className="divide-y divide-zinc-100 dark:divide-zinc-800 border-t border-zinc-100 dark:border-zinc-800">
                {filteredTransactions.map((tx) => {
                  const isEarned = tx.type === 'share_reward';
                  const isReceived = tx.type === 'gift' && tx.recipientId === userUid;
                  const isPositive = isEarned || isReceived;

                  return (
                    <div
                      key={tx.id}
                      className="py-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                            isEarned
                              ? 'bg-emerald-50 dark:bg-emerald-950/60 text-[#00B53F]'
                              : isReceived
                              ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400'
                              : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300'
                          }`}
                        >
                          {isEarned ? (
                            <Share2 className="w-4 h-4" />
                          ) : isReceived ? (
                            <ArrowDownLeft className="w-4 h-4" />
                          ) : (
                            <ArrowUpRight className="w-4 h-4" />
                          )}
                        </div>

                        <div className="min-w-0">
                          <p className="text-xs sm:text-sm font-bold text-zinc-950 dark:text-white truncate">
                            {isEarned
                              ? tx.targetType === 'social'
                                ? tx.targetTitle
                                : `Shared ${tx.targetTitle}`
                              : isReceived
                              ? `Gift from ${tx.senderName}`
                              : `Gifted to ${tx.recipientName}`}
                          </p>
                          <div className="flex flex-wrap items-center gap-x-2 text-[11px] text-zinc-500 dark:text-zinc-400">
                            <span>
                              {isEarned
                                ? tx.targetType === 'social'
                                  ? 'Social Follow Reward'
                                  : 'Share Reward'
                                : isReceived
                                ? `For ${tx.targetTitle}`
                                : `For ${tx.targetTitle}`}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              {formatTime(tx.createdAt)}
                            </span>
                          </div>
                          {tx.note && (
                            <p className="text-xs text-zinc-600 dark:text-zinc-300 mt-0.5 italic">
                              “{tx.note}”
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <span
                          className={`font-mono tabular-nums text-sm font-extrabold ${
                            isPositive
                              ? 'text-[#00B53F]'
                              : 'text-zinc-900 dark:text-zinc-100'
                          }`}
                        >
                          {isPositive ? `+${tx.amount}` : `-${tx.amount}`} Coins
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
};
