'use client';
import { Panel, Status, Empty } from '../../components/ui/index';
import { useWorkspace } from '../workspace/workspace-context';
import { useMarketPrices } from './market-prices-context';
import { primary, Rows, useFinanceAction } from './shared';
export function PricesView() {
  const { state, readOnly, busy, privacy } = useWorkspace();
  const { refresh, refreshing, report, error } = useMarketPrices();
  const action = useFinanceAction();
  return (
    <div className="flex flex-col gap-6">
      <Panel
        title="Refresh market prices"
        description="Daily AMFI fund NAVs and NSE EQ-series closing prices for stocks and ETFs. These are end-of-day values, not live quotes."
        action={
          <button
            className={primary}
            disabled={readOnly || busy || refreshing}
            onClick={() => void refresh()}
          >
            {refreshing ? 'Refreshing…' : 'Refresh prices now'}
          </button>
        }
      >
        <p className="text-sm text-(--sub)">
          The same public bulk files are downloaded for everyone. Your holdings, account details and
          identifiers stay in this browser. Refresh covers all household members, regardless of the
          selected filter.
        </p>
        <label className="flex items-start gap-3 my-5 text-sm">
          <input
            type="checkbox"
            checked={state.finance?.autoPrices ?? false}
            disabled={readOnly || busy}
            onChange={(e) =>
              void action.run(
                { action: 'autoPrices', enabled: e.target.checked },
                'Price refresh preference saved',
              )
            }
          />
          <span>
            Automatically check every six hours while my vault is open and this tab is visible.
          </span>
        </label>
        {action.error}
        {error && (
          <p role="alert" className="text-(--negative) py-3">
            {error}
          </p>
        )}
        <p className="text-xs text-(--sub)">
          Funds require an exact AMFI scheme code or ISIN. Stocks and ETFs require an exact NSE
          symbol or ISIN. No fuzzy name matching. A saved quote for the same or a later date is
          preserved, including manual prices. Unsupported assets remain manual.
        </p>
        <div className="flex flex-wrap gap-4 mt-4 text-sm">
          <a
            className="underline"
            href="https://www.amfiindia.com/net-asset-value/nav-download"
            target="_blank"
            rel="noreferrer"
          >
            AMFI NAV source
          </a>
          <a
            className="underline"
            href="https://www.nseindia.com/all-reports"
            target="_blank"
            rel="noreferrer"
          >
            NSE closing-price reports
          </a>
        </div>
      </Panel>
      <Panel
        title="Latest refresh"
        description={
          report
            ? `Public feed checked ${new Date(report.fetchedAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST`
            : 'Refresh results remain visible for this unlocked session.'
        }
      >
        {report ? (
          <>
            <p className="mb-4">
              {privacy ? '•••' : report.updated} matched price updates processed.
            </p>
            {report.sources.map((s) => (
              <div key={s.source} className="flex flex-wrap items-center gap-3 mb-3">
                <Status text={s.source} tone={s.error ? 'warn' : 'good'} />
                <span className="text-sm">
                  {s.error ?? `${s.count.toLocaleString('en-IN')} public prices loaded`}
                </span>
              </div>
            ))}
            <Rows headers={['Holding', 'Identifier', 'Unchanged because']}>
              {report.skipped.map((s, i) => (
                <tr key={i}>
                  <td>{privacy ? 'Holding' : s.name}</td>
                  <td>{privacy ? '•••' : s.symbol}</td>
                  <td>{s.reason}</td>
                </tr>
              ))}
            </Rows>
          </>
        ) : (
          <Empty text="No price refresh in this session. Saved valuations remain available." />
        )}
      </Panel>
    </div>
  );
}
