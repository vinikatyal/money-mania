'use client';
import { useMemo } from 'react';
import { portfolioHoldings, replay } from '../../lib/domain/ledger';
import type { Kind, Snapshot } from '../../lib/domain/model';
export function usePortfolio(
  state: Snapshot,
  member: string,
  bucket: Kind | 'all',
  asOf: string | null,
  selected: string | null,
  search: string,
) {
  const scoped = useMemo(
    () =>
      state.entries.filter(
        (e) => (member === 'all' || e.member === member) && (bucket === 'all' || e.kind === bucket),
      ),
    [state.entries, member, bucket],
  );
  const scopedBalances = useMemo(
    () =>
      state.balances.filter(
        (b) => (member === 'all' || b.member === member) && (bucket === 'all' || b.kind === bucket),
      ),
    [state.balances, member, bucket],
  );
  const result = useMemo(
    () => replay(scoped, state.quotes, asOf ?? ''),
    [scoped, state.quotes, asOf],
  );
  const holdings = useMemo(
      () =>
        portfolioHoldings(scoped, state.quotes, scopedBalances, asOf ?? '', result).sort(
          (a, b) => (b.value ?? 0) - (a.value ?? 0),
        ),
      [scoped, state.quotes, scopedBalances, asOf, result],
    ),
    missing = holdings.filter((h) => h.price === null),
    stale = holdings.filter(
      (h) => h.priceDate && asOf && Date.parse(asOf) - Date.parse(h.priceDate) > 7 * 86400000,
    ),
    selectedHolding = holdings.find((h) => h.key === selected);
  const unknownCosts = holdings.filter((h) => h.cost === null);
  const allQuality = missing.length + stale.length + result.issues.length + unknownCosts.length;
  const name = (id: string) => state.members.find((m) => m.id === id)?.name || 'Unknown';
  const filtered = holdings.filter((h) =>
    [h.name, h.symbol, h.account, name(h.member)]
      .join(' ')
      .toLowerCase()
      .includes(search.toLowerCase()),
  );
  const filteredEvents = scoped.filter((e) =>
    [e.name, e.symbol, e.account, e.type, name(e.member)]
      .join(' ')
      .toLowerCase()
      .includes(search.toLowerCase()),
  );
  return {
    scoped,
    scopedBalances,
    result,
    holdings,
    missing,
    stale,
    selectedHolding,
    unknownCosts,
    allQuality,
    name,
    filtered,
    filteredEvents,
  };
}
