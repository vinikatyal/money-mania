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
      <div
        className={
          'drawer-body flex flex-col gap-5 py-6 px-6.25 [&>.status]:[align-self:flex-start] [&_h3]:text-body-lg [&_h3]:font-bold [&_.metric>strong]:text-display max-mobile:p-4.25'
        }
      >
        <Status text={kindLabel[h.kind]} tone="good" />
        {h.statementDate && (
          <p className={'muted text-(--sub)'}>
            Reported balance as of {h.statementDate}. Units reflect later recorded transactions.
            Acquisition costs are incomplete; gains are unavailable.
          </p>
        )}
        <Metric
          hero
          label="Current value"
          value={fmtMoney(h.value, privacy)}
          note={<>Cost basis {fmtMoney(h.cost, privacy)}</>}
        />
        <div
          className={
            'detail-grid grid grid-cols-[1fr_1fr] gap-4.25 pt-0 pb-1.25 px-0 [&>div]:flex [&>div]:flex-col [&>div]:gap-1 [&_span]:text-xs [&_span]:text-(--sub) [&_b]:tabular-nums [&_b]:[overflow-wrap:anywhere]'
          }
        >
          <div>
            <span>{fixed(h.kind) ? 'Recorded balance' : 'Units'}</span>
            <b>{fixed(h.kind) ? fmtMoney(h.units, privacy) : fmtQty(h.units, privacy)}</b>
          </div>
          <div>
            <span>Account</span>
            <b>{h.account}</b>
          </div>
          <div>
            <span>Price / NAV</span>
            <b>{fixed(h.kind) ? '—' : fmtMoney(h.price, privacy, true)}</b>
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
            <b
              className={
                h.gain === null
                  ? ''
                  : h.gain >= 0
                    ? 'positive text-(--positive)!'
                    : 'negative text-(--negative)!'
              }
            >
              {fmtMoney(h.gain, privacy)}
            </b>
          </div>
        </div>
        {!readOnly && !fixed(h.kind) && (
          <form
            className={
              'price-form [&_h3]:text-body-lg [&_h3]:font-bold border border-solid border-(--border) rounded-xl p-4 flex flex-col gap-3.5'
            }
            onSubmit={save}
          >
            <h3>Update valuation</h3>
            <div
              className={
                'form-grid grid grid-cols-[1fr_1fr] gap-3.75 max-mobile:gap-3 max-mobile:[&_input]:min-w-0 max-mobile:[&_input]:text-lg max-mobile:[&_select]:min-w-0 max-mobile:[&_select]:text-lg'
              }
            >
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
            <button
              className={
                "primary full w-full justify-center inline-flex items-center gap-2 text-sm font-semibold whitespace-nowrap bg-(--brand) text-[#fff] border border-solid border-(--brand) [&:hover:not(:disabled)]:bg-(--brand2) [&:hover:not(:disabled)]:border-(--brand2) [:root[data-theme='dark']_&]:text-[#15382c] min-h-11 rounded-pill-sm shadow-none py-2.75 px-4.75"
              }
              disabled={busy}
            >
              {busy ? 'Saving…' : 'Save price'}
            </button>
            {error && (
              <p
                className={
                  'error flex items-center gap-2.5 py-3 px-3.75 border border-solid [border-color:color-mix(in_srgb,_var(--negative)_35%,_transparent)] [background:color-mix(in_srgb,_var(--negative)_8%,_var(--surface))] text-(--negative) text-sm [&>span]:flex-1 [&>.icon-button]:w-7.5 [&>.icon-button]:h-7.5 [&>.icon-button]:text-[inherit] rounded-card-lg'
                }
              >
                {error}
              </p>
            )}
          </form>
        )}
        <h3>
          {h.cost === null
            ? 'Recorded lots (incomplete)'
            : fixed(h.kind)
              ? 'Recorded contributions and interest'
              : 'Open FIFO lots'}
        </h3>
        {!h.lots.length && (
          <p className={'muted text-(--sub)'}>No acquisition lots recorded yet.</p>
        )}
        {h.lots.map((l) => (
          <div
            className={
              'lot-row flex justify-between items-center border-b [border-bottom-style:solid] border-b-(--border-light) pb-3.25 [&_b]:text-sm [&_strong]:tabular-nums'
            }
            key={l.id}
          >
            <div>
              <b>{l.date}</b>
              <small>
                {fixed(h.kind) ? fmtMoney(l.units, privacy) : `${fmtQty(l.units, privacy)} units`}
              </small>
            </div>
            <strong>{fmtMoney(l.cost, privacy)}</strong>
          </div>
        ))}
      </div>
    </DialogFrame>
  );
}
