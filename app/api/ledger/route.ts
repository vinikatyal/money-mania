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
import { cloudConfigured, CloudError, checkOrigin } from '../../../lib/supabase';
import { withCloudLedger } from '../../../lib/cloud-ledger';
import type { DatabaseSync } from 'node:sqlite';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
function mode(req: NextRequest): Mode {
  const m = req.nextUrl.searchParams.get('mode');
  if (m !== 'sample' && m !== 'real') throw Error('Specify sample or real mode.');
  return m;
}
const json = (data: unknown, status = 200) =>
  NextResponse.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
function failure(e: unknown) {
  return json(
    { error: e instanceof Error ? e.message : 'Request failed.' },
    e instanceof CloudError ? e.status : 400,
  );
}
async function useLedger<T>(
  selectedMode: Mode,
  mutate: boolean,
  fn: (db: DatabaseSync) => Promise<T> | T,
): Promise<T> {
  if (selectedMode === 'real' && cloudConfigured()) return withCloudLedger(mutate, fn);
  if (hostedDemo() && (selectedMode !== 'sample' || mutate))
    throw new CloudError(
      selectedMode === 'real'
        ? 'Configure Supabase to use real portfolios on Vercel.'
        : 'The hosted sample workspace is read-only.',
      403,
    );
  return fn(database(selectedMode));
}
export async function GET(req: NextRequest) {
  try {
    return json(await useLedger(mode(req), false, snapshot));
  } catch (e) {
    return failure(e);
  }
}
export async function POST(req: NextRequest) {
  try {
    checkOrigin(req);
    if (!req.headers.get('content-type')?.includes('application/json'))
      return json({ error: 'Expected JSON.' }, 415);
    const selectedMode = mode(req);
    if (hostedDemo() && (selectedMode === 'sample' || !cloudConfigured()))
      return json(
        { error: 'Hosted sample is read-only. Configure Supabase for a real workspace.' },
        403,
      );
    const raw = await req.text();
    if (raw.length > 11_000_000) return json({ error: 'Request too large.' }, 413);
    const body = JSON.parse(raw);
    const mutate = !['preview', 'previewStatement'].includes(body.action);
    return await useLedger(selectedMode, mutate, async (db) => {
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
            body.file.length >
              Math.ceil((hostedDemo() ? 3_000_000 : MAX_STATEMENT_BYTES) / 3) * 4 ||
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
    });
  } catch (e) {
    return failure(e);
  }
}
