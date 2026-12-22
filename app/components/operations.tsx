'use client';
import { useState, type ChangeEvent } from 'react';
import {
  FileUp,
  Download,
  Plus,
  Database,
  ShieldCheck,
  Wallet,
  ArrowRight,
  Info,
  FileText,
} from 'lucide-react';
import {
  type Snapshot,
  type Draft,
  type Entry,
  type Mode,
  type Kind,
  today,
  keyOf,
  kindLabel,
} from '../../lib/model';
import { replay } from '../../lib/ledger';
import { csvString } from '../../lib/csv';
import type { Statement } from '../../lib/statements';
import { exportVault } from '../../lib/browser-store';
import {
  Panel,
  Empty,
  Field,
  Status,
  Metric,
  download,
  fmtMoney,
  fmtQty,
  sum,
  EventTable,
} from './ui';
export type RequestAction = (body: Record<string, unknown>, success?: string) => Promise<any>;
export function exportLedger(state: Snapshot, entries = state.entries) {
  download(
    'moneymania-ledger.csv',
    csvString([
      [
        'account',
        'pan',
        'kind',
        'isin',
        'ticker',
        'name',
        'event_type',
        'trade_date',
        'quantity',
        'price',
        'amount',
        'fees',
      ],
      ...entries.map((e) => [
        e.account,
        state.members.find((m) => m.id === e.member)?.pan || '',
        e.kind,
        '',
        e.symbol,
        e.name,
        e.type,
        e.date,
        e.quantity,
        e.price,
        e.amount,
        e.fees,
      ]),
    ]),
  );
}
export function Imports({
  state,
  privacy,
  request,
  busy,
  onMember,
  maxBytes = 8_000_000,
}: {
  maxBytes?: number;
  state: Snapshot;
  privacy: boolean;
  request: RequestAction;
  busy: boolean;
  onMember: () => void;
}) {
  const [file, setFile] = useState<{ name: string; data: Uint8Array } | null>(null),
    [person, setPerson] = useState(state.members[0]?.id || ''),
    [statement, setStatement] = useState<Statement | null>(null),
    [fileError, setFileError] = useState(''),
    [password, setPassword] = useState(''),
    [account, setAccount] = useState(''),
    [ack, setAck] = useState(false),
    [reading, setReading] = useState(false);
  const preview = statement?.rows || [];
  const effective = person || state.members[0]?.id || '';
  const counts = {
    new: preview.filter((p) => p.status === 'new').length,
    duplicate: preview.filter((p) => p.status === 'duplicate').length,
    invalid: preview.filter((p) => p.status === 'invalid').length,
    skipped: preview.filter((p) => p.status === 'skipped').length,
  };
  function resetPreview() {
    setStatement(null);
    setAck(false);
  }
  async function load(item: File | undefined) {
    if (!item) return;
    setFileError('');
    resetPreview();
    setFile(null);
    setPassword('');
    setReading(true);
    if (item.size > maxBytes || !/\.(pdf|xlsx|csv|txt|dpc9)$/i.test(item.name)) {
      setFileError(`Choose a PDF, XLSX, CSV, TXT or DPC9 file up to ${maxBytes / 1_000_000} MB.`);
      setReading(false);
      return;
    }
    try {
      const bytes = new Uint8Array(await item.arrayBuffer());
      setFile({ name: item.name, data: bytes });
    } catch {
      setFileError('Could not read this file.');
    } finally {
      setReading(false);
    }
  }
  async function loadFile(e: ChangeEvent<HTMLInputElement>) {
    const item = e.target.files?.[0];
    e.target.value = '';
    await load(item);
  }
  const body = (action: string) => ({
    action,
    file: file!.data,
    filename: file!.name,
    member: effective,
    password,
    account,
    acknowledgeSkipped: ack,
  });
  return (
    <>
      <Panel
        title="Import transactions"
        description="CAS PDFs, broker tradebooks and depository statements · processed locally"
      >
        <div
          className="upload-zone"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            if (!busy && !reading) void load(e.dataTransfer.files[0]);
          }}
        >
          <div className="upload-icon">
            <FileUp size={30} />
          </div>
          <strong>{reading ? 'Reading statement…' : file?.name || 'Drop in your statement'}</strong>
          <span>PDF, XLSX, CSV, TXT or DPC9 · up to {maxBytes / 1_000_000} MB</span>
          <label className="secondary upload-label">
            Select statement
            <input
              type="file"
              accept=".pdf,.xlsx,.csv,.txt,.dpc9"
              onChange={loadFile}
              disabled={busy || reading}
            />
          </label>
          <button
            className="text-button"
            onClick={() =>
              download(
                'moneymania-template.csv',
                'account,pan,kind,isin,ticker,name,event_type,trade_date,quantity,price,amount,fees\nZerodha,,equity,,HDFCBANK,HDFC Bank,BUY,2025-01-01,10,1500,15000,0\n',
              )
            }
          >
            <Download size={15} /> Download CSV template
          </button>
        </div>
        {fileError && <div className="error">{fileError}</div>}
        <div className="inline-form">
          <Field label="Default family member">
            <select
              value={effective}
              disabled={busy}
              onChange={(e) => {
                setPerson(e.target.value);
                resetPreview();
              }}
            >
              <option value="">Select member</option>
              {state.members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </Field>
          {file?.name.toLowerCase().endsWith('.pdf') && (
            <Field label="PDF password (if protected)">
              <input
                type="password"
                autoComplete="off"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  resetPreview();
                }}
                placeholder="Statement password"
                disabled={busy}
              />
            </Field>
          )}
          <Field label="Account override (single account only)">
            <input
              value={account}
              placeholder="Use detected account"
              onChange={(e) => {
                setAccount(e.target.value);
                resetPreview();
              }}
              disabled={busy}
            />
          </Field>
          {!state.members.length && (
            <button className="secondary" onClick={onMember}>
              <Plus size={15} /> Add member
            </button>
          )}
          <button
            className="primary"
            disabled={!file || !effective || busy || reading}
            onClick={async () => {
              try {
                const d = await request(body('previewStatement'));
                setStatement(d);
                setAck(false);
              } catch {
                resetPreview();
              }
            }}
          >
            Preview import <ArrowRight size={16} />
          </button>
        </div>
        {preview.length > 0 && (
          <>
            <div className="statement-result">
              <strong>{statement?.format}</strong>
              {statement?.warnings.map((w) => (
                <p key={w} className="muted">
                  {w}
                </p>
              ))}
            </div>
            <div className="preview-stats">
              <Status text={`${counts.new} new`} tone="good" />
              <Status text={`${counts.duplicate} duplicates`} />
              <Status
                text={`${counts.invalid} invalid`}
                tone={counts.invalid ? 'warn' : 'neutral'}
              />
              {!!counts.skipped && <Status text={`${counts.skipped} skipped`} tone="warn" />}
            </div>
            <div className="table-scroll preview-table">
              <table>
                <thead>
                  <tr>
                    <th>Row</th>
                    <th>Status</th>
                    <th>Holding</th>
                    <th className="num">Amount / units</th>
                    <th>Details</th>
                  </tr>
                </thead>
                <tbody>
                  {preview.map((p, index) => (
                    <tr key={index}>
                      <td>{p.row}</td>
                      <td>
                        <Status
                          text={p.status}
                          tone={
                            p.status === 'new'
                              ? 'good'
                              : p.status === 'invalid' || p.status === 'skipped'
                                ? 'warn'
                                : 'neutral'
                          }
                        />
                      </td>
                      <td>
                        {p.draft?.name || p.label || '—'}
                        {(p.draft || p.balance) && (
                          <small>
                            {
                              state.members.find((m) => m.id === (p.draft || p.balance)?.member)
                                ?.name
                            }{' '}
                            · {(p.draft || p.balance)?.account}
                          </small>
                        )}
                      </td>
                      <td className="num">
                        {p.balance
                          ? `${privacy ? '••••' : fmtQty(p.balance.units, false)} units`
                          : fmtMoney(p.draft?.amount ?? null, privacy)}
                      </td>
                      <td>
                        {p.error || p.draft?.type}
                        {(p.draft || p.balance) && (
                          <small>
                            {(p.draft || p.balance)?.date}
                            {p.draft && ` · ${fmtQty(p.draft.quantity, privacy)} units`}
                          </small>
                        )}
                        {p.quote && (
                          <small>Reported price {fmtMoney(p.quote.price, privacy)}</small>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!!counts.skipped && (
              <label className="statement-ack">
                <input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} /> I
                understand the skipped rows will not be added to the ledger.
              </label>
            )}
            <div className="panel-actions">
              <button
                className="primary"
                disabled={busy || !!counts.invalid || !counts.new || (!!counts.skipped && !ack)}
                onClick={async () => {
                  try {
                    await request(body('importStatement'), 'Statement imported');
                    setFile(null);
                    setPassword('');
                    resetPreview();
                  } catch {}
                }}
              >
                Commit {counts.new} new rows
              </button>
            </div>
          </>
        )}
      </Panel>
      <Panel
        title="Import history"
        description="Undo an import batch while retaining the ledger audit trail."
      >
        {state.batches.length ? (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>File</th>
                  <th>Imported</th>
                  <th>Rows</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {state.batches.map((b) => (
                  <tr key={b.id}>
                    <td>
                      <FileText size={15} className="inline-icon" />
                      {b.filename}
                    </td>
                    <td>{b.created.slice(0, 10)}</td>
                    <td>{b.count}</td>
                    <td>
                      <Status
                        text={b.undone ? 'Reversed' : 'Committed'}
                        tone={b.undone ? 'neutral' : 'good'}
                      />
                    </td>
                    <td>
                      <button
                        className="text-button"
                        disabled={!!b.undone || busy}
                        onClick={() => {
                          if (
                            confirm(
                              'Reverse this import? The original entries will remain in the audit ledger.',
                            )
                          )
                            request({ action: 'undo', id: b.id }, 'Import reversed').catch(
                              () => {},
                            );
                        }}
                      >
                        Undo
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty text="No imported statements yet." />
        )}
      </Panel>
      <div className="notice">
        <Info size={17} /> Supported: detailed and summary mutual fund CAS, supported text-based
        demat CAS, Zerodha CSV/XLSX, CDSL UDiFF and DPC9, and universal CSV. Passwords are used only
        to open the selected PDF and are not saved. Holdings-only files do not create purchases.
      </div>
    </>
  );
}
export function Reconcile({
  state,
  member,
  bucket,
  privacy,
  name,
  onAdd,
}: {
  state: Snapshot;
  member: string;
  bucket: Kind | 'all';
  privacy: boolean;
  name: (id: string) => string;
  onAdd?: () => void;
}) {
  const balances = state.balances.filter(
    (b) => (member === 'all' || b.member === member) && (bucket === 'all' || b.kind === bucket),
  );
  return (
    <Panel
      title="Statement reconciliation"
      description="Compare declared account units with the active ledger on that statement date."
      action={
        onAdd ? (
          <button className="secondary" onClick={onAdd}>
            <Plus size={16} /> Add balance
          </button>
        ) : undefined
      }
    >
      {balances.length ? (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Asset / account</th>
                <th>Statement date</th>
                <th className="num">Statement units</th>
                <th className="num">Ledger units</th>
                <th className="num">Difference</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {balances.map((b) => {
                const result = replay(state.entries, state.quotes, b.date),
                  units = result.holdings.find((h) => h.key === keyOf(b))?.units ?? 0,
                  uncertain = result.issues.some((i) =>
                    state.entries.some((e) => e.id === i.entry && keyOf(e) === keyOf(b)),
                  ),
                  match = Math.abs(units - b.units) < 1e-6;
                return (
                  <tr key={b.id}>
                    <td>
                      <b>{b.name || (b.kind === 'sgb' ? 'Sovereign Gold Bond' : b.symbol)}</b>
                      {b.name || b.kind === 'sgb' ? <small>{b.symbol}</small> : null}
                      <small>
                        {b.account} · {name(b.member)}
                      </small>
                    </td>
                    <td>{b.date}</td>
                    <td className="num">{fmtQty(b.units, privacy)}</td>
                    <td className="num">{uncertain ? '—' : fmtQty(units, privacy)}</td>
                    <td className="num">{uncertain ? '—' : fmtQty(units - b.units, privacy)}</td>
                    <td>
                      <Status
                        text={uncertain ? 'Incomplete ledger' : match ? 'Match' : 'Mismatch'}
                        tone={match && !uncertain ? 'good' : 'warn'}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty
          text="No statement balances checked yet."
          action={
            onAdd ? (
              <button className="secondary" onClick={onAdd}>
                Add first balance
              </button>
            ) : undefined
          }
        />
      )}
    </Panel>
  );
}
export function Tax({
  result,
  privacy,
  name,
}: {
  result: ReturnType<typeof replay>;
  privacy: boolean;
  name: (id: string) => string;
}) {
  const now = today(),
    year = Number(now.slice(0, 4)) - (Number(now.slice(5, 7)) < 4 ? 1 : 0),
    [fy, setFY] = useState(year),
    gains = result.gains.filter((g) => g.date >= `${fy}-04-01` && g.date < `${fy + 1}-04-01`),
    income = result.income.filter((e) => e.date >= `${fy}-04-01` && e.date < `${fy + 1}-04-01`),
    taxTotal = sum(gains.map((g) => g.gain));
  return (
    <>
      <div className="inline-form standalone">
        <Field label="Financial year">
          <select value={fy} onChange={(e) => setFY(Number(e.target.value))}>
            {Array.from({ length: 12 }, (_, i) => year - i).map((y) => (
              <option key={y} value={y}>
                FY {y}–{String(y + 1).slice(2)}
              </option>
            ))}
          </select>
        </Field>
        <button
          className="secondary"
          onClick={() =>
            download(
              `realized-gains-fy-${fy}.csv`,
              csvString([
                [
                  'Asset',
                  'Member',
                  'Acquired',
                  'Sold',
                  'Units',
                  'Proceeds',
                  'Cost',
                  'Gain',
                  'Days held',
                ],
                ...gains.map((g) => [
                  g.name,
                  name(g.member),
                  g.acquired,
                  g.date,
                  g.units,
                  g.proceeds,
                  g.cost,
                  g.gain,
                  g.days,
                ]),
              ]),
            )
          }
        >
          <Download size={16} /> Export gains
        </button>
      </div>
      <div className="metrics three">
        <Metric
          label="Matched sale proceeds"
          value={fmtMoney(sum(gains.map((g) => g.proceeds)), privacy)}
        />
        <Metric
          label="Realized gain / loss"
          value={fmtMoney(taxTotal, privacy)}
          tone={taxTotal >= 0 ? 'positive' : 'negative'}
        />
        <Metric
          label="Dividends & interest"
          value={fmtMoney(sum(income.map((e) => e.amount)), privacy)}
        />
      </div>
      <Panel
        title="Realized FIFO lots"
        description="Matched acquisition and disposal records during the selected financial year."
      >
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Asset</th>
                <th>Acquired</th>
                <th>Sold</th>
                <th>Days held</th>
                <th className="num">Proceeds</th>
                <th className="num">Cost basis</th>
                <th className="num">Gain</th>
              </tr>
            </thead>
            <tbody>
              {gains.map((g, i) => (
                <tr key={i}>
                  <td>
                    <b>{g.name}</b>
                    <small>
                      {name(g.member)} · {kindLabel[g.kind]}
                    </small>
                  </td>
                  <td>{g.acquired}</td>
                  <td>{g.date}</td>
                  <td>{g.days}</td>
                  <td className="num">{fmtMoney(g.proceeds, privacy)}</td>
                  <td className="num">{fmtMoney(g.cost, privacy)}</td>
                  <td className={'num ' + (g.gain >= 0 ? 'positive' : 'negative')}>
                    {fmtMoney(g.gain, privacy)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!gains.length && <Empty text="No matched disposals in this financial year." />}
        </div>
      </Panel>
      <Panel
        title="Recorded income"
        description="Dividends and interest credited in the selected financial year."
      >
        <EventTable entries={income} privacy={privacy} name={name} />
      </Panel>
      <div className="notice">
        <Info size={17} /> Ledger report only, not a tax calculation or filing-ready Schedule 112A.
        Tax rates, exemptions, grandfathering and corporate-action adjustments are not yet ported.
      </div>
    </>
  );
}
export function SettingsPage({
  state,
  mode,
  privacy,
  onMember,
  onOpenVault,
  request,
  busy,
}: {
  state: Snapshot;
  request: RequestAction;
  busy: boolean;
  mode: Mode;
  privacy: boolean;
  onMember?: () => void;
  onOpenVault?: () => void;
}) {
  const [backupError, setBackupError] = useState('');
  return (
    <>
      <Panel
        title="Family members"
        description="Separate transaction ownership by PAN. PANs are masked in this interface."
        action={
          onMember ? (
            <button className="secondary" onClick={onMember}>
              <Plus size={16} /> Add member
            </button>
          ) : onOpenVault ? (
            <button className="secondary" onClick={onOpenVault}>
              Open private vault <ArrowRight size={16} />
            </button>
          ) : undefined
        }
      >
        {state.members.length ? (
          <div className="member-list">
            {state.members.map((m) => (
              <div key={m.id}>
                <span className="avatar">{m.name[0].toUpperCase()}</span>
                <div>
                  <b>{m.name}</b>
                  <small>{privacy ? '••••••••••' : '••••••' + m.pan.slice(-4)}</small>
                </div>
                <Status text="Active" tone="good" />
              </div>
            ))}
          </div>
        ) : (
          <Empty
            text="Add a family member before recording transactions."
            action={
              onMember ? (
                <button className="secondary" onClick={onMember}>
                  Add member
                </button>
              ) : undefined
            }
          />
        )}
      </Panel>
      <Panel
        title="Local data"
        description="Your workspaces stay in this browser. Back them up before clearing site data."
      >
        {mode === 'real' && (
          <>
            <div className="setting-row">
              <ShieldCheck size={23} />
              <div>
                <b>Encrypted backup</b>
                <p>
                  Download the complete vault, including transaction history, reversals, balances
                  and quotes. Restore it in another browser with your vault password.
                </p>
              </div>
              <button
                className="secondary"
                disabled={busy}
                onClick={async () => {
                  setBackupError('');
                  try {
                    download(
                      'moneymania-vault.json',
                      JSON.stringify(await exportVault()),
                      'application/json',
                    );
                  } catch (e) {
                    setBackupError((e as Error).message);
                  }
                }}
              >
                <Download size={16} /> Back up vault
              </button>
            </div>
            {!state.members.length && (
              <>
                <div className="setting-row">
                  <FileUp size={23} />
                  <div>
                    <b>Import existing ledger backup</b>
                    <p>
                      Import a full version-1 ledger JSON from the previous local SQLite app. The
                      file is encrypted immediately and never uploaded.
                    </p>
                  </div>
                  <label className="secondary upload-label">
                    Import JSON
                    <input
                      type="file"
                      accept=".json,application/json"
                      disabled={busy}
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (!file) return;
                        setBackupError('');
                        try {
                          if (file.size > 50_000_000) throw Error('Backup is too large.');
                          await request(
                            { action: 'restoreLegacy', backup: JSON.parse(await file.text()) },
                            'Ledger imported into private vault',
                          );
                        } catch (e) {
                          setBackupError((e as Error).message);
                        }
                      }}
                    />
                  </label>
                </div>
              </>
            )}
            {backupError && (
              <div className="error" role="alert">
                {backupError}
              </div>
            )}
          </>
        )}
        <div className="setting-row">
          <Database size={23} />
          <div>
            <b>JSON snapshot</b>
            <p>
              Active ledger, members, prices and balances. Includes full PANs; store securely. Not a
              database restore file.
            </p>
          </div>
          <button
            className="secondary"
            onClick={() =>
              download(
                `moneymania-${mode}-snapshot.json`,
                JSON.stringify(state, null, 2),
                'application/json',
              )
            }
          >
            <Download size={16} /> Export JSON
          </button>
        </div>
        <div className="setting-row">
          <Wallet size={23} />
          <div>
            <b>Ledger CSV</b>
            <p>Export active transactions in universal Chavanni format, including owner PANs.</p>
          </div>
          <button className="secondary" onClick={() => exportLedger(state)}>
            <Download size={16} /> Export CSV
          </button>
        </div>
        <div className="setting-row">
          <ShieldCheck size={23} />
          <div>
            <b>Security</b>
            <p>
              Real portfolio records are encrypted with your vault password. There is no cloud
              account or password recovery. Keep backups secure.
            </p>
          </div>
          <Status text="Local only" />
        </div>
      </Panel>
    </>
  );
}
