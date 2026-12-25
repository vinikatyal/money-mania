import { publicMarketFeed } from '../../../lib/market/feed-server';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;
export async function GET(request: Request) {
  if (new URL(request.url).search)
    return Response.json({ error: 'This public feed accepts no parameters.' }, { status: 400 });
  const feed = await publicMarketFeed();
  return Response.json(feed, {
    status: feed.prices.length ? 200 : 503,
    headers: { 'Cache-Control': 'no-store' },
  });
}
