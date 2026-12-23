'use client';
import { useState, type FormEvent } from 'react';
import { DialogFrame } from '../../components/ui/dialog-frame';
import { Field, Metric, Status, fmtMoney, fmtQty } from '../../components/ui/index';
import { fixed, kindLabel, today, type Holding } from '../../lib/domain/model';
import type { RequestAction } from '../workspace/request-action';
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
