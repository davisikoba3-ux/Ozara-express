import React from 'react';
import {
  MapPin,
  Clock,
  MessageCircle,
  Tag,
  CheckCircle2,
  XCircle,
  HandCoins,
} from 'lucide-react';
import { BuyerRequest, BuyerRequestStatus } from '../types';
import { CATEGORY_LIST } from '../data/categories';
import { formatUGX } from '../utils/format';
import { extractPhoneDigits } from '../utils/phone';

interface BuyerRequestCardProps {
  request: BuyerRequest;
  distanceKm?: number;
  currentUserUid?: string | null;
  onMakeOffer: (request: BuyerRequest) => void;
  onViewOffers: (request: BuyerRequest) => void;
  onUpdateStatus?: (requestId: string, status: BuyerRequestStatus) => void;
}

function formatRelativeTime(timestamp: number): string {
  const diffSec = Math.max(1, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 30) return `${diffDays}d ago`;
  return new Date(timestamp).toLocaleDateString();
}

function urgencyStyle(urgency: BuyerRequest['urgency']): string {
  switch (urgency) {
    case 'Needed Today':
      return 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800/80';
    case 'This Week':
      return 'bg-blue-50 dark:bg-blue-950/50 text-[#0F6FFF] dark:text-blue-300 border-blue-200 dark:border-blue-800/80';
    default:
      return 'bg-emerald-50 dark:bg-emerald-950/50 text-[#00B53F] dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/80';
  }
}

export const BuyerRequestCard: React.FC<BuyerRequestCardProps> = ({
  request,
  distanceKm,
  currentUserUid,
  onMakeOffer,
  onViewOffers,
  onUpdateStatus,
}) => {
  const categoryName =
    CATEGORY_LIST.find((c) => c.id === request.category)?.name || request.category;
  const isOwner = Boolean(currentUserUid && request.buyerId === currentUserUid);
  const waDigits = extractPhoneDigits(request.buyerWhatsapp || request.buyerPhone || '');
  const canWhatsApp =
    !isOwner &&
    request.status === 'active' &&
    request.contactPreference === 'phone_whatsapp' &&
    waDigits.length >= 9;

  const waUrl = canWhatsApp
    ? `https://wa.me/${waDigits}?text=${encodeURIComponent(
        `Hi ${request.buyerName}, I saw your request on Ozara Express for "${request.title}" (Budget ${formatUGX(
          request.minBudget
        )} - ${formatUGX(request.maxBudget)}). I have this available!`
      )}`
    : undefined;

  const effectiveDistance =
    typeof distanceKm === 'number'
      ? distanceKm
      : typeof request.distanceKm === 'number'
      ? request.distanceKm
      : undefined;

  return (
    <article className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200/85 dark:border-zinc-800 shadow-xs hover:shadow-md transition-all flex flex-col justify-between p-4">
      <div className="space-y-2.5">
        {/* Top metadata row: Urgency + Time */}
        <div className="flex items-center justify-between gap-2">
          <span
            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md border text-[11px] font-bold ${urgencyStyle(
              request.urgency
            )}`}
          >
            <Clock className="w-3 h-3" />
            {request.urgency}
          </span>

          <span className="text-[11px] text-zinc-400 dark:text-zinc-500 font-medium whitespace-nowrap">
            {formatRelativeTime(request.createdAt)}
          </span>
        </div>

        {/* Title & Category */}
        <div>
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#0F6FFF] mb-0.5">
            <Tag className="w-3 h-3 shrink-0" />
            <span className="truncate">{categoryName}</span>
            {request.status !== 'active' && (
              <span className="ml-auto px-2 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 text-[10px] font-bold uppercase">
                {request.status}
              </span>
            )}
          </div>
          <h3 className="font-display text-sm sm:text-[15px] font-bold text-zinc-950 dark:text-white leading-snug line-clamp-2">
            {request.title}
          </h3>
        </div>

        {/* Description */}
        <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed line-clamp-2">
          {request.description}
        </p>

        {/* Budget Box */}
        <div className="px-3 py-2 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/25 border border-emerald-200/70 dark:border-emerald-900/50">
          <div className="text-[10px] font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
            Buyer Budget
          </div>
          <div className="font-mono tabular-nums text-sm sm:text-[15px] font-bold text-[#00B53F]">
            {request.minBudget === request.maxBudget
              ? formatUGX(request.maxBudget)
              : `${formatUGX(request.minBudget)} – ${formatUGX(request.maxBudget)}`}
          </div>
        </div>

        {/* Delivery Pin Neighborhood & Distance */}
        <div className="flex items-center justify-between gap-2 text-xs text-zinc-600 dark:text-zinc-400 pt-0.5">
          <span className="inline-flex items-center gap-1 min-w-0">
            <MapPin className="w-3.5 h-3.5 text-[#0F6FFF] shrink-0" />
            <span className="truncate font-medium text-zinc-800 dark:text-zinc-200">
              {request.neighborhood}
            </span>
          </span>
          {typeof effectiveDistance === 'number' && (
            <span className="font-mono tabular-nums text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 shrink-0">
              {effectiveDistance <= 1 ? '< 1 km away' : `${effectiveDistance} km away`}
            </span>
          )}
        </div>
      </div>

      {/* Action Footer */}
      <div className="mt-3.5 pt-3 border-t border-zinc-100 dark:border-zinc-800 space-y-2">
        <div className="flex items-center justify-between text-[11px] text-zinc-500 dark:text-zinc-400">
          <span className="truncate">
            By <span className="font-semibold text-zinc-700 dark:text-zinc-300">{request.buyerName}</span>
          </span>
          <button
            type="button"
            onClick={() => onViewOffers(request)}
            className="font-semibold text-[#0F6FFF] hover:underline cursor-pointer shrink-0"
          >
            {request.offersCount} {request.offersCount === 1 ? 'offer' : 'offers'} • Pin
          </button>
        </div>

        {isOwner ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onViewOffers(request)}
              className="flex-1 h-9 px-3 rounded-xl bg-[#0F6FFF] hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition cursor-pointer"
            >
              <HandCoins className="w-3.5 h-3.5" />
              View Offers ({request.offersCount})
            </button>
            {request.status === 'active' && onUpdateStatus && (
              <>
                <button
                  type="button"
                  onClick={() => onUpdateStatus(request.id, 'fulfilled')}
                  title="Mark request as fulfilled"
                  className="h-9 px-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-[#00B53F] border border-emerald-200 dark:border-emerald-800 text-xs font-bold inline-flex items-center gap-1 hover:bg-emerald-100 dark:hover:bg-emerald-950/70 transition cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Got It
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateStatus(request.id, 'closed')}
                  title="Close request"
                  className="h-9 px-2 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 text-xs font-semibold inline-flex items-center hover:bg-zinc-200 dark:hover:bg-zinc-700 transition cursor-pointer"
                >
                  <XCircle className="w-3.5 h-3.5" />
                </button>
              </>
            )}
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={request.status !== 'active'}
              onClick={() => onMakeOffer(request)}
              className="flex-1 h-9 px-3 rounded-xl bg-[#00B53F] hover:bg-[#009b35] disabled:bg-zinc-300 dark:disabled:bg-zinc-800 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition active:scale-[0.98] cursor-pointer"
            >
              <HandCoins className="w-3.5 h-3.5" />
              {request.status === 'active' ? 'Make an Offer / I Have This' : `Request ${request.status}`}
            </button>

            {waUrl && (
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                title="Connect directly on WhatsApp"
                className="h-9 w-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-[#00B53F] hover:bg-emerald-100 dark:hover:bg-emerald-950/70 inline-flex items-center justify-center shrink-0 transition"
              >
                <MessageCircle className="w-4 h-4" />
              </a>
            )}
          </div>
        )}
      </div>
    </article>
  );
};
