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
      <div
        className={
          'table-toolbar flex justify-between items-center gap-3.5 pt-0 pb-4 px-5 max-mobile:flex-col max-mobile:items-stretch max-mobile:pb-3 max-mobile:px-3.25 max-mobile:gap-2.25'
        }
      >
        <div
          className={
            'tabs flex gap-1.25 items-center max-w-full overflow-auto [&_button]:py-2.25 [&_button]:px-3.25 [&_button]:rounded-control-lg [&_button]:font-semibold [&_button]:text-(--sub) [&_button]:text-sm [&_button]:whitespace-nowrap [&_button]:min-h-10.25 [&_button.selected]:bg-(--soft-blue) [&_button.selected]:text-(--brand) [&_button:hover]:bg-(--hover) max-mobile:[&_button]:py-2 max-mobile:[&_button]:px-2.25 max-mobile:[&_button]:text-xs max-mobile:[&_button]:min-h-11'
          }
        >
          {['Positions', 'Open lots'].map((t) => (
            <button key={t} className={t === tab ? 'selected' : ''} onClick={() => setTab(t)}>
              {t}
            </button>
          ))}
        </div>
        <div
          className={
            'search-field flex items-center gap-2 border border-solid border-(--border) py-0 px-3 text-(--sub) bg-(--surface) [&_input]:border-0 [&_input]:border-none [&_input]:border-current [&_input]:p-0 [&_input]:h-10 [&_input]:w-55 [&_input]:[outline:none] [&_input]:bg-transparent [&:focus-within]:[outline:2px_solid_var(--focus)] [&:focus-within]:[outline-offset:1px] [&_input:focus-visible]:[outline:none] max-mobile:[&_input]:w-full rounded-xl'
          }
        >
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
        <div
          className={
            'table-scroll overflow-auto max-w-full [scrollbar-width:thin] [scrollbar-color:var(--border)_transparent] rounded-xl border border-solid border-(--border-light) [&_th]:bg-(--surface2) [&_th]:border-t-0 [&_th]:[border-top-style:none] [&_th]:[border-top-color:currentColor] [&_th]:text-(--sub) [&_th]:text-xs'
          }
        >
          <table>
            <thead>
              <tr>
                <th>Holding</th>
                <th>Owner</th>
                <th>Acquired</th>
                <th
                  className={
                    'num [&:is(td)]:text-right [&:is(td)]:tabular-nums [&:is(th)]:text-right [&:is(th)]:tabular-nums'
                  }
                >
                  Open units
                </th>
                <th
                  className={
                    'num [&:is(td)]:text-right [&:is(td)]:tabular-nums [&:is(th)]:text-right [&:is(th)]:tabular-nums'
                  }
                >
                  Cost basis
                </th>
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
                    <td
                      className={
                        'num [&:is(td)]:text-right [&:is(td)]:tabular-nums [&:is(th)]:text-right [&:is(th)]:tabular-nums'
                      }
                    >
                      {fmtQty(l.units, privacy)}
                    </td>
                    <td
                      className={
                        'num [&:is(td)]:text-right [&:is(td)]:tabular-nums [&:is(th)]:text-right [&:is(th)]:tabular-nums'
                      }
                    >
                      {fmtMoney(l.cost, privacy)}
                    </td>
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
