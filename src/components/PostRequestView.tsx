import React, { useState } from 'react';
import {
  ArrowLeft,
  Lock,
  MapPin,
  LocateFixed,
  Clock,
  Phone,
  MessageSquare,
  CheckCircle2,
  Send,
} from 'lucide-react';
import {
  BuyerRequest,
  CategoryId,
  RequestContactPreference,
  RequestUrgency,
  UserProfilePrefs,
} from '../types';
import { CATEGORY_LIST } from '../data/categories';
import { KAMPALA_AREAS, resolveKampalaAreaCoords } from '../utils/kampalaDelivery';
import { detectGpsLocation, haversineKm } from '../utils/locationDetect';
import { formatUGX } from '../utils/format';
import { normalizePhoneInput, validatePhoneNumber } from '../utils/phone';
import { auth } from '../firebase';
import { DeliveryMap } from './DeliveryMap';

interface PostRequestViewProps {
  onBack: () => void;
  onAddRequest: (newReq: BuyerRequest) => Promise<void> | void;
  onOpenAuth: () => void;
  userEmail?: string | null;
  profilePrefs: UserProfilePrefs;
  initialLat?: number;
  initialLng?: number;
  initialCity?: string;
}

const URGENCY_OPTIONS: Array<{
  value: RequestUrgency;
  label: string;
  hint: string;
}> = [
  { value: 'Needed Today', label: 'Needed Today', hint: 'Urgent same-day delivery' },
  { value: 'This Week', label: 'This Week', hint: 'Within 2–7 days' },
  { value: 'Flexible', label: 'Flexible', hint: 'Whenever right deal arrives' },
];

function findNearestAreaName(lat: number, lng: number): string | null {
  let closest: { name: string; dist: number } | null = null;
  for (const area of KAMPALA_AREAS) {
    const dist = haversineKm(lat, lng, area.lat, area.lng);
    if (!closest || dist < closest.dist) {
      closest = { name: area.name, dist };
    }
  }
  return closest && closest.dist <= 6 ? closest.name : null;
}

export const PostRequestView: React.FC<PostRequestViewProps> = ({
  onBack,
  onAddRequest,
  onOpenAuth,
  userEmail,
  profilePrefs,
  initialLat,
  initialLng,
  initialCity,
}) => {
  const defaultArea = initialCity || profilePrefs.district || 'Kampala Central';
  const defaultCoords =
    typeof initialLat === 'number' && typeof initialLng === 'number'
      ? { lat: initialLat, lng: initialLng }
      : resolveKampalaAreaCoords(defaultArea);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<CategoryId>('phones');
  const [description, setDescription] = useState('');
  const [minBudget, setMinBudget] = useState('');
  const [maxBudget, setMaxBudget] = useState('');
  const [neighborhood, setNeighborhood] = useState(defaultArea);
  const [selectedPresetArea, setSelectedPresetArea] = useState(() => {
    const match = KAMPALA_AREAS.find(
      (a) => a.name.toLowerCase() === defaultArea.trim().toLowerCase()
    );
    return match ? match.name : 'Kampala Central';
  });
  const [pinCoords, setPinCoords] = useState<{ lat: number; lng: number }>(defaultCoords);
  const [urgency, setUrgency] = useState<RequestUrgency>('Needed Today');
  const [contactPreference, setContactPreference] = useState<RequestContactPreference>('phone_whatsapp');
  const [buyerPhone, setBuyerPhone] = useState(profilePrefs.phone || '');
  const [buyerWhatsapp, setBuyerWhatsapp] = useState(profilePrefs.whatsapp || profilePrefs.phone || '');
  const [isLocating, setIsLocating] = useState(false);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handlePresetAreaChange = (areaName: string) => {
    setSelectedPresetArea(areaName);
    setNeighborhood(areaName);
    const coords = resolveKampalaAreaCoords(areaName);
    setPinCoords(coords);
  };

  const handleMapPick = (coords: { lat: number; lng: number }) => {
    setPinCoords(coords);
    const nearest = findNearestAreaName(coords.lat, coords.lng);
    if (nearest) {
      setNeighborhood(nearest);
      setSelectedPresetArea(nearest);
    }
  };

  const handleUseGps = async () => {
    setIsLocating(true);
    setError('');
    try {
      const detected = await detectGpsLocation();
      const next = {
        lat: Number(detected.lat.toFixed(6)),
        lng: Number(detected.lng.toFixed(6)),
      };
      setPinCoords(next);
      const nearest = findNearestAreaName(next.lat, next.lng);
      setNeighborhood(nearest || detected.city || neighborhood);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to detect your GPS location.');
    } finally {
      setIsLocating(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!auth.currentUser) {
      onOpenAuth();
      return;
    }

    const cleanTitle = title.trim();
    const cleanDesc = description.trim();
    const cleanNeighborhood = neighborhood.trim();
    const parsedMin = Number(minBudget.replace(/,/g, '').trim() || '0');
    const parsedMax = Number(maxBudget.replace(/,/g, '').trim() || minBudget.replace(/,/g, '').trim() || '0');

    if (cleanTitle.length < 3) {
      setError('Please enter what you are looking for (at least 3 characters).');
      return;
    }
    if (cleanDesc.length < 5) {
      setError('Please describe the condition or details you need.');
      return;
    }
    if (!Number.isFinite(parsedMin) || parsedMin < 0 || !Number.isFinite(parsedMax) || parsedMax <= 0) {
      setError('Please enter a valid budget range in UGX.');
      return;
    }
    if (parsedMax < parsedMin) {
      setError('Maximum budget must be equal to or higher than minimum budget.');
      return;
    }
    if (!cleanNeighborhood) {
      setError('Please enter or pick your delivery neighborhood.');
      return;
    }

    const cleanPhone = normalizePhoneInput(buyerPhone);
    const cleanWhatsapp = normalizePhoneInput(buyerWhatsapp || buyerPhone);
    if (contactPreference === 'phone_whatsapp') {
      const phoneErr = validatePhoneNumber(cleanPhone || cleanWhatsapp, true);
      if (phoneErr) {
        setError(phoneErr);
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const now = Date.now();
      const buyerName =
        profilePrefs.displayName?.trim() ||
        auth.currentUser.displayName ||
        (userEmail ? userEmail.split('@')[0] : 'Ozara Buyer');

      const newRequest: BuyerRequest = {
        id: `req_${now}_${Math.random().toString(36).slice(2, 7)}`,
        title: cleanTitle,
        category,
        description: cleanDesc,
        minBudget: Math.round(parsedMin),
        maxBudget: Math.round(parsedMax),
        locationLat: Number(pinCoords.lat.toFixed(6)),
        locationLng: Number(pinCoords.lng.toFixed(6)),
        neighborhood: cleanNeighborhood.slice(0, 100),
        urgency,
        status: 'active',
        createdAt: now,
        updatedAt: now,
        buyerId: auth.currentUser.uid,
        buyerName: buyerName.slice(0, 100),
        contactPreference,
        ...(contactPreference === 'phone_whatsapp'
          ? {
              buyerPhone: cleanPhone || cleanWhatsapp,
              buyerWhatsapp: cleanWhatsapp || cleanPhone,
            }
          : {}),
        offersCount: 0,
      };

      await onAddRequest(newRequest);
    } finally {
      setIsSubmitting(false);
    }
  };

  const parsedMinPreview = Number(minBudget.replace(/,/g, '').trim() || '0');
  const parsedMaxPreview = Number(maxBudget.replace(/,/g, '').trim() || '0');

  return (
    <div className="max-w-3xl mx-auto px-3 sm:px-6 lg:px-8 py-5 sm:py-8 animate-fade-in">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-zinc-700 dark:text-zinc-200 hover:text-[#00B53F] mb-4 transition cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Marketplace
      </button>

      <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200/90 dark:border-zinc-800 shadow-xs overflow-hidden">
        <div className="px-5 py-4 sm:px-6 sm:py-5 border-b border-zinc-200 dark:border-zinc-800 bg-gradient-to-r from-[#0F6FFF]/5 via-transparent to-[#00B53F]/5">
          <h1 className="font-display text-lg sm:text-xl font-bold text-zinc-950 dark:text-white tracking-tight">
            Post a Buyer Request
          </h1>
          <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-1">
            Tell nearby sellers what you need, set your UGX budget, and drop your delivery pin. Verified sellers will reply with offers.
          </p>
        </div>

        {!userEmail && (
          <div className="mx-5 sm:mx-6 mt-5 p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <Lock className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <div>
                <div className="text-xs font-bold text-amber-900 dark:text-amber-200">
                  Sign in required to post a request
                </div>
                <div className="text-xs text-amber-700 dark:text-amber-300/90">
                  Sellers need a verified account to send you offers and updates.
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenAuth}
              className="px-3.5 py-2 rounded-xl bg-[#00B53F] hover:bg-[#009b35] text-white text-xs font-bold shrink-0 cursor-pointer"
            >
              Sign In
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-5">
          {error && (
            <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs font-medium text-red-700 dark:text-red-300">
              {error}
            </div>
          )}

          {/* Item Title & Category */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                Item Title *
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={150}
                placeholder="e.g., Used iPhone 12 128GB"
                className="w-full h-11 px-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-sm text-zinc-900 dark:text-white placeholder-zinc-400 focus:outline-none focus:border-[#00B53F]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                Category *
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as CategoryId)}
                className="w-full h-11 px-3 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-sm text-zinc-900 dark:text-white focus:outline-none focus:border-[#00B53F]"
              >
                {CATEGORY_LIST.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Description / Condition needed */}
          <div>
            <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
              Description / Condition Needed *
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={1000}
              rows={3}
              placeholder="e.g., Clean, good battery health (85%+), Face ID working, no screen cracks."
              className="w-full p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-sm text-zinc-900 dark:text-white placeholder-zinc-400 focus:outline-none focus:border-[#00B53F] resize-none"
            />
          </div>

          {/* Budget Range in UGX */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                Budget Range (UGX) *
              </label>
              {(parsedMinPreview > 0 || parsedMaxPreview > 0) && (
                <span className="text-xs font-mono tabular-nums font-bold text-[#00B53F]">
                  {formatUGX(Math.max(0, parsedMinPreview))} – {formatUGX(Math.max(parsedMinPreview, parsedMaxPreview))}
                </span>
              )}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <input
                  type="number"
                  min={0}
                  step={1000}
                  value={minBudget}
                  onChange={(e) => setMinBudget(e.target.value)}
                  placeholder="Min UGX (e.g. 900000)"
                  className="w-full h-11 px-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-sm font-mono tabular-nums text-zinc-900 dark:text-white placeholder-zinc-400 focus:outline-none focus:border-[#00B53F]"
                />
              </div>
              <div>
                <input
                  type="number"
                  min={0}
                  step={1000}
                  value={maxBudget}
                  onChange={(e) => setMaxBudget(e.target.value)}
                  placeholder="Max UGX (e.g. 1250000)"
                  className="w-full h-11 px-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-sm font-mono tabular-nums text-zinc-900 dark:text-white placeholder-zinc-400 focus:outline-none focus:border-[#00B53F]"
                />
              </div>
            </div>
          </div>

          {/* Urgency Selector */}
          <div>
            <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-2">
              Urgency *
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {URGENCY_OPTIONS.map((opt) => {
                const selected = urgency === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setUrgency(opt.value)}
                    className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                      selected
                        ? 'border-[#00B53F] bg-emerald-50/70 dark:bg-emerald-950/35 ring-1 ring-[#00B53F]/40'
                        : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50/60 dark:bg-zinc-950 hover:border-zinc-300 dark:hover:border-zinc-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-zinc-900 dark:text-white flex items-center gap-1.5">
                        <Clock className={`w-3.5 h-3.5 ${selected ? 'text-[#00B53F]' : 'text-zinc-400'}`} />
                        {opt.label}
                      </span>
                      {selected && <CheckCircle2 className="w-4 h-4 text-[#00B53F]" />}
                    </div>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                      {opt.hint}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Delivery Location Pin using built-in DeliveryMap */}
          <div className="space-y-3 p-4 rounded-2xl bg-zinc-50 dark:bg-zinc-950/70 border border-zinc-200 dark:border-zinc-800">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-bold text-zinc-900 dark:text-white flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-[#00B53F]" />
                  Delivery Location Pin
                </div>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                  Tap the map or drag the green pin to mark where you want the item delivered.
                </p>
              </div>
              <button
                type="button"
                onClick={handleUseGps}
                disabled={isLocating}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-xs font-semibold text-zinc-800 dark:text-zinc-100 hover:border-[#00B53F] transition cursor-pointer disabled:opacity-60"
              >
                <LocateFixed className={`w-3.5 h-3.5 text-[#00B53F] ${isLocating ? 'animate-spin' : ''}`} />
                {isLocating ? 'Locating...' : 'Use My GPS'}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                  Quick Area Preset
                </label>
                <select
                  value={selectedPresetArea}
                  onChange={(e) => handlePresetAreaChange(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs font-medium text-zinc-900 dark:text-white focus:outline-none focus:border-[#00B53F]"
                >
                  {KAMPALA_AREAS.map((area) => (
                    <option key={area.name} value={area.name}>
                      {area.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                  Neighborhood / Landmark *
                </label>
                <input
                  type="text"
                  value={neighborhood}
                  onChange={(e) => setNeighborhood(e.target.value)}
                  maxLength={100}
                  placeholder="e.g., Ntinda, near Capital Shoppers"
                  className="w-full h-10 px-3 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-900 dark:text-white placeholder-zinc-400 focus:outline-none focus:border-[#00B53F]"
                />
              </div>
            </div>

            <DeliveryMap
              pinLat={pinCoords.lat}
              pinLng={pinCoords.lng}
              pinLabel={`Deliver to: ${neighborhood || 'Selected Spot'}`}
              onPickLocation={handleMapPick}
              heightClassName="h-56 sm:h-64"
              enable3DToggle={true}
            />

            <div className="flex items-center justify-between text-[11px] text-zinc-500 dark:text-zinc-400 font-mono tabular-nums">
              <span>Pinned: {neighborhood || 'Custom location'}</span>
              <span>
                {pinCoords.lat.toFixed(4)}, {pinCoords.lng.toFixed(4)}
              </span>
            </div>
          </div>

          {/* Contact Preference */}
          <div className="space-y-3">
            <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              How should sellers contact you? *
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setContactPreference('phone_whatsapp')}
                className={`p-3 rounded-xl border flex items-center gap-2.5 text-left transition cursor-pointer ${
                  contactPreference === 'phone_whatsapp'
                    ? 'border-[#00B53F] bg-emerald-50/70 dark:bg-emerald-950/35'
                    : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50/60 dark:bg-zinc-950'
                }`}
              >
                <Phone className={`w-4 h-4 shrink-0 ${contactPreference === 'phone_whatsapp' ? 'text-[#00B53F]' : 'text-zinc-400'}`} />
                <div>
                  <div className="text-xs font-bold text-zinc-900 dark:text-white">
                    Phone / WhatsApp
                  </div>
                  <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    Fastest direct offers on WhatsApp or call
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setContactPreference('in_app_message')}
                className={`p-3 rounded-xl border flex items-center gap-2.5 text-left transition cursor-pointer ${
                  contactPreference === 'in_app_message'
                    ? 'border-[#0F6FFF] bg-blue-50/70 dark:bg-blue-950/35'
                    : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50/60 dark:bg-zinc-950'
                }`}
              >
                <MessageSquare className={`w-4 h-4 shrink-0 ${contactPreference === 'in_app_message' ? 'text-[#0F6FFF]' : 'text-zinc-400'}`} />
                <div>
                  <div className="text-xs font-bold text-zinc-900 dark:text-white">
                    In-App Offers & Chat
                  </div>
                  <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    Keep your phone number private
                  </div>
                </div>
              </button>
            </div>

            {contactPreference === 'phone_whatsapp' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                    Phone Number *
                  </label>
                  <input
                    type="tel"
                    value={buyerPhone}
                    onChange={(e) => setBuyerPhone(e.target.value)}
                    placeholder="+256 7XX XXX XXX"
                    className="w-full h-10 px-3 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-sm text-zinc-900 dark:text-white focus:outline-none focus:border-[#00B53F]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                    WhatsApp Number (Optional)
                  </label>
                  <input
                    type="tel"
                    value={buyerWhatsapp}
                    onChange={(e) => setBuyerWhatsapp(e.target.value)}
                    placeholder="Same as phone if blank"
                    className="w-full h-10 px-3 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-sm text-zinc-900 dark:text-white focus:outline-none focus:border-[#00B53F]"
                  />
                </div>
              </div>
            )}
          </div>

          <div className="pt-2 flex flex-col sm:flex-row items-center justify-end gap-3 border-t border-zinc-100 dark:border-zinc-800">
            <button
              type="button"
              onClick={onBack}
              className="w-full sm:w-auto px-5 h-11 rounded-xl border border-zinc-200 dark:border-zinc-700 text-sm font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full sm:w-auto px-6 h-11 rounded-xl bg-[#00B53F] hover:bg-[#009b35] text-white text-sm font-bold inline-flex items-center justify-center gap-2 shadow-sm shadow-[#00B53F]/25 transition active:scale-[0.99] disabled:opacity-60 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              {isSubmitting ? 'Posting Request...' : 'Publish Buyer Request'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
