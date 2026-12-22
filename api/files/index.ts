import type { VercelRequest, VercelResponse } from '@vercel/node';
import type { FileCategory, FilesListResponse, SortOption } from '../../shared/types';
import { requireSession } from '../../server/utils/auth';
import { enforceRateLimit } from '../../server/utils/csrf';
import {
  computeFolderStats,
  ensureEliteZFolder,
  filterFiles,
  getDriveClient,
  listAllFolderFiles,
  sortFiles,
} from '../../server/utils/drive';
import { assertMethod, sendError } from '../../server/utils/errors';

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

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!assertMethod(req.method, ['GET'], res)) return;

  try {
    enforceRateLimit(req, 'files-list', 120, 60_000);

    const ctx = await requireSession(req, res);
    const drive = getDriveClient(ctx);
    const folderId = await ensureEliteZFolder(ctx);

    const rawCategory = typeof req.query.category === 'string' ? req.query.category.toLowerCase() : 'all';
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

    res.status(200).json(payload);
  } catch (err) {
    sendError(res, err);
  }
}
