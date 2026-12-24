'use client';
import { useState, type FormEvent } from 'react';
import { DialogFrame } from '../../components/ui/dialog-frame';
import { Empty, Field, Metric, Panel, fmtMoney } from '../../components/ui/index';
import { emptyFinance, type Deposit } from '../../lib/domain/finance';
import { keyOf, today } from '../../lib/domain/model';
import { useWorkspace } from '../workspace/workspace-context';
import { button, primary, grid, Rows, useFinanceAction } from './shared';
export function DepositsView() {
  const { state, holdings, member, bucket, readOnly, busy, privacy, name, add, setForm } =
    useWorkspace();
  const { run, error } = useFinanceAction();
  const [editing, setEditing] = useState<Deposit | 'new' | null>(null);
  const [balance, setBalance] = useState<Deposit | null>(null);
  const finance = state.finance ?? emptyFinance();
  const deposits = new Map(
    finance.deposits
      .filter(
        (d) => (member === 'all' || d.member === member) && (bucket === 'all' || bucket === 'fd'),
      )
      .map((d) => [keyOf(d), d]),
  );
  for (const h of holdings.filter((h) => h.kind === 'fd'))
    if (!deposits.has(h.key))
      deposits.set(h.key, {
        member: h.member,
        account: h.account,
        kind: 'fd',
        symbol: h.symbol,
        name: h.name,
        annualRate: null,
        maturityDate: null,
      });
  const list = [...deposits.values()].sort((a, b) =>
    (a.maturityDate ?? '9999').localeCompare(b.maturityDate ?? '9999'),
  );
  const depositHoldings = holdings.filter((h) => h.kind === 'fd');
  const total = depositHoldings.reduce((n, h) => n + (h.value ?? 0), 0);
  const due = list.filter(
    (d) =>
      d.maturityDate &&
      d.maturityDate <= new Date(Date.parse(today()) + 30 * 86400000).toISOString().slice(0, 10) &&
      depositHoldings.some((h) => h.key === keyOf(d)),
  );
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    const d: Deposit = {
      member: String(data.member),
      account: String(data.account),
      symbol: String(data.symbol),
      name: String(data.name),
      kind: 'fd',
      annualRate: data.annualRate === '' ? null : Number(data.annualRate),
      maturityDate: data.maturityDate ? String(data.maturityDate) : null,
    };
    await run(
      {
        action: 'deposit',
        deposit: d,
        ...(editing === 'new' ? { opening: { date: data.date, amount: Number(data.amount) } } : {}),
      },
      'Fixed deposit saved',
      () => setEditing(null),
    );
  }
  return (
    <div className="flex flex-col gap-6">
      <div className={grid}>
        <Metric
          label="Recorded FD balance"
          value={fmtMoney(total, privacy)}
          note="Recorded principal and credited interest; no estimated accrual"
        />
        <Metric
          label="Matured or due within 30 days"
          value={privacy ? '•••' : String(due.length)}
          note="Deposits with a remaining recorded balance"
        />
      </div>
      <Panel
        title="Fixed deposits"
        description="Track each receipt separately. Interest rates are reference details; balances change only when you record them."
        action={
          <button
            className={primary}
            disabled={readOnly || busy}
            onClick={() => (state.members.length ? setEditing('new') : setForm('member'))}
          >
            Add fixed deposit
          </button>
        }
      >
        <Rows
          headers={[
            'Deposit',
            'Owner / bank',
            'Annual rate',
            'Maturity',
            'Recorded balance',
            'Actions',
          ]}
        >
          {list.map((d) => {
            const h = depositHoldings.find((h) => h.key === keyOf(d));
            return (
              <tr key={keyOf(d)}>
                <td>
                  <b>{privacy ? 'Fixed deposit' : d.name}</b>
                  <small>{privacy ? '•••' : d.symbol}</small>
                </td>
                <td>
                  {privacy ? '•••' : name(d.member)}
                  <small>{privacy ? '•••' : d.account}</small>
                </td>
                <td>{privacy ? '•••' : d.annualRate === null ? '—' : `${d.annualRate}%`}</td>
                <td>{d.maturityDate ?? 'Not set'}</td>
                <td>
                  {fmtMoney(h?.value ?? 0, privacy)}
                  {h?.cost === null && <small>Acquisition cost unknown</small>}
                </td>
                <td>
                  <div className="flex flex-wrap gap-2">
                    <button
                      className={button}
                      disabled={readOnly || busy}
                      onClick={() => setEditing(d)}
                    >
                      Edit details
                    </button>
                    <button
                      className={button}
                      disabled={readOnly || busy}
                      onClick={() => setBalance(d)}
                    >
                      Record balance
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
        </Rows>
        {!list.length && (
          <Empty text="No fixed deposits in this selection. Add a deposit or import FD transactions." />
        )}
        <p className="text-xs text-(--sub) mt-4">
          Use Add transaction → Fixed deposits to record credited interest or withdrawals. Withdraw
          the full balance when closed; updating a maturity date alone does not record a renewal.
        </p>
        <button className={button + ' mt-4'} disabled={readOnly || busy} onClick={add}>
          Add transaction
        </button>
      </Panel>
      {editing && (
        <DialogFrame
          description="Saved in your encrypted local vault"
          title={editing === 'new' ? 'Add fixed deposit' : 'Edit deposit details'}
          close={() => setEditing(null)}
        >
          <form onSubmit={save} className="p-6 flex flex-col gap-4">
            <div className={grid}>
              <Field label="Owner">
                <select
                  name="member"
                  defaultValue={
                    editing === 'new'
                      ? member === 'all'
                        ? state.members[0]?.id
                        : member
                      : editing.member
                  }
                  disabled={editing !== 'new'}
                >
                  {state.members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </Field>
              {editing !== 'new' && <input type="hidden" name="member" value={editing.member} />}
              <Field label="Bank / account">
                <input
                  required
                  name="account"
                  maxLength={200}
                  readOnly={editing !== 'new'}
                  defaultValue={editing === 'new' ? '' : editing.account}
                />
              </Field>
              <Field label="Receipt reference">
                <input
                  required
                  name="symbol"
                  maxLength={80}
                  readOnly={editing !== 'new'}
                  defaultValue={editing === 'new' ? '' : editing.symbol}
                />
              </Field>
              <Field label="Deposit name">
                <input
                  required
                  name="name"
                  maxLength={200}
                  defaultValue={editing === 'new' ? '' : editing.name}
                />
              </Field>
              {editing === 'new' && (
                <>
                  <Field label="Opening principal (₹)">
                    <input
                      required
                      name="amount"
                      type="number"
                      min="0.01"
                      max="1000000000000"
                      step="0.01"
                    />
                  </Field>
                  <Field label="Opening date">
                    <input required name="date" type="date" max={today()} defaultValue={today()} />
                  </Field>
                </>
              )}
              <Field label="Annual interest rate (%) · optional">
                <input
                  name="annualRate"
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  defaultValue={editing === 'new' ? '' : (editing.annualRate ?? '')}
                />
              </Field>
              <Field label="Maturity date · optional">
                <input
                  name="maturityDate"
                  type="date"
                  defaultValue={editing === 'new' ? '' : (editing.maturityDate ?? '')}
                />
              </Field>
            </div>
            {error}
            <button className={primary} disabled={busy || readOnly}>
              Save deposit
            </button>
          </form>
        </DialogFrame>
      )}
      {balance && (
        <DialogFrame
          description="Bank-reported balance, not estimated interest"
          title="Record FD closing balance"
          close={() => setBalance(null)}
        >
          <form
            className="p-6 flex flex-col gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              void run(
                {
                  action: 'balance',
                  balance: {
                    ...balance,
                    date: data.get('date'),
                    units: Number(data.get('amount')),
                  },
                },
                'Closing balance recorded',
                () => setBalance(null),
              );
            }}
          >
            <p className="text-sm text-(--sub)">
              Enter the bank-reported closing balance, including credited interest. This replaces
              the valuation at that date; it does not create income or acquisition history.
            </p>
            <Field label="Balance (₹)">
              <input required name="amount" type="number" min="0" max="1000000000000" step="0.01" />
            </Field>
            <Field label="Balance date">
              <input required name="date" type="date" max={today()} defaultValue={today()} />
            </Field>
            {error}
            <button className={primary} disabled={busy || readOnly}>
              Save closing balance
            </button>
          </form>
        </DialogFrame>
      )}
    </div>
  );
}
