import { useRef } from 'react';
import {
  Camera,
  CloudUpload,
  FileUp,
  Share2,
  Smartphone,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { PwaInstallBanner } from '@/components/PwaInstallBanner';
import { StorageBar } from '@/components/StorageBar';
import { useStorage } from '@/hooks/useStorage';
import { useUploads } from '@/hooks/useUploads';
import { SUPPORTED_EXTENSIONS_LABEL } from '@/types';

export function MobileUploadPage() {
  const anyFileRef = useRef<HTMLInputElement>(null);
  const mediaRef = useRef<HTMLInputElement>(null);
  const { enqueueFiles } = useUploads();
  const { data: storage } = useStorage();

  const handleSelected = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    enqueueFiles(fileList, { source: 'manual' });
  };

  return (
    <div className="mx-auto max-w-xl space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-white">
          Mobile Upload
        </h1>
        <p className="mt-1 text-sm text-muted">
          Send files straight from your phone to your laptop via Google Drive.
        </p>
      </div>

      <PwaInstallBanner />

      {/* Big touch-friendly upload trigger */}
      <div className="surface-card rounded-3xl p-6 text-center space-y-5">
        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br from-brand-primary to-brand-secondary text-white shadow-glow">
          <CloudUpload className="h-10 w-10" />
        </div>

        <div>
          <h2 className="text-lg font-semibold text-zinc-900 dark:text-white">
            Select files to transfer
          </h2>
          <p className="mt-1 text-xs text-muted leading-relaxed">
            {SUPPORTED_EXTENSIONS_LABEL}
          </p>
        </div>

        <input
          ref={anyFileRef}
          type="file"
          multiple
          className="hidden"
          onChange={(e) => {
            handleSelected(e.target.files);
            e.target.value = '';
          }}
        />
        <input
          ref={mediaRef}
          type="file"
          accept="image/*,video/*"
          multiple
          className="hidden"
          onChange={(e) => {
            handleSelected(e.target.files);
            e.target.value = '';
          }}
        />

        <div className="grid gap-3">
          <button
            type="button"
            disabled={storage?.isFull}
            onClick={() => anyFileRef.current?.click()}
            className="flex w-full items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-r from-brand-primary to-brand-secondary px-6 py-4 text-base font-semibold text-white shadow-glow transition-transform active:scale-[0.98] disabled:opacity-60"
          >
            <FileUp className="h-5 w-5" />
            Choose Documents or Files
          </button>

          <button
            type="button"
            disabled={storage?.isFull}
            onClick={() => mediaRef.current?.click()}
            className="flex w-full items-center justify-center gap-2.5 rounded-2xl border border-subtle bg-black/[0.03] dark:bg-white/[0.04] px-6 py-3.5 text-sm font-semibold text-zinc-900 dark:text-white hover:bg-black/[0.06] dark:hover:bg-white/[0.08] transition-colors disabled:opacity-60"
          >
            <Camera className="h-4.5 w-4.5 text-brand-primary" />
            Pick Photos or Videos
          </button>
        </div>
      </div>

      {/* WhatsApp Share instructions */}
      <div className="surface-card rounded-2xl p-5 space-y-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
            <Share2 className="h-4 w-4" />
          </div>
          <h3 className="text-sm font-semibold text-zinc-900 dark:text-white">
            Share directly from WhatsApp
          </h3>
        </div>
        <ol className="space-y-2 text-xs text-muted leading-relaxed list-decimal list-inside">
          <li>Install eliteZ as an app on Android Chrome (Add to Home screen).</li>
          <li>Open any PDF, image, video, audio, or document in WhatsApp.</li>
          <li>Tap <strong className="text-zinc-900 dark:text-white">Share</strong> and choose <strong className="text-brand-primary">eliteZ</strong>.</li>
          <li>Your file uploads automatically to your private Google Drive folder.</li>
          <li>Open eliteZ on your laptop to download immediately.</li>
        </ol>
        <div className="pt-1">
          <Link
            to="/files"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-primary hover:underline"
          >
            <Smartphone className="h-3.5 w-3.5" />
            Browse uploaded files
          </Link>
        </div>
      </div>

      <StorageBar storage={storage} compact />
    </div>
  );
}
