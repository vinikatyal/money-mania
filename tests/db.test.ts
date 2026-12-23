import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import {
  database,
  snapshot,
  addMember,
  commitCsv,
  undoBatch,
  reverse,
  openLedgerDump,
  dumpLedgerDump,
  upsertQuote,
  addBalance,
} from '../lib/legacy/db.ts';
test('SQLite persists entries, reverses imports, prevents mutation, isolates sample data', () => {
  const dir = mkdtempSync(join(tmpdir(), 'chavanni-test-'));
  process.env.CHAVANNI_DATA_DIR = dir;
  const db = database('real');
  try {
    assert.equal(snapshot(db).members.length, 0);
    addMember(db, 'Test Member', 'ABCDE1234F');
    const m = snapshot(db).members[0];
    const csv =
      'account,pan,kind,ticker,name,event_type,trade_date,quantity,price,amount,fees\nBroker,,equity,ABC,ABC,BUY,2024-02-01,10,100,1000,0';
    assert.equal(commitCsv(db, csv, m.id, 'test.csv'), 1);
    assert.equal(snapshot(db).entries.length, 1);
    assert.throws(() => db.prepare('UPDATE entries SET amount=0').run());
    assert.throws(() => commitCsv(db, csv, m.id, 'duplicate.csv'));
    const batch = snapshot(db).batches[0];
    undoBatch(db, batch.id);
    assert.equal(snapshot(db).entries.length, 0);
    assert.equal(db.prepare('SELECT COUNT(*) AS count FROM entries').get()?.count, 1);
    assert.equal(snapshot(db).batches[0].undone, 1);
    const sample = database('sample');
    assert(snapshot(sample).entries.length > 0);
    assert.equal(snapshot(db).members.length, 1);
    sample.close();
  } finally {
    db.close();
    rmSync(dir, { recursive: true, force: true });
    delete process.env.CHAVANNI_DATA_DIR;
  }
});

test('Vercel demo uses read-only in-memory fictional data and denies real portfolios', () => {
  const old = process.env.VERCEL;
  process.env.VERCEL = '1';
  try {
    const db = database('sample');
    assert(snapshot(db).entries.length > 0);
    assert.throws(() => addMember(db, 'Unexpected', 'ABCDE1234F'), /readonly/i);
    assert.throws(() => database('real'), /Real portfolios are unavailable/);
  } finally {
    if (old === undefined) delete process.env.VERCEL;
    else process.env.VERCEL = old;
  }
});

test('legacy ledger backup round trips complete records and preserves immutable reversals', () => {
  const db = openLedgerDump();
  let restored: ReturnType<typeof openLedgerDump> | undefined;
  try {
    addMember(db, 'Cloud Test', 'ABCDE1234F');
    const member = snapshot(db).members[0].id;
    const csv =
      'account,pan,kind,ticker,name,event_type,trade_date,quantity,price,amount,fees\nBroker,,equity,ABC,ABC,BUY,2024-02-01,10,100,1000,0';
    commitCsv(db, csv, member, 'test.csv');
    upsertQuote(db, { symbol: 'ABC', kind: 'equity', date: '2024-02-02', price: 105 });
    addBalance(db, {
      member,
      account: 'Broker',
      symbol: 'ABC',
      kind: 'equity',
      date: '2024-02-02',
      units: 10,
    });
    const original = snapshot(db);
    restored = openLedgerDump(JSON.parse(JSON.stringify(dumpLedgerDump(db))));
    assert.deepEqual(snapshot(restored), original);
    assert.throws(() => commitCsv(restored!, csv, member, 'duplicate.csv'));
    undoBatch(restored, original.batches[0].id);
    const roundTrip = openLedgerDump(JSON.parse(JSON.stringify(dumpLedgerDump(restored))));
    try {
      assert.equal(snapshot(roundTrip).entries.length, 0);
      assert.equal(snapshot(roundTrip).batches[0].undone, 1);
      assert.equal(dumpLedgerDump(roundTrip).tables.entries.length, 1);
      assert.equal(dumpLedgerDump(roundTrip).tables.reversals.length, 1);
      assert.throws(() => roundTrip.exec('DELETE FROM entries'));
      assert.throws(() => roundTrip.exec('DELETE FROM reversals'));
      assert.throws(() => openLedgerDump({ version: 1, tables: {} }), /missing/);
    } finally {
      roundTrip.close();
    }
  } finally {
    restored?.close();
    db.close();
  }
});
