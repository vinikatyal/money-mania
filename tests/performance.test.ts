import { test } from 'node:test';
import assert from 'node:assert/strict';
import { xirr, performance, entryCashFlow } from '../lib/domain/performance.ts';
import { validateDraft } from '../lib/domain/ledger.ts';
import { type Entry, type Snapshot } from '../lib/domain/model.ts';
const approx = (actual: number | null, expected: number) => {
  assert.notEqual(actual, null);
  assert(Math.abs(actual! - expected) < 1e-7, `${actual} != ${expected}`);
};
const entry = (overrides: Partial<Entry> = {}): Entry => ({
  id: '1',
  batch: null,
  member: 'a',
  account: 'Broker',
  kind: 'equity',
  symbol: 'ABC',
  name: 'ABC',
  date: '2023-01-01',
  type: 'BUY',
  quantity: 10,
  price: 100,
  amount: 1000,
  fees: 0,
  ...overrides,
});
const snapshot = (entries: Entry[]): Snapshot => ({
  entries,
  members: [],
  quotes: [{ kind: 'equity', symbol: 'ABC', date: '2024-01-01', price: 110 }],
  balances: [],
  batches: [],
});
test('XIRR handles annual positive, negative and zero returns using actual/365', () => {
  approx(
    xirr([
      { date: '2023-01-01', amount: -1000 },
      { date: '2024-01-01', amount: 1100 },
    ]).rate,
    0.1,
  );
  approx(
    xirr([
      { date: '2023-01-01', amount: -1000 },
      { date: '2024-01-01', amount: 800 },
    ]).rate,
    -0.2,
  );
  approx(
    xirr([
      { date: '2023-01-01', amount: -1000 },
      { date: '2024-01-01', amount: 1000 },
    ]).rate,
    0,
  );
  approx(
    xirr([
      { date: '2024-01-01', amount: -1000 },
      { date: '2025-01-01', amount: 1100 },
    ]).rate,
    Math.pow(1.1, 365 / 366) - 1,
  );
});
test('XIRR supports irregular contributions and nets same-day cash flows', () => {
  const flows = [
    { date: '2023-01-01', amount: -1000 },
    { date: '2023-07-01', amount: -500 },
    { date: '2024-01-01', amount: 1800 },
    { date: '2023-07-01', amount: 50 },
  ];
  const r = xirr(flows);
  assert.notEqual(r.rate, null);
  const npv = flows.reduce(
    (n, f) =>
      n +
      f.amount /
        (1 + r.rate!) ** ((Date.parse(f.date) - Date.parse('2023-01-01')) / 86400000 / 365),
    0,
  );
  assert(Math.abs(npv) < 1e-7);
});
test('XIRR refuses ambiguous and invalid histories rather than inventing returns', () => {
  assert.equal(xirr([]).rate, null);
  assert.equal(
    xirr([
      { date: '2024-01-01', amount: -100 },
      { date: '2024-01-01', amount: 110 },
    ]).rate,
    null,
  );
  assert.equal(
    xirr([
      { date: 'bad', amount: -100 },
      { date: '2024-01-01', amount: 110 },
    ]).rate,
    null,
  );
  assert.match(
    xirr([
      { date: '2021-01-01', amount: -100 },
      { date: '2022-01-01', amount: 230 },
      { date: '2023-01-01', amount: -132 },
    ]).reason!,
    /unique XIRR/,
  );
});
test('performance includes acquisition fees, income and closed positions', () => {
  const s = snapshot([
    entry({ fees: 10 }),
    entry({ id: '2', date: '2023-12-01', type: 'DIVIDEND', quantity: 0, price: 0, amount: 50 }),
  ]);
  const r = performance(s, '2024-01-01');
  assert.equal(r.invested, 1010);
  assert.equal(r.received, 50);
  assert.equal(r.netGain, 140);
  assert.notEqual(r.rate, null);
  const closed = snapshot([
    entry(),
    entry({ id: '2', date: '2024-01-01', type: 'SELL', price: 110, amount: 1100 }),
  ]);
  approx(performance(closed, '2024-01-01').rate, 0.1);
  assert.equal(performance(closed, '2024-01-01').value, 0);
});
test('credited FD interest is internal, not a second payout', () => {
  const contribution = {
    ...entry(),
    ...validateDraft({ ...entry(), kind: 'fd', type: 'CONTRIBUTION' }),
  };
  const interest = {
    ...contribution,
    id: '2',
    type: 'INTEREST' as const,
    date: '2024-01-01',
    amount: 100,
    quantity: 100,
  };
  const r = performance(snapshot([contribution, interest]), '2024-01-01');
  assert.equal(entryCashFlow(interest), 0);
  assert.equal(r.value, 1100);
  assert.equal(r.netGain, 100);
  approx(r.rate, 0.1);
});
test('missing costs, prices, unmatched sales and historical balance gaps suppress return', () => {
  const s = snapshot([entry()]);
  s.quotes = [];
  assert.equal(performance(s, '2024-01-01').rate, null);
  const missing = snapshot([entry({ type: 'SELL', date: '2023-06-01' })]);
  assert.equal(performance(missing, '2024-01-01').rate, null);
  const balances = snapshot([entry()]);
  balances.balances = [
    {
      id: 'b',
      member: 'a',
      kind: 'equity',
      account: 'Broker',
      symbol: 'ABC',
      date: '2023-03-01',
      units: 11,
    },
    {
      id: 'c',
      member: 'a',
      kind: 'equity',
      account: 'Broker',
      symbol: 'ABC',
      date: '2023-04-01',
      units: 10,
    },
  ];
  assert.match(performance(balances, '2024-01-01').reason!, /reconcile/);
  const future = snapshot([entry({ date: '2025-01-01' })]);
  assert.equal(performance(future, '2024-01-01').invested, 0);
});
