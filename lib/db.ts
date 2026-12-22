import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, chmodSync } from 'node:fs';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import {
  type Mode,
  type Snapshot,
  type Draft,
  type Entry,
  type Member,
  type Quote,
  type Batch,
  type Balance,
  type Kind,
  kinds,
  isDate,
  today,
} from './model.ts';
import { validateDraft } from './ledger.ts';
import { previewCsv } from './csv.ts';
import { classifyStatement, type Statement } from './statements.ts';
const cache = globalThis as typeof globalThis & { chavanniDbs?: Map<string, DatabaseSync> };
const schema = `PRAGMA journal_mode=WAL;PRAGMA foreign_keys=ON;PRAGMA busy_timeout=5000;
CREATE TABLE IF NOT EXISTS members(id TEXT PRIMARY KEY,name TEXT NOT NULL,pan TEXT NOT NULL UNIQUE);
CREATE TABLE IF NOT EXISTS batches(id TEXT PRIMARY KEY,filename TEXT NOT NULL,created TEXT NOT NULL,count INTEGER NOT NULL,undone INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS entries(id TEXT PRIMARY KEY,member TEXT NOT NULL REFERENCES members(id),account TEXT NOT NULL,kind TEXT NOT NULL,symbol TEXT NOT NULL,name TEXT NOT NULL,date TEXT NOT NULL,type TEXT NOT NULL,quantity REAL NOT NULL,price REAL NOT NULL,amount REAL NOT NULL,fees REAL NOT NULL,batch TEXT REFERENCES batches(id));
CREATE TABLE IF NOT EXISTS reversals(id TEXT PRIMARY KEY,entry TEXT NOT NULL UNIQUE REFERENCES entries(id),created TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS quotes(symbol TEXT NOT NULL,kind TEXT NOT NULL,date TEXT NOT NULL,price REAL NOT NULL,PRIMARY KEY(symbol,kind,date));
CREATE TABLE IF NOT EXISTS balances(id TEXT PRIMARY KEY,member TEXT NOT NULL REFERENCES members(id),account TEXT NOT NULL,symbol TEXT NOT NULL,kind TEXT NOT NULL,date TEXT NOT NULL,units REAL NOT NULL);
CREATE TABLE IF NOT EXISTS batch_balances(batch TEXT NOT NULL REFERENCES batches(id),balance TEXT NOT NULL UNIQUE REFERENCES balances(id),PRIMARY KEY(batch,balance));
CREATE TABLE IF NOT EXISTS batch_quotes(batch TEXT NOT NULL REFERENCES batches(id),symbol TEXT NOT NULL,kind TEXT NOT NULL,date TEXT NOT NULL,price REAL NOT NULL,PRIMARY KEY(batch,symbol,kind,date));
CREATE TABLE IF NOT EXISTS metadata(key TEXT PRIMARY KEY,value TEXT NOT NULL);
CREATE TRIGGER IF NOT EXISTS entries_no_update BEFORE UPDATE ON entries BEGIN SELECT RAISE(ABORT,'Ledger events are immutable'); END;
CREATE TRIGGER IF NOT EXISTS entries_no_delete BEFORE DELETE ON entries BEGIN SELECT RAISE(ABORT,'Ledger events are immutable'); END;
CREATE TRIGGER IF NOT EXISTS reversals_no_update BEFORE UPDATE ON reversals BEGIN SELECT RAISE(ABORT,'Reversals are immutable'); END;
CREATE TRIGGER IF NOT EXISTS reversals_no_delete BEFORE DELETE ON reversals BEGIN SELECT RAISE(ABORT,'Reversals are immutable'); END;`;
export function tx<T>(db: DatabaseSync, fn: () => T): T {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}
export function hostedDemo() {
  return process.env.VERCEL === '1' || process.env.NEXT_PUBLIC_MONEYMANIA_HOSTED_DEMO === '1';
}
export function database(mode: Mode) {
  if (hostedDemo()) {
    if (mode !== 'sample') throw Error('Real portfolios are unavailable in the hosted demo.');
    cache.chavanniDbs ??= new Map();
    const key = ':hosted-demo:';
    let db = cache.chavanniDbs.get(key);
    if (!db) {
      db = new DatabaseSync(':memory:');
      db.exec(schema);
      seed(db);
      db.exec('PRAGMA query_only=ON');
      cache.chavanniDbs.set(key, db);
    }
    return db;
  }
  const dir = process.env.CHAVANNI_DATA_DIR || join(process.cwd(), 'data');
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const file = join(dir, mode === 'sample' ? 'sample.sqlite' : 'portfolio.sqlite');
  cache.chavanniDbs ??= new Map();
  let db = cache.chavanniDbs.get(file);
  if (!db) {
    db = new DatabaseSync(file);
    db.exec(schema);
    chmodSync(file, 0o600);
    cache.chavanniDbs.set(file, db);
    if (mode === 'sample' && !db.prepare("SELECT value FROM metadata WHERE key='seeded'").get())
      seed(db);
  }
  return db;
}
export function snapshot(db: DatabaseSync): Snapshot {
  return {
    members: db.prepare('SELECT * FROM members ORDER BY name').all() as unknown as Member[],
    entries: db
      .prepare(
        'SELECT entries.* FROM entries LEFT JOIN reversals ON reversals.entry=entries.id WHERE reversals.id IS NULL ORDER BY date DESC,entries.id',
      )
      .all() as unknown as Entry[],
    quotes: db
      .prepare(
        `SELECT symbol,kind,date,price FROM (
      SELECT symbol,kind,date,price,ROW_NUMBER() OVER(PARTITION BY symbol,kind,date ORDER BY priority DESC,created DESC,batch_id DESC) AS rn FROM (
        SELECT symbol,kind,date,price,1 AS priority,'' AS created,'' AS batch_id FROM quotes
        UNION ALL SELECT q.symbol,q.kind,q.date,q.price,0,b.created,b.id FROM batch_quotes q JOIN batches b ON b.id=q.batch WHERE b.undone=0
      )) WHERE rn=1 ORDER BY date`,
      )
      .all() as unknown as Quote[],
    batches: db.prepare('SELECT * FROM batches ORDER BY created DESC').all() as unknown as Batch[],
    balances: db
      .prepare(
        `SELECT balances.* FROM balances LEFT JOIN batch_balances bb ON bb.balance=balances.id LEFT JOIN batches b ON b.id=bb.batch WHERE b.id IS NULL OR b.undone=0 ORDER BY date DESC`,
      )
      .all() as unknown as Balance[],
  };
}
export function insert(db: DatabaseSync, d: Draft, batch: string | null = null, id = randomUUID()) {
  if (!db.prepare('SELECT id FROM members WHERE id=?').get(d.member))
    throw Error('Unknown family member.');
  db.prepare('INSERT INTO entries VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)').run(
    id,
    d.member,
    d.account,
    d.kind,
    d.symbol,
    d.name,
    d.date,
    d.type,
    d.quantity,
    d.price,
    d.amount,
    d.fees,
    batch,
  );
  return id;
}
export function reverse(db: DatabaseSync, entry: string) {
  if (!db.prepare('SELECT id FROM entries WHERE id=?').get(entry))
    throw Error('Transaction not found.');
  db.prepare('INSERT OR IGNORE INTO reversals VALUES(?,?,?)').run(
    randomUUID(),
    entry,
    new Date().toISOString(),
  );
}
export function addMember(db: DatabaseSync, name: string, pan: string) {
  name = name.trim();
  pan = pan.trim().toUpperCase();
  if (!name || name.length > 80 || !/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(pan))
    throw Error('Enter a name and a valid 10-character PAN.');
  db.prepare('INSERT INTO members VALUES(?,?,?)').run(randomUUID(), name, pan);
}
export function upsertQuote(db: DatabaseSync, q: Quote) {
  if (
    typeof q.symbol !== 'string' ||
    !q.symbol.trim() ||
    !kinds.includes(q.kind) ||
    !isDate(q.date) ||
    q.date > today() ||
    !Number.isFinite(q.price) ||
    q.price <= 0 ||
    q.price > 1e12
  )
    throw Error('Invalid price or date.');
  db.prepare(
    'INSERT INTO quotes VALUES(?,?,?,?) ON CONFLICT(symbol,kind,date) DO UPDATE SET price=excluded.price',
  ).run(q.symbol.toUpperCase(), q.kind, q.date, q.price);
}
export function commitCsv(db: DatabaseSync, text: string, member: string, filename: string) {
  return tx(db, () => {
    const state = snapshot(db),
      preview = previewCsv(text, state.members, state.entries, member);
    if (preview.some((x) => x.status === 'invalid'))
      throw Error('Resolve invalid rows before importing.');
    const fresh = preview.filter((x) => x.status === 'new' && x.draft);
    if (!fresh.length) throw Error('No new transactions.');
    const id = randomUUID();
    db.prepare('INSERT INTO batches VALUES(?,?,?,?,0)').run(
      id,
      filename.slice(0, 200),
      new Date().toISOString(),
      fresh.length,
    );
    for (const item of fresh) insert(db, item.draft!, id);
    return fresh.length;
  });
}
export function commitStatement(
  db: DatabaseSync,
  statement: Statement,
  filename: string,
  acknowledgeSkipped = false,
) {
  return tx(db, () => {
    const classified = classifyStatement(statement, snapshot(db));
    if (classified.rows.some((r) => r.status === 'invalid'))
      throw Error('Resolve invalid rows before importing.');
    if (classified.rows.some((r) => r.status === 'skipped') && !acknowledgeSkipped)
      throw Error('Acknowledge the skipped rows before importing.');
    const fresh = classified.rows.filter(
      (r) => r.status === 'new' && (r.draft || r.balance || r.quote),
    );
    if (!fresh.length) throw Error('No new transactions or balances.');
    const id = randomUUID();
    db.prepare('INSERT INTO batches VALUES(?,?,?,?,0)').run(
      id,
      filename.slice(0, 200),
      new Date().toISOString(),
      fresh.length,
    );
    for (const item of fresh) {
      if (item.draft) insert(db, item.draft, id);
      if (item.balance) {
        const balance = addBalance(db, item.balance);
        db.prepare('INSERT INTO batch_balances VALUES(?,?)').run(id, balance);
      }
      if (item.quote) {
        const q = item.quote;
        db.prepare('INSERT INTO batch_quotes VALUES(?,?,?,?,?)').run(
          id,
          q.symbol,
          q.kind,
          q.date,
          q.price,
        );
      }
    }
    return fresh.length;
  });
}
export function undoBatch(db: DatabaseSync, id: string) {
  tx(db, () => {
    if (!db.prepare('SELECT id FROM batches WHERE id=?').get(id)) throw Error('Import not found.');
    for (const e of db.prepare('SELECT id FROM entries WHERE batch=?').all(id))
      reverse(db, String(e.id));
    db.prepare('UPDATE batches SET undone=1 WHERE id=?').run(id);
  });
}
export function addBalance(db: DatabaseSync, b: Omit<Balance, 'id'>) {
  if (
    !db.prepare('SELECT id FROM members WHERE id=?').get(b.member) ||
    !b.account?.trim() ||
    !b.symbol?.trim() ||
    !kinds.includes(b.kind) ||
    !isDate(b.date) ||
    b.date > today() ||
    !Number.isFinite(b.units) ||
    b.units < 0
  )
    throw Error('Enter a valid account, asset, date and units.');
  const id = randomUUID();
  db.prepare('INSERT INTO balances VALUES(?,?,?,?,?,?,?)').run(
    id,
    b.member,
    b.account.trim(),
    b.symbol.trim().toUpperCase(),
    b.kind,
    b.date,
    b.units,
  );
  return id;
}
function seed(db: DatabaseSync) {
  tx(db, () => {
    db.prepare('INSERT INTO members VALUES(?,?,?)').run('a', 'Aarav', 'DEMOA1234A');
    db.prepare('INSERT INTO members VALUES(?,?,?)').run('b', 'Meera', 'DEMOB5678B');
    const rows: [string, string, Kind, string, string, string, number, number][] = [
      ['a', 'Zerodha', 'equity', 'HDFCBANK', 'HDFC Bank', '2024-04-23', 120, 1475],
      ['a', 'Zerodha', 'equity', 'RELIANCE', 'Reliance Industries', '2024-08-10', 150, 1180],
      ['a', 'Zerodha', 'equity', 'TCS', 'Tata Consultancy Services', '2025-03-10', 70, 3370],
      ['b', 'Zerodha', 'equity', 'INFY', 'Infosys', '2025-05-15', 90, 1460],
      [
        'a',
        'Folio 01',
        'mutual_fund',
        'PARAG',
        'Parag Parikh Flexi Cap Fund',
        '2024-02-05',
        6500,
        66.3,
      ],
      [
        'b',
        'Folio 02',
        'mutual_fund',
        'UTIN50',
        'UTI Nifty 50 Index Fund',
        '2025-01-10',
        3100,
        146.7,
      ],
      [
        'a',
        'Zerodha',
        'etf',
        'NIFTYBEES',
        'Nippon India ETF Nifty BeES',
        '2025-07-11',
        1200,
        242.5,
      ],
      ['b', 'Demat', 'sgb', 'SGB2029', 'Sovereign Gold Bond 2029', '2023-06-12', 20, 5926],
      ['a', 'PPF SBI', 'ppf', 'PPF', 'Public Provident Fund', '2024-04-01', 400000, 1],
      ['b', 'EPF', 'epf', 'EPF', 'Employee Provident Fund', '2025-04-01', 250000, 1],
      ['a', 'NPS Tier I', 'nps', 'NPS-E', 'NPS Tier I Equity', '2025-08-01', 2600, 40.2],
    ];
    for (const [member, account, kind, symbol, name, date, quantity, price] of rows)
      insert(db, {
        member,
        account,
        kind,
        symbol,
        name,
        date,
        quantity,
        price,
        amount: Math.round(quantity * price * 100) / 100,
        fees: 0,
        type: kind === 'ppf' || kind === 'epf' ? 'CONTRIBUTION' : 'BUY',
      });
    insert(db, {
      member: 'a',
      account: 'Zerodha',
      kind: 'equity',
      symbol: 'HDFCBANK',
      name: 'HDFC Bank',
      date: '2026-07-22',
      quantity: 20,
      price: 1710,
      amount: 34200,
      fees: 20,
      type: 'SELL',
    });
    insert(db, {
      member: 'a',
      account: 'Zerodha',
      kind: 'equity',
      symbol: 'RELIANCE',
      name: 'Reliance Industries',
      date: '2026-09-15',
      quantity: 0,
      price: 0,
      amount: 1425,
      fees: 0,
      type: 'DIVIDEND',
    });
    const prices = [1650, 1335, 3510, 1548, 91.4, 182.3, 279.2, 10880, 1, 1, 47.3];
    for (let i = 0; i < rows.length; i++) {
      const [, , kind, symbol, , , , price] = rows[i];
      if (kind === 'ppf' || kind === 'epf') continue;
      for (const [date, k] of [
        ['2026-04-01', 0.82],
        ['2026-06-01', 0.87],
        ['2026-08-01', 0.93],
        ['2026-10-01', 0.97],
        ['2026-12-20', 1],
      ] as const)
        upsertQuote(db, {
          symbol,
          kind,
          date,
          price: Math.round(Math.max(0.1, prices[i] * k) * 100) / 100,
        });
    }
    db.prepare("INSERT INTO metadata VALUES('seeded','1')").run();
  });
}

// The legacy export stores the complete normalized ledger, not only the active snapshot.
// Keep foreign-key dependency order stable so reversals, imports and quotes survive round trips.
const ledgerTables = {
  members: ['id', 'name', 'pan'],
  batches: ['id', 'filename', 'created', 'count', 'undone'],
  entries: [
    'id',
    'member',
    'account',
    'kind',
    'symbol',
    'name',
    'date',
    'type',
    'quantity',
    'price',
    'amount',
    'fees',
    'batch',
  ],
  reversals: ['id', 'entry', 'created'],
  quotes: ['symbol', 'kind', 'date', 'price'],
  balances: ['id', 'member', 'account', 'symbol', 'kind', 'date', 'units'],
  batch_balances: ['batch', 'balance'],
  batch_quotes: ['batch', 'symbol', 'kind', 'date', 'price'],
  metadata: ['key', 'value'],
} as const;
type LedgerValue = string | number | null;
export type LedgerDump = {
  version: 1;
  tables: Record<keyof typeof ledgerTables, Record<string, LedgerValue>[]>;
};
export function dumpLedgerDump(db: DatabaseSync): LedgerDump {
  return {
    version: 1,
    tables: Object.fromEntries(
      Object.entries(ledgerTables).map(([table, columns]) => [
        table,
        db.prepare(`SELECT ${columns.join(',')} FROM ${table} ORDER BY ${columns[0]}`).all(),
      ]),
    ) as LedgerDump['tables'],
  };
}
export function openLedgerDump(dump?: unknown): DatabaseSync {
  const db = new DatabaseSync(':memory:');
  try {
    db.exec(schema);
    if (dump === undefined) return db;
    const d = dump as LedgerDump;
    if (!d || d.version !== 1 || !d.tables || typeof d.tables !== 'object')
      throw Error('Unsupported ledger backup format.');
    tx(db, () => {
      for (const [table, columns] of Object.entries(ledgerTables)) {
        const rows = d.tables[table as keyof typeof ledgerTables];
        if (!Array.isArray(rows)) throw Error('Ledger backup table is missing.');
        const insert = db.prepare(
          `INSERT INTO ${table} (${columns.join(',')}) VALUES (${columns.map(() => '?').join(',')})`,
        );
        for (const row of rows) {
          if (!row || typeof row !== 'object') throw Error('Invalid ledger backup row.');
          const values = columns.map((c) => row[c]);
          if (
            values.some(
              (v) =>
                v !== null &&
                typeof v !== 'string' &&
                (typeof v !== 'number' || !Number.isFinite(v)),
            )
          )
            throw Error('Invalid ledger backup field.');
          insert.run(...values);
        }
      }
    });
    return db;
  } catch (e) {
    db.close();
    throw e;
  }
}
