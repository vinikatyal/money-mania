import { NextRequest, NextResponse } from 'next/server';
import {
  checkOrigin,
  cloudConfigured,
  cloudSession,
  signIn,
  signOut,
  CloudError,
} from '../../../lib/supabase';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const json = (data: unknown, status = 200) =>
  NextResponse.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
function failure(e: unknown) {
  return json(
    { error: e instanceof CloudError ? e.message : 'Authentication request failed.' },
    e instanceof CloudError ? e.status : 400,
  );
}
export async function GET() {
  try {
    return json({
      configured: cloudConfigured(),
      user: cloudConfigured() ? ((await cloudSession())?.user ?? null) : null,
    });
  } catch (e) {
    return failure(e);
  }
}
export async function POST(req: NextRequest) {
  try {
    checkOrigin(req);
    if (!req.headers.get('content-type')?.includes('application/json'))
      return json({ error: 'Expected JSON.' }, 415);
    const body = await req.text();
    if (body.length > 4096) return json({ error: 'Request too large.' }, 413);
    const data = JSON.parse(body);
    if (data.action === 'logout') {
      await signOut();
      return json({ user: null });
    }
    if (
      data.action !== 'login' ||
      typeof data.email !== 'string' ||
      typeof data.password !== 'string'
    )
      return json({ error: 'Invalid login request.' }, 400);
    return json({ user: await signIn(data.email.trim(), data.password) });
  } catch (e) {
    return failure(e);
  }
}
