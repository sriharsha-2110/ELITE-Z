import type { VercelRequest, VercelResponse } from '@vercel/node';
import type { SessionResponse } from '../../shared/types';
import { requireSession } from '../../server/utils/auth';
import { getConfig, isAppConfigured } from '../../server/utils/config';
import { ensureEliteZFolder } from '../../server/utils/drive';
import { assertMethod } from '../../server/utils/errors';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!assertMethod(req.method, ['GET'], res)) return;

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

    // Optional explicit connection refresh (used by Settings page)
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
}
