import { test } from 'node:test';
import assert from 'node:assert/strict';
import { replay, validateDraft } from '../lib/ledger.ts';
import { previewCsv, readCsv } from '../lib/csv.ts';
import type { Entry, Draft, Quote } from '../lib/model.ts';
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
