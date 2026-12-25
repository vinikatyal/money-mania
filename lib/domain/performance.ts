import { portfolioHoldings, replay } from './ledger.ts';
import { fixed, isDate, keyOf, round, type Entry, type Snapshot } from './model.ts';
export type CashFlow = { date: string; amount: number };
export type XirrResult = { rate: number | null; reason: string | null };

/** ACT/365 money-weighted return. Refuse non-conventional flows rather than pick an arbitrary root. */
export function xirr(input: CashFlow[]): XirrResult {
  const unavailable = (reason: string): XirrResult => ({ rate: null, reason });
  const grouped = new Map<string, number>();
  for (const f of input) {
    if (!isDate(f.date) || !Number.isFinite(f.amount))
      return unavailable('Invalid cash-flow date or amount.');
    grouped.set(f.date, (grouped.get(f.date) ?? 0) + f.amount);
  }
  const flows = [...grouped]
    .sort(([a], [b]) => a.localeCompare(b))
    .filter(([, amount]) => Math.abs(amount) > 1e-8);
  if (flows.length < 2 || !flows.some(([, a]) => a < 0) || !flows.some(([, a]) => a > 0))
    return unavailable(
      'At least one investment and one receipt or ending value on different dates are needed.',
    );
  let changes = 0;
  for (let i = 1; i < flows.length; i++)
    if (Math.sign(flows[i][1]) !== Math.sign(flows[i - 1][1])) changes++;
  if (changes !== 1 || flows[0][1] >= 0)
    return unavailable('Cash flows change direction more than once; a unique XIRR is not assured.');
  const start = Date.parse(flows[0][0]);
  const scale = flows.reduce((maximum, [, a]) => Math.max(maximum, Math.abs(a)), 0);
  const times = flows.map(([date, amount]) => ({
    years: (Date.parse(date) - start) / (365 * 86400000),
    amount: amount / scale,
  }));
  const npv = (logRate: number) => {
    const shift = times.reduce((maximum, f) => Math.max(maximum, -f.years * logRate), -Infinity);
    return times.reduce((sum, f) => sum + f.amount * Math.exp(-f.years * logRate - shift), 0);
  };
  let low = Math.log(0.000001),
    high = Math.log(101);
  if (!(npv(low) > 0 && npv(high) < 0))
    return unavailable('No stable XIRR found between −99.9999% and 10,000% per year.');
  for (let i = 0; i < 160; i++) {
    const mid = (low + high) / 2;
    if (npv(mid) > 0) low = mid;
    else high = mid;
  }
  const rate = Math.expm1((low + high) / 2);
  return Number.isFinite(rate) ? { rate, reason: null } : unavailable('XIRR did not converge.');
}
export function entryCashFlow(e: Entry): number {
  if (['BUY', 'OPENING_LOT', 'CONTRIBUTION', 'SGB_ISSUE'].includes(e.type))
    return -(e.amount + e.fees);
  if (['SELL', 'WITHDRAWAL', 'REDEMPTION', 'DIVIDEND'].includes(e.type)) return e.amount - e.fees;
  if (e.type === 'INTEREST' && !fixed(e.kind)) return e.amount - e.fees;
  // Interest credited to a cash-balance account is already in its ending value.
  return 0;
}
export function performance(s: Pick<Snapshot, 'entries' | 'quotes' | 'balances'>, asOf: string) {
  const entries = s.entries.filter((e) => e.date <= asOf),
    balances = s.balances.filter((b) => b.date <= asOf);
  const ledger = replay(entries, s.quotes, asOf),
    holdings = portfolioHoldings(entries, s.quotes, balances, asOf, ledger);
  const blockers: string[] = [];
  if (ledger.issues.length)
    blockers.push('Some withdrawals or sales have no recorded acquisition history.');
  if (holdings.some((h) => h.value === null))
    blockers.push('Some open holdings have no usable ending price.');
  if (holdings.some((h) => h.cost === null))
    blockers.push('Acquisition history is incomplete for a reported balance.');
  // A later reconciled balance cannot repair an earlier missing contribution or disposal.
  const byKey = new Map<string, Entry[]>();
  for (const e of entries) {
    const key = keyOf(e);
    const list = byKey.get(key) ?? [];
    list.push(e);
    byKey.set(key, list);
  }
  if (
    balances.some(
      (b) =>
        Math.abs(
          (replay(byKey.get(keyOf(b)) ?? [], [], b.date).holdings[0]?.units ?? 0) - b.units,
        ) > 1e-6,
    )
  )
    blockers.push('Statement balances do not fully reconcile with recorded cash-flow history.');
  const flows = entries
    .map((e) => ({ date: e.date, amount: entryCashFlow(e) }))
    .filter((f) => f.amount !== 0);
  const invested = -flows.filter((f) => f.amount < 0).reduce((n, f) => n + f.amount, 0);
  const received = flows.filter((f) => f.amount > 0).reduce((n, f) => n + f.amount, 0);
  const value = holdings.some((h) => h.value === null)
    ? null
    : holdings.reduce((n, h) => n + (h.value ?? 0), 0);
  if (value !== null && value > 0) flows.push({ date: asOf, amount: value });
  const result = blockers.length ? { rate: null, reason: blockers[0] } : xirr(flows);
  const notes: string[] = [];
  if (holdings.some((h) => h.priceDate && h.priceDate < asOf))
    notes.push('Ending values use the latest saved prices, which can predate the selected day.');
  if (holdings.some((h) => fixed(h.kind)))
    notes.push('FD, EPF and PPF values include recorded interest only, not unrecorded accrual.');
  if (entries.some((e) => e.type === 'OPENING_LOT'))
    notes.push('Opening lots are treated as investments on their recorded dates.');
  const dates = flows.map((f) => f.date).sort();
  return {
    ...result,
    blockers,
    notes,
    invested: round(invested),
    received: round(received),
    value: value === null ? null : round(value),
    netGain: blockers.length || value === null ? null : round(value + received - invested),
    flows,
    start: dates[0] ?? null,
    end: dates.at(-1) ?? null,
  };
}
