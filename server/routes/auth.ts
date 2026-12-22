import { Router } from 'express';
import { CodeChallengeMethod } from 'google-auth-library';
import { google } from 'googleapis';
import type { SessionResponse } from '../../shared/types';
import {
  clearOAuthState,
  clearSession,
  createOAuthClient,
  isAuthorizedEmail,
  readOAuthState,
  readSession,
  requireSession,
  sanitizeReturnPath,
  saveOAuthState,
  writeSession,
} from '../utils/auth';
import { getConfig, getMissingEnvVars, isAppConfigured, OAUTH_SCOPES } from '../utils/config';
import { generatePkcePair, generateRandomToken, safeEqual } from '../utils/crypto';
import { enforceRateLimit, verifyCsrf } from '../utils/csrf';
import { ensureEliteZFolder } from '../utils/drive';
import { AppError, sendError } from '../utils/errors';

export const authRouter = Router();

function redirectWithError(res: Parameters<typeof sendError>[0], code: string) {
  res.redirect(302, `/login?error=${encodeURIComponent(code)}`);
}

// GET /api/auth/google
authRouter.get('/google', (req, res) => {
  try {
    enforceRateLimit(req, 'auth-google', 20, 60_000);

    if (!isAppConfigured()) {
      const missing = getMissingEnvVars().join(', ');
      return sendError(
        res,
        new AppError(
          503,
          'APP_NOT_CONFIGURED',
          `Google OAuth is not configured yet. Missing environment variables: ${missing}.`
        )
      );
    }

    const state = generateRandomToken(32);
    const { codeVerifier, codeChallenge } = generatePkcePair();
    const returnTo = sanitizeReturnPath(req.query.returnTo);

    saveOAuthState(req, res, {
      state,
      codeVerifier,
      returnTo,
      createdAt: Date.now(),
    });

    const oauthClient = createOAuthClient(req);
    const authUrl = oauthClient.generateAuthUrl({
      access_type: 'offline',
      prompt: 'consent',
      include_granted_scopes: true,
      scope: OAUTH_SCOPES,
      state,
      code_challenge: codeChallenge,
      code_challenge_method: CodeChallengeMethod.S256,
    });

    return res.redirect(302, authUrl);
  } catch (err) {
    return sendError(res, err);
  }
});

// GET /api/auth/callback
authRouter.get('/callback', async (req, res) => {
  if (!isAppConfigured()) {
    return redirectWithError(res, 'not_configured');
  }

  const savedState = readOAuthState(req);
  clearOAuthState(req, res);

  if (req.query.error) {
    return redirectWithError(res, 'oauth_denied');
  }

  const code = typeof req.query.code === 'string' ? req.query.code : '';
  const state = typeof req.query.state === 'string' ? req.query.state : '';

  if (!code || !state || !savedState || !safeEqual(state, savedState.state)) {
    return redirectWithError(res, 'invalid_state');
  }

  try {
    const config = getConfig();
    const oauthClient = createOAuthClient(req);
    const { tokens } = await oauthClient.getToken({
      code,
      codeVerifier: savedState.codeVerifier,
    });

    if (!tokens.access_token) {
      return redirectWithError(res, 'missing_token');
    }

    oauthClient.setCredentials(tokens);

    const oauth2 = google.oauth2({ version: 'v2', auth: oauthClient });
    const userInfoRes = await oauth2.userinfo.get();
    const profile = userInfoRes.data;

    if (!profile.email || profile.verified_email !== true) {
      return redirectWithError(res, 'email_unverified');
    }

    if (!isAuthorizedEmail(profile.email, config.allowedEmails)) {
      await oauthClient.revokeToken(tokens.access_token).catch(() => undefined);
      return redirectWithError(res, 'unauthorized_email');
    }

    let currentSession = {
      email: profile.email.toLowerCase(),
      name: profile.name || profile.email.split('@')[0],
      picture: profile.picture || undefined,
      accessToken: tokens.access_token,
      refreshToken: tokens.refresh_token || undefined,
      expiresAt: tokens.expiry_date || Date.now() + 3500 * 1000,
      folderId: undefined as string | undefined,
    };

    writeSession(req, res, currentSession);

    try {
      await ensureEliteZFolder({
        session: currentSession,
        oauthClient,
        accessToken: currentSession.accessToken,
        updateSession: (patch) => {
          currentSession = { ...currentSession, ...patch };
          writeSession(req, res, currentSession);
        },
      });
    } catch (folderErr) {
      console.error('[eliteZ] Folder setup on login deferred:', folderErr);
    }

    const destination = savedState.returnTo || '/';
    return res.redirect(302, destination);
  } catch (err) {
    console.error('[eliteZ] OAuth callback failed:', err);
    return redirectWithError(res, 'oauth_failed');
  }
});

// POST /api/auth/logout
authRouter.post('/logout', async (req, res) => {
  try {
    verifyCsrf(req);

    const session = readSession(req);
    if (session?.accessToken) {
      const oauthClient = createOAuthClient(req);
      await oauthClient.revokeToken(session.accessToken).catch(() => undefined);
    }

    clearSession(req, res);
    return res.status(200).json({ loggedOut: true });
  } catch (err) {
    clearSession(req, res);
    return sendError(res, err);
  }
});

// GET /api/auth/session
authRouter.get('/session', async (req, res) => {
  const config = getConfig();
  if (!isAppConfigured()) {
    const payload: SessionResponse = {
      authenticated: false,
      configured: false,
      user: null,
      error: 'Google OAuth environment variables are not configured yet.',
    };
    return res.status(200).json(payload);
  }

  try {
    const ctx = await requireSession(req, res);

    if (req.query.refresh === '1') {
      await ensureEliteZFolder(ctx, true);
    } else if (!ctx.session.folderId) {
      await ensureEliteZFolder(ctx).catch(() => undefined);
    }

    const payload: SessionResponse = {
      authenticated: true,
      configured: true,
      user: {
        email: ctx.session.email,
        name: ctx.session.name,
        picture: ctx.session.picture,
        folderId: ctx.session.folderId,
        folderName: config.driveFolderName,
      },
    };
    return res.status(200).json(payload);
  } catch {
    const payload: SessionResponse = {
      authenticated: false,
      configured: true,
      user: null,
    };
    return res.status(200).json(payload);
  }
});
