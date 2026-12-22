import { CodeChallengeMethod } from 'google-auth-library';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import {
  createOAuthClient,
  sanitizeReturnPath,
  saveOAuthState,
} from '../../server/utils/auth';
import { getMissingEnvVars, isAppConfigured, OAUTH_SCOPES } from '../../server/utils/config';
import { generatePkcePair, generateRandomToken } from '../../server/utils/crypto';
import { assertMethod, sendError, AppError } from '../../server/utils/errors';
import { enforceRateLimit } from '../../server/utils/csrf';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!assertMethod(req.method, ['GET'], res)) return;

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

    res.redirect(302, authUrl);
  } catch (err) {
    sendError(res, err);
  }
}
