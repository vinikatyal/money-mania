'use client';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { X, Info } from 'lucide-react';
import {
  type Snapshot,
  type Holding,
  type Kind,
  type Mode,
  kindLabel,
  kinds,
  eventTypes,
  today,
  fixed,
} from '../../lib/model';
import { Field, Metric, Status, fmtMoney, fmtQty } from './ui';
import type { RequestAction } from './operations';
export type FormMode = 'entry' | 'member' | 'balance';
function DialogFrame({
  title,
  description,
  close,
  children,
  drawer = false,
}: {
  title: string;
  description: string;
  close: () => void;
  children: ReactNode;
  drawer?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        close();
      }
      if (e.key === 'Tab') {
        const elements = ref.current?.querySelectorAll<HTMLElement>(
          'button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex="0"]',
        );
        if (!elements?.length) return;
        const first = elements[0],
          last = elements[elements.length - 1];
        if (
          e.shiftKey &&
          (document.activeElement === first || document.activeElement === ref.current)
        ) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', handler);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handler);
      document.body.style.overflow = prev;
      before?.focus();
    };
  }, [close]);
  return (
    <div
      className={'overlay ' + (drawer ? 'drawer-overlay' : 'modal-overlay')}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={drawer ? 'drawer' : 'modal'}
      >
        <div className="dialog-header">
          <div>
            <h2>{title}</h2>
            <p>{description}</p>
          </div>
          <button className="icon-button" onClick={close} aria-label="Close dialog">
            <X size={21} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
export function EntryDialog({
  form,
  state,
  mode,
  member,
  request,
  busy,
  close,
}: {
  form: FormMode;
  state: Snapshot;
  mode: Mode;
  member: string;
  request: RequestAction;
  busy: boolean;
  close: () => void;
}) {
  const [kind, setKind] = useState<Kind>('equity'),
    [error, setError] = useState(''),
    [type, setType] = useState('BUY');
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    const data = Object.fromEntries(new FormData(e.currentTarget));
    try {
      if (form === 'member')
        await request({ action: 'member', name: data.name, pan: data.pan }, 'Family member added');
      else if (form === 'entry')
        await request(
          {
            action: 'entry',
            entry: {
              ...data,
              quantity: data.quantity || 0,
              price: data.price || 0,
              amount: data.amount || 0,
              fees: data.fees || 0,
            },
          },
          'Transaction recorded',
        );
      else
        await request(
          { action: 'balance', balance: { ...data, units: Number(data.units) } },
          'Statement balance recorded',
        );
      close();
    } catch (e) {
      setError((e as Error).message);
    }
  }
  const balance = form === 'balance';
  return (
    <DialogFrame
      title={
        form === 'entry'
          ? 'Add transaction'
          : form === 'member'
            ? 'Add family member'
            : 'Add statement balance'
      }
      description={`${mode === 'sample' ? 'Sample' : 'Real'} workspace`}
      close={close}
    >
      <form className="dialog-form" onSubmit={submit}>
        {form === 'member' ? (
          <>
            <Field label="Member name">
              <input required name="name" maxLength={80} placeholder="e.g. Primary investor" />
            </Field>
            <Field label="PAN">
              <input
                required
                name="pan"
                pattern="[A-Za-z]{5}[0-9]{4}[A-Za-z]"
                maxLength={10}
                placeholder="ABCDE1234F"
                autoComplete="off"
              />
            </Field>
            <div className="footnote">
              <Info size={15} /> PAN stays in your local database and is masked on the interface.
            </div>
          </>
        ) : (
          <>
            <Field label="Family member">
              <select
                required
                name="member"
                defaultValue={member === 'all' ? state.members[0]?.id : member}
              >
                {state.members.map((m) => (
                  <option value={m.id} key={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </Field>
            <div className="form-grid">
              <Field label="Asset class">
                <select
                  name="kind"
                  value={kind}
                  onChange={(e) => {
                    const next = e.target.value as Kind;
                    setKind(next);
                    setType(fixed(next) ? 'CONTRIBUTION' : 'BUY');
                  }}
                >
                  {kinds.map((k) => (
                    <option key={k} value={k}>
                      {kindLabel[k]}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Account">
                <input required name="account" placeholder="e.g. Zerodha" />
              </Field>
              <Field label="Symbol / ISIN">
                <input required name="symbol" placeholder="e.g. HDFCBANK" />
              </Field>
              {!balance && (
                <Field label="Holding name">
                  <input required name="name" placeholder="HDFC Bank" />
                </Field>
              )}
              <Field label="Date">
                <input required name="date" type="date" defaultValue={today()} max={today()} />
              </Field>
              {balance ? (
                <Field label="Statement units">
                  <input required name="units" type="number" min="0" step="any" />
                </Field>
              ) : (
                <>
                  <Field label="Event type">
                    <select name="type" value={type} onChange={(e) => setType(e.target.value)}>
                      {eventTypes
                        .filter(
                          (t) =>
                            !fixed(kind) ||
                            ['OPENING_LOT', 'CONTRIBUTION', 'WITHDRAWAL', 'INTEREST'].includes(t),
                        )
                        .map((t) => (
                          <option value={t} key={t}>
                            {t.replaceAll('_', ' ')}
                          </option>
                        ))}
                    </select>
                  </Field>
                  {!fixed(kind) && !['DIVIDEND', 'INTEREST'].includes(type) && (
                    <>
                      <Field label="Units">
                        <input
                          required
                          name="quantity"
                          type="number"
                          min="0.00000001"
                          step="any"
                          placeholder="0"
                        />
                      </Field>
                      <Field label="Price per unit (₹)">
                        <input name="price" type="number" min="0" step="any" placeholder="0.00" />
                      </Field>
                    </>
                  )}
                  <Field label="Amount (₹)">
                    <input
                      name="amount"
                      type="number"
                      min="0"
                      step="0.01"
                      required={fixed(kind) || ['DIVIDEND', 'INTEREST'].includes(type)}
                      placeholder="Or units × price"
                    />
                  </Field>
                  <Field label="Fees (₹)">
                    <input name="fees" type="number" min="0" step="0.01" defaultValue="0" />
                  </Field>
                </>
              )}
            </div>
          </>
        )}
        {error && (
          <div className="error" role="alert">
            {error}
          </div>
        )}
        <div className="dialog-actions">
          <button type="button" className="secondary" onClick={close}>
            Cancel
          </button>
          <button className="primary" disabled={busy}>
            {busy ? 'Saving…' : 'Save'}
          </button>
        </div>
      </form>
    </DialogFrame>
  );
}
export function HoldingDrawer({
  holding: h,
  privacy,
  name,
  request,
  busy,
  readOnly = false,
  close,
}: {
  holding: Holding;
  privacy: boolean;
  name: (id: string) => string;
  request: RequestAction;
  busy: boolean;
  readOnly?: boolean;
  close: () => void;
}) {
  const [error, setError] = useState('');
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    const data = Object.fromEntries(new FormData(e.currentTarget));
    try {
      await request(
        {
          action: 'price',
          quote: { kind: h.kind, symbol: h.symbol, date: data.date, price: Number(data.price) },
        },
        'Valuation updated',
      );
    } catch (e) {
      setError((e as Error).message);
    }
  }
  return (
    <DialogFrame
      title={h.name}
      description={`${h.symbol} · ${name(h.member)}`}
      close={close}
      drawer
    >
      <div className="drawer-body">
        <Status text={kindLabel[h.kind]} tone="good" />
        {h.statementDate && (
          <p className="muted">
            Reported balance as of {h.statementDate}. Units reflect later recorded transactions.
            Acquisition costs are incomplete; gains are unavailable.
          </p>
        )}
        <Metric
          hero
          label="Current market value"
          value={fmtMoney(h.value, privacy)}
          note={<>Cost basis {fmtMoney(h.cost, privacy)}</>}
        />
        <div className="detail-grid">
          <div>
            <span>Units</span>
            <b>{fmtQty(h.units, privacy)}</b>
          </div>
          <div>
            <span>Account</span>
            <b>{h.account}</b>
          </div>
          <div>
            <span>Price / NAV</span>
            <b>{fmtMoney(h.price, privacy, true)}</b>
          </div>
          <div>
            <span>Valuation date</span>
            <b>{h.priceDate || (fixed(h.kind) ? 'Recorded balance' : 'Missing quote')}</b>
          </div>
          <div>
            <span>Cost basis</span>
            <b>{fmtMoney(h.cost, privacy)}</b>
          </div>
          <div>
            <span>Unrealized gain / loss</span>
            <b className={h.gain === null ? '' : h.gain >= 0 ? 'positive' : 'negative'}>
              {fmtMoney(h.gain, privacy)}
            </b>
          </div>
        </div>
        {!readOnly && !fixed(h.kind) && (
          <form className="price-form" onSubmit={save}>
            <h3>Update valuation</h3>
            <div className="form-grid">
              <Field label="Price / NAV (₹)">
                <input
                  name="price"
                  required
                  type="number"
                  min="0.000001"
                  step="any"
                  defaultValue={h.price ?? ''}
                />
              </Field>
              <Field label="Valuation date">
                <input required name="date" type="date" max={today()} defaultValue={today()} />
              </Field>
            </div>
            <button className="primary full" disabled={busy}>
              {busy ? 'Saving…' : 'Save price'}
            </button>
            {error && <p className="error">{error}</p>}
          </form>
        )}
        <h3>{h.cost === null ? 'Recorded lots (incomplete)' : 'Open FIFO lots'}</h3>
        {!h.lots.length && <p className="muted">No acquisition lots recorded yet.</p>}
        {h.lots.map((l) => (
          <div className="lot-row" key={l.id}>
            <div>
              <b>{l.date}</b>
              <small>{fmtQty(l.units, privacy)} units</small>
            </div>
            <strong>{fmtMoney(l.cost, privacy)}</strong>
          </div>
        ))}
      </div>
    </DialogFrame>
  );
}
