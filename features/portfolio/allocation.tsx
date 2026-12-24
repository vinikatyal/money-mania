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
        <div
          className={
            'allocation-list pt-1 pb-3.75 px-5 grid max-mobile:pt-0 max-mobile:px-3.5 gap-6.25'
          }
        >
          {rows.map((r) => (
            <div key={r.kind}>
              <div
                className={
                  'allocation-line flex items-center gap-2.5 mb-2.75 [&_b]:flex-1 [&_b]:text-base [&_.muted]:text-xs [&_strong]:min-w-27.5 [&_strong]:text-right [&>span:last-child]:min-w-14.5 [&>span:last-child]:text-right [&>span:last-child]:text-(--sub) [&>span:last-child]:tabular-nums max-mobile:gap-1.75 max-mobile:[&_b]:text-sm max-mobile:[&_.muted]:hidden max-mobile:[&_strong]:min-w-0 max-mobile:[&_strong]:text-xs max-mobile:[&>span:last-child]:min-w-10.75 max-mobile:[&>span:last-child]:text-label'
                }
              >
                <span
                  className={
                    'legend-dot inline-block shrink-0 [background:#18b786] w-2.5 h-2.5 rounded-sm'
                  }
                  style={{ background: r.color }}
                />
                <b>{kindLabel[r.kind]}</b>
                <span className={'muted text-(--sub)'}>{r.count} positions</span>
                <strong>{fmtMoney(r.value, privacy)}</strong>
                <span>
                  {privacy ? '•••' : value ? ((r.value / value) * 100).toFixed(1) + '%' : '—'}
                </span>
              </div>
              <div
                className={
                  'bar-track bg-(--border-light) overflow-hidden [&>div]:h-full [&>div]:rounded-control-sm h-3 rounded-lg'
                }
              >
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
      <p
        className={
          'footnote text-label-lg text-(--sub) flex items-start gap-1.75 leading-normal pt-3 pb-4.75 px-5'
        }
      >
        <Info size={14} /> Constituent-level look-through and mutual-fund overlap are not available
        in this version.
      </p>
    </Panel>
  );
}
