export type FileCategory =
  | 'all'
  | 'images'
  | 'documents'
  | 'pdfs'
  | 'videos'
  | 'audio'
  | 'archives'
  | 'others';

export type SortOption = 'newest' | 'oldest' | 'name' | 'size';

export interface EliteZFile {
  id: string;
  name: string;
  extension: string;
  mimeType: string;
  size: number;
  category: Exclude<FileCategory, 'all'>;
  createdTime: string;
  modifiedTime: string;
  thumbnailLink?: string;
  previewable: boolean;
  previewType?: 'image' | 'pdf' | 'video' | 'audio' | 'text';
}

export interface AuthUser {
  email: string;
  name: string;
  picture?: string;
  folderId?: string;
  folderName: string;
}

export interface SessionResponse {
  authenticated: boolean;
  configured: boolean;
  user: AuthUser | null;
  error?: string;
}

export interface CategoryCounts {
  all: number;
  images: number;
  documents: number;
  pdfs: number;
  videos: number;
  audio: number;
  archives: number;
  others: number;
}

export interface FilesListResponse {
  files: EliteZFile[];
  nextPageToken: string | null;
  totalFiles: number;
  recentUploadsCount: number;
  categoryCounts: CategoryCounts;
  folderId: string;
}

export interface StorageResponse {
  folderId: string;
  folderName: string;
  usedBytes: number;
  limitBytes: number;
  availableBytes: number;
  usagePercent: number;
  isWarning: boolean;
  isFull: boolean;
  totalFiles: number;
  recentUploadsCount: number;
  categoryCounts: CategoryCounts;
  categoryUsageBytes: Record<Exclude<FileCategory, 'all'>, number>;
  driveQuota: {
    limitBytes: number | null;
    usageBytes: number | null;
    usageInDriveBytes: number | null;
    availableBytes: number | null;
  } | null;
}

export interface UploadSessionRequest {
  fileName: string;
  mimeType: string;
  size: number;
}

export interface UploadSessionResponse {
  sessionUrl: string;
  fileName: string;
  originalName: string;
  renamed: boolean;
  mimeType: string;
  size: number;
  folderId: string;
}

export interface DeleteFileResponse {
  deleted: boolean;
  id: string;
  name?: string;
}

export interface ApiErrorResponse {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export const DEFAULT_STORAGE_LIMIT_BYTES = 10 * 1024 * 1024 * 1024; // 10 GiB
export const DEFAULT_MAX_FILE_SIZE_BYTES = 2 * 1024 * 1024 * 1024; // 2 GiB
export const STORAGE_WARNING_THRESHOLD = 0.8; // 80%
export const RECENT_UPLOADS_WINDOW_MS = 24 * 60 * 60 * 1000; // 24 hours
export const DRIVE_FOLDER_NAME_DEFAULT = 'eliteZ';
export const SUPPORTED_EXTENSIONS_LABEL =
  'PDF, DOC/DOCX, XLS/XLSX, PPT/PPTX, TXT, CSV, JPG, PNG, WEBP, MP4, MOV, MP3, ZIP, RAR & more';

const IMAGE_EXTENSIONS = new Set([
  'jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp', 'svg', 'heic', 'heif', 'avif', 'ico', 'tiff', 'tif',
]);
const PDF_EXTENSIONS = new Set(['pdf']);
const DOCUMENT_EXTENSIONS = new Set([
  'doc', 'docx', 'odt', 'rtf', 'txt', 'md', 'csv', 'tsv', 'xls', 'xlsx', 'ods',
  'ppt', 'pptx', 'odp', 'json', 'xml', 'yaml', 'yml', 'log', 'tex', 'epub',
]);
const VIDEO_EXTENSIONS = new Set([
  'mp4', 'mov', 'mkv', 'webm', 'avi', 'wmv', 'flv', 'm4v', '3gp', 'mpeg', 'mpg',
]);
const AUDIO_EXTENSIONS = new Set([
  'mp3', 'wav', 'ogg', 'm4a', 'aac', 'flac', 'opus', 'wma', 'amr', 'webm',
]);
const ARCHIVE_EXTENSIONS = new Set([
  'zip', 'rar', '7z', 'tar', 'gz', 'tgz', 'bz2', 'xz', 'iso', 'cab',
]);

export function getFileExtension(fileName: string): string {
  const trimmed = fileName.trim();
  const lastDot = trimmed.lastIndexOf('.');
  if (lastDot <= 0 || lastDot === trimmed.length - 1) return '';
  return trimmed.slice(lastDot + 1).toLowerCase();
}

export function categorizeFile(
  mimeType: string,
  fileName: string
): Exclude<FileCategory, 'all'> {
  const mime = (mimeType || '').toLowerCase();
  const ext = getFileExtension(fileName);

  if (mime === 'application/pdf' || PDF_EXTENSIONS.has(ext)) {
    return 'pdfs';
  }
  if (mime.startsWith('image/') || IMAGE_EXTENSIONS.has(ext)) {
    return 'images';
  }
  if (mime.startsWith('video/') || (VIDEO_EXTENSIONS.has(ext) && !mime.startsWith('audio/'))) {
    return 'videos';
  }
  if (mime.startsWith('audio/') || AUDIO_EXTENSIONS.has(ext)) {
    return 'audio';
  }
  if (
    mime.includes('zip') ||
    mime.includes('rar') ||
    mime.includes('7z') ||
    mime.includes('compressed') ||
    mime.includes('tar') ||
    mime.includes('gzip') ||
    ARCHIVE_EXTENSIONS.has(ext)
  ) {
    return 'archives';
  }
  if (
    mime.startsWith('text/') ||
    mime.includes('wordprocessingml') ||
    mime.includes('spreadsheetml') ||
    mime.includes('presentationml') ||
    mime.includes('msword') ||
    mime.includes('ms-excel') ||
    mime.includes('ms-powerpoint') ||
    mime.includes('opendocument') ||
    mime.includes('rtf') ||
    mime.includes('json') ||
    mime.includes('xml') ||
    DOCUMENT_EXTENSIONS.has(ext)
  ) {
    return 'documents';
  }
  return 'others';
}

export function getPreviewInfo(
  mimeType: string,
  fileName: string
): { previewable: boolean; previewType?: EliteZFile['previewType'] } {
  const mime = (mimeType || '').toLowerCase();
  const ext = getFileExtension(fileName);

  if (
    mime === 'application/pdf' ||
    PDF_EXTENSIONS.has(ext)
  ) {
    return { previewable: true, previewType: 'pdf' };
  }
  if (
    (mime.startsWith('image/') && !mime.includes('heic') && !mime.includes('heif')) ||
    ['jpg', 'jpeg', 'png', 'webp', 'gif', 'svg', 'bmp', 'avif'].includes(ext)
  ) {
    return { previewable: true, previewType: 'image' };
  }
  if (mime.startsWith('video/') && ['mp4', 'webm', 'mov', 'm4v'].includes(ext)) {
    return { previewable: true, previewType: 'video' };
  }
  if (mime.startsWith('audio/') || ['mp3', 'wav', 'ogg', 'm4a', 'aac', 'flac'].includes(ext)) {
    return { previewable: true, previewType: 'audio' };
  }
  if (
    mime.startsWith('text/') ||
    ['txt', 'md', 'csv', 'json', 'xml', 'log', 'yaml', 'yml'].includes(ext)
  ) {
    return { previewable: true, previewType: 'text' };
  }
  return { previewable: false };
}

export function emptyCategoryCounts(): CategoryCounts {
  return {
    all: 0,
    images: 0,
    documents: 0,
    pdfs: 0,
    videos: 0,
    audio: 0,
    archives: 0,
    others: 0,
  };
}

export function emptyCategoryUsage(): Record<Exclude<FileCategory, 'all'>, number> {
  return {
    images: 0,
    documents: 0,
    pdfs: 0,
    videos: 0,
    audio: 0,
    archives: 0,
    others: 0,
  };
}
