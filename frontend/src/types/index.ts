export * from '@shared/types';

export type UploadStatus =
  | 'queued'
  | 'initializing'
  | 'uploading'
  | 'retrying'
  | 'completed'
  | 'failed'
  | 'cancelled';

export interface UploadTask {
  id: string;
  file: File;
  fileName: string;
  originalName: string;
  renamed: boolean;
  size: number;
  mimeType: string;
  progress: number; // 0..100
  uploadedBytes: number;
  status: UploadStatus;
  error?: string;
  attempt: number;
  driveFileId?: string;
  startedAt: number;
  source?: 'manual' | 'whatsapp-share';
}

export interface ToastItem {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  title: string;
  message?: string;
  duration?: number;
}
