import { z } from 'zod';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import type { UploadSessionResponse } from '../../shared/types';
import { requireSession } from '../../server/utils/auth';
import { enforceRateLimit, getRequestOrigin, verifyCsrf } from '../../server/utils/csrf';
import {
  ensureEliteZFolder,
  getDriveClient,
  initDriveResumableUpload,
} from '../../server/utils/drive';
import { AppError, assertMethod, sendError } from '../../server/utils/errors';
import { sanitizeFilename, sanitizeMimeType } from '../../server/utils/validation';

const uploadSessionSchema = z.object({
  fileName: z.string().trim().min(1, 'File name is required.').max(300),
  mimeType: z.string().trim().max(200).optional().default('application/octet-stream'),
  size: z
    .number()
    .finite()
    .int()
    .min(0, 'File size must be non-negative.'),
});

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!assertMethod(req.method, ['POST'], res)) return;

  try {
    enforceRateLimit(req, 'upload-session', 60, 60_000);
    verifyCsrf(req);

    const ctx = await requireSession(req, res);

    const parsed = uploadSessionSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        parsed.error.issues[0]?.message || 'Invalid upload request payload.',
        parsed.error.issues
      );
    }

    const originalName = sanitizeFilename(parsed.data.fileName);
    const mimeType = sanitizeMimeType(parsed.data.mimeType);
    const size = parsed.data.size;
    const origin = getRequestOrigin(req);

    const drive = getDriveClient(ctx);
    const folderId = await ensureEliteZFolder(ctx);

    const { sessionUrl, fileName, renamed } = await initDriveResumableUpload({
      ctx,
      drive,
      folderId,
      desiredName: originalName,
      mimeType,
      size,
      origin,
    });

    const payload: UploadSessionResponse = {
      sessionUrl,
      fileName,
      originalName,
      renamed,
      mimeType,
      size,
      folderId,
    };

    res.status(200).json(payload);
  } catch (err) {
    sendError(res, err);
  }
}
