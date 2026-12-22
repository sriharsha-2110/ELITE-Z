import Busboy from 'busboy';
import type { Request, Response } from 'express';
import { PassThrough } from 'node:stream';
import type { EliteZFile } from '../../shared/types';
import { requireSession } from '../utils/auth';
import { getConfig } from '../utils/config';
import { enforceRateLimit, verifyCsrf } from '../utils/csrf';
import {
  computeFolderStats,
  ensureEliteZFolder,
  getDriveClient,
  listAllFolderFiles,
  mapDriveFile,
} from '../utils/drive';
import { AppError, sendError } from '../utils/errors';
import {
  resolveDuplicateName,
  sanitizeFilename,
  sanitizeMimeType,
} from '../utils/validation';

// Render persistent Node server supports streaming large multipart shares directly to Google Drive.
const MAX_FALLBACK_FILE_BYTES = 100 * 1024 * 1024; // 100 MB safety guard

export async function handleShareUpload(req: Request, res: Response) {
  try {
    enforceRateLimit(req, 'share-upload', 30, 60_000);
    verifyCsrf(req, { allowFormPost: true });

    const ctx = await requireSession(req, res);
    const drive = getDriveClient(ctx);
    const folderId = await ensureEliteZFolder(ctx);
    const appConfig = getConfig();

    const contentType = req.headers['content-type'] || '';
    if (!contentType.toLowerCase().includes('multipart/form-data')) {
      throw new AppError(400, 'INVALID_CONTENT_TYPE', 'Expected multipart/form-data payload.');
    }

    const allFiles = await listAllFolderFiles(drive, folderId);
    const existingNames = new Set(allFiles.map((f) => f.name.toLowerCase()));
    const stats = computeFolderStats(allFiles);
    let projectedUsedBytes = stats.usedBytes;

    const uploaded: EliteZFile[] = [];
    const uploadPromises: Promise<void>[] = [];
    let fileCount = 0;

    await new Promise<void>((resolve, reject) => {
      const busboy = Busboy({
        headers: req.headers,
        limits: {
          files: 15,
          fileSize: MAX_FALLBACK_FILE_BYTES,
        },
      });

      busboy.on('file', (_fieldName, fileStream, info) => {
        fileCount += 1;
        const sanitizedName = sanitizeFilename(info.filename || `shared-${Date.now()}`);
        const mimeType = sanitizeMimeType(info.mimeType);
        const { fileName } = resolveDuplicateName(sanitizedName, existingNames);
        existingNames.add(fileName.toLowerCase());

        const passThrough = new PassThrough();
        let receivedBytes = 0;
        let truncated = false;

        fileStream.on('data', (chunk: Buffer) => {
          receivedBytes += chunk.length;
        });

        fileStream.on('limit', () => {
          truncated = true;
          fileStream.unpipe(passThrough);
          passThrough.destroy(
            new AppError(
              413,
              'FILE_TOO_LARGE',
              'Files larger than 100 MB must use the PWA Share Target resumable uploader.'
            )
          );
        });

        fileStream.pipe(passThrough);

        const task = (async () => {
          if (projectedUsedBytes >= appConfig.storageLimitBytes) {
            passThrough.destroy();
            throw new AppError(
              507,
              'APP_STORAGE_LIMIT_EXCEEDED',
              'eliteZ storage limit reached. Delete old files before uploading.'
            );
          }

          const created = await drive.files.create({
            requestBody: {
              name: fileName,
              parents: [folderId],
              mimeType,
            },
            media: {
              mimeType,
              body: passThrough,
            },
            fields: 'id, name, mimeType, size, createdTime, modifiedTime, thumbnailLink',
          });

          if (truncated) {
            if (created.data.id) {
              await drive.files.delete({ fileId: created.data.id }).catch(() => undefined);
            }
            throw new AppError(
              413,
              'FILE_TOO_LARGE',
              'Shared file exceeded the 100 MB fallback limit.'
            );
          }

          projectedUsedBytes += Number(created.data.size || receivedBytes);
          uploaded.push(mapDriveFile(created.data));
        })();

        uploadPromises.push(task);
      });

      busboy.on('error', (err) => reject(err));
      busboy.on('finish', () => {
        Promise.all(uploadPromises)
          .then(() => resolve())
          .catch((err) => reject(err));
      });

      req.pipe(busboy);
    });

    const wantsHtml = (req.headers.accept || '').includes('text/html');
    if (fileCount === 0) {
      if (wantsHtml) {
        return res.redirect(303, '/share?error=no_files');
      }
      throw new AppError(400, 'NO_FILES', 'No files were attached to the share request.');
    }

    if (wantsHtml) {
      return res.redirect(303, `/share?uploaded=${uploaded.length}`);
    }

    return res.status(201).json({
      uploaded,
      count: uploaded.length,
    });
  } catch (err) {
    const wantsHtml = (req.headers.accept || '').includes('text/html');
    if (wantsHtml && err instanceof AppError && err.statusCode === 401) {
      return res.redirect(303, '/login?returnTo=/share');
    }
    return sendError(res, err);
  }
}
