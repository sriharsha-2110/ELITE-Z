import type { VercelRequest, VercelResponse } from '@vercel/node';
import { requireSession } from '../../server/utils/auth';
import { enforceRateLimit } from '../../server/utils/csrf';
import { ensureEliteZFolder, getDriveClient, getStorageOverview } from '../../server/utils/drive';
import { assertMethod, sendError } from '../../server/utils/errors';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!assertMethod(req.method, ['GET'], res)) return;

  try {
    enforceRateLimit(req, 'storage-stats', 60, 60_000);
    const ctx = await requireSession(req, res);
    const drive = getDriveClient(ctx);
    const folderId = await ensureEliteZFolder(ctx);
    const overview = await getStorageOverview(drive, folderId);

    res.status(200).json(overview);
  } catch (err) {
    sendError(res, err);
  }
}
