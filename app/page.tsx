'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Plus,
  ChevronDown,
  Eye,
  EyeOff,
  Sun,
  Moon,
  Menu,
  X,
  ChartNoAxesCombined,
  LockKeyhole,
  Users,
  Layers3,
  ArrowRight,
  Clock3,
  CheckCircle2,
  AlertCircle,
  Search,
  Download,
  RefreshCw,
  Lock,
} from 'lucide-react';
import { type Snapshot, type Kind, type Mode, kinds, kindLabel, today } from '../lib/model';
import { replay, portfolioHoldings } from '../lib/ledger';
import { isPrivacyShortcut } from '../lib/keyboard';
import { VAULT_IDLE_TIMEOUT_MS } from '../lib/security-policy';
import {
  createVault,
  unlockVault,
  vaultExists,
  restoreVault,
  readWorkspace,
  localRequest,
} from '../lib/browser-store';
import type { VaultKey } from '../lib/vault-crypto';
import {
  rememberVaultSession,
  resumeVaultSession,
  clearVaultSession,
  touchVaultSession,
  vaultSessionActivity,
} from '../lib/vault-session';
import { VaultAccess } from './components/vault-access';
import { Panel, Empty, Health, HoldingTable, EventTable, fmtMoney, fmtQty } from './components/ui';
import { Overview, Allocation } from './components/overview';
import { Imports, Reconcile, Tax, SettingsPage, exportLedger } from './components/operations';
import { EntryDialog, HoldingDrawer, type FormMode } from './components/dialogs';
import { navigation, pages, type PageId } from './navigation';
// Browser preferences are read only after hydration; storage may be unavailable in private browsers.
function readPreference(key: string) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}
function writePreference(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* Preferences are optional. */
  }
}
const initial: Snapshot = { members: [], entries: [], quotes: [], balances: [], batches: [] };
export default function Home() {
  const [mode, setMode] = useState<Mode>('sample'),
    [ready, setReady] = useState(false),
    [asOf, setAsOf] = useState<string | null>(null),
    [state, setState] = useState<Snapshot>(initial),
    [page, setPage] = useState<PageId>('overview'),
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
  const scoped = useMemo(
    () =>
      state.entries.filter(
        (e) => (member === 'all' || e.member === member) && (bucket === 'all' || e.kind === bucket),
      ),
    [state.entries, member, bucket],
  );
  const scopedBalances = useMemo(
    () =>
      state.balances.filter(
        (b) => (member === 'all' || b.member === member) && (bucket === 'all' || b.kind === bucket),
      ),
    [state.balances, member, bucket],
  );
  const result = useMemo(
    () => replay(scoped, state.quotes, asOf ?? ''),
    [scoped, state.quotes, asOf],
  );
  const holdings = useMemo(
      () =>
        portfolioHoldings(scoped, state.quotes, scopedBalances, asOf ?? '', result).sort(
          (a, b) => (b.value ?? 0) - (a.value ?? 0),
        ),
      [scoped, state.quotes, scopedBalances, asOf, result],
    ),
    missing = holdings.filter((h) => h.price === null),
    stale = holdings.filter(
      (h) => h.priceDate && asOf && Date.parse(asOf) - Date.parse(h.priceDate) > 7 * 86400000,
    ),
    selectedHolding = holdings.find((h) => h.key === selected);
  const unknownCosts = holdings.filter((h) => h.cost === null);
  const allQuality = missing.length + stale.length + result.issues.length + unknownCosts.length;
  const name = (id: string) => state.members.find((m) => m.id === id)?.name || 'Unknown';
  const filtered = holdings.filter((h) =>
    [h.name, h.symbol, h.account, name(h.member)]
      .join(' ')
      .toLowerCase()
      .includes(search.toLowerCase()),
  );
  const filteredEvents = scoped.filter((e) =>
    [e.name, e.symbol, e.account, e.type, name(e.member)]
      .join(' ')
      .toLowerCase()
      .includes(search.toLowerCase()),
  );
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
  const go = useCallback((next: PageId) => {
    setPage(next);
    setTab('Positions');
    setSearch('');
    setNavOpen(false);
    setSelected(null);
    setError('');
  }, []);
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
    go('overview');
  }, [go]);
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
  function switchMode() {
    if (busy || loading || vaultBusy) return;
    if (mode === 'real') lockVault();
    setState(initial);
    setLoading(true);
    setMode(mode === 'sample' ? 'real' : 'sample');
    setToast('');
    go('overview');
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
      go('overview');
    } catch (e) {
      setVaultError((e as Error).message);
    } finally {
      setVaultBusy(false);
    }
  }
  if (vaultLocked) {
    return (
      <div className="vault-shell">
        <header className="vault-topbar">
          <div className="vault-brand">
            <div className="brandmark">
              <ChartNoAxesCombined size={23} strokeWidth={2.2} />
            </div>
            <span className="brand-name">
              MoneyMania<span>.</span>
            </span>
          </div>
          <div className="vault-top-actions">
            <button
              className="icon-button"
              aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
              title="Toggle appearance"
              onClick={() => setDark(!dark)}
            >
              {dark ? <Sun size={19} /> : <Moon size={19} />}
            </button>
            <button
              className="secondary vault-demo"
              disabled={busy || vaultBusy || loading}
              onClick={switchMode}
            >
              View demo <ArrowRight size={16} />
            </button>
          </div>
        </header>
        <main className="vault-main" id="main-content">
          <div className="vault-stage">
            {vaultKnown === null ? (
              <div className="vault-loading" role="status">
                <div className="spinner" /> Checking your device…
              </div>
            ) : (
              <VaultAccess
                exists={vaultKnown}
                busy={vaultBusy}
                error={vaultError}
                onAccess={accessVault}
              />
            )}
          </div>
        </main>
      </div>
    );
  }
  return (
    <div className="workspace">
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <aside id="workspace-sidebar" className={'sidebar ' + (navOpen ? 'sidebar-open' : '')}>
        <div className="brand">
          <div className="brandmark">
            <ChartNoAxesCombined size={24} strokeWidth={2.2} />
          </div>
          <div>
            <span className="brand-name">
              MoneyMania<span>.</span>
            </span>
            <small>Portfolio tracker</small>
          </div>
          <button
            className="icon-button close-nav"
            aria-label="Close menu"
            onClick={() => setNavOpen(false)}
          >
            <X size={18} />
          </button>
        </div>
        <nav aria-label="Main navigation">
          {navigation.map((group) => (
            <div className="nav-group" key={group.section}>
              <div className="nav-caption">{group.section}</div>
              {group.items.map((id) => {
                const item = pages[id];
                return (
                  <button
                    key={id}
                    className={'nav-item ' + (page === id ? 'active' : '')}
                    onClick={() => go(id)}
                    aria-current={page === id ? 'page' : undefined}
                  >
                    <item.icon size={18} strokeWidth={1.8} />
                    <span>{item.label}</span>
                    {id === 'health' && allQuality > 0 && (
                      <span className="nav-count" aria-label={`${allQuality} issues`}>
                        {allQuality}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="db-status">
            <LockKeyhole size={19} className="db-lock" />
            <div>
              <b>{mode === 'real' ? 'Private vault' : 'Local storage'}</b>
              <small>
                {mode === 'real'
                  ? vaultKey
                    ? 'Encrypted · unlocked'
                    : 'Encrypted · locked'
                  : 'Sample · on this device'}
              </small>
            </div>
            <span className="green-dot" />
          </div>
          <div className="version">
            MoneyMania <span>v0.1.0</span>
          </div>
        </div>
      </aside>
      {navOpen && (
        <button
          className="nav-backdrop"
          aria-label="Close menu"
          onClick={() => setNavOpen(false)}
        />
      )}
      <main id="main-content">
        <header className="topbar">
          <div className="breadcrumb">
            <button
              className="icon-button mobile-menu"
              aria-label="Open navigation"
              aria-expanded={navOpen}
              aria-controls="workspace-sidebar"
              onClick={() => setNavOpen(true)}
            >
              <Menu size={22} />
            </button>
            <b>{pages[page].label}</b>
          </div>
          <div className="header-actions">
            <button
              className="icon-button"
              title="Refresh ledger"
              aria-label="Refresh ledger"
              disabled={busy || loading || vaultLocked}
              onClick={() => setRefresh((x) => x + 1)}
            >
              <RefreshCw size={17} />
            </button>
            <button
              className="icon-button"
              aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
              title="Toggle appearance"
              onClick={() => setDark(!dark)}
            >
              {dark ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <button
              className={'icon-button ' + (privacy ? 'pressed' : '')}
              title="Privacy mode (P)"
              aria-label="Toggle privacy mode"
              aria-pressed={privacy}
              onClick={() => setPrivacy(!privacy)}
            >
              {privacy ? <EyeOff size={19} /> : <Eye size={19} />}
            </button>
            <div className="header-divider" />
            <button
              className="workspace-button"
              aria-label={mode === 'sample' ? 'Sample workspace' : 'Real workspace'}
              disabled={busy || loading || vaultBusy}
              onClick={switchMode}
            >
              <span className={mode === 'sample' ? 'amber-dot' : 'green-dot'} />
              <span className="workspace-label">
                {mode === 'sample' ? 'Sample workspace' : 'Real workspace'}
              </span>
              <span className="workspace-label-compact" aria-hidden="true">
                {mode === 'sample' ? 'Sample' : 'Real'}
              </span>
              <ChevronDown size={15} />
            </button>
            {mode === 'real' && vaultKey && (
              <button
                className="icon-button"
                title="Lock private vault"
                aria-label="Lock vault"
                disabled={busy || loading || vaultBusy}
                onClick={lockVault}
              >
                <Lock size={18} />
              </button>
            )}
          </div>
        </header>
        <div className="content">
          {mode === 'sample' && (
            <div className="sample-banner">
              <span>
                <AlertCircle size={17} /> Read-only sample — fictional holdings. Your real portfolio
                stays encrypted on this device.
              </span>
              <button disabled={busy || loading} onClick={switchMode}>
                Open private vault <ArrowRight size={16} />
              </button>
            </div>
          )}
          <div className="page-heading">
            <div>
              <h1>{page === 'overview' ? 'Your portfolio' : pages[page].label}</h1>
              <p>{pages[page].description}</p>
            </div>
            {!readOnly &&
              (page === 'overview' || page === 'holdings' || page === 'transactions') && (
                <button className="primary add-button" disabled={loading || busy} onClick={add}>
                  <Plus size={19} /> Add transaction
                </button>
              )}
          </div>
          {!vaultLocked && !['imports', 'settings'].includes(page) && (
            <div className="scopebar">
              <div className="scopes">
                <label>
                  <span>
                    <Users size={15} /> Family
                  </span>
                  <select
                    aria-label="Family scope"
                    value={member}
                    onChange={(e) => {
                      setMember(e.target.value);
                      setSelected(null);
                    }}
                  >
                    <option value="all">All family members</option>
                    {state.members.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  <span>
                    <Layers3 size={15} /> Asset class
                  </span>
                  <select
                    aria-label="Asset class"
                    value={bucket}
                    onChange={(e) => {
                      setBucket(e.target.value as Kind | 'all');
                      setSelected(null);
                    }}
                  >
                    <option value="all">All assets</option>
                    {kinds.map((k) => (
                      <option key={k} value={k}>
                        {kindLabel[k]}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <span className="as-of">
                <Clock3 size={15} /> As of{' '}
                {asOf
                  ? new Date(asOf + 'T00:00:00Z').toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                      timeZone: 'UTC',
                    })
                  : '—'}
              </span>
            </div>
          )}
          {error && !form && !selectedHolding && (
            <div className="error" role="alert">
              <AlertCircle size={18} />
              <span>{error}</span>
              <button
                className="icon-button"
                aria-label="Dismiss error"
                onClick={() => setError('')}
              >
                <X size={16} />
              </button>
            </div>
          )}
          {loading ? (
            <div className="loading">
              <div className="spinner" /> Loading ledger…
            </div>
          ) : (
            <>
              {page === 'overview' && (
                <Overview
                  entries={scoped}
                  balances={scopedBalances}
                  quotes={state.quotes}
                  result={result}
                  holdings={holdings}
                  privacy={privacy}
                  dark={dark}
                  name={name}
                  go={go}
                  select={setSelected}
                  add={readOnly ? undefined : add}
                />
              )}
              {page === 'holdings' && (
                <Panel
                  title="Portfolio holdings"
                  description={`${holdings.length} open positions across your selected accounts`}
                >
                  <div className="table-toolbar">
                    <div className="tabs">
                      {['Positions', 'Open lots'].map((t) => (
                        <button
                          key={t}
                          className={t === tab ? 'selected' : ''}
                          onClick={() => setTab(t)}
                        >
                          {t}
                        </button>
                      ))}
                    </div>
                    <div className="search-field">
                      <Search size={17} />
                      <input
                        aria-label="Search holdings"
                        placeholder="Search holdings…"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                      />
                    </div>
                  </div>
                  {tab === 'Positions' ? (
                    <HoldingTable
                      holdings={filtered}
                      privacy={privacy}
                      name={name}
                      onSelect={setSelected}
                      onAdd={readOnly ? undefined : add}
                    />
                  ) : (
                    <div className="table-scroll">
                      <table>
                        <thead>
                          <tr>
                            <th>Holding</th>
                            <th>Owner</th>
                            <th>Acquired</th>
                            <th className="num">Open units</th>
                            <th className="num">Cost basis</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filtered.flatMap((h) =>
                            h.lots.map((l) => (
                              <tr key={l.id}>
                                <td>
                                  <b>{h.name}</b>
                                  <small>{h.account}</small>
                                </td>
                                <td>{name(h.member)}</td>
                                <td>{l.date}</td>
                                <td className="num">{fmtQty(l.units, privacy)}</td>
                                <td className="num">{fmtMoney(l.cost, privacy)}</td>
                              </tr>
                            )),
                          )}
                        </tbody>
                      </table>
                      {!filtered.some((h) => h.lots.length) && (
                        <Empty text="No recorded open lots." />
                      )}
                    </div>
                  )}
                </Panel>
              )}
              {page === 'transactions' && (
                <Panel
                  title="Transaction history"
                  description={`${filteredEvents.length} of ${scoped.length} recorded transactions`}
                  action={
                    <button
                      className="secondary"
                      onClick={() => exportLedger(state, filteredEvents)}
                    >
                      <Download size={16} /> Export CSV
                    </button>
                  }
                >
                  <div className="table-toolbar transaction-toolbar">
                    <div className="search-field">
                      <Search size={17} />
                      <input
                        aria-label="Search transactions"
                        placeholder="Search transactions…"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                      />
                    </div>
                  </div>
                  <EventTable
                    entries={filteredEvents}
                    privacy={privacy}
                    name={name}
                    reverse={
                      readOnly
                        ? undefined
                        : (id) => {
                            if (
                              confirm(
                                'Reverse this transaction? The original entry will remain in the audit ledger.',
                              )
                            )
                              request({ action: 'reverse', id }, 'Transaction reversed').catch(
                                () => {},
                              );
                          }
                    }
                  />
                </Panel>
              )}
              {page === 'allocation' && <Allocation holdings={holdings} privacy={privacy} />}
              {page === 'health' && (
                <>
                  {unknownCosts.length > 0 && (
                    <Panel
                      title="Missing acquisition history"
                      description="Reported statement holdings are valued, but excluded from unrealized profit and loss until acquisition records reconcile."
                    >
                      <HoldingTable
                        holdings={unknownCosts}
                        privacy={privacy}
                        name={name}
                        onSelect={setSelected}
                      />
                    </Panel>
                  )}
                  <Panel
                    title="Missing valuations"
                    description="Excluded from market value and unrealized gain totals."
                  >
                    {missing.length ? (
                      <HoldingTable
                        holdings={missing}
                        privacy={privacy}
                        name={name}
                        onSelect={setSelected}
                        onAdd={readOnly ? undefined : add}
                      />
                    ) : (
                      <Health
                        good
                        title="All holdings have a valuation"
                        description="Every open position is priced or has a recorded balance."
                      />
                    )}
                  </Panel>
                  <Panel
                    title="Stale quotes"
                    description="Recorded prices more than seven days old. Quote updates are manual."
                  >
                    {stale.length ? (
                      <HoldingTable
                        holdings={stale}
                        privacy={privacy}
                        name={name}
                        onSelect={setSelected}
                        onAdd={readOnly ? undefined : add}
                      />
                    ) : (
                      <Health
                        good
                        title="No stale quotes"
                        description="No dated prices older than seven days."
                      />
                    )}
                  </Panel>
                  <Panel
                    title="Incomplete disposals"
                    description="Unmatched disposal units are excluded from realized gains."
                  >
                    {result.issues.length ? (
                      <div className="table-scroll">
                        <table>
                          <thead>
                            <tr>
                              <th>Asset</th>
                              <th>Owner</th>
                              <th>Unmatched units</th>
                              <th>Issue</th>
                            </tr>
                          </thead>
                          <tbody>
                            {result.issues.map((i, j) => (
                              <tr key={j}>
                                <td>{i.name}</td>
                                <td>{name(i.member)}</td>
                                <td>{fmtQty(i.units, privacy)}</td>
                                <td>{i.reason}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <Health
                        good
                        title="No unmatched disposals"
                        description="Recorded acquisitions cover all recorded disposal units."
                      />
                    )}
                  </Panel>
                </>
              )}
              {page === 'imports' &&
                (readOnly ? (
                  <Panel
                    title="Import statements into your private vault"
                    description="CAS PDFs, broker tradebooks and depository exports stay on this device."
                    action={
                      <button className="primary" disabled={busy || loading} onClick={switchMode}>
                        Open private vault <ArrowRight size={16} />
                      </button>
                    }
                  >
                    <Empty text="The sample portfolio is read-only. Unlock or create your private vault to import your own investments." />
                  </Panel>
                ) : (
                  <Imports
                    key={mode}
                    maxBytes={8_000_000}
                    state={state}
                    privacy={privacy}
                    request={request}
                    busy={busy}
                    onMember={() => setForm('member')}
                  />
                ))}
              {page === 'reconcile' && (
                <Reconcile
                  state={state}
                  member={member}
                  bucket={bucket}
                  privacy={privacy}
                  name={name}
                  onAdd={readOnly ? undefined : addBalance}
                />
              )}
              {page === 'tax' && <Tax result={result} privacy={privacy} name={name} />}
              {page === 'settings' && (
                <SettingsPage
                  request={request}
                  busy={busy}
                  state={state}
                  mode={mode}
                  privacy={privacy}
                  onMember={readOnly ? undefined : () => setForm('member')}
                  onOpenVault={readOnly ? switchMode : undefined}
                />
              )}
            </>
          )}
        </div>
        <footer>
          <span>MoneyMania · On-device portfolio</span>
          <span>
            {mode === 'sample' ? 'Sample data' : 'Private local ledger'} · {state.members.length}{' '}
            member
            {state.members.length === 1 ? '' : 's'}
          </span>
        </footer>
      </main>
      {selectedHolding && (
        <HoldingDrawer
          key={selectedHolding.key}
          holding={selectedHolding}
          privacy={privacy}
          name={name}
          request={request}
          busy={busy}
          readOnly={readOnly}
          close={closeHolding}
        />
      )}
      {form && !readOnly && (
        <EntryDialog
          key={form}
          form={form}
          state={state}
          mode={mode}
          member={member}
          request={request}
          busy={busy}
          close={closeForm}
        />
      )}
      {toast && (
        <div className="toast" role="status">
          <CheckCircle2 size={19} />
          {toast}
          <button
            aria-label="Dismiss notification"
            className="icon-button"
            onClick={() => setToast('')}
          >
            <X size={16} />
          </button>
        </div>
      )}
    </div>
  );
}
