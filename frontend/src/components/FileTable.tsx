import { useState } from 'react';
import {
  Check,
  Download,
  Eye,
  Info,
  MoreVertical,
  Trash2,
} from 'lucide-react';
import type { EliteZFile } from '@/types';
import { cn } from '@/utils/cn';
import { formatBytes, formatDate, truncateFilename } from '@/utils/format';
import { FileIcon } from './FileIcon';

interface FileTableProps {
  files: EliteZFile[];
  selectedIds: Set<string>;
  allSelected: boolean;
  onToggleSelect: (id: string) => void;
  onToggleSelectAll: () => void;
  onPreview: (file: EliteZFile) => void;
  onDetails: (file: EliteZFile) => void;
  onDownload: (file: EliteZFile) => void;
  onDelete: (file: EliteZFile) => void;
}

export function FileTable({
  files,
  selectedIds,
  allSelected,
  onToggleSelect,
  onToggleSelectAll,
  onPreview,
  onDetails,
  onDownload,
  onDelete,
}: FileTableProps) {
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  return (
    <div className="surface-card rounded-2xl overflow-visible">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-subtle text-[11px] font-semibold uppercase tracking-wider text-muted">
              <th className="w-12 py-3.5 pl-4 pr-2">
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={allSelected}
                  aria-label="Select all files"
                  onClick={onToggleSelectAll}
                  className={cn(
                    'flex h-4.5 w-4.5 items-center justify-center rounded-md border transition-colors',
                    allSelected
                      ? 'border-brand-primary bg-brand-primary text-white'
                      : 'border-zinc-400/50 dark:border-white/20 hover:border-brand-primary'
                  )}
                >
                  {allSelected && <Check className="h-3 w-3 stroke-[3]" />}
                </button>
              </th>
              <th className="py-3.5 px-3">Name</th>
              <th className="hidden sm:table-cell py-3.5 px-3 w-24">Type</th>
              <th className="hidden sm:table-cell py-3.5 px-3 w-28">Size</th>
              <th className="hidden md:table-cell py-3.5 px-3 w-44">Uploaded</th>
              <th className="py-3.5 pl-2 pr-4 w-32 text-right">Actions</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-subtle text-sm">
            {files.map((file) => {
              const selected = selectedIds.has(file.id);
              const menuOpen = openMenuId === file.id;

              return (
                <tr
                  key={file.id}
                  className={cn(
                    'group transition-colors',
                    selected
                      ? 'bg-brand-primary/[0.08]'
                      : 'hover:bg-black/[0.025] dark:hover:bg-white/[0.025]'
                  )}
                >
                  <td className="py-3 pl-4 pr-2">
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={selected}
                      aria-label={`Select ${file.name}`}
                      onClick={() => onToggleSelect(file.id)}
                      className={cn(
                        'flex h-4.5 w-4.5 items-center justify-center rounded-md border transition-colors',
                        selected
                          ? 'border-brand-primary bg-brand-primary text-white'
                          : 'border-zinc-400/50 dark:border-white/20 hover:border-brand-primary'
                      )}
                    >
                      {selected && <Check className="h-3 w-3 stroke-[3]" />}
                    </button>
                  </td>

                  <td className="py-3 px-3">
                    <button
                      type="button"
                      onClick={() => (file.previewable ? onPreview(file) : onDetails(file))}
                      className="flex min-w-0 items-center gap-3 text-left"
                    >
                      <FileIcon category={file.category} extension={file.extension} size="md" />
                      <div className="min-w-0">
                        <p
                          className="truncate font-medium text-zinc-900 dark:text-white group-hover:text-brand-primary transition-colors"
                          title={file.name}
                        >
                          {truncateFilename(file.name, 42)}
                        </p>
                        <p className="mt-0.5 text-xs text-muted sm:hidden">
                          {file.extension ? `${file.extension.toUpperCase()} · ` : ''}
                          {formatBytes(file.size)}
                        </p>
                      </div>
                    </button>
                  </td>

                  <td className="hidden sm:table-cell py-3 px-3">
                    <span className="inline-flex rounded-lg border border-subtle bg-black/5 dark:bg-white/[0.04] px-2 py-0.5 text-[11px] font-semibold uppercase text-muted">
                      {file.extension || 'FILE'}
                    </span>
                  </td>

                  <td className="hidden sm:table-cell py-3 px-3 text-muted tabular-nums">
                    {formatBytes(file.size)}
                  </td>

                  <td className="hidden md:table-cell py-3 px-3 text-muted whitespace-nowrap">
                    {formatDate(file.createdTime)}
                  </td>

                  <td className="relative py-3 pl-2 pr-4 text-right">
                    <div className="inline-flex items-center justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => onDownload(file)}
                        className="rounded-lg p-2 text-muted hover:text-zinc-900 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
                        title="Download"
                        aria-label={`Download ${file.name}`}
                      >
                        <Download className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(file)}
                        className="hidden sm:inline-flex rounded-lg p-2 text-muted hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                        title="Delete"
                        aria-label={`Delete ${file.name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                      <div className="relative">
                        <button
                          type="button"
                          onClick={() => setOpenMenuId(menuOpen ? null : file.id)}
                          className="rounded-lg p-2 text-muted hover:text-zinc-900 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
                          title="More options"
                          aria-label={`More options for ${file.name}`}
                        >
                          <MoreVertical className="h-4 w-4" />
                        </button>

                        {menuOpen && (
                          <>
                            <div
                              className="fixed inset-0 z-20"
                              onClick={() => setOpenMenuId(null)}
                            />
                            <div className="absolute right-0 top-full z-30 mt-1 w-44 rounded-xl surface-card p-1.5 shadow-2xl text-left animate-fade-in">
                              {file.previewable && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    onPreview(file);
                                  }}
                                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-zinc-900 dark:text-white hover:bg-black/5 dark:hover:bg-white/5"
                                >
                                  <Eye className="h-3.5 w-3.5 text-brand-primary" />
                                  Preview
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  onDetails(file);
                                }}
                                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-zinc-900 dark:text-white hover:bg-black/5 dark:hover:bg-white/5"
                              >
                                <Info className="h-3.5 w-3.5 text-muted" />
                                File details
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  onDownload(file);
                                }}
                                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-zinc-900 dark:text-white hover:bg-black/5 dark:hover:bg-white/5"
                              >
                                <Download className="h-3.5 w-3.5 text-muted" />
                                Download
                              </button>
                              <div className="my-1 border-t border-subtle" />
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  onDelete(file);
                                }}
                                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-rose-400 hover:bg-rose-500/10"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                Delete permanently
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
