export const kinds = [
  'equity',
  'mutual_fund',
  'etf',
  'sgb',
  'ppf',
  'epf',
  'nps',
  'custom',
  'fd',
] as const;
export type Kind = (typeof kinds)[number];
export const kindLabel: Record<Kind, string> = {
  equity: 'Stocks',
  mutual_fund: 'Mutual funds',
  etf: 'ETFs',
  sgb: 'Sovereign Gold Bonds',
  ppf: 'PPF',
  epf: 'EPF',
  nps: 'NPS',
  custom: 'Other assets',
  fd: 'Fixed deposits',
};
export const eventTypes = [
  'BUY',
  'SELL',
  'OPENING_LOT',
  'CONTRIBUTION',
  'WITHDRAWAL',
  'DIVIDEND',
  'INTEREST',
  'REDEMPTION',
  'SGB_ISSUE',
  'SPLIT',
  'BONUS',
] as const;
export type EventType = (typeof eventTypes)[number];
export type Mode = 'sample' | 'real';
export type Member = { id: string; name: string; pan: string };
export type Entry = {
  id: string;
  member: string;
  account: string;
  kind: Kind;
  symbol: string;
  name: string;
  date: string;
  type: EventType;
  quantity: number;
  price: number;
  amount: number;
  fees: number;
  batch: string | null;
};
export type Draft = Omit<Entry, 'id' | 'batch'>;
export type Quote = {
  symbol: string;
  kind: Kind;
  date: string;
  price: number;
  source?: 'AMFI' | 'NSE';
};
export type Lot = { id: string; date: string; units: number; cost: number };
export type Holding = {
  key: string;
  symbol: string;
  name: string;
  member: string;
  account: string;
  kind: Kind;
  units: number;
  cost: number | null;
  /** Latest reported closing balance used instead of incomplete FIFO units. */
  statementDate?: string;
  price: number | null;
  priceDate: string | null;
  value: number | null;
  gain: number | null;
  lots: Lot[];
};
export type Gain = {
  entry: string;
  name: string;
  symbol: string;
  kind: Kind;
  member: string;
  date: string;
  acquired: string;
  units: number;
  proceeds: number;
  cost: number;
  gain: number;
  days: number;
};
export type Issue = {
  entry: string;
  name: string;
  reason: string;
  units: number;
  member: string;
  kind: Kind;
};
export type Batch = {
  id: string;
  filename: string;
  created: string;
  count: number;
  undone: number;
};
export type Balance = {
  id: string;
  name?: string;
  member: string;
  account: string;
  symbol: string;
  kind: Kind;
  date: string;
  units: number;
};
export type Snapshot = {
  finance?: import('./finance.ts').FinanceData;
  members: Member[];
  entries: Entry[];
  quotes: Quote[];
  batches: Batch[];
  balances: Balance[];
};
export const today = () =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
export const money = (n: number | null | undefined, compact = false) =>
  n == null
    ? '—'
    : new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
        maximumFractionDigits: compact ? 0 : 2,
        minimumFractionDigits: 0,
      }).format(n);
export const qty = (n: number) =>
  new Intl.NumberFormat('en-IN', { maximumFractionDigits: 4 }).format(n);
export const pct = (n: number | null) => (n == null ? '—' : `${n >= 0 ? '+' : ''}${n.toFixed(2)}%`);
export const fixed = (kind: Kind) => kind === 'ppf' || kind === 'epf' || kind === 'fd';
export const keyOf = (e: Pick<Entry, 'member' | 'account' | 'kind' | 'symbol'>) =>
  JSON.stringify([e.member, e.account.toUpperCase(), e.kind, e.symbol.toUpperCase()]);
export const quoteKey = (kind: Kind, symbol: string) => kind + '|' + symbol.toUpperCase();
export const fingerprint = (e: Draft) =>
  JSON.stringify([keyOf(e), e.date, e.type, e.quantity, e.price, e.amount, e.fees]);
export const isDate = (v: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(v) &&
  !Number.isNaN(Date.parse(v)) &&
  new Date(v + 'T00:00:00Z').toISOString().slice(0, 10) === v;
export const round = (v: number) => Math.round((v + Number.EPSILON) * 100) / 100;
