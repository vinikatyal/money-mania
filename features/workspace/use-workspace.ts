'use client';
import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { today, type Kind, type Mode, type Snapshot } from '../../lib/domain/model';
import type { VaultKey } from '../../lib/security/vault-crypto';
import {
  createVault,
  localRequest,
  readWorkspace,
  restoreVault,
  unlockVault,
  vaultExists,
} from '../../lib/storage/browser-store';
import {
  clearVaultSession,
  rememberVaultSession,
  resumeVaultSession,
} from '../../lib/storage/vault-session';
import { isPrivacyShortcut } from '../../lib/utils/keyboard';
import { readPreference, writePreference } from '../../lib/utils/preferences';
import { usePortfolio } from '../portfolio/use-portfolio';
import { type FormMode } from '../transactions/entry-dialog';
import { useVaultAutoLock } from '../vault/use-vault-auto-lock';
import { pageForPath, pageHref, type PageId } from './navigation';
const initial: Snapshot = { members: [], entries: [], quotes: [], balances: [], batches: [] };
export function useWorkspaceController() {
  const [mode, setMode] = useState<Mode>('sample'),
    [ready, setReady] = useState(false),
    [asOf, setAsOf] = useState<string | null>(null),
    [state, setState] = useState<Snapshot>(initial),
    [member, setMember] = useState('all'),
    [bucket, setBucket] = useState<Kind | 'all'>('all'),
    [privacy, setPrivacy] = useState(false),
    [dark, setDark] = useState(false),
    [loading, setLoading] = useState(true),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [toast, setToast] = useState(''),
    [form, setForm] = useState<FormMode | null>(null),
    [selected, setSelected] = useState<string | null>(null),
    [navOpen, setNavOpen] = useState(false),
    [tab, setTab] = useState('Positions'),
    [search, setSearch] = useState(''),
    [refresh, setRefresh] = useState(0),
    [vaultKey, setVaultKey] = useState<VaultKey | null>(null),
    [vaultKnown, setVaultKnown] = useState<boolean | null>(null),
    [vaultError, setVaultError] = useState(''),
    [vaultBusy, setVaultBusy] = useState(false);
  const router = useRouter();
  const pathname = usePathname();
  const page = pageForPath(pathname);
  const vaultLocked = mode === 'real' && !vaultKey;
  const readOnly = mode === 'sample' || vaultLocked;
  useEffect(() => {
    let active = true;
    Promise.all([vaultExists(), resumeVaultSession()])
      .then(async ([exists, key]) => {
        if (exists && key) {
          try {
            await readWorkspace('real', key);
          } catch {
            await clearVaultSession();
            key = null;
          }
        }
        if (active) {
          setVaultKey(exists ? key : null);
          setVaultKnown(exists);
        }
      })
      .catch((e) => {
        if (active) {
          setVaultError(e.message);
          setVaultKnown(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    setMode(readPreference('chavanni-mode') === 'real' ? 'real' : 'sample');
    setDark(readPreference('chavanni-theme') === 'dark');
    // Do not render the build-time or server date into static HTML.
    setAsOf(today());
    setReady(true);
  }, []);
  useEffect(() => {
    if (!ready) return;
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    writePreference('chavanni-theme', dark ? 'dark' : 'light');
  }, [dark, ready]);
  useEffect(() => {
    if (!ready || (mode === 'real' && vaultKnown === null)) return;
    let active = true;
    setLoading(true);
    setState(initial);
    setError('');
    setSelected(null);
    setMember('all');
    setBucket('all');
    setForm(null);
    setSearch('');
    setAsOf(today());
    writePreference('chavanni-mode', mode);
    if (vaultLocked) {
      setLoading(false);
      return;
    }
    readWorkspace(mode, vaultKey)
      .then((data) => {
        if (active) setState(data);
      })
      .catch((e) => {
        if (active) setError(e.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [mode, refresh, ready, vaultKnown, vaultLocked, vaultKey]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(''), 4200);
    return () => clearTimeout(timer);
  }, [toast]);
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setNavOpen(false);
      const editing =
        e.target instanceof HTMLElement &&
        (e.target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName));
      if (isPrivacyShortcut(e, editing)) setPrivacy((v) => !v);
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);
  const closeForm = useCallback(() => setForm(null), []),
    closeHolding = useCallback(() => setSelected(null), []);
  const {
    scoped,
    scopedBalances,
    result,
    holdings,
    missing,
    stale,
    selectedHolding,
    unknownCosts,
    allQuality,
    name,
    filtered,
    filteredEvents,
  } = usePortfolio(state, member, bucket, asOf, selected, search);
  async function request(body: Record<string, unknown>, success?: string) {
    if (readOnly) throw Error('Unlock your vault first.');
    setBusy(true);
    setError('');
    try {
      const data = await localRequest(mode, vaultKey, body);
      if ('members' in data) setState(data);
      if (success) setToast(success);
      return data;
    } catch (e) {
      setError((e as Error).message);
      throw e;
    } finally {
      setBusy(false);
    }
  }
  const go = useCallback(
    (next: PageId) => {
      router.push(pageHref(next));
      setTab('Positions');
      setSearch('');
      setNavOpen(false);
      setSelected(null);
      setError('');
    },
    [router],
  );
  useEffect(() => {
    setTab('Positions');
    setSearch('');
    setNavOpen(false);
    setSelected(null);
    setForm(null);
    setError('');
  }, [pathname]);
  function add() {
    if (readOnly) return;
    setError('');
    setSelected(null);
    setForm(state.members.length ? 'entry' : 'member');
  }
  function addBalance() {
    if (readOnly) return;
    setError('');
    setForm(state.members.length ? 'balance' : 'member');
  }
  const lockVault = useCallback(() => {
    void clearVaultSession();
    setVaultKey(null);
    setState(initial);
    setForm(null);
    setSelected(null);
    setToast('');
    setVaultError('');
  }, []);
  useVaultAutoLock(mode, vaultKey, busy, loading, lockVault);
  function switchMode() {
    if (busy || loading || vaultBusy) return;
    if (mode === 'real') lockVault();
    setState(initial);
    setLoading(true);
    setMode(mode === 'sample' ? 'real' : 'sample');
    setToast('');
  }
  async function accessVault(password: string, backup?: File) {
    setVaultBusy(true);
    setVaultError('');
    try {
      if (backup && backup.size > 85_000_000) throw Error('Backup file is too large.');
      const key = backup
        ? await restoreVault(JSON.parse(await backup.text()), password)
        : vaultKnown
          ? await unlockVault(password)
          : await createVault(password);
      await rememberVaultSession(key);
      setVaultKnown(true);
      setLoading(true);
      setVaultKey(key);
    } catch (e) {
      setVaultError((e as Error).message);
    } finally {
      setVaultBusy(false);
    }
  }
  return {
    mode,
    ready,
    asOf,
    state,
    page,
    member,
    bucket,
    privacy,
    dark,
    loading,
    busy,
    error,
    toast,
    form,
    selected,
    navOpen,
    tab,
    search,
    refresh,
    vaultKey,
    vaultKnown,
    vaultError,
    vaultBusy,
    vaultLocked,
    readOnly,
    closeForm,
    closeHolding,
    scoped,
    scopedBalances,
    result,
    holdings,
    missing,
    stale,
    selectedHolding,
    unknownCosts,
    allQuality,
    name,
    filtered,
    filteredEvents,
    request,
    go,
    add,
    addBalance,
    lockVault,
    switchMode,
    accessVault,
    setMode,
    setMember,
    setBucket,
    setPrivacy,
    setDark,
    setError,
    setToast,
    setForm,
    setSelected,
    setNavOpen,
    setTab,
    setSearch,
    setRefresh,
  };
}
