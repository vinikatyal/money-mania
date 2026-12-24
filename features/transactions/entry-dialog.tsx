'use client';
import { Info } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { DialogFrame } from '../../components/ui/dialog-frame';
import { Field } from '../../components/ui/index';
import {
  eventTypes,
  fixed,
  kindLabel,
  kinds,
  today,
  type Kind,
  type Mode,
  type Snapshot,
} from '../../lib/domain/model';
import type { RequestAction } from '../workspace/request-action';
export type FormMode = 'entry' | 'member' | 'balance';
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
      <form
        className={
          'dialog-form py-6 px-6.25 flex flex-col gap-4.25 [&_.footnote]:p-0 max-mobile:p-4.25'
        }
        onSubmit={submit}
      >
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
            <div
              className={
                'footnote text-label-lg text-(--sub) flex items-start gap-1.75 leading-normal pt-3 pb-4.75 px-5'
              }
            >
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
            <div
              className={
                'form-grid grid grid-cols-[1fr_1fr] gap-3.75 max-mobile:gap-3 max-mobile:[&_input]:min-w-0 max-mobile:[&_input]:text-lg max-mobile:[&_select]:min-w-0 max-mobile:[&_select]:text-lg'
              }
            >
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
              <Field label={kind === 'fd' ? 'FD receipt / reference' : 'Symbol / ISIN'}>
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
                <Field label={fixed(kind) ? 'Closing balance (₹)' : 'Statement units'}>
                  <input required name="units" type="number" min="0" step="any" />
                </Field>
              ) : (
                <>
                  <Field label="Event type">
                    <select name="type" value={type} onChange={(e) => setType(e.target.value)}>
                      {eventTypes
                        .filter(
                          (t) =>
                            !['SPLIT', 'BONUS'].includes(t) &&
                            (!fixed(kind) ||
                              ['OPENING_LOT', 'CONTRIBUTION', 'WITHDRAWAL', 'INTEREST'].includes(
                                t,
                              )),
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
          <div
            className={
              'error flex items-center gap-2.5 py-3 px-3.75 border border-solid [border-color:color-mix(in_srgb,_var(--negative)_35%,_transparent)] [background:color-mix(in_srgb,_var(--negative)_8%,_var(--surface))] text-(--negative) text-sm [&>span]:flex-1 [&>.icon-button]:w-7.5 [&>.icon-button]:h-7.5 [&>.icon-button]:text-[inherit] rounded-card-lg'
            }
            role="alert"
          >
            {error}
          </div>
        )}
        <div
          className={
            'dialog-actions flex items-center justify-end gap-2.5 border-t [border-top-style:solid] border-t-(--border-light) pt-4.25 mt-1'
          }
        >
          <button
            type="button"
            className={
              'secondary inline-flex items-center justify-center gap-2 text-sm font-semibold whitespace-nowrap bg-(--surface) border border-solid border-(--border) [&:hover:not(:disabled)]:bg-(--hover) [&:hover:not(:disabled)]:border-(--muted) min-h-11 rounded-pill-sm shadow-none py-2.5 px-4'
            }
            onClick={close}
          >
            Cancel
          </button>
          <button
            className={
              "primary inline-flex items-center justify-center gap-2 text-sm font-semibold whitespace-nowrap bg-(--brand) text-[#fff] border border-solid border-(--brand) [&:hover:not(:disabled)]:bg-(--brand2) [&:hover:not(:disabled)]:border-(--brand2) [:root[data-theme='dark']_&]:text-[#15382c] min-h-11 rounded-pill-sm shadow-none py-2.75 px-4.75"
            }
            disabled={busy}
          >
            {busy ? 'Saving…' : 'Save'}
          </button>
        </div>
      </form>
    </DialogFrame>
  );
}
