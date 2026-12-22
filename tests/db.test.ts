import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { database, snapshot, addMember, commitCsv, undoBatch, reverse } from '../lib/db.ts';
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
