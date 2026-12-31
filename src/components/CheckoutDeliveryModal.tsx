import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  Bike,
  MapPin,
  Phone,
  CheckCircle,
  UserCheck,
  Maximize2,
  Minimize2,
  Plane,
  Zap,
} from 'lucide-react';
import { DeliveryOrder, DropshipCampaign, Listing, RiderBeacon, RiderVehicleType, UserProfilePrefs } from '../types';
import { CurrencyCode, formatPrice, getShippingInfo } from '../utils/shipping';
import {
  BASE_DELIVERY_FEE_UGX,
  KAMPALA_AREAS,
  calculateKampalaDeliveryFee,
  formatDeliveryStatusLabel,
  resolveKampalaAreaCoords,
} from '../utils/kampalaDelivery';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { collection, doc, increment, limit, onSnapshot, query, setDoc, updateDoc, where } from 'firebase/firestore';
import { DeliveryMap } from './DeliveryMap';

interface CheckoutDeliveryModalProps {
  listing: Listing;
  userUid: string | null;
  profilePrefs: UserProfilePrefs;
  currency?: CurrencyCode;
  dropshipCampaign?: DropshipCampaign | null;
  onClose: () => void;
  onOpenAuth: () => void;
  onShowToast: (msg: string) => void;
}

export const CheckoutDeliveryModal: React.FC<CheckoutDeliveryModalProps> = ({
  listing,
  userUid,
  profilePrefs,
  currency = 'UGX',
  dropshipCampaign = null,
  onClose,
  onOpenAuth,
  onShowToast,
}) => {
  const shipping = useMemo(
    () => getShippingInfo(listing.country, listing.category),
    [listing.country, listing.category]
  );

  const [deliveryMode, setDeliveryMode] = useState<'ozara_rider' | 'pickup'>('ozara_rider');
  const [dropoffArea, setDropoffArea] = useState<string>('Ntinda');
  const [customArea, setCustomArea] = useState<string>('');
  const [pinnedCoords, setPinnedCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [buyerName, setBuyerName] = useState<string>(profilePrefs.displayName || '');
  const [buyerPhone, setBuyerPhone] = useState<string>(profilePrefs.phone || '');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [createdOrderId, setCreatedOrderId] = useState<string | null>(null);
  const [liveOrder, setLiveOrder] = useState<DeliveryOrder | null>(null);
  const [liveBeacons, setLiveBeacons] = useState<RiderBeacon[]>([]);
  const [expandMap, setExpandMap] = useState(false);

  // Live online riders displayed on checkout map
  useEffect(() => {
    const q = query(
      collection(db, 'rider_beacons'),
      where('isOnline', '==', true),
      limit(100)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: RiderBeacon[] = snap.docs.map((d) => {
          const data = d.data() as Record<string, unknown>;
          return {
            id: d.id,
            riderId: String(data.riderId || d.id),
            name: String(data.name || 'Rider'),
            vehicleType: (data.vehicleType as RiderVehicleType) || 'Boda Boda',
            plateNumber: typeof data.plateNumber === 'string' ? data.plateNumber : undefined,
            lat: Number(data.lat) || 0.3136,
            lng: Number(data.lng) || 32.5811,
            isOnline: Boolean(data.isOnline),
            updatedAt: Number(data.updatedAt) || Date.now(),
          };
        });
        setLiveBeacons(list);
      },
      () => {}
    );
    return () => unsub();
  }, []);

  // For local items pickup is the seller's neighborhood; for international items last-mile starts at Kampala Cargo Hub.
  const pickupArea = shipping.isLocal
    ? listing.district || 'Kampala Central'
    : 'Kampala Cargo Hub';
  const pickupCoords = useMemo(() => {
    if (
      shipping.isLocal &&
      typeof listing.latitude === 'number' &&
      typeof listing.longitude === 'number' &&
      listing.latitude > -2 &&
      listing.latitude < 4 &&
      listing.longitude > 29 &&
      listing.longitude < 35
    ) {
      return { lat: listing.latitude, lng: listing.longitude };
    }
    return resolveKampalaAreaCoords(shipping.isLocal ? pickupArea : 'Kampala Central');
  }, [shipping.isLocal, listing.latitude, listing.longitude, pickupArea]);

  const effectiveDropoffArea =
    customArea.trim() ||
    (pinnedCoords
      ? `${dropoffArea} (Pinned ${pinnedCoords.lat.toFixed(4)}, ${pinnedCoords.lng.toFixed(4)})`
      : dropoffArea);
  const dropoffCoords = useMemo(
    () => pinnedCoords || resolveKampalaAreaCoords(customArea.trim() || dropoffArea),
    [pinnedCoords, customArea, dropoffArea]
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
  const internationalFreightUgx = shipping.isLocal ? 0 : shipping.internationalFreightUgx;
  const effectiveDeliveryMode = shipping.isLocal ? deliveryMode : 'ozara_rider';

  const totalAmount =
    effectiveDeliveryMode === 'ozara_rider'
      ? itemPrice + internationalFreightUgx + quote.feeUgx
      : itemPrice;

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
    if (effectiveDeliveryMode === 'pickup') {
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
      totalAmount: itemPrice + internationalFreightUgx + quote.feeUgx,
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
            {shipping.isLocal ? (
              <Bike className="w-4 h-4 text-[#00B53F] shrink-0" />
            ) : (
              <Plane className="w-4 h-4 text-[#0F6FFF] shrink-0" />
            )}
            <h2 className="font-display text-sm font-bold text-zinc-950 dark:text-white truncate">
              {liveOrder
                ? 'Live Delivery Tracking'
                : shipping.isLocal
                ? 'Ozara Ride Checkout'
                : 'Global Shipping Checkout'}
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
                  {liveOrder.pickupArea} → {liveOrder.dropoffArea} · Rider fee{' '}
                  <span className="font-mono font-semibold text-[#00B53F]">
                    {formatPrice(liveOrder.deliveryFee, currency)}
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
                liveBeacons={liveBeacons}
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
                <div className="text-[11px] text-zinc-500 dark:text-zinc-400 flex items-center gap-1 mt-0.5 truncate">
                  <span>{shipping.flag}</span>
                  <span>
                    {shipping.isLocal
                      ? `${shipping.countryLabel} · Pickup: ${pickupArea}`
                      : `Ships from ${shipping.countryLabel} · ${shipping.etaLabel}`}
                  </span>
                </div>
              </div>
              <div className="font-mono tabular-nums text-xs font-bold text-[#00B53F] shrink-0">
                {formatPrice(itemPrice, currency)}
              </div>
            </div>

            {errorMsg && (
              <div className="bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 text-xs px-3 py-2 rounded-xl">
                {errorMsg}
              </div>
            )}

            {/* Origin Shipping Mode Banner or Local Choice */}
            {shipping.isLocal ? (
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
                    <Zap className="w-3.5 h-3.5 text-[#00B53F] fill-current shrink-0" />
                    <span>Ozara Ride (Same-Day)</span>
                  </div>
                  <div className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-1 font-mono">
                    From {formatPrice(BASE_DELIVERY_FEE_UGX, currency)}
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
                    <MapPin className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                    <span>Meet Seller</span>
                  </div>
                  <div className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-1">
                    Free pickup
                  </div>
                </button>
              </div>
            ) : (
              <div className="p-3.5 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/70 space-y-1">
                <div className="text-xs font-bold text-blue-900 dark:text-blue-200 flex items-center gap-1.5">
                  <Plane className="w-3.5 h-3.5 text-[#0F6FFF] shrink-0" />
                  <span>Global Shipping + Ozara Ride Final Drop-off</span>
                </div>
                <p className="text-[11px] text-blue-800/85 dark:text-blue-200/80 leading-relaxed">
                  Shipped from <strong>{shipping.originLabel}</strong> to Kampala Cargo Hub ({shipping.etaShort}), then delivered to your pinned address by an Ozara Rider.
                </p>
              </div>
            )}

            {effectiveDeliveryMode === 'ozara_rider' && (
              <>
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                      {shipping.isLocal
                        ? 'Drop-off Area (Kampala, Kira, Wakiso...)'
                        : 'Final Drop-off Area in Uganda'}
                    </label>
                    {pinnedCoords && (
                      <button
                        type="button"
                        onClick={() => setPinnedCoords(null)}
                        className="text-[11px] font-semibold text-[#0F6FFF] hover:underline cursor-pointer"
                      >
                        Reset pin
                      </button>
                    )}
                  </div>
                  <select
                    value={dropoffArea}
                    onChange={(e) => {
                      setDropoffArea(e.target.value);
                      setCustomArea('');
                      setPinnedCoords(null);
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
                    placeholder="Or type exact neighborhood / landmark (e.g., Kira, Wakiso)"
                    className="w-full px-3 py-2 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-xs text-zinc-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00B53F]/25 focus:border-[#00B53F]"
                  />
                </div>

                <div className="space-y-1">
                  <DeliveryMap
                    pickupLat={pickupCoords.lat}
                    pickupLng={pickupCoords.lng}
                    pickupLabel={pickupArea}
                    dropoffLat={dropoffCoords.lat}
                    dropoffLng={dropoffCoords.lng}
                    dropoffLabel={effectiveDropoffArea}
                    onPickLocation={(coords) => {
                      setPinnedCoords(coords);
                      onShowToast('Drop-off pin updated — delivery fee recalculated');
                    }}
                    onDragDropoffLocation={(coords) => {
                      setPinnedCoords(coords);
                    }}
                    liveBeacons={liveBeacons}
                    heightClassName="h-44"
                  />
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    Tap the map or drag the green <strong>D</strong> pin to set your exact drop-off location.
                  </p>
                </div>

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
            <div className="pt-3 border-t border-zinc-100 dark:border-zinc-800 space-y-2 text-xs">
              <div className="flex justify-between gap-2 text-zinc-600 dark:text-zinc-400">
                <span>Item Price</span>
                <span className="font-mono tabular-nums font-medium text-zinc-900 dark:text-zinc-100">
                  {formatPrice(itemPrice, currency)}
                </span>
              </div>

              {!shipping.isLocal && (
                <div className="flex justify-between gap-2 text-zinc-600 dark:text-zinc-400">
                  <span>
                    International Freight ({shipping.originLabel} → UG · {shipping.etaShort})
                  </span>
                  <span className="font-mono tabular-nums text-[#0F6FFF] font-semibold shrink-0">
                    {formatPrice(internationalFreightUgx, currency)}
                  </span>
                </div>
              )}

              {effectiveDeliveryMode === 'ozara_rider' && (
                <div className="flex justify-between gap-2 text-zinc-600 dark:text-zinc-400">
                  <span>
                    {shipping.isLocal
                      ? `Ozara Ride Delivery (${quote.distanceKm} km)`
                      : `Local Ozara Ride Last-Mile (${quote.distanceKm} km)`}
                  </span>
                  <span className="font-mono tabular-nums text-[#00B53F] font-semibold shrink-0">
                    {formatPrice(quote.feeUgx, currency)}
                  </span>
                </div>
              )}

              <div className="flex justify-between gap-2 text-sm font-bold text-zinc-950 dark:text-white pt-2 border-t border-zinc-100 dark:border-zinc-800">
                <span>Total</span>
                <span className="font-mono tabular-nums text-[#00B53F]">
                  {formatPrice(totalAmount, currency)}
                </span>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className={`w-full disabled:opacity-50 text-white py-3 rounded-xl text-xs font-semibold transition cursor-pointer ${
                shipping.isLocal
                  ? 'bg-[#00B53F] hover:bg-[#009b35]'
                  : 'bg-[#0F6FFF] hover:bg-blue-700'
              }`}
            >
              {submitting
                ? 'Placing order...'
                : effectiveDeliveryMode === 'ozara_rider'
                ? userUid
                  ? `Confirm Order · ${formatPrice(totalAmount, currency)}`
                  : 'Sign in to Request Delivery'
                : 'Done — Contact Seller'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
