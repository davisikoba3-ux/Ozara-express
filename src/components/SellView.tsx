import React, { useState } from 'react';
import { ArrowLeft, PlusCircle, Upload, Trash2, Lock, Clock, CheckCircle2 } from 'lucide-react';
import { CategoryId, Condition, Listing, ShopProfile, UserProfilePrefs } from '../types';
import { CATEGORY_LIST } from '../data/categories';
import { WORLD_COUNTRIES, getCitiesForCountry, getCityCoords } from '../data/locations';
import { auth } from '../firebase';
import { normalizePhoneInput, validatePhoneNumber } from '../utils/phone';
import { REVIEW_WINDOW_MS } from '../utils/listingStatus';
import { createPostedDateLabel } from '../utils/presence';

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

function compressImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 800;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(reader.result as string);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.76));
      };
      img.onerror = reject;
      img.src = reader.result as string;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export const SellView: React.FC<SellViewProps> = ({
  onBack,
  onAddListing,
  onOpenAuth,
  onOpenTerms,
  userEmail,
  isAdmin = false,
  autoApproveListings = false,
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
  const [images, setImages] = useState<string[]>([
    'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=800&q=80',
  ]);
  const [hasCustomUpload, setHasCustomUpload] = useState(false);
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
    try {
      const selected = Array.from(files).slice(0, 4);
      const compressed = await Promise.all(selected.map((f) => compressImage(f)));
      if (!hasCustomUpload) {
        setImages(compressed);
        setHasCustomUpload(true);
      } else {
        setImages((prev) => [...prev, ...compressed].slice(0, 4));
      }
      setFormError('');
    } catch {
      setFormError('Could not read one of the selected images. Please try another photo.');
    }
  };

  const removeImage = (idx: number) => {
    setImages((prev) => {
      const next = prev.filter((_, i) => i !== idx);
      if (next.length === 0) {
        setHasCustomUpload(false);
        return ['https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=800&q=80'];
      }
      return next;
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
    const goesLiveImmediately = isAdmin || autoApproveListings;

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
      status: goesLiveImmediately ? 'active' : 'pending',
      autoApproveAt: goesLiveImmediately ? undefined : Date.now() + REVIEW_WINDOW_MS,
      imageUrl: images[0],
      additionalImages: images.slice(1),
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
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-2">
                Photos from gallery (up to 4)
              </label>
              <div className="flex flex-wrap items-center gap-3">
                {images.map((img, idx) => (
                  <div
                    key={idx}
                    className="relative w-20 h-20 rounded-xl overflow-hidden bg-zinc-100 dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 shrink-0"
                  >
                    <img src={img} alt="Preview" className="w-full h-full object-cover" />
                    {hasCustomUpload && (
                      <button
                        type="button"
                        onClick={() => removeImage(idx)}
                        className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/70 text-white flex items-center justify-center hover:bg-red-600 transition cursor-pointer"
                        title="Remove photo"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                ))}

                <label className="flex-1 min-w-[160px] h-20 border-2 border-dashed border-zinc-300 dark:border-zinc-700 hover:border-[#00B53F] rounded-xl px-4 flex flex-col items-center justify-center cursor-pointer bg-zinc-50 dark:bg-zinc-950/60 transition text-center">
                  <Upload className="w-5 h-5 text-[#00B53F] mb-1" />
                  <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    Add photos
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handleImageUpload}
                    className="hidden"
                  />
                </label>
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
          </div>

          <div className="pt-2 space-y-3">
            {isAdmin || autoApproveListings ? (
              <div className="flex items-start gap-2.5 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 rounded-xl p-3 text-xs text-emerald-800 dark:text-emerald-200">
                <CheckCircle2 className="w-4 h-4 text-[#00B53F] shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold">Instant Publishing Active:</span> Your product will go live immediately after you submit.
                </div>
              </div>
            ) : (
              <div className="flex items-start gap-2.5 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-xl p-3 text-xs text-amber-800 dark:text-amber-200">
                <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold">Quick review:</span> New listings are reviewed and go live automatically within <strong>2 hours</strong> (or sooner once approved).
                </div>
              </div>
            )}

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
              className="w-full bg-[#00B53F] hover:bg-[#009b35] text-white py-3.5 rounded-xl font-bold text-sm shadow-sm transition cursor-pointer"
            >
              {isAdmin || autoApproveListings ? 'Publish Ad Now' : 'Submit Ad for Confirmation'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

