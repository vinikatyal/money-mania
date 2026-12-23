import { test } from 'node:test';
import assert from 'node:assert/strict';
import { replay, validateDraft, portfolioHoldings } from '../lib/domain/ledger.ts';
import { previewCsv, readCsv } from '../lib/statements/csv.ts';
import type { Entry, Draft, Quote, Balance } from '../lib/domain/model.ts';
const base: Draft = {
  member: 'a',
  account: 'broker',
  kind: 'equity',
  symbol: 'ABC',
  name: 'ABC Ltd',
  date: '2024-02-01',
  type: 'BUY',
  quantity: 10,
  price: 100,
  amount: 1000,
  fees: 10,
};
const entry = (id: string, overrides: Partial<Draft> = {}): Entry => ({
  ...base,
  ...overrides,
  id,
  batch: null,
});
test('FIFO replay dates, acquisition fees and net sale proceeds', () => {
  const quotes: Quote[] = [{ symbol: 'ABC', kind: 'equity', date: '2024-05-01', price: 200 }];
  const result = replay(
    [
      entry('1'),
      entry('2', { date: '2024-03-01', price: 150, amount: 1500, fees: 0 }),
      entry('3', {
        date: '2024-04-01',
        type: 'SELL',
        quantity: 12,
        price: 180,
        amount: 2160,
        fees: 12,
      }),
    ],
    quotes,
  );
  assert.equal(result.gains.length, 2);
  assert.equal(result.gains[0].cost, 1010);
  assert.equal(result.gains[0].proceeds, 1790);
  assert.equal(result.gains[1].cost, 300);
  assert.equal(result.gains[1].proceeds, 358);
  assert.equal(result.holdings[0].units, 8);
  assert.equal(result.holdings[0].cost, 1200);
  assert.equal(result.holdings[0].value, 1600);
  assert.equal(result.holdings[0].gain, 400);
});
test('unknown disposal units never fabricate zero-cost gains', () => {
  const result = replay([entry('1', { type: 'SELL', fees: 0 })], []);
  assert.equal(result.gains.length, 0);
  assert.equal(result.issues[0].units, 10);
  assert.equal(result.holdings.length, 0);
});
test('missing quote stays unavailable; separate owner/account scope', () => {
  const result = replay(
    [entry('1'), entry('2', { member: 'b' }), entry('3', { account: 'other' })],
    [],
  );
  assert.equal(result.holdings.length, 3);
  assert(result.holdings.every((h) => h.value === null));
});
test('PPF interest credits balance and records income', () => {
  const p = validateDraft({ ...base, kind: 'ppf', type: 'CONTRIBUTION', amount: 1000, fees: 0 }),
    i = validateDraft({ ...p, type: 'INTEREST', date: '2024-03-31', amount: 50 });
  const r = replay(
    [
      { ...p, id: '1', batch: null },
      { ...i, id: '2', batch: null },
    ],
    [],
  );
  assert.equal(r.holdings[0].value, 1050);
  assert.equal(r.income[0].amount, 50);
});
test('CSV supports quoted commas, validates rows, identifies repeated known occurrence', () => {
  assert.deepEqual(readCsv('a,b\n"One, Two","a""b"'), [
    ['a', 'b'],
    ['One, Two', 'a"b'],
  ]);
  const csv =
    'account,pan,kind,ticker,name,event_type,trade_date,quantity,price,amount,fees\nbroker,,equity,ABC,ABC Ltd,BUY,2024-02-01,10,100,1000,10\nbroker,,equity,ABC,ABC Ltd,BUY,2024-02-01,10,100,1000,10\n';
  const p = previewCsv(csv, [{ id: 'a', name: 'A', pan: 'ABCDE1234F' }], [entry('1')], 'a');
  assert.equal(p[0].status, 'duplicate');
  assert.equal(p[1].status, 'new');
});
test('invalid dates and transaction amounts fail validation', () => {
  assert.throws(() => validateDraft({ ...base, date: '2024-02-30' }));
  assert.throws(() => validateDraft({ ...base, amount: 100000 }));
  assert.throws(() => validateDraft({ ...base, quantity: -5 }));
});

test('reported sovereign gold bonds are valued independently from FIFO acquisition history', () => {
  const b: Balance = {
    id: 'b1',
    member: 'a',
    account: 'Demat IN00000100000001',
    kind: 'sgb',
    symbol: 'IN0000000001',
    date: '2025-04-30',
    units: 10,
  };
  const quotes: Quote[] = [
    { kind: 'sgb', symbol: b.symbol, date: b.date, price: 6000 },
    { kind: 'sgb', symbol: b.symbol, date: '2025-05-31', price: 6500 },
  ];
  assert.equal(portfolioHoldings([], quotes, [b], '2025-04-29').length, 0);
  const reported = portfolioHoldings([], quotes, [b], b.date)[0];
  assert.equal(reported.kind, 'sgb');
  assert.equal(reported.name, 'Sovereign Gold Bond');
  assert.equal(reported.value, 60000);
  assert.equal(reported.cost, null);
  assert.equal(reported.gain, null);
  assert.equal(reported.statementDate, b.date);
  assert.deepEqual(reported.lots, []);
  assert.equal(replay([], quotes).holdings.length, 0);
  const trade = (id: string, date: string, type: Draft['type'], units: number) =>
    entry(id, {
      member: b.member,
      account: b.account,
      kind: b.kind,
      symbol: b.symbol,
      name: 'SGB Example',
      date,
      type,
      quantity: units,
      price: 5000,
      amount: units * 5000,
      fees: 0,
    });
  // An incomplete acquisition history must not reduce a reported balance to
  // just the recorded buys, or cause the buys to be counted twice.
  const partial = [trade('p', '2025-04-30', 'BUY', 2), trade('s', '2025-05-01', 'SELL', 3)];
  const projected = portfolioHoldings(partial, quotes, [b], '2025-05-31')[0];
  assert.equal(projected.units, 7);
  assert.equal(projected.value, 45500);
  assert.equal(projected.cost, null);
  const complete = [
    trade('full', '2025-04-30', 'SGB_ISSUE', 10),
    trade('sold', '2025-05-01', 'REDEMPTION', 3),
  ];
  const known = portfolioHoldings(complete, quotes, [b], '2025-05-31')[0];
  assert.equal(known.units, 7);
  assert.equal(known.cost, 35000);
  assert.equal(known.gain, 10500);
  assert.equal(known.statementDate, undefined);
  // Subsequent statements replace the same position; different accounts do
  // not combine, and zero units close a previously reported position.
  const newer = { ...b, id: 'b2', date: '2025-05-31', units: 8 };
  const other = { ...b, id: 'b3', account: 'Other demat', units: 4 };
  const latest = portfolioHoldings([], quotes, [newer, b, other], newer.date);
  assert.deepEqual(
    latest.map((h) => h.units),
    [8, 4],
  );
  assert.equal(portfolioHoldings([], quotes, [b, { ...newer, units: 0 }], newer.date).length, 0);
});

test('statement-only portfolio valuation works across all asset classes, owners, and price coverage', () => {
  const kinds = ['equity', 'mutual_fund', 'etf', 'sgb', 'ppf', 'epf', 'nps', 'custom'] as const;
  const balances: Balance[] = kinds.map((kind, i) => ({
    id: String(i),
    member: 'a',
    account: 'example',
    kind,
    symbol: `ASSET${i}`,
    date: '2025-04-30',
    units: 10,
  }));
  const quotes: Quote[] = balances
    .filter((b) => ['equity', 'mutual_fund', 'etf', 'sgb', 'nps'].includes(b.kind))
    .map((b) => ({ symbol: b.symbol, kind: b.kind, date: b.date, price: 100 }));
  const holdings = portfolioHoldings([], quotes, balances, '2025-04-30');
  assert.deepEqual(
    holdings.map((h) => h.kind),
    kinds,
  );
  assert.deepEqual(
    holdings.map((h) => h.value),
    [1000, 1000, 1000, 1000, 10, 10, 1000, null],
  );
  assert(holdings.every((h) => h.cost === null && h.gain === null && h.lots.length === 0));
  const other = { ...balances[0], id: 'other', member: 'b', units: 3 };
  const household = portfolioHoldings([], quotes, [...balances, other], '2025-04-30');
  assert.equal(household.length, 9);
  assert.equal(household.find((h) => h.member === 'b')?.value, 300);
});
