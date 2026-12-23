import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  applyAction,
  applyStatement,
  emptyLedger,
  ledgerSnapshot,
  sampleLedger,
  validateLedger,
} from '../lib/domain/browser-ledger.ts';
import { deriveVaultKey, encryptLedger, decryptLedger } from '../lib/security/vault-crypto.ts';
import { parseCasLines } from '../lib/statements/statements.ts';

test('browser ledger records members, trades, statement reversals, quotes and balances', () => {
  const l = emptyLedger();
  applyAction(l, { action: 'member', name: 'Synthetic Owner', pan: 'ABCDE1234F' });
  const member = l.tables.members[0].id;
  const csv =
    'account,pan,kind,ticker,name,event_type,trade_date,quantity,price,amount,fees\nBroker,,equity,ABC,ABC,BUY,2024-02-01,10,100,1000,0';
  applyAction(l, { action: 'import', csv, member, filename: 'test.csv' });
  assert.equal(ledgerSnapshot(l).entries.length, 1);
  assert.throws(
    () => applyAction(l, { action: 'import', csv, member, filename: 'repeat.csv' }),
    /No new/,
  );
  applyAction(l, {
    action: 'price',
    quote: { symbol: 'ABC', kind: 'equity', date: '2024-02-02', price: 110 },
  });
  applyAction(l, {
    action: 'balance',
    balance: {
      member,
      account: 'Broker',
      symbol: 'ABC',
      kind: 'equity',
      date: '2024-02-02',
      units: 10,
    },
  });
  const batch = l.tables.batches[0].id;
  applyAction(l, { action: 'undo', id: batch });
  assert.equal(ledgerSnapshot(l).entries.length, 0);
  assert.equal(l.tables.entries.length, 1);
  assert.equal(l.tables.reversals.length, 1);
  assert.equal(ledgerSnapshot(l).quotes[0].price, 110);
  assert.equal(ledgerSnapshot(l).balances[0].units, 10);
  assert.deepEqual(validateLedger(l), l);
  assert.throws(
    () =>
      validateLedger({
        ...l,
        tables: { ...l.tables, entries: [{ ...l.tables.entries[0], member: 'nonexistent' }] },
      }),
    /Invalid ledger record/,
  );
  assert.equal(emptyLedger().tables.entries.length, 0);
  assert.equal(sampleLedger().tables.entries.length, 13);
});

test('AES-GCM vault encrypts all personal records and rejects wrong passwords and tampering', async () => {
  const ledger = emptyLedger();
  applyAction(ledger, { action: 'member', name: 'Secret Synthetic Owner', pan: 'ABCDE1234F' });
  const password = 'synthetic-local-password';
  const key = await deriveVaultKey(password);
  assert.equal(key.key.extractable, false);
  const sealed = await encryptLedger(ledger, key, 0);
  const second = await encryptLedger(ledger, key, 1);
  assert.notEqual(sealed.iv, second.iv);
  assert(!JSON.stringify(sealed).includes('Secret Synthetic Owner'));
  assert(!JSON.stringify(sealed).includes('ABCDE1234F'));
  assert(!JSON.stringify(sealed).includes(password));
  assert.deepEqual(
    await decryptLedger(sealed, await deriveVaultKey(password, sealed.salt)),
    ledger,
  );
  const wrong = await deriveVaultKey('incorrect-password', sealed.salt);
  await assert.rejects(decryptLedger(sealed, wrong), /Incorrect password/);
  await assert.rejects(decryptLedger({ ...sealed, revision: 7 }, key), /Incorrect password/);
  const cipher = sealed.ciphertext;
  await assert.rejects(
    decryptLedger(
      { ...sealed, ciphertext: (cipher[0] === 'A' ? 'B' : 'A') + cipher.slice(1) },
      key,
    ),
    /Incorrect password/,
  );
});

test('browser CAS commit and undo preserve quote, balance and audit history', () => {
  const ledger = emptyLedger();
  applyAction(ledger, { action: 'member', name: 'Synthetic Owner', pan: 'ABCDE1234F' });
  const member = ledger.tables.members[0].id;
  const cas = [
    'CAMS Consolidated Account Statement',
    '01-Apr-2025 To 31-Mar-2026',
    'Folio No: 12345678 / 90 PAN: ABCDE1234F',
    'PP001-Test Flexi Cap Fund - Direct - ISIN: INF879O01027',
    'Opening Unit Balance: 0.000',
    '10-Apr-2025 Systematic Investment Purchase 10,000.00 125.000 80.0000 125.000',
    '10-Apr-2025 ***Stamp Duty*** 0.50',
    '15-Jan-2026 Redemption -2,125.00 -25.000 85.0000 100.000',
    '15-Jan-2026 ***STT Paid*** 0.25',
    'Closing Unit Balance: 100.000',
    'NAV on 31-Mar-2026: INR 88.0000',
  ];
  const parsed = parseCasLines(cas, ledgerSnapshot(ledger), { member });
  assert.equal(parsed.rows.length, 3);
  applyStatement(ledger, parsed, 'cas.pdf');
  assert.equal(ledgerSnapshot(ledger).entries.length, 2);
  assert.equal(ledgerSnapshot(ledger).quotes[0].price, 88);
  assert.equal(ledgerSnapshot(ledger).balances[0].units, 100);
  assert.throws(() => applyStatement(ledger, parsed, 'repeat.pdf'), /No new/);
  applyAction(ledger, { action: 'undo', id: ledger.tables.batches[0].id });
  assert.equal(ledgerSnapshot(ledger).entries.length, 0);
  assert.equal(ledgerSnapshot(ledger).quotes.length, 0);
  assert.equal(ledgerSnapshot(ledger).balances.length, 0);
  assert.equal(ledger.tables.reversals.length, 2);
  assert.equal(ledger.tables.batch_quotes.length, 1);
  assert.equal(ledger.tables.batch_balances.length, 1);
  assert.deepEqual(validateLedger(ledger), ledger);
});
