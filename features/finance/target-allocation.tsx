'use client';
import { useState } from 'react';
import { Field, Panel, fmtMoney } from '../../components/ui/index';
import {
  allocationDrift,
  zeroWeights,
  type AllocationTarget,
} from '../../lib/domain/allocation-targets';
import { kindLabel, kinds, type Kind } from '../../lib/domain/model';
import { portfolioHoldings } from '../../lib/domain/ledger';
import { useWorkspace } from '../workspace/workspace-context';
import { button, primary, grid, Rows, useFinanceAction } from './shared';
export function TargetAllocation() {
  const { state, member, privacy, readOnly, busy, asOf, name } = useWorkspace();
  const saved = state.finance?.targets?.find((t) => t.member === member);
  return (
    <TargetEditor
      key={member + JSON.stringify(saved ?? null)}
      saved={saved}
      scopeName={member === 'all' ? 'Household' : name(member)}
      state={state}
      member={member}
      privacy={privacy}
      readOnly={readOnly}
      busy={busy}
      asOf={asOf}
    />
  );
}
function TargetEditor({
  saved,
  scopeName,
  state,
  member,
  privacy,
  readOnly,
  busy,
  asOf,
}: {
  saved?: AllocationTarget;
  scopeName: string;
  state: ReturnType<typeof useWorkspace>['state'];
  member: string;
  privacy: boolean;
  readOnly: boolean;
  busy: boolean;
  asOf: string | null;
}) {
  const [editing, setEditing] = useState(!saved),
    [weights, setWeights] = useState<Record<Kind, number>>(saved?.weights ?? zeroWeights()),
    [cash, setCash] = useState('0');
  const { run, error } = useFinanceAction();
  const holdings = portfolioHoldings(
    state.entries.filter((e) => member === 'all' || e.member === member),
    state.quotes,
    state.balances.filter((e) => member === 'all' || e.member === member),
    asOf ?? '',
  );
  const contribution = Number(cash),
    validCash =
      cash !== '' && Number.isFinite(contribution) && contribution >= 0 && contribution <= 1e12;
  const drift = saved ? allocationDrift(holdings, saved, validCash ? contribution : 0) : null;
  const total = kinds.reduce((n, k) => n + (weights[k] || 0), 0);
  return (
    <Panel
      title="Target allocation"
      description={`${privacy ? 'Selected owner' : scopeName} targets across all asset classes. The asset-class filter does not apply here; funds remain their own class rather than underlying equity or debt.`}
      action={
        saved && (
          <button
            className={button}
            disabled={readOnly || busy}
            onClick={() => setEditing(!editing)}
          >
            {editing ? 'Close editor' : 'Edit targets'}
          </button>
        )
      }
    >
      {editing && (
        <form
          className="flex flex-col gap-4 mb-6"
          onSubmit={(e) => {
            e.preventDefault();
            void run(
              { action: 'allocationTarget', target: { member, weights } },
              'Allocation targets saved',
              () => setEditing(false),
            );
          }}
        >
          <p className="text-sm text-(--sub)">
            Choose your own target percentages. They must total 100%; no preset investment mix is
            applied.
          </p>
          <div className={grid}>
            {kinds.map((kind) => (
              <Field key={kind} label={`${kindLabel[kind]} (%)`}>
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  required
                  disabled={readOnly}
                  value={Number.isFinite(weights[kind]) ? weights[kind] : ''}
                  onChange={(e) =>
                    setWeights({
                      ...weights,
                      [kind]: e.target.value === '' ? NaN : Number(e.target.value),
                    })
                  }
                />
              </Field>
            ))}
          </div>
          <p className="text-sm">Total: {total.toFixed(2)}%</p>
          {error}
          <div className="flex flex-wrap gap-3">
            <button
              className={primary}
              disabled={readOnly || busy || Math.abs(total - 100) > 0.000001}
            >
              Save targets
            </button>
            {saved && (
              <button
                type="button"
                className={button}
                disabled={readOnly || busy}
                onClick={() =>
                  void run({ action: 'clearAllocationTarget', member }, 'Targets cleared')
                }
              >
                Clear targets
              </button>
            )}
          </div>
        </form>
      )}
      {drift && (
        <>
          <div className="max-w-xs mb-4">
            <Field label="Explore adding new money (₹)">
              <input
                value={cash}
                type="number"
                min="0"
                max="1000000000000"
                step="0.01"
                onChange={(e) => setCash(e.target.value)}
              />
            </Field>
          </div>
          {!validCash && (
            <p role="alert" className="text-(--negative)">
              Enter a non-negative amount up to ₹1 trillion.
            </p>
          )}
          {!drift.actionable && (
            <p className="text-(--negative) mb-4">
              Some holdings have no valuation. Drift and allocation amounts are withheld until
              coverage is complete.
            </p>
          )}
          <Rows
            headers={[
              'Asset class',
              'Current value',
              'Current %',
              'Target %',
              'Drift (pp)',
              'Change to reach target',
              'New-money-only allocation',
            ]}
          >
            {drift.rows.map((r) => (
              <tr key={r.kind}>
                <td>{kindLabel[r.kind]}</td>
                <td>{fmtMoney(r.value, privacy)}</td>
                <td>
                  {privacy
                    ? '•••'
                    : drift.actionable && drift.total > 0
                      ? `${r.actual.toFixed(2)}%`
                      : '—'}
                </td>
                <td>{privacy ? '•••' : `${r.target.toFixed(2)}%`}</td>
                <td>
                  {privacy
                    ? '•••'
                    : drift.actionable && drift.total > 0
                      ? `${r.drift >= 0 ? '+' : ''}${r.drift.toFixed(2)}`
                      : '—'}
                </td>
                <td>{fmtMoney(drift.actionable && validCash ? r.adjustment : null, privacy)}</td>
                <td>{fmtMoney(drift.actionable && validCash ? r.contribution : null, privacy)}</td>
              </tr>
            ))}
          </Rows>
          <p className="text-xs text-(--sub) mt-4">
            Positive changes indicate a shortfall; negative changes indicate an excess.
            New-money-only amounts distribute the entered cash proportionally across shortfalls
            without selling, so they may not fully reach your targets. These are planning figures
            using saved prices; no trades are placed and taxes or transaction costs are not modeled.
          </p>
        </>
      )}
    </Panel>
  );
}
