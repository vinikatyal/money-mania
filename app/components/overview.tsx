'use client';
import { useMemo, useState } from 'react';
import {
  ArrowRight,
  ChevronRight,
  Info,
  Wallet,
  TrendingUp,
  ReceiptText,
  ChartNoAxesCombined,
} from 'lucide-react';
import {
  type Entry,
  type Quote,
  type Holding,
  type Balance,
  kinds,
  kindLabel,
  today,
} from '../../lib/model';
import { replay, portfolioHoldings } from '../../lib/ledger';
import type { PageId } from '../navigation';
import {
  Panel,
  Health,
  Empty,
  Trend,
  HoldingTable,
  ValueChart,
  fmtMoney,
  palette,
  sum,
} from './ui';
export function Overview({
  entries,
  balances,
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
  balances: Balance[];
  quotes: Quote[];
  result: ReturnType<typeof replay>;
  holdings: Holding[];
  privacy: boolean;
  dark: boolean;
  name: (id: string) => string;
  go: (page: PageId) => void;
  select: (key: string) => void;
  add?: () => void;
}) {
  const [period, setPeriod] = useState('1Y');
  const value = sum(holdings.map((h) => h.value ?? 0)),
    known = holdings.filter((h) => h.cost !== null),
    unknown = holdings.length - known.length,
    priced = known.filter((h) => h.gain !== null),
    cost = known.length || !holdings.length ? sum(known.map((h) => h.cost ?? 0)) : null,
    pricedCost = sum(priced.map((h) => h.cost ?? 0)),
    gain = priced.length || !holdings.length ? sum(priced.map((h) => h.gain ?? 0)) : null,
    missing = holdings.filter((h) => h.price === null),
    returns = pricedCost && gain !== null ? (gain / pricedCost) * 100 : null;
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
  const points = useMemo(() => {
    const date = new Date();
    if (period === '3M') date.setMonth(date.getMonth() - 3);
    else date.setFullYear(date.getFullYear() - 1);
    const cutoff = period === 'ALL' ? '0000-00-00' : date.toISOString().slice(0, 10),
      symbolSet = new Set([...entries, ...balances].map((e) => e.kind + '|' + e.symbol)),
      dates = [
        ...new Set([
          cutoff,
          ...entries.map((e) => e.date),
          ...balances.map((b) => b.date),
          ...quotes.filter((q) => symbolSet.has(q.kind + '|' + q.symbol)).map((q) => q.date),
          today(),
        ]),
      ]
        .filter((d) => d >= cutoff && d <= today() && d !== '0000-00-00')
        .sort();
    return dates.map((date) => ({
      date,
      value: sum(portfolioHoldings(entries, quotes, balances, date).map((h) => h.value ?? 0)),
    }));
  }, [entries, quotes, balances, period]);
  const stale = holdings.filter(
    (h) => h.priceDate && Date.parse(today()) - Date.parse(h.priceDate) > 7 * 86400000,
  );
  const metrics = [
    {
      label: 'Invested cost',
      value: cost,
      icon: Wallet,
      note: unknown
        ? `Known cost only · ${unknown} positions incomplete`
        : 'Cost of open positions',
      tone: 'normal',
      color: 'sky',
    },
    {
      label: 'Unrealized P&L',
      value: gain,
      icon: TrendingUp,
      note: unknown ? 'Only positions with known costs' : 'On priced holdings',
      tone: gain === null ? 'normal' : gain >= 0 ? 'positive' : 'negative',
      trend: true,
      color: 'peach',
    },
    {
      label: 'Realized gains',
      value: realized,
      icon: ReceiptText,
      note: `FY ${fy}–${String(fy + 1).slice(2)} · ${gains.length} matched lots`,
      tone: realized >= 0 ? 'positive' : 'negative',
      color: 'lavender',
    },
  ];
  return (
    <>
      <div className="dashboard-summary">
        <section className="balance-card" aria-labelledby="portfolio-value-heading">
          <div className="balance-top">
            <h2 id="portfolio-value-heading">
              {missing.length ? 'Portfolio value · priced only' : 'Total portfolio value'}
            </h2>
            <div className="balance-icon">
              <ChartNoAxesCombined size={24} strokeWidth={1.8} />
            </div>
          </div>
          <strong className="balance-amount">{fmtMoney(value, privacy)}</strong>
          <div className="balance-return">
            <Trend value={returns} privacy={privacy} />
            <span>{unknown ? 'Return on known costs only' : 'Unrealized return'}</span>
          </div>
          <div className="balance-bottom">
            <span>{holdings.length} open positions</span>
            <button type="button" onClick={() => go('holdings')} className="balance-link">
              View holdings <ArrowRight size={16} />
            </button>
          </div>
        </section>
        {metrics.map((m) => (
          <section className={'summary-card summary-' + m.color} key={m.label}>
            <div className="summary-card-top">
              <span>{m.label}</span>
              <div className="summary-icon">
                <m.icon size={22} strokeWidth={1.8} />
              </div>
            </div>
            <div className="summary-body">
              <strong className={m.tone}>{fmtMoney(m.value, privacy)}</strong>
              <div className="summary-note">
                {m.trend && <Trend value={returns} privacy={privacy} />}
                <span>{m.note}</span>
              </div>
            </div>
          </section>
        ))}
      </div>
      <div className="dashboard-detail-grid">
        <Panel
          title="Portfolio performance"
          description="Recorded market value and statement balances over time"
          className="performance-panel"
          action={
            <div className="segments chart-period" aria-label="Valuation history period">
              {['3M', '1Y', 'ALL'].map((p) => (
                <button
                  key={p}
                  className={period === p ? 'selected' : ''}
                  aria-pressed={period === p}
                  onClick={() => setPeriod(p)}
                >
                  {p === 'ALL' ? 'All time' : p}
                </button>
              ))}
            </div>
          }
        >
          <div className="performance-caption">
            <span>
              <i /> Portfolio value
            </span>
            <span>INR</span>
          </div>
          <ValueChart points={value ? points : []} privacy={privacy} dark={dark} />
          <p className="performance-note">
            <Info size={14} /> Recorded valuations only, not time-weighted returns.
          </p>
        </Panel>
        <Panel
          title="Asset allocation"
          description="Breakdown of priced portfolio"
          action={
            <button className="text-button" onClick={() => go('allocation')}>
              Details <ChevronRight size={16} />
            </button>
          }
          className="allocation-panel"
        >
          {alloc.length ? (
            <>
              <div className="allocation-summary">
                <div>
                  <b>{alloc.length}</b>
                  <span>asset classes</span>
                </div>
                <strong>{fmtMoney(value, privacy)}</strong>
              </div>
              <div
                className="allocation-strip"
                role="img"
                aria-label="Proportional asset allocation. Values are listed below."
              >
                {alloc.map((a) => (
                  <div
                    key={a.kind}
                    style={{ flexBasis: `${(a.value / value) * 100}%`, background: a.color }}
                  />
                ))}
              </div>
              <div className="allocation-legend">
                {alloc.map((a) => (
                  <div key={a.kind}>
                    <span className="legend-dot" style={{ background: a.color }} />
                    <span>{a.label}</span>
                    <strong>{fmtMoney(a.value, privacy)}</strong>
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
      <Panel
        title="Top holdings"
        description="Largest investments by market value"
        action={
          <button className="text-button" onClick={() => go('holdings')}>
            View holdings <ChevronRight size={16} />
          </button>
        }
        className="top-holdings-panel"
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
        title="Portfolio data health"
        description="Coverage and ledger quality"
        action={
          <button className="text-button" onClick={() => go('health')}>
            Review issues <ArrowRight size={16} />
          </button>
        }
        className="health-panel"
      >
        <div className="health-grid">
          <Health
            good={!missing.length}
            title={
              missing.length ? `${missing.length} holdings without prices` : 'All holdings priced'
            }
            description={
              missing.length
                ? 'Add valuations to include them in your portfolio.'
                : 'Every open position has a recorded price or balance.'
            }
          />
          {unknown > 0 && (
            <Health
              good={false}
              title={`${unknown} holdings without complete costs`}
              description="Add acquisition history to calculate gains."
            />
          )}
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
        </div>
      </Panel>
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
