import React, { useEffect, useRef, useState } from 'react';
import { Package } from 'lucide-react';
import { OzaraSpinnerRing } from './OzaraLoader';

interface SmartImageProps {
  src?: string | null;
  alt: string;
  className?: string;
  containerClassName?: string;
  imgClassName?: string;
  loading?: 'lazy' | 'eager';
  fallback?: React.ReactNode;
}

/**
 * Image component with a clean centered emerald arc spinner while loading,
 * instant cache detection, smooth fade-in, and graceful error fallback.
 */
export const SmartImage: React.FC<SmartImageProps> = ({
  src,
  alt,
  className = 'w-full h-full object-cover',
  containerClassName = 'relative w-full h-full overflow-hidden',
  imgClassName = '',
  loading = 'lazy',
  fallback,
}) => {
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  const cleanSrc = typeof src === 'string' ? src.trim() : '';

  useEffect(() => {
    setFailed(false);
    if (!cleanSrc) {
      setLoaded(false);
      return;
    }
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth > 0) {
      setLoaded(true);
    } else {
      setLoaded(false);
    }
  }, [cleanSrc]);

  if (!cleanSrc || failed) {
    return (
      <div
        className={`${containerClassName} flex items-center justify-center bg-zinc-100 dark:bg-zinc-800`}
      >
        {fallback || <Package className="w-6 h-6 text-zinc-400" />}
      </div>
    );
  }

  return (
    <div className={containerClassName}>
      {!loaded && (
        <div
          aria-hidden="true"
          className="absolute inset-0 flex items-center justify-center bg-zinc-100/80 dark:bg-zinc-800/80"
        >
          <OzaraSpinnerRing size="sm" />
        </div>
      )}
      <img
        ref={imgRef}
        src={cleanSrc}
        alt={alt}
        referrerPolicy="no-referrer"
        loading={loading}
        onLoad={() => setLoaded(true)}
        onError={() => {
          setFailed(true);
          setLoaded(false);
        }}
        className={`${className} ${imgClassName} transition-opacity duration-300 ${
          loaded ? 'opacity-100' : 'opacity-0'
        }`}
      />
    </div>
  );
};
