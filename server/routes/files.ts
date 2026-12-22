import { Router } from 'express';
import { Readable } from 'node:stream';
import type { ReadableStream as NodeReadableStream } from 'node:stream/web';
import type {
  DeleteFileResponse,
  FileCategory,
  FilesListResponse,
  SortOption,
} from '../../shared/types';
import { requireSession } from '../utils/auth';
import { enforceRateLimit, verifyCsrf } from '../utils/csrf';
import {
  computeFolderStats,
  ensureEliteZFolder,
  filterFiles,
  getDriveClient,
  listAllFolderFiles,
  mapDriveFile,
  sortFiles,
  verifyFileInFolder,
} from '../utils/drive';
import { AppError, mapGoogleError, sendError } from '../utils/errors';
import {
  buildContentDisposition,
  sanitizeFilename,
  validateDriveFileId,
} from '../utils/validation';

const VALID_CATEGORIES = new Set<FileCategory>([
  'all',
  'images',
  'documents',
  'pdfs',
  'videos',
  'audio',
  'archives',
  'others',
]);

const VALID_SORTS = new Set<SortOption>(['newest', 'oldest', 'name', 'size']);

export const filesRouter = Router();

// GET /api/files
filesRouter.get('/', async (req, res) => {
  try {
    enforceRateLimit(req, 'files-list', 120, 60_000);

    const ctx = await requireSession(req, res);
    const drive = getDriveClient(ctx);
    const folderId = await ensureEliteZFolder(ctx);

    const rawCategory =
      typeof req.query.category === 'string' ? req.query.category.toLowerCase() : 'all';
    const category: FileCategory = VALID_CATEGORIES.has(rawCategory as FileCategory)
      ? (rawCategory as FileCategory)
      : 'all';

    const rawSort = typeof req.query.sort === 'string' ? req.query.sort.toLowerCase() : 'newest';
    const sort: SortOption = VALID_SORTS.has(rawSort as SortOption)
      ? (rawSort as SortOption)
      : 'newest';

    const search = typeof req.query.search === 'string' ? req.query.search.slice(0, 120) : '';
    const pageSizeRaw = Number(req.query.pageSize ?? 50);
    const pageSize = Number.isFinite(pageSizeRaw)
      ? Math.min(200, Math.max(1, Math.floor(pageSizeRaw)))
      : 50;
    const offsetRaw = Number(req.query.pageToken ?? 0);
    const offset = Number.isFinite(offsetRaw) && offsetRaw >= 0 ? Math.floor(offsetRaw) : 0;

    const allFiles = await listAllFolderFiles(drive, folderId);
    const stats = computeFolderStats(allFiles);
    const filtered = sortFiles(filterFiles(allFiles, { category, search }), sort);

    const paged = filtered.slice(offset, offset + pageSize);
    const nextOffset = offset + pageSize;
    const nextPageToken = nextOffset < filtered.length ? String(nextOffset) : null;

    const payload: FilesListResponse = {
      files: paged,
      nextPageToken,
      totalFiles: stats.totalFiles,
      recentUploadsCount: stats.recentUploadsCount,
      categoryCounts: stats.categoryCounts,
      folderId,
    };

    return res.status(200).json(payload);
  } catch (err) {
    return sendError(res, err);
  }
});

// GET /api/files/:id/download
filesRouter.get('/:id/download', async (req, res) => {
  try {
    enforceRateLimit(req, 'files-download', 90, 60_000);

    const fileId = validateDriveFileId(req.params.id);
    const isInline = req.query.inline === '1';

    const ctx = await requireSession(req, res);
    const drive = getDriveClient(ctx);
    const folderId = await ensureEliteZFolder(ctx);

    const fileMeta = await verifyFileInFolder(drive, fileId, folderId);
    const fileName = sanitizeFilename(fileMeta.name || 'download');
    const mimeType = fileMeta.mimeType || 'application/octet-stream';

    const driveHeaders: Record<string, string> = {
      Authorization: `Bearer ${ctx.accessToken}`,
    };
    if (typeof req.headers.range === 'string') {
      driveHeaders.Range = req.headers.range;
    }

    const driveRes = await fetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`,
      {
        method: 'GET',
        headers: driveHeaders,
      }
    );

    if (!driveRes.ok || !driveRes.body) {
      if (driveRes.status === 401) {
        throw new AppError(401, 'AUTH_EXPIRED', 'Google authorization expired. Please sign in again.');
      }
      if (driveRes.status === 404) {
        throw new AppError(404, 'FILE_NOT_FOUND', 'File could not be found in Google Drive.');
      }
      if (driveRes.status === 416) {
        res.status(416).end();
        return;
      }
      throw new AppError(502, 'DOWNLOAD_FAILED', 'Failed to download file from Google Drive.');
    }

    res.status(driveRes.status === 206 ? 206 : 200);
    res.setHeader('Content-Type', mimeType);
    res.setHeader(
      'Content-Disposition',
      buildContentDisposition(fileName, isInline ? 'inline' : 'attachment')
    );
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Accept-Ranges', 'bytes');

    const contentLength = driveRes.headers.get('content-length');
    if (contentLength) {
      res.setHeader('Content-Length', contentLength);
    } else if (fileMeta.size && driveRes.status !== 206) {
      res.setHeader('Content-Length', String(fileMeta.size));
    }
    const contentRange = driveRes.headers.get('content-range');
    if (contentRange) {
      res.setHeader('Content-Range', contentRange);
    }

    res.setHeader('Cache-Control', isInline ? 'private, max-age=300' : 'no-store');

    const nodeStream = Readable.fromWeb(driveRes.body as unknown as NodeReadableStream);
    nodeStream.on('error', (streamErr) => {
      console.error('[eliteZ] Download stream error:', streamErr);
      if (!res.headersSent) {
        sendError(res, new AppError(502, 'STREAM_ERROR', 'File transfer interrupted.'));
      } else {
        res.destroy(streamErr);
      }
    });
    nodeStream.pipe(res);
  } catch (err) {
    if (!res.headersSent) {
      sendError(res, err);
    }
  }
});

// GET /api/files/:id
filesRouter.get('/:id', async (req, res) => {
  try {
    enforceRateLimit(req, 'files-get', 120, 60_000);
    const fileId = validateDriveFileId(req.params.id);
    const ctx = await requireSession(req, res);
    const drive = getDriveClient(ctx);
    const folderId = await ensureEliteZFolder(ctx);
    const driveFile = await verifyFileInFolder(drive, fileId, folderId);
    return res.status(200).json(mapDriveFile(driveFile));
  } catch (err) {
    return sendError(res, err);
  }
});

// DELETE /api/files/:id
filesRouter.delete('/:id', async (req, res) => {
  try {
    enforceRateLimit(req, 'files-delete', 60, 60_000);
    verifyCsrf(req);

    const fileId = validateDriveFileId(req.params.id);
    const ctx = await requireSession(req, res);
    const drive = getDriveClient(ctx);
    const folderId = await ensureEliteZFolder(ctx);

    const driveFile = await verifyFileInFolder(drive, fileId, folderId);
    try {
      await drive.files.delete({ fileId });
    } catch (err) {
      throw mapGoogleError(err);
    }

    const payload: DeleteFileResponse = {
      deleted: true,
      id: fileId,
      name: driveFile.name || undefined,
    };
    return res.status(200).json(payload);
  } catch (err) {
    return sendError(res, err);
  }
});
