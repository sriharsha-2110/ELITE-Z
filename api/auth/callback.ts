import { google } from 'googleapis';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import {
  clearOAuthState,
  createOAuthClient,
  isAuthorizedEmail,
  readOAuthState,
  writeSession,
} from '../../server/utils/auth';
import { getConfig, isAppConfigured } from '../../server/utils/config';
import { safeEqual } from '../../server/utils/crypto';
import { ensureEliteZFolder } from '../../server/utils/drive';
import { assertMethod } from '../../server/utils/errors';

function redirectWithError(res: VercelResponse, code: string) {
  res.redirect(302, `/login?error=${encodeURIComponent(code)}`);
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!assertMethod(req.method, ['GET'], res)) return;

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
      // Revoke the unauthorized token promptly for extra privacy hygiene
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

    // Write session cookie first, then locate/create the dedicated eliteZ Drive folder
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
    res.redirect(302, destination);
  } catch (err) {
    console.error('[eliteZ] OAuth callback failed:', err);
    return redirectWithError(res, 'oauth_failed');
  }
}
