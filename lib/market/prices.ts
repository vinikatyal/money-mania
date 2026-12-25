import { isDate, quoteKey, type Holding, type Quote } from '../domain/model.ts';
import { readCsv } from '../statements/csv.ts';
export type PriceSource = 'AMFI' | 'NSE';
export type MarketPrice = {
  source: PriceSource;
  identifiers: string[];
  name: string;
  date: string;
  price: number;
};
export type MarketFeed = {
  prices: MarketPrice[];
  fetchedAt: string;
  sources: { source: PriceSource; count: number; error: string | null }[];
};
const isin = /^[A-Z]{2}[A-Z0-9]{9}[0-9]$/;
const monthNames = [
  'jan',
  'feb',
  'mar',
  'apr',
  'may',
  'jun',
  'jul',
  'aug',
  'sep',
  'oct',
  'nov',
  'dec',
];
function feedDate(raw: string): string {
  const value = raw.trim();
  if (isDate(value)) return value;
  const m = /^(\d{1,2})-([A-Za-z]{3})-(\d{4})$/.exec(value);
  if (!m) return '';
  const month = monthNames.indexOf(m[2].toLowerCase()) + 1;
  const date = `${m[3]}-${String(month).padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return isDate(date) ? date : '';
}
function validPrice(raw: string) {
  const p = Number(raw.trim());
  return Number.isFinite(p) && p > 0 && p <= 1e12 ? p : null;
}
export function parseAmfi(text: string, asOf: string): MarketPrice[] {
  if (text.length > 12_000_000) throw Error('AMFI response is too large.');
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/);
  const header = lines
    .find((l) => l.startsWith('Scheme Code;'))
    ?.split(';')
    .map((s) => s.trim());
  if (!header) throw Error('AMFI file header is not recognized.');
  const code = header.indexOf('Scheme Code'),
    name = header.indexOf('Scheme Name'),
    nav = header.indexOf('Net Asset Value'),
    date = header.indexOf('Date');
  const ids = header.map((s, i) => (s.startsWith('ISIN') ? i : -1)).filter((i) => i >= 0);
  const plan = header.indexOf('Plan'),
    option = header.indexOf('Option');
  if ([code, name, nav, date].some((i) => i < 0) || !ids.length)
    throw Error('AMFI file is missing required columns.');
  const prices: MarketPrice[] = [];
  for (const line of lines) {
    const row = line.split(';').map((s) => s.trim());
    if (row.length !== header.length || !/^\d+$/.test(row[code])) continue;
    const price = validPrice(row[nav]),
      day = feedDate(row[date]);
    if (price === null || !day || day > asOf) continue;
    const identifiers = [row[code], ...ids.map((i) => row[i]).filter((s) => isin.test(s))];
    prices.push({
      source: 'AMFI',
      identifiers: [...new Set(identifiers)],
      name: [row[name], plan >= 0 ? row[plan] : '', option >= 0 ? row[option] : '']
        .filter(Boolean)
        .join(' · '),
      date: day,
      price,
    });
  }
  if (!prices.length) throw Error('AMFI file contained no valid dated NAVs.');
  return prices;
}
export function parseNse(text: string, expectedDate: string): MarketPrice[] {
  if (text.length > 12_000_000) throw Error('NSE response is too large.');
  const [rawHeader, ...rows] = readCsv(text.replace(/^\uFEFF/, ''));
  if (!rawHeader) throw Error('NSE file is empty.');
  const col = (name: string) => rawHeader.indexOf(name);
  const date = col('TradDt'),
    symbol = col('TckrSymb'),
    series = col('SctySrs'),
    id = col('ISIN'),
    close = col('ClsPric'),
    name = col('FinInstrmNm');
  if ([date, symbol, series, id, close].some((i) => i < 0))
    throw Error('NSE UDiFF file header is not recognized.');
  const prices: MarketPrice[] = [];
  for (const row of rows) {
    if (
      row.length !== rawHeader.length ||
      row[series] !== 'EQ' ||
      row[date] !== expectedDate ||
      !isin.test(row[id]) ||
      !row[symbol]
    )
      continue;
    const price = validPrice(row[close]);
    if (price === null) continue;
    prices.push({
      source: 'NSE',
      identifiers: [row[id], row[symbol].toUpperCase()],
      name: name >= 0 ? row[name] : row[symbol],
      date: expectedDate,
      price,
    });
  }
  if (!prices.length)
    throw Error('NSE file contained no valid EQ-series closing prices for this date.');
  return prices;
}
export function validateMarketFeed(raw: unknown): MarketFeed {
  const f = raw as MarketFeed;
  if (
    !f ||
    !Array.isArray(f.prices) ||
    f.prices.length > 100000 ||
    !Array.isArray(f.sources) ||
    f.sources.length !== 2 ||
    typeof f.fetchedAt !== 'string' ||
    !Number.isFinite(Date.parse(f.fetchedAt))
  )
    throw Error('Invalid market-price response.');
  if (
    new Set(f.sources.map((s) => s?.source)).size !== 2 ||
    f.sources.some(
      (s) =>
        !s ||
        !['AMFI', 'NSE'].includes(s.source) ||
        !Number.isInteger(s.count) ||
        s.count < 0 ||
        (s.error !== null && typeof s.error !== 'string'),
    )
  )
    throw Error('Invalid market-source status.');
  for (const p of f.prices)
    if (
      !p ||
      !['AMFI', 'NSE'].includes(p.source) ||
      !Array.isArray(p.identifiers) ||
      !p.identifiers.length ||
      p.identifiers.length > 4 ||
      p.identifiers.some((id) => typeof id !== 'string' || !/^[A-Z0-9&.\-]{1,80}$/.test(id)) ||
      typeof p.name !== 'string' ||
      p.name.length > 500 ||
      !isDate(p.date) ||
      typeof p.price !== 'number' ||
      !Number.isFinite(p.price) ||
      p.price <= 0 ||
      p.price > 1e12
    )
      throw Error('Invalid market quote.');
  return f;
}
export function matchMarketPrices(
  holdings: Holding[],
  quotes: Quote[],
  feed: MarketFeed,
  asOf: string,
) {
  const index = new Map<string, MarketPrice[]>();
  for (const p of feed.prices)
    for (const id of p.identifiers) {
      const key = p.source + '|' + id;
      const rows = index.get(key) ?? [];
      rows.push(p);
      index.set(key, rows);
    }
  const latest = new Map<string, Quote>();
  for (const q of quotes) {
    const key = quoteKey(q.kind, q.symbol);
    if (!latest.has(key) || latest.get(key)!.date < q.date) latest.set(key, q);
  }
  const seen = new Set<string>(),
    updates: Quote[] = [],
    skipped: { symbol: string; name: string; reason: string }[] = [];
  for (const h of holdings) {
    const key = quoteKey(h.kind, h.symbol);
    if (seen.has(key)) continue;
    seen.add(key);
    const source =
      h.kind === 'mutual_fund' ? 'AMFI' : ['equity', 'etf'].includes(h.kind) ? 'NSE' : null;
    const skip = (reason: string) => skipped.push({ symbol: h.symbol, name: h.name, reason });
    if (!source) {
      skip('No automatic source for this asset class.');
      continue;
    }
    const matches = (index.get(source + '|' + h.symbol.toUpperCase()) ?? []).filter(
      (p) => p.date <= asOf,
    );
    const newest = matches.reduce((date, p) => (p.date > date ? p.date : date), '');
    const rows = matches.filter((p) => p.date === newest);
    if (!rows.length) {
      skip('No exact identifier match in the available feed.');
      continue;
    }
    if (new Set(rows.map((p) => JSON.stringify([p.price, p.identifiers]))).size !== 1) {
      skip('Ambiguous identifier; saved price unchanged.');
      continue;
    }
    const p = rows[0];
    if (Date.parse(asOf) - Date.parse(p.date) > 7 * 86400000) {
      skip('Source quote is over seven days old.');
      continue;
    }
    if (p.date <= (latest.get(key)?.date ?? '')) {
      skip('A quote for this date or a later date is already saved.');
      continue;
    }
    updates.push({ symbol: h.symbol, kind: h.kind, date: p.date, price: p.price, source });
  }
  return { updates, skipped };
}
