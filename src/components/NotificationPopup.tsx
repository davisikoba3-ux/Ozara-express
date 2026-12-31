import React from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Bell,
  CheckCircle2,
  Info,
  X,
} from 'lucide-react';

export type PopupTone = 'success' | 'error' | 'warning' | 'info' | 'alert';

export interface NotificationPopupItem {
  id: string;
  title?: string;
  message: string;
  tone?: PopupTone;
  durationMs?: number;
  actionLabel?: string;
  onAction?: () => void;
}

export function inferPopupTone(message: string): PopupTone {
  const m = message.toLowerCase();
  if (
    m.includes('could not') ||
    m.includes('cannot') ||
    m.includes('error') ||
    m.includes('failed') ||
    m.includes('not enough') ||
    m.includes('suspended') ||
    m.includes('must ') ||
    m.includes('invalid') ||
    m.includes('not found') ||
    m.includes('rejected')
  ) {
    return 'error';
  }
  if (
    m.includes('paused') ||
    m.includes('please sign in') ||
    m.includes('sign in to') ||
    m.includes('required') ||
    m.includes('review') ||
    m.includes('pending')
  ) {
    return 'warning';
  }
  if (
    m.includes('removed') ||
    m.includes('deleted') ||
    m.includes('signed out') ||
    m.includes('copied') ||
    m.includes('location updated')
  ) {
    return 'info';
  }
  return 'success';
}

function defaultTitleForTone(tone: PopupTone): string {
  if (tone === 'success') return 'Done';
  if (tone === 'error') return 'Attention';
  if (tone === 'warning') return 'Notice';
  if (tone === 'alert') return 'Ozara Express';
  return 'Updated';
}

interface NotificationPopupStackProps {
  items: NotificationPopupItem[];
  onDismiss: (id: string) => void;
}

export const NotificationPopupStack: React.FC<NotificationPopupStackProps> = ({
  items,
  onDismiss,
}) => {
  if (items.length === 0) return null;

  return (
    <div
      className="fixed top-3 left-1/2 -translate-x-1/2 md:left-auto md:translate-x-0 md:right-4 md:top-4 z-[960] w-[calc(100%-24px)] max-w-sm flex flex-col gap-2.5 pointer-events-none"
      aria-live="polite"
      aria-atomic="false"
    >
      {items.map((item) => {
        const tone = item.tone || inferPopupTone(item.message);
        const duration = item.durationMs || (tone === 'alert' ? 6000 : 3800);
        const title = item.title || defaultTitleForTone(tone);

        const iconBox =
          tone === 'success'
            ? 'bg-emerald-500/15 text-[#00B53F] dark:bg-emerald-500/20 dark:text-emerald-400'
            : tone === 'error'
            ? 'bg-red-500/15 text-red-600 dark:bg-red-500/20 dark:text-red-400'
            : tone === 'warning'
            ? 'bg-amber-500/15 text-amber-600 dark:bg-amber-500/20 dark:text-amber-400'
            : tone === 'alert'
            ? 'bg-[#00B53F] text-white'
            : 'bg-blue-500/15 text-blue-600 dark:bg-blue-500/20 dark:text-blue-400';

        const barColor =
          tone === 'success' || tone === 'alert'
            ? 'bg-[#00B53F]'
            : tone === 'error'
            ? 'bg-red-500'
            : tone === 'warning'
            ? 'bg-amber-500'
            : 'bg-blue-500';

        return (
          <div
            key={item.id}
            role="status"
            className="pointer-events-auto relative overflow-hidden rounded-2xl bg-white/95 dark:bg-zinc-900/95 backdrop-blur-md border border-zinc-200/90 dark:border-zinc-700/80 shadow-[0_14px_38px_-10px_rgba(0,0,0,0.22)] dark:shadow-[0_18px_42px_-10px_rgba(0,0,0,0.6)] ozara-popup-in"
          >
            <div className="flex items-start gap-3 p-3.5 pr-2.5">
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${iconBox}`}>
                {tone === 'success' ? (
                  <CheckCircle2 className="w-5 h-5 stroke-[2.2]" />
                ) : tone === 'error' ? (
                  <AlertCircle className="w-5 h-5 stroke-[2.2]" />
                ) : tone === 'warning' ? (
                  <AlertTriangle className="w-5 h-5 stroke-[2.2]" />
                ) : tone === 'alert' ? (
                  <Bell className="w-4 h-4 stroke-[2.2] ozara-icon-wave" />
                ) : (
                  <Info className="w-5 h-5 stroke-[2.2]" />
                )}
              </div>

              <div className="min-w-0 flex-1 pt-0.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-display text-xs font-extrabold text-zinc-950 dark:text-white tracking-tight truncate">
                    {title}
                  </p>
                </div>
                <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-snug mt-0.5 break-words">
                  {item.message}
                </p>

                {item.actionLabel && item.onAction && (
                  <button
                    type="button"
                    onClick={() => {
                      item.onAction?.();
                      onDismiss(item.id);
                    }}
                    className="mt-2 inline-flex items-center text-[11px] font-bold text-[#00B53F] hover:underline cursor-pointer"
                  >
                    {item.actionLabel}
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => onDismiss(item.id)}
                aria-label="Dismiss notification"
                className="w-7 h-7 rounded-full flex items-center justify-center text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 shrink-0 transition cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="h-[3px] w-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
              <div
                className={`h-full origin-left ${barColor} ozara-popup-progress`}
                style={{ animationDuration: `${duration}ms` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
};
