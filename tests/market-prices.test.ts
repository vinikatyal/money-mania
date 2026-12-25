import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deflateRawSync } from 'node:zlib';
import {
  parseAmfi,
  parseNse,
  matchMarketPrices,
  validateMarketFeed,
  type MarketFeed,
} from '../lib/market/prices.ts';
import { unzipPriceCsv } from '../lib/market/feed-server.ts';
import {
  applyAction,
  emptyLedger,
  ledgerSnapshot,
  validateLedger,
} from '../lib/domain/browser-ledger.ts';
import { today, type Holding } from '../lib/domain/model.ts';
const legacy =
  'Scheme Code;ISIN Div Payout/ ISIN Growth;ISIN Div Reinvestment;Scheme Name;Net Asset Value;Date\n100001;INF846K01WO1;-;Test fund;31.61;23-Dec-2026';
const current =
  'Scheme Code;ISIN Div Payout/ ISIN Growth;ISIN Div Reinvestment;Scheme Name;Plan;Option;Net Asset Value;Date\n135762;INF846K01WO1;-;Test fund;Direct Plan;Growth Option;31.6106;23-Dec-2026\n135763;INF846K01WS2;INF846K01WQ6;Test fund;Direct Plan;IDCW;29.17;23-Dec-2026';
const nse =
  'TradDt,BizDt,Sgmt,Src,FinInstrmTp,FinInstrmId,ISIN,TckrSymb,SctySrs,FinInstrmNm,ClsPric\n2026-12-23,2026-12-23,CM,NSE,STK,123,INE040A01034,HDFCBANK,EQ,HDFC Bank,1650\n2026-12-23,2026-12-23,CM,NSE,STK,124,INE040A01034,HDFCBANK,BE,HDFC Bank,1';
const h = (symbol: string, kind: Holding['kind'] = 'mutual_fund'): Holding => ({
  key: symbol,
  symbol,
  kind,
  name: symbol,
  member: 'a',
  account: 'test',
  units: 10,
  cost: 100,
  price: null,
  priceDate: null,
  value: null,
  gain: null,
  lots: [],
});
const feed = (): MarketFeed => ({
  prices: [...parseAmfi(current, '2026-12-24'), ...parseNse(nse, '2026-12-23')],
  fetchedAt: '2026-12-24T10:00:00Z',
  sources: [
    { source: 'AMFI', count: 2, error: null },
    { source: 'NSE', count: 1, error: null },
  ],
});
test('AMFI parser handles old and new headers without mixing NAV with plan columns', () => {
  assert.equal(parseAmfi(legacy, '2026-12-24')[0].price, 31.61);
  const rows = parseAmfi(current, '2026-12-24');
  assert.equal(rows[0].price, 31.6106);
  assert.match(rows[0].name, /Direct Plan/);
  assert(rows[1].identifiers.includes('INF846K01WQ6'));
  assert.throws(() => parseAmfi('<html>Error</html>', '2026-12-24'), /header/);
  assert.throws(() => parseAmfi(current, '2026-12-22'), /no valid/);
});
test('NSE parser accepts only dated EQ-series closing prices', () => {
  const rows = parseNse(nse, '2026-12-23');
  assert.equal(rows.length, 1);
  assert.equal(rows[0].price, 1650);
  assert.deepEqual(rows[0].identifiers, ['INE040A01034', 'HDFCBANK']);
  assert.throws(() => parseNse(nse, '2026-12-22'), /no valid/);
});
test('exact local matching skips unknowns, ambiguity, stale quotes and saved dates', () => {
  const f = feed();
  validateMarketFeed(f);
  const r = matchMarketPrices(
    [h('INF846K01WO1'), h('HDFCBANK', 'equity'), h('Unknown'), h('FD', 'fd')],
    [],
    f,
    '2026-12-24',
  );
  assert.equal(r.updates.length, 2);
  assert.equal(r.skipped.length, 2);
  assert.equal(
    matchMarketPrices(
      [h('INF846K01WO1')],
      [{ symbol: 'INF846K01WO1', kind: 'mutual_fund', date: '2026-12-23', price: 30 }],
      f,
      '2026-12-24',
    ).updates.length,
    0,
  );
  assert.equal(matchMarketPrices([h('INF846K01WO1')], [], f, '2027-01-01').updates.length, 0);
  f.prices.push({ ...f.prices[0], price: 99 });
  assert.equal(matchMarketPrices([h('INF846K01WO1')], [], f, '2026-12-24').updates.length, 0);
});
test('quote refresh commits only recent held assets and preserves manual same-date quotes', () => {
  const l = emptyLedger();
  applyAction(l, { action: 'member', name: 'Owner', pan: 'ABCDE1234F' });
  const member = l.tables.members[0].id;
  applyAction(l, {
    action: 'entry',
    entry: {
      member,
      account: 'test',
      kind: 'equity',
      symbol: 'ABC',
      name: 'ABC',
      date: '2023-01-01',
      type: 'BUY',
      quantity: 1,
      price: 10,
      amount: 10,
      fees: 0,
    },
  });
  const q = { symbol: 'ABC', kind: 'equity', date: today(), price: 20, source: 'NSE' };
  applyAction(l, { action: 'syncPrices', quotes: [q] });
  assert.equal(ledgerSnapshot(l).quotes[0].source, 'NSE');
  applyAction(l, { action: 'price', quote: { ...q, source: undefined, price: 22 } });
  applyAction(l, { action: 'syncPrices', quotes: [q] });
  assert.equal(ledgerSnapshot(l).quotes[0].price, 22);
  assert.deepEqual(validateLedger(l), l);
  assert.throws(
    () => applyAction(l, { action: 'syncPrices', quotes: [{ ...q, symbol: 'NOTHELD' }] }),
    /open holding/,
  );
  assert.throws(
    () => applyAction(l, { action: 'syncPrices', quotes: [{ ...q, date: '2000-01-01' }] }),
    /recent/,
  );
});
function zip(text: string) {
  const name = Buffer.from('prices.csv'),
    raw = Buffer.from(text),
    data = deflateRawSync(raw);
  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50);
  local.writeUInt16LE(8, 8);
  local.writeUInt32LE(data.length, 18);
  local.writeUInt32LE(raw.length, 22);
  local.writeUInt16LE(name.length, 26);
  const central = Buffer.alloc(46);
  central.writeUInt32LE(0x02014b50);
  central.writeUInt16LE(8, 10);
  central.writeUInt32LE(data.length, 20);
  central.writeUInt32LE(raw.length, 24);
  central.writeUInt16LE(name.length, 28);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50);
  end.writeUInt16LE(1, 8);
  end.writeUInt16LE(1, 10);
  end.writeUInt32LE(central.length + name.length, 12);
  end.writeUInt32LE(local.length + name.length + data.length, 16);
  return Buffer.concat([local, name, data, central, name, end]);
}
test('bounded ZIP reading extracts one CSV and rejects corrupt or oversized content', () => {
  assert.equal(unzipPriceCsv(zip(nse)), nse);
  assert.throws(() => unzipPriceCsv(Buffer.from('bad')), /Invalid/);
  const bad = zip(nse);
  bad.writeUInt32LE(13_000_000, bad.length - 22 - 10 - 46 + 24);
  assert.throws(() => unzipPriceCsv(bad), /Unsupported/);
});

test('public feed isolates a failing source, coalesces requests and sends no portfolio inputs', async () => {
  const { publicMarketFeed } = await import('../lib/market/feed-server.ts');
  const original = globalThis.fetch;
  const requested: string[] = [];
  globalThis.fetch = async (input, options) => {
    const url = String(input);
    requested.push(url);
    assert.equal(options?.method, undefined);
    assert.equal(options?.body, undefined);
    assert.equal(options?.redirect, 'error');
    assert.equal(new URL(url).search, '');
    if (url === 'https://portal.amfiindia.com/spages/NAVAll.txt')
      return new Response(current, { status: 200 });
    assert.match(
      url,
      /^https:\/\/nsearchives\.nseindia\.com\/content\/cm\/BhavCopy_NSE_CM_0_0_0_\d{8}_F_0000\.csv\.zip$/,
    );
    return new Response('Unavailable', { status: 503 });
  };
  try {
    const [a, b] = await Promise.all([publicMarketFeed(), publicMarketFeed()]);
    assert.strictEqual(a, b);
    assert(a.prices.length > 0);
    assert.equal(a.sources[0].error, null);
    assert(a.sources[1].error);
    assert.equal(requested.filter((u) => u.includes('amfiindia')).length, 1);
    await publicMarketFeed();
    assert.equal(requested.filter((u) => u.includes('amfiindia')).length, 1);
  } finally {
    globalThis.fetch = original;
  }
});
