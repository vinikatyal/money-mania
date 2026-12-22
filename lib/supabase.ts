// Supabase Auth and PostgREST are accessed server-side via HTTPS. No service-role key is used.
import { cookies } from 'next/headers';
import type { NextRequest } from 'next/server';
export class CloudError extends Error {
  constructor(
    message: string,
    readonly status = 400,
  ) {
    super(message);
  }
}
export function cloudConfigured() {
  return !!(process.env.SUPABASE_URL?.trim() && process.env.SUPABASE_PUBLISHABLE_KEY?.trim());
}
function config() {
  if (!cloudConfigured()) throw new CloudError('Supabase is not configured.', 503);
  const url = new URL(process.env.SUPABASE_URL!.trim());
  if (
    url.protocol !== 'https:' &&
    !(
      process.env.NODE_ENV !== 'production' &&
      url.protocol === 'http:' &&
      ['localhost', '127.0.0.1'].includes(url.hostname)
    )
  )
    throw new CloudError('Supabase URL must use HTTPS.', 503);
  if (url.username || url.password || url.search || url.hash || url.pathname !== '/')
    throw new CloudError('Set the Supabase project URL without a path.', 503);
  return { url: url.origin, key: process.env.SUPABASE_PUBLISHABLE_KEY!.trim() };
}
export function checkOrigin(req: NextRequest) {
  const origin = req.headers.get('origin');
  if (origin && new URL(origin).host !== req.headers.get('host'))
    throw new CloudError('Cross-origin writes are disabled.', 403);
}
export type CloudIdentity = { id: string; email: string };
export type CloudSession = { user: CloudIdentity; token: string };
type Tokens = {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  user?: { id: string; email?: string };
};
const accessCookie = 'mm_sb_access',
  refreshCookie = 'mm_sb_refresh';
async function send(path: string, init: RequestInit = {}, token?: string) {
  const { url, key } = config();
  try {
    return await fetch(url + path, {
      ...init,
      cache: 'no-store',
      headers: {
        apikey: key,
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...init.headers,
      },
    });
  } catch {
    throw new CloudError(
      'Cannot reach Supabase. Check the project configuration and try again.',
      503,
    );
  }
}
async function storeTokens(tokens: Tokens) {
  if (!tokens.access_token || !tokens.refresh_token || !Number.isFinite(tokens.expires_in))
    throw new CloudError('Invalid Supabase session.', 502);
  const jar = await cookies();
  const opts = {
    httpOnly: true,
    sameSite: 'lax' as const,
    path: '/',
    secure: process.env.VERCEL === '1' || process.env.MONEYMANIA_SECURE_COOKIES === '1',
  };
  jar.set(accessCookie, tokens.access_token, {
    ...opts,
    maxAge: Math.max(1, Math.floor(tokens.expires_in)),
  });
  jar.set(refreshCookie, tokens.refresh_token, { ...opts, maxAge: 60 * 60 * 24 * 30 });
}
async function clearTokens() {
  const jar = await cookies();
  jar.delete(accessCookie);
  jar.delete(refreshCookie);
}
async function userFor(token: string): Promise<CloudIdentity | null> {
  const r = await send('/auth/v1/user', {}, token);
  if (r.status === 401 || r.status === 403) return null;
  if (!r.ok) throw new CloudError('Unable to verify your Supabase session.', 503);
  const u = await r.json();
  if (typeof u.id !== 'string') return null;
  return { id: u.id, email: typeof u.email === 'string' ? u.email : '' };
}
export async function signIn(email: string, password: string): Promise<CloudIdentity> {
  if (!email || !password || email.length > 320 || password.length > 1024)
    throw new CloudError('Enter your email and password.');
  const r = await send('/auth/v1/token?grant_type=password', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
  if (!r.ok)
    throw new CloudError(
      r.status === 429
        ? 'Too many sign-in attempts. Try again later.'
        : r.status >= 500
          ? 'Supabase authentication is unavailable.'
          : 'Sign-in failed. Check your email, password and account confirmation.',
      r.status === 429 ? 429 : r.status >= 500 ? 503 : 401,
    );
  const t: Tokens = await r.json();
  const u = await userFor(t.access_token);
  if (!u) throw new CloudError('Unable to verify your account.', 401);
  await storeTokens(t);
  return u;
}
export async function cloudSession(): Promise<CloudSession | null> {
  const jar = await cookies();
  const access = jar.get(accessCookie)?.value;
  const refresh = jar.get(refreshCookie)?.value;
  if (access) {
    const user = await userFor(access);
    if (user) return { user, token: access };
  }
  if (!refresh) {
    await clearTokens();
    return null;
  }
  const r = await send('/auth/v1/token?grant_type=refresh_token', {
    method: 'POST',
    body: JSON.stringify({ refresh_token: refresh }),
  });
  if (!r.ok) {
    if (r.status >= 500 || r.status === 429)
      throw new CloudError('Supabase session refresh is temporarily unavailable.', 503);
    await clearTokens();
    return null;
  }
  const t: Tokens = await r.json();
  const user = await userFor(t.access_token);
  if (!user) {
    await clearTokens();
    return null;
  }
  await storeTokens(t);
  return { user, token: t.access_token };
}
export async function signOut() {
  const jar = await cookies(),
    token = jar.get(accessCookie)?.value;
  try {
    if (token) await send('/auth/v1/logout?scope=local', { method: 'POST' }, token);
  } finally {
    await clearTokens();
  }
}
export async function cloudRequest(path: string, session: CloudSession, init: RequestInit = {}) {
  const r = await send('/rest/v1/' + path, init, session.token);
  if (!r.ok) {
    let code = '';
    try {
      code = String((await r.json()).code || '');
    } catch {}
    if (r.status === 401) throw new CloudError('Your cloud session expired. Sign in again.', 401);
    if (code === '42P01' || code === 'PGRST205')
      throw new CloudError('Run the MoneyMania Supabase SQL migration first.', 503);
    if (r.status === 409 || code === '23505')
      throw new CloudError(
        'Your workspace changed in another request. Refresh and try again.',
        409,
      );
    throw new CloudError(
      'Supabase could not complete the database request. Check the migration and permissions.',
      r.status === 403 ? 403 : 502,
    );
  }
  return r;
}
