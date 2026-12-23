'use client';
import { useEffect } from 'react';
import type { Mode } from '../../lib/domain/model';
import { VAULT_IDLE_TIMEOUT_MS } from '../../lib/security/security-policy';
import type { VaultKey } from '../../lib/security/vault-crypto';
import { touchVaultSession, vaultSessionActivity } from '../../lib/storage/vault-session';
export function useVaultAutoLock(
  mode: Mode,
  vaultKey: VaultKey | null,
  busy: boolean,
  loading: boolean,
  lockVault: () => void,
) {
  // Lock an idle, unlocked vault. Never interrupt a write or document import.
  useEffect(() => {
    if (mode !== 'real' || !vaultKey || busy || loading) return;
    let lastActivity = vaultSessionActivity();
    let timer: ReturnType<typeof setTimeout>;
    const check = () => {
      clearTimeout(timer);
      const remaining = VAULT_IDLE_TIMEOUT_MS - (Date.now() - lastActivity);
      if (remaining <= 0) lockVault();
      else timer = setTimeout(check, remaining);
    };
    const activity = (event: Event) => {
      if (!event.isTrusted) return;
      // Account for a suspended tab before accepting new activity.
      if (Date.now() - lastActivity >= VAULT_IDLE_TIMEOUT_MS) {
        lockVault();
        return;
      }
      lastActivity = Date.now();
      touchVaultSession(vaultKey);
      check();
    };
    const events = ['pointerdown', 'keydown', 'scroll', 'input'] as const;
    for (const event of events)
      window.addEventListener(event, activity, { passive: true, capture: true });
    document.addEventListener('visibilitychange', check);
    check();
    return () => {
      clearTimeout(timer);
      for (const event of events) window.removeEventListener(event, activity, true);
      document.removeEventListener('visibilitychange', check);
    };
  }, [mode, vaultKey, busy, loading, lockVault]);
}
