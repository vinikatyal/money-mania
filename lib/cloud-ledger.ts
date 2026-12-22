import { cloudRequest, cloudSession, CloudError } from './supabase';
import { dumpCloudLedger, openCloudLedger, type CloudLedger } from './db';
import type { DatabaseSync } from 'node:sqlite';
const table = 'moneymania_workspaces';
type WorkspaceRow = { revision: number; ledger: CloudLedger };
export async function withCloudLedger<T>(
  mutate: boolean,
  fn: (db: DatabaseSync) => Promise<T> | T,
): Promise<T> {
  const session = await cloudSession();
  if (!session) throw new CloudError('Sign in to your private cloud workspace.', 401);
  const owner = encodeURIComponent(session.user.id);
  const response = await cloudRequest(
    `${table}?owner_id=eq.${owner}&select=revision,ledger`,
    session,
  );
  const rows: WorkspaceRow[] = await response.json();
  if (!Array.isArray(rows) || rows.length > 1)
    throw new CloudError('Invalid cloud workspace response.', 502);
  const row = rows[0];
  if (row && (!Number.isSafeInteger(row.revision) || row.revision < 0))
    throw new CloudError('Invalid cloud workspace revision.', 502);
  let db: DatabaseSync;
  try {
    if (row && !row.ledger) throw Error('Missing cloud ledger.');
    db = openCloudLedger(row?.ledger);
  } catch {
    throw new CloudError(
      'The stored cloud ledger is invalid. Contact the workspace administrator before making changes.',
      409,
    );
  }
  try {
    const result = await fn(db);
    if (mutate) {
      const ledger = dumpCloudLedger(db);
      if (row) {
        const saved = await cloudRequest(
          `${table}?owner_id=eq.${owner}&revision=eq.${row.revision}&select=revision`,
          session,
          {
            method: 'PATCH',
            headers: { Prefer: 'return=representation' },
            body: JSON.stringify({ revision: row.revision + 1, ledger }),
          },
        );
        const updated = await saved.json();
        if (!Array.isArray(updated) || updated.length !== 1)
          throw new CloudError(
            'Your workspace was changed by another request. Refresh and retry.',
            409,
          );
      } else
        await cloudRequest(`${table}?select=revision`, session, {
          method: 'POST',
          headers: { Prefer: 'return=representation' },
          body: JSON.stringify({ owner_id: session.user.id, revision: 0, ledger }),
        });
    }
    return result;
  } finally {
    db.close();
  }
}
