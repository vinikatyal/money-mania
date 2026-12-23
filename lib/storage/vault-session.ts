import { VAULT_IDLE_TIMEOUT_MS } from '../security/security-policy.ts';
import type { VaultKey } from '../security/vault-crypto.ts';

const SESSION = 'moneymania-vault-session';
const DATABASE = 'moneymania-session-v1';
type Session = { id: string; activity: number };
type Record = { vault: VaultKey; expires: number };
let lastWrite = 0;

function current(): Session | null {
  try {
    const value = JSON.parse(sessionStorage.getItem(SESSION) || 'null');
    return value && typeof value.id === 'string' && Number.isFinite(value.activity) ? value : null;
  } catch {
    return null;
  }
}
async function records<T>(run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => request.result.createObjectStore('sessions');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction('sessions', 'readwrite');
      const store = tx.objectStore('sessions');
      let request: IDBRequest<T>;
      const cursor = store.openCursor();
      cursor.onsuccess = () => {
        const row = cursor.result;
        if (!row) {
          request = run(store);
          return;
        }
        if (row.value.expires <= Date.now()) row.delete();
        row.continue();
      };
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

// Structured cloning preserves the non-extractable CryptoKey. Passwords and
// decrypted financial records are never written to session storage.
export async function rememberVaultSession(vault: VaultKey): Promise<void> {
  await clearVaultSession();
  const session = { id: crypto.randomUUID(), activity: Date.now() };
  try {
    sessionStorage.setItem(SESSION, JSON.stringify(session));
    await records((store) =>
      store.put({ vault, expires: session.activity + VAULT_IDLE_TIMEOUT_MS }, session.id),
    );
    lastWrite = session.activity;
  } catch {
    await clearVaultSession();
  }
}
export async function resumeVaultSession(): Promise<VaultKey | null> {
  const session = current();
  if (!session) return null;
  try {
    const record = await records<Record | undefined>((store) => store.get(session.id));
    if (
      record &&
      record.expires > Date.now() &&
      Date.now() - session.activity < VAULT_IDLE_TIMEOUT_MS
    )
      return record.vault;
  } catch {
    // Browsers that disallow session storage still support password unlock.
  }
  await clearVaultSession();
  return null;
}
export function vaultSessionActivity(): number {
  return current()?.activity ?? Date.now();
}
export function touchVaultSession(vault: VaultKey): void {
  const session = current();
  if (!session) return;
  session.activity = Date.now();
  try {
    sessionStorage.setItem(SESSION, JSON.stringify(session));
    if (session.activity - lastWrite < 1000) return;
    lastWrite = session.activity;
    void records((store) =>
      store.put({ vault, expires: session.activity + VAULT_IDLE_TIMEOUT_MS + 1000 }, session.id),
    ).catch(() => {});
  } catch {
    // Session persistence is optional.
  }
}
export async function clearVaultSession(): Promise<void> {
  const session = current();
  try {
    sessionStorage.removeItem(SESSION);
  } catch {}
  if (session) await records((store) => store.delete(session.id)).catch(() => {});
}
