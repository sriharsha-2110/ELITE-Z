import { useEffect, useState } from 'react';
import { Download, Loader2, Trash2, X } from 'lucide-react';
import { api } from '@/services/api';
import type { EliteZFile } from '@/types';
import { formatBytes, formatDate } from '@/utils/format';

interface FilePreviewModalProps {
  file: EliteZFile | null;
  onClose: () => void;
  onDownload: (file: EliteZFile) => void;
  onDelete: (file: EliteZFile) => void;
}

export function FilePreviewModal({
  file,
  onClose,
  onDownload,
  onDelete,
}: FilePreviewModalProps) {
  const [textContent, setTextContent] = useState<string | null>(null);
  const [textLoading, setTextLoading] = useState(false);
  const [textError, setTextError] = useState<string | null>(null);

  useEffect(() => {
    if (!file) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [file, onClose]);

  useEffect(() => {
    if (!file || file.previewType !== 'text') {
      setTextContent(null);
      setTextError(null);
      return;
    }

    let cancelled = false;
    setTextLoading(true);
    setTextError(null);

    fetch(api.getDownloadUrl(file.id, true), { credentials: 'include' })
      .then(async (res) => {
        if (!res.ok) throw new Error('Unable to load text preview.');
        const text = await res.text();
        if (!cancelled) {
          setTextContent(text.slice(0, 100_000));
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setTextError(err instanceof Error ? err.message : 'Preview unavailable.');
        }
      })
      .finally(() => {
        if (!cancelled) setTextLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [file]);

  if (!file) return null;

  const previewUrl = api.getDownloadUrl(file.id, true);

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-black/85 backdrop-blur-md animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label={`Preview ${file.name}`}
      onClick={onClose}
    >
      {/* Top toolbar */}
      <div
        className="flex items-center justify-between gap-3 border-b border-white/10 bg-[#0B0B0F]/90 px-4 py-3 sm:px-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-white">{file.name}</p>
          <p className="text-xs text-brand-muted">
            {formatBytes(file.size)} · {formatDate(file.createdTime)}
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => onDownload(file)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand-primary px-3.5 py-2 text-xs font-semibold text-white hover:bg-brand-primary-hover transition-colors"
          >
            <Download className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Download</span>
          </button>
          <button
            type="button"
            onClick={() => onDelete(file)}
            className="rounded-xl p-2 text-brand-muted hover:text-rose-400 hover:bg-rose-500/15 transition-colors"
            title="Delete file"
            aria-label="Delete file"
          >
            <Trash2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-brand-muted hover:text-white hover:bg-white/10 transition-colors"
            title="Close preview"
            aria-label="Close preview"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Preview stage */}
      <div
        className="flex flex-1 items-center justify-center overflow-auto p-4 sm:p-6"
        onClick={onClose}
      >
        <div
          className="flex h-full w-full max-w-6xl items-center justify-center"
          onClick={(e) => e.stopPropagation()}
        >
          {file.previewType === 'image' && (
            <img
              src={previewUrl}
              alt={file.name}
              className="max-h-full max-w-full rounded-xl object-contain shadow-2xl"
            />
          )}

          {file.previewType === 'pdf' && (
            <iframe
              src={previewUrl}
              title={file.name}
              className="h-full w-full rounded-xl border border-white/10 bg-white shadow-2xl"
            />
          )}

          {file.previewType === 'video' && (
            <video
              src={previewUrl}
              controls
              autoPlay
              className="max-h-full max-w-full rounded-xl bg-black shadow-2xl"
            />
          )}

          {file.previewType === 'audio' && (
            <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#15151D] p-8 text-center shadow-2xl">
              <p className="mb-4 truncate text-sm font-semibold text-white">{file.name}</p>
              <audio src={previewUrl} controls className="w-full" />
            </div>
          )}

          {file.previewType === 'text' && (
            <div className="h-full w-full overflow-auto rounded-2xl border border-white/10 bg-[#15151D] p-5 shadow-2xl">
              {textLoading ? (
                <div className="flex h-full items-center justify-center text-sm text-brand-muted gap-2">
                  <Loader2 className="h-4 w-4 animate-spin text-brand-primary" />
                  Loading text preview...
                </div>
              ) : textError ? (
                <p className="text-sm text-rose-400">{textError}</p>
              ) : (
                <pre className="whitespace-pre-wrap break-words font-mono text-xs sm:text-sm text-zinc-200 leading-relaxed">
                  {textContent}
                </pre>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
