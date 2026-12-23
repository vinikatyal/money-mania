'use client';
import { Info } from 'lucide-react';
import { Empty, Panel, fmtMoney, palette, sum } from '../../components/ui/index';
import { type Holding, kindLabel, kinds } from '../../lib/domain/model';
export function Allocation({ holdings, privacy }: { holdings: Holding[]; privacy: boolean }) {
  const value = sum(holdings.map((h) => h.value ?? 0));
  const rows = kinds
    .map((kind, i) => ({
      kind,
      color: palette[i],
      value: sum(holdings.filter((h) => h.kind === kind).map((h) => h.value ?? 0)),
      count: holdings.filter((h) => h.kind === kind).length,
    }))
    .filter((r) => r.count)
    .sort((a, b) => b.value - a.value);
  return (
    <Panel title="Asset-class exposure" description="Weights based on priced positions only.">
      {rows.length ? (
        <div className="allocation-list">
          {rows.map((r) => (
            <div key={r.kind}>
              <div className="allocation-line">
                <span className="legend-dot" style={{ background: r.color }} />
                <b>{kindLabel[r.kind]}</b>
                <span className="muted">{r.count} positions</span>
                <strong>{fmtMoney(r.value, privacy)}</strong>
                <span>
                  {privacy ? '•••' : value ? ((r.value / value) * 100).toFixed(1) + '%' : '—'}
                </span>
              </div>
              <div className="bar-track">
                <div
                  style={{ width: `${value ? (r.value / value) * 100 : 0}%`, background: r.color }}
                />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <Empty text="No asset allocations to display." />
      )}
      <p className="footnote">
        <Info size={14} /> Constituent-level look-through and mutual-fund overlap are not available
        in this version.
      </p>
    </Panel>
  );
}
