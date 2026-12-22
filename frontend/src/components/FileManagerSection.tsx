import { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Grid2x2,
  List,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useDeleteFiles, useFiles } from '@/hooks/useFiles';
import { useUploads } from '@/hooks/useUploads';
import { triggerFileDownload } from '@/services/api';
import type { CategoryCounts, EliteZFile, FileCategory, SortOption } from '@/types';
import { CATEGORY_LIST } from '@/utils/categories';
import { cn } from '@/utils/cn';
import { ConfirmDialog } from './ConfirmDialog';
import { EmptyState } from './EmptyState';
import { FileDetailsModal } from './FileDetailsModal';
import { FileGrid } from './FileGrid';
import { FilePreviewModal } from './FilePreviewModal';
import { FileTable } from './FileTable';
import { FilesGridSkeleton, FilesTableSkeleton } from './LoadingSkeletons';

interface FileManagerSectionProps {
  initialCategory?: FileCategory;
  externalSearch?: string;
  hideCategoryTabs?: boolean;
  title?: string;
}

const SORT_OPTIONS: Array<{ value: SortOption; label: string }> = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'name', label: 'Name (A–Z)' },
  { value: 'size', label: 'Size (largest)' },
];

export function FileManagerSection({
  initialCategory = 'all',
  externalSearch = '',
  hideCategoryTabs = false,
  title,
}: FileManagerSectionProps) {
  const [category, setCategory] = useState<FileCategory>(initialCategory);
  const [localSearch, setLocalSearch] = useState(externalSearch);
  const [debouncedSearch, setDebouncedSearch] = useState(externalSearch);
  const [sort, setSort] = useState<SortOption>('newest');
  const [viewMode, setViewMode] = useState<'list' | 'grid'>(() => {
    if (typeof window === 'undefined') return 'list';
    return window.localStorage.getItem('elitez-view') === 'grid' ? 'grid' : 'list';
  });

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [previewFile, setPreviewFile] = useState<EliteZFile | null>(null);
  const [detailsFile, setDetailsFile] = useState<EliteZFile | null>(null);
  const [deleteTargets, setDeleteTargets] = useState<EliteZFile[]>([]);

  const { addToast } = useUploads();
  const deleteMutation = useDeleteFiles();

  useEffect(() => {
    setCategory(initialCategory);
    setSelectedIds(new Set());
  }, [initialCategory]);

  useEffect(() => {
    if (externalSearch !== undefined) {
      setLocalSearch(externalSearch);
    }
  }, [externalSearch]);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(localSearch), 220);
    return () => window.clearTimeout(timer);
  }, [localSearch]);

  useEffect(() => {
    window.localStorage.setItem('elitez-view', viewMode);
  }, [viewMode]);

  const filesQuery = useFiles({
    category,
    search: debouncedSearch,
    sort,
    pageSize: 100,
  });

  const files = useMemo(() => filesQuery.data?.files ?? [], [filesQuery.data]);
  const counts: CategoryCounts | undefined = filesQuery.data?.categoryCounts;

  const allSelected =
    files.length > 0 && files.every((file) => selectedIds.has(file.id));

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (allSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(files.map((f) => f.id)));
    }
  };

  const handleDownload = (file: EliteZFile) => {
    try {
      triggerFileDownload(file);
      addToast({
        type: 'info',
        title: 'Download started',
        message: file.name,
        duration: 2800,
      });
    } catch {
      addToast({
        type: 'error',
        title: 'Download failed',
        message: `Could not download ${file.name}.`,
      });
    }
  };

  const confirmDelete = async () => {
    if (deleteTargets.length === 0) return;
    const ids = deleteTargets.map((f) => f.id);
    const result = await deleteMutation.mutateAsync(ids);

    setDeleteTargets([]);
    setSelectedIds((prev) => {
      const next = new Set(prev);
      result.succeeded.forEach((id) => next.delete(id));
      return next;
    });

    if (previewFile && result.succeeded.includes(previewFile.id)) {
      setPreviewFile(null);
    }

    if (result.succeeded.length > 0) {
      addToast({
        type: 'success',
        title:
          result.succeeded.length === 1
            ? 'File deleted'
            : `${result.succeeded.length} files deleted`,
        message: 'Removed permanently from your eliteZ Google Drive folder.',
      });
    }

    if (result.failed.length > 0) {
      addToast({
        type: 'error',
        title: `Failed to delete ${result.failed.length} file${result.failed.length > 1 ? 's' : ''}`,
        message: result.failed[0]?.error,
      });
    }
  };

  const selectedFiles = files.filter((f) => selectedIds.has(f.id));

  return (
    <section className="space-y-4">
      {/* Header & controls */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        {title && (
          <h2 className="text-lg font-semibold text-zinc-900 dark:text-white">{title}</h2>
        )}

        <div className="flex flex-wrap items-center gap-2.5 flex-1 lg:justify-end">
          {/* Search input */}
          <div className="relative flex-1 min-w-[200px] sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              type="text"
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              placeholder="Search files by name..."
              className="w-full rounded-xl border border-subtle bg-white dark:bg-brand-surface py-2 pl-9 pr-8 text-sm text-zinc-900 dark:text-white placeholder:text-muted focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/25"
            />
            {localSearch && (
              <button
                type="button"
                onClick={() => setLocalSearch('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted hover:text-zinc-900 dark:hover:text-white"
                aria-label="Clear search"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Sort dropdown */}
          <div className="relative inline-flex items-center">
            <ArrowUpDown className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-muted" />
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as SortOption)}
              aria-label="Sort files"
              className="rounded-xl border border-subtle bg-white dark:bg-brand-surface py-2 pl-8 pr-7 text-xs font-medium text-zinc-900 dark:text-white focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/25"
            >
              {SORT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          {/* Grid / List toggle */}
          <div className="inline-flex rounded-xl border border-subtle bg-white dark:bg-brand-surface p-1">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={cn(
                'rounded-lg p-1.5 transition-colors',
                viewMode === 'list'
                  ? 'bg-brand-primary text-white'
                  : 'text-muted hover:text-zinc-900 dark:hover:text-white'
              )}
              title="List view"
              aria-label="List view"
            >
              <List className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={cn(
                'rounded-lg p-1.5 transition-colors',
                viewMode === 'grid'
                  ? 'bg-brand-primary text-white'
                  : 'text-muted hover:text-zinc-900 dark:hover:text-white'
              )}
              title="Grid view"
              aria-label="Grid view"
            >
              <Grid2x2 className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Category filter chips */}
      {!hideCategoryTabs && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {CATEGORY_LIST.map((cat) => {
            const active = category === cat.id;
            const count = counts?.[cat.id] ?? 0;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setCategory(cat.id);
                  setSelectedIds(new Set());
                }}
                className={cn(
                  'inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-all',
                  active
                    ? 'border-brand-primary bg-brand-primary text-white shadow-glow-sm'
                    : 'border-subtle bg-white dark:bg-brand-surface text-muted hover:text-zinc-900 dark:hover:text-white hover:border-brand-primary/40'
                )}
              >
                <span>{cat.shortLabel}</span>
                <span
                  className={cn(
                    'rounded-md px-1.5 py-0.5 text-[10px] font-semibold tabular-nums',
                    active ? 'bg-white/20 text-white' : 'bg-black/5 dark:bg-white/[0.06]'
                  )}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Bulk actions bar */}
      {selectedFiles.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brand-primary/40 bg-brand-primary/10 px-4 py-2.5 animate-slide-up">
          <p className="text-sm font-semibold text-zinc-900 dark:text-white">
            {selectedFiles.length} file{selectedFiles.length > 1 ? 's' : ''} selected
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleSelectAll}
              className="rounded-xl border border-subtle bg-white/80 dark:bg-brand-surface px-3 py-1.5 text-xs font-medium text-zinc-900 dark:text-white hover:bg-white dark:hover:bg-brand-surface-hover"
            >
              {allSelected ? 'Deselect all' : 'Select all'}
            </button>
            <button
              type="button"
              onClick={() => setDeleteTargets(selectedFiles)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-500 transition-colors"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete selected
            </button>
          </div>
        </div>
      )}

      {/* Content states */}
      {filesQuery.isLoading ? (
        viewMode === 'grid' ? <FilesGridSkeleton /> : <FilesTableSkeleton />
      ) : filesQuery.isError ? (
        <EmptyState
          title="Could not load files"
          description={
            filesQuery.error instanceof Error
              ? filesQuery.error.message
              : 'Unable to communicate with Google Drive right now.'
          }
          action={
            <button
              type="button"
              onClick={() => void filesQuery.refetch()}
              className="rounded-xl bg-brand-primary px-4 py-2 text-sm font-semibold text-white hover:bg-brand-primary-hover transition-colors"
            >
              Retry
            </button>
          }
        />
      ) : files.length === 0 ? (
        <EmptyState
          title={debouncedSearch ? 'No matching files' : 'No files here yet'}
          description={
            debouncedSearch
              ? `Nothing matched "${debouncedSearch}". Try a different search term or filter.`
              : 'Drop files above or share an attachment from WhatsApp on your phone to see it appear instantly.'
          }
          action={
            debouncedSearch ? (
              <button
                type="button"
                onClick={() => setLocalSearch('')}
                className="rounded-xl border border-subtle px-4 py-2 text-sm font-medium text-zinc-900 dark:text-white hover:bg-black/5 dark:hover:bg-white/5"
              >
                Clear search
              </button>
            ) : undefined
          }
        />
      ) : viewMode === 'grid' ? (
        <FileGrid
          files={files}
          selectedIds={selectedIds}
          onToggleSelect={toggleSelect}
          onPreview={(file) => setPreviewFile(file)}
          onDetails={(file) => setDetailsFile(file)}
          onDownload={handleDownload}
          onDelete={(file) => setDeleteTargets([file])}
        />
      ) : (
        <FileTable
          files={files}
          selectedIds={selectedIds}
          allSelected={allSelected}
          onToggleSelect={toggleSelect}
          onToggleSelectAll={toggleSelectAll}
          onPreview={(file) => setPreviewFile(file)}
          onDetails={(file) => setDetailsFile(file)}
          onDownload={handleDownload}
          onDelete={(file) => setDeleteTargets([file])}
        />
      )}

      {/* Modals */}
      <FilePreviewModal
        file={previewFile}
        onClose={() => setPreviewFile(null)}
        onDownload={handleDownload}
        onDelete={(file) => setDeleteTargets([file])}
      />

      <FileDetailsModal
        file={detailsFile}
        onClose={() => setDetailsFile(null)}
        onPreview={(file) => setPreviewFile(file)}
        onDownload={handleDownload}
        onDelete={(file) => setDeleteTargets([file])}
      />

      <ConfirmDialog
        open={deleteTargets.length > 0}
        title={
          deleteTargets.length === 1
            ? `Delete "${deleteTargets[0]?.name}"?`
            : `Delete ${deleteTargets.length} files permanently?`
        }
        description="This permanently deletes the selected file(s) from your eliteZ Google Drive folder and frees up storage. This action cannot be undone."
        confirmLabel={deleteTargets.length === 1 ? 'Delete permanently' : `Delete ${deleteTargets.length} files`}
        danger
        loading={deleteMutation.isPending}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeleteTargets([])}
      />
    </section>
  );
}
