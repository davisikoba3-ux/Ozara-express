import React, { useEffect, useState } from 'react';
import { collection, onSnapshot, query, limit } from '../firebase';
import { ChevronLeft, ChevronRight, ArrowUpRight } from 'lucide-react';
import { db } from '../firebase';
import { HomeBanner } from '../types';

interface HomeBannerSliderProps {
  onInternalAction?: (url: string) => void;
}

export const HomeBannerSlider: React.FC<HomeBannerSliderProps> = ({ onInternalAction }) => {
  const [banners, setBanners] = useState<HomeBanner[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const q = query(collection(db, 'home_banners'), limit(12));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<HomeBanner, 'id'>) }))
          .filter((b) => b.active && Boolean(b.imageUrl))
          .sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || (b.createdAt ?? 0) - (a.createdAt ?? 0));
        setBanners(list);
        setActiveIndex((prev) => (list.length === 0 ? 0 : prev % list.length));
      },
      () => {}
    );
    return () => unsub();
  }, []);

  useEffect(() => {
    if (banners.length <= 1 || paused) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % banners.length);
    }, 5200);
    return () => window.clearInterval(timer);
  }, [banners.length, paused]);

  if (banners.length === 0) return null;

  const current = banners[activeIndex] || banners[0];
  const hasOverlayText = Boolean(current.title?.trim() || current.subtitle?.trim());

  const handleBannerClick = () => {
    const raw = current.linkUrl?.trim();
    if (!raw) return;
    if (raw.startsWith('http://') || raw.startsWith('https://')) {
      window.open(raw, '_blank', 'noopener,noreferrer');
    } else if (onInternalAction) {
      onInternalAction(raw);
    }
  };

  return (
    <section
      aria-label="Featured Home Banner"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="relative w-full aspect-[3/1] lg:aspect-auto lg:h-[240px] xl:h-[270px] rounded-2xl overflow-hidden bg-zinc-100 dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 shadow-sm group"
    >
      {/* Active 2048x683 (3:1) Banner Image */}
      <div
        role={current.linkUrl ? 'link' : undefined}
        tabIndex={current.linkUrl ? 0 : undefined}
        onClick={current.linkUrl ? handleBannerClick : undefined}
        onKeyDown={(e) => {
          if (current.linkUrl && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            handleBannerClick();
          }
        }}
        className={`relative w-full h-full ${current.linkUrl ? 'cursor-pointer' : ''}`}
      >
        {banners.map((b, idx) => (
          <img
            key={b.id}
            src={b.imageUrl}
            alt={b.title || 'Ozara Express Featured Banner'}
            loading={idx === 0 ? 'eager' : 'lazy'}
            className={`absolute inset-0 w-full h-full object-cover object-center transition-all duration-700 ease-out ${
              idx === activeIndex
                ? 'opacity-100 scale-100'
                : 'opacity-0 scale-[1.02] pointer-events-none'
            } ${current.linkUrl ? 'group-hover:scale-[1.015]' : ''}`}
          />
        ))}

        {/* Optional Clean Overlay Copy */}
        {hasOverlayText && (
          <div className="absolute inset-0 bg-gradient-to-r from-zinc-950/65 via-zinc-950/25 to-transparent flex items-end sm:items-center p-3.5 sm:p-7 pointer-events-none">
            <div className="max-w-lg space-y-0.5 sm:space-y-1.5">
              {current.title?.trim() && (
                <h2 className="font-display text-sm sm:text-2xl lg:text-3xl font-extrabold text-white tracking-tight leading-tight drop-shadow-sm">
                  {current.title}
                </h2>
              )}
              {current.subtitle?.trim() && (
                <p className="text-[11px] sm:text-sm text-white/90 font-medium leading-snug line-clamp-2 drop-shadow-xs">
                  {current.subtitle}
                </p>
              )}
            </div>
          </div>
        )}

        {/* Subtle link affordance icon when banner is clickable */}
        {current.linkUrl && (
          <span
            aria-hidden="true"
            className="absolute top-2.5 right-2.5 sm:top-3.5 sm:right-3.5 w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-zinc-950/55 backdrop-blur-xs text-white flex items-center justify-center opacity-80 group-hover:opacity-100 group-hover:bg-[#00B53F] transition"
          >
            <ArrowUpRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </span>
        )}
      </div>

      {/* Multi-banner controls */}
      {banners.length > 1 && (
        <>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setActiveIndex((prev) => (prev - 1 + banners.length) % banners.length);
            }}
            aria-label="Previous banner"
            className="hidden sm:flex absolute left-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-zinc-950/50 hover:bg-zinc-950/75 text-white items-center justify-center opacity-0 group-hover:opacity-100 transition cursor-pointer backdrop-blur-xs"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setActiveIndex((prev) => (prev + 1) % banners.length);
            }}
            aria-label="Next banner"
            className="hidden sm:flex absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-zinc-950/50 hover:bg-zinc-950/75 text-white items-center justify-center opacity-0 group-hover:opacity-100 transition cursor-pointer backdrop-blur-xs"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          <div className="absolute bottom-2 sm:bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5 px-2 py-1 rounded-full bg-zinc-950/35 backdrop-blur-xs">
            {banners.map((b, idx) => (
              <button
                key={b.id}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveIndex(idx);
                }}
                aria-label={`Show banner ${idx + 1}`}
                className={`h-1.5 rounded-full transition-all cursor-pointer ${
                  idx === activeIndex ? 'w-5 bg-white' : 'w-1.5 bg-white/55 hover:bg-white/80'
                }`}
              />
            ))}
          </div>
        </>
      )}
    </section>
  );
};
