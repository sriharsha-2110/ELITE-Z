import { Download, Eye, Trash2, X } from 'lucide-react';
import type { EliteZFile } from '@/types';
import { getCategoryMeta } from '@/utils/categories';
import { formatBytes, formatDate } from '@/utils/format';
import { FileIcon } from './FileIcon';

interface FileDetailsModalProps {
  file: EliteZFile | null;
  onClose: () => void;
  onPreview: (file: EliteZFile) => void;
  onDownload: (file: EliteZFile) => void;
  onDelete: (file: EliteZFile) => void;
}

export function FileDetailsModal({
  file,
  onClose,
  onPreview,
  onDownload,
  onDelete,
}: FileDetailsModalProps) {
  if (!file) return null;

  const categoryMeta = getCategoryMeta(file.category);

  const rows = [
    { label: 'File Name', value: file.name },
    { label: 'Category', value: categoryMeta.label },
    { label: 'Extension', value: file.extension ? `.${file.extension}` : 'None' },
    { label: 'MIME Type', value: file.mimeType },
    { label: 'Size', value: `${formatBytes(file.size)} (${file.size.toLocaleString()} bytes)` },
    { label: 'Uploaded', value: formatDate(file.createdTime) },
    { label: 'Last Modified', value: formatDate(file.modifiedTime) },
    { label: 'Drive File ID', value: file.id },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label="File details"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl surface-card p-6 shadow-2xl animate-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3.5">
            <FileIcon category={file.category} extension={file.extension} size="lg" />
            <div className="min-w-0">
              <h2 className="truncate text-base font-semibold text-zinc-900 dark:text-white" title={file.name}>
                {file.name}
              </h2>
              <p className="mt-0.5 text-xs text-muted">
                Stored privately in Google Drive · eliteZ folder
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-muted hover:text-zinc-900 dark:hover:text-white transition-colors"
            aria-label="Close details"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        <dl className="mt-5 divide-y divide-subtle rounded-xl border border-subtle bg-black/[0.02] dark:bg-white/[0.02]">
          {rows.map((row) => (
            <div key={row.label} className="grid grid-cols-3 gap-3 px-4 py-2.5 text-xs">
              <dt className="font-medium text-muted">{row.label}</dt>
              <dd className="col-span-2 break-all text-zinc-900 dark:text-white font-medium">
                {row.value}
              </dd>
            </div>
          ))}
        </dl>

        <div className="mt-6 flex flex-wrap items-center justify-end gap-2">
          {file.previewable && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onPreview(file);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-subtle px-4 py-2 text-xs font-semibold text-zinc-900 dark:text-white hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
            >
              <Eye className="h-3.5 w-3.5 text-brand-primary" />
              Preview
            </button>
          )}
          <button
            type="button"
            onClick={() => onDownload(file)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand-primary px-4 py-2 text-xs font-semibold text-white hover:bg-brand-primary-hover transition-colors"
          >
            <Download className="h-3.5 w-3.5" />
            Download
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onDelete(file);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-rose-500/15 px-4 py-2 text-xs font-semibold text-rose-400 hover:bg-rose-500/25 transition-colors"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete
          </button>
        </div>
      </div>
    </div>
  );
}
