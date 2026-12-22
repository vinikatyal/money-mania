'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  LayoutDashboard,
  Wallet,
  ChartPie,
  ShieldCheck,
  ArrowDownToLine,
  GitCompareArrows,
  ReceiptText,
  Settings,
  Plus,
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
  Sun,
  Moon,
  Menu,
  X,
  Database,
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
  LogOut,
} from 'lucide-react';
import { type Snapshot, type Kind, type Mode, kinds, kindLabel, today } from '../lib/model';
import { replay } from '../lib/ledger';
import { Panel, Empty, Health, HoldingTable, EventTable, fmtMoney, fmtQty } from './components/ui';
import { Overview, Allocation } from './components/overview';
import { Imports, Reconcile, Tax, SettingsPage, exportLedger } from './components/operations';
import { EntryDialog, HoldingDrawer, type FormMode } from './components/dialogs';
const navigation = [
  {
    section: 'PORTFOLIO',
    items: [
      { name: 'Overview', icon: LayoutDashboard },
      { name: 'Holdings', icon: Wallet },
      { name: 'Allocation', icon: ChartPie },
      { name: 'Data quality', icon: ShieldCheck },
    ],
  },
  {
    section: 'OPERATIONS',
    items: [
      { name: 'Imports', icon: ArrowDownToLine },
      { name: 'Reconcile', icon: GitCompareArrows },
    ],
  },
  {
    section: 'TAX & SYSTEM',
    items: [
      { name: 'Tax & income', icon: ReceiptText },
      { name: 'Settings', icon: Settings },
    ],
  },
];
const descriptions: Record<string, string> = {
  Overview: 'Track your household’s investments and portfolio value.',
  Holdings: 'Review your positions, acquisition lots and transactions.',
  Allocation: 'Understand where your portfolio value is concentrated.',
  'Data quality': 'Review missing valuations and incomplete transaction history.',
  Imports: 'Import CAS PDFs, broker tradebooks and depository statements.',
  Reconcile: 'Compare recorded holdings with statement balances.',
  'Tax & income': 'Review realized FIFO gains and recorded income by financial year.',
  Settings: 'Manage family members and portfolio data.',
};
const hosted = process.env.NEXT_PUBLIC_MONEYMANIA_HOSTED_DEMO === '1';
const cloudEnabled = process.env.NEXT_PUBLIC_MONEYMANIA_CLOUD === '1';
const hostedDemo = hosted && !cloudEnabled;
type CloudUser = { id: string; email: string };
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
    [page, setPage] = useState('Overview'),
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
    [cloudUser, setCloudUser] = useState<CloudUser | null>(null),
    [authReady, setAuthReady] = useState(!cloudEnabled),
    [authError, setAuthError] = useState(''),
    [authBusy, setAuthBusy] = useState(false);
  const cloudLocked = cloudEnabled && mode === 'real' && !cloudUser;
  const readOnly = (hosted && mode === 'sample') || cloudLocked;
  useEffect(() => {
    if (!cloudEnabled) return;
    const controller = new AbortController();
    fetch('/api/session', { signal: controller.signal, cache: 'no-store' })
      .then(async (r) => {
        const data = await r.json();
        if (!r.ok) throw Error(data.error || 'Unable to check your session.');
        if (!controller.signal.aborted) setCloudUser(data.user);
      })
      .catch((e) => {
        if (!controller.signal.aborted) setAuthError(e.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setAuthReady(true);
      });
    return () => controller.abort();
  }, []);
  useEffect(() => {
    setMode(!hostedDemo && readPreference('chavanni-mode') === 'real' ? 'real' : 'sample');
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
    if (!ready || (mode === 'real' && !authReady)) return;
    const controller = new AbortController();
    setLoading(true);
    setState(initial);
    setError('');
    setSelected(null);
    setMember('all');
    setBucket('all');
    setForm(null);
    setSearch('');
    setAsOf(today());
    if (!hostedDemo) writePreference('chavanni-mode', mode);
    if (cloudLocked) {
      setLoading(false);
      return;
    }
    fetch(`/api/ledger?mode=${mode}`, { signal: controller.signal, cache: 'no-store' })
      .then(async (r) => {
        const body = await r.json();
        if (r.status === 401 && cloudEnabled && mode === 'real' && !controller.signal.aborted) {
          setCloudUser(null);
          setAuthError('Your session expired. Sign in again.');
          return;
        }
        if (!r.ok) throw Error(body.error || 'Unable to load ledger');
        if (!controller.signal.aborted) setState(body);
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(e.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [mode, refresh, ready, authReady, cloudLocked, cloudUser?.id]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(''), 4200);
    return () => clearTimeout(timer);
  }, [toast]);
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (
        e.key.toLowerCase() === 'p' &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey &&
        !(
          e.target instanceof HTMLElement &&
          ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)
        )
      )
        setPrivacy((v) => !v);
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
  const result = useMemo(
    () => replay(scoped, state.quotes, asOf ?? ''),
    [scoped, state.quotes, asOf],
  );
  const holdings = useMemo(
      () => [...result.holdings].sort((a, b) => (b.value ?? 0) - (a.value ?? 0)),
      [result.holdings],
    ),
    missing = holdings.filter((h) => h.price === null),
    stale = holdings.filter(
      (h) => h.priceDate && asOf && Date.parse(asOf) - Date.parse(h.priceDate) > 7 * 86400000,
    ),
    selectedHolding = holdings.find((h) => h.key === selected);
  const allQuality = missing.length + stale.length + result.issues.length;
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
    if (readOnly) throw Error('This workspace is read-only.');
    setBusy(true);
    setError('');
    try {
      const r = await fetch(`/api/ledger?mode=${mode}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await r.json();
      if (r.status === 401 && cloudEnabled && mode === 'real') {
        setState(initial);
        setCloudUser(null);
        setForm(null);
        setSelected(null);
        setAuthError('Your session expired. Sign in again.');
      }
      if (!r.ok) throw Error(data.error || 'Request failed.');
      if (data.members) setState(data);
      if (success) setToast(success);
      return data;
    } catch (e) {
      setError((e as Error).message);
      throw e;
    } finally {
      setBusy(false);
    }
  }
  function go(next: string) {
    if (readOnly && ['Imports', 'Reconcile', 'Settings'].includes(next)) return;
    setPage(next);
    setSearch('');
    setNavOpen(false);
    setSelected(null);
    setError('');
  }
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
  function switchMode() {
    if (hostedDemo || busy || loading || authBusy) return;
    setState(initial);
    setLoading(true);
    setMode(mode === 'sample' ? 'real' : 'sample');
    setToast('');
    go('Overview');
  }
  async function login(email: string, password: string) {
    setAuthBusy(true);
    setAuthError('');
    try {
      const response = await fetch('/api/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'login', email, password }),
      });
      const data = await response.json();
      if (!response.ok || !data.user) throw Error(data.error || 'Sign-in failed.');
      setLoading(true);
      setCloudUser(data.user);
      go('Overview');
    } catch (e) {
      setAuthError((e as Error).message);
    } finally {
      setAuthBusy(false);
    }
  }
  async function logout() {
    setAuthBusy(true);
    setAuthError('');
    try {
      const r = await fetch('/api/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'logout' }),
      });
      if (!r.ok) throw Error('Unable to sign out. Try again.');
      setState(initial);
      setCloudUser(null);
      setSelected(null);
      setForm(null);
      setToast('');
      go('Overview');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setAuthBusy(false);
    }
  }
  return (
    <div className="workspace">
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <aside className={'sidebar ' + (navOpen ? 'sidebar-open' : '')}>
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
          {navigation
            .map((group) => ({
              ...group,
              items: group.items.filter(
                (n) => !readOnly || !['Imports', 'Reconcile', 'Settings'].includes(n.name),
              ),
            }))
            .filter((group) => group.items.length)
            .map((group) => (
              <div className="nav-group" key={group.section}>
                <div className="nav-caption">{group.section}</div>
                {group.items.map((n) => (
                  <button
                    key={n.name}
                    className={'nav-item ' + (page === n.name ? 'active' : '')}
                    onClick={() => go(n.name)}
                    aria-current={page === n.name ? 'page' : undefined}
                  >
                    <n.icon size={19} strokeWidth={1.8} />
                    <span>{n.name}</span>
                    {n.name === 'Data quality' && allQuality > 0 && (
                      <span className="nav-count">{allQuality}</span>
                    )}
                  </button>
                ))}
              </div>
            ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="db-status">
            <LockKeyhole size={19} className="db-lock" />
            <div>
              <b>
                {cloudEnabled && mode === 'real'
                  ? 'Cloud workspace'
                  : hosted
                    ? 'Hosted demo'
                    : 'Local database'}
              </b>
              <small>
                {cloudEnabled && mode === 'real'
                  ? cloudUser
                    ? 'Supabase · private ledger'
                    : 'Sign in required'
                  : hosted
                    ? 'Fictional sample data'
                    : 'SQLite · on this device'}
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
              onClick={() => setNavOpen(true)}
            >
              <Menu size={22} />
            </button>
            <span className="breadcrumb-root">Workspace</span>
            <ChevronRight size={15} className="breadcrumb-root" />
            <b>{page}</b>
          </div>
          <div className="header-actions">
            <button
              className="icon-button"
              title="Refresh ledger"
              aria-label="Refresh ledger"
              disabled={busy || loading || cloudLocked}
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
              disabled={hostedDemo || busy || loading || authBusy}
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
            {cloudEnabled && cloudUser && (
              <button
                className="icon-button"
                title="Sign out of cloud workspace"
                aria-label="Sign out"
                disabled={busy || loading || authBusy}
                onClick={logout}
              >
                <LogOut size={18} />
              </button>
            )}
          </div>
        </header>
        <div className="content">
          {mode === 'sample' && (
            <div className="sample-banner">
              <span>
                <AlertCircle size={17} />{' '}
                {hostedDemo
                  ? 'Read-only hosted demo — fictional holdings only. Configure Supabase to use a real workspace online.'
                  : hosted
                    ? 'Read-only sample workspace — sign in to manage your real portfolio.'
                    : 'Sample workspace — fictional holdings. Your real portfolio is separate.'}
              </span>
              {!hostedDemo && (
                <button disabled={busy || loading} onClick={switchMode}>
                  Switch to real portfolio <ArrowRight size={16} />
                </button>
              )}
            </div>
          )}
          <div className="page-heading">
            <div>
              <h1>{page === 'Overview' ? 'Portfolio overview' : page}</h1>
              <p>{descriptions[page]}</p>
            </div>
            {!readOnly && (
              <button className="primary add-button" disabled={loading || busy} onClick={add}>
                <Plus size={19} /> Add transaction
              </button>
            )}
          </div>
          {!cloudLocked && !['Imports', 'Settings'].includes(page) && (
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
          {cloudLocked && authReady ? (
            <div className="cloud-signin">
              <Panel
                title="Sign in to your real workspace"
                description="Your portfolio and statements are stored in your private Supabase workspace."
              >
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const form = new FormData(e.currentTarget);
                    void login(String(form.get('email')), String(form.get('password')));
                  }}
                >
                  <label className="field">
                    <span>Email</span>
                    <input
                      name="email"
                      type="email"
                      autoComplete="username"
                      required
                      disabled={authBusy}
                    />
                  </label>
                  <label className="field">
                    <span>Password</span>
                    <input
                      name="password"
                      type="password"
                      autoComplete="current-password"
                      required
                      disabled={authBusy}
                    />
                  </label>
                  {authError && (
                    <div className="error" role="alert">
                      {authError}
                    </div>
                  )}
                  <button className="primary" type="submit" disabled={authBusy}>
                    {authBusy ? 'Signing in…' : 'Sign in'}
                  </button>
                  <p className="footnote">
                    Use the account created for you in Supabase Authentication. Your sample
                    workspace stays separate.
                  </p>
                </form>
              </Panel>
            </div>
          ) : loading || (mode === 'real' && !authReady) ? (
            <div className="loading">
              <div className="spinner" /> Loading ledger…
            </div>
          ) : (
            <>
              {page === 'Overview' && (
                <Overview
                  entries={scoped}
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
              {page === 'Holdings' && (
                <Panel
                  title="Investment ledger"
                  description={`${holdings.length} open positions · ${scoped.length} active transactions`}
                  action={
                    <button className="secondary" onClick={() => exportLedger(state, scoped)}>
                      <Download size={16} /> Export CSV
                    </button>
                  }
                >
                  <div className="table-toolbar">
                    <div className="tabs">
                      {['Positions', 'Open lots', 'Ledger events'].map((t) => (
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
                  ) : tab === 'Ledger events' ? (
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
                      {!filtered.length && <Empty text="No open lots." />}
                    </div>
                  )}
                </Panel>
              )}
              {page === 'Allocation' && <Allocation holdings={holdings} privacy={privacy} />}
              {page === 'Data quality' && (
                <>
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
              {page === 'Imports' && (
                <Imports
                  key={mode}
                  maxBytes={hosted ? 3_000_000 : 8_000_000}
                  state={state}
                  privacy={privacy}
                  request={request}
                  busy={busy}
                  onMember={() => setForm('member')}
                />
              )}
              {page === 'Reconcile' && (
                <Reconcile
                  state={state}
                  member={member}
                  bucket={bucket}
                  privacy={privacy}
                  name={name}
                  onAdd={addBalance}
                />
              )}
              {page === 'Tax & income' && <Tax result={result} privacy={privacy} name={name} />}
              {page === 'Settings' && (
                <SettingsPage
                  cloud={cloudEnabled && mode === 'real'}
                  state={state}
                  mode={mode}
                  privacy={privacy}
                  onMember={() => setForm('member')}
                />
              )}
            </>
          )}
        </div>
        <footer>
          <span>MoneyMania · Portfolio workbench</span>
          <span>
            {mode === 'sample' ? 'Sample data' : cloudEnabled ? 'Cloud ledger' : 'Real ledger'} ·{' '}
            {state.members.length} member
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
