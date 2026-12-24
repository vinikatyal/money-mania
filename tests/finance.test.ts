import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  applyAction,
  emptyLedger,
  ledgerSnapshot,
  validateLedger,
} from '../lib/domain/browser-ledger.ts';
import { replay, portfolioHoldings, validateDraft } from '../lib/domain/ledger.ts';
import {
  emptyFinance,
  financeAlerts,
  lookThrough,
  parseDisclosureCsv,
  validateDisclosure,
} from '../lib/domain/finance.ts';
import { previewCsv } from '../lib/statements/csv.ts';
import type { Holding, Entry } from '../lib/domain/model.ts';
function setup() {
  const ledger = emptyLedger();
  applyAction(ledger, { action: 'member', name: 'Test owner', pan: 'ABCDE1234F' });
  return { ledger, member: ledger.tables.members[0].id };
}
const base = {
  account: 'Broker',
  kind: 'equity',
  symbol: 'INE040A01034',
  name: 'Test company',
  date: '2024-01-01',
  type: 'BUY',
  quantity: 10,
  price: 100,
  amount: 1000,
  fees: 0,
};

test('FD creation, credited interest, withdrawals and statement valuations do not double count', () => {
  const { ledger, member } = setup();
  applyAction(ledger, {
    action: 'deposit',
    deposit: {
      member,
      kind: 'fd',
      account: 'Bank',
      symbol: 'FD-1',
      name: 'Deposit',
      annualRate: 7,
      maturityDate: '2025-01-01',
    },
    opening: { date: '2024-01-01', amount: 100000 },
  });
  const first = ledgerSnapshot(ledger).entries[0];
  applyAction(ledger, {
    action: 'entry',
    entry: { ...first, type: 'INTEREST', date: '2024-06-01', amount: 3500 },
  });
  applyAction(ledger, {
    action: 'entry',
    entry: { ...first, type: 'WITHDRAWAL', date: '2024-07-01', amount: 10000 },
  });
  let s = ledgerSnapshot(ledger),
    r = replay(s.entries, []);
  assert.equal(r.holdings[0].value, 93500);
  assert.equal(r.income[0].amount, 3500);
  assert.equal(r.gains.length, 0);
  applyAction(ledger, {
    action: 'balance',
    balance: { ...first, date: '2024-06-30', units: 104000 },
  });
  s = ledgerSnapshot(ledger);
  const holdings = portfolioHoldings(s.entries, [], s.balances);
  assert.equal(holdings[0].value, 94000);
  assert.equal(holdings[0].cost, null);
  assert.equal(validateLedger(ledger).tables.metadata.length, 1);
  assert.throws(
    () =>
      applyAction(ledger, {
        action: 'deposit',
        deposit: s.finance!.deposits[0],
        opening: { date: '2024-01-01', amount: 100000 },
      }),
    /already has/,
  );
});

test('FD CSV uses receipt identity and money amounts; old backups remain valid', () => {
  const { ledger, member } = setup();
  assert.deepEqual(ledgerSnapshot(validateLedger(ledger)).finance, emptyFinance());
  const p = previewCsv(
    'kind,fd_reference,name,event_type,trade_date,amount\nfd,Receipt-42,Deposit,CONTRIBUTION,2024-01-01,10000',
    ledger.tables.members,
    [],
    member,
  );
  assert.equal(p[0].draft?.symbol, 'RECEIPT-42');
  assert.equal(p[0].draft?.quantity, 10000);
  assert.throws(() => validateDraft({ ...base, member, kind: 'fd', type: 'BUY' }), /Cash-balance/);
});

function holding(symbol: string, value: number, kind: Holding['kind'] = 'mutual_fund'): Holding {
  return {
    key: symbol,
    member: 'a',
    account: 'broker',
    kind,
    symbol,
    name: symbol,
    units: 10,
    cost: value,
    price: 10,
    priceDate: '2024-01-01',
    value,
    gain: 0,
    lots: [],
  };
}
const disclosure = (symbol: string, weights: number[], date = '2024-01-01') =>
  validateDisclosure({
    symbol,
    kind: 'mutual_fund',
    date,
    source: 'Synthetic disclosure',
    companies: [
      { isin: 'INE040A01034', name: 'A', weight: weights[0] },
      { isin: 'INE009A01021', name: 'B', weight: weights[1] },
    ],
  });
test('look-through weights real values, aggregates accounts, preserves partial coverage and computes overlap', () => {
  const d = [disclosure('F1', [50, 20]), disclosure('F2', [20, 40])];
  const r = lookThrough(
    [
      holding('F1', 1000),
      holding('F1', 1000),
      holding('F2', 2000),
      holding('INE040A01034', 500, 'equity'),
      holding('UNKNOWN', 1000),
    ],
    d,
    '2024-02-01',
  );
  assert.equal(r.eligible, 5500);
  assert.equal(r.covered, 3100);
  assert.equal(r.companies.find((c) => c.name === 'A')?.value, 1900);
  assert.equal(r.pairs.length, 1);
  assert.equal(r.pairs[0].percent, 40);
  assert.deepEqual(r.missing, ['UNKNOWN']);
  assert.equal(lookThrough([holding('F1', 1000)], d, '2023-12-31').covered, 0);
  assert.equal(
    lookThrough(
      [holding('F1', 1000)],
      [...d, disclosure('F1', [60, 30], '2024-03-01')],
      '2024-02-01',
    ).covered,
    700,
  );
});
test('disclosures reject duplicate identities, excess weights and invalid CSV', () => {
  assert.throws(() => disclosure('F', [70, 40]), /exceed/);
  const d = disclosure('F', [50, 20]);
  d.companies[1].isin = d.companies[0].isin;
  assert.throws(() => validateDisclosure(d), /unique/);
  assert.throws(() => parseDisclosureCsv('name,weight\nA,10'), /columns/);
  assert.throws(
    () =>
      validateDisclosure({
        ...disclosure('F', [50, 20]),
        companies: parseDisclosureCsv('isin,name,weight\nINE040A01034,A,nope'),
      }),
    /weight/,
  );
});

function proposed(type = 'SPLIT') {
  const { ledger, member } = setup();
  applyAction(ledger, { action: 'entry', entry: { ...base, member } });
  applyAction(ledger, {
    action: 'price',
    quote: { symbol: base.symbol, kind: base.kind, date: '2024-01-01', price: 100 },
  });
  applyAction(ledger, {
    action: 'propose',
    proposal: {
      ...base,
      member,
      type,
      date: '2024-02-01',
      ratio: 2,
      amount: type === 'DIVIDEND' ? 50 : 0,
      source: 'Synthetic announcement',
    },
  });
  return { ledger, member, id: ledgerSnapshot(ledger).finance!.proposals[0].id };
}
test('review approval applies split once, preserves costs and requires a post-action price', () => {
  const { ledger, id } = proposed();
  assert.equal(ledgerSnapshot(ledger).entries.length, 1);
  applyAction(ledger, { action: 'review', id, decision: 'approve' });
  let s = ledgerSnapshot(ledger),
    r = replay(s.entries, s.quotes);
  assert.equal(r.holdings[0].units, 20);
  assert.equal(r.holdings[0].cost, 1000);
  assert.equal(r.holdings[0].value, null);
  assert.equal(replay(s.entries, s.quotes, '2024-01-31').holdings[0].value, 1000);
  assert.throws(
    () => applyAction(ledger, { action: 'review', id, decision: 'approve' }),
    /already changed/,
  );
  assert.throws(
    () => applyAction(ledger, { action: 'reverse', id: s.finance!.proposals[0].entryId }),
    /review inbox/,
  );
  applyAction(ledger, {
    action: 'price',
    quote: { symbol: base.symbol, kind: 'equity', date: '2024-02-01', price: 50 },
  });
  s = ledgerSnapshot(ledger);
  assert.equal(replay(s.entries, s.quotes).holdings[0].value, 1000);
  applyAction(ledger, { action: 'review', id, decision: 'undo' });
  s = ledgerSnapshot(ledger);
  assert.equal(replay(s.entries, []).holdings[0].units, 10);
  assert.equal(s.finance!.proposals[0].status, 'undone');
});
test('bonus shares have zero cost and their own date; dividend approval records income', () => {
  const { ledger, id } = proposed('BONUS');
  applyAction(ledger, { action: 'review', id, decision: 'approve' });
  const r = replay(ledgerSnapshot(ledger).entries, []);
  assert.equal(r.holdings[0].units, 30);
  assert.equal(r.holdings[0].cost, 1000);
  assert.deepEqual(r.holdings[0].lots.find((l) => l.date === '2024-02-01')?.cost, 0);
  const dividend = proposed('DIVIDEND');
  applyAction(dividend.ledger, { action: 'review', id: dividend.id, decision: 'approve' });
  assert.equal(replay(ledgerSnapshot(dividend.ledger).entries, []).income[0].amount, 50);
});
test('review rejects stale approvals and undo with dependent transactions', () => {
  const { ledger, member, id } = proposed();
  applyAction(ledger, { action: 'entry', entry: { ...base, member, date: '2024-01-02' } });
  assert.throws(
    () => applyAction(ledger, { action: 'review', id, decision: 'approve' }),
    /holding changed/,
  );
  applyAction(ledger, { action: 'review', id, decision: 'reject' });
  const second = proposed();
  applyAction(second.ledger, { action: 'review', id: second.id, decision: 'approve' });
  applyAction(second.ledger, {
    action: 'entry',
    entry: {
      ...base,
      member: second.member,
      date: '2024-03-01',
      type: 'SELL',
      quantity: 1,
      price: 60,
      amount: 60,
    },
  });
  assert.throws(
    () => applyAction(second.ledger, { action: 'review', id: second.id, decision: 'undo' }),
    /Reverse later/,
  );
});
test('maturity alerts use remaining balances, respect dates, and persist dismissals', () => {
  const { ledger, member } = setup();
  applyAction(ledger, {
    action: 'deposit',
    deposit: {
      member,
      kind: 'fd',
      account: 'Bank',
      symbol: 'FD',
      name: 'Deposit',
      annualRate: null,
      maturityDate: '2024-01-31',
    },
    opening: { date: '2024-01-01', amount: 1000 },
  });
  const s = ledgerSnapshot(ledger),
    h = portfolioHoldings(s.entries, [], []);
  assert.equal(financeAlerts(s, h, '2023-12-01').length, 0);
  const a = financeAlerts(s, h, '2024-01-01')[0];
  assert.equal(a.title, 'FD matures within 30 days');
  assert.equal(financeAlerts(s, [], '2024-01-01').length, 0);
  applyAction(ledger, { action: 'dismissAlert', id: a.id });
  assert.equal(ledgerSnapshot(ledger).finance!.dismissed.length, 1);
  applyAction(ledger, { action: 'restoreAlerts' });
  assert.equal(ledgerSnapshot(ledger).finance!.dismissed.length, 0);
});

test('approved actions protect earlier history and reject malformed review backup links', () => {
  const { ledger, id, member } = proposed();
  applyAction(ledger, { action: 'review', id, decision: 'approve' });
  assert.throws(
    () => applyAction(ledger, { action: 'entry', entry: { ...base, member, date: '2024-01-10' } }),
    /earlier holding history/,
  );
  const original = ledgerSnapshot(ledger).entries.find((e) => e.type === 'BUY')!;
  assert.throws(
    () => applyAction(ledger, { action: 'reverse', id: original.id }),
    /earlier holding history/,
  );
  assert.deepEqual(validateLedger(ledger), ledger);
  const corrupt = structuredClone(ledger);
  const row = corrupt.tables.metadata.find((m) => m.key === 'moniq-finance-v1')!;
  const finance = JSON.parse(row.value);
  finance.proposals[0].entryId = original.id;
  row.value = JSON.stringify(finance);
  assert.throws(() => validateLedger(corrupt), /Invalid ledger record/);
});

test('fractional consolidations and incomplete lots cannot be approved', () => {
  const { ledger, member } = setup();
  applyAction(ledger, { action: 'entry', entry: { ...base, member } });
  assert.throws(
    () =>
      applyAction(ledger, {
        action: 'propose',
        proposal: {
          ...base,
          member,
          type: 'SPLIT',
          date: '2024-02-01',
          ratio: 1 / 3,
          amount: 0,
          source: 'Test',
        },
      }),
    /Fractional/,
  );
  applyAction(ledger, {
    action: 'balance',
    balance: { ...base, member, date: '2024-01-31', units: 12 },
  });
  assert.throws(
    () =>
      applyAction(ledger, {
        action: 'propose',
        proposal: {
          ...base,
          member,
          type: 'BONUS',
          date: '2024-02-01',
          ratio: 1,
          amount: 0,
          source: 'Test',
        },
      }),
    /reconcile acquisition/,
  );
});

test('split-day trades keep their units and FIFO disposals use adjusted costs', () => {
  const buy = { ...validateDraft({ ...base, member: 'a' }), id: '1', batch: null };
  const split: Entry = {
    ...buy,
    id: '2',
    type: 'SPLIT',
    date: '2024-02-01',
    quantity: 2,
    price: 0,
    amount: 0,
  };
  const sameDayBuy: Entry = {
    ...buy,
    id: '3',
    date: '2024-02-01',
    quantity: 5,
    price: 50,
    amount: 250,
  };
  const sale: Entry = {
    ...sameDayBuy,
    id: '4',
    date: '2024-02-02',
    type: 'SELL',
    quantity: 20,
    amount: 1000,
  };
  const r = replay([sale, sameDayBuy, split, buy], []);
  assert.equal(r.holdings[0].units, 5);
  assert.equal(r.holdings[0].cost, 250);
  assert.equal(r.gains[0].cost, 1000);
  assert.equal(r.gains[0].gain, 0);
});
