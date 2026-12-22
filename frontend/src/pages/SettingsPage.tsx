import {
  CheckCircle2,
  Download,
  FolderLock,
  LogOut,
  Moon,
  RefreshCw,
  Sun,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { StorageBar } from '@/components/StorageBar';
import { useAuth } from '@/hooks/useAuth';
import { usePwaInstall } from '@/hooks/usePwaInstall';
import { useStorage } from '@/hooks/useStorage';
import { useTheme } from '@/hooks/useTheme';
import { useUploads } from '@/hooks/useUploads';
import { CATEGORY_LIST } from '@/utils/categories';
import { cn } from '@/utils/cn';
import { formatBytes } from '@/utils/format';

export function SettingsPage() {
  const navigate = useNavigate();
  const {
    user,
    refreshConnection,
    isRefreshingConnection,
    logout,
    isLoggingOut,
  } = useAuth();
  const { data: storage } = useStorage();
  const { theme, setTheme } = useTheme();
  const { canInstall, isInstalled, promptInstall } = usePwaInstall();
  const { addToast } = useUploads();

  const handleRefreshConnection = async () => {
    try {
      await refreshConnection();
      addToast({
        type: 'success',
        title: 'Google Drive reconnected',
        message: 'Verified access to your private eliteZ folder.',
      });
    } catch {
      addToast({
        type: 'error',
        title: 'Refresh failed',
        message: 'Could not verify your Google Drive connection. Try signing in again.',
      });
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const usedBreakdown = CATEGORY_LIST.filter((c) => c.id !== 'all');

  return (
    <div className="mx-auto max-w-3xl space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-white">
          Settings
        </h1>
        <p className="mt-1 text-sm text-muted">
          Manage your connected Google account, storage limits, and appearance.
        </p>
      </div>

      {/* Connected Google Account */}
      <div className="surface-card rounded-2xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            {user?.picture ? (
              <img
                src={user.picture}
                alt={user.name}
                className="h-14 w-14 rounded-2xl border border-subtle object-cover shrink-0"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-primary/20 text-lg font-bold text-brand-primary shrink-0">
                {user?.name?.slice(0, 1).toUpperCase() || 'Z'}
              </div>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="truncate text-base font-semibold text-zinc-900 dark:text-white">
                  {user?.name || 'Authorized User'}
                </h2>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-400">
                  <CheckCircle2 className="h-3 w-3" />
                  Connected
                </span>
              </div>
              <p className="truncate text-sm text-muted">{user?.email}</p>
              <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-muted">
                <FolderLock className="h-3.5 w-3.5 text-brand-primary" />
                Private Drive folder: <strong className="text-zinc-900 dark:text-white">{user?.folderName || 'eliteZ'}</strong>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void handleRefreshConnection()}
            disabled={isRefreshingConnection}
            className="inline-flex items-center gap-2 rounded-xl border border-subtle px-4 py-2 text-xs font-semibold text-zinc-900 dark:text-white hover:bg-black/5 dark:hover:bg-white/5 transition-colors disabled:opacity-60"
          >
            <RefreshCw className={cn('h-3.5 w-3.5', isRefreshingConnection && 'animate-spin')} />
            Refresh Drive Connection
          </button>
        </div>
      </div>

      {/* Storage Overview & Category Breakdown */}
      <StorageBar storage={storage} />

      {storage && (
        <div className="surface-card rounded-2xl p-5 space-y-4">
          <h3 className="text-sm font-semibold text-zinc-900 dark:text-white">
            Storage Breakdown by Category
          </h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {usedBreakdown.map((cat) => {
              const key = cat.id as Exclude<typeof cat.id, 'all'>;
              const bytes = storage.categoryUsageBytes[key] ?? 0;
              const count = storage.categoryCounts[key] ?? 0;
              const pct = storage.usedBytes > 0 ? (bytes / storage.usedBytes) * 100 : 0;
              return (
                <div
                  key={cat.id}
                  className="rounded-xl border border-subtle bg-black/[0.02] dark:bg-white/[0.02] p-3"
                >
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-medium text-zinc-900 dark:text-white">
                      {cat.label} <span className="text-muted">({count})</span>
                    </span>
                    <span className="text-muted tabular-nums">{formatBytes(bytes)}</span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-white/10">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${bytes > 0 ? Math.max(2, pct) : 0}%`,
                        backgroundColor: cat.barColor,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Theme Selection */}
      <div className="surface-card rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-semibold text-zinc-900 dark:text-white">
            Application Theme
          </h3>
          <p className="mt-0.5 text-xs text-muted">
            Switch between eliteZ dark interface and light mode.
          </p>
        </div>
        <div className="inline-flex rounded-xl border border-subtle p-1 bg-black/[0.03] dark:bg-white/[0.03]">
          <button
            type="button"
            onClick={() => setTheme('dark')}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors',
              theme === 'dark'
                ? 'bg-brand-primary text-white'
                : 'text-muted hover:text-zinc-900 dark:hover:text-white'
            )}
          >
            <Moon className="h-3.5 w-3.5" />
            Dark
          </button>
          <button
            type="button"
            onClick={() => setTheme('light')}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors',
              theme === 'light'
                ? 'bg-brand-primary text-white'
                : 'text-muted hover:text-zinc-900 dark:hover:text-white'
            )}
          >
            <Sun className="h-3.5 w-3.5" />
            Light
          </button>
        </div>
      </div>

      {/* PWA install status */}
      <div className="surface-card rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-semibold text-zinc-900 dark:text-white">
            Android App & Share Target
          </h3>
          <p className="mt-0.5 text-xs text-muted">
            {isInstalled
              ? 'eliteZ is currently installed on this device.'
              : 'Install eliteZ via Chrome to appear in your WhatsApp Share menu.'}
          </p>
        </div>
        {canInstall && (
          <button
            type="button"
            onClick={() => void promptInstall()}
            className="inline-flex items-center gap-2 rounded-xl bg-brand-primary px-4 py-2 text-xs font-semibold text-white hover:bg-brand-primary-hover transition-colors"
          >
            <Download className="h-3.5 w-3.5" />
            Install App
          </button>
        )}
      </div>

      {/* Logout */}
      <div className="surface-card rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4 border-rose-500/20">
        <div>
          <h3 className="text-sm font-semibold text-zinc-900 dark:text-white">Sign Out</h3>
          <p className="mt-0.5 text-xs text-muted">
            Clears your secure HTTP-only session cookie and disconnects this device.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handleLogout()}
          disabled={isLoggingOut}
          className="inline-flex items-center gap-2 rounded-xl bg-rose-500/15 px-4 py-2 text-xs font-semibold text-rose-400 hover:bg-rose-500/25 transition-colors disabled:opacity-60"
        >
          <LogOut className="h-3.5 w-3.5" />
          Logout
        </button>
      </div>
    </div>
  );
}
