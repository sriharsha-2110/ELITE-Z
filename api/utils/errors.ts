import type { VercelResponse } from '@vercel/node';
import type { ApiErrorResponse } from '../../shared/types';

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(statusCode: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

interface GoogleErrorLike {
  code?: number | string;
  status?: number;
  message?: string;
  response?: {
    status?: number;
    data?: {
      error?: {
        code?: number;
        message?: string;
        errors?: Array<{ reason?: string; message?: string }>;
      };
    };
  };
}

export function mapGoogleError(err: unknown): AppError {
  if (err instanceof AppError) return err;

  const e = err as GoogleErrorLike;
  const status = e?.response?.status ?? (typeof e?.code === 'number' ? e.code : e?.status);
  const reasons = e?.response?.data?.error?.errors?.map((x) => x.reason) ?? [];
  const rawMessage = e?.response?.data?.error?.message || e?.message || '';

  if (reasons.includes('storageQuotaExceeded')) {
    return new AppError(
      507,
      'DRIVE_QUOTA_EXCEEDED',
      'Your Google Drive storage quota is full. Free up space in Google Drive and try again.'
    );
  }
  if (reasons.includes('rateLimitExceeded') || reasons.includes('userRateLimitExceeded') || status === 429) {
    return new AppError(
      429,
      'RATE_LIMITED',
      'Google Drive rate limit reached. Please wait a moment and try again.'
    );
  }
  if (status === 401 || rawMessage.toLowerCase().includes('invalid_grant')) {
    return new AppError(
      401,
      'AUTH_EXPIRED',
      'Your Google session has expired. Please sign in again.'
    );
  }
  if (status === 403) {
    return new AppError(
      403,
      'DRIVE_FORBIDDEN',
      'Google Drive denied access to this resource. Reconnect your Google account in Settings.'
    );
  }
  if (status === 404) {
    return new AppError(404, 'FILE_NOT_FOUND', 'The requested file was not found in eliteZ.');
  }

  console.error('[eliteZ API Error]', { status, reasons, message: rawMessage });
  return new AppError(
    500,
    'INTERNAL_ERROR',
    'Something went wrong while communicating with Google Drive. Please try again.'
  );
}

export function sendError(res: VercelResponse, err: unknown): void {
  const appErr = err instanceof AppError ? err : mapGoogleError(err);
  const body: ApiErrorResponse = {
    error: {
      code: appErr.code,
      message: appErr.message,
      ...(appErr.details !== undefined ? { details: appErr.details } : {}),
    },
  };
  res.status(appErr.statusCode).json(body);
}

export function assertMethod(
  method: string | undefined,
  allowed: string[],
  res: VercelResponse
): boolean {
  if (!method || !allowed.includes(method.toUpperCase())) {
    res.setHeader('Allow', allowed.join(', '));
    sendError(
      res,
      new AppError(405, 'METHOD_NOT_ALLOWED', `Method ${method ?? 'UNKNOWN'} is not allowed.`)
    );
    return false;
  }
  return true;
}
