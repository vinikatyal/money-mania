import { NextRequest, NextResponse } from 'next/server';
import {
  database,
  hostedDemo,
  snapshot,
  insert,
  reverse,
  addMember,
  upsertQuote,
  commitCsv,
  commitStatement,
  undoBatch,
  addBalance,
} from '../../../lib/db';
import { validateDraft } from '../../../lib/ledger';
import { previewCsv } from '../../../lib/csv';
import { classifyStatement } from '../../../lib/statements';
import { parseStatementFile, MAX_STATEMENT_BYTES } from '../../../lib/statement-files';
import type { Mode } from '../../../lib/model';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
function mode(req: NextRequest): Mode {
  const m = req.nextUrl.searchParams.get('mode');
  if (m !== 'sample' && m !== 'real') throw Error('Specify sample or real mode.');
  return m;
}
const json = (data: unknown, status = 200) =>
  NextResponse.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
export function GET(req: NextRequest) {
  try {
    const selectedMode = mode(req);
    if (hostedDemo() && selectedMode !== 'sample')
      return json({ error: 'Real portfolios are unavailable in the hosted demo.' }, 403);
    return json(snapshot(database(selectedMode)));
  } catch (e) {
    return json({ error: (e as Error).message }, 400);
  }
}
export async function POST(req: NextRequest) {
  try {
    if (hostedDemo())
      return json(
        {
          error:
            'The hosted demo is read-only. Run MoneyMania locally to manage your own portfolio.',
        },
        403,
      );
    const origin = req.headers.get('origin');
    if (origin && new URL(origin).host !== req.headers.get('host'))
      return json({ error: 'Cross-origin writes are disabled.' }, 403);
    if (!req.headers.get('content-type')?.includes('application/json'))
      return json({ error: 'Expected JSON.' }, 415);
    const raw = await req.text();
    if (raw.length > 11_000_000) return json({ error: 'Request too large.' }, 413);
    const body = JSON.parse(raw),
      db = database(mode(req));
    switch (body.action) {
      case 'entry':
        insert(
          db,
          validateDraft(body.entry),
          null,
          typeof body.id === 'string' ? body.id : undefined,
        );
        break;
      case 'reverse':
        reverse(db, String(body.id));
        break;
      case 'member':
        addMember(db, String(body.name), String(body.pan));
        break;
      case 'price':
        upsertQuote(db, body.quote);
        break;
      case 'preview': {
        const s = snapshot(db);
        return json({
          preview: previewCsv(String(body.csv), s.members, s.entries, String(body.member)),
        });
      }
      case 'import':
        commitCsv(db, String(body.csv), String(body.member), String(body.filename));
        break;
      case 'previewStatement':
      case 'importStatement': {
        if (
          typeof body.file !== 'string' ||
          body.file.length > Math.ceil(MAX_STATEMENT_BYTES / 3) * 4 ||
          !/^[A-Za-z0-9+/]+={0,2}$/.test(body.file)
        )
          throw Error('Invalid statement file.');
        const filename = String(body.filename || '');
        const statement = await parseStatementFile(
          Buffer.from(body.file, 'base64'),
          filename,
          typeof body.password === 'string' ? body.password.slice(0, 256) : '',
          snapshot(db),
          {
            member: String(body.member),
            account: typeof body.account === 'string' ? body.account : undefined,
          },
        );
        if (statement.rows.length > 5000) throw Error('Maximum 5,000 statement rows per import.');
        if (body.action === 'previewStatement')
          return json(classifyStatement(statement, snapshot(db)));
        commitStatement(db, statement, filename, body.acknowledgeSkipped === true);
        break;
      }
      case 'undo':
        undoBatch(db, String(body.id));
        break;
      case 'balance':
        addBalance(db, body.balance);
        break;
      default:
        throw Error('Unknown action.');
    }
    return json(snapshot(db));
  } catch (e) {
    return json({ error: (e as Error).message }, 400);
  }
}
