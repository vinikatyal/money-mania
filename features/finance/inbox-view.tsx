'use client';
import { useState } from 'react';
import { Field, Panel, Empty, Status, fmtMoney } from '../../components/ui/index';
import { emptyFinance, proposalEntry, type Proposal } from '../../lib/domain/finance';
import { today } from '../../lib/domain/model';
import { useWorkspace } from '../workspace/workspace-context';
import { button, primary, grid, useFinanceAction } from './shared';
export function InboxView() {
  const { state, holdings, member, bucket, readOnly, busy, privacy } = useWorkspace();
  const { run, error } = useFinanceAction();
  const [show, setShow] = useState(false),
    [preview, setPreview] = useState<Proposal | null>(null),
    [inputError, setInputError] = useState('');
  const [actionType, setActionType] = useState<Proposal['type']>('SPLIT');
  const proposals = (state.finance ?? emptyFinance()).proposals.filter(
    (p) => (member === 'all' || p.member === member) && (bucket === 'all' || p.kind === bucket),
  );
  const eligible = holdings.filter((h) => ['equity', 'etf'].includes(h.kind));
  return (
    <div className="flex flex-col gap-6">
      <Panel
        title="Review inbox"
        description="Manually enter verified corporate actions and review their impact before approval. No exchange feed is connected."
        action={
          <button
            className={button}
            disabled={readOnly || busy || !eligible.length}
            onClick={() => {
              setShow(!show);
              setPreview(null);
            }}
          >
            {show ? 'Close proposal form' : 'Propose corporate action'}
          </button>
        }
      >
        {error}
        {show && (
          <form
            className="flex flex-col gap-4 mb-6"
            onChange={() => setPreview(null)}
            onSubmit={(e) => {
              e.preventDefault();
              setInputError('');
              try {
                const f = new FormData(e.currentTarget);
                const h = eligible.find((h) => h.key === f.get('holding'))!;
                const p: Proposal = {
                  id: 'preview',
                  member: h.member,
                  account: h.account,
                  kind: h.kind as 'equity' | 'etf',
                  symbol: h.symbol,
                  name: h.name,
                  date: String(f.get('date')),
                  type: actionType,
                  ratio:
                    actionType === 'DIVIDEND'
                      ? 1
                      : Number(f.get('newUnits')) / Number(f.get('oldUnits')),
                  amount: actionType === 'DIVIDEND' ? Number(f.get('amount')) : 0,
                  source: String(f.get('source')),
                  baseline: '',
                  status: 'pending',
                };
                proposalEntry(state, p);
                setPreview(p);
              } catch (e) {
                setPreview(null);
                setInputError((e as Error).message);
              }
            }}
          >
            <div className={grid}>
              <Field label="Holding / account">
                <select required name="holding">
                  {eligible.map((h) => (
                    <option key={h.key} value={h.key}>
                      {h.name} · {h.account}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Action">
                <select
                  value={actionType}
                  onChange={(e) => setActionType(e.target.value as Proposal['type'])}
                >
                  <option value="SPLIT">Split / consolidation</option>
                  <option value="BONUS">Bonus shares</option>
                  <option value="DIVIDEND">Dividend received</option>
                </select>
              </Field>
              <Field label={actionType === 'DIVIDEND' ? 'Payment date' : 'Effective date'}>
                <input name="date" type="date" max={today()} defaultValue={today()} required />
              </Field>
              {actionType === 'DIVIDEND' ? (
                <Field label="Total dividend received (₹)">
                  <input
                    name="amount"
                    type="number"
                    min="0.01"
                    max="1000000000000"
                    step="0.01"
                    required
                  />
                </Field>
              ) : (
                <>
                  <Field
                    label={
                      actionType === 'BONUS' ? 'Bonus shares awarded' : 'New shares after split'
                    }
                  >
                    <input
                      name="newUnits"
                      type="number"
                      min="1"
                      max="1000"
                      step="1"
                      required
                      defaultValue={2}
                    />
                  </Field>
                  <Field label="For every existing shares">
                    <input
                      name="oldUnits"
                      type="number"
                      min="1"
                      max="1000"
                      step="1"
                      required
                      defaultValue={1}
                    />
                  </Field>
                </>
              )}
            </div>
            <Field label="Source / announcement reference">
              <input name="source" required maxLength={500} />
            </Field>
            <p className="text-xs text-(--sub)">
              Entitlement uses holdings at the end of the previous day. Splits preserve lot costs;
              bonuses create a zero-cost lot on the effective date. Mergers and fractional
              entitlements require manual reconciliation.
            </p>
            {inputError && (
              <p role="alert" className="text-(--negative)">
                {inputError}
              </p>
            )}
            <button className={button} disabled={busy || readOnly}>
              Preview impact
            </button>
            {preview && (
              <div className="border border-(--border) rounded-xl p-4 flex flex-col gap-3">
                <p>
                  {preview.type === 'DIVIDEND'
                    ? `Record dividend income of ${fmtMoney(preview.amount, privacy)}.`
                    : preview.type === 'SPLIT'
                      ? `Multiply existing lot units by ${preview.ratio}; preserve total acquisition cost. A fresh post-action price is required.`
                      : `Add ${privacy ? '•••' : proposalEntry(state, preview).quantity} bonus shares at zero acquisition cost. A fresh post-action price is required.`}
                </p>
                <button
                  className={primary}
                  type="button"
                  disabled={busy || readOnly}
                  onClick={() =>
                    void run(
                      { action: 'propose', proposal: preview },
                      'Corporate action queued for review',
                      () => {
                        setPreview(null);
                        setShow(false);
                      },
                    )
                  }
                >
                  Send to review inbox
                </button>
              </div>
            )}
          </form>
        )}
        {!proposals.length && (
          <Empty text="No corporate actions in this selection. Propose an action from a verified announcement to review it here." />
        )}
        {[...proposals].reverse().map((p) => (
          <article key={p.id} className="border-t border-(--border) py-5 flex flex-col gap-3">
            <div className="flex flex-wrap justify-between gap-3">
              <div>
                <h3 className="font-semibold">
                  {privacy ? 'Holding' : p.name} · {p.type.replaceAll('_', ' ')}
                </h3>
                <p className="text-sm text-(--sub)">
                  {p.date} · {privacy ? 'Account hidden' : p.account}
                </p>
              </div>
              <Status
                text={p.status}
                tone={
                  p.status === 'pending' ? 'warn' : p.status === 'approved' ? 'good' : 'neutral'
                }
              />
            </div>
            <p className="text-sm">
              {p.type === 'DIVIDEND'
                ? `Income: ${fmtMoney(p.amount, privacy)}`
                : p.type === 'BONUS'
                  ? `${p.ratio} bonus shares per existing share`
                  : `${p.ratio} new shares per existing share`}
            </p>
            <p className="text-xs text-(--sub)">Source: {privacy ? 'Hidden' : p.source}</p>
            <div className="flex flex-wrap gap-3">
              {p.status === 'pending' && (
                <>
                  <button
                    className={primary}
                    disabled={busy || readOnly}
                    onClick={() =>
                      void run(
                        { action: 'review', id: p.id, decision: 'approve' },
                        'Corporate action approved',
                      )
                    }
                  >
                    Approve
                  </button>
                  <button
                    className={button}
                    disabled={busy || readOnly}
                    onClick={() =>
                      void run(
                        { action: 'review', id: p.id, decision: 'reject' },
                        'Proposal rejected',
                      )
                    }
                  >
                    Reject
                  </button>
                </>
              )}
              {p.status === 'approved' && (
                <button
                  className={button}
                  disabled={busy || readOnly}
                  onClick={() =>
                    void run(
                      { action: 'review', id: p.id, decision: 'undo' },
                      'Corporate action undone',
                    )
                  }
                >
                  Undo approval
                </button>
              )}
            </div>
          </article>
        ))}
      </Panel>
    </div>
  );
}
