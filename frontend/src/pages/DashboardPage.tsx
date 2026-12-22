import { Clock, Files, HardDrive, ShieldCheck } from 'lucide-react';
import { FileManagerSection } from '@/components/FileManagerSection';
import { StatsSkeleton } from '@/components/LoadingSkeletons';
import { PwaInstallBanner } from '@/components/PwaInstallBanner';
import { StorageBar } from '@/components/StorageBar';
import { UploadDropzone } from '@/components/UploadDropzone';
import { useStorage } from '@/hooks/useStorage';
import { formatBytes } from '@/utils/format';

export function DashboardPage() {
  const { data: storage, isLoading: storageLoading } = useStorage();

  const stats = [
    {
      label: 'Total Files',
      value: storage ? storage.totalFiles.toLocaleString() : '—',
      sub: 'In your eliteZ folder',
      icon: Files,
      accent: 'text-brand-primary bg-brand-primary/15',
    },
    {
      label: 'Storage Used',
      value: storage ? formatBytes(storage.usedBytes) : '—',
      sub: storage ? `of ${formatBytes(storage.limitBytes, 0)} app limit` : 'Calculating...',
      icon: HardDrive,
      accent: 'text-brand-secondary bg-brand-secondary/15',
    },
    {
      label: 'Recent Uploads',
      value: storage ? storage.recentUploadsCount.toLocaleString() : '—',
      sub: 'Added in the last 24h',
      icon: Clock,
      accent: 'text-emerald-400 bg-emerald-500/15',
    },
    {
      label: 'Available Space',
      value: storage ? formatBytes(storage.availableBytes) : '—',
      sub: storage ? `${(100 - storage.usagePercent).toFixed(1)}% remaining` : 'Checking quota...',
      icon: ShieldCheck,
      accent: 'text-sky-400 bg-sky-500/15',
    },
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-zinc-900 dark:text-white">
          Welcome to elite<span className="text-brand-primary">Z</span>
        </h1>
        <p className="mt-1 text-sm text-muted">
          Your personal cloud space. Everything you share, in one place.
        </p>
      </div>

      {/* Android/Chrome PWA install prompt */}
      <PwaInstallBanner />

      {/* Live Statistics */}
      {storageLoading ? (
        <StatsSkeleton />
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {stats.map((stat) => {
            const Icon = stat.icon;
            return (
              <div
                key={stat.label}
                className="surface-card rounded-2xl p-4 sm:p-5 transition-colors hover:border-brand-primary/40"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-muted">{stat.label}</span>
                  <span className={`inline-flex h-8 w-8 items-center justify-center rounded-xl ${stat.accent}`}>
                    <Icon className="h-4 w-4" />
                  </span>
                </div>
                <p className="mt-2.5 text-xl sm:text-2xl font-bold tracking-tight text-zinc-900 dark:text-white tabular-nums">
                  {stat.value}
                </p>
                <p className="mt-1 text-[11px] sm:text-xs text-muted">{stat.sub}</p>
              </div>
            );
          })}
        </div>
      )}

      {/* Main Drag-and-Drop Upload Area */}
      <UploadDropzone disabled={storage?.isFull} />

      {/* Storage usage progress bar */}
      <StorageBar storage={storage} />

      {/* Full File Manager */}
      <FileManagerSection title="Your Files" />
    </div>
  );
}
