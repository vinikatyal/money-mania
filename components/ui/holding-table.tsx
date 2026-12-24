'use client';
import { ChevronRight } from 'lucide-react';
import { fixed, kindLabel, kinds, type Holding } from '../../lib/domain/model';
import { fmtMoney, fmtPct, fmtQty, palette } from '../../lib/utils/formatting';
import { Empty } from './primitives';
export function HoldingTable({
  holdings,
  privacy,
  name,
  onSelect,
  compact = false,
  onAdd,
}: {
  holdings: Holding[];
  privacy: boolean;
  name: (id: string) => string;
  onSelect: (key: string) => void;
  compact?: boolean;
  onAdd?: () => void;
}) {
  return (
    <div
      className={
        'table-scroll overflow-auto max-w-full [scrollbar-width:thin] [scrollbar-color:var(--border)_transparent] rounded-xl border border-solid border-(--border-light) [&_th]:bg-(--surface2) [&_th]:border-t-0 [&_th]:[border-top-style:none] [&_th]:[border-top-color:currentColor] [&_th]:text-(--sub) [&_th]:text-xs'
      }
    >
      <table>
        <thead>
          <tr>
            <th>Holding</th>
            {!compact && (
              <>
                <th>Owner / account</th>
                <th
                  className={
                    'num [&:is(td)]:text-right [&:is(td)]:tabular-nums [&:is(th)]:text-right [&:is(th)]:tabular-nums'
                  }
                >
                  Units
                </th>
                <th
                  className={
                    'num [&:is(td)]:text-right [&:is(td)]:tabular-nums [&:is(th)]:text-right [&:is(th)]:tabular-nums'
                  }
                >
                  Avg. cost
                </th>
                <th
                  className={
                    'num [&:is(td)]:text-right [&:is(td)]:tabular-nums [&:is(th)]:text-right [&:is(th)]:tabular-nums'
                  }
                >
                  Price / NAV
                </th>
              </>
            )}
            <th
              className={
                'num [&:is(td)]:text-right [&:is(td)]:tabular-nums [&:is(th)]:text-right [&:is(th)]:tabular-nums'
              }
            >
              Current value
            </th>
            <th
              className={
                'num [&:is(td)]:text-right [&:is(td)]:tabular-nums [&:is(th)]:text-right [&:is(th)]:tabular-nums'
              }
            >
              Unrealized P&L
            </th>
            <th />
          </tr>
        </thead>
        <tbody>
          {holdings.map((h) => (
            <tr
              key={h.key}
              className={
                'clickable [&:is(tr)]:cursor-pointer [&:is(tr)]:[transition:background-color_0.16s] [&:is(tr):hover]:bg-(--hover) [&:is(tr):focus-within]:bg-(--hover)'
              }
              onClick={() => onSelect(h.key)}
            >
              <td>
                <button
                  className={
                    'asset-button flex gap-2.75 items-center text-left p-0 max-w-full min-w-0 min-h-11 [&_b]:block [&_b]:max-w-asset-full [&_b]:overflow-hidden [&_b]:text-ellipsis [&_b]:font-semibold [&_small]:max-w-asset-full [&_small]:overflow-hidden [&_small]:text-ellipsis max-mobile:gap-1.75 [&_b]:text-sm'
                  }
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelect(h.key);
                  }}
                >
                  <span
                    className={
                      'asset-icon w-9.5 h-9.5 grid place-items-center text-xs font-bold tracking-asset shrink-0 max-mobile:w-8 max-mobile:h-8 max-mobile:text-label rounded-circle'
                    }
                    style={{
                      color: palette[kinds.indexOf(h.kind)],
                      background: palette[kinds.indexOf(h.kind)] + '18',
                    }}
                  >
                    {h.symbol.replace(/[^a-zA-Z]/g, '').slice(0, 2) || 'AS'}
                  </span>
                  <span>
                    <b title={h.name}>{h.name}</b>
                    <small>
                      {kindLabel[h.kind]} · {h.symbol}
                      {h.statementDate ? ' · Statement balance' : ''}
                    </small>
                  </span>
                </button>
              </td>
              {!compact && (
                <>
                  <td>
                    {name(h.member)}
                    <small>{h.account}</small>
                  </td>
                  <td
                    className={
                      'num [&:is(td)]:text-right [&:is(td)]:tabular-nums [&:is(th)]:text-right [&:is(th)]:tabular-nums'
                    }
                  >
                    {fixed(h.kind) ? '—' : fmtQty(h.units, privacy)}
                  </td>
                  <td
                    className={
                      'num [&:is(td)]:text-right [&:is(td)]:tabular-nums [&:is(th)]:text-right [&:is(th)]:tabular-nums'
                    }
                  >
                    {fixed(h.kind)
                      ? '—'
                      : fmtMoney(h.cost === null ? null : h.cost / h.units, privacy, true)}
                  </td>
                  <td
                    className={
                      'num [&:is(td)]:text-right [&:is(td)]:tabular-nums [&:is(th)]:text-right [&:is(th)]:tabular-nums'
                    }
                  >
                    {fixed(h.kind) ? '—' : fmtMoney(h.price, privacy, true)}
                  </td>
                </>
              )}
              <td
                className={
                  'num strong font-bold [&:is(td)]:text-right [&:is(td)]:tabular-nums [&:is(th)]:text-right [&:is(th)]:tabular-nums'
                }
              >
                {fmtMoney(h.value, privacy)}
              </td>
              <td
                className={
                  'num [&:is(td)]:text-right [&:is(td)]:tabular-nums [&:is(th)]:text-right [&:is(th)]:tabular-nums ' +
                  (h.gain === null
                    ? ''
                    : h.gain >= 0
                      ? 'positive text-(--positive)!'
                      : 'negative text-(--negative)!')
                }
              >
                {fmtMoney(h.gain, privacy)}
                <small>
                  {h.gain === null
                    ? h.cost === null
                      ? 'Unknown cost'
                      : 'Missing quote'
                    : fmtPct(h.cost ? (h.gain / h.cost) * 100 : null, privacy)}
                </small>
              </td>
              <td>
                <ChevronRight size={15} className={'muted text-(--sub)'} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {!holdings.length && (
        <Empty
          text="No holdings match this selection."
          action={
            onAdd ? (
              <button
                className={
                  'secondary inline-flex items-center justify-center gap-2 text-sm font-semibold whitespace-nowrap bg-(--surface) border border-solid border-(--border) [&:hover:not(:disabled)]:bg-(--hover) [&:hover:not(:disabled)]:border-(--muted) min-h-11 rounded-pill-sm shadow-none py-2.5 px-4'
                }
                onClick={onAdd}
              >
                Add transaction
              </button>
            ) : undefined
          }
        />
      )}
    </div>
  );
}
