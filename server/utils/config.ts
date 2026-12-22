import {
  DEFAULT_MAX_FILE_SIZE_BYTES,
  DEFAULT_STORAGE_LIMIT_BYTES,
  DRIVE_FOLDER_NAME_DEFAULT,
} from '../../shared/types';

export const OAUTH_SCOPES = [
  'openid',
  'email',
  'profile',
  'https://www.googleapis.com/auth/drive.file',
];

export const SESSION_COOKIE_NAME = 'elitez_session';
export const OAUTH_STATE_COOKIE_NAME = 'elitez_oauth_state';
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days
export const OAUTH_STATE_TTL_SECONDS = 60 * 10; // 10 minutes

export interface AppConfig {
  googleClientId: string;
  googleClientSecret: string;
  googleRedirectUri: string;
  allowedEmails: string[];
  sessionSecret: string;
  appUrl: string;
  driveFolderName: string;
  storageLimitBytes: number;
  maxFileSizeBytes: number;
  isProduction: boolean;
}

function parsePositiveInt(raw: string | undefined, fallback: number): number {
  if (!raw) return fallback;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  return Math.floor(parsed);
}

export function getMissingEnvVars(): string[] {
  const missing: string[] = [];
  if (!process.env.GOOGLE_CLIENT_ID?.trim()) missing.push('GOOGLE_CLIENT_ID');
  if (!process.env.GOOGLE_CLIENT_SECRET?.trim()) missing.push('GOOGLE_CLIENT_SECRET');
  if (!process.env.ALLOWED_EMAIL?.trim()) missing.push('ALLOWED_EMAIL');
  const secret = process.env.SESSION_SECRET?.trim() ?? '';
  if (secret.length < 32) missing.push('SESSION_SECRET (min 32 chars)');
  return missing;
}

export function isAppConfigured(): boolean {
  return getMissingEnvVars().length === 0;
}

export function isProductionEnv(): boolean {
  return process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);
}

export function getAppUrl(fallbackHost?: string, proto?: string): string {
  const configured = process.env.APP_URL?.trim();
  if (configured) {
    return configured.replace(/\/+$/, '');
  }
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  }
  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL}`;
  }
  if (fallbackHost) {
    const scheme = proto || (fallbackHost.includes('localhost') || fallbackHost.startsWith('127.') ? 'http' : 'https');
    return `${scheme}://${fallbackHost}`;
  }
  return 'http://localhost:3000';
}

export function getConfig(reqHost?: string, reqProto?: string): AppConfig {
  const appUrl = getAppUrl(reqHost, reqProto);
  const googleClientId = process.env.GOOGLE_CLIENT_ID?.trim() ?? '';
  const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim() ?? '';
  const googleRedirectUri =
    process.env.GOOGLE_REDIRECT_URI?.trim() || `${appUrl}/api/auth/callback`;
  const allowedEmails = (process.env.ALLOWED_EMAIL ?? '')
    .split(',')
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
  const sessionSecret = process.env.SESSION_SECRET?.trim() ?? '';
  const driveFolderName =
    process.env.DRIVE_FOLDER_NAME?.trim() || DRIVE_FOLDER_NAME_DEFAULT;

  return {
    googleClientId,
    googleClientSecret,
    googleRedirectUri,
    allowedEmails,
    sessionSecret,
    appUrl,
    driveFolderName,
    storageLimitBytes: parsePositiveInt(
      process.env.APP_STORAGE_LIMIT_BYTES,
      DEFAULT_STORAGE_LIMIT_BYTES
    ),
    maxFileSizeBytes: parsePositiveInt(
      process.env.MAX_FILE_SIZE_BYTES,
      DEFAULT_MAX_FILE_SIZE_BYTES
    ),
    isProduction: isProductionEnv(),
  };
}
