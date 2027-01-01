import {
  buildClearCookie,
  buildSessionCookie,
  createSessionToken,
  getAuthConfig,
  getAuthenticatedEmail,
  safeEqual,
} from './_auth.js';

interface VercelReq {
  method?: string;
  headers?: Record<string, string | string[] | undefined>;
  body?: { email?: string; password?: string };
}

interface VercelRes {
  status: (code: number) => VercelRes;
  json: (data: unknown) => void;
  setHeader: (k: string, v: string) => void;
}

function getCookieHeader(req: VercelReq): string | undefined {
  const raw = req.headers?.cookie;
  return Array.isArray(raw) ? raw.join('; ') : raw;
}

export default async function handler(req: VercelReq, res: VercelRes) {
  res.setHeader('Cache-Control', 'no-store');
  const config = getAuthConfig();

  if (req.method === 'GET') {
    if (!config) {
      res.status(200).json({ configured: false, authenticated: true });
      return;
    }
    const email = getAuthenticatedEmail(getCookieHeader(req));
    res.status(200).json({
      configured: true,
      authenticated: Boolean(email),
      email: email || undefined,
    });
    return;
  }

  if (req.method === 'POST') {
    if (!config) {
      res.status(400).json({ error: 'Server auth env vars are not configured.' });
      return;
    }
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    const emailOk = safeEqual(email, config.email);
    const passOk = safeEqual(password, config.password);

    if (!emailOk || !passOk) {
      // Constant small delay slows brute-force guessing
      await new Promise((r) => setTimeout(r, 450));
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const token = createSessionToken(config.email, config.secret);
    res.setHeader('Set-Cookie', buildSessionCookie(token));
    res.status(200).json({ ok: true, email: config.email });
    return;
  }

  if (req.method === 'DELETE') {
    res.setHeader('Set-Cookie', buildClearCookie());
    res.status(200).json({ ok: true });
    return;
  }

  res.status(405).json({ error: 'Method not allowed' });
}
