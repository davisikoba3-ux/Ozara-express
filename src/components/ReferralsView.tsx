import React, { useState, useEffect } from 'react';
import { Share2, Gift, Users, Trophy, CheckCircle, ArrowLeft, Copy, Sparkles, AlertCircle, ShieldCheck, DollarSign } from 'lucide-react';

interface ReferralsViewProps {
  userUid: string | null;
  userEmail: string | null;
  onBack: () => void;
  onShowToast: (msg: string) => void;
  onOpenAuth: () => void;
}

const PRIZE_MILESTONES = [
  { count: 3, prize: 'UGX 15,000 Mobile Money Cash Prize', unlocked: false },
  { count: 10, prize: 'Free Verified Seller Badge & Top Ad Boost (1 Week)', unlocked: false },
  { count: 25, prize: 'UGX 100,000 Grand Marketplace Creator Bonus', unlocked: false },
  { count: 50, prize: 'Smart 4G Smartphone / Tablet Prize', unlocked: false },
];

export const ReferralsView: React.FC<ReferralsViewProps> = ({
  userUid,
  userEmail,
  onBack,
  onShowToast,
  onOpenAuth,
}) => {
  const [referralCount, setReferralCount] = useState<number>(0);
  const [copied, setCopied] = useState<boolean>(false);

  const referralCode = userUid ? `OZARA-${userUid.slice(0, 6).toUpperCase()}` : 'OZARA-GUEST';
  const referralLink = `${window.location.origin}/?ref=${referralCode}`;

  useEffect(() => {
    if (!userUid) return;
    try {
      const stored = localStorage.getItem(`ozara_ref_count_${userUid}`);
      if (stored) {
        setReferralCount(Number(stored) || 0);
      } else {
        // Start new verified accounts with 0 or demo seed
        setReferralCount(0);
      }
    } catch {
      setReferralCount(0);
    }
  }, [userUid]);

  const handleCopyLink = () => {
    navigator.clipboard?.writeText(referralLink).then(() => {
      setCopied(true);
      onShowToast('Referral link copied to clipboard!');
      setTimeout(() => setCopied(false), 2500);
    });
  };

  const handleSimulateReferral = () => {
    if (!userUid) return;
    const next = referralCount + 1;
    setReferralCount(next);
    try {
      localStorage.setItem(`ozara_ref_count_${userUid}`, String(next));
    } catch {}
    onShowToast('Simulated successful friend referral! +1 progress');
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 animate-fade-in space-y-6">
      <div className="flex items-center justify-between pb-4 border-b border-zinc-200 dark:border-zinc-800">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-zinc-700 dark:text-zinc-200 hover:text-[#00B53F] transition cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Marketplace</span>
        </button>

        <div className="flex items-center gap-2 text-xs font-mono tabular-nums font-bold text-[#00B53F]">
          <Gift className="w-4 h-4" />
          <span>Referral Rewards Program</span>
        </div>
      </div>

      {!userUid ? (
        <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-8 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-emerald-50 dark:bg-emerald-950 text-[#00B53F] flex items-center justify-center mx-auto">
            <Users className="w-7 h-7" />
          </div>
          <h2 className="text-lg font-bold text-zinc-950 dark:text-white">
            Sign In to Track Referrals & Win Prizes
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-md mx-auto leading-relaxed">
            Every user gets a unique invite link. Invite friends to buy or sell on Ozara Express and unlock cash prizes, top ad boosts, and gadgets!
          </p>
          <button
            type="button"
            onClick={onOpenAuth}
            className="bg-[#00B53F] hover:bg-[#009b35] text-white px-5 py-2.5 rounded-xl text-xs font-bold transition shadow-xs cursor-pointer"
          >
            Sign In / Create Account
          </button>
        </div>
      ) : (
        <>
          {/* Hero Banner Card */}
          <div className="bg-gradient-to-r from-zinc-950 to-zinc-900 dark:from-zinc-900 dark:to-zinc-950 text-white rounded-2xl p-6 sm:p-8 border border-zinc-800 space-y-6 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-64 h-64 bg-[#00B53F]/10 rounded-full blur-3xl pointer-events-none" />

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 relative z-10">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-1.5 bg-[#00B53F]/20 text-[#00B53F] px-2.5 py-1 rounded-full text-xs font-bold">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Refer Friends & Earn Prizes</span>
                </div>
                <h1 className="text-xl sm:text-2xl font-bold font-display tracking-tight">
                  Your Personal Referral Link
                </h1>
                <p className="text-xs text-zinc-400 max-w-lg leading-relaxed">
                  Share your link with family, WhatsApp groups, or social media. When friends join Ozara Express using your link, your referral count increases automatically!
                </p>
              </div>

              <div className="bg-zinc-900/90 dark:bg-zinc-950/90 border border-zinc-800 rounded-xl p-4 text-center shrink-0">
                <span className="text-[11px] font-medium text-zinc-400 block uppercase">
                  Total Referrals
                </span>
                <span className="font-mono tabular-nums text-3xl font-extrabold text-[#00B53F] mt-0.5 block">
                  {referralCount}
                </span>
                <span className="text-[10px] text-zinc-500 block mt-0.5">
                  Verified Friends
                </span>
              </div>
            </div>

            {/* Link Box */}
            <div className="flex flex-col sm:flex-row gap-2.5 pt-2 relative z-10">
              <input
                type="text"
                readOnly
                value={referralLink}
                className="flex-1 px-4 py-3 bg-zinc-900 dark:bg-zinc-950 border border-zinc-700/80 rounded-xl text-xs font-mono text-zinc-200 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleCopyLink}
                className="bg-[#00B53F] hover:bg-[#009b35] text-white px-5 py-3 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer shrink-0"
              >
                {copied ? <CheckCircle className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                <span>{copied ? 'Copied Link!' : 'Copy Invite Link'}</span>
              </button>
            </div>

            <div className="flex items-center justify-between pt-2 text-[11px] text-zinc-400 border-t border-zinc-800/80">
              <span>Account: {userEmail}</span>
              <button
                type="button"
                onClick={handleSimulateReferral}
                className="text-[#00B53F] font-semibold hover:underline cursor-pointer"
              >
                + Test Referral (Simulate Friend Join)
              </button>
            </div>
          </div>

          {/* Referral Progress Slider & Prizes */}
          <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-6 sm:p-8 space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-base font-bold text-zinc-950 dark:text-white">
                  Milestone Rewards Tracker
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  Track your progress toward free prizes and cash bonuses
                </p>
              </div>
              <span className="text-xs font-mono tabular-nums font-bold text-[#00B53F]">
                {referralCount} / 50 Referrals
              </span>
            </div>

            {/* Visual Progress Bar */}
            <div className="space-y-2">
              <div className="w-full h-3 bg-zinc-100 dark:bg-zinc-800 rounded-full overflow-hidden p-0.5">
                <div
                  className="h-full bg-[#00B53F] rounded-full transition-all duration-500"
                  style={{ width: `${Math.min(100, (referralCount / 50) * 100)}%` }}
                />
              </div>
              <div className="flex justify-between text-[10px] font-mono text-zinc-400">
                <span>0</span>
                <span>15</span>
                <span>25</span>
                <span>50 Referrals</span>
              </div>
            </div>

            {/* Milestone Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              {PRIZE_MILESTONES.map((m) => {
                const isUnlocked = referralCount >= m.count;
                return (
                  <div
                    key={m.count}
                    className={`p-4 rounded-xl border flex items-start gap-3 transition ${
                      isUnlocked
                        ? 'bg-emerald-50/70 dark:bg-emerald-950/40 border-[#00B53F]'
                        : 'bg-zinc-50 dark:bg-zinc-950/50 border-zinc-200 dark:border-zinc-800 opacity-80'
                    }`}
                  >
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        isUnlocked
                          ? 'bg-[#00B53F] text-white'
                          : 'bg-zinc-200 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400'
                      }`}
                    >
                      <Trophy className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-zinc-950 dark:text-white">
                          {m.count} Referrals
                        </span>
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                            isUnlocked
                              ? 'bg-[#00B53F] text-white'
                              : 'bg-zinc-200 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400'
                          }`}
                        >
                          {isUnlocked ? 'Unlocked!' : `${Math.max(0, m.count - referralCount)} more`}
                        </span>
                      </div>
                      <p className="text-xs text-zinc-600 dark:text-zinc-300 font-medium mt-1">
                        {m.prize}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
};
