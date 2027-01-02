import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, PlusCircle, Upload, Trash2, Lock, CheckCircle2, ImagePlus, AlertCircle, Store } from 'lucide-react';
import { CategoryId, Condition, Listing, ShopProfile, UserProfilePrefs } from '../types';
import { CATEGORY_LIST } from '../data/categories';
import { WORLD_COUNTRIES, getCitiesForCountry, getCityCoords } from '../data/locations';
import { auth } from '../firebase';
import { normalizePhoneInput, validatePhoneNumber } from '../utils/phone';
import { createPostedDateLabel } from '../utils/presence';
import { compressImageFileToBlob, uploadImageToR2 } from '../utils/r2Upload';

interface SellViewProps {
  onBack: () => void;
  onAddListing: (newListing: Listing) => void;
  onOpenAuth: () => void;
  onOpenTerms?: () => void;
  userEmail?: string | null;
  isAdmin?: boolean;
  autoApproveListings?: boolean;
  profilePrefs: UserProfilePrefs;
  detectedCountry: string;
  myShop?: ShopProfile | null;
}

const PRODUCT_AGE_OPTIONS = [
  'Brand New',
  'Under 1 month',
  '1-6 months',
  '6-12 months',
  '1-2 yrs',
  '3-4 yrs',
  '5+ yrs',
];

const EXPERIENCE_OPTIONS = [
  '5+ yrs on Ozara',
  '3-4 yrs on Ozara',
  '1-2 yrs on Ozara',
  'New Member',
];

interface PhotoDraft {
  id: string;
  localPreviewUrl: string;
  remoteUrl?: string;
  uploading: boolean;
  error?: string;
  remoteLoadFailed?: boolean;
}

const MAX_LISTING_PHOTOS = 4;
const MAX_BUSINESS_PHOTOS = 2;

async function compressAndUploadProductImage(file: File): Promise<string> {
  const blob = await compressImageFileToBlob(file, 1000, 1000, 0.8);
  return uploadImageToR2(blob, file.name);
}

export const SellView: React.FC<SellViewProps> = ({
  onBack,
  onAddListing,
  onOpenAuth,
  onOpenTerms,
  userEmail,
  isAdmin = false,
  profilePrefs,
  detectedCountry,
  myShop,
}) => {
  const initialCountry =
    myShop?.country && myShop.country !== 'All Countries'
      ? myShop.country
      : detectedCountry && detectedCountry !== 'All Countries'
      ? detectedCountry
      : profilePrefs.country && profilePrefs.country !== 'All Countries'
      ? profilePrefs.country
      : 'Uganda';

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<CategoryId>('phones');
  const [price, setPrice] = useState('');
  const [country, setCountry] = useState(initialCountry);
  const [district, setDistrict] = useState(() => {
    if (myShop?.city) return myShop.city;
    const cities = getCitiesForCountry(initialCountry);
    return cities[0]?.name || profilePrefs.district || 'Kampala';
  });
  const [condition, setCondition] = useState<Condition>('New');
  const [productAge, setProductAge] = useState('Brand New');
  const [isNegotiable, setIsNegotiable] = useState(true);
  const [photos, setPhotos] = useState<PhotoDraft[]>([]);
  const [businessPhotos, setBusinessPhotos] = useState<PhotoDraft[]>([]);
  const activeObjectUrlsRef = useRef<Set<string>>(new Set());
  const [description, setDescription] = useState('');
  const [sellerName, setSellerName] = useState(
    myShop?.name || profilePrefs.displayName || (userEmail ? userEmail.split('@')[0] : 'Ozara Seller')
  );
  const [sellerPhone, setSellerPhone] = useState(myShop?.phone || profilePrefs.phone || '');
  const [sellerWhatsapp, setSellerWhatsapp] = useState(myShop?.whatsapp || profilePrefs.whatsapp || '');
  const [sellerExperience, setSellerExperience] = useState(
    profilePrefs.experience || '5+ yrs on Ozara'
  );
  const [formError, setFormError] = useState('');

  const uploadingImages =
    photos.some((p) => p.uploading) || businessPhotos.some((p) => p.uploading);

  useEffect(() => {
    const urls = activeObjectUrlsRef.current;
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
      urls.clear();
    };
  }, []);

  React.useEffect(() => {
    setSellerName((prev) => myShop?.name || profilePrefs.displayName || prev || (userEmail ? userEmail.split('@')[0] : 'Ozara Seller'));
    setSellerPhone((prev) => myShop?.phone || profilePrefs.phone || prev);
    setSellerWhatsapp((prev) => myShop?.whatsapp || profilePrefs.whatsapp || prev);
    setSellerExperience(profilePrefs.experience || '5+ yrs on Ozara');
  }, [profilePrefs, userEmail, myShop]);

  const availableCities = getCitiesForCountry(country);

  const handleCountryChange = (nextCountry: string) => {
    setCountry(nextCountry);
    const nextCities = getCitiesForCountry(nextCountry);
    if (nextCities.length > 0) {
      setDistrict(nextCities[0].name);
    }
  };

  const handleConditionChange = (val: Condition) => {
    setCondition(val);
    if (val === 'New') {
      setProductAge('Brand New');
    } else if (productAge === 'Brand New') {
      setProductAge('1-2 yrs');
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const remainingSlots = MAX_LISTING_PHOTOS - photos.length;
    if (remainingSlots <= 0) {
      setFormError(`You can attach up to ${MAX_LISTING_PHOTOS} photos per ad.`);
      e.target.value = '';
      return;
    }

    const selected = Array.from(files)
      .filter((f) => f.type.startsWith('image/') || /\.(jpe?g|png|webp|gif|heic|heif|avif)$/i.test(f.name))
      .slice(0, remainingSlots);

    if (selected.length === 0) {
      setFormError('Please select valid image files (JPG, PNG, or WebP).');
      e.target.value = '';
      return;
    }

    setFormError('');

    const newDrafts: Array<{ draft: PhotoDraft; file: File }> = selected.map((file, i) => {
      const localPreviewUrl = URL.createObjectURL(file);
      activeObjectUrlsRef.current.add(localPreviewUrl);
      return {
        file,
        draft: {
          id: `photo_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 6)}`,
          localPreviewUrl,
          uploading: true,
        },
      };
    });

    setPhotos((prev) => [...prev, ...newDrafts.map((item) => item.draft)].slice(0, MAX_LISTING_PHOTOS));
    e.target.value = '';

    await Promise.all(
      newDrafts.map(async ({ draft, file }) => {
        try {
          const uploadedUrl = await compressAndUploadProductImage(file);
          setPhotos((prev) =>
            prev.map((p) =>
              p.id === draft.id ? { ...p, remoteUrl: uploadedUrl, uploading: false, error: undefined } : p
            )
          );
        } catch (err) {
          const msg =
            err instanceof Error ? err.message : 'Could not upload photo. Please remove and try again.';
          setPhotos((prev) =>
            prev.map((p) => (p.id === draft.id ? { ...p, uploading: false, error: msg } : p))
          );
          setFormError(msg);
        }
      })
    );
  };

  const removeImage = (id: string) => {
    setPhotos((prev) => {
      const target = prev.find((p) => p.id === id);
      if (target?.localPreviewUrl && activeObjectUrlsRef.current.has(target.localPreviewUrl)) {
        URL.revokeObjectURL(target.localPreviewUrl);
        activeObjectUrlsRef.current.delete(target.localPreviewUrl);
      }
      return prev.filter((p) => p.id !== id);
    });
  };

  const handleBusinessImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const remainingSlots = MAX_BUSINESS_PHOTOS - businessPhotos.length;
    if (remainingSlots <= 0) {
      setFormError(`You can add up to ${MAX_BUSINESS_PHOTOS} optional business pictures per ad.`);
      e.target.value = '';
      return;
    }

    const selected = Array.from(files)
      .filter((f) => f.type.startsWith('image/') || /\.(jpe?g|png|webp|gif|heic|heif|avif)$/i.test(f.name))
      .slice(0, remainingSlots);

    if (selected.length === 0) {
      setFormError('Please select valid image files (JPG, PNG, or WebP).');
      e.target.value = '';
      return;
    }

    setFormError('');

    const newDrafts: Array<{ draft: PhotoDraft; file: File }> = selected.map((file, i) => {
      const localPreviewUrl = URL.createObjectURL(file);
      activeObjectUrlsRef.current.add(localPreviewUrl);
      return {
        file,
        draft: {
          id: `biz_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 6)}`,
          localPreviewUrl,
          uploading: true,
        },
      };
    });

    setBusinessPhotos((prev) =>
      [...prev, ...newDrafts.map((item) => item.draft)].slice(0, MAX_BUSINESS_PHOTOS)
    );
    e.target.value = '';

    await Promise.all(
      newDrafts.map(async ({ draft, file }) => {
        try {
          const uploadedUrl = await compressAndUploadProductImage(file);
          setBusinessPhotos((prev) =>
            prev.map((p) =>
              p.id === draft.id ? { ...p, remoteUrl: uploadedUrl, uploading: false, error: undefined } : p
            )
          );
        } catch (err) {
          const msg =
            err instanceof Error
              ? err.message
              : 'Could not upload business picture. You can remove it or retry.';
          setBusinessPhotos((prev) =>
            prev.map((p) => (p.id === draft.id ? { ...p, uploading: false, error: msg } : p))
          );
        }
      })
    );
  };

  const removeBusinessImage = (id: string) => {
    setBusinessPhotos((prev) => {
      const target = prev.find((p) => p.id === id);
      if (target?.localPreviewUrl && activeObjectUrlsRef.current.has(target.localPreviewUrl)) {
        URL.revokeObjectURL(target.localPreviewUrl);
        activeObjectUrlsRef.current.delete(target.localPreviewUrl);
      }
      return prev.filter((p) => p.id !== id);
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth.currentUser) {
      setFormError('Please sign in or create an account before posting an ad.');
      onOpenAuth();
      return;
    }
    if (!title.trim() || !price || !description.trim()) {
      setFormError('Please fill in all required fields.');
      return;
    }
    if (uploadingImages) {
      setFormError('Please wait for your photos to finish uploading.');
      return;
    }
    const failedPhoto = photos.find((p) => p.error || !p.remoteUrl);
    if (failedPhoto) {
      setFormError(failedPhoto.error || 'One of your photos failed to upload. Please remove it and try again.');
      return;
    }
    const failedBizPhoto = businessPhotos.find((p) => p.error);
    if (failedBizPhoto) {
      setFormError('One optional business picture failed to upload. Remove it or upload another.');
      return;
    }
    const uploadedImageUrls = photos
      .map((p) => p.remoteUrl)
      .filter((u): u is string => Boolean(u && u.startsWith('http')));
    if (uploadedImageUrls.length === 0) {
      setFormError('Please add at least 1 clear photo of your item.');
      return;
    }
    const uploadedBusinessUrls = businessPhotos
      .map((p) => p.remoteUrl)
      .filter((u): u is string => Boolean(u && u.startsWith('http')));

    const phoneErr = validatePhoneNumber(sellerPhone, true);
    if (phoneErr) {
      setFormError(phoneErr);
      return;
    }
    const altErr = validatePhoneNumber(sellerWhatsapp, false);
    if (altErr) {
      setFormError(`Alternate number: ${altErr}`);
      return;
    }

    const effectiveCountry = isAdmin ? country : initialCountry;
    const coords = getCityCoords(effectiveCountry, district);

    const newListing: Listing = {
      id: 'custom-' + Date.now(),
      title: title.trim().slice(0, 150),
      category,
      price: Number(price),
      country: effectiveCountry,
      district,
      latitude: coords?.lat,
      longitude: coords?.lng,
      condition,
      productAge,
      isNegotiable,
      status: 'active',
      imageUrl: uploadedImageUrls[0],
      additionalImages: [...uploadedImageUrls.slice(1), ...uploadedBusinessUrls],
      description: description.trim().slice(0, 1000),
      isTopAd: false,
      createdAt: createPostedDateLabel(),
      sellerLastSeen: Date.now(),
      seller: {
        name: sellerName.trim() || 'Ozara Seller',
        phone: normalizePhoneInput(sellerPhone),
        whatsapp: sellerWhatsapp.trim() ? normalizePhoneInput(sellerWhatsapp) : undefined,
        joinedDate: sellerExperience,
        experience: sellerExperience,
        isVerified: true,
        rating: 5.0,
        responseRate: 'Within 5 mins',
      },
      views: 1,
      ownerId: auth.currentUser.uid,
    };

    onAddListing(newListing);
  };

  if (!auth.currentUser && !userEmail) {
    return (
      <div className="max-w-lg mx-auto px-4 py-10 animate-fade-in">
        <div className="mb-4">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 text-sm font-bold text-gray-700 dark:text-gray-200 hover:text-[#00B53F] transition"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Marketplace</span>
          </button>
        </div>

        <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 p-8 text-center shadow-2xs">
          <div className="w-14 h-14 rounded-2xl bg-emerald-50 dark:bg-emerald-950 text-[#00B53F] flex items-center justify-center mx-auto mb-4">
            <Lock className="w-7 h-7" />
          </div>
          <h1 className="text-lg font-bold text-gray-900 dark:text-white mb-2">
            Account Required to Post Ads
          </h1>
          <p className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed mb-6">
            To keep Ozara Express safe and verified, you must sign in or create a free account before posting items for sale.
          </p>
          <button
            type="button"
            onClick={onOpenAuth}
            className="bg-[#00B53F] hover:bg-[#009b35] text-white px-5 py-2.5 rounded-xl text-xs font-bold transition shadow-xs"
          >
            Sign In / Create Account
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-7 animate-fade-in space-y-4">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-zinc-700 dark:text-zinc-200 hover:text-[#00B53F] transition cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back</span>
        </button>
      </div>

      <div className="bg-white dark:bg-zinc-900 rounded-2xl overflow-hidden shadow-xs border border-zinc-200 dark:border-zinc-800">
        <div className="px-4 sm:px-6 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center gap-2.5 bg-zinc-50/70 dark:bg-zinc-950/60">
          <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-[#00B53F] flex items-center justify-center shrink-0">
            <PlusCircle className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-display text-base sm:text-lg font-bold text-zinc-950 dark:text-white leading-tight">
              Post an Ad
            </h1>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Reach local buyers on Ozara Express
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-6">
          {formError && (
            <div className="bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-xs p-3 rounded-xl">
              {formError}
            </div>
          )}

          {/* Section 1: Item Details */}
          <div className="space-y-4">
            <h2 className="font-display text-sm font-bold text-zinc-950 dark:text-white">
              1. Item details
            </h2>

            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                Item title *
              </label>
              <input
                type="text"
                required
                maxLength={150}
                placeholder="e.g. iPhone 14 Pro Max 256GB - Deep Purple"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-sm text-zinc-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00B53F]/25 focus:border-[#00B53F] transition"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Category *
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as CategoryId)}
                  className="w-full px-3.5 py-2.5 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-sm text-zinc-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00B53F]/25 focus:border-[#00B53F] transition"
                >
                  {CATEGORY_LIST.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Price (UGX) *
                </label>
                <input
                  type="number"
                  required
                  min={0}
                  placeholder="e.g. 2500000"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-sm font-mono text-zinc-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00B53F]/25 focus:border-[#00B53F] transition"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {isAdmin && (
                <div>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                    Country *
                  </label>
                  <select
                    value={country}
                    onChange={(e) => handleCountryChange(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-sm text-zinc-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00B53F]/25 focus:border-[#00B53F] transition"
                  >
                    {WORLD_COUNTRIES.map((c) => (
                      <option key={c.code} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                  City / district *
                </label>
                {availableCities.length > 0 ? (
                  <select
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-sm text-zinc-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00B53F]/25 focus:border-[#00B53F] transition"
                  >
                    {availableCities.map((city) => (
                      <option key={city.name} value={city.name}>
                        {city.name}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    placeholder="Enter city..."
                    className="w-full px-3.5 py-2.5 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-sm text-zinc-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00B53F]/25 focus:border-[#00B53F] transition"
                  />
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Condition *
                </label>
                <select
                  value={condition}
                  onChange={(e) => handleConditionChange(e.target.value as Condition)}
                  className="w-full px-3.5 py-2.5 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-sm text-zinc-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00B53F]/25 focus:border-[#00B53F] transition"
                >
                  <option value="New">Brand New</option>
                  <option value="Used">Used / Second Hand</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Time used
                </label>
                <select
                  value={productAge}
                  onChange={(e) => setProductAge(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-sm text-zinc-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00B53F]/25 focus:border-[#00B53F] transition"
                >
                  {PRODUCT_AGE_OPTIONS.map((age) => (
                    <option key={age} value={age}>
                      {age}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <label className="inline-flex items-center gap-2 cursor-pointer text-xs font-medium text-zinc-700 dark:text-zinc-300 pt-0.5">
              <input
                type="checkbox"
                checked={isNegotiable}
                onChange={(e) => setIsNegotiable(e.target.checked)}
                className="w-4 h-4 accent-[#00B53F] rounded"
              />
              <span>Price is negotiable</span>
            </label>
          </div>

          {/* Section 2: Photos & Description */}
          <div className="space-y-4 pt-5 border-t border-zinc-100 dark:border-zinc-800">
            <h2 className="font-display text-sm font-bold text-zinc-950 dark:text-white">
              2. Photos &amp; description
            </h2>

            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Photos from gallery (up to {MAX_LISTING_PHOTOS}) *
                </label>
                <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                  {photos.length}/{MAX_LISTING_PHOTOS} selected
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                {photos.map((photo, idx) => {
                  const previewSrc =
                    photo.remoteUrl && !photo.remoteLoadFailed
                      ? photo.remoteUrl
                      : photo.localPreviewUrl;
                  return (
                    <div
                      key={photo.id}
                      className={`relative w-20 h-20 rounded-xl overflow-hidden bg-zinc-100 dark:bg-zinc-800 border shrink-0 ${
                        photo.error
                          ? 'border-red-500 dark:border-red-500'
                          : 'border-zinc-300 dark:border-zinc-700'
                      }`}
                    >
                      <img
                        src={previewSrc}
                        alt={`Product photo ${idx + 1}`}
                        referrerPolicy="no-referrer"
                        onError={() => {
                          if (photo.remoteUrl && !photo.remoteLoadFailed) {
                            setPhotos((prev) =>
                              prev.map((p) =>
                                p.id === photo.id ? { ...p, remoteLoadFailed: true } : p
                              )
                            );
                          }
                        }}
                        className="w-full h-full object-cover"
                      />

                      {photo.uploading && (
                        <div className="absolute inset-0 bg-black/45 backdrop-blur-[1px] flex flex-col items-center justify-center px-1 text-center">
                          <div className="w-10 h-1.5 rounded-full overflow-hidden bg-white/30">
                            <div className="w-full h-full ozara-shimmer" />
                          </div>
                          <span className="mt-1 text-[10px] font-bold text-white">Saving</span>
                        </div>
                      )}

                      {photo.error && (
                        <div
                          className="absolute inset-x-0 bottom-0 bg-red-600/90 text-white text-[10px] font-semibold py-0.5 px-1 flex items-center justify-center gap-1"
                          title={photo.error}
                        >
                          <AlertCircle className="w-3 h-3 shrink-0" />
                          <span>Retry</span>
                        </div>
                      )}

                      {idx === 0 && !photo.error && (
                        <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-black/65 text-[9px] font-bold text-white">
                          Cover
                        </span>
                      )}

                      <button
                        type="button"
                        onClick={() => removeImage(photo.id)}
                        className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/75 text-white flex items-center justify-center hover:bg-red-600 transition cursor-pointer"
                        title="Remove photo"
                        aria-label={`Remove photo ${idx + 1}`}
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  );
                })}

                {photos.length < MAX_LISTING_PHOTOS && (
                  <label
                    className={`flex-1 min-w-[160px] h-20 border-2 border-dashed border-zinc-300 dark:border-zinc-700 hover:border-[#00B53F] rounded-xl px-4 flex flex-col items-center justify-center transition text-center ${
                      uploadingImages
                        ? 'ozara-shimmer'
                        : 'bg-zinc-50 dark:bg-zinc-950/60 cursor-pointer'
                    }`}
                  >
                    {photos.length === 0 ? (
                      <ImagePlus className="w-5 h-5 text-[#00B53F] mb-1" />
                    ) : (
                      <Upload className={`w-5 h-5 text-[#00B53F] mb-1 ${uploadingImages ? 'animate-pulse' : ''}`} />
                    )}
                    <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                      {uploadingImages
                        ? 'Uploading photos...'
                        : photos.length === 0
                        ? 'Add photos'
                        : 'Add more photos'}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={handleImageUpload}
                      className="hidden"
                    />
                  </label>
                )}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                Description *
              </label>
              <textarea
                required
                rows={4}
                maxLength={1000}
                placeholder="Describe features, condition, pickup location, warranty..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-sm text-zinc-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00B53F]/25 focus:border-[#00B53F] transition"
              />
            </div>
          </div>

          {/* Section 3: Seller Contact */}
          <div className="space-y-4 pt-5 border-t border-zinc-100 dark:border-zinc-800">
            <h2 className="font-display text-sm font-bold text-zinc-950 dark:text-white">
              3. Seller contact
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Your name or shop
                </label>
                <input
                  type="text"
                  value={sellerName}
                  onChange={(e) => setSellerName(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-sm text-zinc-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00B53F]/25 focus:border-[#00B53F] transition"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Primary phone *
                </label>
                <input
                  type="tel"
                  required
                  placeholder="+256 747 943247"
                  value={sellerPhone}
                  onChange={(e) => setSellerPhone(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-sm font-mono text-zinc-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00B53F]/25 focus:border-[#00B53F] transition"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                  WhatsApp / alternate phone
                </label>
                <input
                  type="tel"
                  placeholder="Optional 2nd number"
                  value={sellerWhatsapp}
                  onChange={(e) => setSellerWhatsapp(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-sm font-mono text-zinc-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00B53F]/25 focus:border-[#00B53F] transition"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Seller experience
                </label>
                <select
                  value={sellerExperience}
                  onChange={(e) => setSellerExperience(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-sm text-zinc-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00B53F]/25 focus:border-[#00B53F] transition"
                >
                  {EXPERIENCE_OPTIONS.map((exp) => (
                    <option key={exp} value={exp}>
                      {exp}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Optional Business / Shop Pictures */}
            <div className="pt-2 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  <Store className="w-3.5 h-3.5 text-[#0F6FFF]" />
                  <span>Business / shop pictures</span>
                  <span className="text-[11px] font-normal text-zinc-400 dark:text-zinc-500">
                    (Optional)
                  </span>
                </label>
                <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                  {businessPhotos.length}/{MAX_BUSINESS_PHOTOS} selected
                </span>
              </div>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Have photos of your shop, showroom, or business place? Add up to {MAX_BUSINESS_PHOTOS} (optional).
              </p>

              <div className="flex flex-wrap items-center gap-3">
                {businessPhotos.map((photo, idx) => {
                  const previewSrc =
                    photo.remoteUrl && !photo.remoteLoadFailed
                      ? photo.remoteUrl
                      : photo.localPreviewUrl;
                  return (
                    <div
                      key={photo.id}
                      className={`relative w-20 h-20 rounded-xl overflow-hidden bg-zinc-100 dark:bg-zinc-800 border shrink-0 ${
                        photo.error
                          ? 'border-red-500'
                          : 'border-zinc-300 dark:border-zinc-700'
                      }`}
                    >
                      <img
                        src={previewSrc}
                        alt={`Business picture ${idx + 1}`}
                        referrerPolicy="no-referrer"
                        onError={() => {
                          if (photo.remoteUrl && !photo.remoteLoadFailed) {
                            setBusinessPhotos((prev) =>
                              prev.map((p) =>
                                p.id === photo.id ? { ...p, remoteLoadFailed: true } : p
                              )
                            );
                          }
                        }}
                        className="w-full h-full object-cover"
                      />

                      {photo.uploading && (
                        <div className="absolute inset-0 bg-black/45 backdrop-blur-[1px] flex flex-col items-center justify-center px-1 text-center">
                          <div className="w-10 h-1.5 rounded-full overflow-hidden bg-white/30">
                            <div className="w-full h-full ozara-shimmer" />
                          </div>
                          <span className="mt-1 text-[10px] font-bold text-white">Saving</span>
                        </div>
                      )}

                      {photo.error && (
                        <div
                          className="absolute inset-x-0 bottom-0 bg-red-600/90 text-white text-[10px] font-semibold py-0.5 px-1 flex items-center justify-center gap-1"
                          title={photo.error}
                        >
                          <AlertCircle className="w-3 h-3 shrink-0" />
                          <span>Error</span>
                        </div>
                      )}

                      <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-black/65 text-[9px] font-bold text-white">
                        Shop
                      </span>

                      <button
                        type="button"
                        onClick={() => removeBusinessImage(photo.id)}
                        className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/75 text-white flex items-center justify-center hover:bg-red-600 transition cursor-pointer"
                        title="Remove business photo"
                        aria-label={`Remove business photo ${idx + 1}`}
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  );
                })}

                {businessPhotos.length < MAX_BUSINESS_PHOTOS && (
                  <label className="flex-1 min-w-[160px] h-20 border-2 border-dashed border-zinc-300 dark:border-zinc-700 hover:border-[#0F6FFF] rounded-xl px-4 flex flex-col items-center justify-center transition text-center bg-zinc-50 dark:bg-zinc-950/60 cursor-pointer">
                    <Store className="w-4 h-4 text-[#0F6FFF] mb-1" />
                    <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                      Add business photo (optional)
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={handleBusinessImageUpload}
                      className="hidden"
                    />
                  </label>
                )}
              </div>
            </div>
          </div>

          <div className="pt-2 space-y-3">
            <div className="flex items-start gap-2.5 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 rounded-xl p-3 text-xs text-emerald-800 dark:text-emerald-200">
              <CheckCircle2 className="w-4 h-4 text-[#00B53F] shrink-0 mt-0.5" />
              <div>
                <span className="font-bold">Instant Publishing:</span> Your product goes live on Ozara Express immediately after you publish — no waiting for review.
              </div>
            </div>

            {onOpenTerms && (
              <p className="text-[11px] text-center text-zinc-500 dark:text-zinc-400">
                By submitting this listing, you agree to the{' '}
                <button
                  type="button"
                  onClick={onOpenTerms}
                  className="text-[#00B53F] font-semibold hover:underline cursor-pointer"
                >
                  Ozara Express Terms &amp; Conditions
                </button>
                .
              </p>
            )}

            <button
              type="submit"
              disabled={uploadingImages}
              className="w-full bg-[#00B53F] hover:bg-[#009b35] disabled:opacity-60 text-white py-3.5 rounded-xl font-bold text-sm shadow-sm transition cursor-pointer"
            >
              {uploadingImages ? 'Uploading photos...' : 'Publish Ad Now'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

