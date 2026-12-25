'use client';
import Link from 'next/link';
import { ArrowRight, ChevronRight, FileUp } from 'lucide-react';
import { fmtMoney, palette } from '../../lib/utils/formatting';
import { kindLabel, kinds } from '../../lib/domain/model';
import { useWorkspace } from '../workspace/workspace-context';
import { chatMetrics, type ChatTopic } from './chat-replies';
import { suggestions } from './chat-suggestions';

export function PortfolioAnswer({
  topic,
  onImport: upload,
  onAsk: send,
  plan = false,
}: {
  topic: ChatTopic;
  onImport: () => void;
  onAsk: (question: string) => void;
  plan?: boolean;
}) {
  const { holdings, privacy, asOf, stale } = useWorkspace();
  const metrics = chatMetrics(holdings);
  const allocations = kinds
    .map((kind, i) => ({
      kind,
      color: palette[i],
      value: holdings
        .filter((h) => h.kind === kind)
        .reduce((total, h) => total + (h.value ?? 0), 0),
    }))
    .filter((a) => a.value > 0)
    .sort((a, b) => b.value - a.value);
  const total = allocations.reduce((sum, a) => sum + a.value, 0);
  function allocationChart() {
    return (
      <div className="chat-allocation">
        <div
          className={
            'chat-allocation-track h-2.25 flex gap-0.75 rounded-control-sm overflow-hidden mb-3.25 [&_span]:min-w-0.25 [&_span]:rounded-2xs'
          }
          aria-label="Allocation by recorded value"
        >
          {allocations.map((a) => (
            <span
              key={a.kind}
              style={{ width: `${(a.value / total) * 100}%`, background: a.color }}
            />
          ))}
        </div>
        {allocations.slice(0, 5).map((a) => (
          <div
            className={
              'chat-allocation-row flex justify-between items-center text-caption my-2.5 mx-0 [&>span]:flex [&>span]:items-center [&>span]:gap-1.75 [&>span]:text-(--chat-muted) [&_i]:w-1.5 [&_i]:h-1.5 [&_i]:rounded-2xs [&_b]:font-medium'
            }
            key={a.kind}
          >
            <span>
              <i style={{ background: a.color }} />
              {kindLabel[a.kind]}
            </span>
            <b>{privacy ? '••%' : `${Math.round((a.value / total) * 100)}%`}</b>
          </div>
        ))}
        {!allocations.length && (
          <p className={'chat-muted text-label text-(--chat-muted)'}>
            Add a statement with prices to see your allocation.
          </p>
        )}
      </div>
    );
  }
  function answer(topic: ChatTopic) {
    if (topic === 'nps') {
      const nps = holdings.filter((h) => h.kind === 'nps');
      const pension = chatMetrics(nps);
      return (
        <>
          <h3>Your NPS investments</h3>
          <p>
            {nps.length
              ? `Recorded NPS value: ${fmtMoney(pension.value, privacy)}${pension.missingPrices ? ' (partial; some NAVs are missing)' : ''}.`
              : 'No current NPS holdings in this selection.'}
          </p>
          <p>
            Track Tier I and Tier II schemes, contributions, withdrawals, statement closing units
            and dated NAVs. Closing balances alone do not establish acquisition costs or returns.
          </p>
          <Link href="/nps" className="chat-action inline-flex items-center gap-2">
            Open NPS tracker <ArrowRight size={15} />
          </Link>
        </>
      );
    }
    if (topic === 'import')
      return (
        <>
          <h3>Start with a statement. I’ll help with the rest.</h3>
          <p>
            Add a supported CAS PDF, broker tradebook, or depository statement. You’ll review the
            extracted records before anything is saved.
          </p>
          <button
            className={
              'chat-action inline-flex items-center gap-2.25 py-2.75 px-3.75 rounded-button [background:#123f38] text-[#fff] my-2 mx-0 text-xs'
            }
            onClick={upload}
          >
            <FileUp size={16} /> Add a statement <ArrowRight size={15} />
          </button>
        </>
      );
    if (topic === 'help')
      return (
        <>
          <h3>Let’s start with your portfolio.</h3>
          <p>
            This guided preview can explain your holdings, allocation, unrealized P&amp;L, and
            missing data. Open-ended AI answers are not connected yet.
          </p>
          <div
            className={
              'chat-followups flex gap-2 flex-wrap mb-3 [&_button]:inline-flex [&_button]:items-center [&_button]:gap-1.75 [&_button]:border [&_button]:border-solid [&_button]:border-(--chat-line) [&_button]:py-2 [&_button]:px-2.75 [&_button]:rounded-panel-sm [&_button]:text-(--chat-muted) [&_button]:text-caption [&_button:hover]:bg-(--chat-soft)'
            }
          >
            {suggestions.map((s) => (
              <button key={s.topic} onClick={() => send(s.text)}>
                {s.label}
                <ChevronRight size={14} />
              </button>
            ))}
          </div>
        </>
      );
    if (!holdings.length)
      return (
        <>
          <h3>Your money story starts here.</h3>
          <p>
            There are no holdings in this view yet. Add your first statement to build a portfolio,
            then we can explore it together.
          </p>
          <button
            className={
              'chat-action inline-flex items-center gap-2.25 py-2.75 px-3.75 rounded-button [background:#123f38] text-[#fff] my-2 mx-0 text-xs'
            }
            onClick={upload}
          >
            Add your first statement <ArrowRight size={15} />
          </button>
        </>
      );
    if (topic === 'pnl')
      return (
        <>
          <h3>Here’s what your unrealized P&amp;L means.</h3>
          <p>
            It’s the recorded value of your remaining investments, minus their acquisition cost,
            including recorded purchase fees. Sold units are removed using FIFO.
          </p>
          <div
            className={
              'chat-answer-stat rounded-card py-4.5 px-5 bg-(--chat-soft) border border-solid border-(--chat-line) my-4 mx-0 [&>span]:text-label [&>span]:text-(--chat-muted) [&>strong]:block [&>strong]:text-display-lg [&>strong]:font-book [&>strong]:tracking-title [&>strong]:my-2 [&>strong]:mx-0 [&>strong]:[overflow-wrap:anywhere] [&>small]:text-caption [&>small]:text-(--chat-muted)'
            }
          >
            <span>Unrealized P&amp;L</span>
            <strong>{fmtMoney(metrics.gain, privacy)}</strong>
            <small>
              Calculated across {metrics.gainCoverage} holdings with both a price and known cost.
            </small>
          </div>
          <p>
            {metrics.missingCosts
              ? `${metrics.missingCosts} holdings are missing acquisition costs and excluded from this number. `
              : ''}
            Prices are the latest saved quotes, not live market prices. Dividends, realized gains,
            and estimated selling taxes are separate.
          </p>
          <Link
            className={
              "chat-source inline-flex items-center gap-1.25 text-label text-[#388c75] no-underline my-2 mx-0 [:root[data-theme='dark']_&]:text-[#6bc9a4]"
            }
            href="/holdings"
          >
            Source: recorded holdings and FIFO lots <ChevronRight size={14} />
          </Link>
        </>
      );
    if (topic === 'allocation')
      return (
        <>
          <h3>Here’s where your money is invested.</h3>
          <p>
            Your allocation uses the latest recorded value for each priced holding in the current
            portfolio scope.
          </p>
          {allocationChart()}
          <Link
            className={
              "chat-source inline-flex items-center gap-1.25 text-label text-[#388c75] no-underline my-2 mx-0 [:root[data-theme='dark']_&]:text-[#6bc9a4]"
            }
            href="/allocation"
          >
            Explore the full allocation <ChevronRight size={14} />
          </Link>
        </>
      );
    if (topic === 'health')
      return (
        <>
          <h3>A little housekeeping, more clarity.</h3>
          <div
            className={
              'chat-checklist border border-solid border-(--chat-line) rounded-xl py-1 px-3.75 [&_p>span]:inline-grid [&_p>span]:place-items-center [&_p>span]:w-5.75 [&_p>span]:h-5.75 [&_p>span]:bg-(--chat-soft) [&_p>span]:rounded-control-sm [&_p>span]:mr-1.75 [&_p>span]:font-semibold [&_p>span]:text-(--chat-ink)'
            }
          >
            <p>
              <span>{metrics.missingCosts}</span> holdings with missing acquisition costs
            </p>
            <p>
              <span>{metrics.missingPrices}</span> holdings without a price
            </p>
            <p>
              <span>{stale.length}</span> holdings with quotes over seven days old
            </p>
          </div>
          <p>
            Missing history can make profit unavailable even when a statement gives us the current
            balance.
          </p>
          <Link
            className={
              "chat-source inline-flex items-center gap-1.25 text-label text-[#388c75] no-underline my-2 mx-0 [:root[data-theme='dark']_&]:text-[#6bc9a4]"
            }
            href="/health"
          >
            Review portfolio health <ChevronRight size={14} />
          </Link>
        </>
      );
    return (
      <>
        <h3>Your portfolio, at a glance.</h3>
        <p>
          You have {holdings.length} open holdings in the current view. Here’s the value supported
          by your saved statements and quotes.
        </p>
        <div
          className={
            'chat-answer-stat rounded-card py-4.5 px-5 bg-(--chat-soft) border border-solid border-(--chat-line) my-4 mx-0 [&>span]:text-label [&>span]:text-(--chat-muted) [&>strong]:block [&>strong]:text-display-lg [&>strong]:font-book [&>strong]:tracking-title [&>strong]:my-2 [&>strong]:mx-0 [&>strong]:[overflow-wrap:anywhere] [&>small]:text-caption [&>small]:text-(--chat-muted)'
          }
        >
          <span>Recorded portfolio value</span>
          <strong>{fmtMoney(metrics.value, privacy)}</strong>
          <small>
            {metrics.missingPrices
              ? `${metrics.missingPrices} unpriced holdings excluded`
              : 'Based on your latest saved prices'}{' '}
            · As of {asOf || '—'}
          </small>
        </div>
        <p>
          {metrics.missingCosts
            ? `${metrics.missingCosts} holdings need purchase history before we can calculate their profit.`
            : 'Ask about your returns or allocation to look a little closer.'}
        </p>
        <Link
          className={
            "chat-source inline-flex items-center gap-1.25 text-label text-[#388c75] no-underline my-2 mx-0 [:root[data-theme='dark']_&]:text-[#6bc9a4]"
          }
          href="/holdings"
        >
          Source: your portfolio holdings <ChevronRight size={14} />
        </Link>
      </>
    );
  }

  return (
    <>
      {plan && topic !== 'help' && (
        <div className="mb-5 rounded-xl border border-solid border-(--border) bg-(--surface2) p-4">
          <span className="text-xs font-semibold text-(--positive)">YOUR REVIEW PLAN</span>
          <ol className="my-3 space-y-2 pl-5 text-sm text-(--sub)">
            <li>Start with the saved figures below and check their coverage.</li>
            <li>
              {metrics.missingCosts || metrics.missingPrices
                ? 'Fill in missing purchase history or prices before drawing conclusions.'
                : 'Compare the recorded figures with your latest statement.'}
            </li>
            <li>
              Open the source view to review individual holdings. Nothing changes unless you save
              it.
            </li>
          </ol>
        </div>
      )}
      {answer(topic)}
    </>
  );
}
