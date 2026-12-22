import { parse, serialize } from 'cookie';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { isProductionEnv } from './config';

export function getCookies(req: VercelRequest): Record<string, string | undefined> {
  const header = req.headers.cookie;
  if (!header) return {};
  return parse(header);
}

export function appendSetCookie(res: VercelResponse, name: string, cookieValue: string): void {
  const prefix = `${name}=`;
  const existing = res.getHeader('Set-Cookie');
  if (!existing) {
    res.setHeader('Set-Cookie', cookieValue);
    return;
  }
  const list = Array.isArray(existing) ? existing.map(String) : [String(existing)];
  const filtered = list.filter((item) => !item.startsWith(prefix));
  res.setHeader('Set-Cookie', [...filtered, cookieValue]);
}

export function setHttpOnlyCookie(
  res: VercelResponse,
  name: string,
  value: string,
  maxAgeSeconds: number,
  options?: { secure?: boolean; sameSite?: 'lax' | 'strict' | 'none' }
): void {
  const secure = options?.secure ?? isProductionEnv();
  const serialized = serialize(name, value, {
    httpOnly: true,
    secure,
    sameSite: options?.sameSite ?? 'lax',
    path: '/',
    maxAge: maxAgeSeconds,
  });
  appendSetCookie(res, name, serialized);
}

export function clearHttpOnlyCookie(
  res: VercelResponse,
  name: string,
  secure = isProductionEnv()
): void {
  const serialized = serialize(name, '', {
    httpOnly: true,
    secure,
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
    expires: new Date(0),
  });
  appendSetCookie(res, name, serialized);
}

export function isHttpsRequest(req: VercelRequest): boolean {
  const proto = req.headers['x-forwarded-proto'];
  if (typeof proto === 'string') {
    return proto.split(',')[0].trim() === 'https';
  }
  return isProductionEnv();
}
