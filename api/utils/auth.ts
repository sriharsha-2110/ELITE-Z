import { google } from 'googleapis';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import {
  getConfig,
  getMissingEnvVars,
  isAppConfigured,
  OAUTH_STATE_COOKIE_NAME,
  OAUTH_STATE_TTL_SECONDS,
  SESSION_COOKIE_NAME,
  SESSION_TTL_SECONDS,
} from './config';
import {
  clearHttpOnlyCookie,
  getCookies,
  isHttpsRequest,
  setHttpOnlyCookie,
} from './cookies';
import { decryptJson, encryptJson } from './crypto';
import { AppError } from './errors';

export interface SessionData {
  email: string;
  name: string;
  picture?: string;
  accessToken: string;
  refreshToken?: string;
  expiresAt: number;
  folderId?: string;
}

export interface OAuthStateData {
  state: string;
  codeVerifier: string;
  returnTo: string;
  createdAt: number;
}

export function createOAuthClient(req?: VercelRequest) {
  const host = req
    ? ((req.headers['x-forwarded-host'] || req.headers.host) as string | undefined)
    : undefined;
  const proto = req
    ? (req.headers['x-forwarded-proto'] as string | undefined)?.split(',')[0]?.trim()
    : undefined;
  const config = getConfig(host, proto);
  return new google.auth.OAuth2(
    config.googleClientId,
    config.googleClientSecret,
    config.googleRedirectUri
  );
}

export function readSession(req: VercelRequest): SessionData | null {
  if (!isAppConfigured()) return null;
  const config = getConfig();
  const cookies = getCookies(req);
  const token = cookies[SESSION_COOKIE_NAME];
  if (!token) return null;
  const parsed = decryptJson<SessionData>(token, config.sessionSecret);
  if (!parsed || !parsed.email || !parsed.accessToken) return null;
  return parsed;
}

export function writeSession(
  req: VercelRequest,
  res: VercelResponse,
  session: SessionData
): void {
  const config = getConfig();
  const sealed = encryptJson(session, config.sessionSecret);
  setHttpOnlyCookie(res, SESSION_COOKIE_NAME, sealed, SESSION_TTL_SECONDS, {
    secure: isHttpsRequest(req),
    sameSite: 'lax',
  });
}

export function clearSession(req: VercelRequest, res: VercelResponse): void {
  clearHttpOnlyCookie(res, SESSION_COOKIE_NAME, isHttpsRequest(req));
}

export function saveOAuthState(
  req: VercelRequest,
  res: VercelResponse,
  stateData: OAuthStateData
): void {
  const config = getConfig();
  const sealed = encryptJson(stateData, config.sessionSecret);
  setHttpOnlyCookie(res, OAUTH_STATE_COOKIE_NAME, sealed, OAUTH_STATE_TTL_SECONDS, {
    secure: isHttpsRequest(req),
    sameSite: 'lax',
  });
}

export function readOAuthState(req: VercelRequest): OAuthStateData | null {
  if (!isAppConfigured()) return null;
  const config = getConfig();
  const cookies = getCookies(req);
  const token = cookies[OAUTH_STATE_COOKIE_NAME];
  if (!token) return null;
  const parsed = decryptJson<OAuthStateData>(token, config.sessionSecret);
  if (!parsed || !parsed.state || !parsed.codeVerifier) return null;
  if (Date.now() - parsed.createdAt > OAUTH_STATE_TTL_SECONDS * 1000) return null;
  return parsed;
}

export function clearOAuthState(req: VercelRequest, res: VercelResponse): void {
  clearHttpOnlyCookie(res, OAUTH_STATE_COOKIE_NAME, isHttpsRequest(req));
}

export function isAuthorizedEmail(email: string, allowedEmails: string[]): boolean {
  if (allowedEmails.length === 0) return false;
  return allowedEmails.includes(email.trim().toLowerCase());
}

export function sanitizeReturnPath(raw: unknown): string {
  if (typeof raw !== 'string') return '/';
  const trimmed = raw.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.includes('\\')) {
    return '/';
  }
  return trimmed;
}

export interface AuthenticatedContext {
  session: SessionData;
  oauthClient: InstanceType<typeof google.auth.OAuth2>;
  accessToken: string;
  updateSession: (patch: Partial<SessionData>) => void;
}

/**
 * Verifies the encrypted HTTP-only session cookie, re-checks email allowlist,
 * and transparently refreshes expired Google OAuth access tokens.
 */
export async function requireSession(
  req: VercelRequest,
  res: VercelResponse
): Promise<AuthenticatedContext> {
  if (!isAppConfigured()) {
    throw new AppError(
      503,
      'APP_NOT_CONFIGURED',
      `Server environment is not fully configured. Missing: ${getMissingEnvVars().join(', ')}.`
    );
  }

  const config = getConfig();
  const session = readSession(req);
  if (!session) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication required. Please sign in with Google.');
  }

  if (!isAuthorizedEmail(session.email, config.allowedEmails)) {
    clearSession(req, res);
    throw new AppError(
      403,
      'FORBIDDEN_EMAIL',
      'This Google account is not authorized to access eliteZ.'
    );
  }

  const oauthClient = createOAuthClient(req);
  oauthClient.setCredentials({
    access_token: session.accessToken,
    refresh_token: session.refreshToken,
    expiry_date: session.expiresAt,
  });

  let currentSession: SessionData = { ...session };
  const needsRefresh = Date.now() >= session.expiresAt - 60_000;

  if (needsRefresh) {
    if (!session.refreshToken) {
      clearSession(req, res);
      throw new AppError(401, 'AUTH_EXPIRED', 'Your Google session expired. Please sign in again.');
    }

    try {
      const { credentials } = await oauthClient.refreshAccessToken();
      if (!credentials.access_token) {
        throw new Error('Missing refreshed access token');
      }
      currentSession = {
        ...currentSession,
        accessToken: credentials.access_token,
        refreshToken: credentials.refresh_token || currentSession.refreshToken,
        expiresAt: credentials.expiry_date || Date.now() + 3500 * 1000,
      };
      oauthClient.setCredentials({
        access_token: currentSession.accessToken,
        refresh_token: currentSession.refreshToken,
        expiry_date: currentSession.expiresAt,
      });
      writeSession(req, res, currentSession);
    } catch (err) {
      console.error('[eliteZ] Token refresh failed:', err);
      clearSession(req, res);
      throw new AppError(
        401,
        'AUTH_EXPIRED',
        'Your Google session expired and could not be refreshed. Please sign in again.'
      );
    }
  }

  const updateSession = (patch: Partial<SessionData>) => {
    currentSession = { ...currentSession, ...patch };
    writeSession(req, res, currentSession);
  };

  return {
    session: currentSession,
    oauthClient,
    accessToken: currentSession.accessToken,
    updateSession,
  };
}
