import { AlertTriangle, HardDrive } from 'lucide-react';
import type { StorageResponse } from '@/types';
import { cn } from '@/utils/cn';
import { formatBytes } from '@/utils/format';

interface StorageBarProps {
  storage?: StorageResponse;
  compact?: boolean;
  className?: string;
}

export function StorageBar({ storage, compact = false, className }: StorageBarProps) {
  const used = storage?.usedBytes ?? 0;
  const limit = storage?.limitBytes ?? 10 * 1024 * 1024 * 1024;
  const percent = storage?.usagePercent ?? 0;
  const isWarning = storage?.isWarning ?? false;
  const isFull = storage?.isFull ?? false;

  const barColor = isFull
    ? 'bg-rose-500'
    : isWarning
      ? 'bg-amber-500'
      : 'bg-gradient-to-r from-brand-primary to-brand-secondary';

  if (compact) {
    return (
      <div className={cn('rounded-xl border border-subtle bg-black/5 dark:bg-white/[0.03] p-3', className)}>
        <div className="flex items-center justify-between text-xs mb-2">
          <span className="inline-flex items-center gap-1.5 font-medium text-zinc-900 dark:text-white">
            <HardDrive className="h-3.5 w-3.5 text-brand-primary" />
            eliteZ Storage
          </span>
          <span className="text-muted font-medium">{percent.toFixed(percent >= 10 ? 0 : 1)}%</span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-white/10">
          <div
            className={cn('h-full rounded-full transition-all duration-500', barColor)}
            style={{ width: `${Math.max(used > 0 ? 2 : 0, Math.min(100, percent))}%` }}
          />
        </div>
        <p className="mt-2 text-[11px] text-muted">
          {formatBytes(used)} / {formatBytes(limit, 0)} used
        </p>
        {isWarning && (
          <p className={cn('mt-1.5 flex items-center gap-1 text-[11px] font-medium', isFull ? 'text-rose-400' : 'text-amber-400')}>
            <AlertTriangle className="h-3 w-3 shrink-0" />
            {isFull ? 'Storage limit reached' : 'Approaching 10 GB limit'}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className={cn('surface-card rounded-2xl p-5', className)}>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-xl bg-brand-primary/15 text-brand-primary flex items-center justify-center">
            <HardDrive className="h-4.5 w-4.5" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-zinc-900 dark:text-white">eliteZ Storage</h3>
            <p className="text-xs text-muted">
              {formatBytes(used)} / {formatBytes(limit, 0)} used (app limit)
            </p>
          </div>
        </div>
        <span
          className={cn(
            'rounded-full px-2.5 py-1 text-xs font-semibold',
            isFull
              ? 'bg-rose-500/15 text-rose-400'
              : isWarning
                ? 'bg-amber-500/15 text-amber-400'
                : 'bg-brand-primary/15 text-brand-primary'
          )}
        >
          {percent.toFixed(1)}%
        </span>
      </div>

      <div className="h-2.5 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-white/10">
        <div
          className={cn('h-full rounded-full transition-all duration-500', barColor)}
          style={{ width: `${Math.max(used > 0 ? 1.5 : 0, Math.min(100, percent))}%` }}
        />
      </div>

      {isWarning && (
        <div
          className={cn(
            'mt-3 flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium',
            isFull ? 'bg-rose-500/10 text-rose-400' : 'bg-amber-500/10 text-amber-400'
          )}
        >
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>
            {isFull
              ? 'You have reached the 10 GB eliteZ storage limit. Delete old files to upload more.'
              : 'Storage usage has passed 80% of your 10 GB eliteZ limit.'}
          </span>
        </div>
      )}

      {storage?.driveQuota?.limitBytes && storage.driveQuota.usageBytes !== null && (
        <p className="mt-3 text-xs text-muted">
          Google Drive account quota: {formatBytes(storage.driveQuota.usageBytes)} /{' '}
          {formatBytes(storage.driveQuota.limitBytes)} total used
        </p>
      )}
    </div>
  );
}
