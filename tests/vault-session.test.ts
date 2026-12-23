import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  rememberVaultSession,
  resumeVaultSession,
  clearVaultSession,
} from '../lib/storage/vault-session.ts';
import { deriveVaultKey, encryptLedger, decryptLedger } from '../lib/security/vault-crypto.ts';
import { emptyLedger, applyAction } from '../lib/domain/browser-ledger.ts';
import { VAULT_IDLE_TIMEOUT_MS } from '../lib/security/security-policy.ts';

// Model the browser's asynchronous structured-clone storage boundary.
function browserStorage() {
  const values = new Map<string, string>();
  const rows = new Map();
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      values.set(key, value);
    },
    removeItem: (key: string) => {
      values.delete(key);
    },
  };
  const db = {
    close() {},
    transaction() {
      const tx: any = { objectStore: () => store };
      const finish = (result: unknown) => {
        const request = { result: structuredClone(result) };
        setTimeout(() => tx.oncomplete(), 0);
        return request;
      };
      const store = {
        openCursor() {
          const request: any = { result: null };
          setTimeout(() => request.onsuccess(), 0);
          return request;
        },
        get: (id: string) => finish(rows.get(id)),
        put(value: unknown, id: string) {
          rows.set(id, structuredClone(value));
          return finish(id);
        },
        delete(id: string) {
          rows.delete(id);
          return finish(undefined);
        },
      };
      return tx;
    },
  };
  return {
    storage,
    indexedDB: {
      open() {
        const request: any = { result: db };
        setTimeout(() => request.onsuccess(), 0);
        return request;
      },
    },
  };
}

test('tab session restores saved account and statement data after reload, expires, and clears on lock', async (t) => {
  const browser = browserStorage();
  for (const [name, value] of Object.entries({
    sessionStorage: browser.storage,
    indexedDB: browser.indexedDB,
  })) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { configurable: true, value });
    t.after(() => {
      if (previous) Object.defineProperty(globalThis, name, previous);
      else Reflect.deleteProperty(globalThis, name);
    });
  }
  const vault = await deriveVaultKey('synthetic-session-password');
  const ledger = emptyLedger();
  applyAction(ledger, { action: 'member', name: 'Session Owner', pan: 'ABCDE1234F' });
  applyAction(ledger, {
    action: 'import',
    member: ledger.tables.members[0].id,
    filename: 'statement.csv',
    csv: 'account,pan,kind,ticker,name,event_type,trade_date,quantity,price,amount,fees\nBroker,,equity,ABC,ABC,BUY,2024-02-01,10,100,1000,0',
  });
  const encrypted = await encryptLedger(ledger, vault, 1);
  await rememberVaultSession(vault);
  const resumed = await resumeVaultSession();
  assert(resumed);
  assert.equal(resumed.key.extractable, false);
  assert.deepEqual(await decryptLedger(encrypted, resumed), ledger);
  assert(
    !JSON.stringify(browser.storage.getItem('moneymania-vault-session')).includes(
      'synthetic-session-password',
    ),
  );
  await clearVaultSession();
  assert.equal(await resumeVaultSession(), null);
  await rememberVaultSession(vault);
  const now = Date.now();
  t.mock.method(Date, 'now', () => now + VAULT_IDLE_TIMEOUT_MS + 1);
  assert.equal(await resumeVaultSession(), null);
});
