'use client';
import {
  ArrowRight,
  ChartNoAxesCombined,
  ChevronRight,
  Info,
  ReceiptText,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  Empty,
  Health,
  HoldingTable,
  Panel,
  Trend,
  ValueChart,
  fmtMoney,
  palette,
  sum,
} from '../../components/ui/index';
import { portfolioHoldings, replay } from '../../lib/domain/ledger';
import {
  type Balance,
  type Entry,
  type Holding,
  type Quote,
  kindLabel,
  kinds,
  today,
} from '../../lib/domain/model';
import type { PageId } from '../workspace/navigation';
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
      <div
        className={
          'dashboard-summary grid grid-cols-[minmax(265px,_1.45fr)_repeat(3,_minmax(0,_1fr))] gap-3.5 max-desktop:grid-cols-[minmax(240px,_1.45fr)_repeat(3,_minmax(0,_1fr))] max-desktop:gap-3 max-laptop:grid-cols-[repeat(2,_minmax(0,_1fr))] max-mobile:grid-cols-[minmax(0,_1fr)_minmax(0,_1fr)] max-mobile:gap-2.5 max-narrow:grid-cols-[minmax(0,_1fr)]'
        }
      >
        <section
          className={
            'balance-card min-w-0 flex flex-col gap-2 pt-4.75 pb-3.75 px-5.5 bg-(--balance) text-(--balance-ink) rounded-3xl relative overflow-hidden max-desktop:p-4.5 max-mobile:[grid-column:1_/_-1] max-mobile:p-5 max-mobile:rounded-panel-lg max-mobile:gap-2.25 max-mobile:min-h-0'
          }
          aria-labelledby="portfolio-value-heading"
        >
          <div
            className={
              'balance-top flex justify-between items-center gap-2 [&_h2]:text-sm [&_h2]:font-demibold [&_h2]:leading-compact [&_h2]:m-0'
            }
          >
            <h2 id="portfolio-value-heading">
              {missing.length ? 'Portfolio value · priced only' : 'Total portfolio value'}
            </h2>
            <div
              className={
                'balance-icon w-9.5 h-9.5 grid place-items-center [background:#ffffff60] rounded-2xl shrink-0'
              }
            >
              <ChartNoAxesCombined size={24} strokeWidth={1.8} />
            </div>
          </div>
          <strong
            className={
              'balance-amount text-balance font-heavy leading-balance tracking-balance [overflow-wrap:anywhere] max-laptop:text-4xl max-mobile:text-hero'
            }
          >
            {fmtMoney(value, privacy)}
          </strong>
          <div
            className={
              "balance-return flex flex-wrap items-center gap-2 text-xs [&_.trend]:py-1.25 [&_.trend]:px-2.25 [&_.trend]:rounded-panel [&_.trend]:[background:#ffffff85] [&_.trend]:text-[#087b58]! [&_.trend.negative]:text-[#a12d3b]! [&_.trend.negative]:[background:#fff4ed] [:root[data-theme='dark']_&_.trend]:[background:#dcfff2]"
            }
          >
            <Trend value={returns} privacy={privacy} />
            <span>{unknown ? 'Return on known costs only' : 'Unrealized return'}</span>
          </div>
          <div
            className={
              'balance-bottom flex justify-between items-center flex-wrap gap-2 text-label mt-auto pt-2.25 border-t [border-top-style:solid] [border-top-color:#0d1b2a24]'
            }
          >
            <span>{holdings.length} open positions</span>
            <button
              type="button"
              onClick={() => go('holdings')}
              className={
                'balance-link inline-flex items-center gap-1.25 py-1.25 px-0 text-xs font-demibold text-[inherit] min-h-8 [&:hover]:underline'
              }
            >
              View holdings <ArrowRight size={16} />
            </button>
          </div>
        </section>
        {metrics.map((m) => (
          <section
            className={
              'summary-card min-w-0 bg-(--surface) items-stretch text-(--tile-ink) p-5 flex flex-col justify-between gap-5 border-0 border-none border-current rounded-3xl shadow-none [&.summary-sky]:bg-(--sky-card) [&.summary-peach]:bg-(--peach-card) [&.summary-lavender]:bg-(--lavender-card) [&_.trend]:text-label max-desktop:p-4 max-laptop:p-5 max-laptop:min-h-37.5 max-mobile:min-h-35.5 max-mobile:rounded-panel max-mobile:p-3.75 max-mobile:gap-3.5 max-mobile:[&.summary-sky]:[grid-column:1_/_-1] max-mobile:[&.summary-sky]:min-h-31.5 max-mobile:[&.summary-sky_.summary-body>strong]:text-3xl max-narrow:[&.summary-sky]:[grid-column:auto] max-narrow:min-h-30 ' +
              ({ sky: 'summary-sky', peach: 'summary-peach', lavender: 'summary-lavender' }[
                m.color
              ] ?? '')
            }
            key={m.label}
          >
            <div
              className={
                'summary-card-top flex justify-between items-center gap-2 [&>span]:text-sm [&>span]:font-semibold [&>span]:leading-compact max-desktop:items-start max-mobile:[&>span]:text-xs w-full [&>span]:text-left'
              }
            >
              <span>{m.label}</span>
              <div
                className={
                  "summary-icon grid place-items-center shrink-0 w-10 h-10 rounded-card-lg [background:#ffffff77] text-(--tile-ink) [:root[data-theme='dark']_&]:[background:#ffffff13] max-desktop:w-8.5 max-desktop:h-8.5 max-desktop:rounded-xl max-desktop:[&_svg]:w-4.75 max-desktop:[&_svg]:h-4.75 max-mobile:w-8 max-mobile:h-8"
                }
              >
                <m.icon size={22} strokeWidth={1.8} />
              </div>
            </div>
            <div
              className={
                'summary-body flex flex-col min-w-0 [&>span]:text-xs [&>span]:text-(--sub) [&>span]:font-medium [&>strong]:whitespace-normal [&>strong]:[overflow-wrap:anywhere] [&>strong]:tabular-nums gap-2.25 w-full [&>strong]:text-summary [&>strong]:font-display [&>strong]:tracking-title [&>strong]:leading-summary max-laptop:[&>strong]:text-title-lg max-mobile:[&>strong]:text-summary-mobile'
              }
            >
              <strong
                className={
                  m.tone === 'positive'
                    ? 'positive text-(--positive)!'
                    : m.tone === 'negative'
                      ? 'negative text-(--negative)!'
                      : ''
                }
              >
                {fmtMoney(m.value, privacy)}
              </strong>
              <div
                className={
                  'summary-note flex items-center flex-wrap gap-1.25 text-[inherit] opacity-[0.83] text-label'
                }
              >
                {m.trend && <Trend value={returns} privacy={privacy} />}
                <span>{m.note}</span>
              </div>
            </div>
          </section>
        ))}
      </div>
      <div
        className={
          'dashboard-detail-grid grid [&_th]:px-3 [&_td]:px-3 [&_.asset-button_b]:max-w-asset [&_.asset-button_small]:max-w-asset wide:[&_.asset-button_b]:max-w-asset-desktop wide:[&_.asset-button_small]:max-w-asset-desktop max-laptop:[&_.asset-button_b]:max-w-asset-laptop max-laptop:[&_.asset-button_small]:max-w-asset-laptop max-laptop:[&_th]:px-2.25 max-laptop:[&_td]:px-2.25 max-nav:[&_.asset-button_b]:max-w-asset-tablet max-nav:[&_.asset-button_small]:max-w-asset-tablet max-tablet:[&_.asset-button_b]:max-w-asset-wide max-tablet:[&_.asset-button_small]:max-w-asset-wide max-mobile:[&_.asset-button_b]:max-w-asset-mobile max-mobile:[&_.asset-button_small]:max-w-asset-mobile max-mobile:[&_th]:px-2 max-mobile:[&_td]:px-2 grid-cols-[minmax(0,_1.65fr)_minmax(300px,_1fr)] items-stretch gap-4.5 max-laptop:grid-cols-[minmax(0,_1.4fr)_minmax(275px,_1fr)] max-tablet:grid-cols-[minmax(0,_1fr)] max-tablet:gap-4'
        }
      >
        <Panel
          title="Portfolio performance"
          description="Recorded market value and statement balances over time"
          className={
            'performance-panel flex flex-col [&_.chart-canvas]:h-64.5 [&_.chart-canvas]:flex-1 [&_.chart-canvas]:min-h-58.75 max-tablet:[&_.chart-canvas]:min-h-55 max-tablet:[&_.chart-canvas]:h-60 max-mobile:[&_.chart-canvas]:min-h-53.5'
          }
          action={
            <div
              className={
                "segments chart-period flex gap-0.75 bg-(--surface2) border-0 border-none border-current p-0.75 rounded-pill [&_button]:text-xs [&_button]:py-1.75 [&_button]:px-2.75 [&_button]:rounded-3xl [&_button]:font-semibold [&_button]:text-(--sub) [&_button]:min-h-8.75 [&_button.selected]:bg-(--brand) [&_button.selected]:shadow-segment [&_button.selected]:text-(--surface) shrink-0 [:root[data-theme='dark']_&_button.selected]:text-[#0d1b2a] max-mobile:[&_button]:min-h-10"
              }
              aria-label="Valuation history period"
            >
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
          <div
            className={
              'performance-caption flex items-center justify-between text-xs text-(--sub) pt-1 pb-2 px-0 [&_span:first-child]:flex [&_span:first-child]:items-center [&_span:first-child]:gap-1.75 [&_i]:inline-block [&_i]:w-3.75 [&_i]:h-1 [&_i]:rounded-xs [&_i]:bg-(--positive)'
            }
          >
            <span>
              <i /> Portfolio value
            </span>
            <span>INR</span>
          </div>
          <ValueChart points={value ? points : []} privacy={privacy} dark={dark} />
          <p
            className={'performance-note flex items-start gap-1.75 text-(--sub) text-label mt-2.5'}
          >
            <Info size={14} /> Recorded valuations only, not time-weighted returns.
          </p>
        </Panel>
        <Panel
          title="Asset allocation"
          description="Breakdown of priced portfolio"
          action={
            <button
              className={
                'text-button inline-flex items-center justify-center font-semibold whitespace-nowrap min-h-9 text-xs py-1.5 px-2 gap-1 [&:hover:not(:disabled)]:bg-(--soft-blue) rounded-panel text-(--brand)'
              }
              onClick={() => go('allocation')}
            >
              Details <ChevronRight size={16} />
            </button>
          }
          className="allocation-panel"
        >
          {alloc.length ? (
            <>
              <div
                className={
                  'allocation-summary flex justify-between items-center gap-3 pb-2.5 px-5 [&>div]:flex [&>div]:items-center [&>div]:gap-1.75 [&>div]:text-(--sub) [&>div]:text-xs [&>div_b]:text-xl [&>div_b]:text-(--ink) [&>div_b]:font-bold [&>strong]:text-base [&>strong]:font-bold max-laptop:px-3.5 pt-1.5'
                }
              >
                <div>
                  <b>{alloc.length}</b>
                  <span>asset classes</span>
                </div>
                <strong>{fmtMoney(value, privacy)}</strong>
              </div>
              <div
                className={
                  'allocation-strip mx-5 flex overflow-hidden bg-(--border-light) [&>div]:[flex-grow:0] [&>div]:[flex-shrink:1] [&>div]:min-w-0 max-laptop:mx-3.5 h-5 rounded-control-lg gap-1 mt-1 mb-3 [&>div]:rounded-control-sm'
                }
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
              <div
                className={
                  'allocation-legend grid pt-0 pb-4 px-5 [&>div]:grid [&>div]:items-center [&>div]:border-b [&>div]:[border-bottom-style:solid] [&>div]:border-b-(--border-light) [&>div]:tabular-nums [&>div:last-child]:border-0 [&>div:last-child]:border-none [&>div:last-child]:border-current [&_strong]:font-semibold [&_strong]:text-right [&_b]:text-label [&_b]:text-(--sub) [&_b]:font-medium [&_b]:text-right [&>div>span:nth-child(2)]:[overflow-wrap:anywhere] max-laptop:pb-3.5 max-laptop:px-3.5 gap-0.5 [&>div]:text-sm [&>div]:py-2.5 [&>div]:px-0 [&>div]:grid-cols-[11px_minmax(0,_1fr)_auto_43px] [&>div]:gap-1.75 max-mobile:[&>div]:text-xs max-mobile:[&>div]:grid-cols-[10px_minmax(0,_1fr)_auto_39px]'
                }
              >
                {alloc.map((a) => (
                  <div key={a.kind}>
                    <span
                      className={
                        'legend-dot inline-block shrink-0 [background:#18b786] w-2.5 h-2.5 rounded-sm'
                      }
                      style={{ background: a.color }}
                    />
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
          <button
            className={
              'text-button inline-flex items-center justify-center font-semibold whitespace-nowrap min-h-9 text-xs py-1.5 px-2 gap-1 [&:hover:not(:disabled)]:bg-(--soft-blue) rounded-panel text-(--brand)'
            }
            onClick={() => go('holdings')}
          >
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
          <button
            className={
              'text-button inline-flex items-center justify-center font-semibold whitespace-nowrap min-h-9 text-xs py-1.5 px-2 gap-1 [&:hover:not(:disabled)]:bg-(--soft-blue) rounded-panel text-(--brand)'
            }
            onClick={() => go('health')}
          >
            Review issues <ArrowRight size={16} />
          </button>
        }
        className="health-panel"
      >
        <div
          className={
            'health-grid grid grid-cols-[repeat(3,_minmax(0,_1fr))] [&_.health]:border-t [&_.health]:[border-top-style:solid] [&_.health]:border-t-(--border-light) [&_.health]:border-r [&_.health]:[border-right-style:solid] [&_.health]:border-r-(--border-light) [&_.health:last-child]:border-r-0 [&_.health:last-child]:[border-right-style:none] [&_.health:last-child]:[border-right-color:currentColor] max-laptop:[&_.health]:py-3.75 max-laptop:[&_.health]:px-3.25 max-tablet:grid-cols-[minmax(0,_1fr)] max-tablet:[&_.health]:border-r-0 max-tablet:[&_.health]:[border-right-style:none] max-tablet:[&_.health]:[border-right-color:currentColor] max-tablet:[&_.health]:px-4.5'
          }
        >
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
