import React, { useEffect } from 'react';
import { AlertTriangle, CheckCircle2, Info, LogOut, Trash2, X } from 'lucide-react';

export type ConfirmVariant = 'danger' | 'warning' | 'primary';

export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  itemLabel?: string;
  confirmText?: string;
  cancelText?: string;
  variant?: ConfirmVariant;
  icon?: 'trash' | 'logout' | 'warning' | 'check' | 'info';
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  title,
  description,
  itemLabel,
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  variant = 'danger',
  icon,
  loading = false,
  onConfirm,
  onCancel,
}) => {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !loading) onCancel();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, loading, onCancel]);

  if (!open) return null;

  const badgeTone =
    variant === 'danger'
      ? 'bg-red-50 text-red-600 dark:bg-red-950/60 dark:text-red-400 border-red-200/80 dark:border-red-900/60'
      : variant === 'warning'
      ? 'bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400 border-amber-200/80 dark:border-amber-900/60'
      : 'bg-emerald-50 text-[#00B53F] dark:bg-emerald-950/60 dark:text-emerald-400 border-emerald-200/80 dark:border-emerald-900/60';

  const confirmTone =
    variant === 'danger'
      ? 'bg-red-600 hover:bg-red-700 text-white shadow-red-600/20'
      : variant === 'warning'
      ? 'bg-amber-500 hover:bg-amber-600 text-white shadow-amber-500/20'
      : 'bg-[#00B53F] hover:bg-[#009b35] text-white shadow-[#00B53F]/20';

  const chosenIcon = icon || (variant === 'danger' ? 'trash' : variant === 'warning' ? 'warning' : 'check');

  return (
    <div
      className="fixed inset-0 z-[950] bg-zinc-950/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="ozara-confirm-title"
      aria-describedby="ozara-confirm-desc"
      onClick={() => {
        if (!loading) onCancel();
      }}
    >
      <div
        className="w-full max-w-sm rounded-3xl bg-white dark:bg-zinc-900 border border-zinc-200/90 dark:border-zinc-800 shadow-2xl p-6 space-y-5 ozara-confirm-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className={`w-12 h-12 rounded-2xl border flex items-center justify-center shrink-0 ${badgeTone}`}>
            {chosenIcon === 'trash' ? (
              <Trash2 className="w-5 h-5 stroke-[2]" />
            ) : chosenIcon === 'logout' ? (
              <LogOut className="w-5 h-5 stroke-[2]" />
            ) : chosenIcon === 'warning' ? (
              <AlertTriangle className="w-5 h-5 stroke-[2]" />
            ) : chosenIcon === 'info' ? (
              <Info className="w-5 h-5 stroke-[2]" />
            ) : (
              <CheckCircle2 className="w-5 h-5 stroke-[2]" />
            )}
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={onCancel}
            aria-label="Close confirmation"
            className="w-8 h-8 rounded-full flex items-center justify-center text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition cursor-pointer disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-1.5">
          <h3
            id="ozara-confirm-title"
            className="font-display text-lg font-extrabold text-zinc-950 dark:text-white leading-tight"
          >
            {title}
          </h3>
          <p
            id="ozara-confirm-desc"
            className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed"
          >
            {description}
          </p>
          {itemLabel && (
            <div className="mt-2.5 px-3 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200/80 dark:border-zinc-800 text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
              {itemLabel}
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <button
            type="button"
            disabled={loading}
            onClick={onCancel}
            className="h-11 px-4 rounded-2xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 hover:bg-zinc-100 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-100 text-xs sm:text-sm font-bold transition cursor-pointer disabled:opacity-50"
          >
            {cancelText}
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={onConfirm}
            className={`h-11 px-4 rounded-2xl text-xs sm:text-sm font-bold shadow-md transition active:scale-[0.98] cursor-pointer disabled:opacity-60 ${confirmTone}`}
          >
            {loading ? 'Please wait...' : confirmText}
          </button>
        </div>
      </div>
    </div>
  );
};
