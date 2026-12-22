import path from 'node:path';
import { AppError } from './errors';

const DRIVE_ID_REGEX = /^[a-zA-Z0-9_-]{10,120}$/;
const MIME_TYPE_REGEX = /^[a-zA-Z0-9!#$&^_.+-]+\/[a-zA-Z0-9!#$&^_.+-]+$/;

export function sanitizeFilename(rawName: string): string {
  const base = path.basename(rawName || 'file');
  // Strip control characters, path separators, and Windows-reserved characters
  let cleaned = base
    .replace(/[\x00-\x1f\x7f]/g, '')
    .replace(/[<>:"/\\|?*]/g, '_')
    .replace(/\s+/g, ' ')
    .trim();

  // Disallow dot-only filenames
  if (!cleaned || cleaned === '.' || cleaned === '..') {
    cleaned = `elitez-file-${Date.now()}`;
  }

  // Clamp length while preserving extension
  if (cleaned.length > 200) {
    const ext = path.extname(cleaned).slice(0, 20);
    const stem = path.basename(cleaned, path.extname(cleaned)).slice(0, 200 - ext.length);
    cleaned = `${stem}${ext}`;
  }

  return cleaned;
}

export function sanitizeMimeType(rawMime: string | undefined): string {
  const cleaned = (rawMime || '').split(';')[0].trim().toLowerCase();
  if (!cleaned || !MIME_TYPE_REGEX.test(cleaned)) {
    return 'application/octet-stream';
  }
  return cleaned;
}

export function validateDriveFileId(id: unknown): string {
  if (typeof id !== 'string' || !DRIVE_ID_REGEX.test(id)) {
    throw new AppError(400, 'INVALID_FILE_ID', 'The provided file ID is invalid.');
  }
  return id;
}

export function escapeDriveQueryValue(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

export function resolveDuplicateName(desiredName: string, existingNames: Set<string>): {
  fileName: string;
  renamed: boolean;
} {
  if (!existingNames.has(desiredName.toLowerCase())) {
    return { fileName: desiredName, renamed: false };
  }

  const ext = path.extname(desiredName);
  const stem = ext ? desiredName.slice(0, -ext.length) : desiredName;

  for (let i = 1; i <= 999; i += 1) {
    const candidate = `${stem} (${i})${ext}`;
    if (!existingNames.has(candidate.toLowerCase())) {
      return { fileName: candidate, renamed: true };
    }
  }

  return {
    fileName: `${stem} (${Date.now()})${ext}`,
    renamed: true,
  };
}

export function buildContentDisposition(
  fileName: string,
  disposition: 'attachment' | 'inline'
): string {
  const safeAscii = fileName.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_');
  const encoded = encodeURIComponent(fileName).replace(
    /['()*]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`
  );
  return `${disposition}; filename="${safeAscii}"; filename*=UTF-8''${encoded}`;
}
