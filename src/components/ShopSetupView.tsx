import React, { useRef, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  Check,
  Image as ImageIcon,
  Palette,
  Store,
  Trash2,
  MapPin,
  BadgeCheck,
  Coins,
  Globe,
  AlertCircle,
} from 'lucide-react';
import { CategoryId, ShopProfile, ShopThemeColor, UserProfilePrefs } from '../types';
import { CATEGORY_LIST } from '../data/categories';
import { getCitiesForCountry } from '../data/locations';
import {
  EXTRA_SHOP_COIN_COST,
  SHOP_THEME_LIST,
  compressShopImage,
  getShopTheme,
  isReservedShopHandle,
  sanitizeShopHandle,
} from '../data/shopThemes';
import { normalizePhoneInput } from '../utils/phone';

interface ShopSetupViewProps {
  existingShop: ShopProfile | null;
  myShopsCount?: number;
  coinsBalance?: number;
  extraShopCost?: number;
  userUid: string | null;
  profilePrefs: UserProfilePrefs;
  detectedCountry: string;
  onBack: () => void;
  onSaveShop: (payload: Omit<ShopProfile, 'id' | 'ownerId' | 'isVerified' | 'followersCount' | 'likesCount' | 'ratingSum' | 'ratingCount' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onOpenAuth: () => void;
  onOpenCoins?: () => void;
}

export const ShopSetupView: React.FC<ShopSetupViewProps> = ({
  existingShop,
  myShopsCount = 0,
  coinsBalance = 0,
  extraShopCost = EXTRA_SHOP_COIN_COST,
  userUid,
  profilePrefs,
  detectedCountry,
  onBack,
  onSaveShop,
  onOpenAuth,
  onOpenCoins,
}) => {
  const isCreatingExtraShop = !existingShop && myShopsCount >= 1;
  const hasEnoughCoins = coinsBalance >= extraShopCost;
  const defaultCountry = existingShop?.country || profilePrefs.country || detectedCountry || 'Uganda';
  const defaultCity = existingShop?.city || profilePrefs.district || 'Kampala';

  const [name, setName] = useState(
    existingShop?.name || (isCreatingExtraShop ? '' : profilePrefs.displayName || '')
  );
  const [handle, setHandle] = useState(
    existingShop?.handle || (isCreatingExtraShop ? '' : sanitizeShopHandle(profilePrefs.displayName || ''))
  );
  const [handleTouched, setHandleTouched] = useState(Boolean(existingShop?.handle));
  const [bio, setBio] = useState(existingShop?.bio || '');
  const [category, setCategory] = useState<CategoryId | 'general'>(
    existingShop?.category || 'general'
  );
  const [city, setCity] = useState(defaultCity);
  const [phone, setPhone] = useState(existingShop?.phone || profilePrefs.phone || '');
  const [whatsapp, setWhatsapp] = useState(existingShop?.whatsapp || profilePrefs.whatsapp || '');
  const [themeColor, setThemeColor] = useState<ShopThemeColor>(
    existingShop?.themeColor || (isCreatingExtraShop ? 'emerald' : 'blue')
  );
  const [avatarUrl, setAvatarUrl] = useState(
    existingShop?.avatarUrl || (isCreatingExtraShop ? '' : profilePrefs.avatarUrl || '')
  );
  const [bannerUrl, setBannerUrl] = useState(existingShop?.bannerUrl || '');
  const [avatarPreviewUrl, setAvatarPreviewUrl] = useState('');
  const [bannerPreviewUrl, setBannerPreviewUrl] = useState('');
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [uploadingBanner, setUploadingBanner] = useState(false);
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const avatarInputRef = useRef<HTMLInputElement>(null);
  const bannerInputRef = useRef<HTMLInputElement>(null);

  const activeTheme = getShopTheme(themeColor);
  const cities = getCitiesForCountry(defaultCountry);

  const handleNameChange = (val: string) => {
    setName(val);
    if (!handleTouched) {
      setHandle(sanitizeShopHandle(val));
    }
  };

  const handlePickAvatar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (avatarPreviewUrl) URL.revokeObjectURL(avatarPreviewUrl);
    const localPreview = URL.createObjectURL(file);
    setAvatarPreviewUrl(localPreview);
    setUploadingAvatar(true);
    setError('');
    try {
      const compressed = await compressShopImage(file, 360, 360, 0.78);
      setAvatarUrl(compressed);
      setError('');
    } catch {
      setAvatarPreviewUrl('');
      URL.revokeObjectURL(localPreview);
      setError('Could not load profile picture. Try a different image.');
    } finally {
      setUploadingAvatar(false);
      e.target.value = '';
    }
  };

  const handlePickBanner = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (bannerPreviewUrl) URL.revokeObjectURL(bannerPreviewUrl);
    const localPreview = URL.createObjectURL(file);
    setBannerPreviewUrl(localPreview);
    setUploadingBanner(true);
    setError('');
    try {
      const compressed = await compressShopImage(file, 960, 360, 0.74);
      setBannerUrl(compressed);
      setError('');
    } catch {
      setBannerPreviewUrl('');
      URL.revokeObjectURL(localPreview);
      setError('Could not load cover banner. Try a different image.');
    } finally {
      setUploadingBanner(false);
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userUid) {
      onOpenAuth();
      return;
    }
    setError('');

    const cleanName = name.trim();
    const cleanHandle = sanitizeShopHandle(handle || cleanName);

    if (cleanName.length < 2) {
      setError('Enter a shop name (at least 2 characters).');
      return;
    }
    if (cleanHandle.length < 2) {
      setError('Enter a valid shop link name using letters or numbers.');
      return;
    }
    if (isReservedShopHandle(cleanHandle)) {
      setError(`"${cleanHandle}" is reserved by Ozara Express. Please pick a different shop link name.`);
      return;
    }
    if (isCreatingExtraShop && !hasEnoughCoins) {
      setError(`You need ${extraShopCost.toLocaleString()} Ozara Coins to open an extra shop (current balance: ${coinsBalance.toLocaleString()} OZC).`);
      return;
    }

    setIsSaving(true);
    try {
      await onSaveShop({
        name: cleanName.slice(0, 80),
        handle: cleanHandle,
        bio: bio.trim().slice(0, 400),
        category,
        city: city.trim() || 'Kampala',
        country: defaultCountry,
        phone: normalizePhoneInput(phone).slice(0, 40),
        whatsapp: normalizePhoneInput(whatsapp).slice(0, 40),
        avatarUrl,
        bannerUrl,
        themeColor,
      });
    } catch (err: any) {
      setError(err?.message || 'Could not save your shop. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-3 sm:px-6 py-5 sm:py-8 space-y-5 animate-fade-in">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-zinc-700 dark:text-zinc-200 hover:text-[#0F6FFF] transition cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back</span>
        </button>
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0F6FFF]">
          <Store className="w-4 h-4" />
          <span>
            {existingShop
              ? 'Edit Shop'
              : isCreatingExtraShop
              ? `Open Extra Shop (${extraShopCost.toLocaleString()} OZC)`
              : 'Open Your Free Shop'}
          </span>
        </span>
      </div>

      {/* Shop Plan / Coins Banner */}
      {!existingShop && (
        <div
          className={`rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            isCreatingExtraShop
              ? hasEnoughCoins
                ? 'bg-emerald-50 dark:bg-emerald-950/35 border-emerald-200 dark:border-emerald-800/70'
                : 'bg-amber-50 dark:bg-amber-950/35 border-amber-200 dark:border-amber-800/70'
              : 'bg-blue-50 dark:bg-blue-950/35 border-blue-200 dark:border-blue-800/70'
          }`}
        >
          <div className="flex items-start gap-3">
            <span
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                isCreatingExtraShop
                  ? hasEnoughCoins
                    ? 'bg-[#00B53F] text-white'
                    : 'bg-amber-500 text-white'
                  : 'bg-[#0F6FFF] text-white'
              }`}
            >
              {isCreatingExtraShop ? <Coins className="w-4 h-4" /> : <Store className="w-4 h-4" />}
            </span>
            <div className="space-y-0.5">
              <div className="text-xs sm:text-sm font-bold text-zinc-950 dark:text-white">
                {isCreatingExtraShop
                  ? `Additional Shop: ${extraShopCost.toLocaleString()} Ozara Coins`
                  : 'Your first shop is 100% Free'}
              </div>
              <p className="text-[11px] sm:text-xs text-zinc-600 dark:text-zinc-300">
                {isCreatingExtraShop ? (
                  <>
                    You already have {myShopsCount} shop{myShopsCount === 1 ? '' : 's'}. Your balance:{' '}
                    <strong className="font-mono">{coinsBalance.toLocaleString()} OZC</strong>.{' '}
                    {hasEnoughCoins
                      ? `${extraShopCost.toLocaleString()} OZC will be deducted when you launch.`
                      : `Need ${(extraShopCost - coinsBalance).toLocaleString()} more OZC.`}
                  </>
                ) : (
                  'You get your own direct website link to share on WhatsApp & TikTok, and your products also stay live on the Home page.'
                )}
              </p>
            </div>
          </div>

          {isCreatingExtraShop && !hasEnoughCoins && onOpenCoins && (
            <button
              type="button"
              onClick={onOpenCoins}
              className="self-start sm:self-center shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold transition cursor-pointer"
            >
              <Coins className="w-3.5 h-3.5" />
              <span>Earn Coins</span>
            </button>
          )}
        </div>
      )}

      {/* Live Preview Card */}
      <div className="bg-white dark:bg-zinc-900 rounded-3xl border border-zinc-200/80 dark:border-zinc-800 overflow-hidden shadow-sm">
        <div className={`relative h-28 sm:h-36 bg-gradient-to-r ${activeTheme.gradientClass} overflow-hidden`}>
          {(bannerUrl || bannerPreviewUrl) && (
            <img
              src={bannerUrl || bannerPreviewUrl}
              alt="Shop banner preview"
              referrerPolicy="no-referrer"
              onError={(e) => {
                if (bannerPreviewUrl && e.currentTarget.src !== bannerPreviewUrl) {
                  e.currentTarget.src = bannerPreviewUrl;
                }
              }}
              className="w-full h-full object-cover"
            />
          )}
          {uploadingBanner && (
            <div className="absolute inset-0 bg-black/40 ozara-shimmer" />
          )}
          <div className="absolute top-3 right-3 flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => bannerInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-zinc-950/60 hover:bg-zinc-950/80 text-white text-[11px] font-semibold backdrop-blur-xs transition cursor-pointer"
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span>{bannerUrl ? 'Change Cover' : 'Add Cover'}</span>
            </button>
            {(bannerUrl || bannerPreviewUrl) && (
              <button
                type="button"
                onClick={() => {
                  setBannerUrl('');
                  if (bannerPreviewUrl) {
                    URL.revokeObjectURL(bannerPreviewUrl);
                    setBannerPreviewUrl('');
                  }
                }}
                className="p-1.5 rounded-full bg-zinc-950/60 hover:bg-red-600 text-white transition cursor-pointer"
                aria-label="Remove cover"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <input
            ref={bannerInputRef}
            type="file"
            accept="image/*"
            onChange={handlePickBanner}
            className="hidden"
          />
        </div>

        <div className="px-5 pb-5">
          <div className="flex items-end gap-4 -mt-10 relative z-10">
            <div className="relative shrink-0">
              <div
                className={`w-20 h-20 sm:w-24 sm:h-24 rounded-2xl border-4 border-white dark:border-zinc-900 shadow-md overflow-hidden bg-gradient-to-br ${activeTheme.gradientClass} text-white flex items-center justify-center font-display font-extrabold text-3xl`}
              >
                {avatarUrl || avatarPreviewUrl ? (
                  <img
                    src={avatarUrl || avatarPreviewUrl}
                    alt="Shop DP preview"
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      if (avatarPreviewUrl && e.currentTarget.src !== avatarPreviewUrl) {
                        e.currentTarget.src = avatarPreviewUrl;
                      }
                    }}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  (name.trim().charAt(0) || 'S').toUpperCase()
                )}
                {uploadingAvatar && (
                  <div className="absolute inset-0 bg-black/40 ozara-shimmer" />
                )}
              </div>
              <button
                type="button"
                onClick={() => avatarInputRef.current?.click()}
                className={`absolute -bottom-1 -right-1 w-8 h-8 rounded-xl ${activeTheme.buttonClass} text-white border-2 border-white dark:border-zinc-900 flex items-center justify-center shadow-sm hover:scale-105 transition cursor-pointer`}
                aria-label="Upload shop profile picture"
              >
                <Camera className="w-4 h-4" />
              </button>
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/*"
                onChange={handlePickAvatar}
                className="hidden"
              />
            </div>

            <div className="min-w-0 flex-1 pb-1">
              <div className="flex items-center gap-1.5 min-w-0">
                <h1 className="font-display text-lg sm:text-xl font-extrabold text-zinc-950 dark:text-white truncate">
                  {name.trim() || 'Your Shop Name'}
                </h1>
                {existingShop?.isVerified && (
                  <BadgeCheck className="w-4 h-4 text-[#0F6FFF] shrink-0" />
                )}
              </div>
              <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400 truncate">
                <span className={`font-semibold ${activeTheme.textClass}`}>
                  @{sanitizeShopHandle(handle || name) || 'your_shop'}
                </span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-0.5">
                  <MapPin className="w-3 h-3" />
                  {city || 'Kampala'}
                </span>
              </div>
            </div>
          </div>
          {avatarUrl && (
            <button
              type="button"
              onClick={() => setAvatarUrl('')}
              className="mt-2 text-[11px] font-semibold text-red-500 hover:underline cursor-pointer"
            >
              Remove DP photo
            </button>
          )}
        </div>
      </div>

      {/* Form Card */}
      <form
        onSubmit={handleSubmit}
        className="bg-white dark:bg-zinc-900 rounded-3xl border border-zinc-200/80 dark:border-zinc-800 p-5 sm:p-6 space-y-5 shadow-xs"
      >
        {error && (
          <div className="bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 text-xs font-medium px-4 py-3 rounded-xl">
            {error}
          </div>
        )}

        {/* Theme Color Picker */}
        <div className="space-y-2.5">
          <label className="inline-flex items-center gap-1.5 text-xs font-bold text-zinc-800 dark:text-zinc-200">
            <Palette className="w-4 h-4 text-[#0F6FFF]" />
            <span>Shop Brand Color</span>
          </label>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
            {SHOP_THEME_LIST.map((preset) => {
              const selected = themeColor === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setThemeColor(preset.id)}
                  className={`flex flex-col items-center gap-1.5 p-2.5 rounded-2xl border transition cursor-pointer ${
                    selected
                      ? `${preset.borderClass} ${preset.tintBgClass} ring-2 ${preset.ringClass}/25`
                      : 'border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700'
                  }`}
                >
                  <span
                    className={`w-8 h-8 rounded-full bg-gradient-to-br ${preset.gradientClass} flex items-center justify-center shadow-xs`}
                  >
                    {selected && <Check className="w-4 h-4 text-white stroke-[3]" />}
                  </span>
                  <span className="text-[11px] font-semibold text-zinc-700 dark:text-zinc-300 whitespace-nowrap">
                    {preset.label.split(' ')[1] || preset.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
              Shop Name *
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => handleNameChange(e.target.value)}
              maxLength={80}
              required
              placeholder="e.g. Kampala Gadget Hub"
              className="w-full px-3.5 py-2.5 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-sm text-zinc-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0F6FFF]/20 focus:border-[#0F6FFF] transition"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
              Shop Website Link *
            </label>
            <div className="flex items-center bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl focus-within:ring-2 focus-within:ring-[#0F6FFF]/20 focus-within:border-[#0F6FFF] transition overflow-hidden">
              <span className="pl-3 text-xs font-semibold text-zinc-400 whitespace-nowrap select-none">
                ozaraexpress.online/
              </span>
              <input
                type="text"
                value={handle}
                onChange={(e) => {
                  setHandleTouched(true);
                  setHandle(sanitizeShopHandle(e.target.value));
                }}
                maxLength={40}
                required
                placeholder="yourshopname"
                className="w-full px-1 py-2.5 bg-transparent text-sm text-zinc-950 dark:text-white focus:outline-none"
              />
            </div>
            <div className="mt-1.5 flex items-center gap-1.5 text-[11px]">
              {handle && isReservedShopHandle(sanitizeShopHandle(handle)) ? (
                <>
                  <AlertCircle className="w-3.5 h-3.5 text-red-500 shrink-0" />
                  <span className="text-red-600 dark:text-red-400 font-medium">
                    This link name is reserved. Choose another name.
                  </span>
                </>
              ) : (
                <>
                  <Globe className="w-3.5 h-3.5 text-[#00B53F] shrink-0" />
                  <span className="text-zinc-500 dark:text-zinc-400 truncate">
                    Share on WhatsApp &amp; TikTok:{' '}
                    <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                      ozaraexpress.online/{sanitizeShopHandle(handle || name) || 'yourshopname'}
                    </span>
                  </span>
                </>
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
              Main Category
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as CategoryId | 'general')}
              className="w-full px-3.5 py-2.5 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-sm text-zinc-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0F6FFF]/20 focus:border-[#0F6FFF] transition"
            >
              <option value="general">General Store</option>
              {CATEGORY_LIST.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
              City / Area
            </label>
            <select
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-sm text-zinc-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0F6FFF]/20 focus:border-[#0F6FFF] transition"
            >
              {!cities.some((c) => c.name === city) && city && (
                <option value={city}>{city}</option>
              )}
              {cities.map((c) => (
                <option key={c.name} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
              Phone Number
            </label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+256 7XX XXXXXX"
              className="w-full px-3.5 py-2.5 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-sm font-mono text-zinc-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0F6FFF]/20 focus:border-[#0F6FFF] transition"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
              WhatsApp (Optional)
            </label>
            <input
              type="tel"
              value={whatsapp}
              onChange={(e) => setWhatsapp(e.target.value)}
              placeholder="+256 7XX XXXXXX"
              className="w-full px-3.5 py-2.5 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-sm font-mono text-zinc-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0F6FFF]/20 focus:border-[#0F6FFF] transition"
            />
          </div>

          <div className="sm:col-span-2">
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                About Your Shop
              </label>
              <span className="text-[11px] font-mono text-zinc-400">{bio.length}/400</span>
            </div>
            <textarea
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              maxLength={400}
              rows={3}
              placeholder="Tell buyers what you sell, delivery areas, and store hours..."
              className="w-full px-3.5 py-2.5 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-sm text-zinc-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0F6FFF]/20 focus:border-[#0F6FFF] transition resize-none"
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-zinc-100 dark:border-zinc-800">
          <button
            type="button"
            onClick={onBack}
            className="px-4 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSaving || (isCreatingExtraShop && !hasEnoughCoins)}
            className={`${activeTheme.buttonClass} ${activeTheme.buttonHoverClass} text-white px-6 py-2.5 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 shadow-sm transition active:scale-[0.98] disabled:opacity-60 cursor-pointer`}
          >
            {isCreatingExtraShop ? <Coins className="w-4 h-4" /> : <Check className="w-4 h-4" />}
            <span>
              {isSaving
                ? 'Saving...'
                : existingShop
                ? 'Save Changes'
                : isCreatingExtraShop
                ? `Launch Shop (${extraShopCost.toLocaleString()} OZC)`
                : 'Launch Free Shop'}
            </span>
          </button>
        </div>
      </form>
    </div>
  );
};
