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
    'chavanni-ledger.csv',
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
}: {
  state: Snapshot;
  privacy: boolean;
  request: RequestAction;
  busy: boolean;
  onMember: () => void;
}) {
  const [file, setFile] = useState<{ name: string; csv: string } | null>(null),
    [person, setPerson] = useState(state.members[0]?.id || ''),
    [preview, setPreview] = useState<
      { row: number; status: string; draft: Draft | null; error: string }[]
    >([]),
    [fileError, setFileError] = useState('');
  const effective = person || state.members[0]?.id || '';
  const counts = {
    new: preview.filter((p) => p.status === 'new').length,
    duplicate: preview.filter((p) => p.status === 'duplicate').length,
    invalid: preview.filter((p) => p.status === 'invalid').length,
  };
  async function loadFile(e: ChangeEvent<HTMLInputElement>) {
    const item = e.target.files?.[0];
    if (!item) return;
    setFileError('');
    setPreview([]);
    setFile(null);
    if (item.size > 2_000_000) {
      setFileError('File is larger than 2 MB.');
      return;
    }
    try {
      setFile({ name: item.name, csv: await item.text() });
    } catch {
      setFileError('Could not read this file.');
    }
  }
  return (
    <>
      <Panel
        title="Import transactions"
        description="Universal Chavanni CSV · preview before writing to the ledger"
      >
        <div className="upload-zone">
          <div className="upload-icon">
            <FileUp size={30} />
          </div>
          <strong>{file?.name || 'Drop in your transaction file'}</strong>
          <span>Choose a CSV file, up to 2 MB. Preview all rows before committing.</span>
          <label className="secondary upload-label">
            Select CSV file
            <input type="file" accept=".csv,text/csv" onChange={loadFile} />
          </label>
          <button
            className="text-button"
            onClick={() =>
              download(
                'chavanni-template.csv',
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
              onChange={(e) => {
                setPerson(e.target.value);
                setPreview([]);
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
          {!state.members.length && (
            <button className="secondary" onClick={onMember}>
              <Plus size={15} /> Add member
            </button>
          )}
          <button
            className="primary"
            disabled={!file || !effective || busy}
            onClick={async () => {
              try {
                const d = await request({ action: 'preview', csv: file!.csv, member: effective });
                setPreview(d.preview);
              } catch {
                setPreview([]);
              }
            }}
          >
            Preview import <ArrowRight size={16} />
          </button>
        </div>
        {preview.length > 0 && (
          <>
            <div className="preview-stats">
              <Status text={`${counts.new} new`} tone="good" />
              <Status text={`${counts.duplicate} duplicates`} />
              <Status
                text={`${counts.invalid} invalid`}
                tone={counts.invalid ? 'warn' : 'neutral'}
              />
            </div>
            <div className="table-scroll preview-table">
              <table>
                <thead>
                  <tr>
                    <th>Row</th>
                    <th>Status</th>
                    <th>Holding</th>
                    <th className="num">Amount</th>
                    <th>Details</th>
                  </tr>
                </thead>
                <tbody>
                  {preview.map((p) => (
                    <tr key={p.row}>
                      <td>{p.row}</td>
                      <td>
                        <Status
                          text={p.status}
                          tone={
                            p.status === 'new'
                              ? 'good'
                              : p.status === 'invalid'
                                ? 'warn'
                                : 'neutral'
                          }
                        />
                      </td>
                      <td>{p.draft?.name || '—'}</td>
                      <td className="num">{fmtMoney(p.draft?.amount ?? null, privacy)}</td>
                      <td>{p.error || p.draft?.type}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="panel-actions">
              <button
                className="primary"
                disabled={busy || !!counts.invalid || !counts.new}
                onClick={async () => {
                  try {
                    await request(
                      { action: 'import', csv: file!.csv, member: effective, filename: file!.name },
                      'Transactions imported',
                    );
                    setFile(null);
                    setPreview([]);
                  } catch {}
                }}
              >
                Commit {counts.new} new transactions
              </button>
            </div>
          </>
        )}
      </Panel>
      <Panel
        title="Import history"
        description="Undo a batch while retaining original ledger entries."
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
        <Info size={17} /> This version supports universal CSV only. Password-protected CAS PDFs,
        broker XLSX and depository formats are not yet ported.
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
  onAdd: () => void;
}) {
  const balances = state.balances.filter(
    (b) => (member === 'all' || b.member === member) && (bucket === 'all' || b.kind === bucket),
  );
  return (
    <Panel
      title="Statement reconciliation"
      description="Compare declared account units with the active ledger on that statement date."
      action={
        <button className="secondary" onClick={onAdd}>
          <Plus size={16} /> Add balance
        </button>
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
                      <b>{b.symbol}</b>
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
            <button className="secondary" onClick={onAdd}>
              Add first balance
            </button>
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
}: {
  state: Snapshot;
  mode: Mode;
  privacy: boolean;
  onMember: () => void;
}) {
  return (
    <>
      <Panel
        title="Family members"
        description="Separate transaction ownership by PAN. PANs are masked in this interface."
        action={
          <button className="secondary" onClick={onMember}>
            <Plus size={16} /> Add member
          </button>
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
              <button className="secondary" onClick={onMember}>
                Add member
              </button>
            }
          />
        )}
      </Panel>
      <Panel
        title="Local data"
        description={`Active workspace: ${mode}. Real and sample data live in separate SQLite files.`}
      >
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
                `chavanni-${mode}-snapshot.json`,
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
              Localhost-only by default. Passkey authentication and encrypted backup/restore have
              not been implemented.
            </p>
          </div>
          <Status text="Local only" />
        </div>
      </Panel>
    </>
  );
}
