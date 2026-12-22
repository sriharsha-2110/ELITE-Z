import type { VercelRequest, VercelResponse } from '@vercel/node';
import type { DeleteFileResponse } from '../../shared/types';
import { requireSession } from '../utils/auth';
import { enforceRateLimit, verifyCsrf } from '../utils/csrf';
import {
  ensureEliteZFolder,
  getDriveClient,
  mapDriveFile,
  verifyFileInFolder,
} from '../utils/drive';
import { assertMethod, mapGoogleError, sendError } from '../utils/errors';
import { validateDriveFileId } from '../utils/validation';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!assertMethod(req.method, ['GET', 'DELETE'], res)) return;

  try {
    const fileId = validateDriveFileId(req.query.id);
    const ctx = await requireSession(req, res);
    const drive = getDriveClient(ctx);
    const folderId = await ensureEliteZFolder(ctx);

    if (req.method === 'GET') {
      enforceRateLimit(req, 'files-get', 120, 60_000);
      const driveFile = await verifyFileInFolder(drive, fileId, folderId);
      return res.status(200).json(mapDriveFile(driveFile));
    }

    // DELETE — permanently remove file from Google Drive
    enforceRateLimit(req, 'files-delete', 60, 60_000);
    verifyCsrf(req);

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
    sendError(res, err);
  }
}
