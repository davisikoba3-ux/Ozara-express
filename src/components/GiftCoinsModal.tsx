import React, { useEffect, useState } from 'react';
import { Coins, Lock, Share2, X, Send, CheckCircle2 } from 'lucide-react';

interface GiftCoinsModalProps {
  isOpen: boolean;
  recipientName: string;
  recipientId: string;
  targetType: 'listing' | 'shop' | 'user';
  targetId: string;
  targetTitle: string;
  coinsBalance: number;
  currentUserUid: string | null;
  onClose: () => void;
  onOpenAuth: () => void;
  onOpenCoinsDashboard: () => void;
  onGiftCoins: (params: {
    recipientId: string;
    recipientName: string;
    targetType: 'listing' | 'shop' | 'user';
    targetId: string;
    targetTitle: string;
    amount: number;
    note?: string;
  }) => Promise<boolean>;
}

const PRESET_COIN_AMOUNTS = [5, 10, 25, 50];

export const GiftCoinsModal: React.FC<GiftCoinsModalProps> = ({
  isOpen,
  recipientName,
  recipientId,
  targetType,
  targetId,
  targetTitle,
  coinsBalance,
  currentUserUid,
  onClose,
  onOpenAuth,
  onOpenCoinsDashboard,
  onGiftCoins,
}) => {
  const [selectedAmount, setSelectedAmount] = useState<number>(10);
  const [customAmount, setCustomAmount] = useState<string>('10');
  const [note, setNote] = useState<string>('');
  const [isSending, setIsSending] = useState(false);

  useEffect(() => {
    if (isOpen) {
      const initial = coinsBalance >= 10 ? 10 : Math.max(1, Math.min(5, coinsBalance || 10));
      setSelectedAmount(initial);
      setCustomAmount(String(initial));
      setNote('');
      setIsSending(false);
    }
  }, [isOpen, coinsBalance]);

  if (!isOpen) return null;

  const parsedAmount = Math.max(0, Math.floor(Number(customAmount) || 0));
  const isSelf = Boolean(currentUserUid && recipientId === currentUserUid);
  const hasEnough = coinsBalance >= parsedAmount && parsedAmount >= 1;

  const handleSelectPreset = (amt: number) => {
    setSelectedAmount(amt);
    setCustomAmount(String(amt));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUserUid || isSelf || !hasEnough || isSending) return;
    setIsSending(true);
    try {
      const ok = await onGiftCoins({
        recipientId,
        recipientName,
        targetType,
        targetId,
        targetTitle,
        amount: parsedAmount,
        note: note.trim() || undefined,
      });
      if (ok) {
        onClose();
      }
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[700] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-zinc-900 rounded-3xl max-w-sm w-full p-6 space-y-5 border border-zinc-200 dark:border-zinc-800 shadow-2xl animate-fade-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <Coins className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="font-display text-base font-bold text-zinc-950 dark:text-white truncate">
                Gift Coins to {recipientName}
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Support sellers with your earned Ozara Coins
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {!currentUserUid ? (
          <div className="space-y-4 text-center py-2">
            <div className="w-11 h-11 rounded-2xl bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 flex items-center justify-center mx-auto">
              <Lock className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-bold text-zinc-950 dark:text-white">
                Sign in to gift Coins
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                Sign in to earn Coins when you share products or stores and send them to sellers.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenAuth();
              }}
              className="w-full py-2.5 px-4 rounded-xl bg-[#00B53F] hover:bg-[#009b35] text-white text-xs font-bold transition cursor-pointer"
            >
              Sign In / Create Account
            </button>
          </div>
        ) : isSelf ? (
          <div className="p-4 rounded-2xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-center space-y-2">
            <CheckCircle2 className="w-6 h-6 text-[#00B53F] mx-auto" />
            <p className="text-xs font-semibold text-zinc-900 dark:text-white">
              This is your own store or listing
            </p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              You can view Coins others gift you inside your Coins Dashboard.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Available Real Balance Strip */}
            <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800">
              <span className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                Your Real Balance
              </span>
              <span className="font-mono tabular-nums text-sm font-extrabold text-amber-600 dark:text-amber-400">
                {coinsBalance.toLocaleString()} Coins
              </span>
            </div>

            {/* Preset Coin Amounts */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                Select Coins to gift
              </label>
              <div className="grid grid-cols-4 gap-2">
                {PRESET_COIN_AMOUNTS.map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => handleSelectPreset(amt)}
                    className={`py-2 px-2 rounded-xl text-xs font-mono tabular-nums font-bold border transition cursor-pointer ${
                      selectedAmount === amt && Number(customAmount) === amt
                        ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300'
                        : 'border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200 hover:border-zinc-400'
                    }`}
                  >
                    {amt}
                  </button>
                ))}
              </div>
            </div>

            {/* Custom Coin Amount Input */}
            <div>
              <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                Or enter Coins amount
              </label>
              <input
                type="number"
                min={1}
                max={5000}
                value={customAmount}
                onChange={(e) => {
                  setCustomAmount(e.target.value);
                  setSelectedAmount(Number(e.target.value) || 0);
                }}
                placeholder="10"
                className="w-full px-3.5 py-2.5 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-sm font-mono tabular-nums font-bold text-zinc-950 dark:text-white focus:outline-none focus:border-amber-500"
              />
            </div>

            {/* Optional Note */}
            <div>
              <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                Note (optional)
              </label>
              <input
                type="text"
                maxLength={160}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Great products and fast service!"
                className="w-full px-3.5 py-2 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-xs text-zinc-950 dark:text-white placeholder:text-zinc-400 focus:outline-none focus:border-amber-500"
              />
            </div>

            {coinsBalance < parsedAmount && (
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 space-y-2">
                <p className="text-xs text-amber-900 dark:text-amber-200 font-medium">
                  You need <span className="font-mono font-bold">{(parsedAmount - coinsBalance).toLocaleString()}</span> more Coins. Share products or stores to earn Coins!
                </p>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenCoinsDashboard();
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-700 dark:text-amber-300 hover:underline cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Open Coins Dashboard & Share</span>
                </button>
              </div>
            )}

            <button
              type="submit"
              disabled={!hasEnough || isSending}
              className="w-full py-3 px-4 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span>
                {isSending
                  ? 'Sending Coins...'
                  : `Send ${parsedAmount > 0 ? parsedAmount.toLocaleString() : ''} Coins`}
              </span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
