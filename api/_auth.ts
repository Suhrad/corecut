import crypto from 'node:crypto';

const COOKIE_NAME = 'corecut_session';
const MAX_AGE_SEC = 60 * 60 * 24 * 30; // 30 days

export interface AuthConfig {
  email: string;
  password: string;
  secret: string;
}

export function getAuthConfig(): AuthConfig | null {
  const email = process.env.AUTH_EMAIL?.trim().toLowerCase();
  const password = process.env.AUTH_PASSWORD;
  const secret = process.env.AUTH_SECRET;
  if (!email || !password || !secret || secret.length < 16) return null;
  return { email, password, secret };
}

export function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) {
    // Still run timingSafeEqual to avoid leaking length cheaply
    crypto.timingSafeEqual(bufA, bufA);
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

export function createSessionToken(email: string, secret: string): string {
  const exp = Math.floor(Date.now() / 1000) + MAX_AGE_SEC;
  const payload = Buffer.from(JSON.stringify({ email, exp })).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string | undefined, config: AuthConfig): string | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expected = crypto.createHmac('sha256', config.secret).update(payload).digest('base64url');
  if (!safeEqual(sig, expected)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      email?: string;
      exp?: number;
    };
    if (!parsed.exp || parsed.exp < Math.floor(Date.now() / 1000)) return null;
    if (!parsed.email || !safeEqual(parsed.email.toLowerCase(), config.email)) return null;
    return parsed.email;
  } catch {
    return null;
  }
}

export function parseCookies(header?: string): Record<string, string> {
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    out[k] = decodeURIComponent(v);
  }
  return out;
}

export function getAuthenticatedEmail(cookieHeader?: string): string | null {
  const config = getAuthConfig();
  if (!config) return null;
  const cookies = parseCookies(cookieHeader);
  return verifySessionToken(cookies[COOKIE_NAME], config);
}

export function buildSessionCookie(token: string): string {
  const secure = process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);
  return `${COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${MAX_AGE_SEC}${
    secure ? '; Secure' : ''
  }`;
}

export function buildClearCookie(): string {
  const secure = process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);
  return `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0${secure ? '; Secure' : ''}`;
}
