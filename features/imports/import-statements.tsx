'use client';
import { ArrowRight, Download, FileText, FileUp, Info, Plus } from 'lucide-react';
import { useState, type ChangeEvent } from 'react';
import { Empty, Field, Panel, Status, download, fmtMoney, fmtQty } from '../../components/ui/index';
import { type Snapshot } from '../../lib/domain/model';
import type { Statement } from '../../lib/statements/statements';
import type { RequestAction } from '../workspace/request-action';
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
                'moniq-template.csv',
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
