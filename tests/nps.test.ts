import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  applyAction,
  emptyLedger,
  ledgerSnapshot,
  validateLedger,
} from '../lib/domain/browser-ledger.ts';
import { portfolioHoldings } from '../lib/domain/ledger.ts';
import { entryCashFlow, performance } from '../lib/domain/performance.ts';
import { FINANCE_KEY, emptyFinance, validateFinance } from '../lib/domain/finance.ts';
import {
  npsSchemes,
  npsValue,
  validateNpsScheme,
  validateNpsSchemes,
  type NpsScheme,
} from '../lib/domain/nps.ts';

function setup() {
  const ledger = emptyLedger();
  applyAction(ledger, { action: 'member', name: 'Pension owner', pan: 'ABCDE1234F' });
  const scheme: NpsScheme = {
    member: ledger.tables.members[0].id,
    kind: 'nps',
    account: 'Pension alias',
    symbol: 'MANAGER-I-E',
    name: 'Equity scheme',
    tier: 'I',
    fundManager: 'Pension manager',
    assetClass: 'E',
  };
  const record = (mode: string, date: string, units: number, nav: number, fees = 0, s = scheme) =>
    applyAction(ledger, {
      action: 'npsRecord',
      scheme: s,
      record: { mode, date, units, nav, amount: units * nav, fees },
    });
  const holdings = (date = '2025-12-31') => {
    const s = ledgerSnapshot(ledger);
    return portfolioHoldings(s.entries, s.quotes, s.balances, date);
  };
  return { ledger, scheme, record, holdings };
}

test('NPS contributions, fees, withdrawals and NAVs feed holdings and cash flows', () => {
  const { ledger, record, holdings } = setup();
  record('CONTRIBUTION', '2024-01-01', 100, 50, 10);
  record('WITHDRAWAL', '2025-01-01', 20, 60, 5);
  const h = holdings()[0];
  assert.equal(h.units, 80);
  assert.equal(h.cost, 4008);
  assert.equal(h.value, 4800);
  assert.equal(h.gain, 792);
  const s = ledgerSnapshot(ledger);
  assert.deepEqual(
    [...s.entries].sort((a, b) => a.date.localeCompare(b.date)).map(entryCashFlow),
    [-5010, 1195],
  );
  assert.equal(s.finance?.npsSchemes?.[0].tier, 'I');
  assert.equal(performance(s, '2025-01-01').invested, 5010);
  assert.ok(performance(s, '2025-01-01').rate !== null);
  assert.deepEqual(validateLedger(ledger), ledger);
});

test('NPS closing units preserve unknown costs and apply only later unit movements', () => {
  const { ledger, record, holdings } = setup();
  record('balance', '2024-01-01', 100, 50);
  assert.equal(ledgerSnapshot(ledger).entries.length, 0);
  record('CONTRIBUTION', '2024-02-01', 10, 60);
  const h = holdings()[0];
  assert.equal(h.units, 110);
  assert.equal(h.value, 6600);
  assert.equal(h.cost, null);
  assert.equal(h.gain, null);
  assert.equal(performance(ledgerSnapshot(ledger), '2025-01-01').rate, null);
  record('balance', '2024-02-01', 110, 60);
  assert.equal(holdings()[0].units, 110); // Same-day contribution is already in closing units.
  record('balance', '2024-03-01', 0, 60);
  assert.equal(holdings().length, 0);
});

test('NPS historical records do not supersede newer NAVs; shared schemes retain account units', () => {
  const { ledger, scheme, record, holdings } = setup();
  record('CONTRIBUTION', '2024-01-01', 100, 50);
  record('nav', '2025-01-01', 0, 70);
  record('CONTRIBUTION', '2024-06-01', 10, 60);
  record('balance', '2024-06-01', 20, 60, 0, { ...scheme, account: 'Second account' });
  const h = holdings();
  assert.equal(h.length, 2);
  assert.equal(h.find((h) => h.account === scheme.account)?.value, 7700);
  assert.equal(h.find((h) => h.account === 'Second account')?.value, 1400);
  assert.equal(holdings('2024-01-01')[0].value, 5000);
  assert.equal(ledgerSnapshot(ledger).finance?.npsSchemes?.length, 2);
});

test('NPS rejects invalid records before modifying ledger or metadata', () => {
  const { ledger, scheme } = setup();
  const before = structuredClone(ledger);
  const base = {
    mode: 'CONTRIBUTION',
    date: '2024-01-01',
    units: 10,
    nav: 50,
    amount: 500,
    fees: 0,
  };
  for (const bad of [
    { nav: 0 },
    { units: -1 },
    { date: '2099-01-01' },
    { amount: 100 },
    { mode: 'INTEREST' },
    { fees: -1 },
    { mode: 'balance', units: NaN },
  ]) {
    assert.throws(() =>
      applyAction(ledger, { action: 'npsRecord', scheme, record: { ...base, ...bad } }),
    );
    assert.deepEqual(ledger, before);
  }
  assert.throws(() =>
    applyAction(ledger, { action: 'npsScheme', scheme: { ...scheme, member: 'missing' } }),
  );
  assert.deepEqual(ledger, before);
});

test('NPS scheme identifiers cannot silently share NAVs across different tiers or managers', () => {
  const { ledger, scheme } = setup();
  const normalized = validateNpsScheme({
    ...scheme,
    symbol: ' manager-i-e ',
    fundManager: ' Pension manager ',
  });
  assert.equal(normalized.symbol, scheme.symbol);
  assert.equal(normalized.fundManager, scheme.fundManager);
  validateNpsSchemes([scheme, { ...scheme, account: 'Other' }]);
  for (const patch of [{ tier: 'II' }, { fundManager: 'Another manager' }, { assetClass: 'G' }])
    assert.throws(
      () => validateNpsSchemes([scheme, { ...scheme, account: 'Other', ...patch }]),
      /distinct scheme identifier/,
    );
  assert.throws(() => validateNpsSchemes([scheme, scheme]), /Duplicate/);
  assert.throws(() => validateNpsScheme({ ...scheme, assetClass: '__proto__' }));
  applyAction(ledger, { action: 'npsScheme', scheme });
  const invalid = structuredClone(ledger);
  invalid.tables.metadata.find((m) => m.key === FINANCE_KEY)!.value = JSON.stringify({
    ...emptyFinance(),
    npsSchemes: [{ ...scheme, member: 'missing' }],
  });
  assert.throws(() => validateLedger(invalid));
});

test('older NPS records are discovered without guessing tier, and metadata survives backup validation', () => {
  const { ledger, scheme, record } = setup();
  record('CONTRIBUTION', '2024-01-01', 10, 50);
  ledger.tables.metadata = [];
  let s = ledgerSnapshot(ledger);
  assert.equal(npsSchemes(s)[0].tier, 'unspecified');
  assert.equal(npsSchemes(s)[0].assetClass, 'OTHER');
  assert.deepEqual(validateFinance(emptyFinance()), emptyFinance());
  applyAction(ledger, { action: 'npsScheme', scheme });
  s = ledgerSnapshot(validateLedger(JSON.parse(JSON.stringify(ledger))));
  assert.deepEqual(npsSchemes(s), [scheme]);
  assert.equal(s.entries.length, 1);
});

test('NPS totals distinguish missing NAVs, partial coverage and a zero balance', () => {
  const { record, holdings } = setup();
  record('CONTRIBUTION', '2024-01-01', 10, 50);
  const h = holdings()[0];
  assert.deepEqual(npsValue([]), { value: 0, missing: 0 });
  assert.deepEqual(npsValue([{ ...h, value: null }]), { value: null, missing: 1 });
  assert.deepEqual(npsValue([h, { ...h, value: null }]), { value: 500, missing: 1 });
});
