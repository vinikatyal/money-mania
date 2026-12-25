'use client';
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Empty, Field, Metric, Panel, fmtMoney } from '../../components/ui/index';
import { performance } from '../../lib/domain/performance';
import { isDate, keyOf, today } from '../../lib/domain/model';
import { useWorkspace } from '../workspace/workspace-context';
import { button, grid, Rows } from './shared';
export function PerformanceView() {
  const { state, scoped, scopedBalances, privacy, name, asOf } = useWorkspace();
  const [end, setEnd] = useState('');
  const date = isDate(end) && end <= today() ? end : (asOf ?? today());
  const s = useMemo(
    () => ({ entries: scoped, balances: scopedBalances, quotes: state.quotes }),
    [scoped, scopedBalances, state.quotes],
  );
  const result = useMemo(() => performance(s, date), [s, date]);
  const positions = useMemo(() => {
    const identities = new Map(
      [...scoped, ...scopedBalances].filter((e) => e.date <= date).map((e) => [keyOf(e), e]),
    );
    return [...identities].map(([key, e]) => ({
      key,
      name: e.name || e.symbol,
      member: e.member,
      account: e.account,
      result: performance(
        {
          entries: scoped.filter((e) => keyOf(e) === key),
          balances: scopedBalances.filter((e) => keyOf(e) === key),
          quotes: state.quotes,
        },
        date,
      ),
    }));
  }, [scoped, scopedBalances, state.quotes, date]);
  const rate = (value: number | null) =>
    privacy ? '•••%' : value === null ? 'Unavailable' : `${(value * 100).toFixed(2)}%`;
  return (
    <div className="flex flex-col gap-6">
      <Panel
        title="Money-weighted performance"
        description="Since the first recorded investment, using dated contributions, withdrawals, cash income and ending values. This covers invested assets; uninvested cash is not tracked."
        action={
          <Link href="/prices" className={button}>
            Refresh valuations
          </Link>
        }
      >
        <div className="max-w-xs">
          <Field label="Value portfolio as of">
            <input
              type="date"
              value={end || date}
              max={today()}
              onChange={(e) => setEnd(e.target.value)}
            />
          </Field>
        </div>
        <p className="text-xs text-(--sub) mt-4">
          XIRR is annualized using actual days / 365. Transfers between your investments on the same
          day net out. Credited FD/EPF/PPF interest stays inside the ending balance and is not
          counted again as a payout.
        </p>
      </Panel>
      <div className={grid}>
        <Metric
          label="XIRR · annualized"
          value={rate(result.rate)}
          note={
            result.reason ??
            `Based on recorded cash flows and saved valuations${result.notes.length ? ' · estimated' : ''}`
          }
        />
        <Metric
          label="Net investment gain"
          value={fmtMoney(result.netGain, privacy)}
          note="Ending value + receipts − investments, including recorded fees"
        />
        <Metric
          label="Recorded investments"
          value={fmtMoney(result.invested, privacy)}
          note="Purchases, opening lots and contributions"
        />
        <Metric
          label="Recorded receipts"
          value={fmtMoney(result.received, privacy)}
          note="Sales, withdrawals and income paid out"
        />
      </div>
      {(result.blockers.length > 0 || result.notes.length > 0) && (
        <Panel
          title="Calculation coverage"
          description="Missing history or valuations can prevent a reliable return calculation."
        >
          {[...result.blockers, ...result.notes].map((note) => (
            <p key={note} className="text-sm text-(--sub) mb-3">
              {note}
            </p>
          ))}
        </Panel>
      )}
      <Panel
        title="Returns by holding"
        description="Includes closed positions with recorded history. Figures use the current owner and asset filters."
      >
        <Rows headers={['Holding', 'Owner / account', 'XIRR', 'Net gain', 'Coverage']}>
          {positions.map((p) => (
            <tr key={p.key}>
              <td>{privacy ? 'Holding' : p.name}</td>
              <td>
                {privacy ? '•••' : name(p.member)}
                <small>{privacy ? '•••' : p.account}</small>
              </td>
              <td>{rate(p.result.rate)}</td>
              <td>{fmtMoney(p.result.netGain, privacy)}</td>
              <td className="max-w-sm">
                {p.result.reason ??
                  (p.result.notes.length ? 'Estimated · saved values' : 'Recorded cash flows')}
              </td>
            </tr>
          ))}
        </Rows>
        {!positions.length && (
          <Empty text="Record investments and ending valuations to calculate returns." />
        )}
        <p className="text-xs text-(--sub) mt-4">
          When aggregated cash flows switch direction more than once, XIRR is withheld because
          multiple solutions may exist. A short-period annualized return can be large. This is not
          time-weighted performance.
        </p>
      </Panel>
    </div>
  );
}
