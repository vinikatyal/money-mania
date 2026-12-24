'use client';
import { Plus } from 'lucide-react';
import { Empty, Panel, Status, fmtQty } from '../../components/ui/index';
import { replay } from '../../lib/domain/ledger';
import { keyOf, type Kind, type Snapshot } from '../../lib/domain/model';
export function Reconcile({
  state,
  member,
  bucket,
  privacy,
  name,
  onAdd,
}: {
  state: Snapshot;
  member: string;
  bucket: Kind | 'all';
  privacy: boolean;
  name: (id: string) => string;
  onAdd?: () => void;
}) {
  const balances = state.balances.filter(
    (b) => (member === 'all' || b.member === member) && (bucket === 'all' || b.kind === bucket),
  );
  return (
    <Panel
      title="Statement reconciliation"
      description="Compare declared account units with the active ledger on that statement date."
      action={
        onAdd ? (
          <button
            className={
              'secondary inline-flex items-center justify-center gap-2 text-sm font-semibold whitespace-nowrap bg-(--surface) border border-solid border-(--border) [&:hover:not(:disabled)]:bg-(--hover) [&:hover:not(:disabled)]:border-(--muted) min-h-11 rounded-pill-sm shadow-none py-2.5 px-4'
            }
            onClick={onAdd}
          >
            <Plus size={16} /> Add balance
          </button>
        ) : undefined
      }
    >
      {balances.length ? (
        <div
          className={
            'table-scroll overflow-auto max-w-full [scrollbar-width:thin] [scrollbar-color:var(--border)_transparent] rounded-xl border border-solid border-(--border-light) [&_th]:bg-(--surface2) [&_th]:border-t-0 [&_th]:[border-top-style:none] [&_th]:[border-top-color:currentColor] [&_th]:text-(--sub) [&_th]:text-xs'
          }
        >
          <table>
            <thead>
              <tr>
                <th>Asset / account</th>
                <th>Statement date</th>
                <th
                  className={
                    'num [&:is(td)]:text-right [&:is(td)]:tabular-nums [&:is(th)]:text-right [&:is(th)]:tabular-nums'
                  }
                >
                  Statement units
                </th>
                <th
                  className={
                    'num [&:is(td)]:text-right [&:is(td)]:tabular-nums [&:is(th)]:text-right [&:is(th)]:tabular-nums'
                  }
                >
                  Ledger units
                </th>
                <th
                  className={
                    'num [&:is(td)]:text-right [&:is(td)]:tabular-nums [&:is(th)]:text-right [&:is(th)]:tabular-nums'
                  }
                >
                  Difference
                </th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {balances.map((b) => {
                const result = replay(state.entries, state.quotes, b.date),
                  units = result.holdings.find((h) => h.key === keyOf(b))?.units ?? 0,
                  uncertain = result.issues.some((i) =>
                    state.entries.some((e) => e.id === i.entry && keyOf(e) === keyOf(b)),
                  ),
                  match = Math.abs(units - b.units) < 1e-6;
                return (
                  <tr key={b.id}>
                    <td>
                      <b>{b.name || (b.kind === 'sgb' ? 'Sovereign Gold Bond' : b.symbol)}</b>
                      {b.name || b.kind === 'sgb' ? <small>{b.symbol}</small> : null}
                      <small>
                        {b.account} · {name(b.member)}
                      </small>
                    </td>
                    <td>{b.date}</td>
                    <td
                      className={
                        'num [&:is(td)]:text-right [&:is(td)]:tabular-nums [&:is(th)]:text-right [&:is(th)]:tabular-nums'
                      }
                    >
                      {fmtQty(b.units, privacy)}
                    </td>
                    <td
                      className={
                        'num [&:is(td)]:text-right [&:is(td)]:tabular-nums [&:is(th)]:text-right [&:is(th)]:tabular-nums'
                      }
                    >
                      {uncertain ? '—' : fmtQty(units, privacy)}
                    </td>
                    <td
                      className={
                        'num [&:is(td)]:text-right [&:is(td)]:tabular-nums [&:is(th)]:text-right [&:is(th)]:tabular-nums'
                      }
                    >
                      {uncertain ? '—' : fmtQty(units - b.units, privacy)}
                    </td>
                    <td>
                      <Status
                        text={uncertain ? 'Incomplete ledger' : match ? 'Match' : 'Mismatch'}
                        tone={match && !uncertain ? 'good' : 'warn'}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty
          text="No statement balances checked yet."
          action={
            onAdd ? (
              <button
                className={
                  'secondary inline-flex items-center justify-center gap-2 text-sm font-semibold whitespace-nowrap bg-(--surface) border border-solid border-(--border) [&:hover:not(:disabled)]:bg-(--hover) [&:hover:not(:disabled)]:border-(--muted) min-h-11 rounded-pill-sm shadow-none py-2.5 px-4'
                }
                onClick={onAdd}
              >
                Add first balance
              </button>
            ) : undefined
          }
        />
      )}
    </Panel>
  );
}
