import {
  applyAction,
  applyStatement,
  emptyLedger,
  ledgerSnapshot,
  sampleLedger,
  validateLedger,
} from '../domain/browser-ledger.ts';
import { type Mode } from '../domain/model.ts';
import {
  type VaultEnvelope,
  type VaultKey,
  MIN_VAULT_PASSWORD,
  decryptLedger,
  deriveVaultKey,
  encryptLedger,
  validateEnvelope,
} from '../security/vault-crypto.ts';
import { previewCsv } from '../statements/csv.ts';
import { classifyStatement } from '../statements/statements.ts';
type RecordValue = VaultEnvelope;
const DB_NAME = 'moneymania-local-v1',
  STORE = 'workspaces';
async function database(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined')
    throw Error('Browser storage is unavailable. Use a modern browser with storage enabled.');
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(Error('Cannot open browser storage.'));
    request.onblocked = () => reject(Error('Close other Moniq tabs and retry.'));
  });
}
async function loadRecord(mode: Mode): Promise<RecordValue | undefined> {
  const db = await database();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, 'readonly'),
        req = tx.objectStore(STORE).get(mode);
      tx.oncomplete = () => resolve(req.result as RecordValue | undefined);
      tx.onabort = tx.onerror = () => reject(Error('Cannot read stored workspace.'));
    });
  } finally {
    db.close();
  }
}
// The IndexedDB transaction serializes the compare-and-write, even across tabs.
// Encryption and file parsing happen before this transaction, never during it.
async function saveRecord(mode: Mode, expected: number | null, record: RecordValue): Promise<void> {
  const db = await database();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite'),
        store = tx.objectStore(STORE),
        req = store.get(mode);
      let conflict = false;
      req.onsuccess = () => {
        const current = req.result as RecordValue | undefined;
        if ((current?.revision ?? null) !== expected) {
          conflict = true;
          tx.abort();
          return;
        }
        store.put(record, mode);
      };
      tx.oncomplete = () => resolve();
      tx.onabort = () =>
        reject(
          Error(
            conflict
              ? 'This workspace changed in another tab. Refresh and retry.'
              : 'Unable to save the workspace. Check browser storage and available space.',
          ),
        );
      tx.onerror = () => {};
    });
  } finally {
    db.close();
  }
}
export async function vaultExists() {
  return !!(await loadRecord('real'));
}
export async function createVault(password: string): Promise<VaultKey> {
  if (password.length < MIN_VAULT_PASSWORD)
    throw Error('Use a password with at least 12 characters.');
  const vault = await deriveVaultKey(password);
  await saveRecord('real', null, await encryptLedger(emptyLedger(), vault, 0));
  // Best effort: browser may refuse durable storage. Backups are still necessary.
  if (typeof navigator !== 'undefined' && navigator.storage?.persist)
    void navigator.storage.persist().catch(() => {});
  return vault;
}
export async function unlockVault(password: string): Promise<VaultKey> {
  const record = await loadRecord('real');
  if (!record) throw Error('No local vault exists yet.');
  const envelope = validateEnvelope(record),
    vault = await deriveVaultKey(password, envelope.salt);
  await decryptLedger(envelope, vault);
  return vault;
}
export async function restoreVault(raw: unknown, password: string): Promise<VaultKey> {
  const envelope = validateEnvelope(raw),
    vault = await deriveVaultKey(password, envelope.salt);
  await decryptLedger(envelope, vault);
  // Never replace existing financial data during restore.
  await saveRecord('real', null, envelope);
  return vault;
}
export async function exportVault(): Promise<VaultEnvelope> {
  const record = await loadRecord('real');
  if (!record) throw Error('No local vault exists.');
  return validateEnvelope(record);
}
async function read(mode: Mode, vault: VaultKey | null) {
  if (mode === 'sample') return { ledger: sampleLedger(), revision: null };
  const record = await loadRecord(mode);
  if (!vault || !record) throw Error('Unlock your local vault first.');
  return { ledger: await decryptLedger(record, vault), revision: record.revision };
}
export async function readWorkspace(mode: Mode, vault: VaultKey | null) {
  return ledgerSnapshot((await read(mode, vault)).ledger);
}
export async function localRequest(
  mode: Mode,
  vault: VaultKey | null,
  body: Record<string, unknown>,
) {
  if (mode === 'sample') throw Error('The fictional sample workspace is read-only.');
  const { ledger, revision } = await read(mode, vault);
  let next = ledger;
  switch (body.action) {
    case 'preview': {
      const s = ledgerSnapshot(ledger);
      return { preview: previewCsv(String(body.csv), s.members, s.entries, String(body.member)) };
    }
    case 'previewStatement':
    case 'importStatement': {
      if (!(body.file instanceof Uint8Array) || body.file.length > 8_000_000 || !body.file.length)
        throw Error('Invalid statement file.');
      const { parseBrowserStatement } = await import('../statements/browser-statement-files');
      const statement = await parseBrowserStatement(
        body.file,
        String(body.filename || ''),
        typeof body.password === 'string' ? body.password.slice(0, 256) : '',
        ledgerSnapshot(ledger),
        {
          member: String(body.member),
          account: typeof body.account === 'string' ? body.account : undefined,
        },
      );
      if (statement.rows.length > 5000) throw Error('Maximum 5,000 statement rows per import.');
      if (body.action === 'previewStatement')
        return classifyStatement(statement, ledgerSnapshot(ledger));
      applyStatement(
        ledger,
        statement,
        String(body.filename || ''),
        body.acknowledgeSkipped === true,
      );
      break;
    }
    case 'restoreLegacy': {
      if (
        mode !== 'real' ||
        Object.entries(ledger.tables).some(([key, rows]) => key !== 'metadata' && rows.length)
      )
        throw Error('A full ledger backup can only be imported into an empty real vault.');
      next = validateLedger(body.backup);
      break;
    }
    default:
      applyAction(ledger, body);
  }
  const nextRevision = (revision ?? -1) + 1;
  const record = await encryptLedger(next, vault!, nextRevision);
  await saveRecord(mode, revision, record);
  return ledgerSnapshot(next);
}
