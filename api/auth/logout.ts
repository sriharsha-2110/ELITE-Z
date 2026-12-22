import type { VercelRequest, VercelResponse } from '@vercel/node';
import { clearSession, createOAuthClient, readSession } from '../../server/utils/auth';
import { verifyCsrf } from '../../server/utils/csrf';
import { assertMethod, sendError } from '../../server/utils/errors';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!assertMethod(req.method, ['POST'], res)) return;

  try {
    verifyCsrf(req);

    const session = readSession(req);
    if (session?.accessToken) {
      const oauthClient = createOAuthClient(req);
      // Best-effort token revocation; always clear the local cookie regardless
      await oauthClient.revokeToken(session.accessToken).catch(() => undefined);
    }

    clearSession(req, res);
    res.status(200).json({ loggedOut: true });
  } catch (err) {
    clearSession(req, res);
    sendError(res, err);
  }
}
