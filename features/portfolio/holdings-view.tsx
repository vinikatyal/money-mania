'use client';
import { Search } from 'lucide-react';
import { Empty, fmtMoney, fmtQty, HoldingTable, Panel } from '../../components/ui/index';
import { useWorkspace } from '../workspace/workspace-context';
export function HoldingsView() {
  const {
    privacy,
    tab,
    search,
    readOnly,
    holdings,
    name,
    filtered,
    add,
    setSelected,
    setTab,
    setSearch,
  } = useWorkspace();
  return (
    <Panel
      title="Portfolio holdings"
      description={`${holdings.length} open positions across your selected accounts`}
    >
      <div className="table-toolbar">
        <div className="tabs">
          {['Positions', 'Open lots'].map((t) => (
            <button key={t} className={t === tab ? 'selected' : ''} onClick={() => setTab(t)}>
              {t}
            </button>
          ))}
        </div>
        <div className="search-field">
          <Search size={17} />
          <input
            aria-label="Search holdings"
            placeholder="Search holdings…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>
      {tab === 'Positions' ? (
        <HoldingTable
          holdings={filtered}
          privacy={privacy}
          name={name}
          onSelect={setSelected}
          onAdd={readOnly ? undefined : add}
        />
      ) : (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Holding</th>
                <th>Owner</th>
                <th>Acquired</th>
                <th className="num">Open units</th>
                <th className="num">Cost basis</th>
              </tr>
            </thead>
            <tbody>
              {filtered.flatMap((h) =>
                h.lots.map((l) => (
                  <tr key={l.id}>
                    <td>
                      <b>{h.name}</b>
                      <small>{h.account}</small>
                    </td>
                    <td>{name(h.member)}</td>
                    <td>{l.date}</td>
                    <td className="num">{fmtQty(l.units, privacy)}</td>
                    <td className="num">{fmtMoney(l.cost, privacy)}</td>
                  </tr>
                )),
              )}
            </tbody>
          </table>
          {!filtered.some((h) => h.lots.length) && <Empty text="No recorded open lots." />}
        </div>
      )}
    </Panel>
  );
}
