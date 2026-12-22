import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { useUploads } from '@/hooks/useUploads';
import { cn } from '@/utils/cn';

const ICONS = {
  success: CheckCircle2,
  error: AlertCircle,
  warning: AlertTriangle,
  info: Info,
};

const COLORS = {
  success: 'text-emerald-400 bg-emerald-500/15',
  error: 'text-rose-400 bg-rose-500/15',
  warning: 'text-amber-400 bg-amber-500/15',
  info: 'text-brand-primary bg-brand-primary/15',
};

export function ToastContainer() {
  const { toasts, dismissToast } = useUploads();
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed top-4 right-4 z-50 flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2.5 pointer-events-none"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const Icon = ICONS[toast.type];
        return (
          <div
            key={toast.id}
            className="pointer-events-auto flex items-start gap-3 rounded-2xl surface-card p-3.5 shadow-2xl animate-slide-up"
          >
            <div className={cn('mt-0.5 rounded-xl p-1.5 shrink-0', COLORS[toast.type])}>
              <Icon className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-zinc-900 dark:text-white">{toast.title}</p>
              {toast.message && (
                <p className="mt-0.5 text-xs text-muted leading-relaxed">{toast.message}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              className="rounded-lg p-1 text-muted hover:text-zinc-900 dark:hover:text-white transition-colors"
              aria-label="Dismiss notification"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
