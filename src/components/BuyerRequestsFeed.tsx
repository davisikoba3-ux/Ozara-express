import React, { useMemo, useState } from 'react';
import { Plus, Search, Clock } from 'lucide-react';
import { BuyerRequest, BuyerRequestStatus, RequestUrgency } from '../types';
import { BuyerRequestCard } from './BuyerRequestCard';
import { haversineKm } from '../utils/locationDetect';

interface BuyerRequestsFeedProps {
  requests: BuyerRequest[];
  isLoading: boolean;
  userLat: number;
  userLng: number;
  currentUserUid?: string | null;
  onPostRequest: () => void;
  onMakeOffer: (request: BuyerRequest) => void;
  onViewOffers: (request: BuyerRequest) => void;
  onUpdateStatus: (requestId: string, status: BuyerRequestStatus) => void;
}

export const BuyerRequestsFeed: React.FC<BuyerRequestsFeedProps> = ({
  requests,
  isLoading,
  userLat,
  userLng,
  currentUserUid,
  onPostRequest,
  onMakeOffer,
  onViewOffers,
  onUpdateStatus,
}) => {
  const [urgencyFilter, setUrgencyFilter] = useState<'all' | RequestUrgency>('all');
  const [onlyMine, setOnlyMine] = useState(false);

  const visibleRequests = useMemo(() => {
    return requests
      .filter((req) => {
        if (onlyMine) {
          if (!currentUserUid || req.buyerId !== currentUserUid) return false;
        } else if (req.status !== 'active') {
          return false;
        }
        if (urgencyFilter !== 'all' && req.urgency !== urgencyFilter) return false;
        return true;
      })
      .map((req) => ({
        req,
        distanceKm: haversineKm(userLat, userLng, req.locationLat, req.locationLng),
      }));
  }, [requests, onlyMine, currentUserUid, urgencyFilter, userLat, userLng]);

  return (
    <div className="space-y-3.5">
      {/* Urgency & My Requests Sub-filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {(['all', 'Needed Today', 'This Week', 'Flexible'] as const).map((val) => {
            const active = urgencyFilter === val;
            return (
              <button
                key={val}
                type="button"
                onClick={() => setUrgencyFilter(val)}
                className={`h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1 transition cursor-pointer ${
                  active
                    ? 'bg-zinc-900 dark:bg-white text-white dark:text-zinc-900'
                    : 'bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300 hover:border-[#00B53F]/60'
                }`}
              >
                {val !== 'all' && <Clock className="w-3 h-3" />}
                {val === 'all' ? 'All Urgency' : val}
              </button>
            );
          })}

          {currentUserUid && (
            <button
              type="button"
              onClick={() => setOnlyMine((prev) => !prev)}
              className={`h-8 px-3 rounded-lg text-xs font-semibold transition cursor-pointer ${
                onlyMine
                  ? 'bg-[#0F6FFF] text-white'
                  : 'bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300 hover:border-[#0F6FFF]/60'
              }`}
            >
              My Requests
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={onPostRequest}
          className="h-8 px-3.5 rounded-lg bg-[#0F6FFF] hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs transition cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          Post a Request
        </button>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-36 rounded-2xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 ozara-shimmer"
            />
          ))}
        </div>
      ) : visibleRequests.length === 0 ? (
        <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-5 text-center space-y-2.5 max-w-md mx-auto">
          <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-[#0F6FFF] flex items-center justify-center mx-auto">
            <Search className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h3 className="font-display text-base font-bold text-zinc-950 dark:text-white">
              {onlyMine ? 'You have not posted any requests yet' : 'No matching buyer requests yet'}
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-md mx-auto">
              Looking for a specific phone, car part, laptop, or appliance? Post what you want with your UGX budget and let sellers come to you.
            </p>
          </div>
          <button
            type="button"
            onClick={onPostRequest}
            className="inline-flex items-center gap-1.5 h-10 px-5 rounded-xl bg-[#00B53F] hover:bg-[#009b35] text-white text-xs font-bold shadow-xs transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Post a Request Now
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
          {visibleRequests.map(({ req, distanceKm }) => (
            <BuyerRequestCard
              key={req.id}
              request={req}
              distanceKm={distanceKm}
              currentUserUid={currentUserUid}
              onMakeOffer={onMakeOffer}
              onViewOffers={onViewOffers}
              onUpdateStatus={onUpdateStatus}
            />
          ))}
        </div>
      )}
    </div>
  );
};
