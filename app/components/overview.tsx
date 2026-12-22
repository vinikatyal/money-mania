'use client';
import { useMemo, useState } from 'react';
import { ArrowRight, ChevronRight, Clock3, Info } from 'lucide-react';
import { type Entry, type Quote, type Holding, kinds, kindLabel, today } from '../../lib/model';
import { replay } from '../../lib/ledger';
import {
  Panel,
  Metric,
  Health,
  Empty,
  Trend,
  HoldingTable,
  ValueChart,
  fmtMoney,
  fmtPct,
  palette,
  sum,
} from './ui';
export function Overview({
  entries,
  quotes,
  result,
  holdings,
  privacy,
  dark,
  name,
  go,
  select,
  add,
}: {
  entries: Entry[];
  quotes: Quote[];
  result: ReturnType<typeof replay>;
  holdings: Holding[];
  privacy: boolean;
  dark: boolean;
  name: (id: string) => string;
  go: (page: string) => void;
  select: (key: string) => void;
  add: () => void;
}) {
  const [period, setPeriod] = useState('1Y');
  const value = sum(holdings.map((h) => h.value ?? 0)),
    cost = sum(holdings.map((h) => h.cost)),
    pricedCost = sum(holdings.filter((h) => h.value !== null).map((h) => h.cost)),
    gain = value - pricedCost,
    missing = holdings.filter((h) => h.price === null),
    returns = pricedCost ? (gain / pricedCost) * 100 : null;
  const now = today(),
    fy = Number(now.slice(0, 4)) - (Number(now.slice(5, 7)) < 4 ? 1 : 0),
    gains = result.gains.filter((g) => g.date >= `${fy}-04-01` && g.date < `${fy + 1}-04-01`),
    realized = sum(gains.map((g) => g.gain));
  const alloc = kinds
    .map((kind, i) => ({
      kind,
      label: kindLabel[kind],
      color: palette[i],
      value: sum(holdings.filter((h) => h.kind === kind).map((h) => h.value ?? 0)),
    }))
    .filter((x) => x.value > 0)
    .sort((a, b) => b.value - a.value);
  let progress = 0;
  const gradient = alloc
    .map((a) => {
      const start = progress;
      progress += (a.value / value) * 100;
      return `${a.color} ${start}% ${progress}%`;
    })
    .join(',');
  const points = useMemo(() => {
    const date = new Date();
    if (period === '3M') date.setMonth(date.getMonth() - 3);
    else date.setFullYear(date.getFullYear() - 1);
    const cutoff = period === 'ALL' ? '0000-00-00' : date.toISOString().slice(0, 10),
      symbolSet = new Set(entries.map((e) => e.kind + '|' + e.symbol)),
      dates = [
        ...new Set([
          cutoff,
          ...entries.map((e) => e.date),
          ...quotes.filter((q) => symbolSet.has(q.kind + '|' + q.symbol)).map((q) => q.date),
          today(),
        ]),
      ]
        .filter((d) => d >= cutoff && d <= today() && d !== '0000-00-00')
        .sort();
    return dates.map((date) => ({
      date,
      value: sum(replay(entries, quotes, date).holdings.map((h) => h.value ?? 0)),
    }));
  }, [entries, quotes, period]);
  const stale = holdings.filter(
    (h) => h.priceDate && Date.parse(today()) - Date.parse(h.priceDate) > 7 * 86400000,
  );
  return (
    <>
      <div className="metrics">
        <Metric
          hero
          label={missing.length ? 'Portfolio value · priced only' : 'Portfolio value'}
          value={fmtMoney(value, privacy)}
          note={
            <>
              <Trend value={returns} privacy={privacy} />
              <span>unrealized return</span>
            </>
          }
        />
        <Metric
          label="Invested cost"
          value={fmtMoney(cost, privacy)}
          note={
            <>
              <span className="muted-dot" />
              {holdings.length} open positions
            </>
          }
        />
        <Metric
          label="Unrealized P&L"
          value={fmtMoney(gain, privacy)}
          tone={gain >= 0 ? 'positive' : 'negative'}
          note={
            <>
              <Trend value={returns} privacy={privacy} />
              <span>on priced holdings</span>
            </>
          }
        />
        <Metric
          label={`Realized gains · FY ${fy}–${String(fy + 1).slice(2)}`}
          value={fmtMoney(realized, privacy)}
          tone={realized >= 0 ? 'positive' : 'negative'}
          note={<>{gains.length} matched sale lots</>}
        />
      </div>
      <div className="overview-grid">
        <Panel
          title="Portfolio value history"
          description="Historical valuations in INR"
          action={
            <div className="segments">
              {['3M', '1Y', 'ALL'].map((p) => (
                <button
                  key={p}
                  className={period === p ? 'selected' : ''}
                  onClick={() => setPeriod(p)}
                >
                  {p === 'ALL' ? 'All' : p}
                </button>
              ))}
            </div>
          }
        >
          <div className="chart-heading">
            <strong>{fmtMoney(value, privacy)}</strong>
            <span className="chart-label">
              <span className="green-dot" /> Marked portfolio value
            </span>
          </div>
          <ValueChart points={value ? points : []} privacy={privacy} dark={dark} />
          <div className="footnote">
            <Info size={13} /> Includes recorded prices only. This is a value history, not a
            time-weighted return.
          </div>
        </Panel>
        <Panel
          title="Asset allocation"
          description="By market value"
          action={
            <button className="text-button" onClick={() => go('Allocation')}>
              Details <ChevronRight size={15} />
            </button>
          }
        >
          {alloc.length ? (
            <>
              <div className="donut-area">
                <div className="donut" style={{ background: `conic-gradient(${gradient})` }}>
                  <div className="donut-hole">
                    <span>Total value</span>
                    <b>{fmtMoney(value, privacy)}</b>
                    <small>{alloc.length} asset classes</small>
                  </div>
                </div>
              </div>
              <div className="legend">
                {alloc.map((a) => (
                  <div key={a.kind}>
                    <span className="legend-dot" style={{ background: a.color }} />
                    <span>{a.label}</span>
                    <b>{privacy ? '•••' : ((a.value / value) * 100).toFixed(1) + '%'}</b>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <Empty text="No priced assets yet." />
          )}
        </Panel>
      </div>
      <div className="lower-grid">
        <Panel
          title="Top holdings"
          description="Largest by market value"
          action={
            <button className="text-button" onClick={() => go('Holdings')}>
              All holdings <ChevronRight size={16} />
            </button>
          }
        >
          <HoldingTable
            holdings={holdings.slice(0, 5)}
            privacy={privacy}
            name={name}
            onSelect={select}
            onAdd={add}
            compact
          />
        </Panel>
        <Panel
          title="Data health"
          description="Coverage and ledger quality"
          className="health-panel"
        >
          <Health
            good={!missing.length}
            title={
              missing.length
                ? `${missing.length} holding${missing.length === 1 ? '' : 's'} without prices`
                : 'All holdings priced'
            }
            description={
              missing.length
                ? 'Add prices to include these holdings in valuations.'
                : 'Every open position has a recorded price or balance.'
            }
          />
          <Health
            good={!result.issues.length}
            title={
              result.issues.length
                ? `${result.issues.length} unmatched disposals`
                : 'No unmatched disposals'
            }
            description="Acquisition and FIFO matching"
          />
          <Health
            good={!stale.length}
            title={
              stale.length ? `${stale.length} quotes older than 7 days` : 'No stale dated quotes'
            }
            description="Recorded price freshness"
          />
          <button className="secondary full" onClick={() => go('Data quality')}>
            Review data quality <ArrowRight size={16} />
          </button>
        </Panel>
      </div>
    </>
  );
}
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
