import React, {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
} from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { uploadFileResumable } from '@/services/upload';
import { DEFAULT_MAX_FILE_SIZE_BYTES, type ToastItem, type UploadTask } from '@/types';
import { formatBytes } from '@/utils/format';

interface UploadOptions {
  source?: 'manual' | 'whatsapp-share';
  onFileComplete?: (file: File, task: UploadTask) => void;
  onFileError?: (file: File, error: string) => void;
}

interface UploadsContextValue {
  tasks: UploadTask[];
  toasts: ToastItem[];
  hasActiveUploads: boolean;
  enqueueFiles: (files: File[] | FileList, options?: UploadOptions) => UploadTask[];
  retryTask: (taskId: string) => void;
  cancelTask: (taskId: string) => void;
  clearCompleted: () => void;
  removeTask: (taskId: string) => void;
  addToast: (toast: Omit<ToastItem, 'id'>) => void;
  dismissToast: (id: string) => void;
}

const UploadsContext = createContext<UploadsContextValue | null>(null);

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function UploadsProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const [tasks, setTasks] = useState<UploadTask[]>([]);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const controllersRef = useRef<Map<string, AbortController>>(new Map());
  const optionsRef = useRef<Map<string, UploadOptions>>(new Map());

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback(
    (toast: Omit<ToastItem, 'id'>) => {
      const id = makeId('toast');
      const item: ToastItem = { ...toast, id };
      setToasts((prev) => [...prev.slice(-4), item]);
      const duration = toast.duration ?? (toast.type === 'error' ? 6000 : 4000);
      if (duration > 0) {
        window.setTimeout(() => {
          dismissToast(id);
        }, duration);
      }
    },
    [dismissToast]
  );

  const patchTask = useCallback((id: string, patch: Partial<UploadTask>) => {
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  }, []);

  const runTask = useCallback(
    async (task: UploadTask, options?: UploadOptions) => {
      const controller = new AbortController();
      controllersRef.current.set(task.id, controller);

      patchTask(task.id, {
        status: 'initializing',
        error: undefined,
        progress: 0,
        uploadedBytes: 0,
      });

      try {
        const result = await uploadFileResumable(
          task.file,
          {
            onSession: (session) => {
              patchTask(task.id, {
                status: 'uploading',
                fileName: session.fileName,
                renamed: session.renamed,
                mimeType: session.mimeType,
              });
            },
            onProgress: (uploadedBytes, _totalBytes, percent) => {
              patchTask(task.id, {
                status: 'uploading',
                uploadedBytes,
                progress: percent,
              });
            },
            onRetry: (attempt) => {
              patchTask(task.id, {
                status: 'retrying',
                attempt,
              });
            },
          },
          controller.signal
        );

        const completedTask: UploadTask = {
          ...task,
          fileName: result.fileName,
          renamed: result.renamed,
          progress: 100,
          uploadedBytes: task.size,
          status: 'completed',
          driveFileId: result.driveFileId,
        };

        patchTask(task.id, completedTask);
        queryClient.invalidateQueries({ queryKey: ['files'] });
        queryClient.invalidateQueries({ queryKey: ['storage'] });

        addToast({
          type: 'success',
          title: result.renamed ? 'Uploaded (renamed duplicate)' : 'Upload complete',
          message: result.renamed
            ? `Saved as "${result.fileName}" in eliteZ.`
            : `"${result.fileName}" is now in your eliteZ Drive folder.`,
        });

        options?.onFileComplete?.(task.file, completedTask);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          patchTask(task.id, { status: 'cancelled', error: 'Cancelled by user' });
          return;
        }
        const message =
          err instanceof Error ? err.message : 'Upload failed. Please try again.';
        patchTask(task.id, { status: 'failed', error: message });
        addToast({
          type: 'error',
          title: `Failed to upload ${task.originalName}`,
          message,
        });
        options?.onFileError?.(task.file, message);
      } finally {
        controllersRef.current.delete(task.id);
      }
    },
    [addToast, patchTask, queryClient]
  );

  const enqueueFiles = useCallback(
    (fileInput: File[] | FileList, options?: UploadOptions): UploadTask[] => {
      const files = Array.from(fileInput);
      if (files.length === 0) return [];

      const created: UploadTask[] = [];
      for (const file of files) {
        const id = makeId('upl');
        const safeName = file.name || `upload-${Date.now()}`;
        const mimeType = file.type || 'application/octet-stream';

        if (file.size > DEFAULT_MAX_FILE_SIZE_BYTES) {
          const errorMsg = `Exceeds maximum single-file size (${formatBytes(DEFAULT_MAX_FILE_SIZE_BYTES)}).`;
          const failedTask: UploadTask = {
            id,
            file,
            fileName: safeName,
            originalName: safeName,
            renamed: false,
            size: file.size,
            mimeType,
            progress: 0,
            uploadedBytes: 0,
            status: 'failed',
            error: errorMsg,
            attempt: 0,
            startedAt: Date.now(),
            source: options?.source ?? 'manual',
          };
          created.push(failedTask);
          addToast({
            type: 'error',
            title: `${safeName} is too large`,
            message: errorMsg,
          });
          options?.onFileError?.(file, errorMsg);
          continue;
        }

        const task: UploadTask = {
          id,
          file,
          fileName: safeName,
          originalName: safeName,
          renamed: false,
          size: file.size,
          mimeType,
          progress: 0,
          uploadedBytes: 0,
          status: 'queued',
          attempt: 0,
          startedAt: Date.now(),
          source: options?.source ?? 'manual',
        };
        created.push(task);
        if (options) {
          optionsRef.current.set(id, options);
        }
      }

      setTasks((prev) => [...created, ...prev]);

      // Start eligible uploads asynchronously (limit concurrency to avoid mobile bandwidth contention)
      const eligible = created.filter((t) => t.status === 'queued');
      const runBatch = async () => {
        const concurrency = 2;
        let idx = 0;
        const worker = async () => {
          while (idx < eligible.length) {
            const current = eligible[idx++];
            await runTask(current, optionsRef.current.get(current.id));
          }
        };
        await Promise.all(
          Array.from({ length: Math.min(concurrency, eligible.length) }, () => worker())
        );
      };
      void runBatch();

      return created;
    },
    [addToast, runTask]
  );

  const retryTask = useCallback(
    (taskId: string) => {
      const target = tasks.find((t) => t.id === taskId);
      if (!target) return;
      void runTask(target, optionsRef.current.get(taskId));
    },
    [runTask, tasks]
  );

  const cancelTask = useCallback((taskId: string) => {
    const controller = controllersRef.current.get(taskId);
    if (controller) {
      controller.abort();
      controllersRef.current.delete(taskId);
    } else {
      setTasks((prev) =>
        prev.map((t) =>
          t.id === taskId ? { ...t, status: 'cancelled', error: 'Cancelled by user' } : t
        )
      );
    }
  }, []);

  const clearCompleted = useCallback(() => {
    setTasks((prev) =>
      prev.filter((t) => t.status !== 'completed' && t.status !== 'cancelled')
    );
  }, []);

  const removeTask = useCallback((taskId: string) => {
    controllersRef.current.get(taskId)?.abort();
    controllersRef.current.delete(taskId);
    optionsRef.current.delete(taskId);
    setTasks((prev) => prev.filter((t) => t.id !== taskId));
  }, []);

  const hasActiveUploads = tasks.some(
    (t) => t.status === 'queued' || t.status === 'initializing' || t.status === 'uploading' || t.status === 'retrying'
  );

  return (
    <UploadsContext.Provider
      value={{
        tasks,
        toasts,
        hasActiveUploads,
        enqueueFiles,
        retryTask,
        cancelTask,
        clearCompleted,
        removeTask,
        addToast,
        dismissToast,
      }}
    >
      {children}
    </UploadsContext.Provider>
  );
}

export function useUploads(): UploadsContextValue {
  const ctx = useContext(UploadsContext);
  if (!ctx) throw new Error('useUploads must be used inside UploadsProvider');
  return ctx;
}
