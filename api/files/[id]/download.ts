import { Readable } from 'node:stream';
import type { ReadableStream as NodeReadableStream } from 'node:stream/web';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { requireSession } from '../../../server/utils/auth';
import { enforceRateLimit } from '../../../server/utils/csrf';
import {
  ensureEliteZFolder,
  getDriveClient,
  verifyFileInFolder,
} from '../../../server/utils/drive';
import { AppError, assertMethod, sendError } from '../../../server/utils/errors';
import {
  buildContentDisposition,
  sanitizeFilename,
  validateDriveFileId,
} from '../../../server/utils/validation';

export const config = {
  api: {
    responseLimit: false,
  },
};

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!assertMethod(req.method, ['GET'], res)) return;

  try {
    enforceRateLimit(req, 'files-download', 90, 60_000);

    const fileId = validateDriveFileId(req.query.id);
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

    if (isInline) {
      res.setHeader('Cache-Control', 'private, max-age=300');
    } else {
      res.setHeader('Cache-Control', 'no-store');
    }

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
}
