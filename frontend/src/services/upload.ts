import type { UploadSessionResponse } from '@/types';
import { api } from './api';

// Google Drive requires resumable upload chunks to be multiples of 256 KiB.
const CHUNK_SIZE = 5 * 1024 * 1024; // 5 MiB
const MAX_RETRIES = 3;

export interface ResumableUploadCallbacks {
  onSession?: (session: UploadSessionResponse) => void;
  onProgress?: (uploadedBytes: number, totalBytes: number, percent: number) => void;
  onRetry?: (attempt: number, errorMessage: string) => void;
}

export interface ResumableUploadResult {
  driveFileId: string;
  fileName: string;
  renamed: boolean;
  originalName: string;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseRangeEnd(rangeHeader: string | null): number {
  if (!rangeHeader) return 0;
  // Format: "bytes=0-1048575"
  const match = /bytes=\d+-(\d+)/i.exec(rangeHeader);
  if (!match) return 0;
  const end = Number(match[1]);
  return Number.isFinite(end) && end >= 0 ? end + 1 : 0;
}

function sendChunkXhr(params: {
  url: string;
  body: Blob;
  contentType: string;
  contentRange: string;
  signal?: AbortSignal;
  onChunkProgress?: (loaded: number) => void;
}): Promise<{ status: number; rangeHeader: string | null; responseText: string }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', params.url, true);
    xhr.setRequestHeader('Content-Type', params.contentType);
    xhr.setRequestHeader('Content-Range', params.contentRange);

    const handleAbort = () => {
      xhr.abort();
      reject(new DOMException('Upload cancelled', 'AbortError'));
    };

    if (params.signal) {
      if (params.signal.aborted) {
        handleAbort();
        return;
      }
      params.signal.addEventListener('abort', handleAbort, { once: true });
    }

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && params.onChunkProgress) {
        params.onChunkProgress(event.loaded);
      }
    };

    xhr.onload = () => {
      params.signal?.removeEventListener('abort', handleAbort);
      let rangeHeader: string | null = null;
      try {
        rangeHeader = xhr.getResponseHeader('Range');
      } catch {
        rangeHeader = null;
      }
      resolve({
        status: xhr.status,
        rangeHeader,
        responseText: xhr.responseText || '',
      });
    };

    xhr.onerror = () => {
      params.signal?.removeEventListener('abort', handleAbort);
      reject(new Error('Network error during upload to Google Drive.'));
    };

    xhr.ontimeout = () => {
      params.signal?.removeEventListener('abort', handleAbort);
      reject(new Error('Upload request timed out.'));
    };

    xhr.send(params.body);
  });
}

async function queryUploadedOffset(
  sessionUrl: string,
  totalSize: number,
  signal?: AbortSignal
): Promise<number | null> {
  try {
    const res = await fetch(sessionUrl, {
      method: 'PUT',
      headers: {
        'Content-Range': `bytes */${totalSize}`,
      },
      signal,
    });
    if (res.status === 308) {
      return parseRangeEnd(res.headers.get('Range'));
    }
    if (res.status === 200 || res.status === 201) {
      return totalSize;
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Uploads a file directly from the browser to Google Drive using a server-issued
 * resumable upload session URL. Streams directly to Google Drive without
 * routing large file bodies through the app server while keeping OAuth
 * credentials exclusively on the server.
 */
export async function uploadFileResumable(
  file: File,
  callbacks: ResumableUploadCallbacks = {},
  signal?: AbortSignal
): Promise<ResumableUploadResult> {
  const mimeType = file.type || 'application/octet-stream';
  const session = await api.createUploadSession({
    fileName: file.name || `upload-${Date.now()}`,
    mimeType,
    size: file.size,
  });

  callbacks.onSession?.(session);

  // Special case: 0-byte empty file
  if (file.size === 0) {
    const res = await sendChunkXhr({
      url: session.sessionUrl,
      body: new Blob([]),
      contentType: session.mimeType,
      contentRange: 'bytes */0',
      signal,
    });
    if (res.status !== 200 && res.status !== 201) {
      throw new Error(`Upload failed with status ${res.status}.`);
    }
    const parsed = JSON.parse(res.responseText) as { id?: string };
    callbacks.onProgress?.(0, 0, 100);
    return {
      driveFileId: parsed.id || '',
      fileName: session.fileName,
      renamed: session.renamed,
      originalName: session.originalName,
    };
  }

  let offset = 0;
  let retries = 0;

  while (offset < file.size) {
    if (signal?.aborted) {
      throw new DOMException('Upload cancelled', 'AbortError');
    }

    const end = Math.min(offset + CHUNK_SIZE, file.size);
    const chunk = file.slice(offset, end);
    const contentRange = `bytes ${offset}-${end - 1}/${file.size}`;

    try {
      const response = await sendChunkXhr({
        url: session.sessionUrl,
        body: chunk,
        contentType: session.mimeType,
        contentRange,
        signal,
        onChunkProgress: (loaded) => {
          const uploadedBytes = Math.min(file.size, offset + loaded);
          const percent = Math.min(99, Math.round((uploadedBytes / file.size) * 100));
          callbacks.onProgress?.(uploadedBytes, file.size, percent);
        },
      });

      if (response.status === 200 || response.status === 201) {
        let driveFileId = '';
        try {
          const created = JSON.parse(response.responseText) as { id?: string };
          driveFileId = created.id || '';
        } catch {
          // ignore parse failure
        }
        callbacks.onProgress?.(file.size, file.size, 100);
        return {
          driveFileId,
          fileName: session.fileName,
          renamed: session.renamed,
          originalName: session.originalName,
        };
      }

      if (response.status === 308) {
        const nextOffset = parseRangeEnd(response.rangeHeader);
        offset = nextOffset > offset ? nextOffset : end;
        retries = 0;
        const percent = Math.min(99, Math.round((offset / file.size) * 100));
        callbacks.onProgress?.(offset, file.size, percent);
        continue;
      }

      if (response.status === 404 || response.status === 410) {
        throw new Error('Upload session expired. Please retry the upload.');
      }

      if (response.status >= 500 || response.status === 429) {
        throw new Error(`Google Drive returned status ${response.status}.`);
      }

      throw new Error(`Upload rejected by Google Drive (${response.status}).`);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        throw err;
      }
      retries += 1;
      if (retries > MAX_RETRIES) {
        throw err instanceof Error ? err : new Error('Upload failed after multiple retries.');
      }
      const message = err instanceof Error ? err.message : 'Temporary network interruption';
      callbacks.onRetry?.(retries, message);
      await sleep(800 * Math.pow(2, retries - 1));

      const resumedOffset = await queryUploadedOffset(session.sessionUrl, file.size, signal);
      if (resumedOffset !== null) {
        offset = resumedOffset;
      }
    }
  }

  callbacks.onProgress?.(file.size, file.size, 100);
  return {
    driveFileId: '',
    fileName: session.fileName,
    renamed: session.renamed,
    originalName: session.originalName,
  };
}
