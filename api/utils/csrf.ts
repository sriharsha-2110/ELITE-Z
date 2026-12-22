import type { VercelRequest } from '@vercel/node';
import { AppError } from './errors';
import { getAppUrl } from './config';

const rateBuckets = new Map<string, { count: number; resetAt: number }>();

export function getRequestOrigin(req: VercelRequest): string {
  const originHeader = req.headers.origin;
  if (typeof originHeader === 'string' && originHeader.startsWith('http')) {
    try {
      return new URL(originHeader).origin;
    } catch {
      // fall through
    }
  }
  const host = (req.headers['x-forwarded-host'] || req.headers.host) as string | undefined;
  const proto = (req.headers['x-forwarded-proto'] as string | undefined)?.split(',')[0]?.trim();
  return getAppUrl(host, proto);
}

function getAllowedOrigins(req: VercelRequest): Set<string> {
  const origins = new Set<string>();
  const host = (req.headers['x-forwarded-host'] || req.headers.host) as string | undefined;
  const proto = (req.headers['x-forwarded-proto'] as string | undefined)?.split(',')[0]?.trim();

  if (host) {
    const scheme = proto || (host.includes('localhost') || host.startsWith('127.') ? 'http' : 'https');
    origins.add(`${scheme}://${host}`);
  }
  if (process.env.APP_URL) {
    try {
      origins.add(new URL(process.env.APP_URL).origin);
    } catch {
      // ignore invalid URL
    }
  }
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    origins.add(`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`);
  }
  if (process.env.VERCEL_URL) {
    origins.add(`https://${process.env.VERCEL_URL}`);
  }
  return origins;
}

/**
 * Protects state-changing endpoints against CSRF by checking Origin/Referer
 * and optional X-Requested-With header.
 */
export function verifyCsrf(
  req: VercelRequest,
  options?: { allowFormPost?: boolean }
): void {
  const allowedOrigins = getAllowedOrigins(req);
  const origin = typeof req.headers.origin === 'string' ? req.headers.origin : undefined;
  const referer = typeof req.headers.referer === 'string' ? req.headers.referer : undefined;

  if (origin) {
    let parsedOrigin = '';
    try {
      parsedOrigin = new URL(origin).origin;
    } catch {
      throw new AppError(403, 'CSRF_INVALID_ORIGIN', 'Invalid request origin.');
    }
    if (!allowedOrigins.has(parsedOrigin)) {
      throw new AppError(403, 'CSRF_ORIGIN_MISMATCH', 'Cross-origin request blocked.');
    }
  } else if (referer) {
    let parsedReferer = '';
    try {
      parsedReferer = new URL(referer).origin;
    } catch {
      throw new AppError(403, 'CSRF_INVALID_REFERER', 'Invalid request referer.');
    }
    if (!allowedOrigins.has(parsedReferer)) {
      throw new AppError(403, 'CSRF_REFERER_MISMATCH', 'Cross-origin request blocked.');
    }
  } else if (!options?.allowFormPost) {
    // Non-browser API clients without Origin/Referer must still pass the custom header
    const xrw = req.headers['x-requested-with'];
    if (xrw !== 'eliteZ') {
      throw new AppError(403, 'CSRF_CHECK_FAILED', 'Missing CSRF verification header.');
    }
  }

  if (!options?.allowFormPost) {
    const xrw = req.headers['x-requested-with'];
    if (xrw && xrw !== 'eliteZ') {
      throw new AppError(403, 'CSRF_CHECK_FAILED', 'Invalid CSRF verification header.');
    }
  }
}

/**
 * Lightweight per-instance sliding window rate limiter to mitigate bursts/abuse.
 */
export function enforceRateLimit(
  req: VercelRequest,
  bucket: string,
  maxRequests: number,
  windowMs: number
): void {
  const ipRaw =
    (req.headers['x-forwarded-for'] as string | undefined) ||
    (req.headers['x-real-ip'] as string | undefined) ||
    'unknown';
  const ip = ipRaw.split(',')[0].trim();
  const key = `${bucket}:${ip}`;
  const now = Date.now();

  // Opportunistic cleanup to keep map bounded
  if (rateBuckets.size > 500) {
    for (const [k, v] of rateBuckets.entries()) {
      if (v.resetAt <= now) rateBuckets.delete(k);
    }
  }

  const current = rateBuckets.get(key);
  if (!current || current.resetAt <= now) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return;
  }

  if (current.count >= maxRequests) {
    throw new AppError(
      429,
      'RATE_LIMITED',
      'Too many requests. Please wait a moment and try again.'
    );
  }
  current.count += 1;
}
