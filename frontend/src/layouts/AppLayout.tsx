import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Archive,
  CloudUpload,
  FileText,
  FolderOpen,
  Image,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  RefreshCw,
  Search,
  Settings,
  Sun,
  Video,
  X,
} from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { useStorage } from '@/hooks/useStorage';
import { useTheme } from '@/hooks/useTheme';
import { useUploads } from '@/hooks/useUploads';
import { cn } from '@/utils/cn';
import { formatBytes } from '@/utils/format';
import { Logo } from '@/components/Logo';
import { StorageBar } from '@/components/StorageBar';
import { UploadProgressPanel } from '@/components/UploadProgressPanel';

interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  countKey?: 'all' | 'images' | 'documents' | 'videos' | 'archives';
  end?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/files', label: 'All Files', icon: FolderOpen, countKey: 'all', end: true },
  { to: '/files/images', label: 'Images', icon: Image, countKey: 'images' },
  { to: '/files/documents', label: 'Documents', icon: FileText, countKey: 'documents' },
  { to: '/files/videos', label: 'Videos', icon: Video, countKey: 'videos' },
  { to: '/files/archives', label: 'Archives', icon: Archive, countKey: 'archives' },
  { to: '/upload', label: 'Mobile Upload', icon: CloudUpload },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export function AppLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [quickSearch, setQuickSearch] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, logout, isLoggingOut } = useAuth();
  const { data: storage } = useStorage();
  const { theme, toggleTheme } = useTheme();
  const { addToast } = useUploads();

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['files'] }),
        queryClient.invalidateQueries({ queryKey: ['storage'] }),
      ]);
      addToast({ type: 'info', title: 'Synced with Google Drive', duration: 2200 });
    } finally {
      setTimeout(() => setRefreshing(false), 350);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = quickSearch.trim();
    navigate(q ? `/files?q=${encodeURIComponent(q)}` : '/files');
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const renderNavLinks = (onNavigate?: () => void) => (
    <nav className="flex-1 space-y-1 px-3 py-4 overflow-y-auto">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const count = item.countKey ? storage?.categoryCounts[item.countKey] : undefined;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={onNavigate}
            className={({ isActive }) =>
              cn(
                'flex items-center justify-between gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-all',
                isActive
                  ? 'bg-brand-primary/15 text-brand-primary shadow-glow-sm'
                  : 'text-muted hover:bg-black/5 dark:hover:bg-white/[0.04] hover:text-zinc-900 dark:hover:text-white'
              )
            }
          >
            <span className="flex items-center gap-3 min-w-0">
              <Icon className="h-4.5 w-4.5 shrink-0" />
              <span className="truncate">{item.label}</span>
            </span>
            {count !== undefined && (
              <span className="rounded-md bg-black/5 dark:bg-white/[0.06] px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-muted">
                {count}
              </span>
            )}
          </NavLink>
        );
      })}
    </nav>
  );

  return (
    <div className="flex min-h-screen bg-[var(--ez-bg)] text-[var(--ez-text)]">
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-subtle bg-white dark:bg-brand-surface z-30">
        <div className="flex h-16 items-center px-5 border-b border-subtle">
          <NavLink to="/" className="focus:outline-none">
            <Logo size="lg" />
          </NavLink>
        </div>

        {renderNavLinks()}

        <div className="p-3 border-t border-subtle space-y-2.5">
          <StorageBar storage={storage} compact />
          {user && (
            <div className="flex items-center gap-2.5 rounded-xl px-2 py-1.5">
              {user.picture ? (
                <img
                  src={user.picture}
                  alt={user.name}
                  className="h-8 w-8 rounded-full border border-subtle object-cover shrink-0"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-primary/20 text-xs font-bold text-brand-primary shrink-0">
                  {user.name.slice(0, 1).toUpperCase()}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-zinc-900 dark:text-white">
                  {user.name}
                </p>
                <p className="truncate text-[11px] text-muted">{user.email}</p>
              </div>
              <button
                type="button"
                onClick={() => void handleLogout()}
                disabled={isLoggingOut}
                className="rounded-lg p-1.5 text-muted hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                title="Sign out"
                aria-label="Sign out"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Mobile sidebar drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative flex w-72 max-w-[82vw] flex-col bg-white dark:bg-brand-surface border-r border-subtle shadow-2xl z-10">
            <div className="flex h-16 items-center justify-between px-5 border-b border-subtle">
              <Logo size="lg" />
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                className="rounded-lg p-2 text-muted hover:text-zinc-900 dark:hover:text-white"
                aria-label="Close navigation menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {renderNavLinks(() => setSidebarOpen(false))}
            <div className="p-3 border-t border-subtle space-y-2.5 safe-bottom">
              <StorageBar storage={storage} compact />
              <button
                type="button"
                onClick={() => void handleLogout()}
                disabled={isLoggingOut}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-subtle py-2.5 text-xs font-semibold text-rose-400 hover:bg-rose-500/10 transition-colors"
              >
                <LogOut className="h-4 w-4" />
                Sign out
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main content area */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        {/* Top Header */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-subtle bg-white/85 dark:bg-brand-bg/85 backdrop-blur-xl px-4 sm:px-6">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-xl border border-subtle p-2 text-muted hover:text-zinc-900 dark:hover:text-white lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            <NavLink to="/" className="lg:hidden focus:outline-none">
              <Logo size="md" />
            </NavLink>

            <form
              onSubmit={handleSearchSubmit}
              className="hidden sm:flex relative w-full max-w-md"
            >
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <input
                type="search"
                value={quickSearch}
                onChange={(e) => setQuickSearch(e.target.value)}
                placeholder="Search eliteZ files..."
                className="w-full rounded-xl border border-subtle bg-black/[0.03] dark:bg-brand-surface py-2 pl-9 pr-4 text-sm text-zinc-900 dark:text-white placeholder:text-muted focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/25"
              />
            </form>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {storage && (
              <NavLink
                to="/settings"
                className="hidden md:inline-flex items-center gap-1.5 rounded-xl border border-subtle bg-black/[0.03] dark:bg-brand-surface px-3 py-1.5 text-xs font-medium text-muted hover:text-zinc-900 dark:hover:text-white transition-colors"
                title="Storage usage"
              >
                <span className="h-2 w-2 rounded-full bg-brand-primary" />
                <span>
                  {formatBytes(storage.usedBytes)} / {formatBytes(storage.limitBytes, 0)}
                </span>
              </NavLink>
            )}

            <button
              type="button"
              onClick={() => void handleRefresh()}
              className="rounded-xl border border-subtle p-2 text-muted hover:text-zinc-900 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
              title="Refresh Google Drive files"
              aria-label="Refresh files"
            >
              <RefreshCw className={cn('h-4 w-4', refreshing && 'animate-spin text-brand-primary')} />
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              className="rounded-xl border border-subtle p-2 text-muted hover:text-zinc-900 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            {user?.picture && (
              <NavLink to="/settings" className="hidden sm:block shrink-0" title={user.email}>
                <img
                  src={user.picture}
                  alt={user.name}
                  className="h-8 w-8 rounded-full border border-subtle object-cover"
                  referrerPolicy="no-referrer"
                />
              </NavLink>
            )}

            <button
              type="button"
              onClick={() => void handleLogout()}
              disabled={isLoggingOut}
              className="hidden sm:inline-flex rounded-xl border border-subtle p-2 text-muted hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
              title="Sign out"
              aria-label="Sign out"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* Page outlet */}
        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 max-w-7xl w-full mx-auto pb-24">
          <Outlet />
        </main>
      </div>

      {/* Floating upload progress panel */}
      <UploadProgressPanel />
    </div>
  );
}
