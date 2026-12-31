import React, { useState } from 'react';
import { Download, Smartphone, Share, MoreVertical, X, CheckCircle2, ChevronRight } from 'lucide-react';
import { usePWAInstall, useOnlineStatus } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'header' | 'row';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'header' }) => {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (!accepted) return;
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      {variant === 'row' ? (
        <button
          type="button"
          onClick={handleClick}
          className="w-full min-h-[54px] px-5 py-3.5 flex items-center justify-between hover:bg-emerald-50/50 dark:hover:bg-emerald-950/25 transition cursor-pointer text-left"
        >
          <span className="inline-flex items-center gap-2.5 text-[15px] text-zinc-900 dark:text-zinc-100">
            <span className="w-5 h-5 rounded-md bg-[#00B53F] text-white flex items-center justify-center shrink-0">
              <Download className="w-3.5 h-3.5" />
            </span>
            <span>
              {isInstallable
                ? 'Install Ozara Express App'
                : isIOS
                  ? 'Add Ozara App to Home Screen'
                  : 'Install App (Android / Desktop)'}
            </span>
          </span>
          <ChevronRight className="w-4 h-4 text-zinc-400" />
        </button>
      ) : (
        <button
          type="button"
          onClick={handleClick}
          aria-label="Install App"
          title="Install Ozara Express App"
          className="inline-flex h-8 sm:h-9 px-2 sm:px-3 rounded-xl border border-[#00B53F]/30 bg-emerald-50/90 dark:bg-emerald-950/40 text-[#009b35] dark:text-emerald-300 hover:bg-[#00B53F] hover:text-white text-[11px] sm:text-xs font-bold items-center gap-1 sm:gap-1.5 whitespace-nowrap shrink-0 transition cursor-pointer active:scale-[0.98]"
        >
          <Download className="w-3.5 h-3.5 ozara-icon-float shrink-0" />
          <span className="sm:hidden">App</span>
          <span className="hidden sm:inline">Install App</span>
        </button>
      )}

      {showGuide && (
        <div
          className="fixed inset-0 z-[700] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-title"
        >
          <div className="w-full max-w-md rounded-3xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-5 sm:p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <img
                  src="/pwa-192x192.png"
                  alt="Ozara Express"
                  className="w-12 h-12 rounded-2xl shadow-xs shrink-0"
                />
                <div>
                  <h3
                    id="pwa-install-title"
                    className="font-display text-base sm:text-lg font-bold text-zinc-950 dark:text-white"
                  >
                    Install Ozara Express
                  </h3>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Add to your home screen for full-screen app launch
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install guide"
                className="p-1.5 rounded-full text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {isIOS ? (
              <div className="space-y-3 rounded-2xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200/80 dark:border-zinc-800 p-4 text-xs sm:text-sm text-zinc-700 dark:text-zinc-300">
                <p className="font-bold text-zinc-950 dark:text-white flex items-center gap-1.5">
                  <Smartphone className="w-4 h-4 text-[#00B53F]" />
                  Install on iPhone or iPad (Safari)
                </p>
                <ol className="space-y-2 pl-1">
                  <li className="flex items-start gap-2">
                    <span className="font-mono font-bold text-[#00B53F]">1.</span>
                    <span>
                      Tap the <Share className="w-3.5 h-3.5 inline mx-0.5 text-[#0F6FFF]" />{' '}
                      <strong>Share</strong> button in Safari&apos;s toolbar.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="font-mono font-bold text-[#00B53F]">2.</span>
                    <span>
                      Scroll down and tap <strong>Add to Home Screen</strong>.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="font-mono font-bold text-[#00B53F]">3.</span>
                    <span>
                      Tap <strong>Add</strong> to place Ozara Express on your home screen.
                    </span>
                  </li>
                </ol>
              </div>
            ) : (
              <div className="space-y-3 rounded-2xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200/80 dark:border-zinc-800 p-4 text-xs sm:text-sm text-zinc-700 dark:text-zinc-300">
                <p className="font-bold text-zinc-950 dark:text-white flex items-center gap-1.5">
                  <Smartphone className="w-4 h-4 text-[#00B53F]" />
                  {isAndroid ? 'Install on Android (WebAPK)' : 'Install on Android or Desktop'}
                </p>
                <ol className="space-y-2 pl-1">
                  <li className="flex items-start gap-2">
                    <span className="font-mono font-bold text-[#00B53F]">1.</span>
                    <span>
                      Open this link directly in <strong>Google Chrome</strong> or{' '}
                      <strong>Edge</strong> (outside in-app browsers).
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="font-mono font-bold text-[#00B53F]">2.</span>
                    <span>
                      Tap the browser menu{' '}
                      <MoreVertical className="w-3.5 h-3.5 inline text-zinc-500" /> and select{' '}
                      <strong>Install app</strong> or <strong>Add to Home screen</strong>.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="font-mono font-bold text-[#00B53F]">3.</span>
                    <span>
                      Android installs Ozara Express as a standalone app icon (WebAPK) with offline
                      support.
                    </span>
                  </li>
                </ol>
              </div>
            )}

            <div className="rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-900/60 px-3.5 py-2.5 text-[11px] sm:text-xs text-emerald-900 dark:text-emerald-200 flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#00B53F] shrink-0 mt-0.5" />
              <span>
                Need a Play Store <strong>.apk</strong> file? Package this live URL using{' '}
                <strong>PWABuilder</strong> (Trusted Web Activity) or Capacitor on a machine with
                Android Studio.
              </span>
            </div>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full h-10 rounded-xl bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 text-xs sm:text-sm font-bold hover:opacity-90 transition cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed bottom-20 md:bottom-4 left-4 z-50 flex items-center gap-2 rounded-xl bg-amber-500 px-3 py-1.5 text-xs font-bold text-white shadow-lg">
      <span className="h-2 w-2 rounded-full bg-white animate-pulse" />
      Offline Mode — Cached app data active
    </div>
  );
};
