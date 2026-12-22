import React, { useRef, useState } from 'react';
import { CloudUpload, FolderUp, ShieldCheck } from 'lucide-react';
import { SUPPORTED_EXTENSIONS_LABEL } from '@/types';
import { useUploads } from '@/hooks/useUploads';
import { cn } from '@/utils/cn';

interface UploadDropzoneProps {
  compact?: boolean;
  disabled?: boolean;
  className?: string;
}

export function UploadDropzone({ compact = false, disabled = false, className }: UploadDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const dragDepthRef = useRef(0);
  const { enqueueFiles } = useUploads();

  const handleFiles = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0 || disabled) return;
    enqueueFiles(fileList, { source: 'manual' });
    if (inputRef.current) inputRef.current.value = '';
  };

  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (disabled) return;
    dragDepthRef.current += 1;
    setIsDragging(true);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (disabled) return;
    e.dataTransfer.dropEffect = 'copy';
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current = 0;
    setIsDragging(false);
    handleFiles(e.dataTransfer.files);
  };

  return (
    <div
      role="button"
      tabIndex={disabled ? -1 : 0}
      aria-label="Drop your files here or click to upload"
      onClick={() => !disabled && inputRef.current?.click()}
      onKeyDown={(e) => {
        if (!disabled && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          inputRef.current?.click();
        }
      }}
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={cn(
        'group relative cursor-pointer overflow-hidden rounded-2xl border-2 border-dashed transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-brand-primary/50',
        isDragging
          ? 'border-brand-primary bg-brand-primary/10 shadow-glow scale-[1.005]'
          : 'border-zinc-300 dark:border-brand-border bg-white dark:bg-brand-surface hover:border-brand-primary/60 hover:bg-brand-primary/[0.03]',
        disabled && 'pointer-events-none opacity-60',
        compact ? 'p-5' : 'p-8 sm:p-10',
        className
      )}
    >
      <input
        ref={inputRef}
        type="file"
        multiple
        className="hidden"
        onChange={(e) => handleFiles(e.target.files)}
        aria-hidden="true"
      />

      <div
        className={cn(
          'pointer-events-none flex items-center text-center',
          compact ? 'flex-row justify-between gap-4 text-left' : 'flex-col justify-center gap-3'
        )}
      >
        <div className={cn('flex items-center gap-4', !compact && 'flex-col')}>
          <div
            className={cn(
              'flex items-center justify-center rounded-2xl transition-all duration-200',
              isDragging
                ? 'bg-brand-primary text-white scale-110'
                : 'bg-brand-primary/15 text-brand-primary group-hover:bg-brand-primary group-hover:text-white',
              compact ? 'h-12 w-12 shrink-0' : 'h-16 w-16'
            )}
          >
            <CloudUpload className={compact ? 'h-6 w-6' : 'h-8 w-8'} />
          </div>
          <div>
            <p className={cn('font-semibold text-zinc-900 dark:text-white', compact ? 'text-base' : 'text-lg sm:text-xl')}>
              Drop your files here.
            </p>
            <p className="mt-1 text-sm text-muted">
              Or <span className="text-brand-primary font-medium">click to upload</span> multiple files directly to Google Drive.
            </p>
          </div>
        </div>

        {compact ? (
          <span className="hidden sm:inline-flex items-center gap-2 rounded-xl bg-brand-primary px-4 py-2.5 text-sm font-semibold text-white shadow-glow-sm">
            <FolderUp className="h-4 w-4" />
            Choose Files
          </span>
        ) : (
          <div className="mt-2 flex flex-col items-center gap-2">
            <p className="max-w-xl text-xs text-muted leading-relaxed">
              {SUPPORTED_EXTENSIONS_LABEL}
            </p>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-subtle bg-black/5 dark:bg-white/[0.03] px-3 py-1 text-[11px] font-medium text-muted">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
              Direct resumable upload · Private eliteZ Drive folder
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
