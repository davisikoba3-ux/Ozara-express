import React, { useEffect, useState } from 'react';
import {
  X,
  Upload,
  Trash2,
  MapPin,
  MessageCircle,
  MessageSquare,
  Send,
  Truck,
  HandCoins,
  Clock,
  Lock,
} from 'lucide-react';
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  writeBatch,
} from '../firebase';
import { BuyerRequest, BuyerRequestOffer, UserProfilePrefs } from '../types';
import { auth, db } from '../firebase';
import { formatUGX } from '../utils/format';
import { calculateKampalaDeliveryFee } from '../utils/kampalaDelivery';
import { compressImageFileToBlob, uploadImageToR2 } from '../utils/r2Upload';
import { extractPhoneDigits, normalizePhoneInput } from '../utils/phone';
import { DeliveryMap } from './DeliveryMap';

interface MakeOfferModalProps {
  request: BuyerRequest;
  initialMode?: 'offer' | 'view';
  currentUserUid?: string | null;
  profilePrefs: UserProfilePrefs;
  sellerLat?: number;
  sellerLng?: number;
  onClose: () => void;
  onOpenAuth: () => void;
  onMessageBuyer?: (request: BuyerRequest, offerNote?: string) => void;
  onShowToast: (msg: string) => void;
}

async function compressOfferPhoto(file: File): Promise<string> {
  const blob = await compressImageFileToBlob(file, 760, 760, 0.78);
  return uploadImageToR2(blob, file.name);
}

export const MakeOfferModal: React.FC<MakeOfferModalProps> = ({
  request,
  initialMode = 'offer',
  currentUserUid,
  profilePrefs,
  sellerLat,
  sellerLng,
  onClose,
  onOpenAuth,
  onMessageBuyer,
  onShowToast,
}) => {
  const isOwner = Boolean(currentUserUid && request.buyerId === currentUserUid);
  const [activeTab, setActiveTab] = useState<'offer' | 'offers'>(
    isOwner || initialMode === 'view' ? 'offers' : 'offer'
  );

  const estimatedDelivery =
    typeof sellerLat === 'number' && typeof sellerLng === 'number'
      ? calculateKampalaDeliveryFee(
          sellerLat,
          sellerLng,
          request.locationLat,
          request.locationLng
        )
      : { distanceKm: 3, feeUgx: 5000 };

  const [offerPrice, setOfferPrice] = useState(String(request.maxBudget || request.minBudget || ''));
  const [deliveryFee, setDeliveryFee] = useState(String(estimatedDelivery.feeUgx));
  const [photoUrl, setPhotoUrl] = useState('');
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [note, setNote] = useState('');
  const [sellerPhone, setSellerPhone] = useState(profilePrefs.phone || '');
  const [sellerWhatsapp, setSellerWhatsapp] = useState(profilePrefs.whatsapp || profilePrefs.phone || '');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  const [offers, setOffers] = useState<BuyerRequestOffer[]>([]);
  const [loadingOffers, setLoadingOffers] = useState(false);

  useEffect(() => {
    if (!auth.currentUser) {
      setOffers([]);
      return;
    }
    setLoadingOffers(true);
    const q = query(
      collection(db, 'buyer_requests', request.id, 'offers'),
      orderBy('createdAt', 'desc')
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const rows: BuyerRequestOffer[] = snap.docs.map((d) => {
          const data = d.data() as Record<string, unknown>;
          return {
            id: d.id,
            requestId: String(data.requestId || request.id),
            sellerId: String(data.sellerId || d.id),
            sellerName: String(data.sellerName || 'Ozara Seller'),
            sellerPhone: typeof data.sellerPhone === 'string' ? data.sellerPhone : undefined,
            sellerWhatsapp: typeof data.sellerWhatsapp === 'string' ? data.sellerWhatsapp : undefined,
            price: typeof data.price === 'number' ? data.price : 0,
            deliveryFee: typeof data.deliveryFee === 'number' ? data.deliveryFee : 0,
            photoUrl: typeof data.photoUrl === 'string' ? data.photoUrl : undefined,
            note: typeof data.note === 'string' ? data.note : undefined,
            createdAt: typeof data.createdAt === 'number' ? data.createdAt : Date.now(),
            updatedAt: typeof data.updatedAt === 'number' ? data.updatedAt : undefined,
          };
        });
        setOffers(rows);
        setLoadingOffers(false);
      },
      () => {
        setLoadingOffers(false);
      }
    );
    return () => unsub();
  }, [request.id, currentUserUid]);

  useEffect(() => {
    return () => {
      if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
    };
  }, [photoPreviewUrl]);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
    const localPreview = URL.createObjectURL(file);
    setPhotoPreviewUrl(localPreview);
    setUploadingPhoto(true);
    setError('');
    try {
      const uploadedUrl = await compressOfferPhoto(file);
      setPhotoUrl(uploadedUrl);
    } catch (err) {
      setPhotoPreviewUrl('');
      setPhotoUrl('');
      URL.revokeObjectURL(localPreview);
      setError(err instanceof Error ? err.message : 'Could not upload the selected image.');
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const handleSubmitOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!auth.currentUser) {
      onOpenAuth();
      return;
    }
    if (auth.currentUser.uid === request.buyerId) {
      setError('You cannot submit an offer on your own request.');
      return;
    }

    const parsedPrice = Number(offerPrice.replace(/,/g, '').trim() || '0');
    const parsedDelivery = Number(deliveryFee.replace(/,/g, '').trim() || '0');
    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      setError('Please enter your item price in UGX.');
      return;
    }
    if (!Number.isFinite(parsedDelivery) || parsedDelivery < 0) {
      setError('Please enter a valid delivery fee in UGX (or 0 for free delivery).');
      return;
    }

    setIsSubmitting(true);
    try {
      const sellerUid = auth.currentUser.uid;
      const now = Date.now();
      const sellerName =
        profilePrefs.displayName?.trim() ||
        auth.currentUser.displayName ||
        (auth.currentUser.email ? auth.currentUser.email.split('@')[0] : 'Ozara Seller');

      const offerRef = doc(db, 'buyer_requests', request.id, 'offers', sellerUid);
      const requestRef = doc(db, 'buyer_requests', request.id);
      const existingSnap = await getDoc(offerRef);

      const cleanPhone = normalizePhoneInput(sellerPhone);
      const cleanWa = normalizePhoneInput(sellerWhatsapp || sellerPhone);

      const offerPayload: Record<string, unknown> = {
        requestId: request.id,
        sellerId: sellerUid,
        sellerName: sellerName.slice(0, 100),
        price: Math.round(parsedPrice),
        deliveryFee: Math.round(parsedDelivery),
        createdAt: existingSnap.exists()
          ? (existingSnap.data().createdAt as number) || now
          : now,
        updatedAt: now,
      };
      if (cleanPhone) offerPayload.sellerPhone = cleanPhone.slice(0, 40);
      if (cleanWa) offerPayload.sellerWhatsapp = cleanWa.slice(0, 40);
      if (photoUrl) offerPayload.photoUrl = photoUrl;
      if (note.trim()) offerPayload.note = note.trim().slice(0, 500);

      const batch = writeBatch(db);
      batch.set(offerRef, offerPayload);
      if (!existingSnap.exists()) {
        batch.update(requestRef, {
          offersCount: (request.offersCount || 0) + 1,
          updatedAt: now,
        });
      }
      await batch.commit();

      onShowToast(
        existingSnap.exists()
          ? 'Your offer has been updated!'
          : 'Offer sent to buyer!'
      );
      setActiveTab('offers');
    } catch {
      setError('Could not submit your offer right now. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const buyerWaDigits = extractPhoneDigits(request.buyerWhatsapp || request.buyerPhone || '');
  const canWhatsAppBuyer =
    !isOwner &&
    request.contactPreference === 'phone_whatsapp' &&
    buyerWaDigits.length >= 9;

  const whatsappDirectUrl = canWhatsAppBuyer
    ? `https://wa.me/${buyerWaDigits}?text=${encodeURIComponent(
        `Hi ${request.buyerName}, regarding your Ozara request "${request.title}": I can offer it at ${formatUGX(
          Number(offerPrice) || request.maxBudget
        )} + ${formatUGX(Number(deliveryFee) || 0)} delivery to ${request.neighborhood}.`
      )}`
    : undefined;

  return (
    <div
      className="fixed inset-0 z-[700] bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-xl max-h-[92vh] bg-white dark:bg-zinc-900 rounded-t-3xl sm:rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#0F6FFF]">
              Buyer Request • {request.neighborhood}
            </div>
            <h2 className="font-display text-base sm:text-lg font-bold text-zinc-950 dark:text-white truncate">
              {request.title}
            </h2>
            <div className="flex flex-wrap items-center gap-2 mt-1 text-xs">
              <span className="font-mono tabular-nums font-bold text-[#00B53F]">
                Budget: {formatUGX(request.minBudget)} – {formatUGX(request.maxBudget)}
              </span>
              <span className="inline-flex items-center gap-1 text-zinc-500 dark:text-zinc-400">
                <Clock className="w-3 h-3" />
                {request.urgency}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-8 h-8 rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 flex items-center justify-center hover:bg-zinc-200 dark:hover:bg-zinc-700 shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-5 pt-3 flex items-center gap-2 border-b border-zinc-100 dark:border-zinc-800">
          {!isOwner && (
            <button
              type="button"
              onClick={() => setActiveTab('offer')}
              className={`pb-2.5 px-2 text-xs font-bold border-b-2 transition cursor-pointer ${
                activeTab === 'offer'
                  ? 'border-[#00B53F] text-[#00B53F]'
                  : 'border-transparent text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
              }`}
            >
              Make an Offer
            </button>
          )}
          <button
            type="button"
            onClick={() => setActiveTab('offers')}
            className={`pb-2.5 px-2 text-xs font-bold border-b-2 transition cursor-pointer ${
              activeTab === 'offers'
                ? 'border-[#0F6FFF] text-[#0F6FFF]'
                : 'border-transparent text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
            }`}
          >
            Delivery Pin & Offers ({Math.max(request.offersCount, offers.length)})
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4">
          {activeTab === 'offer' && !isOwner ? (
            <form onSubmit={handleSubmitOffer} className="space-y-4">
              {!currentUserUid && (
                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs text-amber-900 dark:text-amber-200">
                    <Lock className="w-4 h-4 shrink-0" />
                    <span>Sign in to send an offer with your price & photo.</span>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenAuth}
                    className="px-3 py-1.5 rounded-lg bg-[#00B53F] text-white text-xs font-bold shrink-0 cursor-pointer"
                  >
                    Sign In
                  </button>
                </div>
              )}

              {error && (
                <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                    Your Item Price (UGX) *
                  </label>
                  <input
                    type="number"
                    min={1}
                    step={500}
                    value={offerPrice}
                    onChange={(e) => setOfferPrice(e.target.value)}
                    placeholder="e.g. 1150000"
                    className="w-full h-10 px-3 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-sm font-mono tabular-nums text-zinc-900 dark:text-white focus:outline-none focus:border-[#00B53F]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                    Est. Delivery Fee (UGX) *
                  </label>
                  <div className="relative">
                    <Truck className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="number"
                      min={0}
                      step={500}
                      value={deliveryFee}
                      onChange={(e) => setDeliveryFee(e.target.value)}
                      className="w-full h-10 pl-8 pr-3 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-sm font-mono tabular-nums text-zinc-900 dark:text-white focus:outline-none focus:border-[#00B53F]"
                    />
                  </div>
                </div>
              </div>

              {/* Photo Upload */}
              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Photo of Your Item (Recommended)
                </label>
                {photoUrl || photoPreviewUrl ? (
                  <div className="relative w-32 h-32 rounded-xl overflow-hidden border border-zinc-200 dark:border-zinc-700 bg-zinc-100 dark:bg-zinc-800">
                    <img
                      src={photoUrl || photoPreviewUrl}
                      alt="Offered item preview"
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        if (photoPreviewUrl && e.currentTarget.src !== photoPreviewUrl) {
                          e.currentTarget.src = photoPreviewUrl;
                        }
                      }}
                      className="w-full h-full object-cover"
                    />
                    {uploadingPhoto && (
                      <div className="absolute inset-0 bg-black/45 flex items-center justify-center">
                        <span className="px-2 py-0.5 rounded bg-black/70 text-[10px] font-bold text-white">
                          Uploading...
                        </span>
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setPhotoUrl('');
                        if (photoPreviewUrl) {
                          URL.revokeObjectURL(photoPreviewUrl);
                          setPhotoPreviewUrl('');
                        }
                      }}
                      aria-label="Remove photo"
                      className="absolute top-1.5 right-1.5 w-7 h-7 rounded-full bg-black/70 text-white flex items-center justify-center hover:bg-red-600 transition cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <label className="flex items-center justify-center gap-2 h-20 rounded-xl border-2 border-dashed border-zinc-300 dark:border-zinc-700 hover:border-[#00B53F] bg-zinc-50/70 dark:bg-zinc-950 text-xs font-semibold text-zinc-600 dark:text-zinc-300 cursor-pointer transition">
                    <Upload className="w-4 h-4 text-[#00B53F]" />
                    <span>Upload Photo of Item</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoUpload}
                      className="hidden"
                    />
                  </label>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                    Your Phone (Optional)
                  </label>
                  <input
                    type="tel"
                    value={sellerPhone}
                    onChange={(e) => setSellerPhone(e.target.value)}
                    placeholder="+256 7XX XXX XXX"
                    className="w-full h-10 px-3 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-900 dark:text-white focus:outline-none focus:border-[#00B53F]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                    Your WhatsApp (Optional)
                  </label>
                  <input
                    type="tel"
                    value={sellerWhatsapp}
                    onChange={(e) => setSellerWhatsapp(e.target.value)}
                    placeholder="+256 7XX XXX XXX"
                    className="w-full h-10 px-3 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-900 dark:text-white focus:outline-none focus:border-[#00B53F]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                  Note to Buyer (Condition, Warranty, Color)
                </label>
                <textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  maxLength={500}
                  rows={2}
                  placeholder="e.g., UK used, 91% battery health, available for immediate boda delivery."
                  className="w-full p-3 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-900 dark:text-white placeholder-zinc-400 focus:outline-none focus:border-[#00B53F] resize-none"
                />
              </div>

              <div className="pt-2 flex flex-wrap items-center gap-2.5">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex-1 min-w-[160px] h-10 px-4 rounded-xl bg-[#00B53F] hover:bg-[#009b35] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shadow-sm transition cursor-pointer disabled:opacity-60"
                >
                  <Send className="w-3.5 h-3.5" />
                  {isSubmitting ? 'Sending Offer...' : 'Send Offer'}
                </button>

                {whatsappDirectUrl && (
                  <a
                    href={whatsappDirectUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="h-10 px-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-[#00B53F] text-xs font-bold inline-flex items-center gap-1.5 hover:bg-emerald-100 transition"
                  >
                    <MessageCircle className="w-4 h-4" />
                    WhatsApp Buyer
                  </a>
                )}

                {onMessageBuyer && (
                  <button
                    type="button"
                    onClick={() => onMessageBuyer(request, note)}
                    className="h-10 px-3.5 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-[#0F6FFF] text-xs font-bold inline-flex items-center gap-1.5 hover:bg-blue-100 transition cursor-pointer"
                  >
                    <MessageSquare className="w-4 h-4" />
                    Chat
                  </button>
                )}
              </div>
            </form>
          ) : (
            <div className="space-y-4">
              {/* Buyer Delivery Location Map */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#00B53F]" />
                    Delivery Pin: {request.neighborhood}
                  </span>
                  <span className="font-mono text-[11px] text-zinc-400">
                    {request.locationLat.toFixed(4)}, {request.locationLng.toFixed(4)}
                  </span>
                </div>
                <DeliveryMap
                  pinLat={request.locationLat}
                  pinLng={request.locationLng}
                  pinLabel={`Deliver to: ${request.neighborhood}`}
                  heightClassName="h-44"
                  enable3DToggle={true}
                />
              </div>

              {/* Submitted Offers List */}
              <div className="space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5">
                  <HandCoins className="w-3.5 h-3.5 text-[#00B53F]" />
                  Seller Offers
                </h3>

                {!currentUserUid ? (
                  <div className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-center space-y-2">
                    <p className="text-xs text-zinc-600 dark:text-zinc-400">
                      Sign in to view seller offers or submit your own offer.
                    </p>
                    <button
                      type="button"
                      onClick={onOpenAuth}
                      className="px-4 py-1.5 rounded-lg bg-[#00B53F] text-white text-xs font-bold cursor-pointer"
                    >
                      Sign In
                    </button>
                  </div>
                ) : loadingOffers ? (
                  <div className="py-6 text-center text-xs text-zinc-500">
                    Loading offers...
                  </div>
                ) : offers.length === 0 ? (
                  <div className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-center text-xs text-zinc-500 dark:text-zinc-400">
                    No seller offers yet.
                    {!isOwner && ' Be the first to reply with your price!'}
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {offers.map((offer) => {
                      const sellerWa = extractPhoneDigits(
                        offer.sellerWhatsapp || offer.sellerPhone || ''
                      );
                      const sellerWaUrl =
                        sellerWa.length >= 9
                          ? `https://wa.me/${sellerWa}?text=${encodeURIComponent(
                              `Hi ${offer.sellerName}, I received your offer of ${formatUGX(
                                offer.price
                              )} for my request "${request.title}" on Ozara Express.`
                            )}`
                          : undefined;

                      return (
                        <div
                          key={offer.id}
                          className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 flex gap-3"
                        >
                          {offer.photoUrl && (
                            <img
                              src={offer.photoUrl}
                              alt={offer.sellerName}
                              className="w-16 h-16 rounded-xl object-cover shrink-0 border border-zinc-200 dark:border-zinc-700"
                            />
                          )}
                          <div className="flex-1 min-w-0 space-y-1">
                            <div className="flex items-start justify-between gap-2">
                              <span className="text-xs font-bold text-zinc-900 dark:text-white truncate">
                                {offer.sellerName}
                              </span>
                              <span className="font-mono tabular-nums text-xs font-bold text-[#00B53F] shrink-0">
                                {formatUGX(offer.price)}
                              </span>
                            </div>
                            <div className="text-[11px] font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
                              Delivery: {formatUGX(offer.deliveryFee)} • Total:{' '}
                              <span className="font-bold text-zinc-800 dark:text-zinc-200">
                                {formatUGX(offer.price + offer.deliveryFee)}
                              </span>
                            </div>
                            {offer.note && (
                              <p className="text-xs text-zinc-600 dark:text-zinc-300">
                                {offer.note}
                              </p>
                            )}
                            {sellerWaUrl && (
                              <div className="pt-1">
                                <a
                                  href={sellerWaUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#00B53F] text-white text-[11px] font-bold hover:bg-[#009b35] transition"
                                >
                                  <MessageCircle className="w-3 h-3" />
                                  WhatsApp Seller
                                </a>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
