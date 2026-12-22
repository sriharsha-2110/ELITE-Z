import { Download, Smartphone, X } from 'lucide-react';
import { useState } from 'react';
import { usePwaInstall } from '@/hooks/usePwaInstall';

export function PwaInstallBanner() {
  const { canInstall, promptInstall } = usePwaInstall();
  const [dismissed, setDismissed] = useState(false);

  if (!canInstall || dismissed) return null;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brand-primary/30 bg-gradient-to-r from-brand-primary/15 via-brand-secondary/10 to-transparent px-4 py-3">
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-primary/20 text-brand-primary">
          <Smartphone className="h-4.5 w-4.5" />
        </div>
        <div>
          <p className="text-sm font-semibold text-zinc-900 dark:text-white">
            Install eliteZ app
          </p>
          <p className="text-xs text-muted">
            Add to your home screen to receive WhatsApp files directly via Share.
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => void promptInstall()}
          className="inline-flex items-center gap-1.5 rounded-xl bg-brand-primary px-3.5 py-2 text-xs font-semibold text-white hover:bg-brand-primary-hover transition-colors"
        >
          <Download className="h-3.5 w-3.5" />
          Install
        </button>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          className="rounded-lg p-1.5 text-muted hover:text-zinc-900 dark:hover:text-white transition-colors"
          aria-label="Dismiss install banner"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
