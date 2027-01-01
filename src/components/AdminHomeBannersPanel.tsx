import React, { useEffect, useRef, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
} from '../firebase';
import {
  Eye,
  EyeOff,
  Image as ImageIcon,
  Link as LinkIcon,
  Loader2,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { uploadImageToR2 } from '../utils/r2Upload';
import { HomeBanner } from '../types';
import { ConfirmDialog } from './ConfirmDialog';

interface AdminHomeBannersPanelProps {
  adminEmail: string;
  onShowToast: (msg: string) => void;
}

const TARGET_WIDTH = 2048;
const TARGET_HEIGHT = 683;
const MAX_DATA_URL_LENGTH = 820000;

/**
 * Center-crops and scales any uploaded photo to an exact 2048x683 (3:1) JPEG,
 * stepping down quality cleanly so it fits safely inside a Firestore document.
 */
function cropAndCompressBannerTo3x1(file: File): Promise<{ dataUrl: string; width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file'));
      img.onload = () => {
        const targetRatio = TARGET_WIDTH / TARGET_HEIGHT;
        const srcRatio = img.width / img.height;

        let sx = 0;
        let sy = 0;
        let sw = img.width;
        let sh = img.height;

        if (srcRatio > targetRatio) {
          sw = img.height * targetRatio;
          sx = (img.width - sw) / 2;
        } else {
          sh = img.width / targetRatio;
          sy = (img.height - sh) / 2;
        }

        const canvas = document.createElement('canvas');
        canvas.width = TARGET_WIDTH;
        canvas.height = TARGET_HEIGHT;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas not supported'));
          return;
        }

        ctx.fillStyle = '#18181b';
        ctx.fillRect(0, 0, TARGET_WIDTH, TARGET_HEIGHT);
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, TARGET_WIDTH, TARGET_HEIGHT);

        let quality = 0.84;
        let dataUrl = canvas.toDataURL('image/jpeg', quality);

        while (dataUrl.length > MAX_DATA_URL_LENGTH && quality > 0.42) {
          quality -= 0.08;
          dataUrl = canvas.toDataURL('image/jpeg', quality);
        }

        if (dataUrl.length > MAX_DATA_URL_LENGTH) {
          // Fallback resize while keeping exact 3:1 aspect ratio
          const fallbackCanvas = document.createElement('canvas');
          fallbackCanvas.width = 1536;
          fallbackCanvas.height = 512;
          const fCtx = fallbackCanvas.getContext('2d');
          if (fCtx) {
            fCtx.drawImage(canvas, 0, 0, 1536, 512);
            dataUrl = fallbackCanvas.toDataURL('image/jpeg', 0.72);
          }
        }

        if (dataUrl.length > 890000) {
          reject(new Error('Image is still too large. Please try a simpler image or link.'));
          return;
        }

        resolve({ dataUrl, width: TARGET_WIDTH, height: TARGET_HEIGHT });
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export const AdminHomeBannersPanel: React.FC<AdminHomeBannersPanelProps> = ({
  adminEmail,
  onShowToast,
}) => {
  const [banners, setBanners] = useState<HomeBanner[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [processingImg, setProcessingImg] = useState(false);
  const [imageUrl, setImageUrl] = useState('');
  const [linkInput, setLinkInput] = useState('');
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [clickUrl, setClickUrl] = useState('');
  const [confirmDelete, setConfirmDelete] = useState<HomeBanner | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const q = query(collection(db, 'home_banners'), limit(20));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<HomeBanner, 'id'>) }))
          .sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || (b.createdAt ?? 0) - (a.createdAt ?? 0));
        setBanners(list);
        setLoading(false);
      },
      (err) => {
        setLoading(false);
        handleFirestoreError(err, OperationType.LIST, 'home_banners');
      }
    );
    return () => unsub();
  }, []);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onShowToast('Please choose a valid image file (JPG, PNG, or WebP).');
      return;
    }
    try {
      setProcessingImg(true);
      const result = await cropAndCompressBannerTo3x1(file);
      const r2Url = await uploadImageToR2(result.dataUrl, file.name);
      setImageUrl(r2Url);
      setLinkInput('');
      onShowToast('Banner uploaded cleanly (2048 × 683 px, 3:1).');
    } catch (err: any) {
      onShowToast(err?.message || 'Could not prepare that image.');
    } finally {
      setProcessingImg(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    const finalImg = imageUrl.trim() || linkInput.trim();
    if (!finalImg) {
      onShowToast('Please upload a banner image or paste an image link first.');
      return;
    }
    if (finalImg.length > 895000) {
      onShowToast('Image size is too large. Please try another photo.');
      return;
    }

    setSaving(true);
    const id = `banner_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const now = Date.now();
    try {
      const payload: Record<string, any> = {
        imageUrl: finalImg,
        active: true,
        order: banners.length,
        postedBy: adminEmail || 'admin',
        createdAt: now,
        updatedAt: now,
      };
      if (title.trim()) payload.title = title.trim().slice(0, 100);
      if (subtitle.trim()) payload.subtitle = subtitle.trim().slice(0, 180);
      if (clickUrl.trim()) payload.linkUrl = clickUrl.trim().slice(0, 300);

      await setDoc(doc(db, 'home_banners', id), payload);
      setImageUrl('');
      setLinkInput('');
      setTitle('');
      setSubtitle('');
      setClickUrl('');
      onShowToast('Banner published live on the Home page!');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `home_banners/${id}`);
      onShowToast('Could not publish banner. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (banner: HomeBanner) => {
    setBusyId(banner.id);
    try {
      await updateDoc(doc(db, 'home_banners', banner.id), {
        active: !banner.active,
        updatedAt: Date.now(),
      });
      onShowToast(banner.active ? 'Banner hidden from Home page.' : 'Banner is now live on Home page.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `home_banners/${banner.id}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDelete) return;
    setBusyId(confirmDelete.id);
    try {
      await deleteDoc(doc(db, 'home_banners', confirmDelete.id));
      setConfirmDelete(null);
      onShowToast('Banner deleted.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `home_banners/${confirmDelete.id}`);
    } finally {
      setBusyId(null);
    }
  };

  const previewSrc = imageUrl.trim() || linkInput.trim();

  return (
    <div className="space-y-6">
      {/* Create / Upload New 2048x683 Banner */}
      <form
        onSubmit={handlePublish}
        className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 space-y-4"
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-bold text-zinc-950 dark:text-white flex items-center gap-2">
              <ImageIcon className="w-4 h-4 text-[#00B53F]" />
              <span>Post Home Page Banner</span>
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              Wide banner size: <strong className="font-mono text-zinc-800 dark:text-zinc-200">2048 × 683 px (3:1)</strong>. Uploaded photos are fitted automatically.
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-[#00B53F] text-[11px] font-bold font-mono">
            3:1 RATIO
          </span>
        </div>

        {/* Live 3:1 Preview Box */}
        <div className="relative w-full aspect-[3/1] rounded-xl overflow-hidden bg-zinc-100 dark:bg-zinc-950 border-2 border-dashed border-zinc-300 dark:border-zinc-700 flex items-center justify-center">
          {previewSrc ? (
            <>
              <img
                src={previewSrc}
                alt="Banner preview"
                className="w-full h-full object-cover object-center"
              />
              {(title.trim() || subtitle.trim()) && (
                <div className="absolute inset-0 bg-gradient-to-r from-zinc-950/65 via-zinc-950/25 to-transparent flex items-end sm:items-center p-4">
                  <div className="space-y-0.5 max-w-md">
                    {title.trim() && (
                      <div className="font-display text-base sm:text-xl font-extrabold text-white leading-tight">
                        {title}
                      </div>
                    )}
                    {subtitle.trim() && (
                      <div className="text-xs text-white/90 leading-snug">{subtitle}</div>
                    )}
                  </div>
                </div>
              )}
              <button
                type="button"
                onClick={() => {
                  setImageUrl('');
                  setLinkInput('');
                }}
                className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-lg bg-zinc-950/75 text-white text-[11px] font-semibold hover:bg-red-600 transition cursor-pointer"
              >
                Clear
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={processingImg}
              className="flex flex-col items-center justify-center gap-2 text-center px-4 cursor-pointer"
            >
              {processingImg ? (
                <Loader2 className="w-6 h-6 text-[#00B53F] animate-spin" />
              ) : (
                <Upload className="w-6 h-6 text-[#00B53F]" />
              )}
              <span className="text-xs font-bold text-zinc-800 dark:text-zinc-200">
                {processingImg ? 'Fitting image to 2048 × 683...' : 'Tap to upload banner image (2048 × 683 px)'}
              </span>
              <span className="text-[11px] text-zinc-500">
                JPG, PNG, or WebP · Displayed at the top of the Home page
              </span>
            </button>
          )}
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          className="hidden"
        />

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={processingImg}
            onClick={() => fileInputRef.current?.click()}
            className="h-9 px-3.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-900 dark:text-zinc-100 text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Choose Image</span>
          </button>

          <div className="flex-1 min-w-[200px] relative">
            <LinkIcon className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="url"
              value={linkInput}
              onChange={(e) => {
                setLinkInput(e.target.value);
                if (e.target.value.trim()) setImageUrl('');
              }}
              placeholder="Or paste an image web link (https://...)"
              className="w-full h-9 pl-8 pr-3 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-950 dark:text-white focus:outline-none focus:border-[#00B53F]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-[11px] font-medium text-zinc-500 mb-1">
              Headline (optional)
            </label>
            <input
              type="text"
              maxLength={100}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Weekend Flash Deals"
              className="w-full h-9 px-3 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-950 dark:text-white focus:outline-none focus:border-[#00B53F]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-zinc-500 mb-1">
              Short Note (optional)
            </label>
            <input
              type="text"
              maxLength={180}
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              placeholder="e.g. Fast delivery across Kampala"
              className="w-full h-9 px-3 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-950 dark:text-white focus:outline-none focus:border-[#00B53F]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-zinc-500 mb-1">
              Tap Link (optional)
            </label>
            <input
              type="text"
              maxLength={300}
              value={clickUrl}
              onChange={(e) => setClickUrl(e.target.value)}
              placeholder="https://... or /ride or /shops"
              className="w-full h-9 px-3 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-950 dark:text-white focus:outline-none focus:border-[#00B53F]"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving || processingImg || !previewSrc}
            className="h-10 px-5 rounded-xl bg-[#00B53F] hover:bg-[#009b35] text-white text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            <span>{saving ? 'Publishing...' : 'Publish to Home Page'}</span>
          </button>
        </div>
      </form>

      {/* Active & Hidden Banners List */}
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-sm font-bold text-zinc-950 dark:text-white">
            Published Banners ({banners.length})
          </h3>
          <span className="text-[11px] text-zinc-500">
            Active banners auto-slide on the Home page
          </span>
        </div>

        {loading ? (
          <div className="py-10 flex items-center justify-center text-xs text-zinc-500 gap-2">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Loading banners...</span>
          </div>
        ) : banners.length === 0 ? (
          <p className="text-xs text-zinc-500 text-center py-8 border border-dashed border-zinc-200 dark:border-zinc-800 rounded-xl">
            No Home page banners posted yet. Upload a 2048 × 683 px image above to feature it.
          </p>
        ) : (
          <div className="space-y-3">
            {banners.map((b) => (
              <div
                key={b.id}
                className="rounded-xl border border-zinc-200 dark:border-zinc-800 overflow-hidden bg-zinc-50/50 dark:bg-zinc-950/50"
              >
                <div className="relative w-full aspect-[3/1] bg-zinc-200 dark:bg-zinc-900">
                  <img
                    src={b.imageUrl}
                    alt={b.title || 'Home banner'}
                    className={`w-full h-full object-cover ${b.active ? '' : 'opacity-45 grayscale'}`}
                  />
                  <span
                    className={`absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                      b.active
                        ? 'bg-[#00B53F] text-white'
                        : 'bg-zinc-900/80 text-zinc-200'
                    }`}
                  >
                    {b.active ? 'Live on Home' : 'Hidden'}
                  </span>
                </div>

                <div className="p-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-zinc-950 dark:text-white truncate">
                      {b.title || 'Untitled Banner (2048 × 683)'}
                    </div>
                    {b.subtitle && (
                      <div className="text-[11px] text-zinc-500 truncate">{b.subtitle}</div>
                    )}
                    <div className="text-[10px] text-zinc-400 mt-0.5">
                      Posted by {b.postedBy} · {new Date(b.createdAt).toLocaleDateString()}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={busyId === b.id}
                      onClick={() => handleToggleActive(b)}
                      className="h-8 px-3 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-xs font-semibold text-zinc-800 dark:text-zinc-100 inline-flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
                    >
                      {b.active ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5 text-[#00B53F]" />}
                      <span>{b.active ? 'Hide' : 'Show'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={busyId === b.id}
                      onClick={() => setConfirmDelete(b)}
                      className="h-8 px-2.5 rounded-lg text-zinc-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition cursor-pointer disabled:opacity-50"
                      aria-label="Delete banner"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Delete this Home banner?"
        description="It will be removed immediately from the Home page for all visitors."
        itemLabel={confirmDelete?.title || '2048 × 683 Home Banner'}
        confirmText="Delete Banner"
        cancelText="Keep Banner"
        variant="danger"
        icon="trash"
        loading={Boolean(confirmDelete && busyId === confirmDelete.id)}
        onCancel={() => {
          if (!busyId) setConfirmDelete(null);
        }}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
};
