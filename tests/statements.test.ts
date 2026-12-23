import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import * as XLSX from 'xlsx';
import {
  parseCasLines,
  parseDelimited,
  classifyStatement,
  type PdfTextRow,
} from '../lib/statements/statements.ts';
import { parseStatementFile } from '../lib/statements/statement-files.ts';
import { database, addMember, snapshot, commitStatement, undoBatch } from '../lib/legacy/db.ts';
import type { Snapshot } from '../lib/domain/model.ts';
const state: Snapshot = {
  members: [{ id: 'm', name: 'Test', pan: 'ABCDE1234F' }],
  entries: [],
  quotes: [],
  balances: [],
  batches: [],
};
const opt = { member: 'm' };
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
const summary = [
  'CAMS Consolidated Account Summary',
  'As on 31-Mar-2026',
  'Folio ISIN Scheme Cost Unit NAV NAV Market Registrar',
  '12345678/90 INF879O01027 Test Fund 8,000.00 100.000 31-Mar-2026 88.0000 8,800.00 CAMS',
];
const broker =
  'symbol,isin,trade_date,segment,trade_type,quantity,price\nTEST,INE002A01018,2025-04-10,EQ,buy,10,100\nTEST,INE002A01018,2025-05-10,EQ,sell,2,110';
const cdsl =
  'Depository,Central Depository Services (India) Limited\nBO ID,1208160012345678\nPAN,ABCDE1234F\nPeriod,01-01-2025 to 31-03-2025\nTxn Date,ISIN,Security Description,Debit/Credit,Quantity\n01-03-2025,INE002A01018,TEST,CR,10\nISIN,Security Description,Total Holding Quantity,Market Value (INR)\nINE002A01018,TEST,10,1000';
const dpc9 =
  '01~12081600~1208160012345678~ABCDE1234F~31032025~110000~01\n04~TXN9001~1208160012345678~INE002A01018~TEST~CR~23032025~10.000~100.00\n07~1208160012345678~INE002A01018~TEST~10.000~1000.00~31032025\n';
test('detailed CAS reads signed transactions, explicit fees, folio, closing balance and NAV', () => {
  const p = parseCasLines(cas, state, opt);
  assert.equal(p.rows.length, 3);
  assert.deepEqual(
    p.rows.map((x) => x.status),
    ['new', 'new', 'new'],
  );
  assert.equal(p.rows[0].draft?.fees, 0.5);
  assert.equal(p.rows[1].draft?.type, 'SELL');
  assert.equal(p.rows[1].draft?.fees, 0.25);
  assert.equal(p.rows[2].balance?.units, 100);
  assert.equal(p.rows[2].quote?.price, 88);
  assert.equal(p.rows[0].draft?.account, 'Folio 12345678/90');
});
test('summary CAS yields only a reported balance, never guessed lots', () => {
  const p = parseCasLines(summary, state, opt);
  assert.equal(p.rows.length, 1);
  assert.equal(p.rows[0].draft, null);
  assert.equal(p.rows[0].balance?.units, 100);
  assert.equal(p.rows[0].quote?.price, 88);
});
test('broker CSV and XLSX parse real delivery trades, distinguish duplicates', async () => {
  const p = parseDelimited(broker, 'tradebook.csv', state, opt);
  assert.equal(p.rows.length, 2);
  assert.equal(p.rows[0].draft?.amount, 1000);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.aoa_to_sheet([['Tradebook'], ...broker.split('\n').map((r) => r.split(','))]),
    'Trades',
  );
  const data = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
  const x = await parseStatementFile(data, 'tradebook.xlsx', '', state, opt);
  assert.equal(x.rows[1].draft?.type, 'SELL');
  const entries = p.rows.map((r, i) => ({ ...r.draft!, id: String(i), batch: null }));
  assert(classifyStatement(p, { ...state, entries }).rows.every((r) => r.status === 'duplicate'));
});
test('CDSL UDiFF and DPC9 maintain balances without inventing transfers or costs', () => {
  for (const [f, t] of [
    ['cdsl.csv', cdsl],
    ['cdsl.dpc9', dpc9],
  ]) {
    const p = parseDelimited(t, f, state, opt);
    assert.equal(p.rows[0].status, 'skipped');
    assert.equal(p.rows[1].balance?.units, 10);
    assert.equal(p.rows[1].quote?.price, 100);
    assert.equal(p.rows[1].draft, null);
  }
});
// Build a small genuine PDF with a Standard Security R2 encrypted content stream. Synthetic test data only.
const pad = Buffer.from('28bf4e5e4e758a4164004e56fffa01082e2e00b6d0683e802f0ca9fe6453697a', 'hex');
const md5 = (b: Buffer) => createHash('md5').update(b).digest();
const padded = (s: string) => Buffer.concat([Buffer.from(s), pad]).subarray(0, 32);
function rc4(key: Buffer, data: Buffer) {
  const s = Array.from({ length: 256 }, (_, i) => i);
  let j = 0;
  for (let i = 0; i < 256; i++) {
    j = (j + s[i] + key[i % key.length]) % 256;
    [s[i], s[j]] = [s[j], s[i]];
  }
  let i = 0;
  j = 0;
  return Buffer.from(
    data.map((v) => {
      i = (i + 1) % 256;
      j = (j + s[i]) % 256;
      [s[i], s[j]] = [s[j], s[i]];
      return v ^ s[(s[i] + s[j]) % 256];
    }),
  );
}
function pdf(lines: string[] | PdfTextRow[], password?: string) {
  const id = Buffer.alloc(16, 7),
    p = Buffer.alloc(4);
  p.writeInt32LE(-4);
  const o = rc4(md5(padded('owner')).subarray(0, 5), padded(password || ''));
  const key = md5(Buffer.concat([padded(password || ''), o, p, id])).subarray(0, 5);
  const u = rc4(key, pad);
  let stream = Buffer.from(
    lines
      .map((l, i) =>
        (typeof l === 'string' ? [{ x: 30, s: l }] : l.cells)
          .map(
            (c) =>
              `BT /F1 ${typeof l === 'string' ? 9 : 6} Tf ${c.x} ${typeof l === 'string' ? 790 - i * 25 : l.y} Td (${c.s.replace(/[\\()]/g, '\\$&')}) Tj ET`,
          )
          .join('\n'),
      )
      .join('\n'),
  );
  if (password)
    stream = rc4(md5(Buffer.concat([key, Buffer.from([5, 0, 0, 0, 0])])).subarray(0, 10), stream);
  const objs = [
    Buffer.from('<< /Type /Catalog /Pages 2 0 R >>'),
    Buffer.from('<< /Type /Pages /Kids [3 0 R] /Count 1 >>'),
    Buffer.from(
      '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    ),
    Buffer.from('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'),
    Buffer.concat([
      Buffer.from(`<< /Length ${stream.length} >>\nstream\n`),
      stream,
      Buffer.from('\nendstream'),
    ]),
  ];
  if (password)
    objs.push(
      Buffer.from(
        `<< /Filter /Standard /V 1 /R 2 /O <${o.toString('hex')}> /U <${u.toString('hex')}> /P -4 >>`,
      ),
    );
  let out = Buffer.from('%PDF-1.4\n');
  const offsets = [0];
  objs.forEach((b, i) => {
    offsets.push(out.length);
    out = Buffer.concat([out, Buffer.from(`${i + 1} 0 obj\n`), b, Buffer.from('\nendobj\n')]);
  });
  const xref = out.length;
  const end = `xref\n0 ${offsets.length}\n0000000000 65535 f \n${offsets
    .slice(1)
    .map((n) => `${String(n).padStart(10, '0')} 00000 n \n`)
    .join(
      '',
    )}trailer\n<< /Size ${offsets.length} /Root 1 0 R ${password ? `/Encrypt 6 0 R /ID [<${id.toString('hex')}> <${id.toString('hex')}>]` : ''} >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.concat([out, Buffer.from(end)]);
}
test('actual PDF extraction including password-protected statement and wrong password rejection', async () => {
  const data = pdf(cas, 'secret');
  await assert.rejects(() => parseStatementFile(data, 'cas.pdf', 'wrong', state, opt), /password/i);
  for (const [bytes, pw] of [
    [pdf(cas), ''],
    [data, 'secret'],
  ] as const) {
    const p = await parseStatementFile(bytes, 'cas.pdf', pw, state, opt);
    assert.equal(p.rows[0].draft?.quantity, 125);
    assert.equal(p.rows.at(-1)?.balance?.units, 100);
  }
});
test('statement batch atomically commits and undoes NAV and balance alongside trades', () => {
  const dir = mkdtempSync(join(tmpdir(), 'moneymania-test-'));
  process.env.CHAVANNI_DATA_DIR = dir;
  const db = database('real');
  try {
    addMember(db, 'Test', 'ABCDE1234F');
    const s = snapshot(db);
    const p = parseCasLines(cas, s, { member: s.members[0].id });
    assert.equal(commitStatement(db, p, 'cas.pdf'), 3);
    const after = snapshot(db);
    assert.equal(after.entries.length, 2);
    assert.equal(after.balances.length, 1);
    assert.equal(after.quotes.length, 1);
    assert.throws(() => commitStatement(db, p, 'repeat.pdf'), /No new/);
    undoBatch(db, after.batches[0].id);
    const empty = snapshot(db);
    assert.equal(empty.entries.length, 0);
    assert.equal(empty.balances.length, 0);
    assert.equal(empty.quotes.length, 0);
  } finally {
    db.close();
    rmSync(dir, { recursive: true, force: true });
    delete process.env.CHAVANNI_DATA_DIR;
  }
});

test('modern NSDL e-CAS reads separate tables, centered bond ISIN, folio IDs and explicit trade prices', async () => {
  const rows: PdfTextRow[] = [];
  function add(...cells: [number, string][]) {
    rows.push({
      y: 810 - rows.length * 10,
      cells: cells.map(([x, s]) => ({ x, s, w: s.length * 4 })),
    });
  }
  add([20, 'NSDL Consolidated Account Statement']);
  add([20, '01-Apr-2025 to 30-Apr-2025']);
  add([20, 'DP ID: IN000001 Client ID: 00000001']);
  add(
    [20, 'ISIN'],
    [100, 'Company Name'],
    [230, 'Face Value'],
    [310, 'No. of'],
    [400, 'Market'],
    [500, 'Value in'],
  );
  add([310, 'Shares'], [400, 'Price in']);
  add(
    [20, 'INE000A01010'],
    [100, 'Example Ltd'],
    [250, '10.00'],
    [330, '5'],
    [410, '100.00'],
    [520, '500.00'],
  );
  add([20, 'Sub Total']);
  add([20, 'DP ID: IN000002 Client ID: 00000002']);
  add(
    [20, 'ISIN'],
    [85, 'Company Name Coupon Rate/'],
    [230, 'Maturity'],
    [293, 'No. of'],
    [355, 'Face Value'],
    [425, 'Market Price'],
    [520, 'Value in'],
  );
  add(
    [85, 'Sovereign Gold Bond'],
    [225, '01-Jan-2030'],
    [305, '10'],
    [380, '1000.00'],
    [460, '2500.00'],
    [520, '25000.00'],
  );
  add([20, 'IN0000000001']);
  add([20, 'Sub Total']);
  add([20, 'DP ID: 00000003 Client ID: 00000004']);
  add(
    [20, 'ISIN'],
    [80, 'SECURITY'],
    [213, 'Current Bal.'],
    [287, 'Safekeep Bal.'],
    [374, 'Pledged Bal.'],
    [434, 'Market Price'],
    [532, 'Value'],
  );
  add([224, 'Free Bal.'], [286, 'Locked In Bal.'], [363, 'Earmarked Bal.']);
  add(
    [20, 'INF000A01010'],
    [80, 'Example ETF'],
    [234, '10.000'],
    [320, '0.000'],
    [400, '2.000'],
    [455, '100.00'],
    [530, '1000.00'],
  );
  add([80, 'Continuation'], [235, '8.000'], [320, '0.000'], [400, '0.000']);
  add(
    [20, 'INE000A01011'],
    [80, 'Malformed stock'],
    [234, '10.000'],
    [320, '0.000'],
    [400, '0.000'],
    [455, '100.00'],
    [530, '500.00'],
  );
  add([20, 'Sub Total']);
  add(
    [20, 'ISIN'],
    [82, 'ISIN Description'],
    [163, 'Folio No.'],
    [234, 'No. of'],
    [294, 'Average'],
    [355, 'Total Cost'],
    [413, 'Current NAV'],
    [470, 'Current Value'],
    [539, 'Unrealised'],
  );
  add(
    [20, 'INF000A01011'],
    [82, 'Example Fund'],
    [163, '00012345/9'],
    [230, '20.000'],
    [298, '10.0000'],
    [357, '200.00'],
    [425, '12.0000'],
    [479, '240.00'],
    [538, '40.00'],
  );
  add([20, 'Mutual Funds Transaction Statement for the Period from 01-Apr-2025 to 30-Apr-2025']);
  add(
    [20, 'Date'],
    [78, 'Transaction Details'],
    [242, 'Amount'],
    [302, 'Stamp Duty'],
    [412, 'NAV'],
    [491, 'Price'],
    [555, 'Units'],
  );
  add([20, 'Example Fund ISIN: INF000A01011'], [480, 'Folio No - 00012345/9']);
  add([78, 'Opening Balance'], [550, '15.000']);
  add(
    [20, '10-Apr-2025'],
    [78, 'SIP Purchase'],
    [245, '50.00'],
    [335, '0.01'],
    [401, '10.0000'],
    [482, '10.0000'],
    [550, '5.000'],
  );
  add([78, 'Closing Balance'], [550, '20.000']);
  add([20, 'DEMAT ACCOUNT']);
  add([20, '15-Apr-2025'], [100, 'Unrelated account information']);

  // Run both structured-row parser and actual password-protected PDF extraction.
  const fromLines = parseCasLines(
    rows.map((r) => r.cells.map((c) => c.s).join(' ')),
    state,
    opt,
    [rows],
  );
  const fromPdf = await parseStatementFile(pdf(rows, 'secret'), 'nsdl.pdf', 'secret', state, opt);
  for (const statement of [fromLines, fromPdf]) {
    assert.equal(statement.format, 'NSDL e-CAS');
    assert.equal(
      statement.rows.length,
      6,
      JSON.stringify(statement.rows.map((r) => [r.label, r.error, r.draft?.type])),
    );
    assert.equal(statement.rows.filter((r) => r.status === 'skipped').length, 1);
    const holdings = statement.rows.flatMap((r) => (r.balance ? [r.balance] : []));
    assert.deepEqual(
      holdings.map((b) => [b.kind, b.units, b.account]),
      [
        ['equity', 5, 'Demat IN00000100000001'],
        ['sgb', 10, 'Demat IN00000200000002'],
        ['etf', 10, 'Demat 0000000300000004'],
        ['mutual_fund', 20, 'Folio 00012345/9'],
      ],
    );
    assert(holdings.every((b) => b.date === '2025-04-30'));
    const trade = statement.rows.find((r) => r.draft)?.draft;
    assert.equal(trade?.quantity, 5);
    assert.equal(trade?.amount, 50);
    assert.equal(trade?.fees, 0.01);
    assert.equal(trade?.account, 'Folio 00012345/9');
    assert.equal(trade?.type, 'BUY');
    const saved: Snapshot = {
      ...state,
      entries: [{ ...trade!, id: 'trade', batch: null }],
      balances: holdings.map((b, i) => ({ ...b, id: String(i) })),
      quotes: statement.rows.flatMap((r) => (r.quote ? [r.quote] : [])),
    };
    assert.equal(
      classifyStatement(statement, saved).rows.filter((r) => r.status === 'new').length,
      0,
    );
  }
});

test('NSDL Government Securities recognizes SGB tickers without classifying other government securities as gold', () => {
  const rows: PdfTextRow[] = [];
  function add(...cells: [number, string][]) {
    rows.push({
      y: 810 - rows.length * 10,
      cells: cells.map(([x, s]) => ({ x, s, w: s.length * 4 })),
    });
  }
  add([20, 'NSDL Consolidated Account Statement']);
  add([20, '01-Apr-2025 to 30-Apr-2025']);
  add([20, 'DP ID: 00000003 Client ID: 00000004']);
  add([20, 'Government Securities']);
  add(
    [20, 'ISIN'],
    [80, 'SECURITY'],
    [213, 'Current Bal.'],
    [287, 'Safekeep Bal.'],
    [374, 'Pledged Bal.'],
    [434, 'Market Price'],
    [532, 'Value'],
  );
  add(
    [20, 'IN0000000001'],
    [80, 'SGBSEP29'],
    [234, '10.000'],
    [320, '0.000'],
    [400, '0.000'],
    [455, '6000.00'],
    [530, '60000.00'],
  );
  add(
    [20, 'IN0000000002'],
    [80, 'Government Bond 2030'],
    [234, '5.000'],
    [320, '0.000'],
    [400, '0.000'],
    [455, '100.00'],
    [530, '500.00'],
  );
  add([20, 'Sub Total']);
  const s = parseCasLines(
    rows.map((r) => r.cells.map((c) => c.s).join(' ')),
    state,
    opt,
    [rows],
  );
  assert.deepEqual(
    s.rows.map((r) => [r.balance?.kind, r.balance?.units, r.quote?.price]),
    [
      ['sgb', 10, 6000],
      ['custom', 5, 100],
    ],
  );
  assert.equal(s.rows[0].balance?.name, 'SGBSEP29');
});
