import { google, drive_v3 } from 'googleapis';
import {
  categorizeFile,
  emptyCategoryCounts,
  emptyCategoryUsage,
  getFileExtension,
  getPreviewInfo,
  RECENT_UPLOADS_WINDOW_MS,
  STORAGE_WARNING_THRESHOLD,
  type EliteZFile,
  type FileCategory,
  type SortOption,
  type StorageResponse,
} from '../../shared/types';
import type { AuthenticatedContext } from './auth';
import { getConfig } from './config';
import { AppError, mapGoogleError } from './errors';
import { escapeDriveQueryValue, resolveDuplicateName } from './validation';

const FOLDER_MIME = 'application/vnd.google-apps.folder';
const FILE_FIELDS =
  'id, name, mimeType, size, createdTime, modifiedTime, thumbnailLink, parents, trashed';

export function getDriveClient(ctx: AuthenticatedContext): drive_v3.Drive {
  return google.drive({ version: 'v3', auth: ctx.oauthClient });
}

export function mapDriveFile(file: drive_v3.Schema$File): EliteZFile {
  const name = file.name || 'Untitled';
  const mimeType = file.mimeType || 'application/octet-stream';
  const size = Number(file.size || 0);
  const { previewable, previewType } = getPreviewInfo(mimeType, name);

  return {
    id: file.id || '',
    name,
    extension: getFileExtension(name),
    mimeType,
    size: Number.isFinite(size) && size >= 0 ? size : 0,
    category: categorizeFile(mimeType, name),
    createdTime: file.createdTime || new Date().toISOString(),
    modifiedTime: file.modifiedTime || file.createdTime || new Date().toISOString(),
    thumbnailLink: file.thumbnailLink || undefined,
    previewable,
    previewType,
  };
}

/**
 * Finds or creates the dedicated private `eliteZ` folder in Google Drive.
 * With the `drive.file` scope, only folders created by eliteZ are visible.
 */
export async function ensureEliteZFolder(
  ctx: AuthenticatedContext,
  forceRefresh = false
): Promise<string> {
  const drive = getDriveClient(ctx);
  const { driveFolderName } = getConfig();

  if (ctx.session.folderId && !forceRefresh) {
    try {
      const existing = await drive.files.get({
        fileId: ctx.session.folderId,
        fields: 'id, name, mimeType, trashed',
      });
      if (
        existing.data.id &&
        existing.data.mimeType === FOLDER_MIME &&
        !existing.data.trashed
      ) {
        return existing.data.id;
      }
    } catch {
      // Folder may have been deleted or revoked; fall through to search/create.
    }
  }

  try {
    const escapedName = escapeDriveQueryValue(driveFolderName);
    const listRes = await drive.files.list({
      q: `name = '${escapedName}' and mimeType = '${FOLDER_MIME}' and trashed = false`,
      fields: 'files(id, name, createdTime)',
      orderBy: 'createdTime asc',
      pageSize: 10,
      spaces: 'drive',
    });

    const found = listRes.data.files?.[0];
    if (found?.id) {
      if (found.id !== ctx.session.folderId) {
        ctx.updateSession({ folderId: found.id });
      }
      return found.id;
    }

    const createRes = await drive.files.create({
      requestBody: {
        name: driveFolderName,
        mimeType: FOLDER_MIME,
        description: 'Private storage folder managed by eliteZ Personal Cloud.',
      },
      fields: 'id',
    });

    if (!createRes.data.id) {
      throw new AppError(500, 'FOLDER_CREATE_FAILED', 'Could not create eliteZ folder in Google Drive.');
    }

    ctx.updateSession({ folderId: createRes.data.id });
    return createRes.data.id;
  } catch (err) {
    throw mapGoogleError(err);
  }
}

/**
 * Verifies a file exists, is not trashed, is not a folder, and belongs to the eliteZ folder.
 */
export async function verifyFileInFolder(
  drive: drive_v3.Drive,
  fileId: string,
  folderId: string
): Promise<drive_v3.Schema$File> {
  try {
    const res = await drive.files.get({
      fileId,
      fields: FILE_FIELDS,
    });
    const file = res.data;
    if (!file.id || file.trashed) {
      throw new AppError(404, 'FILE_NOT_FOUND', 'File not found in eliteZ.');
    }
    if (file.mimeType === FOLDER_MIME) {
      throw new AppError(403, 'FOLDER_ACCESS_DENIED', 'Cannot operate on folder directly.');
    }
    if (!file.parents || !file.parents.includes(folderId)) {
      throw new AppError(
        403,
        'UNAUTHORIZED_FILE',
        'Access denied: this file does not belong to your eliteZ folder.'
      );
    }
    return file;
  } catch (err) {
    throw mapGoogleError(err);
  }
}

/**
 * Lists ALL non-trashed files inside the eliteZ folder across all pages.
 * Used for accurate storage calculation, category counts, and full search/filtering.
 */
export async function listAllFolderFiles(
  drive: drive_v3.Drive,
  folderId: string
): Promise<EliteZFile[]> {
  const results: EliteZFile[] = [];
  let pageToken: string | undefined;
  const escapedFolderId = escapeDriveQueryValue(folderId);

  try {
    do {
      const res = await drive.files.list({
        q: `'${escapedFolderId}' in parents and mimeType != '${FOLDER_MIME}' and trashed = false`,
        fields: `nextPageToken, files(${FILE_FIELDS})`,
        pageSize: 1000,
        pageToken,
        spaces: 'drive',
      });

      const batch = res.data.files ?? [];
      for (const item of batch) {
        if (item.id && !item.trashed) {
          results.push(mapDriveFile(item));
        }
      }
      pageToken = res.data.nextPageToken || undefined;
    } while (pageToken);

    return results;
  } catch (err) {
    throw mapGoogleError(err);
  }
}

export function sortFiles(files: EliteZFile[], sort: SortOption): EliteZFile[] {
  const copy = [...files];
  switch (sort) {
    case 'oldest':
      return copy.sort(
        (a, b) => new Date(a.createdTime).getTime() - new Date(b.createdTime).getTime()
      );
    case 'name':
      return copy.sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { sensitivity: 'base', numeric: true })
      );
    case 'size':
      return copy.sort((a, b) => b.size - a.size);
    case 'newest':
    default:
      return copy.sort(
        (a, b) => new Date(b.createdTime).getTime() - new Date(a.createdTime).getTime()
      );
  }
}

export function filterFiles(
  files: EliteZFile[],
  options: { category?: FileCategory; search?: string }
): EliteZFile[] {
  const searchTerm = (options.search || '').trim().toLowerCase();
  return files.filter((file) => {
    if (options.category && options.category !== 'all' && file.category !== options.category) {
      return false;
    }
    if (searchTerm) {
      const matchesName = file.name.toLowerCase().includes(searchTerm);
      const matchesExt = file.extension.toLowerCase().includes(searchTerm);
      const matchesMime = file.mimeType.toLowerCase().includes(searchTerm);
      if (!matchesName && !matchesExt && !matchesMime) return false;
    }
    return true;
  });
}

export function computeFolderStats(files: EliteZFile[]) {
  const categoryCounts = emptyCategoryCounts();
  const categoryUsageBytes = emptyCategoryUsage();
  const recentThreshold = Date.now() - RECENT_UPLOADS_WINDOW_MS;
  let usedBytes = 0;
  let recentUploadsCount = 0;

  for (const file of files) {
    usedBytes += file.size;
    categoryCounts.all += 1;
    categoryCounts[file.category] += 1;
    categoryUsageBytes[file.category] += file.size;
    if (new Date(file.createdTime).getTime() >= recentThreshold) {
      recentUploadsCount += 1;
    }
  }

  return {
    totalFiles: files.length,
    usedBytes,
    recentUploadsCount,
    categoryCounts,
    categoryUsageBytes,
  };
}

export async function getStorageOverview(
  drive: drive_v3.Drive,
  folderId: string
): Promise<StorageResponse> {
  const config = getConfig();
  const [files, aboutRes] = await Promise.all([
    listAllFolderFiles(drive, folderId),
    drive.about
      .get({ fields: 'storageQuota(limit, usage, usageInDrive)' })
      .catch(() => null),
  ]);

  const stats = computeFolderStats(files);
  const limitBytes = config.storageLimitBytes;
  const availableBytes = Math.max(0, limitBytes - stats.usedBytes);
  const usagePercent = limitBytes > 0 ? Math.min(100, (stats.usedBytes / limitBytes) * 100) : 0;

  let driveQuota: StorageResponse['driveQuota'] = null;
  if (aboutRes?.data.storageQuota) {
    const q = aboutRes.data.storageQuota;
    const limit = q.limit ? Number(q.limit) : null;
    const usage = q.usage ? Number(q.usage) : null;
    const usageInDrive = q.usageInDrive ? Number(q.usageInDrive) : null;
    driveQuota = {
      limitBytes: limit !== null && Number.isFinite(limit) ? limit : null,
      usageBytes: usage !== null && Number.isFinite(usage) ? usage : null,
      usageInDriveBytes: usageInDrive !== null && Number.isFinite(usageInDrive) ? usageInDrive : null,
      availableBytes:
        limit !== null && usage !== null && Number.isFinite(limit - usage)
          ? Math.max(0, limit - usage)
          : null,
    };
  }

  return {
    folderId,
    folderName: config.driveFolderName,
    usedBytes: stats.usedBytes,
    limitBytes,
    availableBytes,
    usagePercent: Number(usagePercent.toFixed(2)),
    isWarning: stats.usedBytes >= limitBytes * STORAGE_WARNING_THRESHOLD,
    isFull: stats.usedBytes >= limitBytes,
    totalFiles: stats.totalFiles,
    recentUploadsCount: stats.recentUploadsCount,
    categoryCounts: stats.categoryCounts,
    categoryUsageBytes: stats.categoryUsageBytes,
    driveQuota,
  };
}

export async function initDriveResumableUpload(params: {
  ctx: AuthenticatedContext;
  drive: drive_v3.Drive;
  folderId: string;
  desiredName: string;
  mimeType: string;
  size: number;
  origin: string;
}): Promise<{ sessionUrl: string; fileName: string; renamed: boolean }> {
  const config = getConfig();
  if (params.size > config.maxFileSizeBytes) {
    throw new AppError(
      413,
      'FILE_TOO_LARGE',
      `File exceeds the maximum allowed single-file size (${Math.round(
        config.maxFileSizeBytes / (1024 * 1024)
      )} MB).`
    );
  }

  // Validate storage limits & resolve duplicate names from actual Drive files in a single listing pass
  const [allFiles, aboutRes] = await Promise.all([
    listAllFolderFiles(params.drive, params.folderId),
    params.drive.about
      .get({ fields: 'storageQuota(limit, usage, usageInDrive)' })
      .catch(() => null),
  ]);

  const stats = computeFolderStats(allFiles);
  if (stats.usedBytes + params.size > config.storageLimitBytes) {
    throw new AppError(
      507,
      'APP_STORAGE_LIMIT_EXCEEDED',
      'Upload would exceed your configured eliteZ storage limit. Delete old files to free space.'
    );
  }
  const quota = aboutRes?.data.storageQuota;
  if (quota?.limit && quota?.usage) {
    const limit = Number(quota.limit);
    const usage = Number(quota.usage);
    if (Number.isFinite(limit) && Number.isFinite(usage) && params.size > Math.max(0, limit - usage)) {
      throw new AppError(
        507,
        'DRIVE_QUOTA_EXCEEDED',
        'Insufficient Google Drive quota for this file. Free up space in Google Drive and try again.'
      );
    }
  }

  const existingNames = new Set(allFiles.map((f) => f.name.toLowerCase()));
  const { fileName, renamed } = resolveDuplicateName(params.desiredName, existingNames);

  const response = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,name,mimeType,size,createdTime,modifiedTime,thumbnailLink',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${params.ctx.accessToken}`,
        'Content-Type': 'application/json; charset=UTF-8',
        'X-Upload-Content-Type': params.mimeType,
        'X-Upload-Content-Length': String(params.size),
        // Critical: passing browser Origin makes Google Drive attach CORS headers to the upload session URL
        Origin: params.origin,
      },
      body: JSON.stringify({
        name: fileName,
        parents: [params.folderId],
        mimeType: params.mimeType,
      }),
    }
  );

  if (!response.ok) {
    const errorText = await response.text().catch(() => '');
    if (response.status === 401) {
      throw new AppError(401, 'AUTH_EXPIRED', 'Google authorization expired. Please sign in again.');
    }
    if (response.status === 403 && errorText.includes('storageQuotaExceeded')) {
      throw new AppError(
        507,
        'DRIVE_QUOTA_EXCEEDED',
        'Your Google Drive storage quota is full.'
      );
    }
    console.error('[eliteZ] Resumable init failed:', response.status, errorText);
    throw new AppError(
      502,
      'UPLOAD_INIT_FAILED',
      'Could not initialize Google Drive upload session. Please try again.'
    );
  }

  const sessionUrl = response.headers.get('location');
  if (!sessionUrl || !sessionUrl.startsWith('https://www.googleapis.com/upload/drive/v3/files')) {
    throw new AppError(
      502,
      'INVALID_UPLOAD_SESSION',
      'Received an invalid upload session URL from Google Drive.'
    );
  }

  return { sessionUrl, fileName, renamed };
}
