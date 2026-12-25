// Server-only public downloads. This module never reads vault data or receives instrument IDs.
import { inflateRawSync } from 'node:zlib';
import { today } from '../domain/model.ts';
import {
  parseAmfi,
  parseNse,
  type MarketFeed,
  type MarketPrice,
  type PriceSource,
} from './prices.ts';
export function unzipPriceCsv(input: Uint8Array): string {
  const b = Buffer.from(input);
  if (b.length > 8_000_000) throw Error('Price archive is too large.');
  let end = -1;
  for (let i = b.length - 22; i >= Math.max(0, b.length - 65557); i--)
    if (b.readUInt32LE(i) === 0x06054b50) {
      end = i;
      break;
    }
  if (end < 0 || b.readUInt16LE(end + 4) !== 0 || b.readUInt16LE(end + 6) !== 0)
    throw Error('Invalid price ZIP archive.');
  const count = b.readUInt16LE(end + 10);
  let pos = b.readUInt32LE(end + 16);
  const files: string[] = [];
  if (count < 1 || count > 10) throw Error('Unexpected files in price archive.');
  for (let n = 0; n < count; n++) {
    if (pos + 46 > b.length || b.readUInt32LE(pos) !== 0x02014b50)
      throw Error('Invalid ZIP directory.');
    const flags = b.readUInt16LE(pos + 8),
      method = b.readUInt16LE(pos + 10),
      size = b.readUInt32LE(pos + 20),
      rawSize = b.readUInt32LE(pos + 24),
      nameLength = b.readUInt16LE(pos + 28),
      extra = b.readUInt16LE(pos + 30),
      comment = b.readUInt16LE(pos + 32),
      offset = b.readUInt32LE(pos + 42);
    const name = b.subarray(pos + 46, pos + 46 + nameLength).toString('utf8');
    pos += 46 + nameLength + extra + comment;
    if (!name.endsWith('.csv')) continue;
    if (
      flags & 1 ||
      ![0, 8].includes(method) ||
      rawSize > 12_000_000 ||
      size > 8_000_000 ||
      offset + 30 > b.length ||
      b.readUInt32LE(offset) !== 0x04034b50
    )
      throw Error('Unsupported price archive entry.');
    const start = offset + 30 + b.readUInt16LE(offset + 26) + b.readUInt16LE(offset + 28);
    if (start + size > b.length) throw Error('Truncated price archive.');
    const data =
      method === 0
        ? b.subarray(start, start + size)
        : inflateRawSync(b.subarray(start, start + size), { maxOutputLength: 12_000_000 });
    if (data.length !== rawSize) throw Error('Incomplete price CSV.');
    files.push(data.toString('utf8'));
  }
  if (files.length !== 1) throw Error('Expected one price CSV.');
  return files[0];
}
async function download(url: string, signal: AbortSignal): Promise<Uint8Array> {
  const response = await fetch(url, {
    signal,
    redirect: 'error',
    cache: 'no-store',
    headers: { Accept: 'text/plain, text/csv, application/zip' },
  });
  if (!response.ok) throw Error(`Source returned HTTP ${response.status}.`);
  if (Number(response.headers.get('content-length') ?? 0) > 8_000_000)
    throw Error('Source file exceeds 8 MB.');
  if (!response.body) throw Error('Source returned an empty file.');
  const reader = response.body.getReader(),
    chunks: Uint8Array[] = [];
  let length = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.length;
      if (length > 8_000_000) throw Error('Source file exceeds 8 MB.');
      chunks.push(value);
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
  const out = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  return out;
}
async function amfi(asOf: string): Promise<MarketPrice[]> {
  const bytes = await download(
    'https://portal.amfiindia.com/spages/NAVAll.txt',
    AbortSignal.timeout(12000),
  );
  return parseAmfi(new TextDecoder().decode(bytes), asOf);
}
async function nse(asOf: string): Promise<MarketPrice[]> {
  const deadline = AbortSignal.timeout(18000);
  let error = 'No recent NSE closing file is available.';
  for (let ago = 0; ago < 7; ago++) {
    const date = new Date(Date.parse(asOf) - ago * 86400000).toISOString().slice(0, 10);
    const day = new Date(date).getUTCDay();
    if (day === 0 || day === 6) continue;
    try {
      const bytes = await download(
        `https://nsearchives.nseindia.com/content/cm/BhavCopy_NSE_CM_0_0_0_${date.replaceAll('-', '')}_F_0000.csv.zip`,
        AbortSignal.any([deadline, AbortSignal.timeout(5000)]),
      );
      return parseNse(unzipPriceCsv(bytes), date);
    } catch (e) {
      error = (e as Error).message;
      if (deadline.aborted) break;
    }
  }
  throw Error(error);
}
let cached: { feed: MarketFeed; expires: number } | null = null;
let pending: Promise<MarketFeed> | null = null;
export async function publicMarketFeed(): Promise<MarketFeed> {
  if (cached && cached.expires > Date.now()) return cached.feed;
  if (pending) return pending;
  pending = (async () => {
    const asOf = today();
    const results = await Promise.allSettled([amfi(asOf), nse(asOf)]);
    const prices: MarketPrice[] = [];
    const sources = results.map((r, i) => {
      const source: PriceSource = i === 0 ? 'AMFI' : 'NSE';
      if (r.status === 'fulfilled') {
        prices.push(...r.value);
        return { source, count: r.value.length, error: null };
      }
      return {
        source,
        count: 0,
        error: `${source} is unavailable or its file format changed. Retry later; saved prices are unchanged for this source.`,
      };
    });
    const feed = { prices, sources, fetchedAt: new Date().toISOString() };
    cached = { feed, expires: Date.now() + (sources.some((s) => s.error) ? 60000 : 30 * 60000) };
    return feed;
  })();
  try {
    return await pending;
  } finally {
    pending = null;
  }
}
