import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  CloudUpload,
  FolderOpen,
  Loader2,
  RotateCcw,
  Share2,
  XCircle,
} from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { useUploads } from '@/hooks/useUploads';
import { formatBytes, truncateFilename } from '@/utils/format';
import {
  getSharedQueueItems,
  queueItemToFile,
  removeSharedQueueItem,
} from '@/utils/shareQueue';
import { cn } from '@/utils/cn';

interface SharedEntry {
  taskId: string;
  queueId?: string;
  name: string;
  size: number;
}

export function ShareTargetPage() {
  const [searchParams] = useSearchParams();
  const filePickerRef = useRef<HTMLInputElement>(null);
  const loadedRef = useRef(false);

  const [loadingQueue, setLoadingQueue] = useState(true);
  const [entries, setEntries] = useState<SharedEntry[]>([]);
  const [queueError, setQueueError] = useState<string | null>(null);

  const { tasks, enqueueFiles, retryTask } = useUploads();

  const sourceError = searchParams.get('error');
  const fallbackUploadedCount = Number(searchParams.get('uploaded') || 0);

  const loadAndStartQueue = useCallback(async () => {
    setLoadingQueue(true);
    setQueueError(null);
    try {
      const items = await getSharedQueueItems();
      if (items.length === 0) {
        setLoadingQueue(false);
        return;
      }

      const filesToUpload: Array<{ queueId: string; file: File }> = [];
      for (const item of items) {
        const file = queueItemToFile(item);
        if (file) {
          filesToUpload.push({ queueId: item.id, file });
        } else {
          await removeSharedQueueItem(item.id).catch(() => undefined);
        }
      }

      if (filesToUpload.length === 0) {
        setLoadingQueue(false);
        return;
      }

      const createdEntries: SharedEntry[] = [];
      filesToUpload.forEach(({ queueId, file }) => {
        const created = enqueueFiles([file], {
          source: 'whatsapp-share',
          onFileComplete: () => {
            void removeSharedQueueItem(queueId).catch(() => undefined);
          },
        });
        if (created[0]) {
          createdEntries.push({
            taskId: created[0].id,
            queueId,
            name: created[0].fileName,
            size: created[0].size,
          });
        }
      });

      setEntries((prev) => [...prev, ...createdEntries]);
    } catch (err) {
      setQueueError(
        err instanceof Error ? err.message : 'Unable to read shared files from browser storage.'
      );
    } finally {
      setLoadingQueue(false);
    }
  }, [enqueueFiles]);

  useEffect(() => {
    if (loadedRef.current) return;
    loadedRef.current = true;
    void loadAndStartQueue();
  }, [loadAndStartQueue]);

  const handleFallbackPick = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const created = enqueueFiles(fileList, { source: 'whatsapp-share' });
    setEntries((prev) => [
      ...prev,
      ...created.map((t) => ({
        taskId: t.id,
        name: t.fileName,
        size: t.size,
      })),
    ]);
  };

  const trackedTasks = entries
    .map((entry) => tasks.find((t) => t.id === entry.taskId))
    .filter((t): t is NonNullable<typeof t> => Boolean(t));

  const allCompleted =
    trackedTasks.length > 0 && trackedTasks.every((t) => t.status === 'completed');
  const hasFailures = trackedTasks.some((t) => t.status === 'failed');

  const handleReturnToWhatsApp = () => {
    if (window.history.length > 1) {
      window.history.back();
    } else {
      window.close();
    }
  };

  return (
    <div className="mx-auto max-w-lg space-y-6 animate-fade-in py-4">
      <div className="text-center">
        <div
          className={cn(
            'mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl',
            allCompleted
              ? 'bg-emerald-500/15 text-emerald-400'
              : hasFailures
                ? 'bg-rose-500/15 text-rose-400'
                : 'bg-brand-primary/15 text-brand-primary'
          )}
        >
          {allCompleted ? (
            <CheckCircle2 className="h-8 w-8" />
          ) : loadingQueue ? (
            <Loader2 className="h-8 w-8 animate-spin" />
          ) : (
            <Share2 className="h-8 w-8" />
          )}
        </div>

        <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-white">
          {allCompleted
            ? 'Sent to eliteZ!'
            : fallbackUploadedCount > 0 && entries.length === 0
              ? `${fallbackUploadedCount} file${fallbackUploadedCount > 1 ? 's' : ''} uploaded!`
              : entries.length > 0
                ? 'Uploading shared files...'
                : 'Share to eliteZ'}
        </h1>
        <p className="mt-1.5 text-sm text-muted">
          {allCompleted
            ? 'Your files are safely stored in your private Google Drive folder and ready on your laptop.'
            : entries.length > 0
              ? 'Keep this screen open until the transfer finishes.'
              : 'Receive attachments directly from WhatsApp or choose files below.'}
        </p>
      </div>

      {(sourceError || queueError) && (
        <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs text-rose-300 flex items-start gap-2.5">
          <XCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-400" />
          <span>
            {queueError ||
              (sourceError === 'no_files'
                ? 'No file attachment was detected in that share request. Use the picker below.'
                : 'Could not receive the shared file automatically. Please select it manually below.')}
          </span>
        </div>
      )}

      {/* Per-file progress list */}
      {trackedTasks.length > 0 && (
        <div className="surface-card rounded-2xl divide-y divide-subtle overflow-hidden">
          {trackedTasks.map((task) => {
            const isActive =
              task.status === 'queued' ||
              task.status === 'initializing' ||
              task.status === 'uploading' ||
              task.status === 'retrying';

            return (
              <div key={task.id} className="p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p
                      className="truncate text-sm font-semibold text-zinc-900 dark:text-white"
                      title={task.fileName}
                    >
                      {truncateFilename(task.fileName, 36)}
                    </p>
                    <p className="mt-0.5 text-xs text-muted">
                      {task.status === 'completed' && `Uploaded · ${formatBytes(task.size)}`}
                      {task.status === 'initializing' && 'Preparing secure Drive upload...'}
                      {task.status === 'queued' && `Queued · ${formatBytes(task.size)}`}
                      {task.status === 'uploading' &&
                        `${formatBytes(task.uploadedBytes)} / ${formatBytes(task.size)} (${task.progress}%)`}
                      {task.status === 'retrying' &&
                        `Network retry ${task.attempt}/3 · ${formatBytes(task.size)}`}
                      {task.status === 'failed' && (
                        <span className="text-rose-400">{task.error || 'Upload failed'}</span>
                      )}
                      {task.status === 'cancelled' && 'Cancelled'}
                    </p>
                  </div>

                  {task.status === 'completed' && (
                    <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0" />
                  )}
                  {isActive && (
                    <Loader2 className="h-5 w-5 animate-spin text-brand-primary shrink-0" />
                  )}
                  {task.status === 'failed' && (
                    <button
                      type="button"
                      onClick={() => retryTask(task.id)}
                      className="inline-flex items-center gap-1 rounded-lg bg-brand-primary/15 px-2.5 py-1.5 text-xs font-semibold text-brand-primary hover:bg-brand-primary/25"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Retry
                    </button>
                  )}
                </div>

                <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-white/10">
                  <div
                    className={cn(
                      'h-full rounded-full transition-all duration-300',
                      task.status === 'completed'
                        ? 'bg-emerald-500'
                        : task.status === 'failed'
                          ? 'bg-rose-500'
                          : task.status === 'retrying'
                            ? 'bg-amber-500'
                            : 'bg-gradient-to-r from-brand-primary to-brand-secondary'
                    )}
                    style={{
                      width: `${
                        task.status === 'completed'
                          ? 100
                          : task.status === 'initializing'
                            ? 12
                            : task.progress
                      }%`,
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Action buttons */}
      <input
        ref={filePickerRef}
        type="file"
        multiple
        className="hidden"
        onChange={(e) => {
          handleFallbackPick(e.target.files);
          e.target.value = '';
        }}
      />

      <div className="grid gap-3">
        <button
          type="button"
          onClick={() => filePickerRef.current?.click()}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-brand-primary to-brand-secondary px-5 py-3.5 text-sm font-semibold text-white shadow-glow transition-opacity hover:opacity-95"
        >
          <CloudUpload className="h-4.5 w-4.5" />
          {entries.length > 0 ? 'Upload More Files' : 'Select Files to Upload'}
        </button>

        {allCompleted && (
          <button
            type="button"
            onClick={handleReturnToWhatsApp}
            className="flex w-full items-center justify-center gap-2 rounded-2xl border border-subtle bg-white dark:bg-brand-surface px-5 py-3 text-sm font-semibold text-zinc-900 dark:text-white hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            Return to WhatsApp / Done
          </button>
        )}

        <Link
          to="/"
          className="flex w-full items-center justify-center gap-2 rounded-2xl border border-subtle px-5 py-3 text-sm font-medium text-muted hover:text-zinc-900 dark:hover:text-white transition-colors"
        >
          <FolderOpen className="h-4 w-4" />
          Open Dashboard
        </Link>
      </div>
    </div>
  );
}
