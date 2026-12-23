import { validateLedger, type Ledger } from '../domain/browser-ledger.ts';
export const VAULT_ITERATIONS = 600_000;
export const MIN_VAULT_PASSWORD = 12;
export type VaultEnvelope = {
  format: 'moneymania-vault';
  version: 1;
  revision: number;
  salt: string;
  iv: string;
  ciphertext: string;
};
export type VaultKey = { key: CryptoKey; salt: string };
const encoder = new TextEncoder();
function bytesToBase64(bytes: Uint8Array): string {
  let result = '';
  for (let i = 0; i < bytes.length; i += 16384)
    result += String.fromCharCode(...bytes.subarray(i, i + 16384));
  return btoa(result);
}
function base64ToBytes(value: string): Uint8Array<ArrayBuffer> {
  if (typeof value !== 'string' || !/^[A-Za-z0-9+/]*={0,2}$/.test(value))
    throw Error('Invalid encrypted vault file.');
  return Uint8Array.from(atob(value), (c) => c.charCodeAt(0));
}
const aad = (revision: number, salt: string) =>
  encoder.encode(`moneymania-vault:v1:${revision}:${salt}`);
export function validateEnvelope(raw: unknown): VaultEnvelope {
  if (!raw || typeof raw !== 'object') throw Error('Invalid encrypted vault file.');
  const v = raw as VaultEnvelope;
  if (
    v.format !== 'moneymania-vault' ||
    v.version !== 1 ||
    !Number.isSafeInteger(v.revision) ||
    v.revision < 0 ||
    typeof v.ciphertext !== 'string' ||
    v.ciphertext.length > 80_000_000 ||
    base64ToBytes(v.salt).length !== 16 ||
    base64ToBytes(v.iv).length !== 12 ||
    base64ToBytes(v.ciphertext).length < 16
  )
    throw Error('Invalid encrypted vault file.');
  return {
    format: v.format,
    version: v.version,
    revision: v.revision,
    salt: v.salt,
    iv: v.iv,
    ciphertext: v.ciphertext,
  };
}
export async function deriveVaultKey(password: string, salt?: string): Promise<VaultKey> {
  if (!crypto?.subtle) throw Error('A secure browser connection (HTTPS or localhost) is required.');
  if (!password || password.length > 1024) throw Error('Enter your vault password.');
  const saltBytes = salt ? base64ToBytes(salt) : crypto.getRandomValues(new Uint8Array(16));
  if (saltBytes.length !== 16) throw Error('Invalid vault salt.');
  const material = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, [
    'deriveKey',
  ]);
  const key = await crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt: saltBytes, iterations: VAULT_ITERATIONS },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
  return { key, salt: bytesToBase64(saltBytes) };
}
export async function encryptLedger(
  ledger: Ledger,
  vault: VaultKey,
  revision: number,
): Promise<VaultEnvelope> {
  if (!Number.isSafeInteger(revision) || revision < 0) throw Error('Invalid vault revision.');
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: aad(revision, vault.salt), tagLength: 128 },
    vault.key,
    encoder.encode(JSON.stringify(ledger)),
  );
  return {
    format: 'moneymania-vault',
    version: 1,
    revision,
    salt: vault.salt,
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(new Uint8Array(cipher)),
  };
}
export async function decryptLedger(raw: unknown, vault: VaultKey): Promise<Ledger> {
  const envelope = validateEnvelope(raw);
  if (envelope.salt !== vault.salt)
    throw Error('This vault has changed. Lock it and unlock again.');
  let plain: ArrayBuffer;
  try {
    plain = await crypto.subtle.decrypt(
      {
        name: 'AES-GCM',
        iv: base64ToBytes(envelope.iv),
        additionalData: aad(envelope.revision, envelope.salt),
        tagLength: 128,
      },
      vault.key,
      base64ToBytes(envelope.ciphertext),
    );
  } catch {
    throw Error('Incorrect password or damaged vault.');
  }
  return validateLedger(JSON.parse(new TextDecoder().decode(plain)));
}
