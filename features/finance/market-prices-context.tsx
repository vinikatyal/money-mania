'use client';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { portfolioHoldings } from '../../lib/domain/ledger';
import { today } from '../../lib/domain/model';
import { matchMarketPrices, validateMarketFeed, type MarketFeed } from '../../lib/market/prices';
import { useWorkspace } from '../workspace/workspace-context';
type RefreshReport = {
  fetchedAt: string;
  updated: number;
  skipped: ReturnType<typeof matchMarketPrices>['skipped'];
  sources: MarketFeed['sources'];
};
type MarketContextValue = {
  refresh: () => Promise<void>;
  refreshing: boolean;
  report: RefreshReport | null;
  error: string;
};
const MarketContext = createContext<MarketContextValue | null>(null);
export function MarketPricesProvider({ children }: { children: ReactNode }) {
  const workspace = useWorkspace(),
    current = useRef(workspace);
  current.current = workspace;
  const [refreshing, setRefreshing] = useState(false),
    [report, setReport] = useState<RefreshReport | null>(null),
    [error, setError] = useState('');
  const controller = useRef<AbortController | null>(null),
    lastAttempt = useRef(0);
  const refresh = useCallback(async () => {
    const w = current.current;
    if (w.readOnly || w.loading || w.busy || controller.current) return;
    const abort = new AbortController();
    controller.current = abort;
    lastAttempt.current = Date.now();
    setRefreshing(true);
    setError('');
    try {
      // Same URL and public bulk response for everyone. Nothing from the vault is sent.
      const response = await fetch('/api/market-prices', {
        signal: abort.signal,
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
      });
      const feed = validateMarketFeed(await response.json());
      if (!response.ok && !feed.prices.length)
        throw Error(
          feed.sources
            .map((s) => s.error)
            .filter(Boolean)
            .join(' '),
        );
      if (abort.signal.aborted || current.current.readOnly) return;
      const s = current.current.state;
      const holdings = portfolioHoldings(s.entries, s.quotes, s.balances, today());
      const { updates, skipped } = matchMarketPrices(holdings, s.quotes, feed, today());
      if (updates.length) await current.current.request({ action: 'syncPrices', quotes: updates });
      if (!abort.signal.aborted)
        setReport({
          fetchedAt: feed.fetchedAt,
          updated: updates.length,
          skipped,
          sources: feed.sources,
        });
    } catch (e) {
      if (!abort.signal.aborted)
        setError((e as Error).message || 'Price refresh failed. Saved prices are unchanged.');
    } finally {
      if (controller.current === abort) {
        controller.current = null;
        setRefreshing(false);
      }
    }
  }, []);
  useEffect(() => {
    if (workspace.readOnly || workspace.loading) {
      controller.current?.abort();
      controller.current = null;
      setRefreshing(false);
      setReport(null);
      setError('');
      lastAttempt.current = 0;
      return;
    }
    if (!workspace.state.finance?.autoPrices) return;
    const check = () => {
      if (!document.hidden && Date.now() - lastAttempt.current >= 6 * 60 * 60 * 1000)
        void refresh();
    };
    check();
    const timer = setInterval(check, 60000);
    document.addEventListener('visibilitychange', check);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', check);
    };
  }, [workspace.readOnly, workspace.loading, workspace.state.finance?.autoPrices, refresh]);
  useEffect(() => () => controller.current?.abort(), []);
  return (
    <MarketContext.Provider value={{ refresh, refreshing, report, error }}>
      {children}
    </MarketContext.Provider>
  );
}
export function useMarketPrices() {
  const value = useContext(MarketContext);
  if (!value) throw Error('MarketPricesProvider is required.');
  return value;
}
