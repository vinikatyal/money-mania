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
          className={
            'upload-zone mt-0.5 mb-1.25 mx-5 border border-dashed bg-(--surface2) flex items-center flex-col justify-center gap-3.25 text-center [&>strong]:font-bold [&>strong]:text-heading-sm [&>span]:text-sm [&>span]:text-(--sub) max-mobile:my-0 max-mobile:mx-3.5 [&>strong]:max-w-full [&>strong]:[overflow-wrap:anywhere] rounded-panel border-(--muted) py-8 px-5'
          }
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            if (!busy && !reading) void load(e.dataTransfer.files[0]);
          }}
        >
          <div
            className={
              'upload-icon h-15.5 w-15.5 grid place-items-center rounded-panel bg-(--balance) text-(--balance-ink)'
            }
          >
            <FileUp size={30} />
          </div>
          <strong>{reading ? 'Reading statement…' : file?.name || 'Drop in your statement'}</strong>
          <span>PDF, XLSX, CSV, TXT or DPC9 · up to {maxBytes / 1_000_000} MB</span>
          <label
            className={
              'secondary upload-label inline-flex items-center justify-center gap-2 text-sm font-semibold whitespace-nowrap bg-(--surface) border border-solid border-(--border) [&:hover:not(:disabled)]:bg-(--hover) [&:hover:not(:disabled)]:border-(--muted) cursor-pointer relative [&_input]:absolute [&_input]:w-full [&_input]:h-full [&_input]:opacity-[0] [&_input]:top-0 [&_input]:right-0 [&_input]:bottom-0 [&_input]:left-0 [&_input]:cursor-pointer [&:focus-within]:[outline:3px_solid_var(--focus)] [&:focus-within]:[outline-offset:3px] min-h-11 rounded-pill-sm shadow-none py-2.5 px-4'
            }
          >
            Select statement
            <input
              type="file"
              accept=".pdf,.xlsx,.csv,.txt,.dpc9"
              onChange={loadFile}
              disabled={busy || reading}
            />
          </label>
          <button
            className={
              'text-button inline-flex items-center justify-center font-semibold whitespace-nowrap min-h-9 text-xs py-1.5 px-2 gap-1 [&:hover:not(:disabled)]:bg-(--soft-blue) rounded-panel text-(--brand)'
            }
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
        {fileError && (
          <div
            className={
              'error flex items-center gap-2.5 py-3 px-3.75 border border-solid [border-color:color-mix(in_srgb,_var(--negative)_35%,_transparent)] [background:color-mix(in_srgb,_var(--negative)_8%,_var(--surface))] text-(--negative) text-sm [&>span]:flex-1 [&>.icon-button]:w-7.5 [&>.icon-button]:h-7.5 [&>.icon-button]:text-[inherit] rounded-card-lg'
            }
          >
            {fileError}
          </div>
        )}
        <div
          className={
            'inline-form flex items-end gap-3.5 flex-wrap pt-4 pb-5.5 px-5 [&_.field]:min-w-52.5 [&.standalone]:p-0 [&.standalone_.field]:min-w-42.5 max-mobile:p-3.5 max-mobile:[&_.field]:min-w-32.5 max-mobile:[&_.field]:flex-1'
          }
        >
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
            <button
              className={
                'secondary inline-flex items-center justify-center gap-2 text-sm font-semibold whitespace-nowrap bg-(--surface) border border-solid border-(--border) [&:hover:not(:disabled)]:bg-(--hover) [&:hover:not(:disabled)]:border-(--muted) min-h-11 rounded-pill-sm shadow-none py-2.5 px-4'
              }
              onClick={onMember}
            >
              <Plus size={15} /> Add member
            </button>
          )}
          <button
            className={
              "primary inline-flex items-center justify-center gap-2 text-sm font-semibold whitespace-nowrap bg-(--brand) text-[#fff] border border-solid border-(--brand) [&:hover:not(:disabled)]:bg-(--brand2) [&:hover:not(:disabled)]:border-(--brand2) [:root[data-theme='dark']_&]:text-[#15382c] min-h-11 rounded-pill-sm shadow-none py-2.75 px-4.75"
            }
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
            <div
              className={
                'statement-result py-3.5 px-4 bg-(--surface2) border border-solid border-(--border) mt-4 mb-2 mx-0 [&_p]:mt-1.25 [&_p]:text-sm rounded-card-lg'
              }
            >
              <strong>{statement?.format}</strong>
              {statement?.warnings.map((w) => (
                <p key={w} className={'muted text-(--sub)'}>
                  {w}
                </p>
              ))}
            </div>
            <div
              className={
                'preview-stats pt-2.5 pb-3.75 px-5 flex items-center gap-2.5 max-mobile:pb-2.5 max-mobile:px-3.5'
              }
            >
              <Status text={`${counts.new} new`} tone="good" />
              <Status text={`${counts.duplicate} duplicates`} />
              <Status
                text={`${counts.invalid} invalid`}
                tone={counts.invalid ? 'warn' : 'neutral'}
              />
              {!!counts.skipped && <Status text={`${counts.skipped} skipped`} tone="warn" />}
            </div>
            <div
              className={
                'table-scroll preview-table overflow-auto max-w-full [scrollbar-width:thin] [scrollbar-color:var(--border)_transparent] max-h-90 [&_th]:sticky [&_th]:top-0 [&_th]:z-1 rounded-xl border border-solid border-(--border-light) [&_th]:bg-(--surface2) [&_th]:border-t-0 [&_th]:[border-top-style:none] [&_th]:[border-top-color:currentColor] [&_th]:text-(--sub) [&_th]:text-xs'
              }
            >
              <table>
                <thead>
                  <tr>
                    <th>Row</th>
                    <th>Status</th>
                    <th>Holding</th>
                    <th
                      className={
                        'num [&:is(td)]:text-right [&:is(td)]:tabular-nums [&:is(th)]:text-right [&:is(th)]:tabular-nums'
                      }
                    >
                      Amount / units
                    </th>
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
                      <td
                        className={
                          'num [&:is(td)]:text-right [&:is(td)]:tabular-nums [&:is(th)]:text-right [&:is(th)]:tabular-nums'
                        }
                      >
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
              <label
                className={
                  'statement-ack flex gap-2.5 items-center mt-4 text-(--sub) cursor-pointer [&_input]:w-4.5 [&_input]:h-4.5 [&_input]:[accent-color:var(--brand)] [&_input]:shrink-0'
                }
              >
                <input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} /> I
                understand the skipped rows will not be added to the ledger.
              </label>
            )}
            <div className={'panel-actions flex justify-end py-4 px-5'}>
              <button
                className={
                  "primary inline-flex items-center justify-center gap-2 text-sm font-semibold whitespace-nowrap bg-(--brand) text-[#fff] border border-solid border-(--brand) [&:hover:not(:disabled)]:bg-(--brand2) [&:hover:not(:disabled)]:border-(--brand2) [:root[data-theme='dark']_&]:text-[#15382c] min-h-11 rounded-pill-sm shadow-none py-2.75 px-4.75"
                }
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
          <div
            className={
              'table-scroll overflow-auto max-w-full [scrollbar-width:thin] [scrollbar-color:var(--border)_transparent] rounded-xl border border-solid border-(--border-light) [&_th]:bg-(--surface2) [&_th]:border-t-0 [&_th]:[border-top-style:none] [&_th]:[border-top-color:currentColor] [&_th]:text-(--sub) [&_th]:text-xs'
            }
          >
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
                      <FileText
                        size={15}
                        className={'inline-icon text-(--sub) mr-1.75 [vertical-align:middle]'}
                      />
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
                        className={
                          'text-button inline-flex items-center justify-center font-semibold whitespace-nowrap min-h-9 text-xs py-1.5 px-2 gap-1 [&:hover:not(:disabled)]:bg-(--soft-blue) rounded-panel text-(--brand)'
                        }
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
      <div
        className={
          'notice border border-solid border-(--border) bg-(--surface) py-3.75 px-4.25 text-(--sub) flex items-start gap-2.75 text-sm [&_svg]:text-(--brand) max-mobile:text-xs rounded-card-lg'
        }
      >
        <Info size={17} /> Supported: detailed and summary mutual fund CAS, supported text-based
        demat CAS, Zerodha CSV/XLSX, CDSL UDiFF and DPC9, and universal CSV. Passwords are used only
        to open the selected PDF and are not saved. Holdings-only files do not create purchases.
      </div>
    </>
  );
}
