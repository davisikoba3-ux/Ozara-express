import React, { useEffect, useMemo, useState } from 'react';
import { X, Bike, MapPin, Phone, CheckCircle, UserCheck, Maximize2, Minimize2 } from 'lucide-react';
import { DeliveryOrder, DropshipCampaign, Listing, UserProfilePrefs } from '../types';
import { formatUGX } from '../utils/format';
import {
  BASE_DELIVERY_FEE_UGX,
  KAMPALA_AREAS,
  calculateKampalaDeliveryFee,
  formatDeliveryStatusLabel,
  resolveKampalaAreaCoords,
} from '../utils/kampalaDelivery';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { doc, increment, onSnapshot, setDoc, updateDoc } from 'firebase/firestore';
import { DeliveryMap } from './DeliveryMap';

interface CheckoutDeliveryModalProps {
  listing: Listing;
  userUid: string | null;
  profilePrefs: UserProfilePrefs;
  dropshipCampaign?: DropshipCampaign | null;
  onClose: () => void;
  onOpenAuth: () => void;
  onShowToast: (msg: string) => void;
}

export const CheckoutDeliveryModal: React.FC<CheckoutDeliveryModalProps> = ({
  listing,
  userUid,
  profilePrefs,
  dropshipCampaign = null,
  onClose,
  onOpenAuth,
  onShowToast,
}) => {
  const [deliveryMode, setDeliveryMode] = useState<'ozara_rider' | 'pickup'>('ozara_rider');
  const [dropoffArea, setDropoffArea] = useState<string>('Ntinda');
  const [customArea, setCustomArea] = useState<string>('');
  const [buyerName, setBuyerName] = useState<string>(profilePrefs.displayName || '');
  const [buyerPhone, setBuyerPhone] = useState<string>(profilePrefs.phone || '');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [createdOrderId, setCreatedOrderId] = useState<string | null>(null);
  const [liveOrder, setLiveOrder] = useState<DeliveryOrder | null>(null);
  const [expandMap, setExpandMap] = useState(false);

  const pickupArea = listing.district || 'Kampala Central';
  const pickupCoords = useMemo(() => {
    if (
      typeof listing.latitude === 'number' &&
      typeof listing.longitude === 'number' &&
      listing.latitude > -2 &&
      listing.latitude < 4 &&
      listing.longitude > 29 &&
      listing.longitude < 35
    ) {
      return { lat: listing.latitude, lng: listing.longitude };
    }
    return resolveKampalaAreaCoords(pickupArea);
  }, [listing.latitude, listing.longitude, pickupArea]);

  const effectiveDropoffArea = customArea.trim() || dropoffArea;
  const dropoffCoords = useMemo(
    () => resolveKampalaAreaCoords(effectiveDropoffArea),
    [effectiveDropoffArea]
  );

  const quote = useMemo(
    () =>
      calculateKampalaDeliveryFee(
        pickupCoords.lat,
        pickupCoords.lng,
        dropoffCoords.lat,
        dropoffCoords.lng
      ),
    [pickupCoords.lat, pickupCoords.lng, dropoffCoords.lat, dropoffCoords.lng]
  );

  const activeCampaign =
    dropshipCampaign &&
    dropshipCampaign.status === 'active' &&
    dropshipCampaign.listingId === listing.id
      ? dropshipCampaign
      : null;

  const itemPrice = activeCampaign ? activeCampaign.resellPrice : listing.price;

  const totalAmount =
    deliveryMode === 'ozara_rider' ? itemPrice + quote.feeUgx : itemPrice;

  // Live tracking subscription after order is placed
  useEffect(() => {
    if (!createdOrderId) return;
    const unsub = onSnapshot(
      doc(db, 'orders', createdOrderId),
      (snap) => {
        if (snap.exists()) {
          setLiveOrder({ id: snap.id, ...(snap.data() as Omit<DeliveryOrder, 'id'>) });
        }
      },
      () => {}
    );
    return () => unsub();
  }, [createdOrderId]);

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (deliveryMode === 'pickup') {
      onShowToast('Contact the seller directly to arrange pickup.');
      onClose();
      return;
    }

    if (!userUid) {
      onOpenAuth();
      return;
    }

    setErrorMsg('');
    const cleanName = buyerName.trim().slice(0, 100);
    const cleanPhone = buyerPhone.trim().slice(0, 40);
    const cleanDropoff = effectiveDropoffArea.trim().slice(0, 120);

    if (cleanName.length < 2) {
      setErrorMsg('Enter your name.');
      return;
    }
    if (cleanPhone.length < 6) {
      setErrorMsg('Enter a valid phone number.');
      return;
    }
    if (!cleanDropoff) {
      setErrorMsg('Enter your drop-off area in Kampala.');
      return;
    }

    setSubmitting(true);
    const now = Date.now();
    const orderId = `ord_${now}_${Math.random().toString(36).slice(2, 7)}`;

    const payload = {
      listingId: listing.id,
      listingTitle: listing.title.slice(0, 150),
      listingPrice: itemPrice,
      listingImage: (listing.imageUrl || '').slice(0, 900000),
      buyerId: userUid,
      buyerName: cleanName,
      buyerPhone: cleanPhone,
      sellerName: listing.seller.name.slice(0, 100),
      sellerPhone: listing.seller.phone.slice(0, 40),
      sellerOwnerId: listing.ownerId || null,
      deliveryOption: 'ozara_rider' as const,
      pickupArea: pickupArea.slice(0, 120),
      pickupLat: pickupCoords.lat,
      pickupLng: pickupCoords.lng,
      dropoffArea: cleanDropoff,
      dropoffLat: dropoffCoords.lat,
      dropoffLng: dropoffCoords.lng,
      deliveryFee: quote.feeUgx,
      distanceKm: quote.distanceKm,
      totalAmount: itemPrice + quote.feeUgx,
      deliveryStatus: 'waiting_for_rider' as const,
      ...(activeCampaign
        ? {
            dropshipCampaignId: activeCampaign.id,
            dropshipAgentId: activeCampaign.agentId,
            dropshipProfit: activeCampaign.profitMargin,
          }
        : {}),
      createdAt: now,
      updatedAt: now,
    };

    try {
      await setDoc(doc(db, 'orders', orderId), payload);
      if (activeCampaign) {
        updateDoc(doc(db, 'dropship_campaigns', activeCampaign.id), {
          ordersCount: increment(1),
          earnedUgx: increment(activeCampaign.profitMargin),
          updatedAt: now,
        }).catch(() => {});
      }
      setCreatedOrderId(orderId);
      setLiveOrder({ id: orderId, ...payload });
      onShowToast('Order placed — waiting for an Ozara rider');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `orders/${orderId}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 w-full max-w-lg max-h-[92vh] overflow-y-auto shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-zinc-100 dark:border-zinc-800 flex items-center justify-between gap-3 sticky top-0 bg-white dark:bg-zinc-900 z-10">
          <div className="flex items-center gap-2 min-w-0">
            <Bike className="w-4 h-4 text-[#00B53F] shrink-0" />
            <h2 className="font-display text-sm font-bold text-zinc-950 dark:text-white truncate">
              {liveOrder ? 'Live Delivery Tracking' : 'Checkout & Delivery'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-500 cursor-pointer"
            aria-label="Close checkout"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {liveOrder ? (
          <div className="p-5 space-y-4">
            <div className="flex items-center gap-3 p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900">
              <CheckCircle className="w-5 h-5 text-[#00B53F] shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-bold text-zinc-950 dark:text-white">
                  {formatDeliveryStatusLabel(liveOrder.deliveryStatus)}
                </div>
                <div className="text-[11px] text-zinc-600 dark:text-zinc-300 truncate">
                  {liveOrder.pickupArea} → {liveOrder.dropoffArea} · Fee{' '}
                  <span className="font-mono font-semibold text-[#00B53F]">
                    {formatUGX(liveOrder.deliveryFee)}
                  </span>
                </div>
              </div>
            </div>

            <div
              className={
                expandMap
                  ? 'fixed inset-0 z-[70] bg-zinc-950 flex flex-col'
                  : 'relative'
              }
            >
              <button
                type="button"
                onClick={() => setExpandMap((v) => !v)}
                aria-label={expandMap ? 'Exit full screen map' : 'Expand map full screen'}
                className={`absolute left-3 top-3 z-[460] h-9 px-3 rounded-full bg-white/95 dark:bg-zinc-900/95 backdrop-blur-md border border-zinc-200 dark:border-zinc-700 shadow-lg inline-flex items-center gap-1.5 text-xs font-bold text-zinc-900 dark:text-white cursor-pointer`}
              >
                {expandMap ? (
                  <>
                    <Minimize2 className="w-3.5 h-3.5" />
                    <span>Close</span>
                  </>
                ) : (
                  <>
                    <Maximize2 className="w-3.5 h-3.5" />
                    <span>Full Map</span>
                  </>
                )}
              </button>
              <DeliveryMap
                pickupLat={liveOrder.pickupLat}
                pickupLng={liveOrder.pickupLng}
                pickupLabel={liveOrder.pickupArea}
                dropoffLat={liveOrder.dropoffLat}
                dropoffLng={liveOrder.dropoffLng}
                dropoffLabel={liveOrder.dropoffArea}
                riderLat={liveOrder.riderLat}
                riderLng={liveOrder.riderLng}
                riderLabel={liveOrder.riderName}
                trackingCollection="orders"
                trackingDocId={createdOrderId || liveOrder.id}
                enable3DToggle={true}
                heightClassName={expandMap ? 'h-dvh w-screen' : 'h-64'}
                rounded={!expandMap}
                borderless={expandMap}
              />
            </div>

            {liveOrder.riderUpdatedAt && (
              <div className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 text-center">
                Last rider GPS update:{' '}
                <span className="text-[#00B53F] font-semibold">
                  {new Date(liveOrder.riderUpdatedAt).toLocaleTimeString()}
                </span>
              </div>
            )}

            {liveOrder.riderName ? (
              <div className="p-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <UserCheck className="w-4 h-4 text-[#00B53F] shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-zinc-950 dark:text-white truncate">
                      Rider: {liveOrder.riderName}
                    </div>
                    <div className="text-[11px] font-mono text-zinc-500">
                      {liveOrder.riderPhone}
                    </div>
                  </div>
                </div>
                {liveOrder.riderPhone && (
                  <a
                    href={`tel:${liveOrder.riderPhone.replace(/\s+/g, '')}`}
                    className="px-3 py-1.5 rounded-lg bg-[#00B53F] text-white text-xs font-semibold inline-flex items-center gap-1"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    <span>Call</span>
                  </a>
                )}
              </div>
            ) : (
              <p className="text-xs text-center text-zinc-500 dark:text-zinc-400">
                Your order is live on the Rider Job Board. You can track it anytime in Profile.
              </p>
            )}

            <button
              type="button"
              onClick={onClose}
              className="w-full py-2.5 rounded-xl bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-xs font-semibold cursor-pointer"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handlePlaceOrder} className="p-5 space-y-4">
            {/* Item Summary */}
            <div className="flex items-center gap-3 p-3 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800">
              <img
                src={listing.imageUrl}
                alt={listing.title}
                className="w-12 h-12 rounded-lg object-cover shrink-0 bg-zinc-100 dark:bg-zinc-800"
              />
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold text-zinc-950 dark:text-white truncate">
                  {listing.title}
                </div>
                <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  Pickup: {pickupArea}
                </div>
              </div>
              <div className="font-mono tabular-nums text-xs font-bold text-[#00B53F] shrink-0">
                {formatUGX(itemPrice)}
              </div>
            </div>

            {errorMsg && (
              <div className="bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 text-xs px-3 py-2 rounded-xl">
                {errorMsg}
              </div>
            )}

            {/* Delivery Choice */}
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setDeliveryMode('ozara_rider')}
                className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                  deliveryMode === 'ozara_rider'
                    ? 'border-[#00B53F] bg-emerald-50/50 dark:bg-emerald-950/30'
                    : 'border-zinc-200 dark:border-zinc-800'
                }`}
              >
                <div className="text-xs font-semibold text-zinc-950 dark:text-white flex items-center gap-1.5">
                  <Bike className="w-3.5 h-3.5 text-[#00B53F]" />
                  <span>Request Ozara Rider Delivery</span>
                </div>
                <div className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-1 font-mono">
                  From {formatUGX(BASE_DELIVERY_FEE_UGX)}
                </div>
              </button>

              <button
                type="button"
                onClick={() => setDeliveryMode('pickup')}
                className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                  deliveryMode === 'pickup'
                    ? 'border-[#00B53F] bg-emerald-50/50 dark:bg-emerald-950/30'
                    : 'border-zinc-200 dark:border-zinc-800'
                }`}
              >
                <div className="text-xs font-semibold text-zinc-950 dark:text-white flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-zinc-500" />
                  <span>Meet Seller</span>
                </div>
                <div className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-1">
                  Free pickup
                </div>
              </button>
            </div>

            {deliveryMode === 'ozara_rider' && (
              <>
                <div className="space-y-2">
                  <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                    Drop-off Area in Kampala
                  </label>
                  <select
                    value={dropoffArea}
                    onChange={(e) => {
                      setDropoffArea(e.target.value);
                      setCustomArea('');
                    }}
                    className="w-full px-3 py-2.5 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-xs text-zinc-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00B53F]/25 focus:border-[#00B53F]"
                  >
                    {KAMPALA_AREAS.map((area) => (
                      <option key={area.name} value={area.name}>
                        {area.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={customArea}
                    onChange={(e) => setCustomArea(e.target.value)}
                    placeholder="Or type exact landmark / street (optional)"
                    className="w-full px-3 py-2 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-xs text-zinc-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00B53F]/25 focus:border-[#00B53F]"
                  />
                </div>

                <DeliveryMap
                  pickupLat={pickupCoords.lat}
                  pickupLng={pickupCoords.lng}
                  pickupLabel={pickupArea}
                  dropoffLat={dropoffCoords.lat}
                  dropoffLng={dropoffCoords.lng}
                  dropoffLabel={effectiveDropoffArea}
                  heightClassName="h-44"
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                      Your Name
                    </label>
                    <input
                      type="text"
                      required
                      value={buyerName}
                      onChange={(e) => setBuyerName(e.target.value)}
                      placeholder="Full name"
                      className="w-full px-3 py-2 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-xs text-zinc-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00B53F]/25 focus:border-[#00B53F]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                      Your Phone
                    </label>
                    <input
                      type="tel"
                      required
                      value={buyerPhone}
                      onChange={(e) => setBuyerPhone(e.target.value)}
                      placeholder="+256 7XX XXXXXX"
                      className="w-full px-3 py-2 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-xs font-mono text-zinc-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00B53F]/25 focus:border-[#00B53F]"
                    />
                  </div>
                </div>
              </>
            )}

            {/* Price Breakdown */}
            <div className="pt-3 border-t border-zinc-100 dark:border-zinc-800 space-y-1.5 text-xs">
              <div className="flex justify-between text-zinc-500 dark:text-zinc-400">
                <span>Item price</span>
                <span className="font-mono tabular-nums">{formatUGX(itemPrice)}</span>
              </div>
              {deliveryMode === 'ozara_rider' && (
                <div className="flex justify-between text-zinc-500 dark:text-zinc-400">
                  <span>
                    Rider delivery ({quote.distanceKm} km · UGX 5,000 base)
                  </span>
                  <span className="font-mono tabular-nums text-[#00B53F] font-semibold">
                    {formatUGX(quote.feeUgx)}
                  </span>
                </div>
              )}
              <div className="flex justify-between text-sm font-bold text-zinc-950 dark:text-white pt-1.5 border-t border-zinc-100 dark:border-zinc-800">
                <span>Total</span>
                <span className="font-mono tabular-nums text-[#00B53F]">
                  {formatUGX(totalAmount)}
                </span>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full bg-[#00B53F] hover:bg-[#009b35] disabled:opacity-50 text-white py-3 rounded-xl text-xs font-semibold transition cursor-pointer"
            >
              {submitting
                ? 'Placing order...'
                : deliveryMode === 'ozara_rider'
                ? userUid
                  ? `Confirm Delivery Order · ${formatUGX(totalAmount)}`
                  : 'Sign in to Request Rider'
                : 'Done — Contact Seller'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
