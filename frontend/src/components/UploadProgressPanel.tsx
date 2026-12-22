import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Loader2,
  RotateCcw,
  X,
  XCircle,
} from 'lucide-react';
import { useState } from 'react';
import { useUploads } from '@/hooks/useUploads';
import { formatBytes, truncateFilename } from '@/utils/format';
import { cn } from '@/utils/cn';

export function UploadProgressPanel() {
  const { tasks, retryTask, cancelTask, clearCompleted, removeTask } = useUploads();
  const [collapsed, setCollapsed] = useState(false);

  if (tasks.length === 0) return null;

  const activeCount = tasks.filter(
    (t) => t.status === 'queued' || t.status === 'initializing' || t.status === 'uploading' || t.status === 'retrying'
  ).length;
  const completedCount = tasks.filter((t) => t.status === 'completed').length;
  const failedCount = tasks.filter((t) => t.status === 'failed').length;

  return (
    <div className="fixed bottom-4 right-4 z-40 w-[calc(100vw-2rem)] max-w-sm rounded-2xl surface-card shadow-2xl overflow-hidden animate-slide-up">
      <div className="flex items-center justify-between border-b border-subtle px-4 py-3">
        <button
          type="button"
          onClick={() => setCollapsed((v) => !v)}
          className="flex items-center gap-2 text-left text-sm font-semibold text-zinc-900 dark:text-white"
        >
          {activeCount > 0 ? (
            <Loader2 className="h-4 w-4 animate-spin text-brand-primary" />
          ) : failedCount > 0 ? (
            <XCircle className="h-4 w-4 text-rose-400" />
          ) : (
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          )}
          <span>
            {activeCount > 0
              ? `Uploading ${activeCount} file${activeCount > 1 ? 's' : ''}...`
              : failedCount > 0
                ? `${failedCount} failed · ${completedCount} done`
                : `${completedCount} upload${completedCount > 1 ? 's' : ''} complete`}
          </span>
          {collapsed ? (
            <ChevronUp className="h-4 w-4 text-muted" />
          ) : (
            <ChevronDown className="h-4 w-4 text-muted" />
          )}
        </button>

        {activeCount === 0 && (
          <button
            type="button"
            onClick={clearCompleted}
            className="text-xs font-medium text-muted hover:text-zinc-900 dark:hover:text-white transition-colors"
          >
            Clear
          </button>
        )}
      </div>

      {!collapsed && (
        <ul className="max-h-64 divide-y divide-subtle overflow-y-auto">
          {tasks.slice(0, 12).map((task) => {
            const isActive =
              task.status === 'queued' ||
              task.status === 'initializing' ||
              task.status === 'uploading' ||
              task.status === 'retrying';

            return (
              <li key={task.id} className="px-4 py-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p
                      className="truncate text-xs font-medium text-zinc-900 dark:text-white"
                      title={task.fileName}
                    >
                      {truncateFilename(task.fileName, 34)}
                    </p>
                    <p className="mt-0.5 text-[11px] text-muted">
                      {task.status === 'initializing' && 'Preparing Drive session...'}
                      {task.status === 'queued' && `Queued · ${formatBytes(task.size)}`}
                      {task.status === 'uploading' &&
                        `${formatBytes(task.uploadedBytes)} / ${formatBytes(task.size)} · ${task.progress}%`}
                      {task.status === 'retrying' &&
                        `Connection interrupted · Retry ${task.attempt}/3`}
                      {task.status === 'completed' && `Saved · ${formatBytes(task.size)}`}
                      {task.status === 'cancelled' && 'Cancelled'}
                      {task.status === 'failed' && (
                        <span className="text-rose-400">{task.error || 'Upload failed'}</span>
                      )}
                    </p>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {task.status === 'failed' && (
                      <button
                        type="button"
                        onClick={() => retryTask(task.id)}
                        className="rounded-lg p-1.5 text-brand-primary hover:bg-brand-primary/15 transition-colors"
                        title="Retry upload"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                      </button>
                    )}
                    {isActive ? (
                      <button
                        type="button"
                        onClick={() => cancelTask(task.id)}
                        className="rounded-lg p-1.5 text-muted hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                        title="Cancel upload"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => removeTask(task.id)}
                        className="rounded-lg p-1.5 text-muted hover:text-zinc-900 dark:hover:text-white transition-colors"
                        title="Dismiss"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {(isActive || task.status === 'completed') && (
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-white/10">
                    <div
                      className={cn(
                        'h-full rounded-full transition-all duration-300',
                        task.status === 'completed'
                          ? 'bg-emerald-500'
                          : task.status === 'retrying'
                            ? 'bg-amber-500'
                            : 'bg-gradient-to-r from-brand-primary to-brand-secondary'
                      )}
                      style={{
                        width: `${
                          task.status === 'initializing'
                            ? 10
                            : task.status === 'completed'
                              ? 100
                              : task.progress
                        }%`,
                      }}
                    />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
