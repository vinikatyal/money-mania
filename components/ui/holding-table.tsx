'use client';
import { ChevronRight } from 'lucide-react';
import { kindLabel, kinds, type Holding } from '../../lib/domain/model';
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
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            <th>Holding</th>
            {!compact && (
              <>
                <th>Owner / account</th>
                <th className="num">Units</th>
                <th className="num">Avg. cost</th>
                <th className="num">Price / NAV</th>
              </>
            )}
            <th className="num">Market value</th>
            <th className="num">Unrealized P&L</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {holdings.map((h) => (
            <tr key={h.key} className="clickable" onClick={() => onSelect(h.key)}>
              <td>
                <button
                  className="asset-button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelect(h.key);
                  }}
                >
                  <span
                    className="asset-icon"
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
                  <td className="num">{fmtQty(h.units, privacy)}</td>
                  <td className="num">
                    {fmtMoney(h.cost === null ? null : h.cost / h.units, privacy, true)}
                  </td>
                  <td className="num">{fmtMoney(h.price, privacy, true)}</td>
                </>
              )}
              <td className="num strong">{fmtMoney(h.value, privacy)}</td>
              <td
                className={'num ' + (h.gain === null ? '' : h.gain >= 0 ? 'positive' : 'negative')}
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
                <ChevronRight size={15} className="muted" />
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
              <button className="secondary" onClick={onAdd}>
                Add transaction
              </button>
            ) : undefined
          }
        />
      )}
    </div>
  );
}
