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
          <button className="secondary" onClick={onAdd}>
            <Plus size={16} /> Add balance
          </button>
        ) : undefined
      }
    >
      {balances.length ? (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Asset / account</th>
                <th>Statement date</th>
                <th className="num">Statement units</th>
                <th className="num">Ledger units</th>
                <th className="num">Difference</th>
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
                    <td className="num">{fmtQty(b.units, privacy)}</td>
                    <td className="num">{uncertain ? '—' : fmtQty(units, privacy)}</td>
                    <td className="num">{uncertain ? '—' : fmtQty(units - b.units, privacy)}</td>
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
              <button className="secondary" onClick={onAdd}>
                Add first balance
              </button>
            ) : undefined
          }
        />
      )}
    </Panel>
  );
}
