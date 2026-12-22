import { useState } from 'react';
import { Check, Download, Eye, Info, Trash2 } from 'lucide-react';
import { api } from '@/services/api';
import type { EliteZFile } from '@/types';
import { cn } from '@/utils/cn';
import { formatBytes, formatRelativeDate, truncateFilename } from '@/utils/format';
import { FileIcon } from './FileIcon';

interface FileGridProps {
  files: EliteZFile[];
  selectedIds: Set<string>;
  onToggleSelect: (id: string) => void;
  onPreview: (file: EliteZFile) => void;
  onDetails: (file: EliteZFile) => void;
  onDownload: (file: EliteZFile) => void;
  onDelete: (file: EliteZFile) => void;
}

function GridThumb({ file }: { file: EliteZFile }) {
  const [failed, setFailed] = useState(false);

  if (file.category === 'images' && file.previewable && !failed) {
    return (
      <img
        src={api.getDownloadUrl(file.id, true)}
        alt={file.name}
        loading="lazy"
        onError={() => setFailed(true)}
        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
      />
    );
  }

  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-2">
      <FileIcon category={file.category} extension={file.extension} size="lg" />
      <span className="rounded-md bg-black/5 dark:bg-white/[0.06] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-muted">
        {file.extension || 'FILE'}
      </span>
    </div>
  );
}

export function FileGrid({
  files,
  selectedIds,
  onToggleSelect,
  onPreview,
  onDetails,
  onDownload,
  onDelete,
}: FileGridProps) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
      {files.map((file) => {
        const selected = selectedIds.has(file.id);

        return (
          <div
            key={file.id}
            className={cn(
              'group relative flex flex-col overflow-hidden rounded-2xl surface-card transition-all duration-200',
              selected
                ? 'border-brand-primary ring-2 ring-brand-primary/30'
                : 'hover:border-brand-primary/40 hover:shadow-glow-sm'
            )}
          >
            {/* Selection checkbox */}
            <button
              type="button"
              role="checkbox"
              aria-checked={selected}
              aria-label={`Select ${file.name}`}
              onClick={(e) => {
                e.stopPropagation();
                onToggleSelect(file.id);
              }}
              className={cn(
                'absolute left-2.5 top-2.5 z-10 flex h-5 w-5 items-center justify-center rounded-md border backdrop-blur-sm transition-all',
                selected
                  ? 'border-brand-primary bg-brand-primary text-white opacity-100'
                  : 'border-white/40 bg-black/40 text-transparent opacity-100 sm:opacity-0 sm:group-hover:opacity-100'
              )}
            >
              <Check className="h-3.5 w-3.5 stroke-[3]" />
            </button>

            {/* Preview trigger area */}
            <button
              type="button"
              onClick={() => (file.previewable ? onPreview(file) : onDetails(file))}
              className="relative aspect-[4/3] w-full overflow-hidden bg-zinc-100 dark:bg-black/30"
            >
              <GridThumb file={file} />
              {file.previewable && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 transition-opacity group-hover:opacity-100">
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/15 backdrop-blur-md px-3 py-1.5 text-xs font-medium text-white">
                    <Eye className="h-3.5 w-3.5" />
                    Preview
                  </span>
                </div>
              )}
            </button>

            {/* Metadata + quick actions */}
            <div className="flex flex-1 flex-col p-3.5">
              <button
                type="button"
                onClick={() => onDetails(file)}
                className="text-left"
              >
                <p
                  className="truncate text-sm font-medium text-zinc-900 dark:text-white group-hover:text-brand-primary transition-colors"
                  title={file.name}
                >
                  {truncateFilename(file.name, 26)}
                </p>
              </button>
              <p className="mt-1 text-xs text-muted">
                {formatBytes(file.size)} · {formatRelativeDate(file.createdTime)}
              </p>

              <div className="mt-3 flex items-center justify-between border-t border-subtle pt-2.5">
                <button
                  type="button"
                  onClick={() => onDownload(file)}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-brand-primary hover:bg-brand-primary/10 transition-colors"
                  title="Download"
                >
                  <Download className="h-3.5 w-3.5" />
                  Save
                </button>
                <div className="flex items-center gap-0.5">
                  <button
                    type="button"
                    onClick={() => onDetails(file)}
                    className="rounded-lg p-1.5 text-muted hover:text-zinc-900 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
                    title="Details"
                  >
                    <Info className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(file)}
                    className="rounded-lg p-1.5 text-muted hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                    title="Delete"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
