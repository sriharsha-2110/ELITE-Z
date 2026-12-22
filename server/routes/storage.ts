import { Router } from 'express';
import { requireSession } from '../utils/auth';
import { enforceRateLimit } from '../utils/csrf';
import { ensureEliteZFolder, getDriveClient, getStorageOverview } from '../utils/drive';
import { sendError } from '../utils/errors';

export const storageRouter = Router();

// GET /api/storage
storageRouter.get('/', async (req, res) => {
  try {
    enforceRateLimit(req, 'storage-stats', 60, 60_000);
    const ctx = await requireSession(req, res);
    const drive = getDriveClient(ctx);
    const folderId = await ensureEliteZFolder(ctx);
    const overview = await getStorageOverview(drive, folderId);

    return res.status(200).json(overview);
  } catch (err) {
    return sendError(res, err);
  }
});
